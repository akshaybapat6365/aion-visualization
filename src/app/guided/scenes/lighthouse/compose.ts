/*
 * The plan of the picture. One world for all steps, measured in units: the
 * tower stands at x = 0, the water is cut at y = 0. A step is a place of the
 * camera and a set of strengths that say what is seen and how clearly.
 */

import { clamp, curve, lerp, smooth } from './engrave';
import type { Pt } from './engrave';
import { FACE_AT } from './forms';
import { FOOT, MAIN, edgesOf, spanAt } from './mountain';
import type { Peak } from './mountain';
import { CRANE } from './tower';

export const STEP_COUNT = 6;
/** The step in which the visitor pulls at the rope. */
export const PULL_STEP = 2;
/** Horizon above the edge of the cut, and the place of the rock on the water. */
export const HORIZON = -34;
export const ROCK_Y = -12;
/** Radius of the field of light around the rock. */
export const FIELD = 150;

export interface Camera {
  /** Place of the origin of the world on the screen, and pixels for one unit. */
  x: number;
  y: number;
  s: number;
}

export interface Look extends Camera {
  /** Light: how far the field has opened, and how much of its edge is the dotted gold line. */
  field: number;
  edge: number;
  widen: number;
  stars: number;
  /** Gull and sailing boat with the lines that tie them to the lamp. */
  friends: number;
  /** Far coast and dark ship. */
  world: number;
  /** The mountain, its two buttresses and their brighter drawing. */
  rest: number;
  legs: number;
  bright: number;
  /** The first yards of rock below the water, which lose themselves in the dark. */
  glimpse: number;
  /** The first ledge with the chest, and all that belongs to the two bases. */
  ledge: number;
  bases: number;
  whole: number;
  watcher: number;
  storm: number;
  others: number;
  ground: number;
  /** Lines of the deep water. */
  water: number;
}

export interface Frame {
  width: number;
  height: number;
  narrow: boolean;
  /** Type size and height of a line of the labels. */
  size: number;
  row: number;
  /** How much larger than in nature the small things are drawn; the chest, on its ledge and when it is pulled; the boat with the other person. */
  boost: number;
  chest: number;
  prize: number;
  crew: number;
  cameras: readonly Camera[];
}

export function frameOf(width: number, height: number): Frame {
  const narrow = width < 600;
  const size = narrow ? 13 : width < 700 ? 14 : 15;
  const x = width / 2;
  const near = Math.min(width / (narrow ? 316 : 338), ((narrow ? 0.68 : 0.665) * height - 8) / 163);
  const middle = Math.min(width / (narrow ? 800 : 836), height / (narrow ? 640 : 656));
  const deep = narrow ? Math.min(width / 720, (height * 0.69) / 420) : middle;
  const whole = Math.min(width / 900, height / 664);
  const storm = Math.min(width / (narrow ? 388 : 500), height / (narrow ? 308 : 384));
  const far = Math.min(width / (narrow ? 1390 : 1540), height / 1130);
  return {
    width,
    height,
    narrow,
    size,
    row: size + (narrow ? 2 : 3),
    boost: narrow ? 1.42 : 1.12,
    chest: narrow ? 1.5 : 1.22,
    prize: narrow ? 1.75 : 1.42,
    crew: narrow ? 2.05 : 1.83,
    cameras: [
      { x, y: height * (narrow ? 0.68 : 0.665), s: near },
      { x, y: height * 0.325, s: middle },
      { x: narrow ? x - 0.075 * width : x, y: height * (narrow ? 0.305 : 0.325), s: deep },
      { x: x + (narrow ? 8 : 14), y: 175 * whole + Math.max(8, (height - 630 * whole) * 0.45), s: whole },
      { x: x - (narrow ? 22 : 52), y: height * 0.605, s: storm },
      { x, y: height * (narrow ? 0.225 : 0.225), s: far },
    ],
  };
}

const DARK = { field: 1, edge: 0, widen: 0, stars: 1, friends: 0, world: 0, rest: 0, legs: 0, bright: 0, glimpse: 0, ledge: 0, bases: 0, whole: 0, watcher: 0, storm: 0, others: 0, ground: 0, water: 1 };

