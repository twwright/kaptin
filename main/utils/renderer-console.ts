import {app} from 'electron';

// Copy renderer console output into the main-process log, so renderer errors show up alongside main-process
// ones. Kap used electron-timber for this; its renderer preload relied on the removed `remote` module.
const writers = {
  debug: console.debug,
  info: console.log,
  warning: console.warn,
  error: console.error
};

app.on('web-contents-created', (_, webContents) => {
  webContents.on('console-message', ({level, message, sourceId, lineNumber}) => {
    const location = level === 'error' || level === 'warning' ? ` (${sourceId}:${lineNumber})` : '';
    (writers[level] ?? console.log)(`renderer › ${message}${location}`);
  });
});
