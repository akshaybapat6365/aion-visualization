/*
 * The real people. All are built the same way: a head, sleeves and pieces of
 * cloth that hang between two edges. The measure is the height of a head; a
 * standing figure is seven and a half heads tall and stands on y = 0. Arms and
 * heads that move are drawn apart from the body.
 */

import { Body, Plate, TAU, chance, clamp, curve, dense, ellipse, lerp, mixPt, place, profile, resample } from './engrave';
import type { Pt } from './engrave';

const HEADS = 7.5;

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

export type HeadWear = 'hair' | 'scarf' | 'braids' | 'bun' | 'hat' | 'hood';

export interface HeadLook {
  x: number;
  y: number;
  /** Tilt in radians, clockwise. */
  turn?: number;
  /** -1 looks to the left, 1 to the right, 0 to the front. */
  look?: number;
  wear: HeadWear;
  beard?: 'short' | 'moustache';
  size?: number;
}

/** A turned head in profile. Coordinates start at the collar, as for head(). */
export function profileHead(hand: Hand, way: 1 | -1, tilt: number, wear: 'hair' | 'bun', beard = false): void {
  const { plate, s, weight } = hand;
  const put = (points: readonly Pt[]): Pt[] => place(scaled(points, s), 0, -6.3 * s, way, 1, way * tilt);
  const line = (points: readonly Pt[], w = 1, shade = false): void => {
    plate.cut(put(curve(points)), weight * w, shade ? 'shade' : 'line');
  };
  const face = put(curve([
    [-0.31, 0.04], [-0.2, -0.18], [-0.23, -0.53], [-0.38, -0.93],
    [-0.2, -1.27], [0.19, -1.32], [0.45, -1.13], [0.49, -0.99],
    [0.46, -0.88], [0.59, -0.69], [0.49, -0.65], [0.5, -0.58],
    [0.46, -0.55], [0.49, -0.51], [0.46, -0.46], [0.46, -0.36],
    [0.4, -0.3], [0.19, -0.31], [0.19, -0.13], [0.32, 0.07],
  ]));
  plate.cover(face);
  plate.cut(face, (t) => weight * (1.09 + 0.62 * Math.sin(t * Math.PI)));
  for (let i = 0; i < 5; i += 1) {
    const y = -0.46 + i * 0.066;
    line([[-0.18, y], [-0.08, y + 0.04], [0.12 - 0.036 * i, y + 0.08]], 0.73, true);
  }
  /* Brow, upper lid and the dark of the eye against the bridge. */
  line([[0.14, -0.94], [0.28, -0.98], [0.42, -0.93]], 1.35);
  line([[0.18, -0.87], [0.29, -0.89], [0.4, -0.85], [0.29, -0.81]], 1.16);
  line([[0.35, -0.88], [0.35, -0.85], [0.35, -0.82]], 1.7);
  line([[0.32, -0.55], [0.41, -0.56], [0.46, -0.55]], 0.85);
  if (beard) {
    line([[0.01, -0.71], [0.14, -0.51], [0.42, -0.44], [0.52, -0.43], [0.45, -0.21], [0.15, -0.29], [-0.05, -0.47]], 1.35);
    for (let i = 0; i < 7; i += 1) {
      const x = 0.055 + i * 0.063;
      line([[x, -0.59 + 0.28 * x], [x, -0.48 + 0.4 * x], [x + 0.02, -0.35 + 0.28 * x]], 1);
    }
  }
  if (wear === 'bun') {
    plate.form(put(ellipse(-0.47, -1.08, 0.27, 0.245).slice(0, -1)), weight, weight * 1.6);
    line([[-0.49, -1.29], [-0.64, -1.17], [-0.59, -0.98], [-0.44, -0.97]], 1);
  }
  const hair = curve([[-0.23, -0.45], [-0.44, -0.75], [-0.44, -1.08], [-0.22, -1.38],
    [0.14, -1.47], [0.43, -1.32], [0.52, -1.12], [0.3, -1.2], [0.06, -0.98],
    [0.01, -0.77], [-0.12, -0.7]], true);
  plate.form(put(hair), weight, weight * 1.65);
  for (let i = 0; i < 4; i += 1) {
    const k = i * 0.052;
    line([[-0.29 + k, -0.59], [-0.41 + k, -0.97], [-0.23 + k, -1.29 + k], [0.15, -1.42 + k], [0.42 - k, -1.26]], 0.93, i % 2 === 1);
  }
  plate.form(put(curve([[0.03, -0.81], [-0.055, -0.91], [-0.135, -0.83], [-0.06, -0.65], [0, -0.67]])), weight * 0.75, weight);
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
  if (look.wear === 'bun') {
    /* the knot of hair at the back of the head */
    const knot = ellipse(-0.38 * d, -1.27, 0.29, 0.22, -0.5 * d).slice(0, -1);
    plate.form(put(knot), weight * 0.8, weight * 1.6);
    for (const k of [-0.5, 0, 0.5]) plate.cut(put(curve([[(-0.6 + 0.12 * k) * d, -1.4 + 0.2 * k], [(-0.4 - 0.1 * k) * d, -1.3 + 0.16 * k], [(-0.16 - 0.06 * k) * d, -1.16 + 0.2 * k]])), weight * 0.8);
  }
  if (look.wear === 'hood') {
    const back = curve([at(-0.6, 0.98), at(-0.58, 0.2), at(-0.5, -0.36), at(-0.12 * d, -0.76), at(0.5, -0.36), at(0.58, 0.2), at(0.6, 0.98)]);
    plate.cover(put(back));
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
    if (look.beard !== 'short') plate.cut(put([at(0.09 * d - 0.06, 0.27), at(0.09 * d + 0.06, 0.27)]), weight * 0.8);
  }
  if (look.beard === 'short') {
    const inner: Pt[] = [at(-0.32, 0.06), at(-0.2 + 0.05 * d, 0.22), at(0.05 * d, 0.2), at(0.2 + 0.05 * d, 0.22), at(0.32, 0.06)];
    const outer: Pt[] = [at(-0.36, 0.08), at(-0.26, 0.44), at(0.04 * d, 0.6), at(0.26, 0.44), at(0.36, 0.08)];
    plate.cover(put([...curve(inner), ...curve(outer).reverse()]));
    const a = resample(curve(inner), 20);
    const b = resample(curve(outer), 20);
    for (let index = 0; index < 20; index += s > 20 ? 1 : 2) plate.cut(put([a[index], mixPt(a[index], b[index], 0.55), b[index]]), weight * 0.75);
    plate.cut(put(curve(outer)), weight * 1.1);
    if (s > 13) plate.cut(put(curve([at(0.08 * d - 0.07, 0.3), at(0.08 * d, 0.315), at(0.08 * d + 0.07, 0.3)])), weight * 1.1);
  }
  if (look.beard === 'moustache') {
    for (const side of [-1, 1]) for (const k of [0, 0.035, 0.07]) plate.cut(put(curve([at(0.09 * d, 0.17 + k), at(0.09 * d + side * 0.11, 0.18 + k), at(0.09 * d + side * 0.22, 0.27 + k)])), weight * 0.95);
  }
  if (look.wear === 'hair' || look.wear === 'braids' || look.wear === 'bun') {
    const low: Pt[] = [at(-0.38, 0.1), at(-0.31, -0.18), at(0.06 * d, -0.38), at(0.31, -0.18), at(0.38, 0.1)];
    const high: Pt[] = [at(-0.46, 0.12), at(-0.42, -0.36), at(0, -0.62), at(0.42, -0.36), at(0.46, 0.12)];
    const shape = [...curve(low), ...curve(high).reverse()];
    plate.cover(put(shape));
    strands(low, high, Math.max(3, many), weight * 0.75);
    plate.contour(put(shape), weight * 0.8, weight * 1.6);
  }
  if (look.wear === 'scarf') {
    /* a kerchief, tied under the chin */
    const outer: Pt[] = [at(-0.2, 0.62), at(-0.44, 0.36), at(-0.5, -0.1), at(-0.36, -0.52), at(0, -0.68), at(0.36, -0.52), at(0.5, -0.1), at(0.44, 0.36), at(0.2, 0.62)];
    const inner: Pt[] = [at(-0.02, 0.56), at(-0.26, 0.36), at(-0.34, 0.02), at(-0.25, -0.28), at(0, -0.4), at(0.25, -0.28), at(0.34, 0.02), at(0.26, 0.36), at(0.02, 0.56)];
    const shape = [...curve(outer), ...curve(inner).reverse()];
    plate.cover(put(shape));
    strands(outer, inner, Math.max(3, Math.round((0.22 * s) / 2.1)), weight * 0.65);
    plate.contour(put(shape), weight * 0.9, weight * 1.7);
    for (const side of [-1, 1]) plate.form(put(curve([at(0, 0.6), at(side * 0.1, 0.56), at(side * 0.26, 0.9), at(side * 0.1, 0.86)], true, 5)), weight * 0.8, weight * 1.4);
  }
  if (look.wear === 'hat') {
    const crown = curve([at(-0.4, -0.24), at(-0.42, -0.62), at(-0.2, -0.86), at(0.2, -0.86), at(0.42, -0.62), at(0.4, -0.24), at(0, -0.34)], true, 7);
    plate.form(put(crown), weight * 0.9, weight * 1.8);
    plate.hatch(put(crown), 0.1, 2.2, weight * 0.6, { tone: (x) => 0.36 + (x - look.x * hand.s) / (0.8 * s) });
    const brim = curve([at(-0.72, -0.26), at(0, -0.42), at(0.72, -0.26), at(0, -0.18)], true, 7);
    plate.form(put(brim), weight * 0.9, weight * 1.7);
  }
  if (look.wear === 'hood') {
    const outer: Pt[] = [at(-0.62, 1.0), at(-0.58, 0.2), at(-0.5, -0.36), at(-0.14 * d, -0.78), at(0.5, -0.36), at(0.58, 0.2), at(0.62, 1.0)];
    const inner: Pt[] = [at(-0.2, 0.8), at(-0.31 + 0.08 * d, 0.34), at(-0.29 + 0.08 * d, -0.14), at(0.08 * d, -0.42), at(0.29 + 0.08 * d, -0.14), at(0.31 + 0.08 * d, 0.34), at(0.2, 0.8)];
    const shape = [...curve(outer), ...curve(inner).reverse()];
    plate.cover(put(shape));
    strands(outer, inner, Math.max(3, Math.round((0.26 * s) / 2.2)), weight * 0.65);
    plate.contour(put(shape), weight * 0.8, weight * 1.8);
  }
}

