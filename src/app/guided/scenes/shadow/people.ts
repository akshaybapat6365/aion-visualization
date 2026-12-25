/*
 * People. All are built the same way: legs, a piece of clothing that hangs
 * between two edges, sleeves with a hand at their end, and a head. The measure
 * is the height of a head; a standing figure is seven and a half heads tall and
 * stands on y = 0. What a figure covers is its silhouette, so that a shadow of
 * the same hair, nose, coat and fingers can be cut from it.
 */

import { Body, FROM_RIGHT, Plate, TAU, clamp, curve, ellipse, lerp, mixPt, place, profile, resample, smooth } from './engrave';
import type { Light, Pt } from './engrave';

export const HEADS = 7.5;

export interface Tool {
  plate: Plate;
  /** Pixels for one head. */
  s: number;
  weight: number;
}

export const toolOf = (size: number, weight: number, light: Light = FROM_RIGHT): Tool => ({ plate: new Plate(light), s: size / HEADS, weight });

/** A plate that keeps nothing but the closed forms, for silhouettes that move. */
class Mold extends Plate {
  cut(): this { return this; }
  contour(): this { return this; }
  hatch(): this { return this; }
  round(): this { return this; }
  swell(): this { return this; }
  broken(): this { return this; }
}

export const scaled = (points: readonly Pt[], s: number): Pt[] => points.map(([x, y]) => [x * s, y * s] as Pt);

/* ---------- cloth ---------- */

/** A surface between two edges that run the same way: k goes across, t along. */
export function sheet(tool: Tool, left: readonly Pt[], right: readonly Pt[], parts = 34): { at: (k: number, t: number) => Pt; a: Pt[]; b: Pt[] } {
  const a = resample(curve(scaled(left, tool.s)), parts + 1);
  const b = resample(curve(scaled(right, tool.s)), parts + 1);
  return {
    a,
    b,
    at: (k, t) => {
      const spot = clamp(t) * parts;
      const index = Math.min(parts - 1, Math.floor(spot));
      return mixPt(mixPt(a[index], a[index + 1], spot - index), mixPt(b[index], b[index + 1], spot - index), k);
    },
  };
}

export interface DrapeOptions {
  /** Pleats from edge to edge at the lower hem, and where along the fall they begin. */
  pleats?: number;
  from?: number;
  phase?: number;
  /** Light on the dark and on the lit edge. */
  dim?: number;
  bright?: number;
  /** Depth of the waves at the hem, in heads. */
  hem?: number;
  /** Pixels between two lines. */
  gap?: number;
  sway?: number;
  outline?: boolean;
}

/** Cloth that hangs between two edges. Lines fall with it and swell on the ridges of its folds, on the side of the light. */
export function drape(tool: Tool, left: readonly Pt[], right: readonly Pt[], options: DrapeOptions = {}): void {
  const { plate, s, weight } = tool;
  const { pleats = 4, from = 0.4, phase = 0, dim = 0.02, bright = 0.8, hem = 0.05, gap = 2.5, sway = 0.5, outline = true } = options;
  const { at, a, b } = sheet(tool, left, right);
  const wave = (k: number): number => hem * s * (0.5 - 0.5 * Math.cos(TAU * k * pleats + phase));
  const rim: Pt[] = Array.from({ length: 31 }, (_, index) => {
    const [x, y] = at(index / 30, 1);
    return [x, y + wave(index / 30)];
  });
  const shape = [...a, ...rim, ...[...b].reverse()];
  plate.cover(shape);
  let widest = 0;
  for (const t of [0.15, 0.4, 0.7, 1]) widest = Math.max(widest, Math.hypot(at(1, t)[0] - at(0, t)[0], at(1, t)[1] - at(0, t)[1]));
  const count = Math.max(3, Math.round(widest / gap));
  const way = plate.light[0] > 0 ? 1 : -1;
  const lit = (k: number, t: number): number => {
    const side = way > 0 ? k : 1 - k;
    const grow = smooth(from, 1, t);
    const fold = Math.cos(TAU * k * pleats + phase + sway * Math.sin(t * 3 + phase) + way * 0.9);
    return lerp(dim, bright, side ** 1.7) + (0.12 + 0.4 * grow) * fold * (0.25 + side) - 0.12 * (1 - side);
  };
  plate.swell(count, 26, (k, t) => {
    const [x, y] = at(k, t);
    return t > 0.94 ? [x, y + wave(k) * smooth(0.94, 1, t)] : [x, y];
  }, lit, weight * 1.25);
  if (outline) plate.contour(shape, weight * 0.8, weight * 1.7);
}

/* ---------- hands ---------- */

export type HandKind = 'rest' | 'open' | 'point' | 'hold';

