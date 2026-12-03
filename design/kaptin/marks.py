#!/usr/bin/env python3
"""Kaptin mark explorations, in the Theseus pixel-block system.

Same rules as design/theseus (windowbar): rounded blocks on a fixed pitch, white on an ink squircle,
and exactly one idea carried by the accent colour. For Kaptin the accent is record red.

Run:  python3 design/kaptin/marks.py  ->  design/kaptin/svg/*.svg and design/kaptin/marks.html
"""
import os

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "svg")
os.makedirs(OUT, exist_ok=True)

INK, WHITE, RED = "#141414", "#FFFFFF", "#FF3B30"
PITCH, SIZE, RADIUS = 14, 12, 3

_CORNER = [  # Apple continuous corner (top-right), offsets from the corner in units of r
    ("L", [(1.52866471, 0)]),
    ("C", [(1.08849323, 0), (0.86840689, 0.02221255), (0.66993427, 0.06549600)]),
    ("L", [(0.63149399, 0.07491100)]),
    ("C", [(0.37282392, 0.16905899), (0.16906013, 0.37282401), (0.07491176, 0.63149399)]),
    ("C", [(0.02221272, 0.86840701), (0, 1.08849299), (0, 1.52866483)]),
]


def squircle(x, y, w, h, r):
    def corner(f):
        return [k + " ".join(f"{a:.2f} {b:.2f}" for a, b in (f(dx * r, dy * r) for dx, dy in pts)) for k, pts in _CORNER]
    segs = (corner(lambda dx, dy: (x + w - dx, y + dy)) + corner(lambda dx, dy: (x + w - dy, y + h - dx))
            + corner(lambda dx, dy: (x + dx, y + h - dy)) + corner(lambda dx, dy: (x + dy, y + dx)))
    return f"M{x + 1.52866483 * r:.2f} {y} " + " ".join(segs) + " Z"


# '#' = white block, 'R' = the accent block(s), '.' = empty.
MARKS = {
    "01-rec-ring": (
        "Rec ring. Kap's ring icon, rebuilt in blocks, with the record light at its centre.",
        [".###.",
         "#...#",
         "#.R.#",
         "#...#",
         ".###."]),
    "02-big-ring": (
        "Big ring. A rounder ring on a 7 grid; the record light sits in the hole.",
        ["..###..",
         ".#...#.",
         "#.....#",
         "#..R..#",
         "#.....#",
         ".#...#.",
         "..###.."]),
    "03-viewfinder": (
        "Viewfinder. Four corner brackets of a camera frame, recording in the middle.",
        ["##...##",
         "#.....#",
         ".......",
         "...R...",
         ".......",
         "#.....#",
         "##...##"]),
    "04-camcorder": (
        "Camcorder. Viewfinder brackets with the REC light top-left, where camcorders put it.",
        ["##...##",
         "#R....#",
         ".......",
         ".......",
         ".......",
         "#.....#",
         "##...##"]),
    "05-marquee": (
        "Marquee. Kap's dashed selection box: drag out an area, it records.",
        ["#.#.#.#",
         ".......",
         "#.....#",
         "...R...",
         "#.....#",
         ".......",
         "#.#.#.#"]),
    "06-filmstrip": (
        "Film strip. Sprocket holes and one live frame.",
        ["#.#.#.#",
         "#######",
         "#.....#",
         "#..R..#",
         "#.....#",
         "#######",
         "#.#.#.#"]),
    "07-captains-hat": (
        "Captain's hat. The Kap-tin pun: a peaked cap whose badge is the record light.",
        ["..###..",
         ".#####.",
         "###R###",
         "#######",
         ".......",
         ".#####.",
         "..###.."]),
    "08-k-rec": (
        "K, recording. A block K whose kick ends in the record light.",
        ["#...#",
         "#..#.",
         "#.#..",
         "##...",
         "#.#..",
         "#..#.",
         "#...R"]),
}


