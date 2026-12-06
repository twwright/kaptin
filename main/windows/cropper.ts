
import {windowManager} from './manager';
import {BrowserWindow, systemPreferences, dialog, screen, Display, app} from 'electron';
import delay from 'delay';

import {settings} from '../common/settings';
import {hasMicrophoneAccess, ensureMicrophonePermissions, openSystemPreferences, ensureScreenCapturePermissions} from '../common/system-permissions';
import {loadRoute} from '../utils/routes';
import {MacWindow} from '../utils/windows';

const croppers = new Map<number, BrowserWindow>();
let notificationId: number | undefined;
let isOpen = false;

// Kap created a fresh cropper window per display, and booted its renderer, every time the cropper opened,
// which is most of the multi-second delay after clicking the menu bar icon (wulkano/kap#1125).
// Kaptin keeps one hidden, fully loaded window per display ready, so opening only has to show it.
// Used windows are still destroyed on close, as before, so no state carries over between uses.
type WarmCropper = {window: BrowserWindow; loaded: Promise<void>; bounds: Electron.Rectangle};
const warmCroppers = new Map<number, WarmCropper>();
let isCreatingWarmCropper = false;
let isQuitting = false;
let prewarmTimer: NodeJS.Timeout | undefined;

/**
 * Where a cropper window covers a display. macOS (26, with Electron 45) keeps even a screen-saver-level
 * frameless window below the menu bar, however it's positioned, so cover the display below its menu bar
 * instead of asking for the whole display and ending up 38 pt lower than expected. The window's bottom
 * then lines up with the display's, which is what the crop-area flip in aperture.ts assumes.
 */
const cropperArea = (display: Display): Electron.Rectangle => {
  const {bounds, workArea} = display;
  const top = Math.max(0, workArea.y - bounds.y);
  return {x: bounds.x, y: bounds.y + top, width: bounds.width, height: bounds.height - top};
};

const createCropperWindow = ({x, y, width, height}: Electron.Rectangle) => {
  const cropper = new BrowserWindow({
    x,
    y,
    width,
    height,
    hasShadow: false,
    enableLargerThanScreen: true,
    resizable: false,
    movable: false,
    frame: false,
    transparent: true,
    show: false,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    }
  });

  loadRoute(cropper, 'cropper');
  cropper.setAlwaysOnTop(true, 'screen-saver', 1);
  return cropper;
};

const discardWarmCroppers = () => {
  for (const {window} of warmCroppers.values()) {
    if (!window.isDestroyed()) {
      window.destroy();
    }
  }

  warmCroppers.clear();
};

const prewarmCroppers = () => {
  if (isQuitting || isOpen || !isPrewarmEnabled) {
    return;
  }

  const displays = screen.getAllDisplays();
  const displayIds = new Set(displays.map(display => display.id));

  // Drop windows for displays that are gone or have changed size.
  for (const [id, warm] of warmCroppers) {
    const display = displays.find(display => display.id === id);
    const {x, y, width, height} = (display ? cropperArea(display) : {});
    if (!displayIds.has(id) || warm.window.isDestroyed() ||
      warm.bounds.x !== x || warm.bounds.y !== y || warm.bounds.width !== width || warm.bounds.height !== height) {
      if (!warm.window.isDestroyed()) {
        warm.window.destroy();
      }

      warmCroppers.delete(id);
    }
  }

  for (const display of displays) {
    if (warmCroppers.has(display.id)) {
      continue;
    }

    isCreatingWarmCropper = true;
    let window: BrowserWindow;
    try {
      window = createCropperWindow(cropperArea(display));
    } finally {
      isCreatingWarmCropper = false;
    }

    const loaded = new Promise<void>(resolve => {
      window.webContents.once('did-finish-load', () => {
        resolve();
      });
    });

    // A window whose page failed to load (e.g. the dev server was not up yet) must not be handed out.
    window.webContents.once('did-fail-load', (_event, _code, _description, _url, isMainFrame) => {
      if (isMainFrame && warmCroppers.get(display.id)?.window === window) {
        warmCroppers.delete(display.id);
        window.destroy();
        schedulePrewarm(2000);
      }
    });

    warmCroppers.set(display.id, {window, loaded, bounds: {...cropperArea(display)}});
  }
};