export function belt(hand: Hand, from: Pt, to: Pt): void {
  const { plate, s, weight } = hand;
  const top = curve(scaled([from, [(from[0] + to[0]) / 2, from[1] + 0.12], to], s));
  const low = top.map(([x, y]) => [x, y + 0.17 * s] as Pt);
  plate.cover([...top, ...[...low].reverse()]);
  plate.cut(top, weight * 1.1);
  plate.cut(low, weight * 1.4);
}

/* ---------- the cast ---------- */

const mirrored = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [-x, y] as Pt);

export function begin(size: number, weight: number): Hand {
  return { plate: new Plate(), s: size / HEADS, weight };
}

/** Collar and open front of a shirt or coat. */
function collar(hand: Hand, wide: number, deep: number): void {
  const { plate, s, weight } = hand;
  for (const side of [-1, 1]) plate.form(curve(scaled([[side * 0.12, -6.44], [side * wide, -6.3], [side * (wide - 0.04), -6.0], [0.02 * side, -6.3 + deep]], s), true, 5), weight * 0.8, weight * 1.4);
}

/** The son: a young man in shirt and trousers. Body only; arms and head are drawn apart. */
export function son(size: number, weight: number, turned = false): Plate {
  const hand = begin(size, weight);
  const { plate, s } = hand;
  if (turned) leg(hand, [[-0.21, -3.3], [-0.27, -1.75], [-0.5, -0.22]], 1);
  else leg(hand, [[-0.26, -3.3], [-0.36, -1.75], [-0.44, -0.22]], -1);
  leg(hand, [[0.3, -3.3], [0.36, -1.75], [0.42, -0.24]], 1);
  /* a loose shirt, tucked in */
  const side: Pt[] = [[-0.36, -6.35], [-0.84, -6.06], [-0.78, -5.2], [-0.62, -4.3], [-0.62, -3.6]];
  cloth(hand, side, mirrored(side), { folds: 5, seed: 12, hem: 0.02, start: [0.3, 0.6], sway: 0.08 });
  belt(hand, [-0.62, -3.68], [0.62, -3.68]);
  if (turned) {
    /* A single visible collar point and the shirt opening on the far side. */
    plate.form(curve(scaled([[0.02, -6.44], [0.48, -6.26], [0.66, -5.87], [0.17, -6.13]], s), true), weight * 0.8, weight * 1.5);
    plate.cut(curve(scaled([[0.54, -6.1], [0.66, -5.5], [0.47, -3.7]], s)), weight);
  } else {
    collar(hand, 0.42, 0.62);
    plate.cut(scaled([[0.02, -5.66], [0.02, -3.8]], s), weight);
  }
  return plate;
}

