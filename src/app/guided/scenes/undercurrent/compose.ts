/* The composition: what stands where in each step, and the plates that the picture is made of. */

import { CHURCH, church, ladder, nearGround, nearOf, nearWall } from './church';
import type { Near } from './church';
import { Plate, clamp, lerp, smooth } from './engrave';
import type { Pt } from './engrave';
import { fish } from './fish';
import { FULL_TILT, HILL, RIVER, VALLEY, crust, cypress, ground, oak, relics, rootsOf, sky, temple } from './land';
import type { Frame, Root } from './land';
import { HEADS, LAMP, bearer, innerHalf, outerHalf, today } from './people';
import { balance, cave, observatory, workshop } from './rooms';
import { riverOf, stone, vessel, whole } from './things';
import type { River } from './things';

export const STEP_COUNT = 6;
/** The step in which the lamp can be carried, counted from 0. */
export const LAMP_STEP = 1;

/* ---------- time below the river ---------- */

export const FIRST_YEAR = 100;
export const LAST_YEAR = 2000;
export const BREAK_YEAR = 1700;

/** Lantern positions on the time line. The middle mark lies under the rift. The last three centuries get more room, so that the break can be seen. */
const STATIONS: readonly (readonly [number, number])[] = [
  [FIRST_YEAR, 0.145],
  [BREAK_YEAR, 0.435],
  [1800, 0.565],
  [LAST_YEAR, 0.855],
];

export const TIME_MARKS = [FIRST_YEAR, 1750, LAST_YEAR] as const;

export function placeOfYear(year: number): number {
  const index = Math.max(1, STATIONS.findIndex(([end], spot) => spot > 0 && year <= end));
  const [y0, x0] = STATIONS[index - 1];
  const [y1, x1] = STATIONS[index];
  return lerp(x0, x1, clamp((year - y0) / (y1 - y0)));
}

export function yearOfPlace(x: number): number {
  const last = STATIONS.length - 1;
  let index = 1;
  while (index < last && x > STATIONS[index][1]) index += 1;
  const [y0, x0] = STATIONS[index - 1];
  const [y1, x1] = STATIONS[index];
  return lerp(y0, y1, clamp((x - x0) / (x1 - x0)));
}

/** How far the ground stands open in a year: closed up to the eighteenth century, then wider and wider. */
export const openingOf = (year: number): number => clamp(0.5 * smooth(BREAK_YEAR, 1800, year) + 0.5 * clamp((year - 1740) / (LAST_YEAR - 1740)));

const ORDINAL = (value: number): string => {
  const rest = value % 10;
  const tail = value > 10 && value < 14 ? 'th' : rest === 1 ? 'st' : rest === 2 ? 'nd' : rest === 3 ? 'rd' : 'th';
  return `${value}${tail}`;
};
/** The lamp starts where the second century begins. */
export const centuryOf = (year: number): number => clamp(Math.floor((year - 1) / 100) + 1, 2, 20);
export const nameOfCentury = (year: number): string => `${ORDINAL(centuryOf(year))} century`;

/* ---------- the state of the picture ---------- */

/** Every quantity that moves between the steps. */
export interface Look {
  /** The far view: scale and shift. */
  zoom: number;
  shiftX: number;
  shiftY: number;
  far: number;
  near: number;
  hill: number;
  rooms: number;
  roots: number;
  relics: number;
  /** 1 while the year may open the ground. */
  rift: number;
  year: number;
  lamp: number;
  hole: number;
  /** The stone on its way from the wall (0) to the river (1). */
  drop: number;
  wall: number;
  person: number;
  grown: number;
  apart: number;
  band: number;
  water: number;
  fish: number;
  stone: number;
  whole: number;
  /** The gold that runs up the ladder when the way is open. */
  way: number;
  /** Balance and window in the observatory. */
  tools: number;
}

export type Course = Partial<Record<keyof Look, readonly [number, number]>>;

/** How long the change to each step takes, and which part of that time each movement gets. */
export const COURSES: readonly { long: number; parts: Course }[] = [
  { long: 1050, parts: {} },
  { long: 2500, parts: { shiftY: [0, 0.2], hill: [0, 0.2], rooms: [0, 0.2], roots: [0, 0.2], tools: [0, 0.2], lamp: [0.13, 0.2], rift: [0, 0.02], hole: [0, 0.1], drop: [0.1, 0.12], relics: [0, 0.15], year: [0.17, 0.95] } },
  { long: 1450, parts: { rift: [0, 0.35], lamp: [0, 0.2], shiftY: [0.05, 0.55], hole: [0.4, 0.55], drop: [0.5, 0.95], relics: [0.25, 0.7] } },
  { long: 1200, parts: { hole: [0, 0.15], drop: [0.15, 0.2], relics: [0, 0.2] } },
  { long: 1600, parts: { wall: [0, 0.35], person: [0, 0.18], grown: [0, 0.38], apart: [0.32, 0.55], band: [0.52, 1] } },
  { long: 1800, parts: { grown: [0, 0.26], person: [0.12, 0.3], band: [0, 0.1], apart: [0, 0.2], wall: [0, 0.3], water: [0, 0.38], fish: [0.14, 0.52], stone: [0.36, 0.68], whole: [0.5, 0.82], way: [0.76, 1] } },
];

