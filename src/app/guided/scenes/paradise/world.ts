/*
 * The garden as a map. Places on the ground are given in parts of its radius:
 * x to the right, z toward the viewer, the stone in the middle at 0, 0. A view
 * turns such a place into a point of the picture.
 */

import { TAU, chance, clamp, lerp } from './engrave';
import type { Pt } from './engrave';
import type { PlantKind } from './flora';
import type { DeerKind } from './beasts';

export const STEP_COUNT = 6;
/** The step in which the visitor leads the king. */
export const WALK_STEP = 1;

export interface Frame {
  width: number;
  height: number;
  narrow: boolean;
  /** Width of the drawing; everything is measured by it. */
  unit: number;
  /** Width of an ordinary line in pixels. */
  weight: number;
}

export function frameOf(width: number, height: number): Frame {
  const narrow = width < 560;
  return { width, height, narrow, unit: Math.min(width, height * 1.36), weight: narrow ? 0.82 : width < 760 ? 0.95 : 1.05 };
}

/** Everything that changes from step to step. */
export interface Look {
  cx: number;
  cy: number;
  /** Radius of the garden in pixels. */
  scale: number;
  /** Angle from which the ground is seen; a quarter turn looks straight down. */
  pitch: number;
  /** Distance of the eye in pixels. */
  far: number;
  /** Outer edge of the ocean, in parts of the garden's radius. */
  edge: number;
  sea: number;
  /** Line round the edge of the map. */
  rim: number;
  /** Plants, wall and grass. */
  world: number;
  /** Plants near the viewer. */
  fore: number;
  herd: number;
  stone: number;
  tree: number;
  /** The three forms of step 1: serpent, light and spring. */
  forms: number;
  king: number;
  /** Circle with a cross. */
  cross: number;
  father: number;
  streams: number;
  gold: number;
  gates: number;
  open: number;
  family: number;
  iota: number;
  soul: number;
}

/** Parts that are drawn when they come and simply fade when they go. */
export const GROUPS = ['forms', 'king', 'cross', 'father', 'streams', 'gold', 'gates', 'open', 'family', 'iota', 'soul'] as const;
export type Group = (typeof GROUPS)[number];

export function looksOf({ width: w, height: h, narrow, unit: u }: Frame): Look[] {
  const none = { forms: 0, king: 0, cross: 0, father: 0, streams: 0, gold: 0, gates: 0, open: 0, family: 0, iota: 0, soul: 0 };
  const cx = w / 2;
  const wide = Math.min(w * 0.5, u * 0.52);
  return [
    { ...none, cx, cy: 0.6 * h, scale: 1.16 * u, pitch: 0.368, far: 3.94 * u, edge: 1.72, sea: 0.8, rim: 0, world: 1, fore: 0, herd: 1, stone: 0.182 * u, tree: 0.485 * u, forms: 1 },
    { ...none, cx, cy: (narrow ? 0.48 : 0.47) * h, scale: 0.926 * wide, pitch: narrow ? 0.65 : 0.582, far: 1.62 * u, edge: 1.72, sea: 0.9, rim: 0, world: 1, fore: 1, herd: 1, stone: 0.118 * u, tree: 0.142 * u, king: 1 },
    { ...none, cx, cy: (narrow ? 0.515 : 0.51) * h, scale: 0.208 * u, pitch: narrow ? 0.927 : 0.9, far: 2.1 * u, edge: narrow ? 1.98 : 1.92, sea: 1, rim: 1, world: 0.9, fore: 1, herd: 0.9, stone: 0.064 * u, tree: 0.076 * u, cross: 1, father: 1 },
    { ...none, cx, cy: 0.452 * h, scale: 0.392 * u, pitch: 0.79, far: 2.0 * u, edge: 1.6, sea: 0.75, rim: 0, world: 0.72, fore: 1, herd: 0.7, stone: 0.105 * u, tree: 0.125 * u, streams: 1, gold: 1, gates: 1 },
    { ...none, cx, cy: 0.53 * h, scale: 0.47 * u, pitch: 0.643, far: 1.93 * u, edge: 1.6, sea: 0.5, rim: 0, world: 0.42, fore: 1, herd: 0, stone: 0.125 * u, tree: 0, streams: 1, open: 1, family: 1 },
    { ...none, cx, cy: 0.52 * h, scale: 0.012 * u, pitch: 0.56, far: 2.3 * u, edge: 110, sea: 1, rim: 0, world: 0, fore: 0, herd: 0, stone: 0.004 * u, tree: 0, iota: 1, soul: 1 },
  ];
}

