/*
 * The people: the keeper of the light and a woman in a boat. Both are built the
 * same way: a head, sleeves and pieces of cloth that hang between two edges.
 * The measure is the height of a head; a standing figure is seven and a half
 * heads tall. Seen from far away the same figure is drawn with fewer lines.
 */

import { Body, Plate, TAU, chance, clamp, curve, ellipse, lerp, mixPt, place, profile, resample } from './engrave';
import type { Pt } from './engrave';

const HEADS = 7.5;

interface Hand {
  plate: Plate;
  /** Pixels for one head. */
  s: number;
  weight: number;
  /** Few lines, for a figure that is seen from far away. */
  plain: boolean;
}

const scaled = (points: readonly Pt[], s: number): Pt[] => points.map(([x, y]) => [x * s, y * s] as Pt);

export function begin(size: number, weight: number): Hand {
  const s = size / HEADS;
  return { plate: new Plate(), s, weight, plain: s < 5.4 };
}

/** Cloth that hangs between two edges, with folds that run along it and close shading on the side in shadow. */
function cloth(hand: Hand, left: readonly Pt[], right: readonly Pt[], options: { folds?: number; seed?: number; hem?: number; start?: number; dark?: number } = {}): void {
  const { plate, s, weight, plain } = hand;
  const { seed = 1, hem = 0.05, start = 0.2, dark = 0 } = options;
  const folds = plain ? Math.min(2, options.folds ?? 4) : (options.folds ?? 4);
  const random = chance(seed);
  const parts = 24;
  const a = resample(curve(scaled(left, s)), parts + 1);
  const b = resample(curve(scaled(right, s)), parts + 1);
  const at = (k: number, t: number): Pt => {
    const spot = clamp(t) * parts;
    const index = Math.min(parts - 1, Math.floor(spot));
    return mixPt(mixPt(a[index], a[index + 1], spot - index), mixPt(b[index], b[index + 1], spot - index), k);
  };
  const rim: Pt[] = Array.from({ length: 13 }, (_, index) => {
    const k = index / 12;
    const [x, y] = at(k, 1);
    return [x, y + hem * s * Math.abs(Math.sin(Math.PI * k * Math.max(1, folds)))];
  });
  const outline: Pt[] = [...a, ...rim, ...[...b].reverse()];
  plate.cover(outline);
  const long = Math.hypot(a[parts][0] - a[0][0], a[parts][1] - a[0][1]);
  if (!plain) {
    const rows = Math.max(3, Math.round(long / 2.6));
    for (let row = 1; row < rows; row += 1) {
      const t = row / rows;
      const from = [0.56, 0.78, 0.64, 0.86][row % 4] - dark;
      plate.cut(Array.from({ length: 6 }, (_, index) => at(lerp(from, 0.98, index / 5), t + 0.02 * Math.sin((Math.PI * index) / 5))), weight * 0.55, 'shade');
    }
  }
  for (let fold = 0; fold < folds; fold += 1) {
    const middle = (fold + 0.5) / folds + (random() - 0.5) * (0.3 / folds);
    const from = clamp(start + 0.25 * (random() - 0.5));
    plate.cut(Array.from({ length: 10 }, (_, index) => {
      const t = lerp(from, 1, index / 9);
      return at(clamp(middle + 0.05 * Math.sin(fold * 2 + t * 4) * (1 - t), 0.03, 0.97), t);
    }), (t) => weight * (plain ? 0.7 : 0.85) * Math.min(1, 0.2 + 1.6 * t), 'line');
  }
  plate.contour(outline, weight * (plain ? 0.95 : 0.8), weight * (plain ? 1.35 : 1.7));
}