/** The same person as a grown man, in a long open coat. */
export function man(size: number, weight: number): Plate {
  const hand = begin(size, weight);
  const { plate, s } = hand;
  leg(hand, [[-0.3, -3.2], [-0.38, -1.75], [-0.46, -0.22]], -1);
  leg(hand, [[0.32, -3.2], [0.38, -1.75], [0.44, -0.24]], 1);
  const side: Pt[] = [[-0.4, -6.35], [-0.98, -6.02], [-0.92, -5.1], [-0.78, -4.2], [-0.94, -3.1], [-1.06, -1.9]];
  cloth(hand, side, mirrored(side), { folds: 6, seed: 17, hem: 0.03, start: [0.45, 0.62], dark: 0.1 });
  /* the waistcoat between the open fronts */
  const front = dense(scaled([[-0.18, -6.2], [0.2, -6.2], [0.34, -5.3], [0.24, -4.0], [0.3, -3.0], [-0.1, -3.0], [-0.12, -4.0], [-0.26, -5.3]], s), 4);
  plate.form(front, weight * 0.9, weight * 1.5);
  plate.hatch(front, 0.1, 2.6, weight * 0.5, { tone: (x) => 0.18 + x / (0.9 * s) });
  for (let button = 0; button < 5; button += 1) plate.cut(ellipse(0.07 * s, (-5.3 + button * 0.42) * s, 0.03 * s, 0.03 * s, 0, 0, TAU, 8), () => weight);
  collar(hand, 0.5, 1.05);
  return plate;
}