/** Point of the picture for a place on the ground or above it, with the pixels that one radius measures there. */
export function project(look: Look, x: number, z: number, y = 0): [x: number, y: number, size: number] {
  const sin = Math.sin(look.pitch);
  const cos = Math.cos(look.pitch);
  const near = look.far / Math.max(look.far * 0.2, look.far - (z * cos + y * sin) * look.scale);
  return [look.cx + x * look.scale * near, look.cy + (z * sin - y * cos) * look.scale * near, look.scale * near];
}

/** Where the words "picture of wholeness" hang on the white circle: on a phone lower, where the ocean leaves more room. */
export function circlePoint({ narrow }: Frame, look: Look): Pt {
  const angle = narrow ? 0.62 : 0;
  const [x, y] = project(look, CIRCLE * Math.cos(angle), CIRCLE * Math.sin(angle));
  return [x, y];
}

/** The place on the ground under a point of the picture. */
export function groundAt(look: Look, px: number, py: number): Pt {
  const sin = Math.sin(look.pitch);
  const cos = Math.cos(look.pitch);
  const y = (py - look.cy) / look.scale;
  const d = look.far / look.scale;
  const z = (y * d) / (sin * d + y * cos);
  const near = d / (d - z * cos);
  return [(px - look.cx) / (look.scale * near), z];
}

/* ---------- what stands in the garden ---------- */

export interface Plant {
  x: number;
  z: number;
  kind: PlantKind;
  seed: number;
  /** Height in parts of the garden's radius. */
  size: number;
}

export interface Deer {
  x: number;
  z: number;
  kind: DeerKind;
  size: number;
  /** Held height of the head while nothing disturbs it. */
  rest: number;
}

/** Radius of the white circle that lies on the garden in step 3. */
export const CIRCLE = 1.115;
/** Radius of the circle that joins the four gates in step 4. */
export const GATE_CIRCLE = 1.045;
/** The dashed line above the map, in parts of the ocean's edge. */
export const BORDER = 1.1;

export const STONE_ROOM = 0.24;
export const TREE_PLACE: Pt = [-0.21, 0.165];
export const MAN_PLACE: Pt = [-0.318, 0.322];
export const POOL_PLACE: Pt = [0.312, 0.2];
/** Husband, wife, sister, wise old man. */
export const FAMILY_PLACES: readonly Pt[] = [[-0.62, -0.45], [0.62, -0.45], [-0.56, 0.52], [0.56, 0.52]];

/** A square seen face on. Keep the figures' depth and bring their outstretched hands to its corners. */
export function familyOf(frame: Frame, look: Look) {
  const half = look.scale * 0.43;
  const top = look.cy - half * 1.35;
  return FAMILY_PLACES.map(([fx, fz], index) => {
    const side = Math.sign(fx);
    const lower = index >= 2;
    const size = project(look, fx, fz)[2] * (frame.narrow ? 0.44 : 0.4);
    /* Keep the original prints. Miriam raises her hand higher than Jethro does. */
    const scale = lower ? (index === 2 ? 0.83 : 0.91) : 1;
    const joint: Pt = [look.cx + side * half, lower ? top + 2 * half : top];
    const x = joint[0] + side * (lower ? 0.286 : 0.37) * size;
    const y = joint[1] + (lower ? 0.665 : 0.66) * size;
    return { x, y, size, scale, joint };
  });
}

export const GARDEN_HERD: readonly Deer[] = [
  { x: -0.148, z: 0.42, kind: 'doe', size: 0.1, rest: 0.9 },
  { x: 0.15, z: 0.5, kind: 'stag', size: 0.106, rest: 0.95 },
  { x: -0.62, z: 0.2, kind: 'stag', size: 0.106, rest: 0.95 },
  { x: -0.47, z: -0.17, kind: 'doe', size: 0.098, rest: 0.8 },
  { x: 0.62, z: -0.27, kind: 'doe', size: 0.098, rest: 0.95 },
  { x: 0.68, z: 0.25, kind: 'fawn', size: 0.074, rest: 1 },
  { x: 0.8, z: 0.32, kind: 'doe', size: 0.1, rest: 0.8 },
  { x: -0.4, z: 0.68, kind: 'doe', size: 0.1, rest: 1.05 },
  { x: 0.4, z: 0.74, kind: 'stag', size: 0.106, rest: 1.05 },
];

