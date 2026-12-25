/*
 * People. All are built the same way: a head, sleeves and pieces of cloth that
 * hang between two edges. The measure is the height of a head; a standing
 * figure is seven and a half heads tall and stands on y = 0.
 */

import { Body, Plate, TAU, chance, clamp, curve, ellipse, lerp, mixPt, place, profile, resample } from './engrave';
import type { Pt } from './engrave';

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

export type HeadWear = 'hair' | 'long' | 'bonnet' | 'tiara' | 'crown' | 'bald';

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
  if (look.wear === 'bonnet') {
    /* the flat cap of a scholar, with a soft brim over the ears */
    const way = d || 1;
    const lappet = curve([at(-0.42 * way, -0.2), at(-0.5 * way, 0.18), at(-0.42 * way, 0.5), at(-0.26 * way, 0.46), at(-0.27 * way, -0.1)], true, 5);
    plate.form(put(lappet), weight * 0.8, weight * 1.4);
    plate.hatch(put(lappet), 1.4, 2.2, weight * 0.6);
    const top = curve([at(-0.5 * way, -0.2), at(-0.6 * way, -0.5), at(-0.3 * way, -0.74), at(0.2 * way, -0.74), at(0.56 * way, -0.56), at(0.47 * way, -0.24), at(0, -0.3)], true, 7);
    plate.cover(put(top));
    plate.hatch(put(top), 0.35, 2.3, weight * 0.7, { bend: -0.1, tone: (x, y) => 0.5 + ((x - look.x * hand.s) * 0.4 + (y - (look.y - 1.3) * hand.s) * 0.5) / (0.6 * s) });
    plate.contour(put(top), weight * 0.9, weight * 1.8);
    const brim = curve([at(-0.47 * way, -0.16), at(0, -0.3), at(0.47 * way, -0.2)]);
    plate.cut(put(brim), weight * 2.2);
  }
  if (look.wear === 'tiara') {
    const shape = curve([at(-0.41, -0.18), at(-0.46, -0.6), at(-0.3, -1.14), at(0, -1.42), at(0.3, -1.14), at(0.46, -0.6), at(0.41, -0.18), at(0, -0.1)], true, 7);
    plate.cover(put(shape));
    plate.hatch(put(shape), 1.35, 2.3, weight * 0.55, { tone: (x) => 0.1 + (x - look.x * hand.s) / (0.7 * s) });
    plate.contour(put(shape), weight * 0.9, weight * 1.8);
    for (const [y, wide] of [[-0.26, 0.42], [-0.62, 0.45], [-0.96, 0.36]] as const) {
      plate.cut(put(curve([at(-wide, y), at(0, y + 0.1), at(wide, y)])), weight * 1.7);
      if (s > 11) for (let leaf = -2; leaf <= 2; leaf += 1) plate.cut(put([at(leaf * wide * 0.4, y + 0.08 - Math.abs(leaf) * 0.02), at(leaf * wide * 0.42, y - 0.09)]), weight * 1.5);
    }
    plate.cut(put([at(0, -1.42), at(0, -1.66)]), weight * 1.2);
    plate.cut(put([at(-0.09, -1.56), at(0.09, -1.56)]), weight * 1.2);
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

export function belt(hand: Hand, from: Pt, to: Pt): void {
  const { plate, s, weight } = hand;
  const top = curve(scaled([from, [(from[0] + to[0]) / 2, from[1] + 0.12], to], s));
  const low = top.map(([x, y]) => [x, y + 0.17 * s] as Pt);
  plate.cover([...top, ...[...low].reverse()]);
  plate.cut(top, weight * 1.1);
  plate.cut(low, weight * 1.4);
}

/** A closed form given in heads: black inside, with lines that follow its shadow. */
function board(hand: Hand, points: readonly Pt[], angle = 0, gap = 3, tone?: number): void {
  const { plate, s, weight } = hand;
  const shape = scaled(points, s);
  plate.form(shape, weight * 0.9, weight * 1.7);
  if (tone !== undefined) plate.hatch(shape, angle, gap, weight * 0.55, { tone: () => tone });
}

/** Nostradamus: he sits in a long gown at his desk and writes. The figure faces right; the pen is at the point returned. */
export function writer(size: number, weight: number): { plate: Plate; pen: Pt; quill: Pt } {
  const plate = new Plate();
  const s = size / 6;
  const hand: Hand = { plate, s, weight };
  /* chair: a straight back and a box seat */
  board(hand, [[-1.62, 0], [-1.62, -4.1], [-1.42, -4.22], [-1.3, -4.1], [-1.3, 0]], Math.PI / 2, 2.6, 0.4);
  board(hand, [[-1.3, 0], [-1.3, -1.72], [0.5, -1.72], [0.5, 0]], 0, 3.2, 0.36);
  /* the far side of the desk */
  board(hand, [[2.05, 0], [2.05, -2.55], [4.35, -2.55], [4.35, 0]], 0, 3, 0.3);
  const arch = curve(scaled([[2.4, 0], [2.4, -1.4], [2.75, -1.95], [3.2, -2.12], [3.65, -1.95], [4.0, -1.4], [4.0, 0]], s));
  plate.cover(arch);
  plate.cut(arch, () => weight * 1.2);
  plate.hatch(arch, Math.PI / 2, 2.8, weight * 0.55, { tone: (x) => 0.85 - (x / s - 2.4) / 1.9 });
  /* gown: the part over the knees falls to the floor in long folds */
  foot(hand, 1.55, 0.02, 1);
  foot(hand, 1.0, 0.04, 1);
  cloth(hand, [[-0.95, -2.5], [-1.16, -1.7], [-1.2, -0.8], [-1.28, -0.02]], [[0.72, -2.55], [1.52, -2.12], [1.68, -1.1], [1.62, -0.1]], { folds: 9, seed: 5, hem: 0.1, start: [0.04, 0.4], dark: 0.05 });
  cloth(hand, [[-0.42, -4.62], [-1.0, -4.3], [-1.1, -3.4], [-1.02, -2.2]], [[0.4, -4.62], [0.78, -4.2], [0.76, -3.2], [0.92, -2.3]], { folds: 6, seed: 12, hem: 0.05, start: [0, 0.45], dark: 0.08 });
  /* desk top, a slope that carries the letter */
  board(hand, [[1.72, -2.55], [4.6, -2.55], [4.6, -2.78], [1.72, -2.78]], 0, 2.4, 0.5);
  board(hand, [[1.9, -2.78], [3.5, -2.78], [3.5, -3.45]], 0, 2.6, 0.42);
  const sheet: Pt[] = [[1.78, -2.86], [3.36, -3.52], [3.46, -3.44], [1.9, -2.78]];
  plate.form(scaled(sheet, s), weight * 0.8, weight * 1.3);
  if (s > 15) for (let row = 0; row < 3; row += 1) plate.cut(scaled([[2.5 + row * 0.26, -3.22 - row * 0.11], [2.62 + row * 0.26, -3.17 - row * 0.11]], s), weight * 0.8);
  /* ink pot and a globe of the stars */
  board(hand, [[3.62, -2.78], [3.62, -3.02], [3.7, -3.1], [3.86, -3.1], [3.94, -3.02], [3.94, -2.78]], 0, 2.2, 0.6);
  const ball: Pt = [4.18, -3.72];
  plate.cut(scaled([[4.18, -2.78], [4.18, -3.2]], s), () => weight * 1.8);
  plate.cut(scaled([[3.98, -2.8], [4.38, -2.8]], s), () => weight * 2);
  const globe = ellipse(ball[0] * s, ball[1] * s, 0.5 * s, 0.5 * s).slice(0, -1);
  plate.form(globe, weight * 0.9, weight * 1.7);
  for (const [rx, turn] of [[0.16, 0.4], [0.33, 0.4], [0.5, 0.4]] as const) plate.contour(ellipse(ball[0] * s, ball[1] * s, rx * s, 0.5 * s, turn).slice(0, -1), weight * 0.5, weight * 0.8);
  plate.contour(ellipse(ball[0] * s, ball[1] * s, 0.5 * s, 0.13 * s, -0.4).slice(0, -1), weight * 0.8, weight * 1.4);
  /* quill, then the arm that holds it */
  const pen: Pt = [2.3, -3.08];
  const quill: Pt = [1.66, -4.72];
  const vane = curve([[2.18, -3.42], [2.08, -4.0], [1.72, -4.74], [1.6, -4.3], [1.86, -3.72]], true, 6);
  arm(hand, [[-0.34, -4.18], [-0.1, -3.2], [0.85, -2.86], [1.62, -3.06]], {});
  plate.form(scaled(vane, s), weight * 0.8, weight * 1.4, 'accent');
  for (let barb = 0; barb < 6; barb += 1) plate.cut(scaled([[lerp(2.1, 1.74, barb / 6), lerp(-3.6, -4.55, barb / 6)], [lerp(2.0, 1.62, barb / 6), lerp(-3.72, -4.6, barb / 6)]], s), weight * 0.7, 'accent');
  plate.cut(scaled([pen, [2.14, -3.5], quill], s), () => weight * 1.2, 'accent');
  arm(hand, [[0.4, -4.22], [0.66, -3.3], [1.4, -3.02], [2.02, -3.28]], { fist: true });
  head(hand, { x: 0.02, y: -4.52, turn: 0.2, look: 1, wear: 'bonnet', beard: true });
  return { plate, pen: [pen[0] * s, pen[1] * s], quill: [quill[0] * s, quill[1] * s] };
}

/** The dark king behind the clock, seen from the waist up; y = 0 is the edge on which his hands lie. He is a shape of black with light on one side only. */
export function darkKing(size: number, weight: number): Plate {
  const plate = new Plate();
  const s = size / 3.6;
  const put = (points: readonly Pt[]): Pt[] => scaled(points, s);
  const mirror = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [-x, y] as Pt);
  const cloak = [[0.34, -2.02], [0.72, -1.86], [1.36, -1.62], [1.84, -1.2], [2.16, -0.55], [2.42, 0.14]] as const;
  const right = curve(cloak);
  const outline = [...mirror(right).reverse(), ...right];
  plate.cover(put([...outline, [2.42, 0.4], [-2.42, 0.4]]));
  /* folds: few, only where the light from the left touches them */
  for (const [x0, y0, x1, y1, x2] of [[-1.22, -1.5, -1.62, -0.7, -1.7], [-0.9, -1.6, -1.18, -0.8, -1.2], [-0.58, -1.62, -0.72, -0.8, -0.68], [-0.26, -1.4, -0.3, -0.7, -0.24], [0.3, -1.5, 0.36, -0.7, 0.32], [0.82, -1.62, 1.12, -0.8, 1.16], [1.24, -1.52, 1.66, -0.7, 1.76]] as const) {
    plate.cut(put(curve([[x0, y0], [x1, y1], [x2, 0.05]])), (t) => weight * (x0 < 0 ? 1.1 : 0.7) * Math.sin(Math.PI * clamp(0.12 + t * 0.9)), 'shade');
  }
  plate.cut(put(mirror(right)), (t) => weight * lerp(1.2, 1.9, t));
  plate.cut(put(right), () => weight * 1.1, 'shade');
  /* collar */
  const collar = curve([[-0.62, -1.94], [-0.36, -1.5], [0, -1.3], [0.36, -1.5], [0.62, -1.94]]);
  plate.cut(put(collar), weight * 1.5);
  plate.cut(put(collar.map(([x, y]) => [x * 0.84, y + 0.02] as Pt)), weight * 0.7, 'shade');
  /* head: a dark face between long hair */
  const hair = curve([[-0.5, -1.72], [-0.6, -2.3], [-0.46, -2.86], [0, -3.02], [0.46, -2.86], [0.6, -2.3], [0.5, -1.72], [0.26, -1.62], [-0.26, -1.62]], true, 8);
  plate.cover(put(hair));
  plate.contour(put(hair), weight * 0.8, weight * 1.4);
  for (const side of [-1, 1]) for (let lock = 0; lock < 4; lock += 1) {
    const x = side * (0.34 + lock * 0.065);
    plate.cut(put(curve([[x * 0.86, -2.62], [x * 1.12, -2.2], [x, -1.74]])), weight * (side < 0 ? 0.9 : 0.6), 'shade');
  }
  const face = curve([[0, -1.62], [-0.22, -1.76], [-0.32, -2.12], [-0.27, -2.5], [0, -2.62], [0.27, -2.5], [0.32, -2.12], [0.22, -1.76]], true, 7);
  plate.cover(put(face));
  /* the face stays in shadow: brow, nose and beard are only hinted at */
  plate.cut(put(curve([[-0.27, -2.41], [-0.16, -2.37], [-0.05, -2.27]])), weight * 1.2, 'shade');
  plate.cut(put(curve([[0.05, -2.27], [0.16, -2.37], [0.27, -2.41]])), weight * 1.2, 'shade');
  plate.cut(put(curve([[-0.05, -2.3], [-0.07, -2.14], [-0.02, -2.06]])), weight * 1.1, 'shade');
  for (let lock = 0; lock < 9; lock += 1) {
    const k = lock / 4 - 1;
    plate.cut(put(curve([[k * 0.25, -2.02 + Math.abs(k) * -0.06], [k * 0.23, -1.84], [k * 0.1, -1.6 - Math.abs(k) * 0.1]])), weight * 0.95, 'shade');
  }
  plate.cut(put(curve([[-0.32, -2.12], [-0.27, -2.5], [0, -2.62]])), weight * 0.9, 'shade');
  /* crown: tall, with sharp points */
  const teeth: Pt[] = [[-0.5, -2.66]];
  for (let tooth = 0; tooth < 5; tooth += 1) {
    const x = -0.56 + tooth * 0.28;
    const high = tooth === 2 ? 0.92 : tooth % 2 ? 0.72 : 0.62;
    teeth.push([x - (tooth === 0 ? 0.04 : 0.02), -2.98], [x * 1.12, -2.66 - high], [x + 0.13, -2.96]);
  }
  teeth.pop();
  teeth.push([0.6, -2.98], [0.5, -2.66], [0.25, -2.58], [0, -2.55], [-0.25, -2.58]);
  plate.form(put(teeth), weight * 1.1, weight * 1.9);
  plate.cut(put(curve([[-0.54, -2.84], [0, -2.73], [0.54, -2.84]])), weight * 1.1);
  for (let gem = -2; gem <= 2; gem += 1) plate.contour(put(ellipse(gem * 0.2, -2.7 + Math.abs(gem) * 0.022, 0.045, 0.045, 0, 0, TAU, 12).slice(0, -1)), weight * 0.7, weight);
  plate.hatch(put(teeth), 1.5, 2.6, weight * 0.55, { tone: (x) => 0.15 + (x / s) * 0.9 });
  /* hands on the edge */
  for (const side of [-1, 1]) {
    const x = side * 1.62;
    const sleeve = put([[x - 0.42, -0.2], [x - 0.34, -0.72], [x + 0.34, -0.72], [x + 0.42, -0.2]]);
    plate.cover(sleeve);
    plate.cut(put(curve([[x - 0.42, -0.2], [x, -0.12], [x + 0.42, -0.2]])), weight * 1.5);
    for (let finger = 0; finger < 4; finger += 1) {
      const fx = x - 0.27 + finger * 0.18;
      plate.form(put(curve([[fx - 0.085, -0.16], [fx - 0.09, 0.12], [fx, 0.27 - Math.abs(finger - 1.4) * 0.03], [fx + 0.09, 0.12], [fx + 0.085, -0.16]], true, 5)), weight * 0.8, weight * 1.4);
    }
  }
  return plate;
}

