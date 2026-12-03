import {app} from 'electron';
import {initialize, enable} from '@electron/remote/main';

// Electron 14 removed the built-in `remote` module, which Kap's renderer uses throughout (settings, menus,
// dialogs, the current window). @electron/remote is the extracted copy of the same module; it has to be
// enabled for each web contents. All of Kaptin's windows load its own bundled pages.
// TODO: replace with IPC through a preload script, then turn on contextIsolation.
initialize();

app.on('web-contents-created', (_, webContents) => {
  enable(webContents);
});