export function looksOf(frame: Frame): Look[] {
  const [first, second, third, fourth, fifth, sixth] = frame.cameras;
  return [
    { ...DARK, ...first, friends: 1, ledge: 1, glimpse: 1, stars: 0.8 },
    { ...DARK, ...second, friends: 1, edge: 1, widen: 1, world: 1, rest: 1, legs: 1, ledge: 0.8 },
    { ...DARK, ...third, rest: 0.52, legs: 0, bright: 1, ledge: 1, bases: 1 },
    { ...DARK, ...fourth, rest: 0.95, legs: 0.95, whole: 1, watcher: 1, ledge: 0.7 },
    { ...DARK, ...fifth, rest: 0.6, legs: 0.6, edge: 0.6, storm: 1 },
    { ...DARK, ...sixth, rest: 1, legs: 1, others: 1, ground: 1, water: 0.8 },
  ];
}

/** Which steps a look still or already shows, from 0 to 1 for each. */
export const presence = (look: Look): readonly number[] => [look.friends * (1 - look.edge) * (1 - look.whole), look.widen, look.bases, look.whole, look.storm, look.ground];

/** Pixels of the screen for a place of the world. */
export const onScreen = ({ x, y, s }: Camera, [px, py]: Pt): Pt => [x + px * s, y + py * s];

/** Size of the keeper at a scale of the scene: seen from afar the figure is drawn a little larger, or nobody would find it. */
export const keeperAt = (s: number): number => clamp(0.82 / s, 1, 1.42);

/* ---------- light ---------- */

/** Distance from the lamp to the edge of the field in a direction, in units. The fan stands in the air and ends at the horizon. */
export function reachOf(angle: number, radius: number, [x, y]: Pt): number {
  const up = y - ROCK_Y;
  const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
  const across = x * dx + up * dy;
  const edge = -across + Math.sqrt(Math.max(0, across * across + radius * radius - up * up - x * x));
  return dy > 0.01 ? Math.min(edge, (HORIZON - 1 - y) / dy) : edge;
}

/** The round edge of the field above the water, from the left over the top to the right. */
export function domeLine(radius: number, count = 72): Pt[] {
  return Array.from({ length: count + 1 }, (_, index) => {
    const angle = Math.PI * (1 + index / count);
    return [radius * Math.cos(angle), ROCK_Y + radius * Math.sin(angle)] as Pt;
  });
}

/** Where the keeper wants the light, and where it is driven. */
export const CHOICE = -Math.PI;
export const DRIVEN = -Math.PI * 0.37;
export const BEAM_HALF = 0.21;
export const LEAN = -0.135;

/* ---------- what is in the light ---------- */

export const GULL: Pt = [84, -123];
export const BOAT: Pt = [-106, -7];

/* ---------- the three things in the deep ---------- */

export const LEDGES: readonly Pt[] = [[101, 60], [200, 194], [260, 370]];
/** Where the chest stands when it has come up. */
export const LANDING: Pt = [47, -9];

/** The way of the chest from its ledge (0) up through the water, onto the rock (1). */
export function chestAt(up: number): Pt {
  const t = clamp(up);
  const swing = smooth(0.7, 1, t);
  const y = lerp(LEDGES[0][1], -32, clamp(t / 0.86));
  return [lerp(LEDGES[0][0], 78, smooth(0, 0.7, t)) + (LANDING[0] - 78) * swing, lerp(y, LANDING[1], smooth(0.84, 1, t))];
}
/** The chest at the surface, half in the water and half in the light. */
export const HALFWAY = 0.49;

