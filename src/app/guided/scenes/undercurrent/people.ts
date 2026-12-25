/*
 * People. All are built the same way: a head, sleeves and pieces of cloth that
 * hang between two edges. The measure is the height of a head; a standing
 * figure is seven and a half heads tall and stands on y = 0.
 */

import { Body, Plate, TAU, chance, clamp, curve, dense, ellipse, inside, lerp, mixPt, place, profile, resample } from './engrave';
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

export type HeadWear = 'hair' | 'long' | 'beret' | 'hood';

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
  if (look.wear !== 'hood') {
    const low: Pt[] = [at(-0.38, 0.1), at(-0.31, -0.18), at(0.06 * d, -0.38), at(0.31, -0.18), at(0.38, 0.1)];
    const high: Pt[] = [at(-0.46, 0.12), at(-0.42, -0.36), at(0, -0.62), at(0.42, -0.36), at(0.46, 0.12)];
    const shape = [...curve(low), ...curve(high).reverse()];
    plate.cover(put(shape));
    strands(low, high, Math.max(3, many), weight * 0.75);
    plate.contour(put(shape), weight * 0.8, weight * 1.6);
  }
  if (look.wear === 'beret') {
    /* the flat cap of a scholar */
    const cap = curve([at(-0.44, -0.2), at(-0.58, -0.38), at(-0.4, -0.62), at(0.04, -0.7), at(0.46, -0.6), at(0.6, -0.36), at(0.44, -0.2), at(0, -0.3)], true, 7);
    plate.cover(put(cap));
    plate.hatch(put(cap), 0.3, 2.2, weight * 0.6, { bend: -0.12, tone: (x) => 0.35 + (x - look.x * hand.s) / (0.9 * s) });
    plate.contour(put(cap), weight * 0.9, weight * 1.8);
  }
  if (look.wear === 'hood') {
    const outer: Pt[] = [at(-0.62, 0.86), at(-0.56, 0.2), at(-0.5, -0.32), at(-0.1 * d, -0.74), at(0.5, -0.32), at(0.56, 0.2), at(0.62, 0.86)];
    const inner: Pt[] = [at(-0.14, 0.72), at(-0.29 + 0.08 * d, 0.3), at(-0.29 + 0.08 * d, -0.14), at(0.08 * d, -0.4), at(0.29 + 0.08 * d, -0.14), at(0.29 + 0.08 * d, 0.3), at(0.14, 0.72)];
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

const handOf = (plate: Plate, size: number, weight: number): Hand => ({ plate, s: size / HEADS, weight });

/** The alchemist: a long gown, a flat cap, and in the raised hand a flask filled from the river. */
export function alchemist(size: number, weight: number): Plate {
  const plate = new Plate();
  const hand = handOf(plate, size, weight);
  const { s } = hand;
  foot(hand, -0.5, 0, -1);
  foot(hand, 0.36, 0, -1);
  cloth(hand, [[-0.42, -6.35], [-0.98, -6.0], [-0.88, -5.0], [-0.74, -4.2], [-0.98, -3.0], [-1.1, -1.6], [-1.26, -0.22]], [[0.4, -6.35], [0.96, -6.0], [0.86, -5.0], [0.72, -4.2], [0.98, -3.0], [1.1, -1.6], [1.22, -0.22]], { folds: 8, seed: 5, hem: 0.09, start: [0.2, 0.5], dark: 0.04 });
  belt(hand, [-0.76, -4.26], [0.74, -4.26]);
  arm(hand, [[0.78, -5.84], [1.16, -4.8], [0.52, -4.3]], { wide: 1.16 });
  arm(hand, [[-0.78, -5.86], [-1.56, -5.3], [-1.98, -6.3]], { fist: true, wide: 1.1 });
  const glass = (points: readonly Pt[]): Pt[] => scaled(points, s);
  const flask = curve(glass([[-2.12, -7.62], [-2.12, -7.12], [-2.44, -6.86], [-2.42, -6.5], [-2.02, -6.36], [-1.62, -6.5], [-1.6, -6.86], [-1.92, -7.12], [-1.92, -7.62]]), false, 6);
  plate.form(flask, weight * 0.8, weight * 1.4);
  const fill = curve(glass([[-2.36, -6.8], [-2.36, -6.55], [-2.02, -6.42], [-1.68, -6.55], [-1.68, -6.8]]), false, 6);
  plate.hatch(fill, 0, 2, weight, { ink: 'accent' });
  plate.cut([...fill, fill[0]], weight * 1.1, 'accent');
  head(hand, { x: 0, y: -6.3, look: -1, wear: 'beret', beard: true, turn: 0.08 });
  return plate;
}

/** Whoever looks through the telescope: a long coat over trousers. */
export function astronomer(size: number, weight: number): Plate {
  const plate = new Plate();
  const hand = handOf(plate, size, weight);
  leg(hand, [[0.32, -3.1], [0.36, -1.7], [0.38, -0.22]], 1);
  leg(hand, [[-0.3, -3.1], [-0.4, -1.7], [-0.46, -0.22]], 1);
  cloth(hand, [[-0.4, -6.35], [-0.94, -6.0], [-0.86, -5.1], [-0.7, -4.3], [-0.9, -3.2], [-1.0, -1.9]], [[0.42, -6.35], [0.94, -6.0], [0.84, -5.1], [0.66, -4.3], [0.82, -3.2], [0.86, -1.9]], { folds: 6, seed: 11, hem: 0.05, start: [0.35, 0.6] });
  arm(hand, [[-0.76, -5.84], [-1.06, -4.8], [-0.1, -4.5]], { fist: true });
  arm(hand, [[0.74, -5.84], [1.3, -5.2], [1.72, -6.1]], { fist: true });
  head(hand, { x: 0.06, y: -6.3, look: 1, wear: 'hair', turn: -0.2 });
  return plate;
}

/** Whoever carries the lamp through the centuries: a hooded cloak and a lantern on a short staff. The lamp hangs at LAMP. */
export const LAMP: Pt = [3.24, -1.88];
export function bearer(size: number, weight: number): Plate {
  const plate = new Plate();
  const hand = handOf(plate, size, weight);
  const { s } = hand;
  const lamp = new Plate();
  const on = (points: readonly Pt[]): Pt[] => scaled(points, s * 1.24);
  foot(hand, 0.5, 0, 1);
  foot(hand, -0.4, 0, 1);
  cloth(hand, [[-0.36, -6.3], [-0.98, -5.9], [-1.1, -4.4], [-1.24, -2.4], [-1.4, -0.24]], [[0.36, -6.3], [0.94, -5.9], [0.98, -4.4], [1.02, -2.4], [1.12, -0.24]], { folds: 6, seed: 3, hem: 0.1, start: [0.05, 0.4], dark: 0.1 });
  plate.cut(scaled([[1.23, -4.82], [LAMP[0], -4.38], [LAMP[0] + 0.18, -4.4]], s), () => weight * 1.65);
  arm(hand, [[0.66, -5.8], [1.1, -4.8], [1.75, -4.69]], { fist: true });
  head(hand, { x: 0.04, y: -6.25, look: 1, wear: 'hood' });
  /* Bow handle, pitched cap, three panes and a folded brass foot. */
  lamp.cut(curve(on([[-0.48, -1.1], [-0.49, -1.68], [0, -2.02], [0.49, -1.68], [0.48, -1.1]])), () => weight * 1.22, 'accent');
  const roof = dense(on([[-1.1, -0.78], [-0.28, -1.34], [0.28, -1.34], [1.1, -0.78]]));
  lamp.form(roof, weight * 1.15, weight * 1.85, 'accent');
  lamp.hatch(roof, 0.95, 2, weight * 0.8, { ink: 'accent' });
  lamp.form(dense(on([[-0.92, -0.77], [-0.76, 0.87], [0.76, 0.87], [0.92, -0.77]])), weight * 1.25, weight * 1.75, 'accent');
  for (const side of [-1, 1]) lamp.cut(on([[side * 0.55, -0.75], [side * 0.48, 0.85]]), () => weight * 0.92, 'accent');
  lamp.cut(on([[-0.98, 1.11], [0.98, 1.11]]), () => weight * 1.8, 'accent');
  const flame = curve(on([[0.15, -0.65], [-0.08, -0.17], [0, 0.23], [0, 0.56]]));
  const breadth = profile([0, 0.18, 0.35, 0.56, 0.6, 0.08]);
  lamp.cut(flame, (t) => s * breadth(t), 'accent');
  lamp.cut(on([[0, 0.52], [0, 0.86]]), () => weight * 1.5);
  plate.add(lamp, LAMP[0] * s, LAMP[1] * s);
  return plate;
}

/** A person of today at the foot of the ladder, a hand on the rail, looking up to the left. */
export function today(size: number, weight: number, reach: number): Plate {
  const plate = new Plate();
  const hand = handOf(plate, size, weight);
  leg(hand, [[0.36, -3.2], [0.42, -1.75], [0.44, -0.22]], 1);
  leg(hand, [[-0.3, -3.2], [-0.4, -1.75], [-0.46, -0.22]], -1);
  arm(hand, [[0.78, -5.84], [1.12, -4.7], [1.04, -3.5]], {});
  cloth(hand, [[-0.4, -6.35], [-0.96, -6.02], [-0.9, -5.1], [-0.78, -4.2], [-0.88, -3.2], [-0.94, -2.3]], [[0.42, -6.35], [0.96, -6.02], [0.88, -5.1], [0.76, -4.2], [0.9, -3.2], [0.98, -2.3]], { folds: 5, seed: 17, hem: 0.03, start: [0.45, 0.7] });
  const { s } = hand;
  /* the open front and the collar of the coat */
  plate.cut(curve(scaled([[-0.2, -6.2], [-0.12, -5.2], [-0.16, -4.0], [-0.2, -2.3]], s)), weight * 1.2);
  for (const side of [-1, 1]) plate.form(curve(scaled([[side * 0.12, -6.42], [side * 0.5, -6.3], [side * 0.46, -5.9], [-0.14 + side * 0.1, -5.36]], s), true, 5), weight * 0.8, weight * 1.4);
  arm(hand, [[-0.78, -5.86], [-1.0 - reach * 0.4, -5.0], [-0.86 - reach, -5.6]], { fist: true });
  head(hand, { x: 0, y: -6.3, look: -1, wear: 'hair', turn: 0.36 });
  return plate;
}

/** Registered to the hand of the figure in the church window. */
export function gospelBook(size: number, weight: number): Plate {
  const plate = new Plate();
  const s = size / HEADS;
  plate.form(dense(scaled([[0.14, -5.35], [0.78, -5.5], [0.92, -4.55], [0.28, -4.4]], s), 4), weight * 0.9, weight * 1.6);
  plate.cut(scaled([[0.5, -5.2], [0.58, -4.66]], s), weight);
  plate.cut(scaled([[0.36, -4.98], [0.7, -5.05]], s), weight);
  return plate;
}

/** Christ of the gospels as he stands in the church window: blessing, with a book, and a halo with the cross. */
export function christ(size: number, weight: number): Plate {
  const plate = new Plate();
  const hand = handOf(plate, size, weight);
  const { s } = hand;
  const [hx, hy] = [0, -7.08 * s];
  const halo = ellipse(hx, hy, 1.08 * s, 1.08 * s, 0, 0, TAU, 40).slice(0, -1);
  plate.form(halo, weight, weight * 1.5, 'accent');
  plate.cut(ellipse(hx, hy, 0.96 * s, 0.96 * s, 0, 0, TAU, 40), () => weight * 0.7, 'accent');
  for (const angle of [-Math.PI / 2, 0, Math.PI]) {
    for (const side of [-0.13, 0.13]) plate.cut([[hx + Math.cos(angle + side) * 0.5 * s, hy + Math.sin(angle + side) * 0.5 * s], [hx + Math.cos(angle + side * 1.5) * 0.95 * s, hy + Math.sin(angle + side * 1.5) * 0.95 * s]], () => weight * 0.9, 'accent');
  }
  foot(hand, 0.42, 0, 1);
  foot(hand, -0.42, 0, -1);
  cloth(hand, [[-0.4, -6.35], [-0.94, -6.05], [-0.86, -5.1], [-0.72, -4.2], [-0.88, -3.2], [-0.94, -1.8], [-1.04, -0.24]], [[0.4, -6.35], [0.94, -6.05], [0.84, -5.1], [0.7, -4.2], [0.86, -3.2], [0.9, -1.8], [1.02, -0.24]], { folds: 7, seed: 6, hem: 0.08, start: [0.1, 0.5] });
  /* the mantle from the left shoulder to the other hip */
  cloth(hand, [[-0.06, -6.2], [0.02, -5.2], [-0.74, -4.05], [-1.0, -3.1], [-0.56, -1.7]], [[0.44, -6.34], [1.02, -6.0], [1.1, -4.6], [1.02, -3.0], [1.14, -1.2]], { folds: 6, seed: 13, hem: 0.09, start: [0, 0.3], dark: 0.06 });
  arm(hand, [[0.8, -5.84], [1.2, -4.7], [0.5, -4.5]], { fist: true });
  plate.add(gospelBook(size, weight), 0, 0);
  arm(hand, [[-0.78, -5.86], [-1.3, -4.95], [-1.12, -5.95]], {});
  head(hand, { x: 0, y: -6.3, look: 0, wear: 'long', beard: true });
  return plate;
}

/* ---------- the person drawn in two halves ---------- */

/** One half of a standing person from the crown of the head to the sole, in heads; the axis is x = 0. */
const HALF: readonly Pt[] = [
  [0, -7.5], [0.2, -7.45], [0.36, -7.2], [0.4, -6.9], [0.36, -6.62], [0.25, -6.4], [0.21, -6.26], [0.24, -6.12], [0.5, -6.02], [0.86, -5.88], [1.02, -5.6], [1.1, -5.0], [1.16, -4.4], [1.22, -3.8], [1.2, -3.44], [1.24, -3.2], [1.2, -2.92], [1.07, -2.8], [0.96, -2.98], [0.96, -3.3], [0.93, -3.46],
  [0.92, -3.0], [0.94, -2.34], [0.72, -2.3], [0.66, -1.6], [0.56, -0.9], [0.5, -0.32], [0.7, -0.12], [0.72, 0], [0.4, 0.03], [0.16, 0], [0.16, -0.34], [0.16, -1.0], [0.1, -1.7], [0.06, -2.3], [0, -2.32],
];

/** Places along the cut edges where the band goes through, in heads. */
export const EYELETS: readonly number[] = [-5.63, -5.21, -4.79, -4.37, -3.95, -3.53, -3.11, -2.69];
export const EYELET_X = 0.23;
export const eyeletSide = (index: number): 1 | -1 => index % 2 ? 1 : -1;

const halfOutline = (s: number, side: 1 | -1): Pt[] => curve(HALF.map(([x, y]) => [x * s * side, y * s] as Pt), false, 6);

function eyelets(plate: Plate, s: number, side: 1 | -1, weight: number): void {
  EYELETS.forEach((y, index) => {
    if (eyeletSide(index) !== side) return;
    const x = EYELET_X * side * s;
    plate.form(ellipse(x, y * s, 0.099 * s, 0.108 * s, 0, 0, TAU, 22).slice(0, -1), weight * 1.05, weight * 1.65);
    plate.cut(ellipse(x, y * s, 0.129 * s, 0.138 * s, 0, 0.15, 2.85, 12), weight, 'shade');
  });
}

/** The conscious half: seen from outside, dressed, with an open eye. */
export function outerHalf(size: number, weight: number): Plate {
  const plate = new Plate();
  const s = size / HEADS;
  const outline = halfOutline(s, 1);
  const on = (points: readonly Pt[], soft = true): Pt[] => (soft ? curve(scaled(points, s), false, 8) : scaled(points, s));
  plate.cover(outline);
  const coat = on([[0, -5.0], [0.3, -5.9], [0.5, -6.02], [0.86, -5.88], [1.02, -5.6], [1.1, -5.0], [1.16, -4.4], [1.22, -3.8], [1.2, -3.46], [0.93, -3.46], [0.92, -3.0], [0.94, -2.34], [0, -2.34]], false);
  const round = (x: number, low: number, high: number): number => clamp((x / s - low) / (high - low));
  plate.hatch(coat, 0.16, 2.7, weight * 0.55, { bend: 0.03, tone: (x, y) => {
    const u = x / s;
    const v = y / s;
    const sleeve = u > 0.79 + 0.045 * (v + 5.4);
    return sleeve ? 0.02 + 0.95 * round(x, 0.86, 1.24) : -0.08 + 0.92 * round(x, 0.2, 0.92) + 0.1 * Math.sin(v * 3.1);
  } });
  const trousers = on([[0.05, -2.34], [0.72, -2.3], [0.66, -1.6], [0.56, -0.9], [0.5, -0.3], [0.17, -0.3], [0.16, -1.0], [0.1, -1.7]], false);
  plate.hatch(trousers, 0.1, 2.6, weight * 0.55, { tone: (x, y) => 0.05 + 0.9 * round(x, 0.22, 0.74) - 0.02 * (y / s) });
  plate.cut(on([[0.36, -2.2], [0.36, -1.4], [0.33, -0.4]]), weight * 1.1);
  /* shoe */
  plate.cut(on([[0.17, -0.3], [0.34, -0.36], [0.5, -0.3]]), weight * 1.3);
  plate.hatch(on([[0.18, -0.26], [0.5, -0.28], [0.7, -0.1], [0.7, 0], [0.18, 0]], false), 0.2, 2.2, weight * 0.6, { tone: (x) => 0.2 + 0.7 * round(x, 0.2, 0.7) });
  /* shirt, lapel, buttons, pocket, sleeve */
  plate.cut(on([[0, -5.98], [0.12, -6.14], [0.23, -6.2]]), weight * 1.2);
  plate.cut(on([[0, -5.72], [0.1, -5.84], [0.2, -6.12]]), weight * 0.9);
  const lapel = on([[0.24, -6.16], [0.46, -6.06], [0.56, -5.66], [0.46, -5.56], [0.5, -5.46], [0.03, -4.72], [0.1, -5.3]], false);
  plate.form(dense(lapel, 4), weight * 0.9, weight * 1.7);
  plate.hatch(lapel, 1.1, 2.8, weight * 0.55, { tone: (x) => 0.2 + 0.5 * round(x, 0.1, 0.6) });
  plate.cut(on([[0.74, -5.42], [0.8, -4.7], [0.87, -4.0], [0.93, -3.46]]), weight * 1.6);
  plate.cut(on([[0.93, -3.46], [1.07, -3.42], [1.21, -3.47]]), weight * 1.5);
  plate.cut(on([[0.92, -3.6], [1.07, -3.56], [1.22, -3.6]]), weight * 0.8);
  plate.cut(on([[0.34, -3.72], [0.56, -3.76], [0.76, -3.74]]), weight * 1.2);
  plate.cut(on([[0.34, -3.72], [0.34, -3.56], [0.75, -3.58], [0.76, -3.74]], false), weight * 0.9);
  for (const [x, a, b] of [[0.28, -3.3, -2.4], [0.52, -3.4, -2.38], [0.72, -3.2, -2.4]] as const) plate.cut(on([[x, a], [x + 0.03, (a + b) / 2], [x + 0.01, b]]), weight * 0.8);
  plate.cut(on([[0, -2.34], [0.5, -2.36], [0.94, -2.34]]), weight * 1.7);
  /* fingers */
  for (const x of [1.05, 1.12]) plate.cut(on([[x, -3.14], [x + 0.005, -2.9]]), weight * 0.8);
  /* face: an open eye, half a nose, half a mouth */
  const face = on([[0, -6.36], [0.25, -6.4], [0.36, -6.62], [0.39, -6.9], [0.34, -7.08], [0, -7.12]], false);
  plate.hatch(face, 0.2, 2.6, weight * 0.5, { tone: (x) => -0.12 + 0.85 * round(x, 0.08, 0.4) });
  plate.hatch(on([[0, -6.36], [0.24, -6.4], [0.21, -6.2], [0, -6.0]], false), 0.2, 2.2, weight * 0.55, { tone: () => 0.5 });
  plate.cut(on([[0.09, -6.89], [0.17, -6.945], [0.27, -6.88]]), weight * 1.5);
  plate.cut(on([[0.1, -6.88], [0.18, -6.85], [0.26, -6.88]]), weight * 0.9);
  plate.cut(ellipse(0.18 * s, -6.895 * s, 0.018 * s, 0.018 * s), () => 0.034 * s);
  plate.cut(on([[0.07, -7.0], [0.18, -7.04], [0.29, -6.99]]), weight * 1.2);
  plate.cut(on([[0.03, -6.9], [0.055, -6.76], [0.08, -6.7], [0, -6.67]]), weight * 1.1);
  plate.cut(on([[0, -6.55], [0.07, -6.555], [0.13, -6.57]]), weight * 1.3);
  /* hair, combed to the side */
  const hair = on([[0, -7.52], [0.2, -7.47], [0.38, -7.22], [0.42, -6.9], [0.36, -6.86], [0.33, -7.05], [0.16, -7.18], [0, -7.14]], false);
  plate.cover(hair);
  for (let strand = 0; strand < 9; strand += 1) {
    const t = strand / 8;
    plate.cut(on([[0, lerp(-7.5, -7.16, t)], [lerp(0.22, 0.17, t), lerp(-7.45, -7.18, t)], [lerp(0.41, 0.34, t), lerp(-7.16, -7.02, t)], [lerp(0.42, 0.37, t), -6.88]]), weight * (strand % 2 ? 0.7 : 1.1));
  }
  plate.contour(outline, weight * 1.1, weight * 2.3);
  eyelets(plate, s, 1, weight);
  return plate;
}

/** The unconscious half: the same outline, and in it dark water with a fish. The eye is closed. */
export function innerHalf(size: number, weight: number): Plate {
  const plate = new Plate();
  const s = size / HEADS;
  const outline = halfOutline(s, -1);
  plate.cover(outline);
  const level = -5.5;
  const random = chance(41);
  const rows = Math.round((-level * s) / Math.max(3.4, 0.062 * s));
  for (let row = 0; row <= rows; row += 1) {
    const deep = row / rows;
    const y = lerp(level, -0.05, deep) * s;
    const phase = random() * TAU;
    const wave = (0.045 - 0.02 * deep) * s;
    const breaks = random() * TAU;
    plate.broken(70, (t) => {
      const x = lerp(-1.3, 0, t) * s;
      const point: Pt = [x, y + wave * Math.sin((x / s) * 5.4 + phase) + wave * 0.4 * Math.sin((x / s) * 11 + phase * 2)];
      if (!inside(outline, point[0], point[1])) return [point, -1];
      return [point, row === 0 ? 1 : 0.42 + 0.7 * Math.sin((x / s) * 4 + breaks)];
    }, weight * (row === 0 ? 1.7 : lerp(1.15, 0.8, deep)), row % 3 ? 'shade' : 'line');
  }
  /* night above the water */
  for (let star = 0; star < 7; star += 1) {
    const x = lerp(-0.34, -0.06, random()) * s;
    const y = (star < 4 ? lerp(-7.35, -7.08, random()) : lerp(-5.95, -5.7, random())) * s;
    for (const [dx, dy] of [[0.03, 0], [0, 0.03]]) plate.cut([[x - dx * s, y - dy * s], [x + dx * s, y + dy * s]], weight * 0.9);
  }
  const on = (points: readonly Pt[]): Pt[] => curve(scaled(points, s), false, 8);
  plate.cut(on([[-0.28, -6.92], [-0.18, -6.86], [-0.09, -6.91]]), weight * 1.5);
  for (const x of [-0.24, -0.18, -0.12]) plate.cut(scaled([[x, -6.875], [x - 0.012, -6.825]], s), weight * 0.8);
  plate.cut(on([[-0.29, -7.0], [-0.18, -7.04], [-0.07, -7.01]]), weight);
  plate.cut(on([[0, -6.55], [-0.07, -6.555], [-0.13, -6.57]]), weight * 1.2);
  plate.contour(outline, weight * 1.1, weight * 2.1);
  eyelets(plate, s, -1, weight);
  return plate;
}
