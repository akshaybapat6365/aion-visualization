/*
 * People. All are built the same way: a head, sleeves and pieces of cloth that
 * hang between two edges. The measure is the height of a head; a standing
 * figure is seven and a half heads tall and stands on y = 0.
 */

import { Body, Plate, TAU, chance, clamp, curve, ellipse, lerp, mixPt, place, profile, resample } from './engrave';
import type { Pt } from './engrave';
import { ball } from './things';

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

export type HeadWear = 'hair' | 'long' | 'veil' | 'hood' | 'mitre' | 'beret' | 'tophat';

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
  if (s > 13 || look.wear === 'tophat') {
    plate.cut(put(curve([at(0.1 * d - 0.05, -0.1), at(0.11 * d + 0.02 * (d || 1), 0.02), at(0.17 * d + 0.03, 0.12), at(0.1 * d - 0.02, 0.15)])), weight * 0.85);
    for (const side of [-1, 1]) {
      const x = 0.1 * d + side * 0.16;
      if (Math.abs(x) > 0.29) continue;
      if (look.wear === 'tophat') {
        plate.cut(put(curve([at(x - 0.09, 0), at(x, -0.05), at(x + 0.08, -0.015)])), () => weight * 1.1);
        plate.cut(put([at(x + 0.035, -0.035), at(x + 0.035, 0.036)]), () => weight * 1.65);
      } else plate.cut(put(curve([at(x - 0.07, -0.03), at(x, 0.005), at(x + 0.07, -0.03)])), weight * 0.95);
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
  if (look.wear === 'veil' || look.wear === 'hood') {
    const top = look.wear === 'hood' ? -0.86 : -0.64;
    const outer: Pt[] = [at(-0.62, 1.02), at(-0.54, 0.3), at(-0.46, -0.3), at(0, top), at(0.46, -0.3), at(0.54, 0.3), at(0.62, 1.02)];
    const inner: Pt[] = [at(-0.36, 1.06), at(-0.35, 0.36), at(-0.31, -0.16), at(0, -0.4), at(0.31, -0.16), at(0.35, 0.36), at(0.36, 1.06)];
    const shape = [...curve(outer), ...curve(inner).reverse()];
    plate.cover(put(shape));
    strands(outer, inner, Math.max(3, Math.round((0.2 * s) / 2.2)), weight * 0.65);
    plate.contour(put(shape), weight * 0.8, weight * 1.7);
  }
  if (look.wear === 'mitre') {
    /* the tall cap of a priest */
    const cap = curve([at(-0.4, -0.12), at(-0.46, -0.7), at(-0.24, -1.25), at(0, -1.55), at(0.24, -1.25), at(0.46, -0.7), at(0.4, -0.12), at(0, -0.26)], true, 7);
    plate.form(put(cap), weight * 0.9, weight * 1.8);
    plate.hatch(put(cap), 0.1, 2.4, weight * 0.6, { tone: (x) => 0.2 + (x - look.x * hand.s) / (0.8 * s) });
    plate.cut(put(curve([at(-0.43, -0.34), at(0, -0.48), at(0.43, -0.34)])), weight * 1.1);
    plate.cut(put(curve([at(-0.45, -0.52), at(0, -0.66), at(0.45, -0.52)])), weight * 0.9);
  }
  if (look.wear === 'beret') {
    const cap = curve([at(-0.44, -0.2), at(-0.74, -0.42), at(-0.5, -0.78), at(0.1, -0.84), at(0.66, -0.66), at(0.72, -0.36), at(0.44, -0.2), at(0, -0.34)], true, 7);
    plate.form(put(cap), weight * 0.9, weight * 1.8);
    plate.hatch(put(cap), 0.35, 2.4, weight * 0.6, { tone: (x, y) => 0.24 + (x - look.x * hand.s) / (1.2 * s) + (y - (look.y - 1.4) * hand.s) / (1.6 * s) });
  }
  if (look.wear === 'tophat') {
    const crown = [at(-0.36, -0.3), at(-0.4, -1.2), at(0.4, -1.2), at(0.36, -0.3)];
    plate.form(put(crown), weight * 0.9, weight * 1.8);
    plate.hatch(put(crown), Math.PI / 2, 2.2, weight * 0.65, { tone: (x) => 0.36 + (x - look.x * hand.s) / (0.7 * s) });
    plate.cut(put([at(-0.37, -0.42), at(0.37, -0.42)]), () => weight * 1.5);
    const brim = curve([at(-0.66, -0.36), at(0, -0.24), at(0.66, -0.36), at(0, -0.4)], true, 6);
    plate.form(put(brim), weight * 0.9, weight * 1.6);
  }
}

/* ---------- the cast ---------- */

const mirrored = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [-x, y] as Pt);