export function looksOf(frame: Frame): Look[] {
  const { width: w, height: h, k } = frame;
  const near = nearOf(w, h);
  const zoom = (near.sill - near.top) / (74 * k);
  const [wx, wy] = windowOf(frame);
  const base: Look = {
    zoom: 1, shiftX: 0, shiftY: 0, far: 1, near: 0, hill: 1, rooms: 1, roots: 0.55, relics: 0, rift: 0, year: FIRST_YEAR, lamp: 0, hole: 0, drop: 0, wall: 1, person: 0, grown: 0, apart: 0, band: 0, water: 0, fish: 0, stone: 0, whole: 0, way: 0, tools: 1,
  };
  const close: Look = { ...base, zoom, shiftX: near.axis - wx * zoom, shiftY: (near.sill + near.top) / 2 - wy * zoom, far: 0, near: 1, person: 1 };
  return [
    base,
    { ...base, shiftY: 0.03 * h, hill: 0.72, rooms: 0.3, roots: 1, rift: 1, year: LAST_YEAR, lamp: 1, tools: 0 },
    { ...base, shiftY: -0.272 * h, rooms: 0.3, roots: 0.4, relics: 1, hole: 1, drop: 1 },
    close,
    { ...close, wall: 0.2, person: 0, grown: 1, apart: 1, band: 1 },
    { ...close, water: 1, fish: 1, stone: 1, whole: 1, way: 1 },
  ];
}

/* ---------- places ---------- */

export const churchLeft = (frame: Frame): number => 0.425 * frame.width - (CHURCH.wide / 2) * frame.k;

export function windowOf(frame: Frame): Pt {
  return [churchLeft(frame) + CHURCH.window[0] * frame.k, HILL * frame.height + CHURCH.window[1] * frame.k];
}

export function holeOf(frame: Frame): Pt {
  return [windowOf(frame)[0], HILL * frame.height + CHURCH.hole[1] * frame.k];
}

export const tiltOf = (look: Look): number => FULL_TILT * openingOf(look.year) * look.rift;

/** The large person: size, axis and height of the soles. */
export function grownOf(frame: Frame): { size: number; x: number; y: number } {
  const size = Math.min(0.9 * frame.height, 0.92 * frame.width);
  return { size, x: 0.61 * frame.width, y: 0.965 * frame.height };
}

/** The flask, its name and the last fold of the band share this axis. */
export function vesselOf(frame: Frame): { x: number; foot: number; height: number } {
  return { x: 0.885 * frame.width, foot: grownOf(frame).y, height: Math.min(0.134 * frame.height, 0.11 * frame.width) };
}

/** Where the three gold shapes lie in the gap of the ladder. */
export function rungsOf(gap: readonly [number, number]): { fish: number; stone: number; whole: number } {
  const [a, b] = gap;
  return { fish: lerp(a, b, 0.81), stone: lerp(a, b, 0.51), whole: lerp(a, b, 0.2) };
}

/* ---------- plates ---------- */

/** The plates of one frame size. Each is drawn when it is first needed. */
export class Art {
  private readonly made = new Map<string, unknown>();
  readonly near: Near;

  constructor(readonly frame: Frame) {
    this.near = nearOf(frame.width, frame.height);
  }

  private make<T>(key: string, build: () => T): T {
    if (!this.made.has(key)) this.made.set(key, build());
    return this.made.get(key) as T;
  }

  get sky(): Plate {
    return this.make('sky', () => sky(this.frame));
  }

  get ground(): Plate {
    return this.make('ground', () => ground(this.frame));
  }

  get relics(): Plate {
    return this.make('relics', () => relics(this.frame));
  }

  /** The three places on the river. */
  get rooms(): Plate {
    const { width: w, height: h, k, weight, narrow } = this.frame;
    return this.make('rooms', () => {
      const plate = new Plate();
      plate.add(cave(k, weight), 0.135 * w, RIVER * h);
      plate.add(workshop(k, weight, narrow), 0.47 * w, (RIVER - 0.032) * h);
      return plate;
    });
  }

  get observatory(): Plate {
    const { width: w, height: h, k, weight } = this.frame;
    return this.make('observatory', () => {
      return new Plate().add(observatory(k, weight), 0.872 * w, VALLEY * h);
    });
  }

