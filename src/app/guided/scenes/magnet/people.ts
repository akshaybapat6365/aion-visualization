/* The adept and his pupil, built the same way: a robe, two sleeves, two hands and a head. */

import { Sheet, belly, clamp, curve, even, evenHeights, hatch, lengthOf, lerp, mix, pathOf, pathsOf, scatter, smooth, swell } from './forms';
import type { Mark, Pt } from './forms';

/** An arm in its sleeve: upper edge, lower edge, and the hand with the way it points. */
interface Arm {
  upper: readonly Pt[];
  lower: readonly Pt[];
  hand: Pt;
  /** Direction of the fingers in degrees, counted from the right toward the top. */
  points: number;
  /** Length of the wrist that shows outside the sleeve, in lengths of the hand. */
  wrist: number;
}

/** One bearing of the body. Heights are shares of the whole figure, counted upward from the feet. */
interface Pose {
  left: readonly Pt[];
  right: readonly Pt[];
  neck: Pt;
  face: readonly Pt[];
  beard: readonly Pt[];
  cap: readonly Pt[];
  near: Arm;
  far: Arm;
}

const FACE_SIDE: readonly Pt[] = [
  [0.33, 0.74], [0.355, 0.63], [0.335, 0.56], [0.455, 0.42], [0.375, 0.385], [0.39, 0.32], [0.35, 0.22], [0.12, 0.08],
  [-0.05, 0.0], [-0.26, 0.04], [-0.36, 0.28], [-0.37, 0.56], [-0.2, 0.84], [0.14, 0.88],
];
const FACE_FRONT: readonly Pt[] = [
  [0.3, 0.7], [0.335, 0.6], [0.34, 0.5], [0.335, 0.41], [0.325, 0.35], [0.31, 0.29], [0.27, 0.2], [0.14, 0.07],
  [0, 0.03], [-0.14, 0.07], [-0.31, 0.29], [-0.34, 0.5], [-0.3, 0.72], [0, 0.84],
];
const BEARD_SIDE: readonly Pt[] = [
  [-0.04, 0.5], [0.12, 0.4], [0.27, 0.385], [0.4, 0.36], [0.45, 0.2], [0.44, -0.02], [0.34, -0.3], [0.14, -0.1], [-0.04, 0.08], [-0.12, 0.3],
];
const BEARD_FRONT: readonly Pt[] = [
  [-0.33, 0.46], [-0.17, 0.33], [0, 0.35], [0.17, 0.33], [0.33, 0.46], [0.36, 0.16], [0.2, -0.2], [0, -0.42], [-0.2, -0.2], [-0.36, 0.16],
];
const CAP_SIDE: readonly Pt[] = [
  [0.39, 0.7], [0.46, 0.82], [0.3, 1.01], [-0.02, 1.08], [-0.36, 1.0], [-0.55, 0.8], [-0.47, 0.6], [-0.12, 0.68], [0.16, 0.7],
];
const CAP_FRONT: readonly Pt[] = [
  [0.42, 0.63], [0.53, 0.76], [0.36, 0.98], [0, 1.05], [-0.36, 0.98], [-0.53, 0.76], [-0.42, 0.63], [-0.16, 0.7], [0.16, 0.7],
];
const HAIR_SIDE: readonly Pt[] = [
  [0.35, 0.68], [0.36, 0.84], [0.22, 0.98], [-0.05, 1.03], [-0.32, 0.95], [-0.45, 0.68], [-0.42, 0.26], [-0.16, 0.24], [0.02, 0.6],
];

const mirrored = (arm: Arm): Arm => ({
  upper: arm.upper.map((p): Pt => [-p[0], p[1]]),
  lower: arm.lower.map((p): Pt => [-p[0], p[1]]),
  hand: [-arm.hand[0], arm.hand[1]],
  points: 180 - arm.points,
  wrist: arm.wrist,
});

const FRONT_LEFT: readonly Pt[] = [[-0.04, 0.868], [-0.075, 0.846], [-0.124, 0.815], [-0.13, 0.735], [-0.112, 0.62], [-0.128, 0.5], [-0.146, 0.32], [-0.166, 0.14], [-0.182, 0.0]];
const FRONT_RIGHT: readonly Pt[] = FRONT_LEFT.map((p): Pt => [-p[0], p[1]]);