/** A hand lies along the x axis: the wrist at 0, the tips near 0.75, the thumb above. Fingers as [joints, width]. */
const HANDS: Record<HandKind, { palm: readonly Pt[]; fingers: readonly (readonly [readonly Pt[], number])[] }> = {
  rest: {
    palm: [[-0.12, -0.115], [0.1, -0.15], [0.32, -0.15], [0.38, 0], [0.33, 0.15], [0.1, 0.15], [-0.12, 0.115]],
    fingers: [
      [[[0.24, 0.12], [0.42, 0.18], [0.53, 0.26]], 0.046],
      [[[0.28, 0.06], [0.5, 0.11], [0.64, 0.2]], 0.052],
      [[[0.3, -0.02], [0.54, 0.01], [0.71, 0.1]], 0.055],
      [[[0.28, -0.1], [0.51, -0.1], [0.68, -0.01]], 0.053],
      [[[0.04, -0.09], [0.2, -0.2], [0.42, -0.17]], 0.056],
    ],
  },
  open: {
    palm: [[-0.12, -0.115], [0.1, -0.16], [0.34, -0.19], [0.42, -0.04], [0.38, 0.13], [0.3, 0.19], [0.08, 0.16], [-0.12, 0.115]],
    fingers: [
      [[[0.26, 0.14], [0.44, 0.24], [0.6, 0.33]], 0.046],
      [[[0.32, 0.07], [0.55, 0.12], [0.75, 0.17]], 0.053],
      [[[0.34, -0.02], [0.6, -0.02], [0.82, -0.02]], 0.056],
      [[[0.32, -0.12], [0.55, -0.18], [0.75, -0.23]], 0.053],
      [[[0.04, -0.08], [0.2, -0.25], [0.32, -0.42]], 0.058],
    ],
  },
  point: {
    palm: [[-0.12, -0.115], [0.1, -0.15], [0.3, -0.16], [0.42, -0.05], [0.42, 0.12], [0.28, 0.2], [0.08, 0.17], [-0.12, 0.115]],
    fingers: [
      [[[0.26, 0.14], [0.4, 0.17], [0.27, 0.2]], 0.046],
      [[[0.3, 0.07], [0.46, 0.09], [0.31, 0.13]], 0.052],
      [[[0.32, 0], [0.49, 0.0], [0.34, 0.05]], 0.054],
      [[[0.24, -0.1], [0.55, -0.12], [0.86, -0.11]], 0.056],
      [[[0.04, -0.07], [0.22, -0.18], [0.4, -0.07]], 0.056],
    ],
  },
  hold: {
    palm: [[-0.12, -0.115], [0.08, -0.17], [0.26, -0.18], [0.36, -0.06], [0.36, 0.1], [0.24, 0.19], [0.06, 0.16], [-0.12, 0.11]],
    fingers: [
      [[[0.22, 0.14], [0.33, 0.18], [0.2, 0.2]], 0.046],
      [[[0.26, 0.07], [0.4, 0.09], [0.24, 0.12]], 0.052],
      [[[0.28, 0], [0.43, 0.0], [0.26, 0.04]], 0.054],
      [[[0.26, -0.08], [0.41, -0.09], [0.24, -0.05]], 0.054],
      [[[0.04, -0.09], [0.16, -0.24], [0.32, -0.25]], 0.056],
    ],
  },
};

const midHand = (a: HandKind, b: HandKind, t: number): (typeof HANDS)[HandKind] => {
  if (a === b || t <= 0) return HANDS[t <= 0 ? a : b];
  if (t >= 1) return HANDS[b];
  const [from, to] = [HANDS[a], HANDS[b]];
  const count = Math.max(from.palm.length, to.palm.length);
  const palm = (points: readonly Pt[]): Pt[] => resample(points, count);
  const first = palm(from.palm);
  const second = palm(to.palm);
  return {
    palm: first.map((point, index) => mixPt(point, second[index], t)),
    fingers: from.fingers.map(([joints, wide], index) => [joints.map((joint, at) => mixPt(joint, to.fingers[index][0][at], t)), lerp(wide, to.fingers[index][1], t)] as const),
  };
};

export interface HandLook {
  kind: HandKind;
  /** The hand it is turning into, and how far. */
  next?: HandKind;
  bend?: number;
  /** -1 puts the thumb on the other side. */
  thumb?: 1 | -1;
}

/** A hand whose wrist lies at `at`, in heads, and which points along `angle`. */
export function hand(tool: Tool, at: Pt, angle: number, look: HandLook, size = 1): void {
  const { plate, s, weight } = tool;
  const { palm, fingers } = midHand(look.kind, look.next ?? look.kind, look.bend ?? 0);
  const flip = look.thumb ?? 1;
  const put = (points: readonly Pt[]): Pt[] => place(scaled(points, s * size), at[0] * s, at[1] * s, 1, flip, angle);
  const thin = s * size < 19 ? 0.62 : 0.8;
  const shape = curve(put(palm), true, 4);
  const finger = ([joints, wide]: readonly [readonly Pt[], number]): void => {
    const body = new Body(put(joints), profile([0.98, 1.05, 0.95, 0.8].map((k) => k * wide * s * size)), undefined, 14);
    const tip = body.spine[14];
    const [nx, ny] = body.normals[14];
    const end = wide * s * size * 0.8;
    const round = Array.from({ length: 5 }, (_, index) => {
      const turn = (Math.PI * (index + 1)) / 6;
      return [tip[0] - nx * Math.cos(turn) * end + ny * Math.sin(turn) * end, tip[1] - ny * Math.cos(turn) * end - nx * Math.sin(turn) * end] as Pt;
    });
    plate.form([...body.edge(-1, 0, 1, 9), ...round, ...body.edge(1, 0, 1, 9).reverse()], weight * thin * 0.8, weight * thin * 1.25);
  };
  /* the thumb lies under a pointing or closed hand, over an open one */
  for (const item of fingers.slice(0, 4)) finger(item);
  plate.cover(shape);
  /* the back of the hand: its two long sides, open toward the fingers */
  const long = shape.length;
  plate.cut(shape.slice(0, Math.round(long * 0.38)), weight * thin * 0.9);
  plate.cut(shape.slice(Math.round(long * 0.62)), weight * thin * 1.3);
  finger(fingers[4]);
  if (s * size > 19) {
    for (const [, [x, y]] of fingers.slice(0, 4).map(([joints], index) => [index, joints[0]] as const)) plate.cut(put([[x + 0.03, y - 0.035], [x + 0.06, y], [x + 0.03, y + 0.035]]), weight * 0.55, 'shade');
  }
}

