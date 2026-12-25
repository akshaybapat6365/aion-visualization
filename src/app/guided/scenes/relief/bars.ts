/*
 * The two bars, built like the pillars of a church door. In the shaft run lines that swell until they close:
 * full where there is much of a thing, thin where there is little, and nothing where there is none. The head
 * and the foot say the same: solid metal, or an empty outline.
 */

import { Body, Plate, clamp, curve, ellipse, lerp, profile, resample } from './engrave';
import type { Ink, Pt } from './engrave';

export interface BarLook {
  x: number;
  /** Upper and lower end of the whole pillar. */
  top: number;
  foot: number;
  /** Half the width of the shaft. */
  half: number;
  weight: number;
}

/** Heights of head and foot against half the width of the shaft. */
const HEAD = 1.95;
const FOOT = 1.2;

/** Where the shaft begins and ends. */
export const shaftOf = ({ top, foot, half }: BarLook): readonly [number, number] => [top + HEAD * half, foot - FOOT * half];

/** A line left open in solid metal. */
function groove(plate: Plate, points: readonly Pt[], width: number): void {
  const line = resample(points, 12);
  const side = (way: number): Pt[] => line.map(([x, y], index) => {
    const a = line[Math.max(0, index - 1)];
    const b = line[Math.min(line.length - 1, index + 1)];
    const span = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const half = (width / 2) * Math.min(1, 0.35 + 2.4 * Math.min(index, line.length - 1 - index) / (line.length - 1));
    return [x - ((b[1] - a[1]) / span) * half * way, y + ((b[0] - a[0]) / span) * half * way] as Pt;
  });
  plate.cover([...side(1), ...side(-1).reverse()]);
}

/** A solid bar with round ends. */
function roll(plate: Plate, x: number, y: number, reach: number, thick: number, ink: Ink): void {
  const half = thick / 2;
  const points: Pt[] = Array.from({ length: 33 }, (_, index) => [x - reach * Math.cos((Math.PI * index) / 32), y]);
  plate.cut(points, (t) => {
    const inward = Math.max(0, half - reach * (1 - Math.abs(Math.cos(Math.PI * t))));
    return 2 * Math.sqrt(Math.max(0, half * half - inward * inward));
  }, ink);
}

/** A leaf of solid metal with open veins; its tip rolls up into a small bud. */
function leaf(plate: Plate, spine: readonly Pt[], wide: readonly number[], bud: number, vein: number): void {
  const body = new Body(spine, profile(wide), undefined, 30);
  plate.cover(body.outline(0, 1, 22));
  plate.cut(body.edge(0, 0, 1, 26), (t) => 2 * Math.max(0, body.width(t, 1) - vein * 0.7));
  groove(plate, body.edge(0, 0.04, 0.86, 10), vein);
  for (const u of [0.2, 0.42, 0.62]) for (const v of [-1, 1]) groove(plate, [body.at(u, v * 0.06), body.at(u + 0.13, v * 0.55), body.at(u + 0.2, v * 1.04)], vein * 0.72);
  const [x, y] = body.at(1, 0);
  plate.cover(ellipse(x, y, bud + vein, bud + vein, 0, 0, Math.PI * 2, 14).slice(0, -1));
  roll(plate, x, y, bud, 2 * bud, 'line');
}

