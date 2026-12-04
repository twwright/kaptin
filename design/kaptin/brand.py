#!/usr/bin/env python3
"""Kaptin brand set, built from the chosen mark: the viewfinder (#03 in marks.py), refined.

Four camera-frame corner brackets in white blocks round a core of four record-red blocks in an X
about one white block: the frame is what you select, the red is the recording. (The 2026-12-04
refinement; marks.py keeps the original single red block. Options: idle-options.html.)

Run:  python3 design/kaptin/brand.py  ->  design/kaptin/final/*.svg and final/index.html
The PNG/ICNS assets the app ships are drawn by design/kaptin/render.swift from the same grid.
"""
import os

from marks import INK, WHITE, RED, MARKS, blocks, icon_svg, mark_svg, squircle

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "final")
os.makedirs(OUT, exist_ok=True)

GRID = ["##...##", "#.....#", "..R.R..", "...#...", "..R.R..", "#.....#", "##...##"]
# Menu bar states. The app draws these itself, animated,
# in main/tray-icon.ts; these stills are for the brand sheet. Recording is the flip's other pose: red on the edges.
IDLE = GRID
RECORDING = ["##...##", "#.....#", "..#R#..", "..R#R..", "..#R#..", "#.....#", "##...##"]
PAUSE = ["##...##", "#.....#", "..R.R..", "..R.R..", "..R.R..", "#.....#", "##...##"]


def menubar(grid, plain):
    """23 pt colour image on Theseus's menu bar grid: 2.5 pt blocks, 3 pt pitch, 0.6 pt corners.
    Plain blocks are white on a dark menu bar and black at 85% on a light one."""
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 23 23" width="23" height="23">'
            + blocks(grid, plain, RED, 1, 1, pitch=3, size=2.5, r=0.6) + "</svg>\n")


def clear_icon():
    """Glass: a 16% white tile with a soft white edge, as in the Theseus clear icon."""
    edge = (f'<path d="{squircle(102, 102, 820, 820, 184.5)}" fill="none" stroke="#FFFFFF" '
            'stroke-opacity=".7" stroke-width="4"/>')
    base = icon_svg(GRID, top="#FFFFFF", bottom="#FFFFFF")
    base = base.replace('fill="url(#t)"', 'fill="url(#t)" fill-opacity=".16"', 1)
    return base.replace("<g transform", edge + "<g transform", 1)


FILES = {
    # app icons (macOS 26 appearances)
    "icon-dark.svg": icon_svg(GRID),
    "icon-light.svg": icon_svg(GRID, top="#FBFAF7", bottom="#ECE9E2", fill=INK),
    "icon-clear.svg": clear_icon(),
    "icon-tinted.svg": icon_svg(GRID, accent="#FFFFFF"),
    # marks on transparent backgrounds
    "mark-color.svg": mark_svg(GRID, INK, RED),
    "mark-color-reversed.svg": mark_svg(GRID, WHITE, RED),
    "mark-mono-black.svg": mark_svg(GRID, INK, INK),
    "mark-mono-white.svg": mark_svg(GRID, WHITE, WHITE),
    "mark-mono-red.svg": mark_svg(GRID, RED, RED),
    # menu bar states
    **{f"menubar-{state}-{bar}.svg": menubar(grid, plain)
       for state, grid in (("idle", IDLE), ("recording", RECORDING), ("paused", PAUSE))
       for bar, plain in (("dark", "#FFFFFF"), ("light", "#000000D9"))},
}


def inline(name, cls=""):
    """Inline an SVG (the preview pane renders local pages as static snapshots, so <img src> can break)."""
    svg = FILES[name].strip()
    uid = name.replace(".", "-") + cls
    svg = svg.replace('id="d"', f'id="d{uid}"').replace("url(#d)", f"url(#d{uid})")
    svg = svg.replace('id="t"', f'id="t{uid}"').replace("url(#t)", f"url(#t{uid})")
    return svg.replace("<svg ", f'<svg class="{cls}" ', 1)