function begin(size: number, weight: number): Hand {
  return { plate: new Plate(), s: size / HEADS, weight };
}

/** A long robe that hangs from the shoulders to the feet, girt at the waist. */
function robe(hand: Hand, seed: number, options: { wide?: number; folds?: number; dark?: number; hem?: number; low?: number } = {}): void {
  const { wide = 1, folds = 7, dark = 0, low = -0.24 } = options;
  const side: Pt[] = [[-0.4, -6.35], [-0.94, -6.05], [-0.84, -5.1], [-0.68, -4.25], [-0.86 * wide, -3.2], [-0.94 * wide, -1.8], [-1.06 * wide, low]];
  cloth(hand, side, mirrored(side), { folds, seed, hem: options.hem ?? 0.08, start: [0.12, 0.5], dark });
}

/** A mantle over one shoulder; way 1 lies on the left side of the picture. */
function mantle(hand: Hand, seed: number, way: 1 | -1, dark = 0.08): void {
  const outer: Pt[] = [[-0.42, -6.36], [-1.02, -6.02], [-1.1, -4.6], [-1.04, -3.0], [-1.2, -1.2]];
  const inner: Pt[] = [[0.12, -6.22], [0.02, -5.2], [0.4, -4.05], [0.5, -3.0], [0.1, -1.8]];
  if (way > 0) cloth(hand, outer, inner, { folds: 5, seed, hem: 0.09, start: [0, 0.3], dark });
  else cloth(hand, mirrored(inner), mirrored(outer), { folds: 5, seed, hem: 0.09, start: [0, 0.3], dark });
}

function rod(hand: Hand, x0: number, y0: number, x1: number, y1: number, thick = 0.075): void {
  const { plate, s, weight } = hand;
  const body = new Body(scaled([[x0, y0], [x1, y1]], s), () => thick * s, undefined, 30);
  const outline = body.outline(0, 1, 12);
  plate.cover(outline);
  plate.round(body, 3.2, weight * 0.6, { bulge: 0.6, lift: 0.1 });
  plate.contour(outline, weight * 0.8, weight * 1.5);
}

export function belt(hand: Hand, from: Pt, to: Pt): void {
  const { plate, s, weight } = hand;
  const top = curve(scaled([from, [(from[0] + to[0]) / 2, from[1] + 0.12], to], s));
  const low = top.map(([x, y]) => [x, y + 0.17 * s] as Pt);
  plate.cover([...top, ...[...low].reverse()]);
  plate.cut(top, weight * 1.1);
  plate.cut(low, weight * 1.4);
}

/** Moses with the staff and the two tablets. */
export function moses(size: number, weight: number): Plate {
  const hand = begin(size, weight);
  const { plate, s } = hand;
  foot(hand, 0.42, 0, 1);
  foot(hand, -0.44, 0, -1);
  robe(hand, 6);
  mantle(hand, 13, 1);
  rod(hand, -1.72, 0, -1.56, -7.5);
  arm(hand, [[-0.78, -5.84], [-1.34, -4.8], [-1.6, -5.3]], { fist: true });
  const slab = (x: number): Pt[] => scaled([[x - 0.52, -3.75], [x - 0.52, -5.3], ...curve([[x - 0.52, -5.3], [x - 0.3, -5.68], [x, -5.8], [x + 0.3, -5.68], [x + 0.52, -5.3]]), [x + 0.52, -3.75]], s);
  for (const x of [1.42, 0.62]) {
    plate.form(slab(x), weight * 1, weight * 2);
    for (let row = 0; row < 4; row += 1) {
      const y = -5.2 + row * 0.36;
      plate.cut(scaled([[x - 0.34, y], [x + 0.3 - 0.12 * (row % 2), y + 0.02]], s), weight * 0.85);
    }
  }
  arm(hand, [[0.78, -5.86], [1.5, -4.6], [0.96, -3.86]], { turn: -0.4 });
  head(hand, { x: 0, y: -6.3, look: 1, wear: 'long', beard: true });
  return plate;
}

