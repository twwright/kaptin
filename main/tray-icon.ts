import {nativeImage, nativeTheme, NativeImage, Tray} from 'electron';
import {isMenuBarDark} from './utils/menu-bar-appearance';

// Kaptin's menu bar icon, drawn the way Theseus draws its own (Sources/WindowBar/Brand.swift in
// ~/windowbar): the same 2.5 pt blocks on a 3 pt pitch with 0.6 pt corners, plain blocks white or
// black to suit the menu bar and the accent in colour, so it can't be a template image.
//
// The mark is the viewfinder: four corner brackets round a 3x3 core.
//   idle       the core's corners are red round a plain centre; its edges are empty (an X)
//   recording  "flip": the red hops between the corners and the edges, a soft blink. It only
//              animates while recording.
//   paused     the core's outer columns are red, its middle column empty: a pause sign
// design/kaptin/idle-options.html and menubar-animations.html have the alternatives considered.

export type TrayIconState = 'idle' | 'recording' | 'paused';

// Electron truncates a 22.5 pt image (Theseus's canvas) to 22 pt, so the canvas is 23 pt, with the
// 20.5 pt mark set on whole pixels one point in.
const canvas = 23;
const pitch = 3;
const block = 2.5;
const radius = 0.6;
const origin = 1;

export type Rgba = [number, number, number, number];
const red: Rgba = [1, 0x3B / 255, 0x30 / 255, 1];
const onDark: Rgba = [1, 1, 1, 1];
const onLight: Rgba = [0, 0, 0, 0.85];

const brackets: Array<[number, number]> = [
  [0, 0], [0, 1], [1, 0], [0, 5], [0, 6], [1, 6],
  [5, 0], [6, 0], [6, 1], [5, 6], [6, 5], [6, 6]
];

/** Core spot `i` is row 2 + i / 3, column 2 + i % 3 of the 7x7 grid. */
const coreSpot = (i: number): [number, number] => [2 + Math.floor(i / 3), 2 + (i % 3)];
const corners = new Set([0, 2, 6, 8]);
const edges = new Set([1, 3, 5, 7]);
const pauseSpots = new Set([0, 3, 6, 2, 5, 8]);

/** Flip: each pose holds for `flipHold`, then the red moves over `flipFade`. One period is two poses. */
const flipHold = 300;
const flipFade = 120;
const flipPeriod = 2 * (flipHold + flipFade);
/** Changing state (idle, recording, paused) eases between the two looks over this long. */
const changeTime = 260;
/** Recording repeats every flip period, so its frames are drawn once and cached; ~30 fps. */
const loopFrames = 28;
const frameTime = flipPeriod / loopFrames;

const now = () => performance.now();
const clamp = (x: number) => Math.min(Math.max(x, 0), 1);
const mod = (a: number, n: number) => ((a % n) + n) % n;
const lerp = (a: number, b: number, k: number) => a + ((b - a) * k);
const easeInOut = (x: number) => x < 0.5 ? 4 * x * x * x : 1 - ((((-2 * x) + 2) ** 3) / 2);
const mix = (a: Rgba, b: Rgba, k: number): Rgba => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k), lerp(a[3], b[3], k)];

// MARK: drawing

export type Mark = {x: number; y: number; size: number; colour: Rgba};

const samples = 4;

/** Raw premultiplied BGRA pixels of the blocks at `scale`. */
export const rasterize = (marks: Mark[], scale: number): Buffer => {
  const size = canvas * scale;
  const acc = new Float32Array(size * size * 4);
  for (const mark of marks) {
    const [r, g, b, alpha] = mark.colour;
    if (alpha <= 0.001 || mark.size <= 0.001) {
      continue;
    }

    const half = block * mark.size / 2;
    const corner = radius * mark.size;
    const inner = half - corner;
    const x0 = Math.max(0, Math.floor((mark.x - half) * scale));
    const x1 = Math.min(size - 1, Math.ceil((mark.x + half) * scale));
    const y0 = Math.max(0, Math.floor((mark.y - half) * scale));
    const y1 = Math.min(size - 1, Math.ceil((mark.y + half) * scale));

    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        let inside = 0;
        for (let sy = 0; sy < samples; sy++) {
          for (let sx = 0; sx < samples; sx++) {
            const qx = Math.abs(((px + ((sx + 0.5) / samples)) / scale) - mark.x) - inner;
            const qy = Math.abs(((py + ((sy + 0.5) / samples)) / scale) - mark.y) - inner;
            if (Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) <= corner) {
              inside++;
            }
          }
        }

        if (inside === 0) {
          continue;
        }

        const a = alpha * inside / (samples * samples);
        const i = ((py * size) + px) * 4;
        acc[i] = (b * a) + (acc[i] * (1 - a));
        acc[i + 1] = (g * a) + (acc[i + 1] * (1 - a));
        acc[i + 2] = (r * a) + (acc[i + 2] * (1 - a));
        acc[i + 3] = a + (acc[i + 3] * (1 - a));
      }
    }
  }

  const out = Buffer.alloc(acc.length);
  for (const [i, value] of acc.entries()) {
    out[i] = Math.round(value * 255);
  }

  return out;
};

const toImage = (marks: Mark[]): NativeImage => {
  const image = nativeImage.createEmpty();
  for (const scale of [2, 1]) {
    image.addRepresentation({scaleFactor: scale, width: canvas * scale, height: canvas * scale, buffer: rasterize(marks, scale)});
  }

  return image;
};

