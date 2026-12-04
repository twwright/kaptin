'use strict';
// electron-builder afterPack hook: fail the build if anything in the app would need Rosetta.
// Kap 3.6.0's "Apple silicon" build shipped eight x86_64-only helpers; this stops that recurring.
const fs = require('fs');
const path = require('path');
const {execFileSync} = require('child_process');

const MACHO_MAGICS = new Set([0xFEEDFACF, 0xCFFAEDFE, 0xCAFEBABE, 0xBEBAFECA]);

const isMachO = file => {
  const fd = fs.openSync(file, 'r');
  try {
    const buffer = Buffer.alloc(4);
    return fs.readSync(fd, buffer, 0, 4, 0) === 4 && MACHO_MAGICS.has(buffer.readUInt32BE(0));
  } finally {
    fs.closeSync(fd);
  }
};

const walk = function * (dir) {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isSymbolicLink()) {
      continue;
    }

    if (entry.isDirectory()) {
      yield * walk(full);
    } else if (entry.isFile() && fs.statSync(full).size >= 4) {
      yield full;
    }
  }
};

exports.default = async context => {
  if (context.electronPlatformName !== 'darwin') {
    return;
  }

  // The windows load renderer/out/*.html; without a fresh `next export` the app starts with no UI.
  const cropperPage = path.join(context.packager.info.projectDir, 'renderer', 'out', 'cropper.html');
  if (!fs.existsSync(cropperPage)) {
    throw new Error('renderer/out is missing. Run `yarn build` (or the build-renderer script) before packaging.');
  }

  const app = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`);
  const offenders = [];
  let checked = 0;

  for (const file of walk(app)) {
    if (!isMachO(file)) {
      continue;
    }

    checked++;
    const archs = execFileSync('lipo', ['-archs', file], {encoding: 'utf8'}).trim().split(/\s+/);
    if (!archs.includes('arm64')) {
      offenders.push(`${path.relative(app, file)} (${archs.join(', ')})`);
    }
  }

  if (offenders.length > 0) {
    throw new Error(`These binaries have no arm64 slice and would run under Rosetta:\n  ${offenders.join('\n  ')}\n` +
      'Run `node scripts/install-native.js` and rebuild.');
  }

  console.log(`  • after-pack  all ${checked} Mach-O files in ${path.basename(app)} include arm64`);

  // Kaptin is built without a Developer ID (package.json sets mac.identity to null). Packaging edits
  // Info.plist and adds helpers, so seal the bundle here: Apple silicon will not run code without a
  // valid signature, and macOS privacy permissions are tied to it.
  // An ad-hoc signature's designated requirement is the build's own hash, so every build looks like a
  // new app and Screen Recording has to be granted again. A stable local certificate keeps it:
  // $KAPTIN_SIGN_IDENTITY, else "windowbar Local Signing" (Theseus's, made by
  // ~/windowbar/scripts/make-signing-cert.sh) if it's in the keychain, else ad-hoc.
  // To ship with a Developer ID instead, set mac.identity, re-enable hardenedRuntime and notarize.
  if (context.packager.platformSpecificBuildOptions.identity === null) {
    const identity = signingIdentity();
    const entitlements = path.join(context.packager.info.projectDir, 'build', 'entitlements.mac.inherit.plist');
    execFileSync('codesign', ['--force', '--deep', '--sign', identity, '--entitlements', entitlements, app], {stdio: 'inherit'});
    execFileSync('codesign', ['--verify', '--deep', '--strict', app], {stdio: 'inherit'});
    console.log(`  • after-pack  signed ${path.basename(app)} with ${identity === '-' ? 'an ad-hoc signature (permissions reset each build)' : `"${identity}"`}`);
  }
};

const LOCAL_IDENTITY = 'windowbar Local Signing';

const signingIdentity = () => {
  if (process.env.KAPTIN_SIGN_IDENTITY) {
    return process.env.KAPTIN_SIGN_IDENTITY;
  }

  try {
    // Without -v: the self-signed certificate is "not trusted", but codesign uses it all the same.
    const identities = execFileSync('security', ['find-identity', '-p', 'codesigning'], {encoding: 'utf8'});
    if (identities.includes(`"${LOCAL_IDENTITY}"`)) {
      return LOCAL_IDENTITY;
    }
  } catch {}

  return '-';
};
