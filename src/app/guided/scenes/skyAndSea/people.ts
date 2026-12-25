/*
 * People. All are built the same way: a head, sleeves and pieces of cloth that
 * hang between two edges. The measure is the height of a head; a standing
 * figure is seven and a half heads tall and stands on y = 0.
 */

import { Body, Plate, TAU, chance, clamp, curve, ellipse, lerp, mixPt, place, profile, resample } from './engrave';
import type { Pt } from './engrave';

export const HEADS = 7.5;

export interface Hand {
  plate: Plate;
  /** Pixels for one head. */
  s: number;
  weight: number;
}

const scaled = (points: readonly Pt[], s: number): Pt[] => points.map(([x, y]) => [x * s, y * s] as Pt);

interface ClothOptions {
  folds?: number;
  seed?: number;
  /** Depth of the waves at the lower hem, in heads. */
  hem?: number;
  /** How far down the folds begin, as a range from 0 to 1. */
  start?: readonly [number, number];
  /** Extra dark over the whole piece. */
  dark?: number;
  sway?: number;
  open?: boolean;
}

/** Cloth that hangs between two edges, with folds that run along it and close shading in their valleys. */
export function cloth(hand: Hand, left: readonly Pt[], right: readonly Pt[], options: ClothOptions = {}): void {
  const { plate, s, weight } = hand;
  const { folds = 6, seed = 1, hem = 0.07, start = [0.05, 0.5], dark = 0, sway = 0.05 } = options;
  const random = chance(seed);
  const parts = 30;
  const a = resample(curve(scaled(left, s)), parts + 1);
  const b = resample(curve(scaled(right, s)), parts + 1);
  const at = (k: number, t: number): Pt => {
    const spot = clamp(t) * parts;
    const index = Math.min(parts - 1, Math.floor(spot));
    return mixPt(mixPt(a[index], a[index + 1], spot - index), mixPt(b[index], b[index + 1], spot - index), k);
  };
  const wave = (k: number): number => hem * s * Math.abs(Math.sin(Math.PI * k * folds));
  const [ax, ay] = a[parts];
  const [qx, qy] = a[parts - 2];
  const fall = Math.hypot(ax - qx, ay - qy) || 1;
  const down: Pt = [(ax - qx) / fall, (ay - qy) / fall];
  const rim: Pt[] = Array.from({ length: folds * 6 + 1 }, (_, index) => {
    const k = index / (folds * 6);
    const [x, y] = at(k, 1);
    return [x + down[0] * wave(k), y + down[1] * wave(k)];
  });
  const outline: Pt[] = [...a, ...rim, ...[...b].reverse()];
  plate.cover(outline);
  /* cross lines on the side in shadow */
  const long = Math.hypot(a[parts][0] - a[0][0], a[parts][1] - a[0][1]);
  const [lx, ly] = at(0, 0.5);
  const [rx, ry] = at(1, 0.5);
  const wide = Math.hypot(rx - lx, ry - ly) || 1;
  const facing = ((rx - lx) * 0.5 + (ry - ly) * 0.68) / wide;
  const rows = Math.max(4, Math.round(long / 2.7));
  for (let row = 1; row < rows; row += 1) {
    const t = row / rows;
    const wait = [0.3, 0.72, 0.48, 0.86][row % 4];
    plate.broken(12, (k) => {
      const side = facing > 0 ? k : 1 - k;
      const round = (side - 0.42) * 1.5 + 0.12 * Math.sin(TAU * k * folds * 0.5 + t * 3);
      return [at(k, t + 0.02 * Math.sin(Math.PI * k)), round + dark - wait];
    }, weight * 0.55);
  }
  /* folds */
  for (let fold = 0; fold < folds; fold += 1) {
    const middle = (fold + 0.5) / folds + (random() - 0.5) * (0.34 / folds);
    const from = lerp(start[0], start[1], random());
    const phase = random() * TAU;
    const strands = 2 + Math.floor(random() * 2.4);
    for (let strand = 0; strand < strands; strand += 1) {
      const t0 = clamp(from + strand * 0.09 * random() + strand * 0.03);
      const t1 = 1 - strand * 0.05 * random();
      const points: Pt[] = [];
      for (let part = 0; part <= 16; part += 1) {
        const t = lerp(t0, t1, part / 16);
        const [wx, wy] = at(0, t);
        const [vx, vy] = at(1, t);
        const breadth = Math.hypot(vx - wx, vy - wy) || 1;
        const k = middle + (strand * 2.1) / breadth + sway * Math.sin(phase + t * 4.2) * (0.3 + 0.7 * (1 - t));
        const [x, y] = at(clamp(k, 0.02, 0.98), t);
        points.push(t > 0.97 ? [x + down[0] * wave(k) * 0.8, y + down[1] * wave(k) * 0.8] : [x, y]);
      }
      plate.cut(points, (t) => weight * (strand ? 0.55 : 1.05) * Math.min(1, 0.15 + 1.5 * t), strand ? 'shade' : 'line');
    }
  }
  if (options.open) {
    plate.cut(a, weight * 0.9);
    plate.cut(b, weight * 1.7);
    plate.cut(rim, weight * 1.1);
  } else plate.contour(outline, weight * 0.85, weight * 1.9);
}

