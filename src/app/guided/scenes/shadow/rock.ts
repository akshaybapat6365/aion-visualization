/*
 * Rock that nobody has built. Lines run along its layers, rise over the ridges
 * and break off in the hollows; they swell where the stone turns to the light.
 */

import { Body, Plate, clamp, curve, lerp, profile, smooth } from './engrave';
import type { Pt } from './engrave';

/** Smooth chance over a plane: the same place always has the same value, from 0 to 1. */
export function field(seed: number): (x: number, y: number) => number {
  const salt = Math.imul(seed, 1274126177);
  const at = (ix: number, iy: number): number => {
    let h = (Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ salt) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  /* this runs some hundred thousand times for one cave, so it makes no arrays */
  return (x, y) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const u = fx * fx * (3 - 2 * fx);
    const v = fy * fy * (3 - 2 * fy);
    const above = lerp(at(ix, iy), at(ix + 1, iy), u);
    return lerp(above, lerp(at(ix, iy + 1), at(ix + 1, iy + 1), u), v);
  };
}

export interface RockLook {
  /** Pixels between two lines, and the widest line. */
  gap: number;
  weight: number;
  /** Size of the largest bulge, in pixels, and how much longer than high it is. */
  size: number;
  stretch?: number;
  /** Fall of the layers, as a slope. */
  lean?: number;
  seed: number;
  light?: Pt;
  /** Light on a place, from 0 to about 1.2; below zero nothing is cut. */
  tone: (x: number, y: number) => number;
  /** How far the hollows are lit, from 0 to 1. */
  fill?: (x: number, y: number) => number;
}

/** Engraves the rock between two heights. */
export function rock(plate: Plate, [x0, y0, x1, y1]: readonly [number, number, number, number], look: RockLook): void {
  const { gap, weight, size, stretch = 1.9, lean = 0.12, light = [0.55, -0.83], tone, fill } = look;
  const [wide, fine, warp] = [field(look.seed), field(look.seed + 7), field(look.seed + 19)];
  /* ridges: the surface folds sharply along lines and is smooth between them */
  const height = (x: number, y: number): number => {
    const px = x / (size * stretch);
    const py = (y - lean * x) / size;
    const bend = 1.1 * (warp(px * 1.3, py * 1.3) - 0.5);
    const a = 1 - Math.abs(2 * wide(px + bend, py + bend * 0.7) - 1);
    const b = 1 - Math.abs(2 * fine(px * 2.7 - bend, py * 2.7) - 1);
    return a * 0.68 + b * 0.32;
  };
  const step = 4.2;
  const parts = Math.max(8, Math.round((x1 - x0) / step));
  const drop = Math.abs(lean) * (x1 - x0);
  const rows = Math.ceil((y1 - y0 + drop + size) / gap);
  const e = size * 0.045;
  for (let row = 0; row < rows; row += 1) {
    const base = y0 - (lean > 0 ? drop : 0) - size * 0.4 + row * gap;
    let run: Pt[] = [];
    let wideAt: number[] = [];
    const flush = (): void => {
      if (run.length > 2) {
        const widths = wideAt;
        const last = run.length - 1;
        plate.cut(run, (t) => widths[Math.round(t * last)] * Math.min(1, 0.2 + 5 * Math.min(t, 1 - t)), 'shade');
      }
      run = [];
      wideAt = [];
    };
    for (let part = 0; part <= parts; part += 1) {
      const x = lerp(x0, x1, part / parts);
      const y = base + lean * (x - x0);
      /* a ridge lifts a line by a third of its size at most: what lies farther away is never seen */
      if (y <= y0 || y >= y1 + size * 0.34) {
        flush();
        continue;
      }
      const h = height(x, y);
      const py = y - h * size * 0.34;
      const bright = py > y0 && py < y1 ? tone(x, py) : -1;
      if (bright <= 0) {
        flush();
        continue;
      }
      const turn = (height(x + light[0] * e, y + light[1] * e) - height(x - light[0] * e, y - light[1] * e)) * 5.4;
      const open = fill ? fill(x, py) : 0;
      const lit = bright * Math.max(clamp(0.5 - turn, 0.02, 1.15) * smooth(0.2, 0.42, h), 0.62 * open);
      if (lit > 0.1) {
        run.push([x, py]);
        wideAt.push(weight * clamp(0.3 + lit, 0, 1.25));
      } else flush();
    }
    flush();
  }
}

/** A crack in the rock, as a black line that runs out. */
export const crack = (plate: Plate, points: readonly Pt[], width: number): void => {
  plate.cut(curve(points, false, 5), (t) => width * (1 - 0.85 * t) * Math.min(1, 0.3 + 6 * t), 'cover');
};

/** A block of stone in front: its outline is rough, its lit side is cut and its far side stays dark. */
export function boulder(plate: Plate, points: readonly Pt[], look: RockLook & { thin: number; thick: number }): void {
  const shape = curve(points, true, 5);
  const xs = shape.map(([x]) => x);
  const ys = shape.map(([, y]) => y);
  const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] as const;
  plate.cover(shape);
  plate.hatch(shape, 0.35, look.gap, look.weight, { tone: (x, y) => look.tone(x, y) * (0.95 - 0.9 * smooth(box[1], box[3], y) + 0.35 * smooth(box[0], box[2], x)) });
  plate.contour(shape, look.thin, look.thick);
}

/** A drop of stone that has grown from the roof. */
export function icicle(plate: Plate, x: number, y: number, long: number, wide: number, weight: number, bend = 0): void {
  const body = new Body([[x, y], [x + bend * 0.4, y + long * 0.5], [x + bend, y + long]], profile([1.3, 0.72, 0.42, 0.06].map((k) => (k * wide) / 2)), undefined, 18);
  plate.cover(body.outline(0, 1, 12));
  plate.round(body, 2.3, weight * 0.8, { bulge: 0.6 });
  for (const v of [-1, 1]) plate.cut(body.edge(v, 0.02, 1, 12), (t) => weight * (v > 0 ? 1.25 : 0.8) * (1 - 0.55 * t));
}
