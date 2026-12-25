/*
 * Where everything stands in each step. All places are measured from the middle
 * of the picture in units of a stage 870 wide and 600 high. Every value moves
 * softly from one step to the next, so that one picture tells the whole story.
 */

export interface Pose {
  /** The round creature: middle of its rim, radius, presence. */
  x: number;
  y: number;
  r: number;
  creature: number;
  /** 0 when its arms hang free, 1 when they are drawn up. */
  gather: number;
  /** 0 when the flame burns under the creature, 1 when it burns in its middle; size of the flame. */
  inside: number;
  flame: number;
  /** Short rays all around, bright rays above, dark flames below. */
  shine: number;
  glory: number;
  hell: number;
  /** The sea: height of the surface, open water or cross-section, strength of its lines, quiet room around the middle. */
  surface: number;
  open: number;
  sea: number;
  clearing: number;
  /** The remora, the ship and the small boat with the magnet. */
  remora: number;
  ship: number;
  boat: number;
  /** The two fishes: 0 not there, 1 large under the yoke, 2 small and gray in the corner. */
  pair: number;
  plow: number;
  suns: number;
  /** The river bank with the woman, her fish, the circles and the small pictures in the corners. */
  bank: number;
  catch: number;
  circles: number;
  emblems: number;
}

const REST: Pose = {
  x: 0,
  y: 8,
  r: 212,
  creature: 0,
  gather: 0,
  inside: 1,
  flame: 0,
  shine: 0,
  glory: 0,
  hell: 0,
  surface: -112,
  open: 0,
  sea: 1,
  clearing: 0,
  remora: 0,
  ship: 0,
  boat: 0,
  pair: 0,
  plow: 0,
  suns: 0,
  bank: 0,
  catch: 0,
  circles: 0,
  emblems: 0,
};

/** The creature as it stands at a share of its turn: from the side in step 3 to exactly above. */
export const SIDE = { x: 12, y: -40, r: 158 } as const;
export const ABOVE = { x: 0, y: 10, r: 210 } as const;

export const POSES: readonly Pose[] = [
  { ...REST, x: 16, y: -66, r: 160, creature: 1, inside: 0, flame: 100, shine: 1, surface: -248, clearing: 232 },
  { ...REST, x: 0, y: -6, r: 136, creature: 1, gather: 1, flame: 52, glory: 1, hell: 1, surface: -380, sea: 0.8, clearing: 400 },
  { ...REST, ...SIDE, creature: 1, gather: 0.15, flame: 44, surface: -330, sea: 0.85, clearing: 230 },
  { ...REST, x: 0, y: 108, r: 44, creature: 0, remora: 1, ship: 1, boat: 1, surface: -84 },
  { ...REST, x: 0, y: 108, r: 44, pair: 1, plow: 1, suns: 1, surface: -134, open: 1 },
  { ...REST, x: 0, y: 108, r: 44, pair: 2, bank: 1, catch: 1, circles: 1, emblems: 1, surface: -74, open: 1 },
];

/** Shares of the change during which a value moves. Values that are not named move all the time. */
export const WINDOWS: Partial<Record<keyof Pose, readonly [number, number]>> = {
  creature: [0.35, 0.8],
  remora: [0.5, 0.95],
  shine: [0.25, 1],
  glory: [0.2, 1],
  hell: [0.2, 1],
  ship: [0.15, 1],
  boat: [0.3, 1],
  pair: [0, 0.75],
  suns: [0.3, 1],
  plow: [0.25, 1],
  catch: [0.3, 1],
  circles: [0.35, 1],
  emblems: [0.5, 1],
};

/** Shares of the change during which a value fades. Values that are not named make room in the first part. */
export const LEAVING: Partial<Record<keyof Pose, readonly [number, number]>> = {
  /* the round creature first shrinks, and only then gives way to what it has become */
  creature: [0.62, 0.86],
  r: [0, 0.8],
  y: [0, 0.8],
};
