// Must be first: copies Kap's settings into Kaptin's profile before any store reads it.
import './utils/migrate-from-kap';

import {app} from 'electron';
import {is, enforceMacOSAppLocation} from 'electron-util';

import './windows/load';
import './utils/sentry';

require('electron-timber').hookConsole({main: true, renderer: true});

import {settings} from './common/settings';
import {plugins} from './plugins';
import {initializeTray} from './tray';
import {initializeDevices} from './utils/devices';
import {initializeAnalytics, track} from './common/analytics';
import {initializeGlobalAccelerators} from './global-accelerators';
import {openFiles} from './utils/open-files';
import {hasMicrophoneAccess, ensureScreenCapturePermissions} from './common/system-permissions';
import {handleDeepLink} from './utils/deep-linking';
import {hasActiveRecording, cleanPastRecordings} from './recording-history';
import {setupRemoteStates} from './remote-states';
import {setUpExportsListeners} from './export';
import {windowManager} from './windows/manager';
import {setupProtocol} from './utils/protocol';
import {stopRecordingWithNoEdit} from './aperture';
import {prefetchApps} from './plugins/built-in/open-with-plugin';

const prepareNext = require('electron-next');

const filesToOpen: string[] = [];

// How long quitting waits for an in-progress recording to be finalised before exiting anyway.
// Kap waited indefinitely, so a recorder that never answered left the app impossible to quit (wulkano/kap#1227).
const QUIT_CLEANUP_TIMEOUT_MS = 5000;

let quitCleanup: 'pending' | 'running' | 'done' = 'pending';

app.commandLine.appendSwitch('--enable-features', 'OverlayScrollbar');

app.on('open-file', (event, path) => {
  event.preventDefault();

  if (app.isReady()) {
    track('editor/opened/running');
    openFiles(path);
  } else {
    filesToOpen.push(path);
  }
});

const initializePlugins = async () => {
  if (!is.development) {
    try {
      await plugins.upgrade();
    } catch (error) {
      console.log(error);
    }
  }
};

// Prepare the renderer once the app is ready
(async () => {
  await app.whenReady();
  require('./utils/errors').setupErrorHandling();

  // Initialize remote states
  setupRemoteStates();

  setupProtocol();

  app.dock.hide();
  app.setAboutPanelOptions({
    applicationName: 'Kaptin',
    copyright: 'Kaptin is a fork of Kap.\nKap copyright © Wulkano, MIT licence.'
  });

  // Show the menu bar icon before the slower start-up work below.
  initializeTray();

  await prepareNext('./renderer');

  initializeGlobalAccelerators();
  setUpExportsListeners();

  for (const scheme of ['kaptin', 'kap']) {
    if (!app.isDefaultProtocolClient(scheme)) {
      app.setAsDefaultProtocolClient(scheme);
    }
  }

  if (filesToOpen.length > 0) {
    track('editor/opened/startup');
    openFiles(...filesToOpen);
    hasActiveRecording();
  } else if (
    !(await hasActiveRecording()) &&
    !app.getLoginItemSettings().wasOpenedAtLogin &&
    ensureScreenCapturePermissions() &&
    (!settings.get('recordAudio') || hasMicrophoneAccess())
  ) {
    windowManager.cropper?.open();
  }

  // Work that nothing above depends on: run it after the first window is up.
  setImmediate(() => {
    initializePlugins();
    initializeDevices();
    initializeAnalytics();
    prefetchApps().catch(error => console.log('Could not list apps for Open With', error));

    // Ensure the app is in the Applications folder
    enforceMacOSAppLocation();
  });
})();

// Kaptin lives in the menu bar: closing the last window must not quit it.
// (This event has no event object; Kap called `event.preventDefault()` on it and threw.)
app.on('window-all-closed', () => {
  app.dock.hide();
});

app.on('will-finish-launching', () => {
  app.on('open-url', (event, url) => {
    event.preventDefault();
    handleDeepLink(url);
  });
});

const runQuitCleanup = async () => {
  await Promise.race([
    (async () => {
      await stopRecordingWithNoEdit();
      cleanPastRecordings();
    })(),
    new Promise(resolve => {
      setTimeout(resolve, QUIT_CLEANUP_TIMEOUT_MS);
    })
  ]).catch(error => {
    console.log('Error while cleaning up before quit', error);
  });
};

app.on('before-quit', event => {
  if (quitCleanup === 'done') {
    return;
  }

  event.preventDefault();

  if (quitCleanup === 'running') {
    return;
  }

  quitCleanup = 'running';
  runQuitCleanup().finally(() => {
    quitCleanup = 'done';
    app.quit();
  });
});

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.on(signal, () => {
    app.quit();
  });
}