/** A sleeve from shoulder to wrist with a hand at its end. */
function arm(hand: Hand, joints: readonly Pt[], wide = 1): void {
  const { plate, s, weight, plain } = hand;
  const last = joints[joints.length - 1];
  const before = joints[joints.length - 2];
  const angle = Math.atan2(last[1] - before[1], last[0] - before[0]);
  const fist = curve(place(scaled([[-0.3, -0.13], [0.05, -0.2], [0.27, -0.16], [0.32, 0.03], [0.22, 0.18], [0, 0.17], [-0.3, 0.12]], s), last[0] * s, last[1] * s, 1, 1, angle), true, 4);
  plate.form(fist, weight * 0.75, weight * 1.2);
  const body = new Body(scaled(joints, s), profile([0.24, 0.36, 0.33, 0.3, 0.28, 0.28].map((w) => w * s * wide * (plain ? 1.1 : 1))), undefined, 30);
  const outline = body.outline(0, 0.9, 18);
  plate.cover(outline);
  if (!plain) {
    plate.round(body, 2.6, weight * 0.55, { from: 0.08, to: 0.88, bulge: 0.4, lift: 0.04 });
    for (const v of [-0.3, 0.3]) plate.cut(Array.from({ length: 9 }, (_, index) => body.at(lerp(0.2, 0.86, index / 8), v)), weight * 0.65);
  }
  plate.rails(body, 0.03, 0.9, weight * 0.85, weight * (plain ? 1.2 : 1.5));
  plate.cut([-1, -0.4, 0.4, 1].map((v) => body.at(0.9, v)), () => weight);
}

/** A leg in a high boot. */
function leg(hand: Hand, joints: readonly Pt[], way: number): void {
  const { plate, s, weight, plain } = hand;
  const end = joints[joints.length - 1];
  const boot = curve(place(scaled([[-0.24, -0.4], [0.1, -0.4], [0.3, -0.16], [0.6, -0.08], [0.56, 0.03], [0, 0.04], [-0.26, 0]], s), end[0] * s, (end[1] + 0.2) * s, way, 1), true, 4);
  plate.form(boot, weight * 0.8, weight * 1.3);
  const body = new Body(scaled(joints, s), profile([0.44, 0.38, 0.3, 0.31, 0.28, 0.26].map((w) => w * s)), undefined, 24);
  const outline = body.outline(0, 1, 16);
  plate.cover(outline);
  if (!plain) plate.round(body, 2.6, weight * 0.55, { bulge: 0.35, lift: 0.06 });
  plate.contour(outline, weight * 0.8, weight * 1.5);
}

interface HeadLook {
  x: number;
  y: number;
  /** Tilt in radians, clockwise. */
  turn?: number;
  /** -1 looks to the left, 1 to the right. */
  look: number;
  wear: 'cap' | 'scarf';
}