const HOLDING: Arm = {
  upper: [[0.082, 0.812], [0.13, 0.735], [0.156, 0.672], [0.17, 0.618], [0.166, 0.578]],
  lower: [[0.088, 0.841], [0.166, 0.768], [0.203, 0.655], [0.194, 0.53], [0.122, 0.452]],
  hand: [0.132, 0.55],
  points: 170,
  wrist: 0.72,
};

/** Seen from the side, one arm stretched out over the water. */
const REACHING: Pose = {
  left: [[-0.034, 0.868], [-0.066, 0.838], [-0.088, 0.79], [-0.094, 0.71], [-0.076, 0.61], [-0.094, 0.49], [-0.11, 0.32], [-0.13, 0.14], [-0.152, 0.0]],
  right: [[0.036, 0.862], [0.056, 0.83], [0.074, 0.79], [0.086, 0.71], [0.078, 0.61], [0.092, 0.49], [0.106, 0.32], [0.124, 0.14], [0.148, 0.0]],
  neck: [0.012, 0.862],
  face: FACE_SIDE,
  beard: BEARD_SIDE,
  cap: CAP_SIDE,
  near: {
    upper: [[-0.05, 0.832], [0.022, 0.812], [0.1, 0.758], [0.178, 0.762], [0.232, 0.785]],
    lower: [[-0.03, 0.71], [0.03, 0.655], [0.092, 0.606], [0.158, 0.582], [0.222, 0.612]],
    hand: [0.262, 0.783],
    points: 8,
    wrist: 0.95,
  },
  far: {
    upper: [[0.0, 0.81], [0.0, 0.73], [0.0, 0.66], [0.0, 0.6], [0.0, 0.56]],
    lower: [[-0.02, 0.82], [-0.04, 0.74], [-0.04, 0.66], [-0.04, 0.6], [-0.04, 0.56]],
    hand: [-0.02, 0.55],
    points: 270,
    wrist: 1,
  },
};

/** Seen from the front, the magnet turned down towards the fish. */
const INWARD: Pose = {
  left: FRONT_LEFT,
  right: FRONT_RIGHT,
  neck: [0, 0.862],
  face: FACE_FRONT,
  beard: BEARD_FRONT,
  cap: CAP_FRONT,
  near: {
    upper: [[0.082, 0.812], [0.106, 0.77], [0.126, 0.742], [0.146, 0.716], [0.156, 0.708]],
    lower: [[0.088, 0.841], [0.168, 0.775], [0.212, 0.68], [0.214, 0.575], [0.142, 0.545]],
    hand: [0.133, 0.715],
    points: 174,
    wrist: 0.8,
  },
  far: {
    upper: [[-0.084, 0.81], [-0.106, 0.73], [-0.122, 0.65], [-0.128, 0.57], [-0.122, 0.505]],
    lower: [[-0.088, 0.841], [-0.164, 0.774], [-0.198, 0.67], [-0.216, 0.575], [-0.222, 0.495]],
    hand: [-0.17, 0.462],
    points: 268,
    wrist: 1.2,
  },
};

/** He opens his shoulders to show his chest, still looking down the cord. */
const REVEALED: Pose = {
  ...REACHING,
  left: FRONT_LEFT,
  right: FRONT_RIGHT,
  far: INWARD.far,
  near: {
    ...REACHING.near,
    upper: [[0.086, 0.841], [0.13, 0.795], [0.157, 0.765], [0.195, 0.766], [0.232, 0.785]],
    lower: [[0.096, 0.808], [0.106, 0.712], [0.129, 0.633], [0.177, 0.595], [0.222, 0.612]],
  },
};

/** At rest the robe falls straight, so that the whole figure finds room inside the cut stone. */
const CALM_LEFT: readonly Pt[] = [...FRONT_LEFT.slice(0, 4), [-0.109, 0.62], [-0.119, 0.5], [-0.127, 0.32], [-0.135, 0.14], [-0.142, 0.0]];

/** Seen from the front, both hands around what they hold. */
const HOLDS: Pose = { ...INWARD, left: CALM_LEFT, right: CALM_LEFT.map((p): Pt => [-p[0], p[1]]), near: HOLDING, far: mirrored(HOLDING) };