/** The real mother: kerchief, crossed shawl, apron, and a basket on her arm. She looks to the left. */
export function mother(size: number, weight: number): Plate {
  const hand = begin(size, weight);
  const { plate, s } = hand;
  foot(hand, -0.3, 0, -1);
  foot(hand, 0.42, 0, -1);
  /* full skirt */
  cloth(hand, [[-0.62, -4.4], [-0.98, -3.6], [-1.12, -2.0], [-1.24, -0.3]], [[0.62, -4.4], [1.0, -3.6], [1.16, -2.0], [1.3, -0.3]], { folds: 9, seed: 31, hem: 0.07, start: [0, 0.3] });
  /* apron */
  cloth(hand, [[-0.46, -4.3], [-0.72, -3.2], [-0.84, -1.0]], [[0.34, -4.3], [0.44, -3.2], [0.5, -1.0]], { folds: 4, seed: 5, hem: 0.02, start: [0, 0.4], dark: -0.2 });
  for (const y of [-1.16, -1.3]) plate.cut(scaled([[-0.8, y], [-0.2, y + 0.03], [0.48, y]], s), weight * 0.8);
  /* bodice */
  const side: Pt[] = [[-0.38, -6.3], [-0.96, -5.98], [-0.88, -5.1], [-0.66, -4.3]];
  cloth(hand, side, mirrored(side), { folds: 4, seed: 9, hem: 0, start: [0.3, 0.6] });
  /* the basket hangs from the bent arm */
  arm(hand, [[0.82, -5.8], [1.3, -4.72], [0.42, -4.42]], { turn: 0.1 });
  const [bx, by] = [1.36, -3.56];
  plate.cut(curve(scaled([[bx - 0.62, by - 0.1], [bx - 0.5, by - 0.96], [bx - 0.06, by - 1.22], [bx + 0.42, by - 0.92], [bx + 0.62, by - 0.1]], s)), () => weight * 1.8);
  const bowl = curve(scaled([[bx - 0.76, by - 0.12], [bx - 0.64, by + 0.5], [bx - 0.4, by + 0.78], [bx + 0.4, by + 0.78], [bx + 0.64, by + 0.5], [bx + 0.76, by - 0.12]], s));
  /* loaves and apples over the rim */
  for (const [x, y, rx, ry] of [[-0.34, -0.2, 0.3, 0.2], [0.3, -0.22, 0.32, 0.22], [0, -0.3, 0.26, 0.22]] as const) {
    const loaf = ellipse((bx + x) * s, (by + y) * s, rx * s, ry * s, 0.2 * x).slice(0, -1);
    plate.form(loaf, weight * 0.8, weight * 1.5);
    plate.hatch(loaf, 0.9, 2.4, weight * 0.5, { tone: (px) => 0.1 + (px - (bx + x) * s) / (0.5 * s) });
  }
  plate.form([...bowl], weight, weight * 1.8);
  const rows = s > 22 ? 6 : 4;
  for (let row = 0; row < rows; row += 1) {
    const k = row / rows;
    const y = lerp(by - 0.08, by + 0.74, k);
    const half = lerp(0.74, 0.42, k * k);
    plate.cut(curve(scaled([[bx - half, y], [bx, y + 0.09], [bx + half, y]], s)), () => weight * (row ? 0.75 : 1.5));
    for (let stake = 0; stake < 7; stake += 1) {
      if ((stake + row) % 2) continue;
      const x = bx + lerp(-half, half, (stake + 0.5) / 7);
      plate.cut(scaled([[x, y + 0.02], [x * 0.98 + bx * 0.02, y + 0.16]], s), () => weight * 1.5);
    }
  }
  /* the shawl over both shoulders, its ends crossed and tucked in */
  cloth(hand, [[0.3, -6.42], [0.92, -6.12], [1.14, -5.5], [0.94, -4.9]], [[0.02, -6.2], [0.1, -5.7], [-0.1, -5.0], [-0.34, -4.36]], { folds: 5, seed: 41, hem: 0.03, start: [0, 0.2], dark: 0.12 });
  cloth(hand, [[-0.3, -6.42], [-0.92, -6.12], [-1.14, -5.5], [-0.96, -4.8]], [[-0.02, -6.2], [0.02, -5.7], [0.24, -5.0], [0.38, -4.4]], { folds: 5, seed: 43, hem: 0.03, start: [0, 0.2] });
  arm(hand, [[-0.84, -5.76], [-1.2, -4.7], [-0.34, -4.1]], {});
  head(hand, { x: 0, y: -6.3, look: -1, wear: 'scarf' });
  return plate;
}