/** The point given is the base of the neck. */
function head(hand: Hand, { x, y, turn = 0, look, wear }: HeadLook): void {
  const { plate, s, weight, plain } = hand;
  const put = (points: readonly Pt[]): Pt[] => place(scaled(points, s), x * s, y * s, look, 1, turn);
  const neck = put([[-0.2, -0.5], [-0.22, 0.1], [0.26, 0.1], [0.2, -0.5]]);
  plate.form(neck, weight * 0.7, weight * 1.1);
  /* the face in profile, turned a little toward us */
  const face = put(curve([[0.06, -1.34], [0.3, -1.24], [0.37, -0.98], [0.5, -0.78], [0.38, -0.7], [0.38, -0.52], [0.2, -0.36], [-0.08, -0.42], [-0.32, -0.66], [-0.38, -1], [-0.24, -1.28]], true, 5));
  plate.form(face, weight * 0.8, weight * 1.4);
  if (wear === 'cap') {
    /* beard, peaked cap */
    const beard = put(curve([[-0.24, -0.86], [0, -0.72], [0.28, -0.66], [0.44, -0.66], [0.42, -0.36], [0.18, -0.1], [-0.1, -0.24], [-0.26, -0.5]], true, 5));
    plate.form(beard, weight * 0.7, weight * 1.2);
    if (!plain) for (const k of [0, 0.14, 0.28, 0.42, 0.56]) plate.cut(put(curve([[-0.18 + k, -0.74 + 0.06 * k], [-0.14 + k * 0.96, -0.5], [-0.02 + k * 0.6, -0.24]])), weight * 0.7);
    if (!plain) plate.cut(put([[0.17, -0.94], [0.27, -0.95]]), weight * 1.2);
    const cap = put(curve([[-0.44, -1.02], [-0.5, -1.36], [-0.2, -1.6], [0.24, -1.56], [0.42, -1.28], [0.4, -1.08]], true, 5));
    plate.form(cap, weight * 0.9, weight * 1.5);
    if (!plain) for (const k of [0.2, 0.45, 0.7]) plate.cut(put([[-0.42 + 0.1 * k, -1.08 - 0.42 * k], [0.36 - 0.12 * k, -1.14 - 0.36 * k]]), weight * 0.6, 'shade');
    plate.cut(put([[-0.44, -1.06], [0.4, -1.1], [0.72, -1.0]]), () => weight * 1.7);
  } else {
    const shape = put(curve([[0.1, -1.42], [-0.3, -1.38], [-0.52, -1.02], [-0.5, -0.5], [-0.34, -0.1], [-0.7, 0.3], [-0.2, 0.2], [0.14, -0.28], [0.02, -0.5], [-0.08, -0.9], [0.06, -1.2], [0.32, -1.24]], true, 5));
    plate.form(shape, weight * 0.8, weight * 1.4);
    if (!plain) {
      for (const k of [0.25, 0.5, 0.75]) plate.cut(put(curve([[lerp(0.06, -0.3, k), lerp(-1.24, -1.36, k)], [lerp(-0.1, -0.5, k), -0.94], [lerp(0, -0.44, k), -0.42], [lerp(0.06, -0.4, k), 0.02]])), weight * 0.65);
      plate.cut(put([[0.18, -0.94], [0.28, -0.94]]), weight * 1.1);
    }
  }
}

export type KeeperPose = 'watch' | 'wind' | 'steer' | 'hold';

/** The keeper: long coat, boots, beard and cap. The middle of the feet is the origin; he or she looks to the right. */
export function keeperPlate(size: number, weight: number, pose: KeeperPose): Plate {
  const hand = begin(size, weight);
  const lean = { watch: 0, wind: 0.5, steer: -0.62, hold: 0.55 }[pose];
  /* the body leans from the feet up */
  const tip = ([x, y]: Pt): Pt => [x + lean * (-y / 6.2) ** 1.4, y + Math.abs(lean) * 0.12];
  const all = (points: readonly Pt[]): Pt[] => points.map(tip);
  const wide = pose === 'watch' ? 0.34 : 0.62;
  leg(hand, all([[-0.24, -3], [-0.3 - wide * 0.3, -1.6], [-0.28 - wide, -0.2]]), 1);
  leg(hand, all([[0.26, -3], [0.32 + wide * 0.3, -1.6], [0.3 + wide, -0.2]]), 1);
  const arms: Record<KeeperPose, readonly [readonly Pt[], readonly Pt[]]> = {
    watch: [[[-0.66, -5.86], [-0.98, -4.7], [-0.72, -3.6]], [[0.62, -5.86], [1.12, -4.96], [1.72, -4.34]]],
    wind: [[[-0.4, -5.8], [0.5, -4.8], [1.55, -4.7]], [[0.7, -5.86], [1.2, -4.6], [1.82, -3.7]]],
    steer: [[[0.44, -5.8], [-0.7, -5.2], [-1.7, -5.7]], [[-0.62, -5.86], [-1.3, -4.9], [-1.86, -5.1]]],
    hold: [[[0.44, -5.8], [-0.3, -5.6], [-2.3, -5.9]], [[-0.6, -5.86], [-1.2, -5.2], [-2.5, -5.2]]],
  };
  const [far, near] = arms[pose];
  arm(hand, all(far));
  const side: Pt[] = [[-0.4, -6.35], [-0.92, -6], [-0.86, -5], [-0.74, -4], [-0.96, -2.8], [-1.12, -1.7]];
  cloth(hand, all(side), all(side.map(([x, y]) => [-x, y] as Pt)), { folds: 4, seed: 17, hem: 0.03, start: 0.5, dark: 0.04 });
  if (!hand.plain) {
    const { plate, s } = hand;
    plate.cut(scaled(all([[0.12, -6.1], [0.2, -4.6], [0.16, -1.8]]), s), weight * 0.9);
    for (let button = 0; button < 4; button += 1) plate.cut(ellipse(...(tip([0.38, -5.4 + button * 0.62]).map((v) => v * s) as [number, number]), 0.05 * s, 0.05 * s, 0, 0, TAU, 8), () => weight * 0.8);
    plate.cut(scaled(all([[-0.76, -3.96], [0, -3.84], [0.76, -3.96]]), s), weight);
  }
  arm(hand, all(near));
  const [hx, hy] = tip([0, -6.3]);
  head(hand, { x: hx, y: hy, look: pose === 'steer' || pose === 'hold' ? -1 : 1, turn: lean * 0.12, wear: 'cap' });
  return hand.plate;
}