const schedulePrewarm = (delayMs = 400) => {
  if (prewarmTimer) {
    clearTimeout(prewarmTimer);
  }

  prewarmTimer = setTimeout(() => {
    prewarmTimer = undefined;
    prewarmCroppers();
  }, delayMs);
};

const takeWarmCropper = (display: Display) => {
  const warm = warmCroppers.get(display.id);
  warmCroppers.delete(display.id);

  if (!warm || warm.window.isDestroyed()) {
    return undefined;
  }

  const {x, y, width, height} = cropperArea(display);
  if (warm.bounds.x !== x || warm.bounds.y !== y || warm.bounds.width !== width || warm.bounds.height !== height) {
    warm.window.destroy();
    return undefined;
  }

  return warm;
};

const closeAllCroppers = () => {
  // Only remove this session's listeners; the warm-window listeners registered at launch must stay.
  screen.removeListener('display-removed', onDisplayRemovedWhileOpen);
  screen.removeListener('display-added', onDisplayAddedWhileOpen);

  for (const [id, cropper] of croppers) {
    cropper.destroy();
    croppers.delete(id);
  }

  isOpen = false;

  if (notificationId !== undefined) {
    systemPreferences.unsubscribeWorkspaceNotification(notificationId);
    notificationId = undefined;
  }

  schedulePrewarm();
};

const openCropper = (display: Display, activeDisplayId?: number) => {
  const {id} = display;
  const bounds = cropperArea(display);
  const {x, y, width, height} = bounds;

  const warm = takeWarmCropper(display);
  const cropper = warm?.window ?? createCropperWindow(bounds);
  const loaded = warm?.loaded ?? new Promise<void>(resolve => {
    cropper.webContents.once('did-finish-load', () => {
      resolve();
    });
  });

  // The warm pool discards windows that fail while pooled; once a window is in use, retry its page
  // instead (a few times), so a failed load never leaves a blank cropper on screen.
  let reloads = 0;
  cropper.webContents.on('did-fail-load', (_event, _code, _description, _url, isMainFrame) => {
    if (!isMainFrame || cropper.isDestroyed() || reloads >= 3) {
      return;
    }

    reloads++;
    setTimeout(() => {
      if (!cropper.isDestroyed()) {
        loadRoute(cropper, 'cropper');
      }
    }, 300 * reloads);
  });

  loaded.then(() => {
    if (cropper.isDestroyed()) {
      return;
    }

    const isActive = activeDisplayId === id;
    const displayInfo = {
      isActive,
      id,
      x,
      y,
      width,
      height
    };

    if (isActive) {
      const savedCropper = settings.get('cropper', {});
      // @ts-expect-error
      if (savedCropper.displayId === id) {
        // @ts-expect-error
        displayInfo.cropper = savedCropper;
      }
    }

    cropper.webContents.send('display', displayInfo);
  });

  cropper.on('closed', closeAllCroppers);
  croppers.set(id, cropper);
  return cropper;
};

const openCropperWindow = async () => {
  closeAllCroppers();
  if (windowManager.editor?.areAnyBlocking()) {
    return;
  }

  if (!ensureScreenCapturePermissions()) {
    return;
  }

  const recordAudio = settings.get('recordAudio');

  if (recordAudio && !hasMicrophoneAccess()) {
    const granted = await ensureMicrophonePermissions(async () => {
      const {response} = await dialog.showMessageBox({
        type: 'warning',
        buttons: ['Open System Preferences', 'Continue'],
        defaultId: 1,
        message: 'Kaptin cannot access the microphone.',
        detail: 'Audio recording is enabled but Kaptin does not have access to the microphone. Continue without audio or grant Kaptin access to the microphone in System Settings.',
        cancelId: 2
      });

      if (response === 0) {
        openSystemPreferences('Privacy_Microphone');
        return false;
      }

      if (response === 1) {
        settings.set('recordAudio', false);
        return true;
      }

      return false;
    });

    if (!granted) {
      return;
    }
  }

  isOpen = true;

  const displays = screen.getAllDisplays();
  const activeDisplayId = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).id;

  for (const display of displays) {
    openCropper(display, activeDisplayId);
  }

  for (const cropper of croppers.values()) {
    cropper.showInactive();
  }

  croppers.get(activeDisplayId)?.focus();

  // Electron typing issue, this should be marked as returning a number
  notificationId = (systemPreferences as any).subscribeWorkspaceNotification('NSWorkspaceActiveSpaceDidChangeNotification', () => {
    closeAllCroppers();
  });

  screen.on('display-removed', onDisplayRemovedWhileOpen);
  screen.on('display-added', onDisplayAddedWhileOpen);
};