/** Zipporah with the jar from the well at which Moses met her. */
export function zipporah(size: number, weight: number): Plate {
  const hand = begin(size, weight);
  const { plate, s } = hand;
  foot(hand, 0.36, 0, 1);
  robe(hand, 16, { wide: 0.94, folds: 8 });
  arm(hand, [[-0.76, -5.86], [-1.16, -4.7], [-0.7, -3.7]], {});
  arm(hand, [[0.76, -5.86], [1.5, -5.0], [1.7, -4.1]], { turn: 0.4 });
  /* the jar rests on her hip, in front of the arm */
  const jar = new Body(scaled([[0.98, -5.5], [1.02, -5.0], [1.06, -4.4], [1.1, -3.4]], s), profile([0.36, 0.23, 0.24, 0.52, 0.72, 0.74, 0.6, 0.3].map((w) => w * s)), undefined, 40);
  const outline = jar.outline(0, 1, 30);
  plate.cover(outline);
  plate.round(jar, 2.5, weight * 0.6, { bulge: 0.3, lift: 0.06 });
  for (const u of [0.36, 0.42, 0.72]) plate.cut([-1, -0.5, 0, 0.5, 1].map((v) => jar.at(u + 0.03 * (1 - v * v), v)), () => weight * 0.9);
  plate.contour(outline, weight * 1, weight * 2);
  plate.cut(curve(scaled([[0.8, -5.2], [0.46, -5.05], [0.5, -4.55]], s)), () => weight * 1.5);
  head(hand, { x: 0, y: -6.3, look: -1, wear: 'veil' });
  return plate;
}

/** Miriam with the timbrel raised above her head. */
export function miriam(size: number, weight: number): Plate {
  const hand = begin(size, weight);
  const { plate, s } = hand;
  foot(hand, -0.36, 0, -1);
  foot(hand, 0.46, 0, 1);
  robe(hand, 23, { wide: 1.04, folds: 8, hem: 0.12 });
  belt(hand, [-0.7, -4.3], [0.7, -4.3]);
  /* timbrel: a hoop with a skin and small plates in its rim */
  const [cx, cy] = [-1.42, -7.5];
  arm(hand, [[-0.74, -5.88], [-1.42, -5.5], [-1.5, -6.74]], { turn: 0.1 });
  const hoop = ellipse(cx * s, cy * s, 0.92 * s, 0.86 * s, -0.2).slice(0, -1);
  plate.form(hoop, weight * 1.2, weight * 2.2);
  plate.contour(ellipse(cx * s, cy * s, 0.7 * s, 0.65 * s, -0.2).slice(0, -1), weight * 0.7, weight * 1);
  plate.hatch(ellipse(cx * s, cy * s, 0.66 * s, 0.61 * s, -0.2), 0.9, 2.6, weight * 0.55, { tone: (x, y) => 0.2 + (x - cx * s + y - cy * s) / (1.4 * s) });
  for (let bell = 0; bell < 7; bell += 1) {
    const angle = bell * 0.9 + 0.2;
    plate.cut([[(cx + Math.cos(angle) * 0.73) * s, (cy + Math.sin(angle) * 0.69) * s], [(cx + Math.cos(angle) * 0.9) * s, (cy + Math.sin(angle) * 0.85) * s]], () => weight * 1.9);
  }
  arm(hand, [[0.76, -5.88], [1.5, -5.3], [0.98, -4.5]], { turn: -0.3 });
  head(hand, { x: 0, y: -6.3, look: -1, wear: 'long' });
  return plate;
}

/** Jethro, priest of Midian, with tall cap and a hanging censer. */
export function jethro(size: number, weight: number): Plate {
  const hand = begin(size, weight);
  const { plate, s } = hand;
  foot(hand, 0.44, 0, 1);
  foot(hand, -0.44, 0, -1);
  robe(hand, 31, { wide: 1.2, folds: 6 });
  /* the band of the priest runs down the middle */
  const band: Pt[] = scaled([[-0.27, -6.1], [0.27, -6.1], [0.3, -0.9], [-0.3, -0.9]], s);
  plate.form(band, weight * 0.9, weight * 1.5);
  for (let row = 0; row < 11; row += 1) {
    const y = -5.75 + row * 0.44;
    plate.cut(scaled([[-0.2, y], [0, y + 0.18], [0.2, y]], s), weight * 0.85);
  }
  arm(hand, [[-0.8, -5.84], [-1.3, -4.7], [-0.5, -4.28]], {});
  arm(hand, [[0.8, -5.84], [1.36, -4.98], [2, -5.56]], { fist: true });
  const censer = new Plate();
  for (const side of [-1, 1]) {
    censer.cut([[0, -1.52 * s], [side * 0.59 * s, 0]], (t) => weight * (1 + 0.2 * t));
  }
  const bowl = curve(scaled([[-0.62, 0], [-0.44, 0.45], [0, 0.64], [0.44, 0.45], [0.62, 0], [0, -0.38]], s), true, 6);
  censer.form(bowl, weight, weight * 1.8);
  censer.hatch(bowl, 1.2, 2.2, weight * 0.68, { tone: (x) => 0.36 + x / (1.1 * s) });
  censer.form(ellipse(0, 0, s * 0.68, s * 0.1), weight * 0.9, weight * 1.4);
  censer.form(ellipse(0, s * 0.7, s * 0.17, s * 0.1), weight * 0.8, weight * 1.2);
  censer.cut(curve(scaled([[0, -0.38], [0.4, -0.76], [0.74, -0.97], [0.54, -1.48], [0.77, -1.85]], s)), (t) => weight * lerp(1.35, 0.15, t));
  plate.add(censer, 2.1 * s, -4.05 * s);
  head(hand, { x: 0, y: -6.3, look: 0, wear: 'mitre', beard: true });
  return plate;
}