/* ---------- limbs ---------- */

export interface SleeveOptions {
  wide?: number;
  /** A rolled sleeve ends below the elbow and leaves the forearm bare. */
  rolled?: boolean;
  dim?: number;
  cuff?: boolean;
}

/** A sleeve from shoulder to wrist. The hand is drawn apart, before it. */
export function sleeve(tool: Tool, joints: readonly Pt[], options: SleeveOptions = {}): void {
  const { plate, s, weight } = tool;
  const { wide = 1, dim = 0, cuff = true, rolled = false } = options;
  const widths = rolled ? [0.24, 0.3, 0.29, 0.3, 0.17, 0.125] : [0.2, 0.3, 0.27, 0.25, 0.22, 0.205];
  const body = new Body(scaled(joints, s), profile(widths.map((w) => w * s * wide)), undefined, 44);
  const end = rolled ? 0.66 : 0.95;
  if (rolled) {
    const bare = body.outline(0.5, 1, 14);
    plate.form(bare, weight * 0.8, weight * 1.4);
    plate.round(body, 2.4, weight * 0.55, { from: 0.62, to: 1, bulge: 0.4, lift: -0.1 });
  } else if (cuff) {
    /* a hand's breadth of white shirt */
    const linen = body.outline(0.9, 1, 4);
    plate.form(linen, weight * 0.8, weight * 1.2);
  }
  const outline = [...body.edge(-1, 0, end, 26), ...body.edge(1, 0, end, 26).reverse()];
  /* the round of the shoulder */
  const [sx, sy] = body.spine[0];
  const cap = ellipse(sx, sy, body.width(0.02, 1) * 1.02, body.width(0.02, 1) * 1.02).slice(0, -1);
  plate.cover(cap);
  plate.cover(outline);
  plate.round(body, 2.5, weight * 0.75, {
    from: 0.03, to: end - 0.02, bulge: 0.55,
    tone: (u, v) => 1.02 - body.shade(u, v, plate.light) * 1.55 - dim + 0.16 * Math.sin(u * 26 + v * 2) * Math.sin(u * 9),
  });
  /* creases at the elbow */
  for (const [u, v0, v1] of [[0.44, -0.95, 0.35], [0.5, -0.9, 0.55], [0.56, -0.95, 0.2]] as const) plate.cut([body.at(u - 0.02, v0), body.at(u + 0.012, (v0 + v1) / 2), body.at(u - 0.012, v1)], weight * 0.95);
  plate.rails(body, 0.02, end, weight * 0.85, weight * 1.7);
  plate.cut([-1, -0.5, 0, 0.5, 1].map((v) => body.at(end + 0.012 * (1 - v * v), v)), () => weight * 1.15);
}

export function shoe(tool: Tool, x: number, y: number, way: number): void {
  const { plate, s, weight } = tool;
  const put = (points: readonly Pt[]): Pt[] => place(scaled(points, s), x * s, y * s, way, 1);
  const upper = curve(put([[-0.24, -0.4], [0.1, -0.42], [0.3, -0.27], [0.56, -0.17], [0.72, -0.07], [0.68, -0.03], [-0.25, -0.03]]), true, 5);
  plate.cover(upper);
  plate.hatch(upper, 0.35 * way, 2.2, weight * 0.7, { tone: (px) => 0.34 + ((px / s - x) * plate.light[0]) * 0.7 });
  plate.contour(upper, weight * 0.8, weight * 1.4);
  plate.cut(put(curve([[0.1, -0.4], [0.2, -0.24], [0.14, -0.06]])), weight * 0.8);
  plate.form(put([[-0.27, -0.05], [0.72, -0.07], [0.74, 0.0], [0.1, 0.01], [0.06, 0.05], [-0.27, 0.05]]), weight * 0.8, weight * 1.4);
}

