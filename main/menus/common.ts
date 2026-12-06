import delay from 'delay';
import {app, dialog} from 'electron';
import {supportedVideoExtensions} from '../common/constants';
import {getCurrentMenuItem, MenuItemId} from './utils';
import {openFiles} from '../utils/open-files';
import {windowManager} from '../windows/manager';

export const getPreferencesMenuItem = () => ({
  id: MenuItemId.preferences,
  label: 'Preferences…',
  accelerator: 'Command+,',
  click: () => windowManager.preferences?.open()
});

export const getAboutMenuItem = () => ({
  id: MenuItemId.about,
  label: `About ${app.name}`,
  click: () => {
    windowManager.cropper?.close();
    app.focus();
    app.showAboutPanel();
  }
});

export const getOpenFileMenuItem = () => ({
  id: MenuItemId.openVideo,
  label: 'Open Video…',
  accelerator: 'Command+O',
  click: async () => {
    windowManager.cropper?.close();

    await delay(200);

    app.focus();
    const {canceled, filePaths} = await dialog.showOpenDialog({
      filters: [{name: 'Videos', extensions: supportedVideoExtensions}],
      properties: ['openFile', 'multiSelections']
    });

    if (!canceled && filePaths) {
      openFiles(...filePaths);
    }
  }
});

export const getRecordingsMenuItem = () => ({
  label: 'Recordings…',
  click: () => windowManager.gallery?.open()
});

export const getExportHistoryMenuItem = () => ({
  label: 'Export History',
  click: () => windowManager.exports?.open(),
  enabled: getCurrentMenuItem(MenuItemId.exportHistory)?.enabled ?? false,
  id: MenuItemId.exportHistory
});