  get tools(): Plate {
    const { width: w, height: h, k, weight } = this.frame;
    return this.make('tools', () => new Plate().add(balance(k * 0.9, weight), 0.872 * w + 44 * k, VALLEY * h));
  }

  /** Everything that lifts when the ground splits: the thin layer with church, temple and trees. */
  get hill(): Plate {
    const { width: w, height: h, k, weight } = this.frame;
    return this.make('hill', () => {
      const plate = crust(this.frame);
      const y = HILL * h;
      plate.add(temple(k, weight), 0.09 * w, y);
      plate.add(cypress(k, weight, 74, 3), 0.177 * w, y);
      plate.add(cypress(k, weight, 56, 5), 0.198 * w, y);
      plate.add(oak(k, weight, 84, 4), 0.645 * w, y + k);
      plate.add(church(k, weight), churchLeft(this.frame), y);
      return plate;
    });
  }

  get roots(): Root[] {
    return this.make('roots', () => rootsOf(this.frame));
  }

  get river(): River {
    return this.make('river', () => riverOf(this.frame));
  }

  get bearerSize(): number {
    return clamp(this.frame.height * 0.105, 31, 66);
  }

  get trackY(): number {
    return this.frame.height - (this.frame.narrow ? 25 : 34);
  }

  /** The feet follow the rule. The lantern itself registers the year. */
  bearerAt(year: number): Pt {
    return [placeOfYear(year) * this.frame.width - (LAMP[0] * this.bearerSize) / HEADS, this.trackY];
  }

  /** Leave a clear strip below the bed of the river for the walk. */
  get walkTop(): number {
    return this.trackY - this.bearerSize * 1.1 - 3;
  }

  landscapeScale(lamp: number): number {
    return lerp(1, (this.walkTop - 3) / (0.95 * this.frame.height), lamp);
  }

  get bearer(): Plate {
    return this.make('bearer', () => bearer(this.bearerSize, this.frame.weight));
  }

  /** Size of the stone in the far view. */
  get stoneSize(): readonly [number, number] {
    const k = Math.max(this.frame.k, 0.62);
    return [46 * k, 29 * k];
  }

  get recess(): Plate {
    return this.make('recess', () => stone(...this.stoneSize, this.frame.weight, true));
  }

  get looseStone(): Plate {
    return this.make('loose', () => stone(...this.stoneSize, this.frame.weight));
  }

  get wall(): ReturnType<typeof nearWall> & { ground: Plate } {
    const { width, height, weight } = this.frame;
    return this.make('wall', () => ({ ...nearWall(width, height, weight), ground: nearGround(width, height, weight) }));
  }

  get ladder(): ReturnType<typeof ladder> {
    return this.make('ladder', () => ladder(this.near, this.frame.weight));
  }

  get personSize(): number {
    return 0.292 * this.frame.height;
  }

  /** The person of today stands beside the ladder and holds its rail. */
  get person(): Plate {
    return this.make('person', () => today(this.personSize, this.frame.weight, 1.05));
  }

  get personAt(): Pt {
    const { axis, rail, ground: y } = this.near;
    return [axis + rail + (2.05 * this.personSize) / 7.5, y];
  }

  get outer(): Plate {
    return this.make('outer', () => outerHalf(grownOf(this.frame).size, this.frame.weight));
  }

  get inner(): Plate {
    return this.make('inner', () => innerHalf(grownOf(this.frame).size, this.frame.weight));
  }

  get vessel(): Plate {
    return this.make('vessel', () => vessel(vesselOf(this.frame).height, this.frame.weight));
  }

  /** The fish in the dark water of the unconscious half. */
  get sleeper(): Plate {
    const { weight, narrow } = this.frame;
    const length = (1.5 * grownOf(this.frame).size) / 7.5;
    return this.make('sleeper', () => fish({ length, height: length * 0.145, scale: narrow ? 4.2 : 6.6, weight: weight * 0.8 }).plate);
  }

  get fishSize(): number {
    return 3.28 * this.near.rail;
  }

  /** The tail just clears the hand on the right rail. */
  get fishCentre(): number {
    return this.near.axis - 0.09 * this.fishSize;
  }

  get fish(): Plate {
    const { weight, narrow } = this.frame;
    const length = this.fishSize;
    return this.make('fish', () => fish({
      length, height: length * 0.158, scale: narrow ? 3.6 : 6.2, weight,
      spine: [[0, -0.02], [0.35, 0], [0.7, 0.014], [1, 0.055]],
    }).plate);
  }

  get stone(): Plate {
    const { rail } = this.near;
    return this.make('stone', () => {
      const block = stone(rail * 1.44, rail, this.frame.weight);
      const [left, , right] = block.bounds();
      return new Plate().add(block, -(left + right) / 2, 0);
    });
  }

  get whole(): Plate {
    return this.make('whole', () => whole(this.near.rail * 0.74, this.frame.weight));
  }
}