/** A sleeve from shoulder to wrist with a hand at its end. */
export function arm(hand: Hand, joints: readonly Pt[], options: { wide?: number; bare?: boolean; fist?: boolean; turn?: number } = {}): void {
  const { plate, s, weight } = hand;
  const wide = options.wide ?? 1;
  const last = joints[joints.length - 1];
  const before = joints[joints.length - 2];
  const angle = Math.atan2(last[1] - before[1], last[0] - before[0]) + (options.turn ?? 0);
  /* the hand first, so that the sleeve covers the wrist */
  const wrist = options.bare ? -0.16 : -0.34;
  const palm: readonly Pt[] = options.fist
    ? [[wrist, -0.11], [0.05, -0.17], [0.24, -0.15], [0.29, 0.02], [0.22, 0.16], [0, 0.16], [wrist, 0.1]]
    : [[wrist, -0.09], [0.08, -0.14], [0.34, -0.1], [0.52, 0], [0.34, 0.08], [0.2, 0.09], [0.24, 0.2], [0.12, 0.17], [-0.02, 0.1], [wrist, 0.09]];
  const shape = curve(place(scaled(palm, s), last[0] * s, last[1] * s, 1, 1, angle), true, 5);
  plate.form(shape, weight * 0.75, weight * 1.35);
  if (options.fist && s > 17) {
    for (let finger = 0; finger < 3; finger += 1) {
      const x = 0.02 + finger * 0.08;
      plate.cut(place(scaled([[x, -0.12], [x + 0.03, 0.12]], s), last[0] * s, last[1] * s, 1, 1, angle), weight * 0.6);
    }
  }
  const widths = options.bare ? [0.2, 0.23, 0.19, 0.17, 0.13, 0.11] : [0.2, 0.34, 0.31, 0.27, 0.25, 0.27];
  const body = new Body(scaled(joints, s), profile(widths.map((w) => w * s * wide)), undefined, 36);
  const outline = body.outline(0, options.bare ? 1 : 0.92, 24);
  plate.cover(outline);
  plate.round(body, 2.6, weight * 0.55, { from: 0.06, to: options.bare ? 0.97 : 0.9, bulge: 0.45, lift: options.bare ? -0.1 : 0.05 });
  if (!options.bare) {
    for (const v of [-0.35, 0.2, 0.55]) {
      plate.cut(Array.from({ length: 13 }, (_, index) => {
        const t = index / 12;
        return body.at(lerp(0.16, 0.9, t), v * (1 - 0.7 * Math.sin(Math.PI * clamp(t * 1.1))));
      }), weight * 0.8);
    }
  }
  plate.rails(body, 0.03, options.bare ? 1 : 0.92, weight * 0.9, weight * 1.7);
  if (!options.bare) plate.cut([-1, -0.5, 0, 0.5, 1].map((v) => body.at(0.92 + 0.015 * (1 - v * v), v)), () => weight * 1.2);
}