/** The Anthropos: upright, with open hands. The same figure stands in the middle of the ring at the end. */
export function anthropos(size: number, weight: number): Plate {
  const hand = begin(size, weight);
  foot(hand, 0.34, 0, 1);
  foot(hand, -0.34, 0, -1);
  robe(hand, 44, { wide: 0.92, folds: 7 });
  mantle(hand, 47, -1, 0.02);
  arm(hand, [[-0.78, -5.86], [-1.3, -4.86], [-1.86, -4.1]], { wide: 1.12, turn: 0.35 });
  arm(hand, [[0.78, -5.86], [1.3, -4.86], [1.86, -4.1]], { wide: 1.12, turn: -0.35 });
  head(hand, { x: 0, y: -6.3, look: 0, wear: 'long' });
  return hand.plate;
}

/** An ordinary man in a short tunic who looks up. */
export function mortal(size: number, weight: number): Plate {
  const hand = begin(size, weight);
  leg(hand, [[0.32, -2.9], [0.44, -1.6], [0.5, -0.24]], 1);
  leg(hand, [[-0.32, -2.9], [-0.4, -1.6], [-0.42, -0.22]], -1);
  const side: Pt[] = [[-0.4, -6.35], [-0.92, -6.05], [-0.84, -5.2], [-0.66, -4.3], [-0.84, -3.4], [-1.0, -2.4]];
  cloth(hand, side, mirrored(side), { folds: 6, seed: 52, hem: 0.1, start: [0.42, 0.55] });
  belt(hand, [-0.68, -4.28], [0.68, -4.28]);
  arm(hand, [[0.76, -5.86], [1.2, -4.8], [1.26, -3.6]], {});
  arm(hand, [[-0.76, -5.86], [-1.5, -5.7], [-1.72, -6.7]], { turn: 0.1 });
  /* The crown of the hair, 1.44 heads above the neck, meets the crystal. */
  head(hand, { x: 0, y: -HEADS + 1.44, wear: 'hair' });
  return hand.plate;
}

/** An early Christian at prayer: both hands raised, as in the paintings of the catacombs. */
export function praying(size: number, weight: number): Plate {
  const hand = begin(size, weight);
  foot(hand, 0.4, 0, 1);
  foot(hand, -0.4, 0, -1);
  robe(hand, 61, { wide: 1.02, folds: 8 });
  /* the two stripes of a late Roman tunic */
  for (const x of [-0.36, 0.36]) {
    for (const d of [0, 0.13]) hand.plate.cut(curve(scaled([[x + d - 0.06, -6.0], [x * 0.8 + d - 0.06, -4.3], [x * 1.1 + d - 0.06, -0.6]], hand.s)), weight * 1.1);
  }
  arm(hand, [[-0.76, -5.9], [-1.62, -5.5], [-1.9, -7.0]], { wide: 1.2, turn: 0.1 });
  arm(hand, [[0.76, -5.9], [1.62, -5.5], [1.9, -7.0]], { wide: 1.2, turn: -0.1 });
  head(hand, { x: 0, y: -6.3, look: -1, turn: -0.16, wear: 'veil' });
  return hand.plate;
}

