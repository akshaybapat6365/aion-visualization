/*
 * People. All are built the same way: a head, sleeves and pieces of cloth that
 * hang between two edges. The measure is the height of a head, and every figure
 * stands on y = 0.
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
export function arm(hand: Hand, joints: readonly Pt[], options: { wide?: number; bare?: boolean; fist?: boolean; turn?: number; none?: boolean } = {}): void {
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
  if (!options.none) plate.form(shape, weight * 0.75, weight * 1.35);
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
function leg(hand: Hand, joints: readonly Pt[], way: number): void {
  const { plate, s, weight } = hand;
  const end = joints[joints.length - 1];
  foot(hand, end[0], end[1] + 0.18, way);
  const body = new Body(scaled(joints, s), profile([0.44, 0.38, 0.29, 0.3, 0.25, 0.2].map((w) => w * s)), undefined, 36);
  const outline = body.outline(0, 1, 26);
  plate.cover(outline);
  plate.round(body, 2.7, weight * 0.6, { bulge: 0.35, lift: 0.08 });
  plate.contour(outline, weight * 0.8, weight * 1.7);
}

export type HeadWear = 'hair' | 'long' | 'today';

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
  if (look.wear === 'long') {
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
  if (look.wear === 'hair' || look.wear === 'long') {
    const low: Pt[] = [at(-0.38, 0.1), at(-0.31, -0.18), at(0.06 * d, -0.38), at(0.31, -0.18), at(0.38, 0.1)];
    const high: Pt[] = [at(-0.46, 0.12), at(-0.42, -0.36), at(0, -0.62), at(0.42, -0.36), at(0.46, 0.12)];
    const shape = [...curve(low), ...curve(high).reverse()];
    plate.cover(put(shape));
    strands(low, high, Math.max(3, many), weight * 0.75);
    plate.contour(put(shape), weight * 0.8, weight * 1.6);
  }
  if (look.wear === 'today') {
    /* short hair with a parting, an ear, and glasses */
    const way = d || 1;
    for (const side of d ? [-d] : [-1, 1]) {
      const ear = curve([at(side * 0.33, -0.1), at(side * 0.42, -0.14), at(side * 0.44, 0.0), at(side * 0.38, 0.12), at(side * 0.32, 0.08)], true, 4);
      plate.form(put(ear), weight * 0.7, weight * 1.2);
    }
    const low: Pt[] = [at(-0.38, 0.0), at(-0.34, -0.2), at(-0.2 * way, -0.32), at(0.1 * way, -0.25), at(0.34, -0.2), at(0.38, 0.0)];
    const high: Pt[] = [at(-0.42, 0.02), at(-0.47, -0.32), at(-0.24, -0.62), at(0.1, -0.68), at(0.42, -0.42), at(0.42, 0.02)];
    const sorted = way > 0 ? low : [low[0], low[1], low[3], low[2], low[4], low[5]];
    const shape = [...curve(sorted), ...curve(high).reverse()];
    plate.cover(put(shape));
    strands(sorted, high, Math.max(4, Math.round((0.32 * s) / 1.8)), weight * 0.72);
    for (const t of [0.2, 0.32, 0.46, 0.62, 0.76]) plate.cut(put(curve([mixPt(at(-0.38, -0.05), at(0.38, -0.05), t), at(lerp(-0.3, 0.32, t), -0.36), at(lerp(-0.2, 0.2, t), -0.6)])), weight * 0.6, 'shade');
    plate.contour(put(shape), weight * 0.85, weight * 1.7);
    if (s > 13) {
      for (const side of [-1, 1]) {
        const x = 0.1 * d + side * 0.16;
        const wide = side === d ? 0.1 : 0.125;
        plate.cut(put(curve([at(x - wide, -0.1), at(x + wide, -0.1), at(x + wide, 0.07), at(x, 0.11), at(x - wide, 0.07)], true, 5).concat([at(x - wide, -0.1)])), () => weight * 1.05);
      }
      plate.cut(put([at(0.1 * d - 0.035, -0.05), at(0.1 * d + 0.06, -0.05)]), () => weight * 1.05);
      if (d) plate.cut(put([at(0.1 * d - d * 0.285, -0.06), at(-d * 0.36, -0.05)]), () => weight * 1.05);
    }
  }
}

/* ---------- the cast ---------- */

const mirrored = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [-x, y] as Pt);

export function belt(hand: Hand, from: Pt, to: Pt): void {
  const { plate, s, weight } = hand;
  const top = curve(scaled([from, [(from[0] + to[0]) / 2, from[1] + 0.12], to], s));
  const low = top.map(([x, y]) => [x, y + 0.17 * s] as Pt);
  plate.cover([...top, ...[...low].reverse()]);
  plate.cut(top, weight * 1.1);
  plate.cut(low, weight * 1.4);
}


function sneaker(hand: Hand, x: number, way: number): void {
  const { plate, s, weight } = hand;
  const put = (points: readonly Pt[]): Pt[] => place(scaled(points, s), x * s, 0, way, 1);
  const upper = curve(put([[-0.24, -0.34], [0.08, -0.36], [0.3, -0.2], [0.56, -0.12], [0.6, -0.02], [-0.26, -0.02]]), true, 5);
  plate.form(upper, weight * 0.8, weight * 1.4);
  for (const t of [0.12, 0.2, 0.28]) plate.cut(put([[t - 0.02, -0.27 + t * 0.3], [t + 0.12, -0.33 + t * 0.62]]), weight * 0.8);
  plate.form(curve(put([[-0.28, -0.06], [0.6, -0.08], [0.64, 0.02], [0.58, 0.06], [-0.26, 0.06]]), true, 4), weight * 0.8, weight * 1.5);
}