export function foot(hand: Hand, x: number, y: number, way: number): void {
  const { plate, s, weight } = hand;
  const shape = curve(place(scaled([[-0.2, -0.3], [0.06, -0.3], [0.3, -0.14], [0.56, -0.06], [0.52, 0.02], [0, 0.03], [-0.22, 0]], s), x * s, y * s, way, 1), true, 5);
  plate.form(shape, weight * 0.8, weight * 1.4);
  plate.cut(place(scaled([[0.02, -0.28], [0.16, -0.1], [0.1, 0.02]], s), x * s, y * s, way, 1), weight * 0.7);
}

/** A leg in close cloth, with rings that show its round form. */
export function leg(hand: Hand, joints: readonly Pt[], way: number): void {
  const { plate, s, weight } = hand;
  const end = joints[joints.length - 1];
  foot(hand, end[0], end[1] + 0.18, way);
  const body = new Body(scaled(joints, s), profile([0.44, 0.38, 0.29, 0.3, 0.25, 0.2].map((w) => w * s)), undefined, 36);
  const outline = body.outline(0, 1, 26);
  plate.cover(outline);
  plate.round(body, 2.7, weight * 0.6, { bulge: 0.35, lift: 0.08 });
  plate.contour(outline, weight * 0.8, weight * 1.7);
}

export type HeadWear = 'hair' | 'long' | 'cap' | 'veil' | 'crown' | 'helmet' | 'bald';

export interface HeadLook {
  x: number;
  y: number;
  /** Tilt in radians, clockwise. */
  turn?: number;
  /** -1 looks to the left, 1 to the right, 0 to the front. */
  look?: number;
  wear: HeadWear;
  beard?: boolean;
  size?: number;
  bare?: boolean;
}