/** A monk of the eleventh century who shields himself from the dark. */
export function monk(size: number, weight: number): Plate {
  const hand = begin(size, weight);
  const { plate, s } = hand;
  foot(hand, -0.42, 0, -1);
  robe(hand, 71, { wide: 1.12, folds: 6, dark: 0.3 });
  /* the scapular, a long strip over the habit */
  const strip = scaled([[-0.42, -5.9], [0.42, -5.9], [0.5, -0.7], [-0.5, -0.7]], s);
  plate.form(strip, weight * 0.9, weight * 1.5);
  plate.hatch(strip, Math.PI / 2, 2.6, weight * 0.6, { tone: (x) => 0.3 + x / (1.3 * s) });
  arm(hand, [[0.8, -5.84], [1.24, -4.7], [0.4, -4.4]], { wide: 1.25, fist: true });
  /* a cross in the hand */
  rod(hand, 0.4, -3.7, 0.4, -6.0, 0.06);
  rod(hand, 0.02, -5.4, 0.78, -5.4, 0.06);
  arm(hand, [[-0.8, -5.86], [-1.7, -5.6], [-2.1, -6.7]], { wide: 1.25, turn: 0 });
  head(hand, { x: 0, y: -6.3, look: -1, wear: 'hood' });
  return plate;
}

/** An alchemist who holds a flask up to the light. */
export function alchemist(size: number, weight: number): Plate {
  const hand = begin(size, weight);
  const { plate, s } = hand;
  foot(hand, 0.46, 0, 1);
  robe(hand, 83, { wide: 1.14, folds: 7, dark: 0.05 });
  belt(hand, [-0.7, -4.26], [0.7, -4.26]);
  arm(hand, [[-0.8, -5.84], [-1.36, -4.7], [-1.0, -3.7]], { wide: 1.2 });
  arm(hand, [[0.78, -5.86], [1.6, -5.4], [1.94, -6.5]], { wide: 1.2, fist: true });
  const flask = new Body(scaled([[1.98, -7.9], [1.97, -7.3], [1.96, -6.75], [1.95, -6.1]], s), profile([0.14, 0.11, 0.11, 0.12, 0.36, 0.56, 0.5, 0.1].map((w) => w * s)), undefined, 40);
  const outline = flask.outline(0, 1, 34);
  plate.cover(outline);
  plate.round(flask, 2.3, weight * 0.6, { from: 0.62, to: 0.97, bulge: 0.25, lift: 0.25 });
  plate.contour(outline, weight * 1, weight * 1.9);
  plate.cut([-1, 0, 1].map((v) => flask.at(0.62, v)), () => weight);
  head(hand, { x: 0, y: -6.3, look: 1, turn: 0.1, wear: 'beret', beard: true });
  return plate;
}

/** A man of science of the nineteenth century holds the rotundum at eye level. */
export function scientist(size: number, weight: number): Plate {
  const hand = begin(size, weight);
  const { plate, s } = hand;
  leg(hand, [[0.32, -3.2], [0.36, -1.7], [0.38, -0.24]], 1);
  leg(hand, [[-0.32, -3.2], [-0.36, -1.7], [-0.38, -0.22]], -1);
  /* the frock coat opens over a waistcoat */
  const side: Pt[] = [[-0.42, -6.3], [-0.94, -6.02], [-0.82, -5.1], [-0.66, -4.4], [-0.88, -3.3], [-1.0, -2.1]];
  cloth(hand, side, mirrored(side), { folds: 4, seed: 91, hem: 0.03, start: [0.5, 0.62], dark: 0.34 });
  const front = scaled([[-0.2, -6.2], [0.2, -6.2], [0.34, -5.2], [0.12, -4.0], [-0.12, -4.0], [-0.34, -5.2]], s);
  plate.form(front, weight * 0.9, weight * 1.5);
  for (let button = 0; button < 4; button += 1) plate.cut(ellipse(0, (-5.3 + button * 0.32) * s, 0.03 * s, 0.03 * s, 0, 0, TAU, 8), () => weight);
  plate.cut(scaled([[0.02, -4.0], [0, -2.2]], s), weight * 1.4);
  arm(hand, [[-0.8, -5.84], [-1.2, -4.5], [-0.6, -3.9]], { wide: 0.86, turn: -0.4 });
  arm(hand, [[0.78, -5.84], [1.4, -4.88], [1.78, -5.5], [1.86, -6.47]], { wide: 0.86, turn: 1.32 });
  plate.add(ball(0.6 * s, weight), 2.04 * s, -7.23 * s);
  head(hand, { x: 0, y: -6.3, look: 1, turn: -0.08, wear: 'tophat' });
  return plate;
}