/** Centre of grid cell (row, col), in points. */
const cellCentre = (row: number, col: number) => ({
  x: origin + (col * pitch) + (block / 2),
  y: origin + (row * pitch) + (block / 2)
});

// MARK: the core's looks

/** One core block: how red it is, how present (0 is an empty spot), and its size. */
type Cell = {heat: number; presence: number; size: number};
type Core = Cell[];

const blend = (a: Core, b: Core, k: number): Core => a.map((c, i) => ({
  heat: lerp(c.heat, b[i].heat, k),
  presence: lerp(c.presence, b[i].presence, k),
  size: lerp(c.size, b[i].size, k)
}));

const idleCore: Core = Array.from({length: 9}, (_, i) => ({heat: corners.has(i) ? 1 : 0, presence: edges.has(i) ? 0 : 1, size: 1}));
const pausedCore: Core = Array.from({length: 9}, (_, i) => ({heat: 1, presence: pauseSpots.has(i) ? 1 : 0, size: 1}));

/** Flip at `t` ms into recording: it starts on the idle X, then the red hops to the edges and back. */
const flipCore = (t: number): Core => {
  const p = mod(t, flipPeriod);
  const half = flipHold + flipFade;
  // 0 while the corners are red, 1 while the edges are.
  const k = easeInOut(p < half ? clamp((p - flipHold) / flipFade) : 1 - clamp((p - half - flipHold) / flipFade));
  return Array.from({length: 9}, (_, i) => {
    if (edges.has(i)) {
      // Empty edges grow in as they turn red.
      return {heat: k, presence: k, size: lerp(0.3, 1, k)};
    }

    return {heat: corners.has(i) ? 1 - k : 0, presence: 1, size: 1};
  });
};

// MARK: animation

export class TrayIcon {
  private state: TrayIconState = 'idle';
  /** When the current state began, and the core it eases in from. */
  private since = Number.NEGATIVE_INFINITY;
  private from: Core = idleCore;
  private timer?: NodeJS.Timeout;
  private appearanceTimer?: NodeJS.Timeout;
  private dark = true;
  private tray?: Tray;
  private readonly loopCache = new Map<string, NativeImage>();
  private shown?: string;

  /** Starts drawing into `tray`, and redraws whenever the menu bar turns light or dark. */
  attach(tray: Tray) {
    this.tray = tray;
    this.dark = isMenuBarDark();
    this.draw();
    const recheck = () => {
      const dark = isMenuBarDark();
      if (dark !== this.dark) {
        this.dark = dark;
        this.draw();
      }
    };

    nativeTheme.on('updated', recheck);
    this.appearanceTimer = setInterval(recheck, 2000);
  }

  set(state: TrayIconState) {
    if (state === this.state) {
      return;
    }

    const t = now();
    this.from = this.core(t);
    this.state = state;
    this.since = t;
    this.run();
  }

  /** The core the current state is heading for, at `t`. */
  private target(t: number): Core {
    switch (this.state) {
      case 'recording':
        return flipCore(t - this.since);
      case 'paused':
        return pausedCore;
      default:
        return idleCore;
    }
  }

  private core(t: number): Core {
    const k = easeInOut(clamp((t - this.since) / changeTime));
    return k >= 1 ? this.target(t) : blend(this.from, this.target(t), k);
  }

  private busy(t: number) {
    return this.state === 'recording' || t < this.since + changeTime;
  }

  private run() {
    if (this.timer) {
      return;
    }

    this.timer = setInterval(() => {
      const t = now();
      this.draw(t);
      if (!this.busy(t)) {
        clearInterval(this.timer);
        this.timer = undefined;
      }
    }, frameTime);
  }

  private draw(t = now()) {
    if (!this.tray || this.tray.isDestroyed()) {
      return;
    }

    // Once recording has eased in, the icon only repeats the flip: draw each frame once and cache it.
    // Redrawing the menu bar every frame cost a fifth of a CPU core while recording.
    if (this.state !== 'recording' || t < this.since + changeTime) {
      this.shown = undefined;
      this.tray.setImage(toImage(this.marks(t)));
      return;
    }

    const frame = Math.round(mod(t - this.since, flipPeriod) / frameTime) % loopFrames;
    const key = `${this.dark ? 'dark' : 'light'}:${frame}`;
    if (key === this.shown) {
      return;
    }

    let image = this.loopCache.get(key);
    if (!image) {
      // The same moment of the flip one whole period in, after the ease from the last state.
      image = toImage(this.marks(this.since + flipPeriod + (frame * frameTime)));
      this.loopCache.set(key, image);
    }

    this.shown = key;
    this.tray.setImage(image);
  }

  /** Every block's position, size and colour at time `t`. */
  marks(t = now(), dark = this.dark): Mark[] {
    const plain = dark ? onDark : onLight;
    const marks: Mark[] = brackets.map(([row, col]) => ({...cellCentre(row, col), size: 1, colour: plain}));
    for (const [i, c] of this.core(t).entries()) {
      const colour = mix(plain, red, c.heat);
      marks.push({...cellCentre(...coreSpot(i)), size: c.size, colour: [colour[0], colour[1], colour[2], colour[3] * c.presence]});
    }

    return marks;
  }

  destroy() {
    clearInterval(this.timer);
    clearInterval(this.appearanceTimer);
  }
}