/** The first love: a girl with two braids, in a short dress with a sash, a flower in her hand. She looks to the left. */
export function girl(size: number, weight: number): Plate {
  const hand = begin(size, weight);
  const { plate, s } = hand;
  leg(hand, [[-0.22, -2.3], [-0.26, -1.2], [-0.3, -0.24]], -1);
  leg(hand, [[0.26, -2.3], [0.28, -1.2], [0.3, -0.22]], -1);
  arm(hand, [[0.68, -5.74], [0.98, -4.7], [0.86, -3.7]], { bare: true, wide: 0.94, turn: 0.2 });
  cloth(hand, [[-0.46, -4.5], [-0.8, -3.6], [-1.16, -2.0]], [[0.46, -4.5], [0.8, -3.6], [1.16, -2.0]], { folds: 8, seed: 61, hem: 0.09, start: [0, 0.2], dark: -0.1 });
  const side: Pt[] = [[-0.32, -6.28], [-0.74, -6.0], [-0.66, -5.2], [-0.48, -4.4]];
  cloth(hand, side, mirrored(side), { folds: 3, seed: 63, hem: 0, start: [0.4, 0.7], dark: -0.1 });
  belt(hand, [-0.52, -4.54], [0.52, -4.54]);
  /* the bow of the sash */
  for (const [x, y] of [[0.96, -4.72], [0.9, -4.14], [0.74, -3.5]] as const) plate.form(curve(scaled([[0.46, -4.46], [(0.46 + x) / 2, y - 0.12], [x, y], [(0.5 + x) / 2, y + 0.12]], s), true, 5), weight * 0.8, weight * 1.3);
  /* puffed sleeves */
  for (const way of [1, -1]) {
    const puff = ellipse(way * 0.76 * s, -5.62 * s, 0.32 * s, 0.4 * s, way * -0.35).slice(0, -1);
    if (way < 0) arm(hand, [[-0.72, -5.6], [-1.04, -4.7], [-1.42, -5.2]], { bare: true, wide: 0.94, fist: true });
    plate.form(puff, weight * 0.9, weight * 1.6);
    plate.hatch(puff, 1.2, 2.4, weight * 0.55, { tone: (x) => 0.2 + (x - way * 0.76 * s) / (0.6 * s) });
  }
  /* flower */
  const [fx, fy] = [-1.62, -6.32];
  plate.cut(curve(scaled([[-1.4, -4.86], [-1.5, -5.5], [fx, fy]], s)), () => weight * 1.2);
  plate.form(curve(scaled([[-1.46, -5.3], [-1.72, -5.56], [-1.92, -5.5], [-1.7, -5.3]], s), true, 5), weight * 0.8, weight * 1.2);
  for (let petal = 0; petal < 6; petal += 1) {
    const turn = (petal * TAU) / 6 + 0.2;
    plate.form(ellipse((fx + 0.2 * Math.cos(turn)) * s, (fy + 0.2 * Math.sin(turn)) * s, 0.17 * s, 0.1 * s, turn, 0, TAU, 12).slice(0, -1), weight * 0.8, weight * 1.2);
  }
  plate.form(ellipse(fx * s, fy * s, 0.08 * s, 0.08 * s, 0, 0, TAU, 10).slice(0, -1), weight, weight);
  head(hand, { x: 0, y: -6.22, look: -1, wear: 'braids', size: 1.04 });
  /* the braids lie in front of the shoulders */
  for (const way of [-1, 1]) {
    const spine = new Body(scaled([[way * 0.42, -6.86], [way * 0.5, -6.3], [way * 0.44, -5.6], [way * 0.46, -4.95]], s), profile([0.1, 0.12, 0.12, 0.1, 0.06].map((w) => w * s)), undefined, 30);
    const outline = spine.outline(0, 1, 18);
    plate.cover(outline);
    const links = 7;
    for (let link = 0; link < links; link += 1) {
      const u = link / links;
      plate.cut(curve([spine.at(u, -1), spine.at(u + 0.09, 0.1), spine.at(u + 0.06, 1)]), weight * 1.05);
      plate.cut(curve([spine.at(u + 0.07, 1), spine.at(u + 0.14, -0.1), spine.at(u + 0.13, -1)]), weight * 0.75);
    }
    plate.contour(outline, weight * 0.8, weight * 1.4);
    const [ex, ey] = spine.at(1, 0);
    for (const x of [-0.07, 0, 0.07]) plate.cut([[ex, ey], [ex + x * s, ey + 0.2 * s]], weight * 0.9);
  }
  return plate;
}

