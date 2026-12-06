<p align="center">
  <img src="design/kaptin/final/icon-dark.svg" height="96" alt="Kaptin icon: four white corner brackets framing four red blocks in an X round a white centre">
  <h3 align="center">Kaptin</h3>
  <p align="center">Kap, kept alive: a native Apple silicon screen recorder</p>
</p>

Kaptin is a fork of [Kap](https://github.com/wulkano/kap) 3.6.0 by Wulkano. Kap is no longer maintained. On current macOS it shows *Support Ending for Intel-based Apps*, and on machines without Rosetta it fails with `Unknown system error -86`. Kaptin keeps Kap's interface, plugins and settings, and fixes what broke.

## What's different from Kap 3.6.0

**Runs natively on Apple silicon.** Kap's arm64 build still contained eight x86_64-only helper programs: ffmpeg, gifsicle, and the window-list, audio-device, open-with, app-icon and screen-permission helpers. Kaptin builds every helper from source (`native/`, with sources and licences in [native/NOTICE.md](native/NOTICE.md)). The build fails if anything in the app lacks an arm64 slice.

**Current runtime.** Kap ran on Electron 13 (Chromium 91, Node 14). Kaptin uses Electron 45 (Node 24), Next.js 15 with React 18 for the windows, and aperture 7 for recording. The renderer still uses the `remote` module, through `@electron/remote`. Recording still goes through `AVCaptureScreenInput`, because aperture 7 does not use ScreenCaptureKit yet.

**macOS fixes**
- Screen Recording permission is checked with `CGPreflightScreenCaptureAccess` and requested with `CGRequestScreenCaptureAccess`. This fixes the startup crash and the false "cannot record" warnings.
- The recorder gets 20 seconds to start instead of 5, and one automatic retry ("Could not start recording within 5 seconds").
- Quitting no longer hangs when the recorder stops responding ("can only be quit from Activity Monitor").
- Permission dialogs point to System Settings.

**Faster**
- The capture-area selector opens immediately. A ready window per display is kept hidden instead of building a new one on each click.
- The menu bar icon appears before the rest of start-up runs.
- Menus no longer start helper programs on every click. Audio devices and app icons are cached, and the window list is built when its menu opens.
- Exports seek straight to the trimmed range instead of decoding from the start of the recording. WebM encoding uses multiple threads. Editor previews of HEVC files are converted on the media engine.

**Private.** Kap's Sentry error reporting, analytics switch and auto-updater are gone. Kaptin sends nothing anywhere. Errors are logged locally and can be copied from the error dialog.

**Easy to switch.** On first launch Kaptin copies your Kap preferences and installed plugins; Kap's own files are left alone. Kap plugins keep working: Kaptin is version 1.0 but tells plugins it is Kap 3.7.0, and handles both `kaptin://` and `kap://` links.

## Use

Click the menu bar icon to choose an area to record, then press record. Click the icon again to stop.

> Tip: while recording, Option-click the menu bar icon to pause, or right-click for more options.

The first launch asks for Screen Recording access. Allow Kaptin in **System Settings › Privacy & Security › Screen & System Audio Recording**, then reopen it.

## Build

Requirements: macOS 13 or later on Apple silicon, Xcode Command Line Tools (for `swiftc`), Node 22 or later, Yarn 1.

```bash
yarn install         # also builds the native helpers (native/build.sh) and installs them
yarn dist            # → dist/Kaptin-<version>-arm64.dmg
yarn run pack        # → dist/mac-arm64/Kaptin.app, without a DMG
```

Other scripts: `yarn start` (run from source), `yarn build-native` (rebuild the helpers; `ARCHS="arm64 x86_64"` makes them universal), `yarn icons` (regenerate the icon and tray images from `design/kaptin`), `yarn test:main` (converter and recording tests).

A packaged build run from `dist/` offers to move itself to /Applications, which replaces any installed Kaptin. Choose Quit to keep the installed copy.

Builds are signed with a local self-signed certificate when one is in the keychain: `$KAPTIN_SIGN_IDENTITY`, else "windowbar Local Signing" (Theseus's; create it with `~/windowbar/scripts/make-signing-cert.sh`). macOS ties Screen Recording access to the signature, and that certificate keeps it the same across builds, so the permission survives reinstalls. Without one, builds are ad-hoc signed and need the permission granted again after each install. To distribute Kaptin, set `build.mac.identity` to a Developer ID, turn `hardenedRuntime` back on, and notarize.

## Brand

The mark frames a capture area with four corner brackets round four red blocks in an X about a white centre. It uses the same pixel-block system as Theseus. The interface follows Theseus too: ink and glass surfaces with a lit top edge, grouped settings cards, capsule buttons and springy motion, with red kept for recording. The record button is the mark with its core in red, and the selection handles are blocks. The menu bar icon is drawn on Theseus's menu bar grid (2.5 pt blocks on a 3 pt pitch), in white or black to suit the menu bar, the same X at rest. While recording, the red flips between the corners and the edges (`main/tray-icon.ts`; the alternatives considered are in `design/kaptin/idle-options.html` and `menubar-animations.html`). Shared tokens live in `renderer/utils/global-styles.tsx`. Sources: `design/kaptin/marks.py` (explorations), `brand.py` (SVG set and `final/index.html`), and `render.swift` (app icon and menu bar images).

## Licence

MIT, like Kap. Kap is copyright © Wulkano. See [LICENSE.md](LICENSE.md) and [native/NOTICE.md](native/NOTICE.md) for the bundled helpers.
