import {nativeImage, nativeTheme, NativeImage, Tray} from 'electron';
import {isMenuBarDark} from './utils/menu-bar-appearance';

// Kaptin's menu bar icon, drawn the way Theseus draws its own (Sources/WindowBar/Brand.swift in
// ~/windowbar): the same 2.5 pt blocks on a 3 pt pitch with 0.6 pt corners, plain blocks white or
// black to suit the menu bar and the accent in colour, so it can't be a template image.
//
// The mark is the viewfinder: four corner brackets round a 3x3 core.
//   idle       one red block, at the top right of the core
//   recording  red swirls clockwise from that block round the core and into its centre, then a
//              white-hot glint runs round the ring; it only animates while recording
//   paused     the core's outer columns are red: a pause sign
// design/kaptin/menubar-animations.html has the other animations that were considered.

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
const glintColour: Rgba = [1, 0.82, 0.8, 1];
const onDark: Rgba = [1, 1, 1, 1];
const onLight: Rgba = [0, 0, 0, 0.85];

const brackets: Array<[number, number]> = [
  [0, 0], [0, 1], [1, 0], [0, 5], [0, 6], [1, 6],
  [5, 0], [6, 0], [6, 1], [5, 6], [6, 5], [6, 6]
];

/** Core spot `i` is row 2 + i / 3, column 2 + i % 3 of the 7x7 grid. */
const coreSpot = (i: number): [number, number] => [2 + Math.floor(i / 3), 2 + (i % 3)];
const centre = 4;
/** The red block while idle: the core's top right. */
const idleSpot = 2;
/** The core's outer ring, clockwise from the idle block. */
const ring = [2, 5, 8, 7, 6, 3, 0, 1];
/** Recording start: the ring clockwise from the idle block, then the centre. */
const swirl = [...ring, centre];
const pauseSpots = new Set([0, 3, 6, 2, 5, 8]);

/** Recording start: each block of the swirl turns red over this long, one after another. */
const step = 70;
const leadIn = swirl.length * step;
/** The glint: time to move one block, fade in and out, brightness, and tail length in blocks. */
const glintStep = 85;
const glintFade = 220;
const glintStrength = 0.9;
const glintTail = 2;
/** Fades between idle and paused, and how far apart neighbouring blocks start them. */
const fadeTime = 140;
const fadeStagger = 35;
/** One lap of the glint, and the frames it's drawn in. The lap repeats, so its frames are drawn once
 * and cached: redrawing the menu bar every frame cost a fifth of a CPU core while recording. */
const lap = ring.length * glintStep;
const lapFrames = 20;
const frameTime = lap / lapFrames; // 34 ms, about 30 fps

const now = () => performance.now();
const clamp = (x: number) => Math.min(Math.max(x, 0), 1);
const mod = (a: number, n: number) => ((a % n) + n) % n;
const mix = (a: Rgba, b: Rgba, k: number): Rgba => [
  a[0] + ((b[0] - a[0]) * k),
  a[1] + ((b[1] - a[1]) * k),
  a[2] + ((b[2] - a[2]) * k),
  a[3] + ((b[3] - a[3]) * k)
];

// MARK: drawing

export type Mark = {x: number; y: number; colour: Rgba};

const samples = 4;