/** The point given is the base of the neck. */
export function head(hand: Hand, look: HeadLook): void {
  const { plate, weight } = hand;
  const s = hand.s * (look.size ?? 1);
  const d = look.look ?? 0;
  const put = (points: readonly Pt[]): Pt[] => place(scaled(points, s), look.x * hand.s, look.y * hand.s, 1, 1, look.turn ?? 0);
  const c: Pt = [0.05 * d, -0.82];
  const at = (x: number, y: number): Pt => [c[0] + x, c[1] + y];
  const strands = (from: readonly Pt[], to: readonly Pt[], count: number, width: number): void => {
    const a = resample(curve(from), 18);
    const b = resample(curve(to), 18);
    for (let index = 1; index < count; index += 1) plate.cut(put(a.map((point, spot) => mixPt(point, b[spot], index / count))), width, index % 2 ? 'line' : 'shade');
  };
  const many = Math.max(3, Math.round((0.24 * s) / 1.7));
  if (look.wear === 'long' || look.wear === 'crown') {
    for (const side of [-1, 1]) {
      const inner: Pt[] = [at(0.06 * d, -0.52), at(side * 0.3, -0.36), at(side * 0.36, 0.05), at(side * 0.3, 0.4), at(side * 0.34, 0.68)];
      const outer: Pt[] = [at(0.06 * d, -0.58), at(side * 0.42, -0.42), at(side * 0.52, 0.02), at(side * 0.52, 0.42), at(side * 0.62, 0.66)];
      const shape = [...curve(inner), ...curve(outer).reverse()];
      plate.cover(put(shape));
      strands(inner, outer, many, weight * 0.7);
      plate.contour(put(shape), weight * 0.7, weight * 1.4);
    }
  }
  /* neck and face */
  const neck: Pt[] = [[-0.19, -0.5], [-0.2, -0.1], [-0.34, 0.12], [0.34, 0.12], [0.2, -0.1], [0.19, -0.5]];
  plate.cover(put(neck));
  plate.cut(put([[-0.19, -0.42], [-0.2, -0.12], [-0.32, 0.08]]), weight * 0.8);
  plate.cut(put([[0.19, -0.42], [0.2, -0.12], [0.32, 0.08]]), weight * 1.3);
  plate.hatch(put([[-0.18, -0.42], [-0.18, -0.2], [0.2, -0.1], [0.2, -0.42]]), 0.25 + (look.turn ?? 0), 2.2, weight * 0.55);
  const face = curve([at(0, -0.5), at(0.27, -0.4), at(0.365, -0.12), at(0.33, 0.16), at(0.19, 0.41), at(0.02 * d, 0.5), at(-0.19, 0.41), at(-0.33, 0.16), at(-0.365, -0.12), at(-0.27, -0.4)], true, 6);
  plate.cover(put(face));
  plate.hatch(put(face), 0.3 + (look.turn ?? 0), 2.2, weight * 0.5, {
    tone: (x, y) => {
      const [ox, oy] = put([at(0, 0)])[0];
      return 0.12 + ((x - ox) * 0.8 + (y - oy) * 0.45) / (0.5 * s);
    },
  });
  plate.contour(put(face), weight * 0.8, weight * 1.6);
  if (s > 13) {
    plate.cut(put(curve([at(0.1 * d - 0.05, -0.1), at(0.11 * d + 0.02 * (d || 1), 0.02), at(0.17 * d + 0.03, 0.12), at(0.1 * d - 0.02, 0.15)])), weight * 0.85);
    for (const side of [-1, 1]) {
      const x = 0.1 * d + side * 0.16;
      if (Math.abs(x) > 0.29) continue;
      plate.cut(put(curve([at(x - 0.07, -0.03), at(x, 0.005), at(x + 0.07, -0.03)])), weight * 0.95);
      plate.cut(put(curve([at(x - 0.08, -0.12), at(x, -0.15), at(x + 0.08, -0.12)])), weight * 0.6);
    }
    if (!look.beard) plate.cut(put([at(0.09 * d - 0.06, 0.27), at(0.09 * d + 0.06, 0.27)]), weight * 0.8);
  }
  if (look.beard) {
    const inner: Pt[] = [at(-0.3, 0.12), at(-0.17 + 0.05 * d, 0.26), at(0.05 * d, 0.24), at(0.17 + 0.05 * d, 0.26), at(0.3, 0.12)];
    const outer: Pt[] = [at(-0.34, 0.14), at(-0.24, 0.52), at(0.04 * d, 0.72), at(0.24, 0.52), at(0.34, 0.14)];
    plate.cover(put([...curve(inner), ...curve(outer).reverse()]));
    const a = resample(curve(inner), 20);
    const b = resample(curve(outer), 20);
    for (let index = 0; index < 20; index += s > 20 ? 1 : 2) plate.cut(put([a[index], mixPt(a[index], b[index], 0.55), b[index]]), weight * 0.75);
    plate.cut(put(curve(outer)), weight * 1.1);
  }
  if (look.wear === 'hair' || look.wear === 'long' || look.wear === 'crown') {
    const low: Pt[] = [at(-0.38, 0.1), at(-0.31, -0.18), at(0.06 * d, -0.38), at(0.31, -0.18), at(0.38, 0.1)];
    const high: Pt[] = [at(-0.46, 0.12), at(-0.42, -0.36), at(0, -0.62), at(0.42, -0.36), at(0.46, 0.12)];
    const shape = [...curve(low), ...curve(high).reverse()];
    plate.cover(put(shape));
    strands(low, high, Math.max(3, many), weight * 0.75);
    plate.contour(put(shape), weight * 0.8, weight * 1.6);
  }
  if (look.wear === 'cap') {
    /* the soft Phrygian cap whose tip falls forward */
    const way = d || 1;
    const cap = curve([at(-0.42, -0.1), at(-0.44, -0.44), at(-0.2 * way - 0.12, -0.84), at(0.16 * way, -1.02), at(0.46 * way, -0.92), at(0.5 * way, -0.7), at(0.36 * way, -0.66), at(0.42, -0.4), at(0.42, -0.1), at(0, -0.24)], true, 7);
    plate.cover(put(cap));
    plate.hatch(put(cap), -0.9, 2.5, weight * 0.65, {
      bend: 0.12,
      tone: (x) => 0.2 + (x - look.x * hand.s) / (0.8 * s),
    });
    plate.cut(put(curve([at(-0.42, -0.2), at(0, -0.35), at(0.42, -0.2)])), weight * 0.9);
    plate.contour(put(cap), weight * 0.9, weight * 1.8);
  }
  if (look.wear === 'veil') {
    const outer: Pt[] = [at(-0.62, 1.02), at(-0.54, 0.3), at(-0.46, -0.3), at(0, -0.64), at(0.46, -0.3), at(0.54, 0.3), at(0.62, 1.02)];
    const inner: Pt[] = [at(-0.36, 1.06), at(-0.35, 0.36), at(-0.31, -0.16), at(0, -0.4), at(0.31, -0.16), at(0.35, 0.36), at(0.36, 1.06)];
    const shape = [...curve(outer), ...curve(inner).reverse()];
    plate.cover(put(shape));
    strands(outer, inner, Math.max(3, Math.round((0.2 * s) / 2.2)), weight * 0.65);
    plate.contour(put(shape), weight * 0.8, weight * 1.7);
  }
  if (look.wear === 'helmet') {
    const cap = curve([at(-0.43, 0.02), at(-0.42, -0.36), at(0, -0.68), at(0.42, -0.36), at(0.43, 0.02), at(0.22, -0.16), at(0, -0.2), at(-0.22, -0.16)], true, 7);
    plate.form(put(cap), weight * 0.9, weight * 1.8);
    plate.hatch(put(cap), 1.2, 2.3, weight * 0.6, { tone: (x) => 0.25 + (x - look.x * hand.s) / (0.7 * s) });
  }
  if (look.wear === 'crown' && !look.bare) crown(hand, put, at(0, -0.4), 1);
}