/** Christ as a carved figure: open hands, a ring with a cross behind the head. */
export function christ(size: number, weight: number): Plate {
  const plate = new Plate();
  const hand: Hand = { plate, s: size / 8, weight };
  const { s } = hand;
  const fine = s > 12;
  const ring = ellipse(0, -7.14 * s, 0.86 * s, 0.86 * s).slice(0, -1);
  plate.form(ring, weight * 0.9, weight * 1.3);
  for (const [x, y] of [[-0.8, 0], [0.8, 0], [0, -0.8]] as const) plate.cut([[x * 0.45 * s, (-7.14 + y * 0.45) * s], [x * s, (-7.14 + y) * s]], () => weight * 1.2);
  foot(hand, 0.4, 0, 1);
  foot(hand, -0.4, 0, -1);
  cloth(hand, [[-0.4, -6.35], [-0.94, -6.05], [-0.86, -5.1], [-0.72, -4.2], [-0.9, -2.6], [-1.02, -0.24]], [[0.4, -6.35], [0.94, -6.05], [0.86, -5.1], [0.72, -4.2], [0.9, -2.6], [1.02, -0.24]], { folds: fine ? 7 : 4, seed: 6, hem: 0.08, start: [0.1, 0.5] });
  cloth(hand, [[-0.42, -6.34], [-1.0, -6.0], [-1.08, -4.6], [-1.0, -3.0], [-1.12, -1.3]], [[0.1, -6.2], [0.02, -5.2], [0.78, -4.05], [1.02, -3.1], [0.5, -1.9]], { folds: fine ? 6 : 3, seed: 13, hem: 0.09, start: [0, 0.3], dark: 0.06 });
  for (const side of [-1, 1]) arm(hand, [[side * 0.76, -5.86], [side * 1.24, -4.8], [side * 1.96, -5.06]], { turn: side * -0.35 });
  head(hand, { x: 0, y: -6.3, look: 0, wear: 'long', beard: true });
  return plate;
}