const mixLine = (a: readonly Pt[], b: readonly Pt[], t: number): Pt[] => a.map((p, index) => mix(p, b[index], t));
const mixArm = (a: Arm, b: Arm, t: number): Arm => ({
  upper: mixLine(a.upper, b.upper, t),
  lower: mixLine(a.lower, b.lower, t),
  hand: mix(a.hand, b.hand, t),
  points: lerp(a.points, b.points, t),
  wrist: lerp(a.wrist, b.wrist, t),
});
const mixPose = (a: Pose, b: Pose, t: number): Pose => ({
  left: mixLine(a.left, b.left, t),
  right: mixLine(a.right, b.right, t),
  neck: mix(a.neck, b.neck, t),
  face: mixLine(a.face, b.face, t),
  beard: mixLine(a.beard, b.beard, t),
  cap: mixLine(a.cap, b.cap, t),
  near: mixArm(a.near, b.near, t),
  far: mixArm(a.far, b.far, t),
});

export interface Person {
  far: Mark[];
  body: Mark[];
  top: Mark[];
  near: Mark[];
  hands: Mark[];
  /** Outlines that make up the whole figure. */
  shape: Pt[][];
  hand: Pt;
  head: Pt;
}

const HEAD = 0.142;

/** Place in a standing figure, in pixels from the feet: `up` counts from the feet to the top. */
export const placeIn = (height: number, x: number, up: number): Pt => [x * height, -up * height];

/**
 * Draws a person of the given height in pixels, with the feet at zero.
 * `turn` runs from the side view (0) to the front view (1), `hold` brings both
 * hands together. `reveal` opens the shoulders while he still holds the cord.
 * `pen` is the weight of the lines.
 */