/** A band with five points. */
export function crown(hand: Hand, put: (points: readonly Pt[]) => Pt[], [cx, cy]: Pt, size: number): void {
  const { plate, weight } = hand;
  const wide = 0.43 * size;
  const band = 0.17 * size;
  const teeth: Pt[] = [[-wide, 0]];
  for (let tooth = 0; tooth < 5; tooth += 1) {
    const x0 = -wide * 1.08 + (tooth / 5) * wide * 2.16;
    const step = (wide * 2.16) / 5;
    teeth.push([x0 + step * 0.05, -band - 0.03 * size], [x0 + step * 0.5, -band - (tooth === 2 ? 0.38 : 0.3) * size], [x0 + step * 0.95, -band - 0.03 * size]);
  }
  teeth.push([wide, 0], [wide * 0.5, 0.075 * size], [0, 0.1 * size], [-wide * 0.5, 0.075 * size]);
  const shape = put(teeth.map(([x, y]) => [cx + x, cy + y] as Pt));
  plate.form(shape, weight * 0.9, weight * 1.7, 'accent');
  plate.cut(put(curve([[cx - wide, cy - band * 0.8], [cx, cy - band * 0.8 + 0.1 * size], [cx + wide, cy - band * 0.8]])), weight * 0.9, 'accent');
  for (let mark = 0; mark < 5; mark += 1) {
    const x = cx + wide * (0.2 + mark * 0.17);
    plate.cut(put([[x, cy - band * 0.7], [x - 0.02, cy + 0.03]]), weight * 0.6, 'accent');
  }
}

function staff(hand: Hand, x: number, top: number, way: number): void {
  const { plate, s, weight } = hand;
  const crook: Pt[] = [[x, 0], [x, top * 0.5], [x, top + 0.5], [x + 0.05 * way, top + 0.12], [x + 0.34 * way, top - 0.08], [x + 0.62 * way, top + 0.12], [x + 0.6 * way, top + 0.42], [x + 0.44 * way, top + 0.5]];
  const body = new Body(scaled(crook, s), (u) => s * lerp(0.075, 0.055, u), undefined, 90);
  const outline = body.outline(0, 1, 80);
  plate.cover(outline);
  plate.round(body, 3.4, weight * 0.6, { bulge: 0.6, lift: 0.1 });
  plate.contour(outline, weight * 0.8, weight * 1.5);
}