/** The Pope: cope, triple crown and a staff with a cross. */
export function pope(size: number, weight: number): Plate {
  const plate = new Plate();
  const hand: Hand = { plate, s: size / 8.4, weight };
  const { s } = hand;
  const fine = s > 12;
  foot(hand, 0.36, 0, 1);
  foot(hand, -0.36, 0, -1);
  cloth(hand, [[-0.36, -6.2], [-0.62, -5.0], [-0.7, -3.0], [-0.82, -0.2]], [[0.36, -6.2], [0.62, -5.0], [0.7, -3.0], [0.82, -0.2]], { folds: fine ? 6 : 3, seed: 3, start: [0.2, 0.5] });
  /* the cope opens in front; its borders are stitched */
  for (const side of [-1, 1]) {
    const outer: Pt[] = [[side * 0.4, -6.36], [side * 1.02, -5.96], [side * 1.34, -4.4], [side * 1.5, -2.2], [side * 1.62, -0.2]];
    const inner: Pt[] = [[side * 0.05, -6.2], [side * 0.2, -5.4], [side * 0.5, -3.8], [side * 0.78, -2.0], [side * 0.98, -0.2]];
    cloth(hand, side < 0 ? outer : inner, side < 0 ? inner : outer, { folds: fine ? 5 : 2, seed: side + 9, hem: 0.08, start: [0, 0.35], dark: side > 0 ? 0.14 : 0 });
    plate.cut(scaled(curve(inner.map(([x, y]) => [x + side * 0.16, y] as Pt)), s), weight * 1.1);
  }
  const shaft = 1.86;
  plate.cut(scaled([[shaft, 0], [shaft, -7.7]], s), () => weight * 2.6);
  for (const [y, wide] of [[-7.3, 0.3], [-6.92, 0.42]] as const) plate.cut(scaled([[shaft - wide, y], [shaft + wide, y]], s), () => weight * 2.2);
  arm(hand, [[0.8, -5.7], [1.36, -4.7], [1.8, -5.0]], { fist: true });
  arm(hand, [[-0.8, -5.7], [-1.3, -4.8], [-1.12, -5.6]], { turn: -0.2 });
  head(hand, { x: 0, y: -6.22, look: 0, wear: 'tiara', beard: true });
  return plate;
}