def blocks(grid, fill, accent, x0, y0, pitch=PITCH, size=SIZE, r=RADIUS, accent_op=1):
    out = []
    for row, line in enumerate(grid):
        for col, ch in enumerate(line):
            if ch == ".":
                continue
            is_accent = ch == "R"
            op = f' opacity="{accent_op}"' if is_accent and accent_op != 1 else ""
            out.append(f'<rect x="{x0 + col * pitch:.2f}" y="{y0 + row * pitch:.2f}" width="{size}" height="{size}" '
                       f'rx="{r}" fill="{accent if is_accent else fill}"{op}/>')
    return "".join(out)


def extent(grid, pitch=PITCH, size=SIZE):
    rows, cols = len(grid), max(len(l) for l in grid)
    return (cols - 1) * pitch + size, (rows - 1) * pitch + size


def mark_svg(grid, fill=INK, accent=RED):
    w, h = extent(grid)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 {w + 8} {h + 8}">'
            + blocks(grid, fill, accent, 0, 0) + "</svg>\n")


TILE = squircle(100, 100, 824, 824, 185.4)
SHADOW = ('<filter id="d" x="-10%" y="-10%" width="120%" height="125%">'
          '<feDropShadow dx="0" dy="10" stdDeviation="12" flood-opacity=".28"/></filter>')


def icon_svg(grid, top="#2A2A2C", bottom="#111112", fill=WHITE, accent=RED, art=520):
    """macOS 1024 grid: 824 body at 100,100. The mark's longer side is scaled to `art` units."""
    w, h = extent(grid)
    s = art / max(w, h)
    tx, ty = 512 - w * s / 2, 512 - h * s / 2
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><defs>' + SHADOW
            + f'<linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{top}"/>'
            f'<stop offset="1" stop-color="{bottom}"/></linearGradient></defs>'
            f'<path d="{TILE}" fill="url(#t)" filter="url(#d)"/>'
            f'<g transform="translate({tx:.2f} {ty:.2f}) scale({s:.4f})">{blocks(grid, fill, accent, 0, 0)}</g></svg>\n')


PAGE_HEAD = '''<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Kaptin marks</title><style>
body{margin:0;font:14px/1.5 -apple-system,BlinkMacSystemFont,sans-serif;color:#141414;background:#F4F2EE}
main{max-width:1180px;margin:0 auto;padding:40px}
h1{font:600 36px/1 -apple-system,"SF Pro Display",sans-serif;letter-spacing:-.02em;margin:0 0 6px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:18px;margin-top:28px}
.c{background:#fff;border-radius:16px;padding:18px;display:flex;flex-direction:column;gap:10px}
.c .icons{display:flex;align-items:flex-end;gap:10px}.c .big{width:150px;height:150px}.c .sm{width:32px;height:32px}.c .xs{width:16px;height:16px}.c .icons svg{display:block}
.c b{font-size:13px}.c p{margin:0;font-size:12px;color:#6e6e73}
</style></head><body><main><h1>Kaptin marks</h1><p style="color:#6e6e73;margin:0">Theseus block system, record-red accent. Shown at 150, 32 and 16 px.</p><div class="grid">
'''

if __name__ == "__main__":
    cards = []
    for name, (blurb, grid) in MARKS.items():
        with open(os.path.join(OUT, f"{name}-icon.svg"), "w") as f:
            f.write(icon_svg(grid))
        with open(os.path.join(OUT, f"{name}.svg"), "w") as f:
            f.write(mark_svg(grid))
        title = name.split("-", 1)[1].replace("-", " ")
        ico = icon_svg(grid).strip()
        sized = lambda cls: ico.replace("<svg ", f'<svg class="{cls}" ', 1).replace('id="d"', f'id="d{name}{cls}"').replace('url(#d)', f'url(#d{name}{cls})').replace('id="t"', f'id="t{name}{cls}"').replace('url(#t)', f'url(#t{name}{cls})')
        cards.append(f'<div class="c"><div class="icons">{sized("big")}{sized("sm")}{sized("xs")}</div>'
                     f'<b>{name[:2]} · {title}</b><p>{blurb}</p></div>')
    with open(os.path.join(HERE, "marks.html"), "w") as f:
        f.write(PAGE_HEAD + "\n".join(cards) + "</div></main></body></html>\n")
    print("wrote", len(MARKS), "marks to", OUT)