/** The two shepherds. Both reach with the inner hand toward the fish between them; way 1 reaches to the right. */
export function shepherd(size: number, weight: number, kind: 'attis' | 'christ', way: 1 | -1): Plate {
  const plate = new Plate();
  const hand: Hand = { plate, s: size / HEADS, weight };
  const w = way;
  const flip = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [x * w, y] as Pt);
  const sides = (outer: readonly Pt[], inner: readonly Pt[]): [Pt[], Pt[]] => (w > 0 ? [flip(outer), flip(inner)] : [flip(inner), flip(outer)]);
  staff(hand, -1.95 * w, -8.0, w);
  if (kind === 'attis') {
    leg(hand, flip([[0.34, -2.9], [0.42, -1.6], [0.46, -0.24]]), w);
    leg(hand, flip([[-0.34, -2.9], [-0.46, -1.6], [-0.52, -0.22]]), -w);
    const [a, b] = sides([[-0.4, -6.35], [-0.92, -6.05], [-0.86, -5.2], [-0.68, -4.3], [-0.86, -3.4], [-1.06, -2.35]], [[0.4, -6.35], [0.92, -6.05], [0.84, -5.2], [0.66, -4.3], [0.84, -3.4], [1.02, -2.35]]);
    cloth(hand, a, b, { folds: 7, seed: 4, hem: 0.1, start: [0.42, 0.55] });
    belt(hand, [-0.7, -4.28], [0.68, -4.28]);
    /* a short cloak over the outer shoulder */
    const [c, e] = sides([[-0.3, -6.4], [-1.02, -6.0], [-1.3, -4.6], [-1.42, -3.2]], [[0.36, -6.36], [-0.3, -5.9], [-0.78, -4.8], [-0.9, -3.3]]);
    cloth(hand, c, e, { folds: 4, seed: 9, hem: 0.12, dark: 0.12 });
  } else {
    foot(hand, 0.42 * w, 0, w);
    foot(hand, -0.46 * w, 0, -w);
    const [a, b] = sides([[-0.4, -6.35], [-0.94, -6.05], [-0.86, -5.1], [-0.7, -4.2], [-0.86, -3.2], [-0.94, -1.8], [-1.06, -0.24]], [[0.4, -6.35], [0.94, -6.05], [0.84, -5.1], [0.66, -4.2], [0.86, -3.2], [0.88, -1.8], [1.0, -0.24]]);
    cloth(hand, a, b, { folds: 7, seed: 6, hem: 0.08, start: [0.1, 0.5] });
    /* the mantle runs from the outer shoulder to the inner hip */
    const [c, e] = sides([[-0.42, -6.34], [-1.0, -6.0], [-1.08, -4.6], [-1.0, -3.0], [-1.12, -1.3]], [[0.1, -6.2], [0.02, -5.2], [0.78, -4.05], [1.02, -3.1], [0.5, -1.9]]);
    cloth(hand, c, e, { folds: 6, seed: 13, hem: 0.09, start: [0, 0.3], dark: 0.06 });
  }
  arm(hand, flip([[0.76, -5.86], [1.12, -4.86], [2.02, -4.72]]), { turn: 0.1 * w });
  arm(hand, flip([[-0.78, -5.84], [-1.24, -4.66], [-1.9, -5.0]]), { fist: true });
  head(hand, kind === 'attis' ? { x: 0, y: -6.3, look: w, wear: 'cap' } : { x: 0, y: -6.3, look: w, wear: 'long', beard: true });
  return plate;
}

export function belt(hand: Hand, from: Pt, to: Pt): void {
  const { plate, s, weight } = hand;
  const top = curve(scaled([from, [(from[0] + to[0]) / 2, from[1] + 0.12], to], s));
  const low = top.map(([x, y]) => [x, y + 0.17 * s] as Pt);
  plate.cover([...top, ...[...low].reverse()]);
  plate.cut(top, weight * 1.1);
  plate.cut(low, weight * 1.4);
}