/** A trouser leg from hip to ankle; its cloth breaks over the shoe. */
export function trouser(tool: Tool, joints: readonly Pt[], way: number, dim = 0): void {
  const { plate, s, weight } = tool;
  const end = joints[joints.length - 1];
  shoe(tool, end[0], end[1] + 0.2, way);
  const body = new Body(scaled(joints, s), profile([0.44, 0.41, 0.33, 0.3, 0.27, 0.27].map((w) => w * s)), undefined, 40);
  const outline = body.outline(0, 1, 26);
  plate.cover(outline);
  const count = Math.max(4, Math.round((0.7 * s) / 2.4));
  plate.swell(count, 26, (k, t) => body.at(t, -0.9 + 1.8 * k), (k, t) => {
    const v = -0.9 + 1.8 * k;
    const crease = Math.exp(-(((v - 0.1 * way) / 0.16) ** 2)) * 0.5;
    return 0.92 - body.shade(t, v, plate.light) * 1.5 - dim + crease * 0.5 + 0.3 * Math.sin(t * 30 + v * 3) * smooth(0.8, 1, t);
  }, weight * 1.05);
  for (const [u, v0, v1] of [[0.5, -0.95, 0.2], [0.55, -0.2, 0.9], [0.91, -0.95, 0.4], [0.955, -0.5, 0.95]] as const) plate.cut([body.at(u, v0), body.at(u + 0.018, (v0 + v1) / 2), body.at(u - 0.005, v1)], weight * 0.9);
  plate.contour(outline, weight * 0.8, weight * 1.7);
}

/* ---------- the head of the man ---------- */

/** The profile to the right, from the hair over the forehead down to the throat; the origin is the pit of the neck. */
const FACE: readonly Pt[] = [
  [0.13, -1.24], [0.285, -1.1], [0.34, -0.95], [0.365, -0.86], [0.335, -0.785], [0.4, -0.7], [0.51, -0.585], [0.485, -0.535], [0.375, -0.525],
  [0.405, -0.465], [0.37, -0.435], [0.395, -0.395], [0.345, -0.35], [0.365, -0.275], [0.27, -0.2], [0.12, -0.235],
];
/** The back of the head and the neck, from the nape upward to the crown. */
const BACK: readonly Pt[] = [[-0.29, -0.36], [-0.405, -0.58], [-0.46, -0.84], [-0.4, -1.08], [-0.24, -1.24], [-0.04, -1.3], [0.13, -1.24]];
/** Hair brushed back from the forehead, down to the collar. Each lock is a curve of its own whose end stands off a little, in the way the hair falls. */
const HAIR: readonly (readonly Pt[])[] = [
  [[0.285, -1.1], [0.31, -1.2], [0.28, -1.34], [0.16, -1.45], [-0.01, -1.51], [-0.2, -1.55]],
  [[-0.2, -1.55], [-0.16, -1.49], [-0.3, -1.44], [-0.46, -1.34], [-0.62, -1.24]],
  [[-0.62, -1.24], [-0.54, -1.2], [-0.58, -1.08], [-0.65, -0.95], [-0.78, -0.84]],
  [[-0.78, -0.84], [-0.65, -0.83], [-0.62, -0.74], [-0.64, -0.66], [-0.7, -0.58]],
  [[-0.7, -0.58], [-0.61, -0.58], [-0.57, -0.48], [-0.6, -0.36], [-0.7, -0.24]],
  [[-0.7, -0.24], [-0.52, -0.27], [-0.4, -0.25], [-0.27, -0.26]],
];
const HAIRLINE: readonly Pt[] = [[0.285, -1.1], [0.16, -1.08], [0.08, -0.98], [0.07, -0.82], [0.045, -0.66], [-0.03, -0.62], [-0.05, -0.84], [-0.16, -0.86], [-0.2, -0.7], [-0.18, -0.5], [-0.27, -0.26]];

export interface HeadPose {
  /** 1 is the profile to the right, -1 to the left; between them the face passes the viewer. */
  look: number;
  /** Tilt in radians, clockwise. */
  turn: number;
}