/** What depends on how large the things of the deep are drawn. */
export interface Deep {
  /** The middle of the fish and its mouth while it lies on its ledge. */
  fish: Pt;
  mouth: Pt;
  /** The place in the cave where the hook catches. */
  unknown: Pt;
  /** Height of the eye of the hook above the foot of the chest. */
  lift: number;
}
export const deepOf = ({ boost, prize }: Pick<Frame, 'boost' | 'prize'>): Deep => {
  const fish: Pt = [LEDGES[1][0] - 2, LEDGES[1][1] - 21 * boost];
  return { fish, mouth: [fish[0] - 41 * boost, fish[1] + 3 * boost], unknown: [LEDGES[2][0] - 3, LEDGES[2][1] - 20], lift: 19.4 * prize + 13.2 * boost };
};

export interface Swim {
  at: Pt;
  /** Direction in radians. */
  way: number;
  /** 0 to 1; the fish fades where it leaves for the dark. */
  seen: number;
}
/** Seconds that the leap takes, and the way back to the ledge. */
export const LEAP = 2.5;
export const RETURN = 1.5;
const RISE = 0.62;
const AIR = 1.86;
const TOP = -139;
/** Where the fish breaks through the surface, to the right and to the left of the tower: outside the light, so that it breaks in. */
export const BREACH = 180;

function swimPoint(t: number, [lx, ly]: Pt): Pt {
  if (t < RISE) {
    const u = t / RISE;
    const v = u * u * (1.6 - 0.6 * u);
    return [lerp(lx, BREACH, v) + 3 * Math.sin(Math.PI * v), lerp(ly, 0, v)];
  }
  if (t < AIR) {
    const x = lerp(BREACH, -BREACH, (t - RISE) / (AIR - RISE));
    return [x, TOP * (1 - (x / BREACH) ** 2)];
  }
  if (t < LEAP) {
    const u = (t - AIR) / (LEAP - AIR);
    return [lerp(-BREACH, -BREACH - 44, u) - 4 * Math.sin(Math.PI * u), lerp(0, 92, u)];
  }
  const u = clamp((t - LEAP) / RETURN);
  const v = 1 - (1 - u) ** 2;
  return [lerp(lx + 130, lx, v), lerp(ly - 40, ly, v) + 8 * Math.sin(Math.PI * v)];
}

/** The old fish some seconds after it has left its ledge. */
export function swimAt(t: number, home: Pt): Swim {
  if (t < 0 || t >= LEAP + RETURN) return { at: home, way: Math.PI, seen: 1 };
  const [ax, ay] = swimPoint(Math.max(0, t < LEAP ? Math.min(t, LEAP - 0.03) - 0.02 : Math.max(LEAP, t - 0.02)), home);
  const [bx, by] = swimPoint(t < LEAP ? Math.min(LEAP - 0.001, t + 0.02) : t + 0.02, home);
  const way = Math.atan2(by - ay, bx - ax);
  const calm = t < LEAP ? 1 - smooth(0, 0.2, t) : smooth(LEAP + 0.5 * RETURN, LEAP + RETURN, t);
  const turned = Math.atan2(Math.sin(way) * (1 - calm), Math.cos(way) * (1 - calm) - calm);
  const seen = t < LEAP ? 1 - smooth(AIR + 0.12, LEAP - 0.14, t) : smooth(LEAP, LEAP + 0.5, t);
  return { at: swimPoint(t, home), way: turned, seen };
}
/** The moment of the leap that a still picture shows: beside the lamp, in the full light. */
export const IN_THE_LIGHT = RISE + 0.235 * (AIR - RISE);
/** When the fish breaks through the surface, going up and coming down. */
export const BREAKS: Pt = [RISE, AIR];
/** The whole way of the leap, for the dotted line. */
export const leapLine = (home: Pt): Pt[] => Array.from({ length: 90 }, (_, index) => swimPoint(0.05 + (index / 89) * (LEAP - 0.42), home));

/** The hook when nothing hangs on it. */
export const IDLE: Pt = [CRANE[0], CRANE[1] + 19];

/* ---------- the bodily base ---------- */

export const HEART: Pt = [-104, 236];
/** The vessel from the heart up through the left buttress to the foot of the tower. */
export const VEIN: readonly Pt[] = curve([[-91, 200], [-80, 162], [-76, 126], [-57, 92], [-50, 58], [-35, 28], [-28, 2], [-17, -20]], false, 10);

