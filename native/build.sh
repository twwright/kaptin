#!/bin/bash
# Builds Kaptin's macOS helper binaries from source, natively for Apple silicon.
#
# Kap 3.6.0 shipped these as prebuilt x86_64-only executables inside npm packages. Under Rosetta that triggers
# macOS's "Support Ending for Intel-based Apps" warning, and without Rosetta they fail with EBADARCH (-86).
# Upstream sources and licences are listed in native/NOTICE.md.
#
# Output: native/bin/<name>. scripts/install-native.js copies them over the x86_64 copies in node_modules.
# Usage: native/build.sh            (ARCHS="arm64 x86_64" native/build.sh builds universal binaries)
set -euo pipefail

cd "$(dirname "$0")"
HERE="$PWD"
BIN="$HERE/bin"
WORK="${TMPDIR:-/tmp}/kaptin-native-build"
ARCHS="${ARCHS:-arm64}"
MIN_MACOS="13.0"
SWIFTC="xcrun swiftc"
CLANG="xcrun clang"

rm -rf "$WORK"
mkdir -p "$BIN" "$WORK"

# Builds a Swift executable for each arch, then lipo's them together.
#   swift_exe <name> "<space-separated library deps>" <sources...>
swift_exe() {
	local name="$1" deps="$2"; shift 2
	local slices=()
	for arch in $ARCHS; do
		local out="$WORK/$name-$arch" flags=()
		for dep in $deps; do
			flags+=(-I "$WORK/$dep-$arch" "$WORK/$dep-$arch/lib$dep.a")
		done
		$SWIFTC -O -swift-version 5 -target "$arch-apple-macos$MIN_MACOS" "${flags[@]+"${flags[@]}"}" "$@" -o "$out"
		strip -x "$out"
		slices+=("$out")
	done
	lipo -create "${slices[@]}" -output "$BIN/$name"
	echo "built $name ($(lipo -archs "$BIN/$name"))"
}

# Builds a Swift library as a static archive plus module, for each arch.
swift_lib() {
	local name="$1" dir="$2"
	for arch in $ARCHS; do
		local out="$WORK/$name-$arch"
		mkdir -p "$out"
		(cd "$out" && $SWIFTC -O -swift-version 5 -target "$arch-apple-macos$MIN_MACOS" -parse-as-library \
			-module-name "$name" -emit-module -emit-module-path "$out/$name.swiftmodule" \
			-emit-library -static -o "$out/lib$name.a" $(find "$dir" -name '*.swift' | sort))
	done
}

swift_lib SwiftCLI "$HERE/third_party/SwiftCLI/Sources/SwiftCLI"
swift_lib Commander "$HERE/third_party/Commander/Sources/Commander"

swift_exe open-with "" "$HERE"/open-with/*.swift
swift_exe audio-devices SwiftCLI "$HERE"/audio-devices/*.swift
swift_exe MacWindows "" "$HERE"/mac-windows/MacWindows/*.swift
swift_exe ActivateWindow "" "$HERE"/mac-windows/ActivateWindow/*.swift
swift_exe app-icon Commander "$HERE"/app-icon/*.swift
swift_exe screen-capture-permissions "" "$HERE"/screen-capture-permissions/*.swift

# gifsicle (C), from the source tarball the gifsicle npm package ships.
GIFSICLE_TARBALL="$(cd "$HERE/.." && node -p "require.resolve('gifsicle/package.json').replace('package.json', 'vendor/source/gifsicle-1.92.tar.gz')")"
slices=()
for arch in $ARCHS; do
	src="$WORK/gifsicle-$arch"
	mkdir -p "$src"
	tar -xzf "$GIFSICLE_TARBALL" -C "$src" --strip-components 1
	(cd "$src" && CC="$CLANG" CFLAGS="-O2 -arch $arch -mmacosx-version-min=$MIN_MACOS" \
		./configure --disable-gifview --disable-gifdiff --host="$([[ $arch == arm64 ]] && echo aarch64 || echo x86_64)-apple-darwin" >/dev/null \
		&& make -j"$(sysctl -n hw.ncpu)" >/dev/null)
	strip -x "$src/src/gifsicle"
	slices+=("$src/src/gifsicle")
done
lipo -create "${slices[@]}" -output "$BIN/gifsicle"
echo "built gifsicle ($(lipo -archs "$BIN/gifsicle"))"
