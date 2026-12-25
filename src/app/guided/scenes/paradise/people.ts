/*
 * People. All are built the same way: a head, sleeves and pieces of cloth that
 * hang between two edges. The measure is the height of a head; a standing
 * figure is seven and a half heads tall and stands on y = 0.
 */

import { Body, Plate, TAU, bundle, chance, clamp, curve, ellipse, lerp, mixPt, place, profile, resample } from './engrave';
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

export type HeadWear = 'hair' | 'long' | 'veil' | 'crown';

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
  if (look.wear === 'veil') {
    const outer: Pt[] = [at(-0.62, 1.02), at(-0.54, 0.3), at(-0.46, -0.3), at(0, -0.64), at(0.46, -0.3), at(0.54, 0.3), at(0.62, 1.02)];
    const inner: Pt[] = [at(-0.36, 1.06), at(-0.35, 0.36), at(-0.31, -0.16), at(0, -0.4), at(0.31, -0.16), at(0.35, 0.36), at(0.36, 1.06)];
    const shape = [...curve(outer), ...curve(inner).reverse()];
    plate.cover(put(shape));
    strands(outer, inner, Math.max(3, Math.round((0.2 * s) / 2.2)), weight * 0.65);
    plate.contour(put(shape), weight * 0.8, weight * 1.7);
  }
  if (look.wear === 'crown' && !look.bare) crown(hand, put, at(0, -0.4), 1);
}