/** The bench is the origin. Her eye rests against the tube at (32, -28). */
export function watcherPlate(k: number, weight: number): Plate {
  const hand = begin(60 * k, weight);
  const { plate } = hand;
  const form = (points: Pt[]): void => {
    plate.form(scaled(curve(points, true, 5), k), weight, weight * 1.45);
  };
  const line = (points: Pt[], width = 1): void => {
    plate.cut(scaled(curve(points), k), weight * width);
  };
  /* The far hand braces against the gunwale. */
  arm(hand, [[2.5, -3.1], [3.3, -2.2], [3.8, -1.35]], 0.86);
  cloth(hand, [[2.58, -3.7], [1.8, -3.8], [0.7, -3.18], [0.05, -2.1], [-0.52, -0.7]],
    [[2.95, -3.16], [2.8, -2.65], [2, -1.9], [1.75, -1.4], [2.2, -0.65]], { folds: 4, seed: 8, start: 0.18 });
  /* The back of the neck, cheek, chin, lips, nose and forehead in one silhouette. */
  form([[19, -30], [23, -33], [24, -38], [30, -39], [34, -36], [34.4, -32.4],
    [33, -30], [33.2, -27.3], [31.2, -27.6], [30.2, -26.5], [29.3, -26.7],
    [27.7, -25.8], [25.4, -28.6], [23.2, -28], [21.7, -26.4]]);
  line([[30, -31.7], [31.9, -31.3], [32.8, -30.6]], 1.1);
  line([[30.2, -30.5], [31.4, -29.7], [32.3, -29.8]], 1.5);
  if (k > 1.25) line([[28.9, -27.8], [29.7, -27.1], [30.4, -27]], 0.8);
  /* Swept hair, gathered above the nape. */
  form([[22, -38], [18.5, -38.5], [17.5, -41.6], [20, -44], [23.3, -43.2], [24, -40.5]]);
  line([[19, -39.3], [20, -41.8], [22.5, -43]]);
  form([[21.4, -31.2], [20.6, -36.2], [23.2, -40.3], [29, -41.1], [33.8, -38.4], [34.8, -34],
    [31.5, -35.2], [27, -33], [25, -33.8], [24.8, -31.6], [22.6, -31.4]]);
  for (const v of k > 1.25 ? [0, 1, 2, 3] : [0, 2]) {
    line([[22, -37 + v], [27, -40 + 1.6 * v], [32.8, -37.8 + v]], 0.85);
  }
  line([[18.5, -31], [21.8, -28], [22.6, -24.5]], 1.4);
  arm(hand, [[2.04, -3.26], [2.78, -2.05], [4.3, -2.36]], 0.95);
  return plate;
}