/** The head of the man. The point given is the pit of the neck, in heads. */
export function manHead(tool: Tool, x: number, y: number, { look, turn }: HeadPose): void {
  const { plate, s, weight } = tool;
  const way = look < 0 ? -1 : 1;
  /* on the way round the profile grows narrow and the face passes quickly */
  const narrow = clamp(Math.abs(look), 0.42, 1);
  const put = (points: readonly Pt[]): Pt[] => place(scaled(points, s), x * s, y * s, way * narrow, 1, turn);
  /* neck */
  const throat: Pt[] = [[0.13, -0.26], [0.1, -0.08], [0.18, 0.16]];
  const nape: Pt[] = [[-0.32, 0.18], [-0.27, -0.1], [-0.29, -0.4]];
  plate.cover(put([...curve(throat), ...curve(nape)]));
  const light = plate.light[0] * way > 0;
  plate.hatch(put([...curve(throat), ...curve(nape)]), 0.16 * way + turn, 2.1, weight * 0.6, { tone: () => (light ? 0.45 : 0.3) });
  plate.cut(put(curve(throat)), weight * 1.1);
  plate.cut(put(curve(nape)), weight * 1.3);
  /* face: a few lines round the cheek and the forehead follow the profile */
  const face = put([...curve(FACE, false, 5), ...curve([[0.12, -0.235], [-0.1, -0.33], [-0.29, -0.36]], false, 4).slice(1), ...curve(BACK, false, 4).slice(1)]);
  plate.cover(face);
  if (light && s > 17) {
    for (const k of [0, 1, 2]) plate.cut(put(curve([[0.265 - 0.06 * k, -0.7 + 0.03 * k], [0.27 - 0.075 * k, -0.56 + 0.02 * k], [0.21 - 0.075 * k, -0.35 - 0.02 * k]])), weight * (0.6 - 0.1 * k), 'shade');
    for (const k of [0, 1]) plate.cut(put(curve([[0.24 - 0.05 * k, -1.06], [0.285 - 0.055 * k, -0.985]])), weight * 0.55, 'shade');
  }
  plate.cut(put(curve(FACE.slice(1), false, 6)), () => weight * 1.35);
  plate.cut(put(curve([[0.27, -0.2], [0.12, -0.235], [-0.02, -0.33], [-0.09, -0.48]])), weight * 1.05);
  if (s > 11) {
    /* eye, brow, nostril and mouth */
    plate.cut(put(curve([[0.3, -0.815], [0.23, -0.825], [0.17, -0.795]])), weight * 1.15);
    plate.cut(put(curve([[0.285, -0.775], [0.24, -0.76], [0.19, -0.785]])), weight * 0.7);
    plate.cut(put(curve([[0.345, -0.905], [0.25, -0.935], [0.14, -0.895]])), weight * 1.2);
    plate.cut(put(curve([[0.37, -0.525], [0.385, -0.57], [0.36, -0.595]])), weight * 0.75);
    plate.cut(put(curve([[0.37, -0.436], [0.3, -0.425], [0.245, -0.44]])), weight * 0.95);
    plate.cut(put(curve([[0.3, -0.6], [0.265, -0.52], [0.215, -0.45]])), weight * 0.5, 'shade');
  }
  /* ear */
  const ear = put(curve([[-0.06, -0.62], [-0.12, -0.74], [-0.1, -0.86], [-0.02, -0.87], [0.02, -0.78], [-0.02, -0.66]], true, 4));
  /* hair */
  const outer = HAIR.flatMap((lock) => curve(lock, false, 6));
  const inner = curve(HAIRLINE, false, 5);
  const mass = put([...outer, ...inner.slice(1)]);
  plate.cover(mass);
  /* strands rise from the forehead, fall back over the skull and gather in the ends of the locks */
  const top = resample(curve([[0.29, -1.2], [0.23, -1.37], [0.05, -1.46], [-0.16, -1.45], [-0.36, -1.36], [-0.52, -1.2], [-0.63, -1.01], [-0.74, -0.86]]), 40);
  const middle = resample(curve([[0.26, -1.13], [0.17, -1.24], [0.02, -1.25], [-0.16, -1.17], [-0.34, -1.02], [-0.46, -0.82], [-0.56, -0.67], [-0.67, -0.59]]), 40);
  const low = resample(curve([[0.2, -1.09], [0.1, -1.05], [0, -0.97], [-0.13, -0.9], [-0.23, -0.77], [-0.31, -0.6], [-0.44, -0.4], [-0.64, -0.27]]), 40);
  const strands = Math.max(2, Math.round((0.27 * s) / 2));
  for (let strand = 0; strand <= 2 * strands; strand += 1) {
    const [a, b, k] = strand < strands ? [top, middle, strand / strands] : [middle, low, strand / strands - 1];
    plate.cut(put(a.map((point, index) => mixPt(point, b[index], clamp(k + 0.04 * Math.sin(index * 0.35 + strand * 2))))), (t) => weight * (0.35 + 0.8 * smooth(0.5, 0, Math.abs(t - 0.24)) + (strand % 2 ? 0 : 0.2)), strand % 2 ? 'shade' : 'line');
  }
  plate.contour(mass, weight * 0.7, weight * 1.35);
  plate.form(ear, weight * 0.8, weight * 1.1);
  if (s > 17) plate.cut(put(curve([[-0.035, -0.83], [-0.085, -0.78], [-0.055, -0.7]])), weight * 0.7);
}

/** The outline of the head alone, with hair and neck: the piece that is missing in the shadow. */
export function headForms(size: number): Pt[][] {
  const tool: Tool = { plate: new Mold(), s: size / HEADS, weight: 1 };
  manHead(tool, 0, 0, { look: 1, turn: 0 });
  return tool.plate.forms();
}

/* ---------- the man ---------- */

export interface Pose {
  /** Lean of the whole body in radians, clockwise about the feet, and a shift of the hips in heads. */
  lean: number;
  hips: number;
  head: HeadPose;
  /** Shoulder, elbow and wrist of the arm on the left of the picture and of the one on the right. */
  left: readonly [Pt, Pt, Pt];
  right: readonly [Pt, Pt, Pt];
  hands: readonly [HandKind, HandKind];
  /** Angle between forearm and hand, and the side of the thumb. */
  wrists: readonly [number, number];
  thumbs: readonly [1 | -1, 1 | -1];
  /** Knees and ankles of the two legs. */
  legs: readonly [readonly [Pt, Pt, Pt], readonly [Pt, Pt, Pt]];
  /** How far the coat has flown open, from 0 to 1. */
  flare: number;
}