/** Three tall, widely spaced points above a curved circlet. */
export function crown(hand: Hand, put: (points: readonly Pt[]) => Pt[], [cx, cy]: Pt, size: number): void {
  const { plate, weight } = hand;
  const at = (points: readonly Pt[]): Pt[] => put(place(points, cx, cy, size));
  const points: Pt[] = [[-0.84, -0.99], [-0.34, -0.46], [0, -1.23], [0.34, -0.46], [0.84, -0.99]];
  const rim = curve([[0.56, 0], [0, 0.07], [-0.56, 0]]);
  plate.form(at([...points, ...rim]), weight * 1.42, weight * 1.95);
  plate.cut(at(curve([[-0.62, -0.26], [0, -0.19], [0.62, -0.26]])), () => weight * 1.32);
  for (const [x, y] of [points[0], points[2], points[4]]) {
    const [px, py] = at([[x, y]])[0];
    plate.cut([[px, py - weight], [px, py + weight]], () => weight * 2.1);
  }
  if (hand.s > 9) {
    plate.form(at([[0, -0.71], [0.1, -0.49], [0, -0.32], [-0.1, -0.49]]), weight * 0.7, weight);
    for (const side of [-1, 1]) plate.cut(at([[0.47 * side, -0.25], [0.45 * side, 0.02]]), () => weight);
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


const sides = (hand: Hand, cloths: readonly (readonly [readonly Pt[], readonly Pt[], ClothOptions])[]): void => {
  for (const [left, right, options] of cloths) cloth(hand, left, right, options);
};

const handOf = (size: number, weight: number, heads = HEADS): Hand => ({ plate: new Plate(), s: size / heads, weight });

/** Level strokes under the feet, longer on the side in shade. */
function ground(hand: Hand, left: number, right: number): void {
  const { plate, s, weight } = hand;
  for (let row = 0; row < 3; row += 1) {
    const y = 0.08 * s + row * 1.9;
    plate.cut([[(left + row * 0.2) * s, y], [0, y + 0.4], [(right - row * 0.25) * s, y]], weight * 0.7, 'shade');
  }
}

/** The ego: a small king who strides along with cloak, crown and sceptre. He looks to the right. */
export function king(size: number, weight: number, stride: number): Plate {
  const hand = handOf(size, weight, 7.1);
  const { plate, s } = hand;
  ground(hand, -1.9, 2.3);
  /* the cloak blows out behind him */
  sides(hand, [[
    [[-0.5, -6.15], [-1.35, -5.4], [-2.26, -3.55], [-3.56 - 0.3 * stride, -1.64]],
    [[0.3, -6.1], [0.2, -4.6], [0.1, -2.6], [-0.1, -0.4]],
    { folds: 4, seed: 21, hem: 0.19, dark: 0.08, sway: 0.1 },
  ]]);
  foot(hand, 0.72 + 0.34 * stride, 0, 1);
  foot(hand, -0.42 - 0.3 * stride, -0.02, 1);
  sides(hand, [[
    [[-0.34, -6.2], [-0.72, -5.7], [-0.66, -4.6], [-0.62, -3.9], [-0.7, -2.4], [-0.72 - 0.22 * stride, -0.3]],
    [[0.42, -6.2], [0.86, -5.75], [0.8, -4.7], [0.66, -3.9], [0.86, -2.4], [0.98 + 0.26 * stride, -0.3]],
    { folds: 6, seed: 8, start: [0.38, 0.52], hem: 0.09 },
  ]]);
  belt(hand, [-0.62, -4.0], [0.68, -4.0]);
  /* sceptre in the hand that reaches forward */
  const rod = (points: readonly Pt[]): Pt[] => place(scaled(points, s), 2.05 * s, -5.05 * s, 1, 1, 0.16);
  plate.cut(rod([[0, 1.35], [0, -1.55]]), () => weight * 2.3);
  plate.form(ellipse(...(rod([[0, -1.8]])[0] as [number, number]), 0.27 * s, 0.27 * s, 0, 0, TAU, 14).slice(0, -1), weight * 0.8, weight * 1.4);
  arm(hand, [[0.66, -5.72], [1.2, -4.85], [2.0, -5.05]], { fist: true });
  arm(hand, [[-0.6, -5.7], [-1.02, -4.7], [-0.45, -4.05]], { fist: true });
  /* collar of fur */
  const collar = curve(scaled([[-0.78, -5.62], [-0.3, -5.3], [0.2, -5.24], [0.8, -5.66], [0.5, -6.16], [0, -5.98], [-0.42, -6.16]], s), true, 6);
  plate.form(collar, weight * 0.8, weight * 1.4);
  if (s > 8) for (const [x, y] of [[-0.42, -5.7], [-0.02, -5.52], [0.42, -5.68]] as Pt[]) plate.cut(scaled([[x, y - 0.1], [x + 0.02, y + 0.12]], s), weight * 1.4);
  head(hand, { x: 0.08, y: -6.05, look: 1, wear: 'crown', beard: true, size: 1.18 });
  return plate;
}

/** Before the stone the king goes down on one knee and holds out his crown. */
export function kneelingKing(size: number, weight: number): Plate {
  const hand = handOf(size, weight, 7.1);
  const { s } = hand;
  ground(hand, -2.4, 2.6);
  foot(hand, -1.75, 0, 1);
  sides(hand, [
    [[[-0.45, -4.15], [-1.15, -3.3], [-1.9, -1.7], [-2.6, -0.06]], [[0.5, -4.1], [0.35, -2.8], [0.3, -1.4], [0.25, -0.05]], { folds: 7, seed: 21, hem: 0.1, dark: 0.32 }],
  ]);
  foot(hand, 1.55, 0, 1);
  sides(hand, [
    [[[-0.28, -4.2], [-0.5, -3.2], [-0.62, -1.8], [-0.7, -0.06]], [[0.72, -4.1], [1.0, -3.1], [1.78, -2.35], [1.72, -1.2], [1.62, -0.2]], { folds: 7, seed: 5, hem: 0.08, start: [0.2, 0.5] }],
  ]);
  arm(hand, [[0.5, -3.8], [1.25, -3.05], [2.1, -3.0]], { turn: -0.2 });
  crown(hand, (points) => place(scaled(points, s), 2.55 * s, -3.1 * s, 1, 1, 0.12), [0, 0], 1.18);
  head(hand, { x: 0.5, y: -4.0, look: 1, wear: 'crown', bare: true, beard: true, size: 1.15, turn: 0.62 });
  return hand.plate;
}

/** The man under the tree: one hand on his breast, the other raised to the serpent. He looks to the right. */
export function seeker(size: number, weight: number): Plate {
  const hand = handOf(size, weight);
  ground(hand, -1.4, 2.2);
  leg(hand, [[-0.3, -2.9], [-0.42, -1.6], [-0.5, -0.22]], -1);
  leg(hand, [[0.32, -2.9], [0.5, -1.6], [0.56, -0.24]], 1);
  sides(hand, [[
    [[-0.4, -6.35], [-0.92, -6.02], [-0.84, -5.1], [-0.66, -4.3], [-0.84, -3.3], [-0.98, -2.1]],
    [[0.4, -6.35], [0.92, -6.02], [0.84, -5.1], [0.68, -4.3], [0.86, -3.3], [1.06, -2.1]],
    { folds: 7, seed: 14, hem: 0.1, start: [0.4, 0.54] },
  ]]);
  belt(hand, [-0.68, -4.28], [0.7, -4.28]);
  arm(hand, [[0.76, -5.88], [1.5, -5.86], [2.05, -6.75]], { turn: -0.1 });
  arm(hand, [[-0.76, -5.86], [-1.28, -4.86], [-0.24, -5.2]], { turn: -0.1 });
  head(hand, { x: 0, y: -6.3, look: 1, wear: 'hair', turn: -0.2 });
  return hand.plate;
}

function mantled(hand: Hand, way: 1 | -1, seeds: readonly [number, number], long = -0.24): void {
  const flip = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [x * way, y] as Pt);
  const pair = (outer: readonly Pt[], inner: readonly Pt[]): [Pt[], Pt[]] => (way > 0 ? [flip(outer), flip(inner)] : [flip(inner), flip(outer)]);
  foot(hand, 0.42 * way, 0, way);
  foot(hand, -0.46 * way, 0, -way as 1 | -1);
  const robe = pair([[-0.4, -6.35], [-0.94, -6.05], [-0.86, -5.1], [-0.7, -4.2], [-0.86, -3.2], [-0.94, -1.8], [-1.06, long]], [[0.4, -6.35], [0.94, -6.05], [0.84, -5.1], [0.66, -4.2], [0.86, -3.2], [0.88, -1.8], [1.0, long]]);
  cloth(hand, robe[0], robe[1], { folds: 7, seed: seeds[0], hem: 0.08, start: [0.1, 0.5] });
  const mantle = pair([[-0.42, -6.34], [-1.0, -6.0], [-1.08, -4.6], [-1.0, -3.0], [-1.12, -1.3]], [[0.1, -6.2], [0.02, -5.2], [0.78, -4.05], [1.02, -3.1], [0.5, -1.9]]);
  cloth(hand, mantle[0], mantle[1], { folds: 6, seed: seeds[1], hem: 0.09, start: [0, 0.3], dark: 0.06 });
}

function rod(hand: Hand, x: number, top: number, lean = 0): void {
  const { plate, s, weight } = hand;
  const body = new Body(scaled([[x, 0], [x + lean / 2, top / 2], [x + lean, top]], s), () => 0.07 * s, undefined, 40);
  plate.cover(body.outline(0, 1, 20));
  plate.contour(body.outline(0, 1, 20), weight * 0.8, weight * 1.5);
}

/** The husband: Moses with staff and long beard. */
export function moses(size: number, weight: number): Plate {
  const hand = handOf(size, weight);
  ground(hand, -2.2, 2.2);
  mantled(hand, 1, [6, 13]);
  rod(hand, -1.92, -7.9);
  arm(hand, [[-0.78, -5.84], [-1.24, -4.66], [-1.88, -5.0]], { fist: true });
  arm(hand, [[0.76, -5.86], [1.2, -4.9], [1.95, -4.95]], { turn: 0.05 });
  head(hand, { x: 0, y: -6.3, look: 1, wear: 'long', beard: true, size: 1.04 });
  return hand.plate;
}

/** The wife: Zipporah with the jar from the well. */
export function zipporah(size: number, weight: number): Plate {
  const hand = handOf(size, weight);
  const { plate, s } = hand;
  ground(hand, -1.4, 2.2);
  foot(hand, -0.4, 0, -1);
  foot(hand, 0.44, 0, 1);
  sides(hand, [[
    [[-0.36, -6.35], [-0.86, -6.02], [-0.74, -5.0], [-0.6, -4.3], [-0.86, -3.2], [-1.0, -1.8], [-1.14, -0.22]],
    [[0.36, -6.35], [0.86, -6.02], [0.74, -5.0], [0.6, -4.3], [0.86, -3.2], [1.0, -1.8], [1.14, -0.22]],
    { folds: 8, seed: 19, hem: 0.09, start: [0.34, 0.5] },
  ]]);
  belt(hand, [-0.62, -4.3], [0.62, -4.3]);
  /* the jar rests on her outer hip */
  const jar = curve(scaled([[1.16, -5.42], [1.82, -5.42], [1.72, -5.12], [2.16, -4.6], [2.06, -3.82], [1.72, -3.42], [1.24, -3.42], [0.92, -3.82], [0.82, -4.6], [1.26, -5.12]], s), true, 6);
  plate.cover(jar);
  plate.hatch(jar, 0.08, 2.7, weight * 0.6, { bend: 0.1, tone: (x) => 0.12 + (x / s - 1.15) * 0.9 });
  plate.contour(jar, weight * 0.9, weight * 1.8);
  plate.cut(curve(scaled([[0.86, -4.56], [1.5, -4.4], [2.14, -4.56]], s)), weight * 0.9);
  plate.cut(curve(scaled([[0.94, -4.34], [1.5, -4.18], [2.1, -4.34]], s)), weight * 0.7);
  arm(hand, [[0.7, -5.84], [1.52, -5.2], [1.46, -4.0]], { turn: 0.2 });
  arm(hand, [[-0.7, -5.84], [-1.2, -4.9], [-1.98, -4.92]], { turn: 0 });
  head(hand, { x: 0, y: -6.3, look: -1, wear: 'veil', size: 1.02 });
  return plate;
}

/** The sister: Miriam strikes the timbrel. */
export function miriam(size: number, weight: number): Plate {
  const hand = handOf(size, weight);
  const { plate, s } = hand;
  ground(hand, -1.4, 2.2);
  foot(hand, -0.5, 0, -1);
  foot(hand, 0.52, 0, 1);
  sides(hand, [[
    [[-0.36, -6.35], [-0.86, -6.02], [-0.74, -5.0], [-0.58, -4.3], [-0.92, -3.0], [-1.16, -1.6], [-1.46, -0.26]],
    [[0.36, -6.35], [0.86, -6.02], [0.74, -5.0], [0.6, -4.3], [0.84, -3.2], [0.94, -1.8], [1.0, -0.22]],
    { folds: 8, seed: 41, hem: 0.12, start: [0.34, 0.5], sway: 0.09 },
  ]]);
  belt(hand, [-0.62, -4.3], [0.62, -4.3]);
  const drum: Pt = [-1.72 * s, -6.95 * s];
  const skin = ellipse(drum[0], drum[1], 0.78 * s, 0.92 * s, 0.25).slice(0, -1);
  plate.form(skin, weight * 1, weight * 1.9);
  plate.contour(ellipse(drum[0], drum[1], 0.6 * s, 0.73 * s, 0.25).slice(0, -1), weight * 0.7, weight * 1);
  plate.hatch(skin, 0.7, 2.8, weight * 0.55, { tone: (x, y) => 0.15 + ((x - drum[0]) + (y - drum[1])) / (1.6 * s) });
  for (let bell = 0; bell < 6; bell += 1) {
    const angle = 0.3 + (bell * TAU) / 6;
    const [x, y] = [drum[0] + Math.cos(angle) * 0.69 * s, drum[1] + Math.sin(angle) * 0.83 * s];
    plate.cut([[x - 0.08 * s, y], [x + 0.08 * s, y]], () => weight * 1.8);
  }
  arm(hand, [[-0.72, -5.86], [-1.5, -5.2], [-1.6, -6.3]], { fist: true });
  arm(hand, [[0.72, -5.86], [1.3, -5.1], [1.9, -5.7]], { turn: -0.1 });
  head(hand, { x: 0, y: -6.3, look: 1, wear: 'long', size: 1.02, turn: -0.08 });
  return plate;
}

/** The wise old man: Jethro, bent, with a cloth round his head and a long beard. */
export function jethro(size: number, weight: number): Plate {
  const hand = handOf(size, weight);
  const { plate, s } = hand;
  ground(hand, -2.4, 1.8);
  mantled(hand, -1, [23, 34]);
  rod(hand, -1.72, -5.7, -0.12);
  arm(hand, [[-0.76, -5.84], [-1.2, -4.9], [-1.78, -5.5]], { fist: true });
  arm(hand, [[0.78, -5.84], [1.22, -4.7], [0.4, -4.4]], { fist: true });
  head(hand, { x: -0.18, y: -6.18, look: -1, wear: 'hair', beard: true, size: 1.04, turn: -0.14 });
  /* a long beard over the breast and a wound cloth over the brow */
  bundle(plate, scaled([[-0.62, -6.68], [-0.7, -6.1], [-0.5, -5.2]], s), scaled([[0.2, -6.56], [0.12, -6.0], [-0.34, -5.1]], s), Math.max(5, Math.round((0.5 * s) / 2)), weight * 0.8);
  const wound = place(scaled([[-0.5, -1.02], [-0.44, -1.5], [0, -1.74], [0.46, -1.5], [0.52, -1.02], [0, -1.18]], s), -0.18 * s, -6.18 * s, 1.04, 1.04, -0.14);
  plate.form(curve(wound, true, 7), weight * 0.8, weight * 1.6);
  for (const k of [0.3, 0.6, 0.86]) plate.cut(curve(place(scaled([[-0.48, -1.1 - 0.42 * k], [0, -1.2 - 0.34 * k], [0.5, -1.12 - 0.2 * k]], s), -0.18 * s, -6.18 * s, 1.04, 1.04, -0.14)), weight * 0.8);
  return plate;
}

/** Man and woman as two half figures that share one side. They grow out of the stone and turn to each other. */
export function halves(size: number, weight: number): Plate {
  const hand = handOf(size, weight, 4.9);
  const { plate } = hand;
  /* one body below, which parts into two */
  cloth(hand, [[-1.5, -2.6], [-1.28, -1.8], [-0.96, -0.8], [-0.64, 0.48]], [[1.5, -2.6], [1.28, -1.8], [0.96, -0.8], [0.64, 0.48]], { folds: 9, seed: 12, hem: 0.02, start: [0.1, 0.5], open: true });
  for (const way of [-1, 1] as const) {
    const man = way < 0;
    const x = 1.02 * way;
    const outer: Pt[] = [[x + 0.4 * way, -3.35], [x + (man ? 1.0 : 0.88) * way, -3.02], [x + (man ? 0.9 : 0.72) * way, -2.1], [x + (man ? 0.52 : 0.4) * way, -1.1], [x - 0.16 * way, 0.5]];
    const inner: Pt[] = [[x - 0.4 * way, -3.35], [x - 0.8 * way, -3.05], [x - 0.92 * way, -2.2], [x - 0.98 * way, -1.2], [x - 0.98 * way, 0.75]];
    cloth(hand, man ? outer : inner, man ? inner : outer, { folds: 5, seed: man ? 3 : 17, hem: 0.02, start: [0.05, 0.4], open: true });
    arm(hand, [[x + 0.76 * way, -2.86], [x + 1.45 * way, -2.1], [x + 2.2 * way, -2.7]], { turn: -0.2 * way });
    head(hand, { x, y: -3.3, look: -way, wear: man ? 'hair' : 'long', beard: man, turn: 0.07 * way });
  }
  /* the seam where they are joined */
  plate.cut(scaled([[0, -2.7], [0.03, -1.6], [-0.02, -0.4], [0, 0.75]], hand.s), weight * 1.6);
  return plate;
}