/** Raw premultiplied BGRA pixels of the blocks at `scale`. */
export const rasterize = (marks: Mark[], scale: number): Buffer => {
  const size = canvas * scale;
  const acc = new Float32Array(size * size * 4);
  const half = block / 2;
  const inner = half - radius;
  for (const mark of marks) {
    const [r, g, b, alpha] = mark.colour;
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
            if (Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) <= radius) {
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

// MARK: animation

/** How red one core block is, fading from `from` to `to` over `duration` from `start`. */
type Heat = {from: number; to: number; start: number; duration: number};

const heatAt = (h: Heat, t: number) => h.from + ((h.to - h.from) * clamp((t - h.start) / h.duration));

/** A comet's brightness `d` blocks behind its head (d in [0, ring length)). */
const comet = (d: number) => d < 1 ? d : Math.max(0, 1 - ((d - 1) / glintTail));

export class TrayIcon {
  private state: TrayIconState = 'idle';
  private readonly heat: Heat[] = Array.from({length: 9}, (_, spot) => {
    const value = spot === idleSpot ? 1 : 0;
    return {from: value, to: value, start: 0, duration: fadeTime};
  });

  /** When the glint's first lap starts, and when it began fading out (if it has). */
  private glintStart = Number.POSITIVE_INFINITY;
  private glintEnd = Number.POSITIVE_INFINITY;
  private timer?: NodeJS.Timeout;
  private appearanceTimer?: NodeJS.Timeout;
  private dark = true;
  private tray?: Tray;
  private readonly lapCache = new Map<string, NativeImage>();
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

    this.state = state;
    const t = now();

    if (state === 'recording') {
      // Red swirls from the idle block clockwise round the core and into the centre, then the
      // glint sets off round the ring from the idle block.
      for (const [k, spot] of swirl.entries()) {
        this.fadeTo(spot, 1, t + (k * step), step);
      }

      this.glintStart = t + leadIn;
      this.glintEnd = Number.POSITIVE_INFINITY;
    } else {
      this.glintEnd = Math.min(this.glintEnd, t);
      const hot = (spot: number) => state === 'paused' ? pauseSpots.has(spot) : spot === idleSpot;
      let k = 0;
      for (const spot of swirl) {
        this.fadeTo(spot, hot(spot) ? 1 : 0, t + (k++ * fadeStagger), fadeTime);
      }
    }

    this.run();
  }

  private fadeTo(spot: number, to: number, start: number, duration: number) {
    const h = this.heat[spot];
    if (h.to === to && now() >= h.start + h.duration) {
      return;
    }

    this.heat[spot] = {from: heatAt(h, now()), to, start, duration};
  }

  /** How bright the glint is on `spot` at `t`, from 0 to 1. */
  private glint(spot: number, t: number) {
    const k = ring.indexOf(spot);
    if (k < 0 || t < this.glintStart) {
      return 0;
    }

    const elapsed = t - this.glintStart;
    const strength = clamp(elapsed / glintFade) * (1 - clamp((t - this.glintEnd) / glintFade));
    return strength * glintStrength * comet(mod((elapsed / glintStep) - k, ring.length));
  }

  private busy(t: number) {
    return this.state === 'recording' ||
      t < this.glintEnd + glintFade ||
      this.heat.some(h => t < h.start + h.duration);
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

    // Once the swirl is done and the glint is at full strength, the icon only repeats the lap.
    const steady = this.state === 'recording' && t >= this.glintStart + glintFade &&
      this.heat.every(h => t >= h.start + h.duration);
    if (!steady) {
      this.shown = undefined;
      this.tray.setImage(toImage(this.marks(t)));
      return;
    }

    const frame = Math.round(mod(t - this.glintStart, lap) / frameTime) % lapFrames;
    const key = `${this.dark ? 'dark' : 'light'}:${frame}`;
    if (key === this.shown) {
      return;
    }

    let image = this.lapCache.get(key);
    if (!image) {
      // The same moment of the lap, one whole lap in, when the glint is at full strength.
      image = toImage(this.marks(this.glintStart + lap + (frame * frameTime)));
      this.lapCache.set(key, image);
    }

    this.shown = key;
    this.tray.setImage(image);
  }

  /** Every block's position and colour at time `t`. */
  marks(t = now(), dark = this.dark): Mark[] {
    const plain = dark ? onDark : onLight;
    const marks: Mark[] = brackets.map(([row, col]) => ({...cellCentre(row, col), colour: plain}));
    for (let spot = 0; spot < 9; spot++) {
      const colour = mix(mix(plain, red, heatAt(this.heat[spot], t)), glintColour, this.glint(spot, t));
      marks.push({...cellCentre(...coreSpot(spot)), colour});
    }

    return marks;
  }

  destroy() {
    clearInterval(this.timer);
    clearInterval(this.appearanceTimer);
  }
}
