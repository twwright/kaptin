import fs from 'fs';
import path from 'path';
import {execFileSync} from 'child_process';
import {app} from 'electron';

// Kaptin has its own bundle ID, so it gets a new profile folder. On first launch, copy the user's Kap
// preferences and installed plugins across once, so switching keeps their settings. Kap's own files are
// left untouched. Must run before anything constructs an electron-store (settings, flags, histories).
const FILES = ['config.json', 'flags.json', 'export-usage-history.json', 'fps-usage-history.json', 'usage-history.json', 'record-plugin-state.json'];
const MARKER = '.migrated-from-kap';

export const migrateFromKap = () => {
  try {
    const userData = app.getPath('userData');
    const kapData = path.join(path.dirname(userData), 'Kap');

    if (fs.existsSync(path.join(userData, MARKER)) || fs.existsSync(path.join(userData, 'config.json')) || !fs.existsSync(kapData)) {
      return;
    }

    fs.mkdirSync(userData, {recursive: true});

    for (const file of FILES) {
      const source = path.join(kapData, file);
      if (fs.existsSync(source)) {
        fs.copyFileSync(source, path.join(userData, file));
      }
    }

    const kapPlugins = path.join(kapData, 'plugins');
    if (fs.existsSync(path.join(kapPlugins, 'package.json'))) {
      execFileSync('/bin/cp', ['-R', kapPlugins, path.join(userData, 'plugins')]);
    }

    fs.writeFileSync(path.join(userData, MARKER), new Date().toISOString());
    console.log(`Imported Kap settings and plugins from ${kapData}`);
  } catch (error) {
    console.error('Could not import Kap settings', error);
  }
};

// Runs on import: main/index.ts imports this module first, before any store is created.
migrateFromKap();