const STAND: Pose['legs'] = [[[-0.24, -3.5], [-0.3, -1.95], [-0.42, -0.24]], [[0.26, -3.5], [0.34, -1.95], [0.34, -0.3]]];

export const POSES = {
  /** He stands upright, his arms hang at his sides, and looks into the lamp. */
  calm: {
    lean: 0, hips: 0, head: { look: 1, turn: 0.03 },
    left: [[-0.72, -5.76], [-1.2, -4.66], [-1.2, -3.5]], right: [[0.62, -5.78], [1.02, -4.68], [1.3, -3.62]],
    hands: ['rest', 'rest'], wrists: [0.02, -0.02], thumbs: [-1, 1], legs: STAND, flare: 0,
  },
  /** He looks over his shoulder; the open hand is held up between his eyes and the shadow. */
  ward: {
    lean: 0.045, hips: 0.02, head: { look: -1, turn: -0.06 },
    left: [[-0.74, -5.76], [-1.88, -5.98], [-2.06, -7.06]], right: [[0.62, -5.78], [1.06, -4.7], [0.92, -3.62]],
    hands: ['open', 'rest'], wrists: [0.16, -0.1], thumbs: [1, 1], legs: STAND, flare: 0.08,
  },
  /** The affect: an arm flies up, the body is thrown forward. */
  thrown: {
    lean: 0.1, hips: 0.05, head: { look: 1, turn: -0.18 },
    left: [[-0.72, -5.76], [-1.36, -4.92], [-1.72, -3.96]], right: [[0.6, -5.86], [1.5, -6.34], [2.34, -7.02]],
    hands: ['open', 'open'], wrists: [0.1, 0.04], thumbs: [-1, 1],
    legs: [[[-0.24, -3.5], [-0.5, -2.0], [-0.84, -0.3]], [[0.26, -3.5], [0.56, -2.0], [0.6, -0.26]]], flare: 1,
  },
  /** He points at the other. */
  point: {
    lean: 0.03, hips: 0, head: { look: 1, turn: 0.02 },
    left: [[-0.72, -5.76], [-1.14, -4.7], [-0.62, -4.0]], right: [[0.62, -5.78], [1.56, -5.56], [2.46, -5.78]],
    hands: ['hold', 'point'], wrists: [0.1, 0.05], thumbs: [-1, 1], legs: STAND, flare: 0.1,
  },
  /** The arm has sunk. */
  sunk: {
    lean: 0, hips: 0, head: { look: 1, turn: 0.1 },
    left: [[-0.72, -5.76], [-0.98, -4.62], [-0.84, -3.52]], right: [[0.62, -5.78], [0.94, -4.66], [1.06, -3.56]],
    hands: ['rest', 'rest'], wrists: [0.1, 0.05], thumbs: [-1, 1], legs: STAND, flare: 0,
  },
} satisfies Record<string, Pose>;

export type PoseName = keyof typeof POSES;

export const mixPose = (a: Pose, b: Pose, t: number): Pose & { next?: Pose['hands']; bend?: number } => {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const joints = (p: readonly [Pt, Pt, Pt], q: readonly [Pt, Pt, Pt]): [Pt, Pt, Pt] => [mixPt(p[0], q[0], t), mixPt(p[1], q[1], t), mixPt(p[2], q[2], t)];
  return {
    lean: lerp(a.lean, b.lean, t), hips: lerp(a.hips, b.hips, t),
    head: { look: lerp(a.head.look, b.head.look, t), turn: lerp(a.head.turn, b.head.turn, t) },
    left: joints(a.left, b.left), right: joints(a.right, b.right),
    hands: a.hands, next: b.hands, bend: t,
    wrists: [lerp(a.wrists[0], b.wrists[0], t), lerp(a.wrists[1], b.wrists[1], t)],
    thumbs: t < 0.5 ? a.thumbs : b.thumbs,
    legs: [joints(a.legs[0], b.legs[0]), joints(a.legs[1], b.legs[1])],
    flare: lerp(a.flare, b.flare, t),
  };
};

/** Where a place on the upright figure comes to when the figure leans: everything above the hips goes with it. */
export function leaning(pose: Pose): (point: Pt) => Pt {
  const cos = Math.cos(pose.lean);
  const sin = Math.sin(pose.lean);
  return ([x, y]) => {
    const k = smooth(-1.4, -4.2, y);
    const [px, py] = [x + pose.hips * k, y + 1.4];
    return [lerp(x, px * cos - py * sin, k), lerp(y, px * sin + py * cos - 1.4, k)];
  };
}

/** The middle of the palm on the left of the picture, in heads, and the direction in which its fingers point. */
export function palmOf(pose: Pose): [Pt, number] {
  const [elbow, wrist] = [pose.left[1], pose.left[2]].map(leaning(pose));
  const turn = Math.atan2(wrist[1] - elbow[1], wrist[0] - elbow[0]) + pose.wrists[0];
  return [[wrist[0] + Math.cos(turn) * 0.34, wrist[1] + Math.sin(turn) * 0.34], turn];
}

