import path from 'path';
import fs from 'fs';
import execa from 'execa';
import {systemPreferences, shell, dialog, app} from 'electron';
import {fixPathForAsarUnpack} from 'electron-util';
const {ensureDockIsShowing} = require('../utils/dock');

// Kaptin's source-built helper (native/screen-capture-permissions), installed into this package's folder.
// It calls CGPreflightScreenCaptureAccess / CGRequestScreenCaptureAccess; macOS answers for Kaptin itself
// because Kaptin is the helper's responsible process.
const screenCaptureHelper = path.join(
  fixPathForAsarUnpack(path.dirname(require.resolve('mac-screen-capture-permissions/package.json'))),
  'screen-capture-permissions'
);
const requestedMarker = () => path.join(app.getPath('userData'), '.has-app-requested-screen-capture-permissions');

let isDialogShowing = false;

const promptSystemPreferences = (options: {message: string; detail: string; systemPreferencesPath: string; quitAfterOpening: boolean}) => async ({hasAsked}: {hasAsked?: boolean} = {}) => {
  if (hasAsked || isDialogShowing) {
    return false;
  }

  isDialogShowing = true;
  await ensureDockIsShowing(async () => {
    const {response} = await dialog.showMessageBox({
      type: 'warning',
      buttons: ['Open System Settings', 'Cancel'],
      defaultId: 0,
      message: options.message,
      detail: options.detail,
      cancelId: 1
    });
    isDialogShowing = false;

    if (response === 0) {
      await openSystemPreferences(options.systemPreferencesPath);
      if (options.quitAfterOpening) {
        app.quit();
      }
    }
  });

  return false;
};

export const openSystemPreferences = async (path: string) => shell.openExternal(`x-apple.systempreferences:com.apple.preference.security?${path}`);

// Microphone

const getMicrophoneAccess = () => systemPreferences.getMediaAccessStatus('microphone');

const microphoneFallback = promptSystemPreferences({
  message: 'Kaptin cannot access the microphone.',
  detail: 'Kaptin needs microphone access to record audio. Turn on Kaptin in System Settings › Privacy & Security › Microphone.',
  systemPreferencesPath: 'Privacy_Microphone',
  quitAfterOpening: false
});

export const ensureMicrophonePermissions = async (fallback = microphoneFallback) => {
  const access = getMicrophoneAccess();

  if (access === 'granted') {
    return true;
  }

  if (access !== 'denied') {
    const granted = await systemPreferences.askForMediaAccess('microphone');

    if (granted) {
      return true;
    }

    return fallback({hasAsked: true});
  }

  return fallback();
};

export const hasMicrophoneAccess = () => getMicrophoneAccess() === 'granted';

// Screen Recording

// Opens Screen & System Audio Recording with a card beside it to drag Kaptin into the list
// (main/windows/permission-card.ts), rather than a dialog that sends you to find the "+" button.
// Required here rather than imported: the renderer type-checks this folder through a symlink.
const screenCaptureFallback = async () => {
  const {guidePermission} = require('../windows/permission-card');
  await guidePermission({
    title: 'Screen & System Audio Recording',
    shortTitle: 'Screen Recording',
    pane: 'Privacy_ScreenCapture',
    isGranted: () => hasScreenCaptureAccess(),
    needsRelaunch: true
  });
  return false;
};

export const hasScreenCaptureAccess = () => {
  try {
    return execa.sync(screenCaptureHelper, ['check']).stdout.trim() === 'true';
  } catch (error) {
    // Never block recording on a broken check: aperture reports a real permission failure when it starts.
    console.error('Screen Recording permission check failed', error);
    return true;
  }
};

export const ensureScreenCapturePermissions = (fallback = screenCaptureFallback) => {
  if (hasScreenCaptureAccess()) {
    return true;
  }

  // First time: ask macOS, which shows its own prompt and lists Kaptin in System Settings.
  // Kap relied on its x86_64 helper triggering that prompt as a side effect, which broke on newer macOS.
  const marker = requestedMarker();
  if (!fs.existsSync(marker)) {
    fs.mkdirSync(path.dirname(marker), {recursive: true});
    fs.writeFileSync(marker, '');
    execa(screenCaptureHelper, ['request']).catch(error => {
      console.error('Screen Recording permission request failed', error);
    });
    return false;
  }

  fallback();
  return false;
};