/** Birds on the ground, in three small flocks. */
export const GARDEN_FLOCK: readonly Pt[] = [[0.27, -0.4], [0.34, -0.33], [0.41, -0.41], [-0.26, 0.6], [-0.2, 0.7], [-0.3, 0.76], [0.6, 0.45], [0.68, 0.53], [0.55, 0.56]];

/** In the king's view the deer spread out. The doe and the birds nearest
 * his starting place stand between him and the stone, facing away from him. */
export const HERD: readonly Deer[] = [
  [-0.303, 0.483, 0.108], [0.224, 0.745, 0.11], [-0.615, 0.303, 0.13],
  [-0.51, -0.295, 0.119], [0.565, -0.5, 0.098], [-0.76, -0.145, 0.083],
  [0.431, 0.285, 0.125], [-0.54, 0.645, 0.115], [0.46, 0.745, 0.101],
].map(([x, z, size], index) => ({ ...GARDEN_HERD[index], x, z, size }));
export const FLOCK: readonly Pt[] = [
  [0.245, -0.155], [0.376, -0.048], [0.258, -0.298],
  [-0.21, 0.63], [-0.327, 0.735], [-0.18, 0.8],
  [0.317, 0.415], [0.175, 0.37], [-0.755, 0.45],
];

/** Ships on the ocean: angle from the front, distance from the middle. */
export const SHIPS: readonly (readonly [angle: number, out: number])[] = [[-2.3, 1.42], [2.5, 1.34], [0.66, 1.2], [-0.64, 1.21], [-1.36, 1.46], [1.62, 1.5]];

const RESERVED: readonly (readonly [number, number, number])[] = [
  [TREE_PLACE[0], TREE_PLACE[1], 0.13],
  [MAN_PLACE[0], MAN_PLACE[1], 0.1],
  [POOL_PLACE[0], POOL_PLACE[1], 0.12],
  ...FAMILY_PLACES.map(([x, z]) => [x, z - 0.05, 0.13] as const),
  ...GARDEN_HERD.map(({ x, z, size }) => [x, z, size * 0.95] as const),
  ...GARDEN_FLOCK.map(([x, z]) => [x, z, 0.055] as const),
  [0.46, 0.3, 0.16],
  [0.46, 0.06, 0.14],
  [-0.36, 0.0, 0.12],
];

const free = (x: number, z: number, room: number): boolean =>
  Math.hypot(x, z) + room * 0.4 < 0.94 && Math.hypot(x, z) > STONE_ROOM + room && Math.abs(x) > 0.075 + room * 0.45 && Math.abs(z) > 0.05 + room * 0.3 && RESERVED.every(([rx, rz, r]) => Math.hypot(x - rx, (z - rz) * 1.25) > r + room * 0.5) &&
  /* no tree stands right in front of a deer */
  GARDEN_HERD.every((deer) => Math.abs(x - deer.x) > 0.085 + room * 0.5 || z < deer.z - 0.03 || z > deer.z + (room > 0.06 ? 0.2 : 0.07));