def page():
    css = '''body{margin:0;font:14px/1.5 -apple-system,BlinkMacSystemFont,sans-serif;color:#141414;background:#fff}
main{max-width:1120px;margin:0 auto;padding:48px 40px 72px}
h1{font:600 44px/1 -apple-system,"SF Pro Display",sans-serif;letter-spacing:-.025em;margin:0}
h2{font:600 12px/1 -apple-system,BlinkMacSystemFont,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#6e6e73;margin:56px 0 16px}
svg{display:block}.hero{display:flex;align-items:center;gap:28px}.hero svg{width:150px;height:150px}
.row{display:flex;gap:16px;flex-wrap:wrap}
.card{border-radius:16px;padding:24px 20px 14px;display:flex;flex-direction:column;align-items:center;gap:10px;min-width:180px}
.card svg{width:140px;height:140px}.card span{font-size:12px;color:#6e6e73}
.paper{background:#F4F2EE}.night{background:#1c1c1e}.night span{color:#a1a1a6}.lock.night span{color:#fff}
.wall{background:radial-gradient(120% 90% at 20% 10%,#f2a65a 0,#c4557a 40%,#4b3c8f 75%,#1f2a5c 100%)}.wall span{color:#fff}
.check{background:#fafafa}.checkd{background:#141414}.checkd span{color:#a1a1a6}
.ladder{display:flex;align-items:flex-end;gap:24px;padding:24px 28px;border-radius:16px}
.ladder figure{margin:0;display:flex;flex-direction:column;align-items:center;gap:6px;font-size:12px;color:#6e6e73}
.lock{display:flex;align-items:center;gap:16px;padding:30px 36px;border-radius:16px}.lock svg{width:46px;height:46px}
.lock span{font:600 40px/1 -apple-system,"SF Pro Display",sans-serif;letter-spacing:-.025em}
.mb{height:30px;border-radius:10px;display:flex;align-items:center;justify-content:flex-end;gap:16px;padding:0 14px;font-size:13px;font-weight:500;margin-bottom:10px}
.mb svg{width:23px;height:23px}.mbl{background:#f3f3f5}.mbd{background:#2a2a2e;color:#f5f5f7}
.sw{display:flex;gap:12px}.sw div{width:150px;border-radius:12px;padding:56px 14px 12px;font:12px ui-monospace,"SF Mono",monospace}
code{font:12.5px ui-monospace,"SF Mono",monospace;background:#f0f0f3;padding:1px 5px;border-radius:5px}'''
    ladder = "".join(f'<figure><div style="width:{s}px;height:{s}px">{inline("icon-dark.svg", f"l{s}").replace("<svg ", f"<svg style=\"width:{s}px;height:{s}px\" ", 1)}</div>{s}</figure>'
                     for s in (256, 128, 64, 32, 16))
    states = "".join(f'<div class="mb {c}"><span>{label}</span>{inline(f, "i" + c)}<span>Thu 3 Dec 9:41</span></div>'
                     for c, bar in (("mbl", "light"), ("mbd", "dark"))
                     for f, label in ((f"menubar-idle-{bar}.svg", "Idle"), (f"menubar-recording-{bar}.svg", "Recording"),
                                      (f"menubar-paused-{bar}.svg", "Paused")))
    return f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Kaptin brand set</title><style>{css}</style></head><body><main>
<div class="hero">{inline("icon-dark.svg", "hero")}<div><h1>Kaptin</h1><p style="color:#6e6e73;margin:8px 0 0">Frame it. Record it.</p></div></div>
<h2>App icon</h2><div class="row">
<div class="card paper">{inline("icon-dark.svg", "a")}<span>Default</span></div>
<div class="card paper">{inline("icon-light.svg", "a")}<span>Light</span></div>
<div class="card wall">{inline("icon-clear.svg", "a")}<span>Clear</span></div>
<div class="card night">{inline("icon-tinted.svg", "a")}<span>Tinted</span></div></div>
<h2>Sizes</h2><div class="ladder paper">{ladder}</div>
<h2>Mark, transparent background</h2><div class="row">
<div class="card check">{inline("mark-color.svg", "m")}<span>Colour</span></div>
<div class="card checkd">{inline("mark-color-reversed.svg", "m")}<span>Colour, reversed</span></div>
<div class="card check">{inline("mark-mono-black.svg", "m")}<span>One colour, ink</span></div>
<div class="card checkd">{inline("mark-mono-white.svg", "m")}<span>One colour, white</span></div>
<div class="card check">{inline("mark-mono-red.svg", "m")}<span>One colour, red</span></div></div>
<h2>Lockup</h2><div class="row">
<div class="lock paper">{inline("mark-color.svg", "k")}<span>Kaptin</span></div>
<div class="lock night" style="color:#fff">{inline("mark-color-reversed.svg", "k")}<span>Kaptin</span></div></div>
<h2>Menu bar (23 pt, colour, Theseus grid): idle, recording, paused</h2>{states}
<h2>Colour</h2><div class="sw">
<div style="background:#141414;color:#fff">Ink #141414</div>
<div style="background:#FF3B30;color:#fff">Record red #FF3B30</div>
<div style="background:#F4F2EE">Paper #F4F2EE</div></div>
<p style="color:#6e6e73;font-size:13px;margin-top:40px">SVGs in <code>design/kaptin/final/</code> from <code>python3 design/kaptin/brand.py</code>.
App icon and tray PNGs from <code>swift design/kaptin/render.swift</code>.</p>
</main></body></html>
'''


if __name__ == "__main__":
    for name, data in FILES.items():
        with open(os.path.join(OUT, name), "w") as f:
            f.write(data)
    with open(os.path.join(OUT, "index.html"), "w") as f:
        f.write(page())
    print("wrote", len(FILES), "files + index.html to", OUT)
