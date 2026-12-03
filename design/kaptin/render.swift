// Draws Kaptin's shipped raster assets from the viewfinder grid (design/kaptin/brand.py is the SVG twin).
//   build/icon.icns                         app icon, every size from 16 to 1024
//   static/menubarDefaultTemplate(@2x).png  tray, idle
//   static/pauseTemplate(@2x).png           tray, paused
//   static/menubar-loading/loading_NNNNNTemplate(@2x).png
//                                           tray, recording: the centre grows into a stop square, then holds
// Usage (from the repo root): swift design/kaptin/render.swift
import AppKit

let root = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)

// The mark on a 7x7 grid. "#" is a white block, "R" the record-red block.
let viewfinder = ["##...##", "#.....#", ".......", "...R...", ".......", "#.....#", "##...##"]
let pause = ["##...##", "#.....#", "..R.R..", "..R.R..", "..R.R..", "#.....#", "##...##"]
// Order the stop square's nine cells fill in, centre first then clockwise from the top.
let stopOrder = [(3, 3), (2, 3), (2, 4), (3, 4), (4, 4), (4, 3), (4, 2), (3, 2), (2, 2)]

func rgb(_ hex: UInt32, _ alpha: CGFloat = 1) -> CGColor {
    CGColor(srgbRed: CGFloat((hex >> 16) & 0xFF) / 255, green: CGFloat((hex >> 8) & 0xFF) / 255,
            blue: CGFloat(hex & 0xFF) / 255, alpha: alpha)
}

let white = rgb(0xFFFFFF), red = rgb(0xFF3B30)

/// Apple's continuous-corner rounded rect (the macOS icon shape), in y-down coordinates.
func squircle(_ r: CGRect, radius k: CGFloat) -> CGPath {
    let corner: [(String, [(CGFloat, CGFloat)])] = [
        ("L", [(1.52866471, 0)]),
        ("C", [(1.08849323, 0), (0.86840689, 0.02221255), (0.66993427, 0.06549600)]),
        ("L", [(0.63149399, 0.07491100)]),
        ("C", [(0.37282392, 0.16905899), (0.16906013, 0.37282401), (0.07491176, 0.63149399)]),
        ("C", [(0.02221272, 0.86840701), (0, 1.08849299), (0, 1.52866483)]),
    ]
    let maps: [(CGFloat, CGFloat) -> CGPoint] = [
        { dx, dy in CGPoint(x: r.maxX - dx, y: r.minY + dy) },
        { dx, dy in CGPoint(x: r.maxX - dy, y: r.maxY - dx) },
        { dx, dy in CGPoint(x: r.minX + dx, y: r.maxY - dy) },
        { dx, dy in CGPoint(x: r.minX + dy, y: r.minY + dx) },
    ]
    let p = CGMutablePath()
    p.move(to: CGPoint(x: r.minX + 1.52866483 * k, y: r.minY))
    for m in maps {
        for (kind, pts) in corner {
            let q = pts.map { m($0.0 * k, $0.1 * k) }
            if kind == "L" { p.addLine(to: q[0]) } else { p.addCurve(to: q[2], control1: q[0], control2: q[1]) }
        }
    }
    p.closeSubpath()
    return p
}