/* ---------- the whole person ---------- */

const MAIN_EDGES = edgesOf(MAIN);
export const mainSpan = (y: number): Pt => spanAt(MAIN_EDGES, y);
/** The gold line stands this far from what it encloses. */
const AWAY = 17;

/** The line round tower and mountain: the upper part above the water, and the lower part from the right water edge round to the left one. */
export function wholeLine(): { above: Pt[]; below: Pt[] } {
  const r = FIELD + 13;
  const above = domeLine(r, 60);
  const levels = [60, 118, 176, 236, 296, 352, 400];
  const widest = (side: 0 | 1, y: number): number => {
    let far = 0;
    for (let at = y - 34; at <= y + 34; at += 4) far = Math.max(far, Math.abs(mainSpan(clamp(at, 0, FOOT - 1))[side]) - Math.max(0, at - y) * 0.5);
    return Math.max(r, far + AWAY);
  };
  const right = levels.map((y) => [widest(1, y), y] as Pt);
  const left = levels.map((y) => [-widest(0, y), y] as Pt).reverse();
  const last = right[right.length - 1][0];
  const first = -left[0][0];
  const below = curve([[r, ROCK_Y], ...right, [last + 2, 430], [last - 24, 449], [last * 0.55, 453], [0, 454], [-first * 0.55, 453], [-first + 24, 449], [-first - 2, 430], ...left, [-r, ROCK_Y]], false, 9);
  return { above, below };
}

/** The boat of the other person, outside the line, and what the glass shows. */
export const WATCHER: Pt = [-314, 0];
export const FACE: Pt = FACE_AT;

/* ---------- the others ---------- */

export interface Isle {
  x: number;
  /** Size of tower and rock compared with the first one. */
  size: number;
  flip: boolean;
  peak: Peak;
}

export const ISLES: readonly Isle[] = [
  {
    x: -548,
    size: 0.92,
    flip: true,
    peak: {
      seed: 23,
      foot: FOOT,
      left: [[-40, 24], [0, 52], [50, 66], [96, 104], [150, 118], [216, 172], [290, 190], [360, 236], [430, 300]],
      right: [[-40, 24], [0, 50], [60, 88], [120, 96], [180, 140], [250, 158], [320, 214], [430, 262]],
      ridges: [[-0.9, 0, 18], [-0.5, -30, 44], [-0.1, 90, 30], [0.3, -30, 40], [0.62, 80, 26], [0.92, 0, 18]],
    },
  },
  {
    x: 552,
    size: 0.98,
    flip: false,
    peak: {
      seed: 38,
      foot: FOOT,
      left: [[-40, 26], [0, 54], [46, 58], [110, 92], [170, 100], [230, 146], [310, 196], [430, 258]],
      right: [[-40, 24], [0, 54], [38, 92], [90, 100], [150, 150], [230, 168], [300, 226], [430, 300]],
      ridges: [[-0.92, 0, 18], [-0.55, 40, 30], [-0.2, -30, 44], [0.16, 110, 30], [0.5, -20, 42], [0.9, 0, 18]],
    },
  },
];

/** Far lights near the horizon: other people, too far away to be seen. */
export const FAR_LIGHTS: readonly (readonly [x: number, y: number, size: number])[] = [[-296, -31, 1], [-208, -33, 0.7], [232, -32, 0.85], [318, -33.4, 0.62], [-700, -31, 1], [716, -32, 0.9]];

/** Upper edge of the common ground: it carries every mountain. */
export function groundTop(x: number): number {
  let lift = 0;
  for (const [middle, half, high] of [[0, 330, 34], [ISLES[0].x, 230, 30], [ISLES[1].x, 230, 30]] as const) lift = Math.max(lift, high * smooth(half, half * 0.3, Math.abs(x - middle)));
  return FOOT + 6 - lift + 5 * Math.sin(x / 71) + 3 * Math.sin(x / 29 + 1);
}
/** The ground has no end; it is drawn from -GROUND_HALF to GROUND_HALF and always reaches over both edges of the picture. */
export const GROUND_HALF = 900;