export function plantsOf(rich: boolean): Plant[] {
  const random = chance(1313);
  const plants: Plant[] = [
    { x: -0.42, z: -0.77, kind: 'hill', seed: 3, size: 0.12 },
    { x: -0.62, z: -0.64, kind: 'hill', seed: 5, size: 0.1 },
    { x: -0.24, z: -0.82, kind: 'hill', seed: 8, size: 0.095 },
    { x: 0.3, z: -0.8, kind: 'hill', seed: 4, size: 0.11 },
    { x: 0.52, z: -0.7, kind: 'hill', seed: 6, size: 0.095 },
  ];
  const groves: readonly (readonly [kinds: readonly PlantKind[], x0: number, x1: number, z0: number, z1: number, many: number])[] = [
    [['cypress', 'cypress', 'round'], -0.9, -0.1, -0.74, -0.08, rich ? 17 : 11],
    [['palm', 'round', 'palm'], 0.1, 0.9, -0.7, -0.08, rich ? 16 : 10],
    [['round', 'round', 'bush', 'cypress'], -0.9, -0.1, 0.1, 0.9, rich ? 17 : 11],
    [['round', 'palm', 'bush', 'bush'], 0.1, 0.92, 0.1, 0.9, rich ? 14 : 9],
  ];
  const sizes: Record<PlantKind, readonly [number, number]> = { round: [0.145, 0.185], cypress: [0.165, 0.215], palm: [0.165, 0.2], bush: [0.045, 0.06], hill: [0.1, 0.12] };
  for (const [kinds, x0, x1, z0, z1, many] of groves) {
    let set = 0;
    for (let trial = 0; trial < 500 && set < many; trial += 1) {
      const x = lerp(x0, x1, random());
      const z = lerp(z0, z1, random());
      const kind = kinds[Math.floor(random() * kinds.length)];
      const room = kind === 'bush' ? 0.05 : 0.075;
      if (!free(x, z, room)) continue;
      if (plants.some((other) => other.kind !== 'hill' && Math.hypot(other.x - x, (other.z - z) * 1.1) < (other.kind === 'bush' || kind === 'bush' ? 0.075 : 0.115))) continue;
      const [low, high] = sizes[kind];
      plants.push({ x, z, kind, seed: 2 + Math.floor(random() * 3), size: lerp(low, high, random()) });
      set += 1;
    }
  }
  return plants;
}

export interface Blade {
  x: number;
  z: number;
  size: number;
  seed: number;
}

/** Tufts of grass over the whole garden. */
export function grassOf(many: number): Blade[] {
  const random = chance(77);
  const tufts: Blade[] = [];
  for (let trial = 0; trial < many * 6 && tufts.length < many; trial += 1) {
    const angle = random() * TAU;
    const r = Math.sqrt(lerp(0.05, 0.86, random()));
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    if (Math.abs(x) < 0.075 && z > 0) continue;
    if (Math.abs(x) < 0.05 || Math.abs(z) < 0.04) continue;
    if (tufts.some((other) => Math.hypot(other.x - x, other.z - z) < 0.042)) continue;
    tufts.push({ x, z, size: lerp(0.8, 1.25, random()), seed: random() });
  }
  return tufts;
}

/* ---------- where the king may go ---------- */

/** Inside the wall and outside the stone. */
export function keepInside(x: number, z: number): Pt {
  const r = Math.hypot(x, z);
  if (r < 1e-4) return [STONE_ROOM * 0.8, 0];
  const limit = clamp(r, STONE_ROOM * 0.8, 0.88);
  return [(x / r) * limit, (z / r) * limit];
}

/** Nearer than this the stone draws even the king, when he is dragged or sent there. */
export const DRAWS = 0.5;
/** With the arrow keys he goes in small steps; there it draws him a little later. */
export const DRAWS_STEPS = 0.45;

/** The place before the stone where he kneels, or nothing when he is farther away than `reach`. */
export function drawnTo(x: number, z: number, reach: number): Pt | null {
  const far = Math.hypot(x, z);
  if (far >= reach || far < 1e-3) return null;
  const k = Math.min(1, 0.28 / far);
  return keepInside(x * k, z * k);
}

/** Close enough to the stone to kneel before it. */
export const atStone = (x: number, z: number): boolean => Math.hypot(x, z) < 0.345;

export const KING_START: Pt = [0.61, 0.425];
/** The eastern gate, through which he comes in. */
export const KING_GATE: Pt = [0.87, 0.05];

/** Sparks in the dark water of the last step: angle from the front, and distance in parts of the drawing. */
export const SPARKS: readonly Pt[] = [[-2.42, 0.4], [-1.18, 0.43], [-0.42, 0.36], [0.55, 0.42], [1.35, 0.4], [2.2, 0.44], [2.95, 0.36]];

/** Seconds that a ring of the pull needs from the stone to a place in the garden. */
export const pullDelay = (x: number, z: number): number => Math.hypot(x, z) / 1.25;