/// A y-down bitmap context of `px` square pixels.
func canvas(_ px: Int) -> CGContext {
    let ctx = CGContext(data: nil, width: px, height: px, bitsPerComponent: 8, bytesPerRow: 0,
                        space: CGColorSpace(name: CGColorSpace.sRGB)!,
                        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    ctx.translateBy(x: 0, y: CGFloat(px))
    ctx.scaleBy(x: 1, y: -1)
    return ctx
}

func save(_ ctx: CGContext, _ url: URL) {
    try! FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
    let rep = NSBitmapImageRep(cgImage: ctx.makeImage()!)
    try! rep.representation(using: .png, properties: [:])!.write(to: url)
}

/// Draws `grid` with cells of `size` on `pitch`, origin (x0, y0). `colour` picks each cell's colour or nil to skip.
func drawGrid(_ ctx: CGContext, _ grid: [String], x0: CGFloat, y0: CGFloat, pitch: CGFloat, size: CGFloat,
              radius: CGFloat, colour: (Int, Int, Character) -> CGColor?) {
    for (row, line) in grid.enumerated() {
        for (col, ch) in line.enumerated() where ch != "." {
            guard let c = colour(row, col, ch) else { continue }
            let rect = CGRect(x: x0 + CGFloat(col) * pitch, y: y0 + CGFloat(row) * pitch, width: size, height: size)
            ctx.addPath(CGPath(roundedRect: rect, cornerWidth: radius, cornerHeight: radius, transform: nil))
            ctx.setFillColor(c)
            ctx.fillPath()
        }
    }
}

// MARK: app icon

func appIcon(_ px: Int) -> CGContext {
    let ctx = canvas(px)
    let s = CGFloat(px) / 1024
    // 824pt body inset 100pt, with the same soft drop shadow as Theseus.
    let body = CGRect(x: 100 * s, y: 100 * s, width: 824 * s, height: 824 * s)
    let tile = squircle(body, radius: 185.4 * s)
    ctx.saveGState()
    ctx.setShadow(offset: CGSize(width: 0, height: -10 * s), blur: 24 * s, color: rgb(0x000000, 0.28))
    ctx.addPath(tile); ctx.setFillColor(rgb(0x111112)); ctx.fillPath()
    ctx.restoreGState()
    ctx.saveGState()
    ctx.addPath(tile); ctx.clip()
    let gradient = CGGradient(colorsSpace: CGColorSpace(name: CGColorSpace.sRGB)!,
                              colors: [rgb(0x2A2A2C), rgb(0x111112)] as CFArray, locations: [0, 1])!
    ctx.drawLinearGradient(gradient, start: CGPoint(x: 0, y: body.minY), end: CGPoint(x: 0, y: body.maxY), options: [])
    ctx.restoreGState()

    // The mark is 96 units wide on the 14/12 pitch and is scaled to 520 of 1024 units.
    // At 16 and 32 px that geometry lands between pixels, so snap to whole-pixel cells instead.
    var pitch = 14 * 520 / 96 * s, size = 12 * 520 / 96 * s
    if px <= 32 {
        pitch = (pitch).rounded(); size = max(1, (size).rounded())
        if px == 16 { pitch = 1; size = 1 }
    }
    let extent = 6 * pitch + size
    let origin = ((CGFloat(px) - extent) / 2).rounded(px <= 32 ? .down : .toNearestOrAwayFromZero)
    drawGrid(ctx, viewfinder, x0: px <= 32 ? origin : (CGFloat(px) - extent) / 2,
             y0: px <= 32 ? origin : (CGFloat(px) - extent) / 2, pitch: pitch, size: size,
             radius: px <= 32 ? size * 0.2 : 3 * 520 / 96 * s) { _, _, ch in ch == "R" ? red : white }
    return ctx
}

func writeIcns() {
    let iconset = FileManager.default.temporaryDirectory.appendingPathComponent("Kaptin.iconset")
    try? FileManager.default.removeItem(at: iconset)
    try! FileManager.default.createDirectory(at: iconset, withIntermediateDirectories: true)
    for base in [16, 32, 128, 256, 512] {
        save(appIcon(base), iconset.appendingPathComponent("icon_\(base)x\(base).png"))
        save(appIcon(base * 2), iconset.appendingPathComponent("icon_\(base)x\(base)@2x.png"))
    }
    let out = root.appendingPathComponent("build/icon.icns")
    let p = Process()
    p.executableURL = URL(fileURLWithPath: "/usr/bin/iconutil")
    p.arguments = ["-c", "icns", iconset.path, "-o", out.path]
    try! p.run(); p.waitUntilExit()
    precondition(p.terminationStatus == 0, "iconutil failed")
    save(appIcon(1024), root.appendingPathComponent("design/kaptin/final/icon-dark-1024.png"))
    print("wrote", out.path)
}

// MARK: tray (18 pt template images: black + alpha, macOS recolours them)

/// @2x is a 36 px canvas, cells of 4 on a 5 pitch (34 px mark, 1 px margin).
/// @1x is 18 px, solid 2 px cells (14 px mark, 2 px margin): there is no room for gaps.
func tray(_ grid: [String], scale: Int, show: (Int, Int, Character) -> Bool = { _, _, _ in true }) -> CGContext {
    let px = 18 * scale
    let ctx = canvas(px)
    let (pitch, size, origin): (CGFloat, CGFloat, CGFloat) = scale == 2 ? (5, 4, 1) : (2, 2, 2)
    drawGrid(ctx, grid, x0: origin, y0: origin, pitch: pitch, size: size, radius: scale == 2 ? 1 : 0) { r, c, ch in
        show(r, c, ch) ? rgb(0x000000) : nil
    }
    return ctx
}

func writeTray() {
    let stat = root.appendingPathComponent("static")
    for scale in [1, 2] {
        let suffix = scale == 2 ? "@2x" : ""
        save(tray(viewfinder, scale: scale), stat.appendingPathComponent("menubarDefaultTemplate\(suffix).png"))
        save(tray(pause, scale: scale), stat.appendingPathComponent("pauseTemplate\(suffix).png"))
    }

    // Recording: main/tray.ts steps one frame every 20 ms until a file is missing, then holds the last frame.
    // Each of the nine stop-square cells appears in turn and holds for 3 frames (~0.55 s in all).
    let dir = stat.appendingPathComponent("menubar-loading")
    try? FileManager.default.removeItem(at: dir)
    let frames = stopOrder.count * 3
    let stopGrid = ["##...##", "#.....#", "..###..", "..###..", "..###..", "#.....#", "##...##"]
    for frame in 0..<frames {
        let shown = Set(stopOrder.prefix(frame / 3 + 1).map { "\($0.0),\($0.1)" })
        for scale in [1, 2] {
            let ctx = tray(stopGrid, scale: scale) { r, c, _ in
                !(2...4).contains(r) || !(2...4).contains(c) || shown.contains("\(r),\(c)")
            }
            let name = String(format: "loading_%05dTemplate%@.png", frame, scale == 2 ? "@2x" : "")
            save(ctx, dir.appendingPathComponent(name))
        }
    }
    print("wrote tray icons and \(frames) recording frames to", stat.path)
}

writeIcns()
writeTray()