/** Cardinal d'Ailly in a wide hat; with both hands he turns the crank of the works. The end of the crank is the axle. */
export function cardinal(size: number, weight: number): { plate: Plate; axle: Pt } {
  const plate = new Plate();
  const hand: Hand = { plate, s: size / 7.9, weight };
  const { s } = hand;
  const put = (points: readonly Pt[]): Pt[] => scaled(points, s);
  const axle: Pt = [3.1, -4.0];
  foot(hand, 0.62, 0, 1);
  foot(hand, -0.3, 0, 1);
  arm(hand, [[0.2, -5.5], [1.1, -4.55], [2.05, -4.72]], { fist: true });
  cloth(hand, [[-0.42, -6.1], [-0.86, -5.4], [-0.86, -3.6], [-1.3, -0.12]], [[0.36, -6.1], [0.74, -5.4], [0.84, -3.4], [1.02, -0.2]], { folds: 7, seed: 15, hem: 0.1, start: [0.1, 0.45], dark: 0.05 });
  /* crank: axle, bar and grip */
  plate.form(put(ellipse(axle[0], axle[1], 0.34, 0.34, 0, 0, TAU, 24).slice(0, -1)), weight * 0.9, weight * 1.7);
  plate.form(put([[3.18, -3.86], [2.98, -3.96], [2.2, -4.98], [2.36, -5.1], [3.2, -4.12]]), weight * 0.9, weight * 1.7);
  plate.contour(put(ellipse(axle[0], axle[1], 0.13, 0.13, 0, 0, TAU, 14).slice(0, -1)), weight * 0.8, weight * 1.3);
  plate.form(put([[1.72, -5.14], [2.44, -5.14], [2.44, -4.92], [1.72, -4.92]]), weight * 0.9, weight * 1.6);
  arm(hand, [[0.42, -5.6], [1.0, -4.9], [1.86, -5.0]], { fist: true });
  cloth(hand, [[-0.3, -6.3], [-0.98, -5.86], [-1.16, -5.0], [-1.06, -4.1]], [[0.32, -6.3], [0.9, -5.8], [1.08, -5.1], [0.86, -4.36]], { folds: 6, seed: 4, hem: 0.08, start: [0, 0.4], dark: 0.1 });
  for (let button = 0; button < 4; button += 1) plate.cut(put([[0.42 + button * 0.045, -5.7 + button * 0.32], [0.48 + button * 0.045, -5.7 + button * 0.32]]), () => weight * 2.4);
  head(hand, { x: 0.04, y: -6.24, turn: 0.1, look: 1, wear: 'hair' });
  /* the hat with a cord and tassels at each side */
  for (const [side, low] of [[-0.8, -5.95], [0.88, -6.3]] as const) {
    plate.cut(put(curve([[side, -7.25], [side * 1.07, -6.8], [side * 0.98, low]])), weight * 1.2);
    for (const [dx, dy] of [[0, 0], [-0.13, 0.27], [0.13, 0.27]] as const) plate.form(put([[side * 0.98 + dx, low + dy], [side * 0.98 + dx - 0.085, low + dy + 0.25], [side * 0.98 + dx + 0.085, low + dy + 0.25]]), weight * 0.7, weight * 1.3);
  }
  const dome = curve([[-0.5, -7.36], [-0.44, -7.76], [0.04, -7.92], [0.52, -7.74], [0.58, -7.34]], false, 7);
  plate.cover(put(dome));
  plate.hatch(put(dome), 1.35, 2.5, weight * 0.55, { tone: (x) => 0.2 + (x / s) * 0.9 });
  plate.cut(put(dome), weight * 1.6);
  const brim = ellipse(0.05, -7.3, 1.12, 0.2, 0.05, 0, TAU, 40).slice(0, -1);
  plate.form(put(brim), weight * 0.9, weight * 1.9);
  plate.hatch(put(brim), 0.05, 2.2, weight * 0.55, { tone: (_, y) => 0.2 + (y / s + 7.3) * 3.4 });
  return { plate, axle: [axle[0] * s, axle[1] * s] };
}