/** The later love, who becomes the woman of the next steps: hair in a knot, high collar, narrow waist, long skirt. Body only. */
export function lady(size: number, weight: number): Plate {
  const hand = begin(size, weight);
  const { plate, s } = hand;
  foot(hand, -0.34, 0, -1);
  cloth(hand, [[-0.46, -4.46], [-0.82, -3.7], [-0.86, -2.2], [-1.0, -1.0], [-1.3, -0.2]], [[0.46, -4.46], [0.86, -3.7], [0.94, -2.2], [1.16, -1.0], [1.62, -0.2]], { folds: 8, seed: 71, hem: 0.06, start: [0, 0.4], dark: 0.08 });
  /* two bands near the hem */
  for (const [y, k] of [[-0.86, 0.96], [-0.7, 1.02]] as const) plate.cut(curve(scaled([[-1.04 * k, y], [0.05, y + 0.12], [1.22 * k, y]], s)), () => weight * 1.1);
  const side: Pt[] = [[-0.34, -6.32], [-0.84, -6.02], [-0.76, -5.3], [-0.46, -4.42]];
  cloth(hand, side, mirrored(side), { folds: 5, seed: 73, hem: 0, start: [0.1, 0.5], dark: 0.05 });
  belt(hand, [-0.48, -4.54], [0.48, -4.54]);
  /* high collar and a row of buttons */
  plate.form(dense(scaled([[-0.24, -6.62], [0.24, -6.62], [0.34, -6.24], [-0.34, -6.24]], s), 4), weight * 0.9, weight * 1.4);
  for (let button = 0; button < 5; button += 1) plate.cut(ellipse(-0.08 * s, (-6.0 + button * 0.3) * s, 0.035 * s, 0.035 * s, 0, 0, TAU, 8), () => weight);
  return plate;
}