export function sword(hand: Hand, x: number, y: number, turn: number, long: number): void {
  const { plate, s, weight } = hand;
  const put = (points: readonly Pt[]): Pt[] => place(scaled(points, s), x * s, y * s, 1, 1, turn);
  plate.form(put([[-0.1, 0], [-0.1, -long + 0.3], [0, -long], [0.1, -long + 0.3], [0.1, 0]]), weight * 0.9, weight * 1.5);
  plate.cut(put([[0, -0.1], [0, -long + 0.35]]), weight * 0.8);
  plate.form(put([[-0.42, 0], [0.42, 0], [0.42, 0.11], [-0.42, 0.11]]), weight * 0.9, weight * 1.4);
  plate.form(put([[-0.07, 0.11], [0.07, 0.11], [0.07, 0.55], [-0.07, 0.55]]), weight * 0.9, weight * 1.3);
}

/** The son of David: upright, with raised sword. */
export function victor(size: number, weight: number): Plate {
  const plate = new Plate();
  const hand: Hand = { plate, s: size / HEADS, weight };
  /* cloak behind the body */
  cloth(hand, [[-0.7, -6.2], [-1.25, -5.2], [-1.5, -2.8], [-1.75, -0.12]], [[0.7, -6.2], [1.2, -5.2], [1.45, -2.8], [1.7, -0.12]], { folds: 9, seed: 21, hem: 0.12, dark: 0.3 });
  foot(hand, 0.42, 0, 1);
  foot(hand, -0.44, 0, -1);
  cloth(hand, [[-0.4, -6.35], [-0.94, -6.05], [-0.84, -5.1], [-0.68, -4.2], [-0.86, -3.2], [-0.9, -1.8], [-1.0, -0.26]], [[0.4, -6.35], [0.94, -6.05], [0.84, -5.1], [0.68, -4.2], [0.86, -3.2], [0.88, -1.8], [0.96, -0.26]], { folds: 7, seed: 8, start: [0.38, 0.5] });
  belt(hand, [-0.7, -4.22], [0.7, -4.22]);
  arm(hand, [[-0.76, -5.86], [-1.32, -4.75], [-0.72, -4.2]], { fist: true });
  sword(hand, 1.86, -6.1, 0.06, 3.0);
  arm(hand, [[0.78, -5.86], [1.62, -4.9], [1.86, -5.86]], { fist: true });
  head(hand, { x: 0, y: -6.3, look: -1, wear: 'crown', beard: true });
  return plate;
}

/** The son of Joseph: struck down, sinking backward, the crown slipping from his head. */
export function fallen(size: number, weight: number): Plate {
  const plate = new Plate();
  const hand: Hand = { plate, s: size / HEADS, weight };
  const { s } = hand;
  cloth(hand, [[-1.7, -4.05], [-2.05, -3.0], [-1.7, -1.6], [-1.2, -0.7], [-0.4, -0.06]], [[-0.8, -4.1], [-0.1, -3.2], [0.7, -2.4], [1.9, -1.4], [2.9, -0.1]], { folds: 8, seed: 27, hem: 0.1, dark: 0.3, start: [0, 0.4] });
  arm(hand, [[-1.86, -3.92], [-2.62, -2.7], [-2.86, -1.1], [-3.0, -0.3]], { turn: 0.5 });
  foot(hand, 3.0, 0, 1);
  /* thighs and bent knee under the robe */
  cloth(hand, [[-1.95, -4.1], [-1.75, -3.0], [-1.0, -2.0], [-0.3, -1.1], [0.5, -0.12]], [[-1.05, -4.42], [-0.2, -3.5], [0.75, -2.95], [1.6, -2.2], [1.72, -0.12]], { folds: 7, seed: 33, hem: 0.1, start: [0.1, 0.55] });
  belt(hand, [-1.38, -2.66], [-0.02, -3.2]);
  arm(hand, [[-1.08, -4.14], [-0.2, -3.62], [0.72, -4.1], [1.34, -4.4]], {});
  sword(hand, 1.98, -3.95, 2.86, 2.35);
  head(hand, { x: -1.56, y: -4.2, turn: -0.62, look: -1, wear: 'crown', beard: true, bare: true });
  crown(hand, (points) => place(scaled(points, s), -3.02 * s, -5.5 * s, 1, 1, -1.05), [0, 0], 1);
  return plate;
}

