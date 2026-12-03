# Native helper sources

Kap 3.6.0 shipped these helpers as prebuilt **x86_64-only** executables inside npm packages. On Apple silicon they ran under Rosetta, which is what triggers macOS's *Support Ending for Intel-based Apps* notice. Without Rosetta they fail with `EBADARCH` (`Unknown system error -86`). Kaptin builds every helper from source with `native/build.sh` (arm64 by default, and `ARCHS="arm64 x86_64"` for universal binaries). `scripts/install-native.js` then installs the binaries over the npm copies.

| Kaptin source | Replaces binary in npm package | Upstream | Commit | Licence |
|---|---|---|---|---|
| `open-with/` | `mac-open-with/open-with` | github.com/karaggeorge/mac-open-with | f698f19 | MIT |
| `audio-devices/` | `macos-audio-devices/audio-devices` | github.com/karaggeorge/macos-audio-devices | 5b5db17 | MIT (`audio-devices/LICENSE`) |
| `mac-windows/MacWindows/`, `mac-windows/ActivateWindow/` | `mac-windows/scripts/*` | github.com/karaggeorge/mac-windows | 3a48eef | MIT |
| `app-icon/` | `node-mac-app-icon/run` | github.com/sallar/node-mac-app-icon | f9c9367 | MIT (`app-icon/LICENSE`) |
| `screen-capture-permissions/` | `mac-screen-capture-permissions/screen-capture-permissions` | new for Kaptin; same CLI contract as the 1.x package (prints `true`/`false`) | n/a | MIT (Kaptin) |
| gifsicle 1.92, built from the tarball in the npm package | `gifsicle/vendor/gifsicle` | github.com/kohler/gifsicle | 1.92 | GPL-2.0 (unchanged, separate executable) |
| `third_party/SwiftCLI/` | (library for audio-devices) | github.com/jakeheis/SwiftCLI | 6.0.3 | MIT (`third_party/SwiftCLI/LICENSE`) |
| `third_party/Commander/` | (library for app-icon) | github.com/kylef/Commander | 0.9.1 | BSD (`third_party/Commander/LICENSE`) |

Changes from upstream: the Swift sources are compiled directly with `swiftc`. Swift 6's PackageDescription no longer links these packages' old manifests. Apart from that, the sources are unmodified.

`ffmpeg-static` and `aperture` already ship arm64 builds. Kap's x86_64 ffmpeg came from packaging the arm64 app on an Intel CI machine, because `ffmpeg-static` downloads the binary for the installing machine's architecture. `scripts/after-pack.js` now fails any build whose app bundle contains a Mach-O file without an arm64 slice.
