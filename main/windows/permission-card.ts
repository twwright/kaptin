import {app, BrowserWindow, ipcMain, NativeImage, nativeImage, screen, shell} from 'electron';
import fs from 'fs';
import path from 'path';
import {loadRoute} from '../utils/routes';

const {getWindows} = require('mac-windows');

// When Kaptin needs a permission whose System Settings pane has an app list (Screen Recording),
// it opens that pane and floats a small glass card beside it with Kaptin's icon to drag straight
// into the list, instead of leaving the user to find the "+" button. macOS doesn't always list
// Kaptin on its own, especially after a new ad-hoc-signed build. The card polls the permission
// and shows when it's granted. Same design as Theseus's PermissionHelper (~/windowbar).

export type PermissionGuide = {
  /** The pane's name, as System Settings shows it. */
  title: string;
  /** A shorter name for the headline once it's allowed. */
  shortTitle?: string;
  /** The x-apple.systempreferences anchor, such as Privacy_ScreenCapture. */
  pane: string;
  isGranted: () => boolean;
  /** Screen Recording only takes effect once Kaptin restarts. */
  needsRelaunch: boolean;
};

// The card is 290 pt wide; the window leaves room round it for the card's shadow.
const WIDTH = 340;
const HEIGHT = 310;
const GAP = 12;

let card: BrowserWindow | undefined;
let poll: NodeJS.Timeout | undefined;
let guide: PermissionGuide | undefined;
let granted = false;
let dragIcon: NativeImage | undefined;

/** Kaptin.app (Electron.app when run from source). */
const bundlePath = () => path.resolve(app.getPath('exe'), '..', '..', '..');

/** The app icon for the drag image. (app.getFileIcon on Kaptin's own bundle crashes Electron 45.) */
const loadDragIcon = async () => {
  const icns = [path.join(process.resourcesPath, 'icon.icns'), path.join(__dirname, '..', '..', 'build', 'icon.icns')].find(file => fs.existsSync(file));
  try {
    if (icns) {
      return await nativeImage.createThumbnailFromPath(icns, {width: 64, height: 64});
    }
  } catch (error) {
    console.error('Could not load the app icon for the permission card', error);
  }

  return undefined;
};

const send = () => {
  if (card && !card.isDestroyed() && guide) {
    card.webContents.send('permission-card-data', {title: guide.title, shortTitle: guide.shortTitle ?? guide.title, granted, needsRelaunch: guide.needsRelaunch});
  }
};

/** Beside System Settings: to its right if there's room, else its left, else below; centred if it isn't found. */
const placement = async () => {
  const display = screen.getPrimaryDisplay().workArea;
  const centre = {x: Math.round(display.x + ((display.width - WIDTH) / 2)), y: Math.round(display.y + ((display.height - HEIGHT) / 2))};
  try {
    const windows = await getWindows() as Array<{ownerName: string; x: number; y: number; width: number; height: number}>;
    const settings = windows.find(win => win.ownerName === 'System Settings' && win.width > 200);
    if (!settings) {
      return centre;
    }

    const area = screen.getDisplayMatching({x: settings.x, y: settings.y, width: settings.width, height: settings.height}).workArea;
    const y = Math.round(Math.min(Math.max(settings.y + ((settings.height - HEIGHT) / 2), area.y), area.y + area.height - HEIGHT));
    if (settings.x + settings.width + GAP + WIDTH <= area.x + area.width) {
      return {x: settings.x + settings.width + GAP, y};
    }

    if (settings.x - GAP - WIDTH >= area.x) {
      return {x: settings.x - GAP - WIDTH, y};
    }

    return {x: Math.round(settings.x + ((settings.width - WIDTH) / 2)), y: Math.min(settings.y + settings.height + GAP, area.y + area.height - HEIGHT)};
  } catch {
    return centre;
  }
};

export const dismissPermissionCard = () => {
  if (poll) {
    clearInterval(poll);
    poll = undefined;
  }

  if (card && !card.isDestroyed()) {
    card.close();
  }

  card = undefined;
  guide = undefined;
};

/** Opens the pane and floats the card beside it. Does nothing if the permission is already granted. */
export const guidePermission = async (next: PermissionGuide) => {
  if (next.isGranted()) {
    return;
  }

  dismissPermissionCard();
  guide = next;
  granted = false;
  dragIcon ??= await loadDragIcon();

  await shell.openExternal(`x-apple.systempreferences:com.apple.preference.security?${next.pane}`);

  const window = new BrowserWindow({
    width: WIDTH,
    height: HEIGHT,
    show: false,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    title: 'Kaptin',
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    }
  });
  // Above System Settings, below menus.
  window.setAlwaysOnTop(true, 'floating');
  window.on('closed', () => {
    if (card === window) {
      dismissPermissionCard();
    }
  });
  card = window;
  loadRoute(window, 'permission');

  // Give System Settings a moment to open, then sit beside it.
  setTimeout(async () => {
    if (card !== window || window.isDestroyed()) {
      return;
    }

    const {x, y} = await placement();
    window.setPosition(x, y);
    window.showInactive();
  }, 900);

  poll = setInterval(() => {
    if (!guide || granted || !guide.isGranted()) {
      return;
    }

    granted = true;
    send();
    if (!guide.needsRelaunch) {
      setTimeout(dismissPermissionCard, 1600);
    }
  }, 1000);
};

ipcMain.on('permission-card-ready', event => {
  if (card && event.sender === card.webContents) {
    send();
  }
});

ipcMain.on('permission-card-drag', event => {
  if (card && event.sender === card.webContents) {
    // startDrag needs a non-empty icon; a 1 px image stands in if the app icon couldn't load.
    event.sender.startDrag({file: bundlePath(), icon: dragIcon ?? nativeImage.createFromBuffer(Buffer.alloc(4), {width: 1, height: 1})});
  }
});

ipcMain.on('permission-card-action', (event, action: 'reopen' | 'close') => {
  if (!card || event.sender !== card.webContents) {
    return;
  }

  if (action === 'reopen') {
    app.relaunch();
    app.quit();
    return;
  }

  dismissPermissionCard();
});