/** A newborn wrapped in bands, lying with the head to the left. */
export function infant(size: number, weight: number, close = false): Plate {
  const plate = new Plate();
  const s = size;
  const widths = close ? [0.09, 0.17, 0.185, 0.18, 0.165, 0.15, 0.145, 0.13, 0.12, 0.095, 0] : [0.09, 0.17, 0.185, 0.17, 0.135, 0.085, 0.05];
  const body = new Body([[-0.24 * s, 0], [0.16 * s, 0.02 * s], [0.62 * s, 0]], profile(widths.map((w) => w * s)), undefined, 40);
  const outline = body.outline(0, 1, 24);
  plate.cover(outline);
  const bands = Math.max(4, Math.round(body.length / Math.max(6, s * 0.13)));
  for (let band = 1; band <= bands; band += 1) {
    const u = band / (bands + 0.4);
    for (const lean of [0.08, -0.08]) {
      plate.cut(Array.from({ length: 9 }, (_, index) => {
        const v = -1 + index / 4;
        return body.at(u + lean * v + 0.05 * (1 - v * v), v);
      }), weight * (lean > 0 ? 0.95 : 0.6));
    }
  }
  plate.round(body, 2.3, weight * 0.5, { from: 0.1, lift: -0.1 });
  plate.contour(outline, weight * 0.9, weight * 1.8);
  if (close) {
    /* The larger child in the wave turns his face up inside the folds of the hood. */
    const hood = curve(scaled([[-0.16, 0.07], [-0.32, 0.18], [-0.51, 0.14], [-0.58, 0], [-0.5, -0.16], [-0.33, -0.19], [-0.19, -0.12]], s), true);
    plate.form(hood, weight, weight * 1.65);
    plate.hatch(hood, 0.88, 2.8, weight * 0.65, { bend: 0.08 });
    const face = (points: Pt[]) => curve(place(points, -0.365 * s, -0.012 * s, s, s, -0.92));
    plate.form(ellipse(-0.365 * s, -0.012 * s, 0.138 * s, 0.15 * s, -0.92).slice(0, -1), weight * 0.75, weight * 1.35);
    for (const x of [-0.055, 0.055]) {
      plate.cut(face([[x - 0.035, -0.018], [x, -0.002], [x + 0.035, -0.02]]), weight * 1.45);
    }
    plate.cut(face([[0, 0.007], [-0.012, 0.036], [0.01, 0.04]]), weight * 0.85);
    plate.cut(face([[-0.033, 0.074], [0, 0.082], [0.033, 0.071]]), weight * 1.2);
    plate.cut(face([[0.072, -0.12], [0.008, -0.085], [-0.036, -0.1], [-0.017, -0.125], [0.004, -0.109]]), weight);
    return plate;
  }
  /* the head: a small hood around a round face, brow away from the body */
  const hood = ellipse(-0.38 * s, 0, 0.19 * s, 0.175 * s).slice(0, -1);
  plate.form(hood, weight * 0.9, weight * 1.7);
  const rim = ellipse(-0.36 * s, 0, 0.145 * s, 0.135 * s).slice(0, -1);
  plate.contour(rim, weight * 0.7, weight * 1.1);
  if (s > 26) {
    for (const y of [-0.05, 0.05]) plate.cut(curve([[-0.385 * s, (y - 0.028) * s], [-0.37 * s, y * s], [-0.385 * s, (y + 0.028) * s]]), weight * 0.95);
    plate.cut([[-0.365 * s, 0], [-0.335 * s, 0.008 * s]], weight * 0.8);
    plate.cut(curve([[-0.3 * s, -0.025 * s], [-0.29 * s, 0], [-0.3 * s, 0.025 * s]]), weight * 0.9);
  }
  return plate;
}