export function person(height: number, turn: number, hold: number, pen: number, young = false, reveal = 0): Person {
  const reaching = reveal === 1 ? REVEALED : reveal ? mixPose(REACHING, REVEALED, reveal) : REACHING;
  const pose = mixPose(reaching, mixPose(INWARD, HOLDS, hold), turn);
  const side = young ? -1 : 1;
  const P = (p: Pt): Pt => [p[0] * height * side, -p[1] * height];
  const small = height < 150;
  const gap = clamp(height / 95, 2, 3.4);

  /* the robe */
  const contourA = evenHeights(curve(pose.left.map(P), 8), 48);
  const contourB = evenHeights(curve(pose.right.map(P), 8), 48);
  const robe = young ? new Sheet(contourB, contourA) : new Sheet(contourA, contourB);
  const belt = 0.29;
  const hem = robe.across(1, 0, 1, 0.012, 24);
  const robeShape: Pt[] = [...robe.a.slice(0, -1), ...hem, ...robe.b.slice(0, -1).reverse()];
  const wide = Math.abs(robe.b[40][0] - robe.a[40][0]);
  const folds = Math.round(clamp(wide / 13, 4, 9));
  const pleats: Pt[][] = [];
  const shades: Pt[][] = [];
  for (let index = 0; index < folds; index += 1) {
    const u = lerp(0.13, 0.9, index / (folds - 1)) + (scatter(index, 3) - 0.5) * 0.05;
    const lean = (scatter(index, 4) - 0.5) * 0.05;
    const run = (shift: number) => (t: number): number => {
      const fall = smooth(belt, 0.72, t);
      return lerp(0.5 + (u - 0.5) * 0.86, u, fall) + shift * fall + lean * Math.sin(t * 7);
    };
    const start = belt + 0.03 + 0.1 * scatter(index, 5);
    pleats.push(robe.along(run(0), start, 1 - 0.02 * scatter(index, 6), 18));
    const lines = Math.round(clamp((wide / folds / gap) * (0.62 - 0.3 * u), 1, 7));
    for (let line = 1; line <= lines; line += 1) {
      shades.push(robe.along(run((-line * gap) / wide), start + 0.05 + line * 0.035 + 0.05 * scatter(index * 9 + line, 7), 0.985 - 0.09 * scatter(index * 9 + line, 8), 14));
    }
  }
  const chest: Pt[][] = [];
  const breast = Math.round(clamp((wide * 0.34) / gap, 3, 16));
  for (let line = 0; line < breast; line += 1) {
    const u = 0.05 + (0.36 * line) / breast;
    chest.push(robe.along((t) => u + 0.05 * Math.sin(t * 11), 0.1 + 0.05 * scatter(line, 9), belt - 0.02 - 0.12 * (line / breast) * scatter(line, 10), 8));
  }
  const drape = [0.3, 0.46, 0.66].map((u, index) =>
    robe.along((t) => lerp(u + (index === 2 ? 0.14 : -0.12), lerp(0.5, u, 0.6), smooth(0.03, belt, t)), 0.09 + 0.03 * index, belt - 0.012, 10),
  );

  const body: Mark[] = [
    { key: 'robe', d: pathOf(robeShape, true), style: 'cover' },
    { key: 'robe-shade', d: pathsOf([...shades, ...chest]), style: 'hatch', inner: true },
    { key: 'robe-folds', d: pleats.map((line, index) => swell(line, belly(0.35 * pen, (0.9 + 0.5 * scatter(index, 11)) * pen, 0.62))).join(''), style: 'edge', inner: true },
    { key: 'robe-drape', d: drape.map((line) => swell(line, belly(0.3 * pen, 0.95 * pen, 0.4))).join(''), style: 'edge', inner: true },
    {
      key: 'belt',
      d: [belt - 0.008, belt + 0.016].map((t) => swell(robe.across(t, 0.01, 0.99, 0.008), belly(0.7 * pen, 1.2 * pen))).join(''),
      style: 'edge',
      inner: true,
    },
    {
      key: 'robe-edge',
      d: swell(robe.a, belly(0.9 * pen, 2.3 * pen, 0.7)) + swell(robe.b, belly(0.7 * pen, 1.25 * pen, 0.45)) + swell(hem, belly(0.9 * pen, 1.7 * pen, 0.3)),
      style: 'edge',
    },
  ];

  /* the head */
  const crownMarks: Mark[] = [];
  const size = height * HEAD;
  const neck = P(pose.neck);
  const H = (p: Pt): Pt => [neck[0] + p[0] * size * side, neck[1] - p[1] * size];
  const face = curve(pose.face.map(H), 6, true);
  const top = curve((young ? HAIR_SIDE : pose.cap).map(H), 7, true);
  const chin = curve(pose.beard.map(H), 6, true);
  crownMarks.push({ key: 'face', d: pathOf(face, true), style: 'cover' });
  crownMarks.push({
    key: 'face-edge',
    d: swell(young ? curve(pose.face.slice(0, 10).map(H), 6) : curve(pose.face.slice(0, 7).map(H), 6), belly(0.5 * pen, 1.05 * pen)) + swell(curve(pose.face.slice(9, 13).map(H), 6), belly(0.4 * pen, 1.1 * pen)),
    style: 'edge',
  });
  if (!small || turn > 0.5) {
    const lids = smooth(0.45, 1, turn);
    const brow = (s: number): string =>
      swell(curve([[0.26 * s, 0.545], [0.16 * s, 0.585], [0.055 * s, 0.545]].map((p) => H(p as unknown as Pt)), 5), belly(0.3 * pen, 1.25 * pen)) +
      swell(curve([[0.235 * s, 0.475], [0.15 * s, 0.445], [0.07 * s, 0.475]].map((p) => H(p as unknown as Pt)), 5), belly(0.3 * pen, 0.9 * pen));
    const nose = swell(curve(([[0.055, 0.55], [0.05, 0.47], [0.075, 0.385], [0.02, 0.355], [-0.05, 0.372]] as Pt[]).map(H), 6), belly(0.3 * pen, 0.95 * pen, 0.7));
    const cheek = hatch(face.filter((p) => (p[0] - neck[0]) * side < -size * 0.12), 62, gap * 0.9, { loose: 0.3 });
    crownMarks.push({ key: 'look', d: lids > 0.5 ? brow(1) + brow(-1) + nose : swell(curve(([[0.29, 0.555], [0.23, 0.575], [0.17, 0.55]] as Pt[]).map(H), 5), belly(0.3, 0.9 * pen)), style: 'edge' });
    crownMarks.push({ key: 'cheek', d: lids > 0.5 ? cheek : '', style: 'hatch' });
  }
  if (!young) {
    const locks: Pt[][] = [];
    const hairs = Math.round(clamp((size * 0.3) / (gap * 0.75), 2, 8));
    for (let line = 0; line < hairs; line += 1) {
      const u = line / hairs;
      const sideways = lerp(-0.33 + u * 0.3, -0.31 + u * 0.1, turn);
      locks.push(curve([H([sideways, 0.68]), H([sideways - 0.02, 0.45]), H([sideways + 0.03, lerp(0.16, 0.34, turn) + 0.12 * u])], 5));
      if (turn > 0.5) locks.push(curve([H([0.31 - u * 0.1, 0.66]), H([0.325 - u * 0.1, 0.52]), H([0.31 - u * 0.09, 0.38 + 0.08 * u])], 5));
    }
    crownMarks.push({ key: 'hair', d: locks.map((line) => swell(line, belly(0.3, 0.85 * pen))).join(''), style: 'edge' });
    crownMarks.push({ key: 'beard', d: pathOf(chin, true), style: 'cover' });
    const count = Math.round(clamp((size * 0.62) / gap, 3, 17));
    const strands: Pt[][] = [];
    const tip = chin[turn > 0.5 ? 42 : 36];
    for (let line = 0; line < count; line += 1) {
      const u = (line + 0.5) / count;
      const from = chin[Math.round(u * 24)];
      const middle: Pt = [lerp(from[0], tip[0], 0.45) + (u - 0.5) * size * 0.16 * side, lerp(from[1], tip[1], 0.5)];
      strands.push(even(curve([mix(from, middle, 0.12), middle, mix(middle, tip, 0.72 + 0.25 * scatter(line, 12))], 6), 9));
    }
    crownMarks.push({ key: 'beard-strands', d: strands.map((line) => swell(line, belly(0.25, 0.8 * pen, 0.3))).join(''), style: 'edge' });
    crownMarks.push({ key: 'beard-edge', d: swell([...chin, chin[0]], (t) => pen * (0.7 + 0.7 * Math.sin(t * Math.PI))), style: 'edge' });
  }
  crownMarks.push({ key: 'cap', d: pathOf(top, true), style: 'cover' });
  const crown: Pt[][] = [];
  const creases = Math.round(clamp((size * 0.95) / (gap * (young ? 0.8 : 1.25)), 4, 22));
  const band = young ? top.slice(42).concat(top.slice(0, 1)) : curve([top[42], H([lerp(-0.1, 0, turn), lerp(0.74, 0.78, turn)]), top[0]], 10);
  for (let line = 0; line < creases; line += 1) {
    const u = (line + 0.5) / creases;
    const start = band[Math.round(u * (band.length - 1))];
    const rim = top[Math.round(lerp(35, 4, u))];
    const reach = young ? 0.94 : 0.4 + 0.42 * scatter(line, 13) * (1.15 - u * 0.6);
    crown.push(even(curve([start, mix(mix(start, rim, 0.5), H([0, 1]), 0.12), mix(start, rim, reach)], 5), 6));
  }
  crownMarks.push({ key: 'cap-creases', d: crown.map((line) => swell(line, belly(0.25, 0.75 * pen, 0.3))).join(''), style: 'edge' });
  crownMarks.push({ key: 'cap-edge', d: swell([...top, top[0]], (t) => pen * (0.8 + 0.9 * Math.sin(clamp((t - 0.25) / 0.6) * Math.PI))) + (young ? '' : swell(band, belly(0.5 * pen, 1.1 * pen))), style: 'edge' });

  /* the arms */
  const sleeve = (arm: Arm, name: string): { marks: Mark[]; shape: Pt[]; palm: Pt[]; hand: Mark[] } => {
    const upper = even(curve(arm.upper.map(P), 8), 30);
    const lower = even(curve(arm.lower.map(P), 8), 30);
    const form = new Sheet(upper, lower);
    const middle = mix(upper[30], lower[30], 0.5);
    const before = mix(upper[27], lower[27], 0.5);
    const out: Pt = [middle[0] - before[0], middle[1] - before[1]];
    const reach = (height * 0.014) / (Math.hypot(out[0], out[1]) || 1);
    const cuff = curve([upper[30], [middle[0] + out[0] * reach, middle[1] + out[1] * reach], lower[30]], 8);
    const shape = [...upper, ...cuff.slice(1, -1), ...[...lower].reverse()];
    const depth = Math.hypot(upper[24][0] - lower[24][0], upper[24][1] - lower[24][1]);
    const count = Math.round(clamp(depth / (gap * 1.6), 2, 12));
    const falls: string[] = [];
    const tones: Pt[][] = [];
    for (let line = 0; line < count; line += 1) {
      const u = (line + 1) / (count + 1);
      const t0 = 0.3 + 0.3 * scatter(line, 14) * (1 - u);
      falls.push(swell(form.along((t) => lerp(0.18 + u * 0.5, u, smooth(0.2, 0.95, t)), t0, 0.98, 12), belly(0.25, (0.5 + 0.55 * u) * pen, 0.7)));
      if (u > 0.4 && !small) tones.push(form.along((t) => lerp(0.2 + u * 0.55, u + 0.5 / (count + 1), smooth(0.2, 0.95, t)), t0 + 0.12, 0.93 - 0.1 * scatter(line, 15), 10));
    }
    const ribs = Math.round(clamp(lengthOf(lower) / gap / 1.15, 4, 46));
    for (let rib = 0; rib < ribs; rib += 1) {
      const t = 0.12 + (0.84 * rib) / ribs;
      tones.push(form.across(t, 1 - (0.16 + 0.2 * scatter(rib, 16)) * (0.7 + 0.5 * t), 1, 0.02, 3));
    }
    const angle = (arm.points * Math.PI) / 180;
    const palmAt = P(arm.hand);
    const dx = Math.cos(angle) * side;
    const dy = -Math.sin(angle);
    const long = height * lerp(0.034, 0.041, hold);
    const thick = height * lerp(0.0165, 0.021, hold);
    const L = (along: number, across: number): Pt => [palmAt[0] + dx * along * long - dy * across * thick, palmAt[1] + dy * along * long + dx * across * thick];
    const wrist = -arm.wrist;
    const palm = curve([L(wrist, -0.56), L(lerp(wrist, -0.2, 0.55), -0.66), L(-0.1, -1.0), L(0.5, -0.98), L(1.02, -0.62), L(1.12, 0.1), L(0.85, 0.75), L(0.2, 0.95), L(lerp(wrist, 0.2, 0.45), 0.74), L(wrist, 0.58)], 5);
    const fingers = [
      curve([L(0.3, -0.45), L(0.75, -0.42), L(1.06, -0.32)], 4),
      curve([L(0.28, 0.02), L(0.75, 0.04), L(1.1, 0.08)], 4),
      curve([L(0.3, 0.46), L(0.7, 0.46), L(0.98, 0.42)], 4),
      curve([L(-0.45, -0.72), L(-0.1, -0.35), L(0.3, -0.2), L(0.62, -0.5), L(0.55, -0.9)], 5),
    ];
    return {
      shape,
      palm,
      marks: [
        { key: `${name}-sleeve`, d: pathOf(shape, true), style: 'cover' },
        { key: `${name}-tone`, d: pathsOf(tones), style: 'hatch', inner: true },
        { key: `${name}-falls`, d: falls.join(''), style: 'edge', inner: true },
        {
          key: `${name}-edge`,
          d: swell(upper.slice(2), belly(0.5 * pen, 1.15 * pen)) + swell(lower.slice(turn > 0.5 ? 0 : 5), belly(0.7 * pen, 2 * pen, 0.7)) + swell(cuff, belly(0.8 * pen, 1.4 * pen)),
          style: 'edge',
        },
      ],
      hand: [
        { key: `${name}-hand`, d: pathOf(palm, true), style: 'cover' },
        { key: `${name}-hand-edge`, d: swell(palm, () => 0.95 * pen), style: 'edge' },
        { key: `${name}-fingers`, d: small && turn < 0.5 ? '' : pathsOf(fingers), style: 'fine' },
      ],
    };
  };
  const near = sleeve(pose.near, 'near');
  const far = sleeve(pose.far, 'far');
  const showFar = turn > 0.35 || reveal > 0.35;
  return {
    far: showFar ? [...far.marks] : [],
    body,
    top: crownMarks,
    near: near.marks,
    hands: showFar ? [...far.hand, ...near.hand] : near.hand,
    shape: [robeShape, face, top, ...(young ? [] : [chin]), near.shape, near.palm, ...(showFar ? [far.shape, far.palm] : [])],
    hand: P(pose.near.hand),
    head: H([0.05, 0.5]),
  };
}