/** The pit of the neck, in heads: here the head is set on, and here the missing piece belongs. */
export const NECK: Pt = [0.05, -6.2];

/** The man in his long dark coat, in any pose. Without a head he is the body of the shadow that has lost its own. */
export function man(size: number, weight: number, pose: Pose & { next?: Pose['hands']; bend?: number }, options: { headless?: boolean; torn?: number; silhouette?: boolean } = {}): Plate {
  const tool: Tool = options.silhouette ? { plate: new Mold(), s: size / HEADS, weight } : toolOf(size, weight);
  const { plate, s } = tool;
  const { flare } = pose;
  const up = leaning(pose);
  const all = (points: readonly Pt[]): Pt[] => points.map(up);
  const leg = (joints: readonly [Pt, Pt, Pt]): Pt[] => [up(joints[0]), joints[1], joints[2]];
  trouser(tool, leg(pose.legs[1]), 1, 0.05);
  trouser(tool, leg(pose.legs[0]), 1, 0.22);
  /* the hips lie under coat and waistcoat; without them the wall would show between the two */
  plate.cover(curve(scaled(all([[-0.62, -4.6], [0.66, -4.6], [0.68, -3.8], [0.6, -3.1], [0.02, -2.95], [-0.62, -3.1]]), s), true, 5));
  /* shirt and waistcoat */
  const vest = curve(scaled(all([[-0.1, -6.24], [0.42, -6.24], [0.62, -5.5], [0.6, -4.6], [0.5, -4.02], [0.24, -3.78], [0.02, -4.05], [-0.1, -5.0]]), s), true, 5);
  plate.cover(vest);
  plate.hatch(vest, 0.06, 2.4, weight * 0.75, { tone: (x) => 0.4 + (x / s) * 0.5 });
  plate.contour(vest, weight * 0.7, weight * 1.1);
  const neck = up([0.24, -6.1]);
  const linen = curve(scaled(all([[0.02, -6.3], [0.4, -6.28], [0.42, -5.72], [0.34, -5.2], [0.22, -5.7]]), s), true, 4);
  plate.form(linen, weight * 0.7, weight * 1);
  /* cravat */
  plate.form(curve(scaled([[neck[0] - 0.12, neck[1] - 0.08], [neck[0] + 0.12, neck[1] - 0.1], [neck[0] + 0.1, neck[1] + 0.1], [neck[0] + 0.14, neck[1] + 0.52], [neck[0] + 0.03, neck[1] + 0.66], [neck[0] - 0.05, neck[1] + 0.5], [neck[0] - 0.02, neck[1] + 0.1]], s), true, 4), weight * 0.8, weight * 1.2);
  for (let button = 0; button < 3; button += 1) {
    const [bx, by] = up([0.34 - button * 0.01, -4.94 + button * 0.32]);
    plate.cut(ellipse(bx * s, by * s, 0.03 * s, 0.03 * s, 0, 0, TAU, 8), () => weight * 0.9);
  }
  /* where an arm is raised, the cloth under it is drawn tight between side and sleeve */
  for (const [[shoulder, elbow], side] of [[pose.left, -1], [pose.right, 1]] as const) {
    const [pit, sleeveAt, coatAt] = [[0.6 * side, -5.7] as Pt, mixPt(shoulder, elbow, 0.85), [0.74 * side, -4.9] as Pt];
    plate.cover(scaled(all([shoulder, ...curve([sleeveAt, mixPt(mixPt(sleeveAt, coatAt, 0.5), pit, 0.12), coatAt], false, 6), pit]), s));
  }
  /* the coat hangs open: a far front, and the near one that goes round to his back */
  const f = flare;
  const farIn: Pt[] = [[0.3, -6.2], [0.5, -5.6], [0.56, -5.0], [0.5 + 0.1 * f, -4.5], [0.56 + 0.3 * f, -3.8], [0.6 + 0.62 * f, -3.0], [0.62 + 0.95 * f, -2.28 - 0.16 * f]];
  const farOut: Pt[] = [[0.36, -6.22], [0.7, -6.08], [0.82, -5.66], [0.76, -5.05], [0.68 + 0.06 * f, -4.5], [0.82 + 0.26 * f, -3.8], [0.98 + 0.6 * f, -3.0], [1.06 + 1.0 * f, -2.36 - 0.36 * f]];
  drape(tool, all(farIn), all(farOut), { pleats: 2, from: 0.5, phase: 0.4, dim: 0.3, bright: 0.95, hem: 0.03 });
  const nearOut: Pt[] = [[-0.36, -6.2], [-0.8, -6.06], [-0.95, -5.66], [-0.84, -5.05], [-0.7 - 0.05 * f, -4.45], [-0.8 - 0.16 * f, -3.8], [-0.96 - 0.46 * f, -3.0], [-1.04 - 0.85 * f, -2.26 - 0.2 * f]];
  const nearIn: Pt[] = [[0.0, -6.22], [0.24, -5.6], [0.3, -5.0], [0.24, -4.45], [0.2 - 0.05 * f, -3.8], [0.14 - 0.16 * f, -3.0], [0.08 - 0.3 * f, -2.16]];
  drape(tool, all(nearOut), all(nearIn), { pleats: 3, from: 0.45, phase: 1.1, dim: -0.1, bright: 0.72, hem: 0.045 });
  /* pocket */
  plate.cut(scaled(all([[-0.5, -4.02], [-0.22, -3.96], [0.02, -4.0]]), s), weight * 1.1);
  if (s > 17) plate.cut(scaled(all([[-0.5, -3.86], [-0.22, -3.8], [0.02, -3.85]]), s), weight * 0.7);
  /* lapels */
  plate.form(curve(scaled(all([[0.3, -6.26], [0.5, -6.16], [0.66, -5.84], [0.62, -5.6], [0.56, -5.04], [0.44, -5.6]]), s), true, 5), weight * 0.9, weight * 1.4);
  plate.form(curve(scaled(all([[-0.16, -6.32], [-0.36, -6.18], [-0.34, -5.8], [-0.2, -5.7], [-0.24, -5.56], [0.28, -4.9], [0.2, -5.6], [0.04, -6.18]]), s), true, 5), weight * 0.9, weight * 1.5);
  if (options.torn) tear(tool, all, options.torn);
  /* arms */
  const arm = (joints: readonly [Pt, Pt, Pt], side: 0 | 1): void => {
    const [a, b, c] = all(joints) as [Pt, Pt, Pt];
    const angle = Math.atan2(c[1] - b[1], c[0] - b[0]) + pose.wrists[side];
    hand(tool, c, angle, { kind: pose.hands[side], next: pose.next?.[side], bend: pose.bend, thumb: pose.thumbs[side] });
    sleeve(tool, [a, b, c], { dim: side ? -0.1 : 0.22 });
  };
  arm(pose.left, 0);
  arm(pose.right, 1);
  if (options.headless) return plate;
  const [hx, hy] = up(NECK);
  manHead(tool, hx, hy, { look: pose.head.look, turn: pose.head.turn + pose.lean });
  /* the collar stands in front of the neck */
  const way = pose.head.look < 0 ? -1 : 1;
  plate.form(curve(scaled([[hx - 0.36, hy - 0.16], [hx - 0.02 * way, hy + 0.02], [hx + 0.3, hy - 0.1], [hx + 0.33, hy + 0.08], [hx + 0.02, hy + 0.18], [hx - 0.38, hy + 0.06]], s), true, 5), weight * 0.8, weight * 1.4);
  return plate;
}