function onDisplayRemovedWhileOpen(_: unknown, oldDisplay: Display) {
  const {id} = oldDisplay;
  const cropper = croppers.get(id);

  if (!cropper) {
    return;
  }

  const wasFocused = cropper.isFocused();

  cropper.removeAllListeners('closed');
  cropper.destroy();
  croppers.delete(id);

  if (wasFocused) {
    const activeDisplayId = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).id;
    if (croppers.has(activeDisplayId)) {
      croppers.get(activeDisplayId)?.focus();
    }
  }
}

function onDisplayAddedWhileOpen(_: unknown, newDisplay: Display) {
  const cropper = openCropper(newDisplay);
  cropper.showInactive();
}

const preventDefault = (event: any) => event.preventDefault();

const selectApp = async (window: MacWindow, activateWindow: (ownerName: string) => Promise<void>) => {
  for (const cropper of croppers.values()) {
    cropper.prependListener('blur', preventDefault);
  }

  await activateWindow(window.ownerName);

  const {x, y, width, height, ownerName} = window;

  const display = screen.getDisplayMatching({x, y, width, height});
  const {id} = display;
  const {x: screenX, y: screenY} = cropperArea(display);

  // For some reason this happened a bit too early without the timeout
  await delay(300);

  for (const cropper of croppers.values()) {
    cropper.removeListener('blur', preventDefault);
    cropper.webContents.send('blur');
  }

  croppers.get(id)?.focus();

  croppers.get(id)?.webContents.send('select-app', {
    ownerName,
    x: x - screenX,
    y: y - screenY,
    width,
    height
  });
};

const disableCroppers = () => {
  if (notificationId !== undefined) {
    systemPreferences.unsubscribeWorkspaceNotification(notificationId);
    notificationId = undefined;
  }

  for (const cropper of croppers.values()) {
    cropper.removeAllListeners('blur');
    cropper.setIgnoreMouseEvents(true);
    cropper.setVisibleOnAllWorkspaces(true);
  }
};

const setRecordingCroppers = () => {
  for (const cropper of croppers.values()) {
    cropper.webContents.send('start-recording');
  }
};

const isCropperOpen = () => isOpen;

app.on('before-quit', () => {
  isQuitting = true;
  if (prewarmTimer) {
    clearTimeout(prewarmTimer);
  }

  closeAllCroppers();
  discardWarmCroppers();
});

const isWarmCropper = (window: BrowserWindow) => [...warmCroppers.values()].some(warm => warm.window === window);

app.on('browser-window-created', (_, window) => {
  if (!isCropperOpen() && !isCreatingWarmCropper) {
    app.dock?.show();
  }

  // Hidden warm croppers keep Electron's 'window-all-closed' from firing, which is where the Dock icon
  // is hidden. Hide it here instead once the only windows left are warm croppers.
  window.once('closed', () => {
    setImmediate(() => {
      const remaining = BrowserWindow.getAllWindows().filter(other => !other.isDestroyed() && !isWarmCropper(other));
      if (remaining.length === 0) {
        app.dock?.hide();
      }
    });
  });
});

let isPrewarmEnabled = false;

// Called once the renderer is ready to serve pages (after prepareNext), then keeps the warm windows
// matched to the displays.
export const enableCropperPrewarm = () => {
  if (isPrewarmEnabled) {
    return;
  }

  isPrewarmEnabled = true;
  schedulePrewarm(1000);

  const refreshWarmCroppers = () => {
    if (!isOpen) {
      schedulePrewarm();
    }
  };

  screen.on('display-added', refreshWarmCroppers);
  screen.on('display-removed', refreshWarmCroppers);
  screen.on('display-metrics-changed', refreshWarmCroppers);
};

windowManager.setCropper({
  open: openCropperWindow,
  close: closeAllCroppers,
  selectApp,
  setRecording: setRecordingCroppers,
  isOpen: isCropperOpen,
  disable: disableCroppers
});
