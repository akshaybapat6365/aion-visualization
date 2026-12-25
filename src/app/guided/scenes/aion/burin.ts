/* What all parts of this plate share: the measure, the weight of the line, and a few strokes that every form needs. */

import { Body, Plate, chance, clamp, curve, inside, lerp, smooth } from './engrave';
import type { Ink, Pt } from './engrave';

/** All forms are given in units: the wheel has a radius of 1000 and its hub is the zero point. */
export interface Burin {
  plate: Plate;
  /** Pixels for one unit. */
  k: number;
  /** Weight of a plain line in pixels. */
  w: number;
}

export const scaled = (points: readonly Pt[], k: number, x = 0, y = 0): Pt[] => points.map(([px, py]) => [(px + x) * k, (py + y) * k] as Pt);
export const flip = (points: readonly Pt[], side: number): Pt[] => points.map(([x, y]) => [x * side, y] as Pt);

/** A closed form that is the same on both sides of the middle line; the points run down its right side. */
export const twofold = (half: readonly Pt[]): Pt[] => {
  const right = half.filter((_, index) => index > 0 && index < half.length - 1);
  return [...half, ...right.reverse().map(([x, y]) => [-x, y] as Pt)];
};

/** Filled round spot. */
export function dot({ plate }: Burin, [x, y]: Pt, radius: number, ink: Ink = 'line'): void {
  const ring: Pt[] = Array.from({ length: 18 }, (_, index) => [x + Math.cos(index * 0.4488) * radius * 0.5, y + Math.sin(index * 0.4488) * radius * 0.5] as Pt);
  plate.cut(ring, () => radius * 1.02, ink);
}

/** Lines that run along a body; the darker the place, the more of them. */
export function strands(plate: Plate, body: Body, count: number, width: number, options: { from?: number; to?: number; seed?: number; ink?: Ink; lift?: number } = {}): void {
  const { from = 0.05, to = 0.94, seed = 1, ink = 'shade', lift = 0 } = options;
  const random = chance(seed);
  for (let index = 0; index < count; index += 1) {
    const v = -1 + (2 * (index + 0.5)) / count;
    const dark = clamp(body.shade(0.5, v) + lift);
    const start = from + random() * 0.24 * (1 - dark);
    const end = to - random() * 0.36 * (1 - dark);
    const parts = 9;
    plate.cut(Array.from({ length: parts + 1 }, (_, part) => body.at(lerp(start, end, part / parts), v)), width * lerp(0.55, 1.2, dark), ink);
  }
}

/** Short hairs that follow the form. The light gives how bright a place is; where it is 0 the paper stays black. */
export function fur(
  { plate, k, w }: Burin,
  outline: readonly Pt[],
  options: { gap: number; long: number; flow: (x: number, y: number) => Pt; light: (x: number, y: number) => number; seed?: number },
): void {
  const { gap, long, flow, light, seed = 7 } = options;
  const random = chance(seed);
  const xs = outline.map((point) => point[0]);
  const ys = outline.map((point) => point[1]);
  const x1 = Math.max(...xs);
  const y1 = Math.max(...ys);
  let row = 0;
  for (let y = Math.min(...ys); y < y1; y += gap * 0.86, row += 1) {
    for (let x = Math.min(...xs) + (row % 2) * gap * 0.5; x < x1; x += gap) {
      const sx = x + (random() - 0.5) * gap * 0.55;
      const sy = y + (random() - 0.5) * gap * 0.55;
      const pick = random();
      if (!inside(outline, sx, sy)) continue;
      const bright = light(sx / k, sy / k);
      if (bright <= 0.04 || bright < pick * 0.42) continue;
      let px = sx;
      let py = sy;
      const hair: Pt[] = [[px, py]];
      const reach = (long * lerp(0.7, 1.15, pick)) / 3;
      for (let part = 0; part < 3; part += 1) {
        const [dx, dy] = flow(px / k, py / k);
        const span = Math.hypot(dx, dy) || 1;
        px += (dx / span) * reach;
        py += (dy / span) * reach;
        hair.push([px, py]);
      }
      plate.cut(hair, (t) => w * lerp(0.42, 1.2, bright) * Math.min(1, 0.45 + 2.2 * t) * (1 - 0.72 * smooth(0.45, 1, t)), bright > 0.55 ? 'line' : 'shade');
    }
  }
}

export const soft = (points: readonly Pt[], closed = false, density = 8): Pt[] => curve(points, closed, density);