/** Trousers: a leg whose cloth breaks over the shoe. */
function trouser(hand: Hand, joints: readonly Pt[], way: number): void {
  const { plate, s, weight } = hand;
  const end = joints[joints.length - 1];
  sneaker(hand, end[0], way);
  const body = new Body(scaled(joints, s), profile([0.46, 0.42, 0.33, 0.32, 0.29, 0.27].map((w) => w * s)), undefined, 36);
  const outline = body.outline(0, 1, 26);
  plate.cover(outline);
  plate.round(body, 2.6, weight * 0.6, { bulge: 0.35, lift: 0.1 });
  for (const [u, v0, v1] of [[0.48, -0.9, 0.3], [0.53, -0.4, 0.9], [0.9, -0.9, 0.4], [0.95, -0.5, 0.9]] as const) plate.cut([body.at(u, v0), body.at(u + 0.02, (v0 + v1) / 2), body.at(u - 0.005, v1)], weight * 0.95);
  plate.contour(outline, weight * 0.8, weight * 1.7);
}

/** Where the picture in the breast sits, in heads. */
export const HEART: Pt = [0, -4.92];

/** A person of today who looks up at the stone on the right: glasses, an open jacket, trousers. */
export function visitor(size: number, weight: number): Plate {
  const plate = new Plate();
  const hand: Hand = { plate, s: size / HEADS, weight };
  const { s } = hand;
  trouser(hand, [[0.36, -3.3], [0.42, -1.75], [0.46, -0.24]], 1);
  trouser(hand, [[-0.34, -3.3], [-0.42, -1.75], [-0.48, -0.24]], -1);
  /* a knitted jersey */
  const jersey = curve(scaled([[-0.34, -6.36], [-0.9, -6.0], [-0.84, -5.0], [-0.78, -4.0], [-0.84, -3.12], [0, -3.02], [0.84, -3.12], [0.78, -4.0], [0.84, -5.0], [0.9, -6.0], [0.34, -6.36]], s), true, 6);
  plate.cover(jersey);
  plate.hatch(jersey, 0, 3, weight * 0.55, { bend: 0.03, tone: (x, y) => 0.3 + 0.3 * (x / s) - 0.03 * (y / s + 4) });
  plate.contour(jersey, weight * 0.7, weight * 1.2);
  plate.cut(curve(scaled([[-0.8, -3.32], [0, -3.22], [0.8, -3.32]], s)), weight * 0.9);
  /* the jacket hangs open on both sides */
  const outer: Pt[] = [[-0.42, -6.38], [-1.0, -6.02], [-0.98, -5.0], [-0.96, -4.0], [-1.06, -2.72]];
  const inner: Pt[] = [[-0.26, -6.3], [-0.52, -5.7], [-0.72, -4.9], [-0.7, -4.0], [-0.62, -2.66]];
  cloth(hand, outer, inner, { folds: 2, seed: 71, hem: 0.02, start: [0.3, 0.6], dark: 0.12 });
  cloth(hand, mirrored(inner), mirrored(outer), { folds: 2, seed: 74, hem: 0.02, start: [0.3, 0.6], dark: 0.2 });
  for (const side of [-1, 1]) plate.form(curve(scaled([[side * 0.2, -6.46], [side * 0.5, -6.36], [side * 0.72, -5.9], [side * 0.58, -5.56], [side * 0.36, -5.96]], s), true, 5), weight * 0.8, weight * 1.4);
  arm(hand, [[-0.84, -5.84], [-1.14, -4.72], [-1.16, -3.5]], { turn: -0.05 });
  arm(hand, [[0.84, -5.84], [1.14, -4.72], [1.18, -3.5]], { turn: 0.05 });
  head(hand, { x: 0.02, y: -6.3, look: 1, wear: 'today', turn: -0.16 });
  return plate;
}

/** The same person with spread arms, hanging where the opposites cross. The wrists lie at y = -6.3. */
export function hanging(size: number, weight: number): Plate {
  const plate = new Plate();
  const hand: Hand = { plate, s: size / HEADS, weight };
  const { s } = hand;
  trouser(hand, [[0.32, -3.3], [0.3, -1.75], [0.16, -0.24]], 0.5);
  trouser(hand, [[-0.32, -3.3], [-0.3, -1.75], [-0.14, -0.24]], -0.5);
  for (const way of [-1, 1]) arm(hand, [[way * 0.7, -5.8], [way * 1.9, -6.0], [way * 3.1, -6.3]], { wide: 0.95 });
  const jersey = curve(scaled([[-0.34, -6.36], [-0.92, -6.06], [-0.86, -5.2], [-0.74, -4.2], [-0.8, -3.1], [0, -2.98], [0.8, -3.1], [0.74, -4.2], [0.86, -5.2], [0.92, -6.06], [0.34, -6.36]], s), true, 6);
  plate.cover(jersey);
  plate.hatch(jersey, 0, s > 11 ? 2.8 : 2.4, weight * 0.6, { bend: 0.03, tone: (x) => 0.3 + 0.34 * (x / s) });
  plate.contour(jersey, weight * 0.8, weight * 1.5);
  plate.cut(curve(scaled([[-0.76, -3.3], [0, -3.2], [0.76, -3.3]], s)), weight * 0.9);
  head(hand, { x: 0, y: -6.24, look: 0, wear: 'today', turn: 0.1 });
  return plate;
}
