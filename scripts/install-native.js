#!/usr/bin/env node
'use strict';
// Installs Kaptin's source-built helpers (native/bin, from native/build.sh) over the prebuilt x86_64-only
// executables that several npm dependencies ship. Runs on postinstall; builds the helpers first if needed.
// See native/NOTICE.md.
const fs = require('fs');
const path = require('path');
const {execFileSync} = require('child_process');

const root = path.join(__dirname, '..');
const bin = path.join(root, 'native', 'bin');

const targets = {
  'open-with': 'mac-open-with/open-with',
  'audio-devices': 'macos-audio-devices/audio-devices',
  MacWindows: 'mac-windows/scripts/MacWindows',
  ActivateWindow: 'mac-windows/scripts/ActivateWindow',
  'app-icon': 'node-mac-app-icon/run',
  'screen-capture-permissions': 'mac-screen-capture-permissions/screen-capture-permissions',
  gifsicle: 'gifsicle/vendor/gifsicle'
};

if (process.platform !== 'darwin') {
  console.log('install-native: not macOS, skipping');
  process.exit(0);
}

const missing = Object.keys(targets).filter(name => !fs.existsSync(path.join(bin, name)));
if (missing.length > 0) {
  console.log(`install-native: building ${missing.join(', ')} (native/build.sh)`);
  execFileSync(path.join(root, 'native', 'build.sh'), {stdio: 'inherit'});
}

for (const [name, target] of Object.entries(targets)) {
  const destination = path.join(root, 'node_modules', target);
  if (!fs.existsSync(path.dirname(destination))) {
    throw new Error(`install-native: ${path.dirname(target)} is not installed`);
  }

  fs.copyFileSync(path.join(bin, name), destination);
  fs.chmodSync(destination, 0o755);
}

console.log(`install-native: installed ${Object.keys(targets).length} native helpers`);