/** The gold bar has one color that runs out; the other one has gold above and gray below. The gray parts use the ink `shade`. */
export function bar(look: BarLook, kind: 'good' | 'both' | 'stone'): Plate {
  const plate = new Plate();
  const { x, top, foot, half, weight } = look;
  const [y0, y1] = shaftOf(look);
  const stone = kind === 'stone';
  const middle = (y0 + y1) / 2;
  plate.cover([[x - half, y0], [x + half, y0], [x + half, y1], [x - half, y1]]);
  /* the lines stand closer at the edges, because the shaft is round */
  const flutes = Math.max(5, Math.round((2 * half) / 4));
  const edgeAt = (flute: number): number => half * Math.sin(-Math.PI * 0.42 + (Math.PI * 0.84 * flute) / flutes) / Math.sin(Math.PI * 0.42);
  for (let flute = 0; flute < flutes; flute += 1) {
    const gap = edgeAt(flute + 1) - edgeAt(flute);
    const fx = x + (edgeAt(flute) + edgeAt(flute + 1)) / 2;
    /* neighbouring lines end at different heights */
    const early = [0, 0.1, 0.03, 0.14, 0.06][flute % 5];
    if (stone) {
      const at = (t: number): Pt => [fx, lerp(y0, y1, t)];
      plate.cut([at(0), at(0.09), at(0.5 + early), at(0.91), at(1)], weight * 0.72, 'shade');
      continue;
    }
    const run = (from: number, to: number, ink: Ink): void => {
      const points: Pt[] = Array.from({ length: 25 }, (_, index) => [fx, lerp(from, to, index / 24)]);
      plate.cut(points, (t) => gap * 1.12 * clamp(1 - Math.max(0, t - 0.06) / 0.94) ** 1.25, ink);
    };
    if (kind === 'good') run(y0, lerp(y0, y1, 0.9 - early), 'line');
    else {
      run(y0, lerp(y0, middle, 0.96 - early), 'line');
      run(y1, lerp(y1, middle, 0.96 - early), 'shade');
    }
  }
  const low: Ink = kind === 'both' ? 'shade' : 'line';
  for (const side of [-1, 1]) {
    plate.cut([[x + side * half, y0], [x + side * half, middle]], () => weight * (side > 0 ? 1.7 : 1.1));
    plate.cut([[x + side * half, middle], [x + side * half, y1]], () => weight * (side > 0 ? 1.7 : 1.1), low);
  }

  /* the head: leaves round a cup, under a slab */
  const at = (u: number, v: number): Pt => [x + u * half, y0 - v * half];
  const vein = clamp(half * 0.075, 0.7, 1.7);
  const flare = (way: number): Pt[] => curve([at(way * 0.98, 0.1), at(way * 1.0, 0.7), at(way * 1.18, 1.16), at(way * 1.5, 1.46)], false, 6);
  plate.cover([...flare(-1), ...flare(1).reverse()]);
  for (const way of [-1, 1]) {
    const back = new Body([at(way * 0.5, 0.2), at(way * 0.54, 0.8), at(way * 0.68, 1.42)], profile([0.2, 0.26, 0.24, 0.14, 0.02].map((w) => w * half)), undefined, 24);
    plate.form(back.outline(0, 1, 18), weight * 0.7, weight * 1.1);
    plate.cut(back.edge(0, 0.1, 0.9, 10), weight * 0.8);
  }
  if (stone) {
    for (const way of [-1, 0, 1]) {
      const spine = [at(way * 0.74, 0.16), at(way * 0.86, 0.66), at(way * 1.28, 1.29)];
      const blade = new Body(spine, profile([0.15, 0.32, 0.29, 0.02].map((w) => w * half)), undefined, 24);
      plate.form(blade.outline(0, 1, 16), weight * 0.7, weight * 1.2);
      plate.cut(blade.edge(0, 0.05, 0.85, 12), weight * 0.9, 'shade');
    }
  } else {
    for (const way of [-1, 1]) leaf(plate, [at(way * 0.76, 0.16), at(way * 0.86, 0.66), at(way * 1.3, 1.16)], [0.22, 0.31, 0.33, 0.27, 0.14].map((w) => w * half), half * 0.15, vein);
    leaf(plate, [at(0, 0.16), at(0, 0.66), at(0, 1.18)], [0.28, 0.38, 0.4, 0.31, 0.14].map((w) => w * half), half * 0.16, vein);
  }
  const slab = (from: number, to: number, reach: number, ink: Ink): void => {
    plate.cut([[x, from], [x, to]], () => 2 * reach, ink);
  };
  plate.cover([at(-1.2, 0.3), at(1.2, 0.3), at(1.2, -0.06), at(-1.2, -0.06)]);
  const cap = [at(-1.7, HEAD), at(1.7, HEAD), at(1.56, 1.44), at(-1.56, 1.44)];
  if (stone) {
    plate.form([at(-1.13, 0.24), at(1.13, 0.24), at(1.13, 0), at(-1.13, 0)], weight * 0.8, weight * 1.2);
    plate.form(cap, weight, weight * 1.4);
    plate.cut([at(-1.6, 1.64), at(1.6, 1.64)], () => weight * 0.8);
  } else {
    roll(plate, x, y0 - half * 0.12, half * 1.13, half * 0.24, 'line');
    plate.cover(cap);
    slab(top, y0 - half * 1.68, half * 1.66, 'line');
    slab(y0 - half * 1.6, y0 - half * 1.48, half * 1.54, 'line');
  }

  /* the foot: two rolls on a slab, solid or empty */
  const down = (w: number): number => y1 + w * half;
  plate.cover([[x - half * 1.5, foot], [x + half * 1.5, foot], [x + half * 1.5, down(0.86)], [x + half * 1.16, down(0)], [x - half * 1.16, down(0)], [x - half * 1.5, down(0.86)]]);
  if (kind === 'both') {
    roll(plate, x, down(0.15), half * 1.14, half * 0.26, 'shade');
    slab(down(0.33), down(0.43), half * 1.02, 'shade');
    roll(plate, x, down(0.65), half * 1.36, half * 0.34, 'shade');
    slab(down(0.9), foot, half * 1.54, 'shade');
  } else {
    const ring = (y: number, reach: number, thick: number): Pt[] => curve([[x - reach + thick / 2, y - thick / 2], [x + reach - thick / 2, y - thick / 2], [x + reach, y], [x + reach - thick / 2, y + thick / 2], [x - reach + thick / 2, y + thick / 2], [x - reach, y]], true, 5);
    plate.form(ring(down(0.65), half * 1.36, half * 0.36), weight * 0.8, weight * 1.2);
    plate.form(ring(down(0.16), half * 1.14, half * 0.28), weight * 0.8, weight * 1.2);
    for (const side of [-1, 1]) plate.cut([[x + side * half * 1.0, down(0.31)], [x + side * half * 1.0, down(0.47)]], () => weight * 0.9);
    plate.form([[x - half * 1.54, down(0.87)], [x + half * 1.54, down(0.87)], [x + half * 1.54, foot], [x - half * 1.54, foot]], weight * 0.8, weight * 1.3);
  }
  return plate;
}
