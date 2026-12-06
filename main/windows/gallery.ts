import {ipcMain, nativeImage, shell} from 'electron';
import fs from 'fs';
import path from 'path';
import makeDir from 'make-dir';
import KapWindow from './kap-window';
import {windowManager} from './manager';
import {settings} from '../common/settings';
import {supportedVideoExtensions} from '../common/constants';
import {openFiles} from '../utils/open-files';
import {copyFilesToClipboard} from '../utils/copy-files-to-clipboard';

// The Recordings window: the saved recordings in the Save to Disk folder (Preferences › Save to),
// newest first, as a grid of thumbnails. Opened from the capture bar's recordings button and the menu
// bar's … menu. There's deliberately no delete: that would mean moving files to the Trash.

export type GalleryItem = {
  path: string;
  name: string;
  extension: string;
  size: number;
  modified: number;
  /** Videos open in the editor; GIFs and the rest open in their default app. */
  editable: boolean;
};

const mediaExtensions = new Set([...supportedVideoExtensions, 'gif', 'webm', 'apng']);

let galleryKapWindow: KapWindow | undefined;
let watcher: fs.FSWatcher | undefined;
let refreshTimer: NodeJS.Timeout | undefined;

const extensionOf = (file: string) => path.extname(file).slice(1).toLowerCase();

const listRecordings = async () => {
  const directory = settings.get('kapturesDir');
  await makeDir(directory);
  const entries = await fs.promises.readdir(directory, {withFileTypes: true});
  const items = await Promise.all(entries
    .filter(entry => entry.isFile() && !entry.name.startsWith('.') && mediaExtensions.has(extensionOf(entry.name)))
    .map(async (entry): Promise<GalleryItem | undefined> => {
      const file = path.join(directory, entry.name);
      try {
        const stat = await fs.promises.stat(file);
        const extension = extensionOf(entry.name);
        return {
          path: file,
          name: path.basename(entry.name, path.extname(entry.name)),
          extension,
          size: stat.size,
          modified: stat.mtimeMs,
          editable: supportedVideoExtensions.includes(extension)
        };
      } catch {
        return undefined;
      }
    }));

  return {
    directory,
    items: items.filter((item): item is GalleryItem => Boolean(item)).sort((a, b) => b.modified - a.modified)
  };
};

// Quick Look thumbnails, cached by path and modification time.
const thumbnails = new Map<string, string>();

const thumbnailFor = async (file: string, modified: number) => {
  const key = `${file}:${modified}`;
  const cached = thumbnails.get(key);
  if (cached !== undefined) {
    return cached;
  }

  let url = '';
  try {
    const image = await nativeImage.createThumbnailFromPath(file, {width: 480, height: 300});
    url = image.isEmpty() ? '' : image.toDataURL();
  } catch {}

  thumbnails.set(key, url);
  return url;
};

/** Is `file` inside the folder the gallery shows? Guards the actions the page can ask for. */
const isListed = (file: string) => path.dirname(path.resolve(file)) === path.resolve(settings.get('kapturesDir'));

const notifyChanged = () => {
  if (refreshTimer) {
    clearTimeout(refreshTimer);
  }

  // Exports arrive in a burst of writes; wait for them to settle.
  refreshTimer = setTimeout(() => {
    galleryKapWindow?.browserWindow.webContents.send('gallery-changed');
  }, 400);
};

const watchFolder = () => {
  watcher?.close();
  try {
    watcher = fs.watch(settings.get('kapturesDir'), notifyChanged);
  } catch {
    watcher = undefined;
  }
};

const openGalleryWindow = async () => {
  if (galleryKapWindow) {
    galleryKapWindow.browserWindow.show();
    galleryKapWindow.browserWindow.focus();
    return galleryKapWindow.browserWindow;
  }

  galleryKapWindow = new KapWindow({
    title: 'Recordings',
    width: 780,
    height: 540,
    minWidth: 460,
    minHeight: 360,
    fullscreenable: false,
    titleBarStyle: 'hiddenInset',
    frame: false,
    transparent: true,
    vibrancy: 'window',
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    },
    route: 'gallery'
  });

  const window = galleryKapWindow.browserWindow;
  window.on('close', () => {
    galleryKapWindow = undefined;
    watcher?.close();
    watcher = undefined;
  });

  watchFolder();
  await galleryKapWindow.whenReady();
  return window;
};

ipcMain.handle('gallery:list', async () => listRecordings());

ipcMain.handle('gallery:thumbnail', async (_, file: string, modified: number) => isListed(file) ? thumbnailFor(file, modified) : '');

ipcMain.handle('gallery:action', async (_, action: 'open' | 'reveal' | 'copy' | 'folder', file?: string) => {
  if (action === 'folder') {
    const directory = settings.get('kapturesDir');
    await makeDir(directory);
    await shell.openPath(directory);
    return;
  }

  if (!file || !isListed(file)) {
    return;
  }

  switch (action) {
    case 'open':
      if (supportedVideoExtensions.includes(extensionOf(file))) {
        await openFiles(file);
      } else {
        await shell.openPath(file);
      }

      break;
    case 'reveal':
      shell.showItemInFolder(file);
      break;
    case 'copy':
      await copyFilesToClipboard([file]);
      break;
    default:
      break;
  }
});

windowManager.setGallery({
  open: openGalleryWindow
});