/** The father: an old man with hat, moustache and stick. He looks to the left. */
export function father(size: number, weight: number): Plate {
  const hand = begin(size, weight);
  const { plate, s } = hand;
  leg(hand, [[-0.3, -3.2], [-0.34, -1.75], [-0.38, -0.22]], -1);
  leg(hand, [[0.32, -3.2], [0.36, -1.75], [0.4, -0.24]], 1);
  const side: Pt[] = [[-0.42, -6.3], [-1.0, -5.98], [-1.02, -5.0], [-0.98, -4.1], [-1.04, -3.1], [-1.06, -2.3]];
  cloth(hand, side, mirrored(side), { folds: 4, seed: 91, hem: 0.03, start: [0.5, 0.62], dark: 0.26 });
  const front = scaled([[-0.2, -6.2], [0.2, -6.2], [0.32, -5.2], [0.12, -3.6], [-0.12, -3.6], [-0.32, -5.2]], s);
  plate.form(front, weight * 0.9, weight * 1.5);
  plate.cut(scaled([[0.02, -3.6], [0, -2.4]], s), weight * 1.4);
  const stick = new Body(scaled([[-1.5, 0], [-1.46, -3.6]], s), () => 0.06 * s, undefined, 20);
  plate.form(stick.outline(0, 1, 8), weight, weight * 1.5);
  arm(hand, [[0.82, -5.8], [1.18, -4.6], [0.98, -3.5]], {});
  arm(hand, [[-0.82, -5.8], [-1.36, -4.7], [-1.46, -3.74]], { fist: true });
  head(hand, { x: 0, y: -6.3, look: -1, wear: 'hat', beard: 'moustache' });
  return plate;
}

/* ---------- arms that move ---------- */

export interface Pose {
  /** Joints of the arm toward the other person and of the arm behind. */
  near: readonly [Pt, Pt, Pt];
  far: readonly [Pt, Pt, Pt];
  /** How far the hand is closed round a thread, 0 or 1, and whether one finger points. */
  grip?: boolean;
  point?: boolean;
}

/** Written for somebody who looks to the right; mirrored for the other side. */
export const POSES = {
  /** The son reaches up to the image. */
  reach: { near: [[0.72, -5.82], [1.36, -5.36], [1.96, -6.06]], far: [[-0.72, -5.82], [-1.08, -4.7], [-0.92, -3.6]] },
  calm: { near: [[0.78, -5.84], [1.16, -4.76], [1.5, -3.92]], far: [[-0.8, -5.84], [-1.18, -4.66], [-1.02, -3.5]] },
  point: { near: [[0.78, -5.8], [1.6, -5.5], [2.5, -5.62]], far: [[-0.8, -5.84], [-1.4, -4.86], [-0.78, -4.2]], point: true },
  hold: { near: [[0.78, -5.84], [1.2, -4.92], [1.84, -5.12]], far: [[-0.8, -5.84], [-1.18, -4.66], [-1.02, -3.5]], grip: true },
} satisfies Record<string, Pose>;

export type PoseName = keyof typeof POSES;

export const mixPose = (a: Pose, b: Pose, t: number): Pose => ({
  near: [0, 1, 2].map((joint) => mixPt(a.near[joint], b.near[joint], t)) as [Pt, Pt, Pt],
  far: [0, 1, 2].map((joint) => mixPt(a.far[joint], b.far[joint], t)) as [Pt, Pt, Pt],
  grip: t > 0.5 ? b.grip : a.grip,
  point: t > 0.5 ? b.point : a.point,
});

/** One arm of a pose. */
export function limb(hand: Hand, joints: readonly [Pt, Pt, Pt], way: 1 | -1, options: { grip?: boolean; point?: boolean; wide?: number } = {}): void {
  const flip = joints.map(([x, y]) => [x * way, y] as Pt);
  if (options.point) {
    /* the finger lies under the sleeve and the fist */
    const [, b, c] = flip;
    const angle = Math.atan2(c[1] - b[1], c[0] - b[0]);
    const finger = curve(place(scaled([[0.1, -0.07], [0.62, -0.05], [0.7, 0], [0.62, 0.05], [0.1, 0.07]], hand.s), c[0] * hand.s, c[1] * hand.s, 1, 1, angle), true, 5);
    hand.plate.form(finger, hand.weight * 0.8, hand.weight * 1.3);
  }
  arm(hand, flip, { fist: options.grip || options.point, wide: options.wide });
}