/** The enemy as a carved figure: a crowned king in a dark cloak with a sword. */
export function enemy(size: number, weight: number): Plate {
  const plate = new Plate();
  const hand: Hand = { plate, s: size / 8.2, weight };
  const { s } = hand;
  const fine = s > 12;
  cloth(hand, [[-0.6, -6.2], [-1.3, -5.6], [-1.6, -3.0], [-1.9, -0.05]], [[0.6, -6.2], [1.3, -5.6], [1.6, -3.0], [1.9, -0.05]], { folds: fine ? 10 : 5, seed: 21, hem: 0.12, dark: 0.55, start: [0, 0.3] });
  foot(hand, 0.42, 0, 1);
  foot(hand, -0.42, 0, -1);
  cloth(hand, [[-0.4, -6.35], [-0.94, -6.05], [-0.8, -4.6], [-0.86, -2.6], [-0.96, -0.24]], [[0.4, -6.35], [0.94, -6.05], [0.8, -4.6], [0.86, -2.6], [0.96, -0.24]], { folds: fine ? 6 : 3, seed: 8, dark: 0.42, start: [0.2, 0.5] });
  belt(hand, [-0.76, -4.3], [0.76, -4.3]);
  /* the sword stands before him, both hands on its hilt */
  plate.form(scaled([[-0.11, -3.55], [0.11, -3.55], [0.09, -0.5], [0, -0.1], [-0.09, -0.5]], s), weight * 0.9, weight * 1.5);
  plate.form(scaled([[-0.5, -3.72], [0.5, -3.72], [0.5, -3.56], [-0.5, -3.56]], s), weight * 0.9, weight * 1.4);
  for (const side of [-1, 1]) arm(hand, [[side * 0.82, -5.82], [side * 1.3, -4.7], [side * 0.16, -4.08]], { fist: true });
  head(hand, { x: 0, y: -6.3, look: 0, wear: 'crown', beard: true });
  return plate;
}