/** Where the affect breaks out of him, in heads, and the sparks that fly from there: direction and length. */
export const WOUND: Pt = [-0.36, -4.72];
export const SPARKS = [[-0.66, 2.9], [-0.3, 3.4], [0.05, 3.2], [0.38, 3.3], [0.74, 2.7]] as const;

/** The coat bursts open: a dark hole, its light lining flung back in sharp teeth, and a seam that goes on ripping toward the hem. */
function tear(tool: Tool, all: (points: readonly Pt[]) => Pt[], share: number): void {
  const { plate, s, weight } = tool;
  const [cx, cy] = WOUND;
  const put = (points: readonly Pt[]): Pt[] => scaled(all(points.map(([x, y]) => [cx + (x - cx) * share, cy + (y - cy) * share] as Pt)), s);
  plate.cover(put([[-0.66, -4.72], [-0.36, -5.24], [0.08, -5.66], [0.6, -5.52], [0.72, -5.0], [0.7, -4.44], [0.6, -3.96], [0.12, -3.8], [-0.34, -4.2]]));
  /* each flap: the edge at which it is folded over, then its torn teeth */
  for (const [fold, torn, angle] of [
    [[[-0.64, -4.72], [-0.36, -5.2], [0.1, -5.62]], [[0.0, -6.08], [-0.16, -5.74], [-0.46, -5.98], [-0.46, -5.5], [-0.84, -5.54], [-0.7, -5.12], [-1.0, -4.9]], 0.9],
    [[[-0.64, -4.72], [-0.34, -4.24], [0.14, -3.84]], [[0.02, -3.36], [-0.16, -3.72], [-0.44, -3.42], [-0.46, -3.92], [-0.84, -3.84], [-0.7, -4.3], [-1.0, -4.48]], -0.9],
  ] as const) {
    const flap = [...put(fold), ...put(torn)];
    plate.cover(flap);
    plate.hatch(flap, angle, s < 19 ? 1.6 : 1.9, weight, { tone: () => 1, ink: 'line' });
    plate.cut(put([fold[2], ...torn, fold[0]]), () => weight * 1.9);
    plate.cut(put(fold), () => weight * 1.1);
  }
  plate.cut(put([[-0.44, -3.42], [-0.3, -3.24], [-0.5, -3.04], [-0.34, -2.86], [-0.48, -2.64]]), (t) => weight * (2 - 1.1 * t));
}
