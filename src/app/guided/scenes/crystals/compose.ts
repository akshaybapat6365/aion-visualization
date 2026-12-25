/* The composition: where the chain hangs in each step, what it carries, and the plates that the picture is made of. */

import type { Box } from '../../sceneKit';
import { CLOSED, STRAIGHT, pointsOf } from './chain';
import { Plate, chance, clamp, curve, lerp, mixPt, smooth } from './engrave';
import type { Pt } from './engrave';
import { alchemist, anthropos, jethro, miriam, monk, mortal, moses, praying, scientist, zipporah } from './people';
import { coiled, uroboros } from './snake';
import type { Ring } from './snake';
import { KINDS, cornerOf } from './solid';
import type { Corner, Solid } from './solid';
import { ELEMENTS, ball, board, darkMaker, element, furnace, rays, spaceTime } from './things';

export const STEP_COUNT = 6;
export const PULL_STEP = 3;
export const AGES_STEP = 4;
export const LIGHT_STEP = 5;
/** Rounds after which the figure in the middle stands in full light. */
export const ROUNDS = 4;

const DEG = Math.PI / 180;
/** The crystals that hang turn a little to both sides, by this angle. */
export const SWAY = 0.045;

export interface Frame {
  width: number;
  height: number;
  narrow: boolean;
  /** Little room for words: most names stand without their explanation. */
  brief: boolean;
  weight: number;
  /** Middle, inner radius and half thickness of the closed ring. */
  middle: Pt;
  /** Highest place of the chain in the step in which it is pulled, and the room under it. */
  peak: Pt;
  span: number;
}

export function frameOf(width: number, height: number): Frame {
  const narrow = width < 560;
  return {
    width,
    height,
    narrow,
    brief: width < 700,
    weight: narrow ? 0.72 : width < 760 ? 0.9 : 1.05,
    middle: [width / 2, (narrow ? 0.505 : 0.5) * height],
    peak: [(narrow ? 0.57 : 0.56) * width, (narrow ? 0.09 : 0.085) * height],
    span: 0.84 * height,
  };
}

/** Every quantity that moves between the steps. Groups run from 0 (absent) to 1 (there). */
export interface Look {
  x: number;
  y: number;
  /** Length of one crystal. */
  len: number;
  /** Directions of the four links. */
  t0: number;
  t1: number;
  t2: number;
  t3: number;
  /** Growth of the second, third and fourth crystal. */
  g1: number;
  g2: number;
  g3: number;
  /** Distance of the corners from the axis, in parts of the length. */
  slim: number;
  yaw: number;
  /** Further turn of the third crystal, so that its streams fall clear of the names. */
  twist: number;
  tilt: number;
  /** Length of the arms, in parts of the distance of a corner. */
  reach: number;
  peopleSize: number;
  coilSize: number;
  thingSize: number;
  tone0: number;
  tone1: number;
  tone2: number;
  tone3: number;
  ringSize: number;
  crown: number;
  people: number;
  shades: number;
  god: number;
  man: number;
  coil: number;
  rivers: number;
  elements: number;
  tension: number;
  ball: number;
  snake: number;
  ages: number;
  self: number;
}

/** Groups come late in a change and go early. */
export const GROUPS = ['people', 'shades', 'god', 'man', 'coil', 'rivers', 'elements', 'tension', 'ball', 'ages', 'self'] as const;

export function looksOf(frame: Frame): Look[] {
  const { width: w, height: h, narrow } = frame;
  const base: Look = {
    x: 0.5 * w,
    y: (narrow ? 0.232 : 0.215) * h,
    len: (narrow ? 0.534 : 0.555) * h,
    t0: STRAIGHT[0],
    t1: STRAIGHT[1],
    t2: STRAIGHT[2],
    t3: STRAIGHT[3],
    g1: 0,
    g2: 0,
    g3: 0,
    slim: 0.455,
    yaw: 19 * DEG,
    twist: 0,
    tilt: 0.235,
    reach: narrow ? 2.02 : 1.96,
    peopleSize: (narrow ? 0.228 : 0.24) * h,
    coilSize: 0.2 * h,
    thingSize: 0.1 * h,
    tone0: 1,
    tone1: 0.12,
    tone2: 0.7,
    tone3: 0.7,
    ringSize: 0.365 * h,
    crown: 1,
    people: 1,
    shades: 0,
    god: 1,
    man: 1,
    coil: 0,
    rivers: 0,
    elements: 0,
    tension: 0,
    ball: 0,
    snake: 0,
    ages: 0,
    self: 0,
  };
  const both: Look = {
    ...base,
    y: (narrow ? 0.068 : 0.05) * h,
    len: (narrow ? 0.418 : 0.425) * h,
    g1: 1,
    slim: 0.42,
    yaw: 24 * DEG,
    tilt: 0.19,
    reach: narrow ? 2.35 : 2.1,
    peopleSize: 0.153 * h,
    coilSize: (narrow ? 0.2 : 0.205) * h,
    shades: 1,
    god: 0,
    man: 0,
    coil: 1,
  };
  const chain: Look = {
    ...both,
    y: 0.058 * h,
    len: 0.2185 * h,
    g2: 1,
    g3: 1,
    slim: 0.44,
    yaw: 19 * DEG,
    twist: 8 * DEG,
    tilt: 0.21,
    reach: narrow ? 2.3 : 2.45,
    peopleSize: 0.093 * h,
    coilSize: 0.125 * h,
    thingSize: 0.088 * h,
    rivers: 1,
    elements: 1,
    tension: 1,
    ball: 1,
    tone1: 0.2,
  };
  const ring = (size: number): Look => ({
    ...chain,
    x: frame.middle[0],
    y: frame.middle[1] - size,
    len: size * Math.SQRT2,
    t0: CLOSED[0],
    t1: CLOSED[1],
    t2: CLOSED[2],
    t3: CLOSED[3],
    ringSize: size,
    slim: 0.26,
    yaw: 30 * DEG,
    twist: 0,
    tilt: 0.24,
    reach: 1,
    people: 0,
    shades: 0,
    coil: 0,
    rivers: 0,
    elements: 0,
    tension: 0,
    crown: 0,
    tone0: 1,
    tone1: 0.35,
    tone2: 0.8,
    tone3: 0.8,
    snake: 1,
  });
  return [
    base,
    both,
    chain,
    ring((narrow ? 0.352 : 0.362) * h),
    { ...ring((narrow ? 0.3 : 0.325) * h), ages: 1 },
    { ...ring((narrow ? 0.352 : 0.362) * h), self: 1 },
  ];
}

export const turnsIn = (look: Look): number[] => [look.t0, look.t1, look.t2, look.t3];

export function chainOf(look: Look): Pt[] {
  return pointsOf([look.x, look.y], look.len, turnsIn(look), [1, look.g1, look.g2, look.g3]);
}

/** The four crystals of a chain. */
export function solidsOf(frame: Frame, look: Look, points: readonly Pt[], yaw: readonly number[]): Solid[] {
  const grow = [1, look.g1, look.g2, look.g3];
  return KINDS.map((kind, index) => ({
    kind,
    from: points[index],
    to: points[index + 1],
    radius: look.len * grow[index] * look.slim,
    yaw: yaw[index] + (index === 2 ? look.twist : 0),
    tilt: look.tilt,
    weight: frame.weight,
  }));
}

/** Who stands at which corner. Every side of the square joins a man and a woman. */
export const FAMILY = ['moses', 'zipporah', 'jethro', 'miriam'] as const;
export type Member = (typeof FAMILY)[number];
const DRAW = { moses, zipporah, jethro, miriam } as const;

export const AGES = [
  { key: 'gnostics', name: 'Gnostics and early Christians', draw: praying },
  { key: 'eleventh', name: 'eleventh century', draw: monk },
  { key: 'alchemists', name: 'alchemists, first science', draw: alchemist },
  { key: 'matter', name: 'materialism', draw: scientist },
] as const;

/** Where the board of a corner is. The arm that points away from the eye is a little longer, so that the crystal does not hide what it carries. */
export function standOf(solid: Solid, index: number, reach: number): Corner {
  const { near } = cornerOf(solid, index);
  const stand = cornerOf(solid, index, lerp(1, 1.5, smooth(0.55, 1, -near) * clamp(reach - 1)) * reach);
  if ((index === 0 || index === 2) && (solid.kind === 'clear' || solid.kind === 'dark')) {
    /* Leave room for the staff and the censer between the rim and the outer figures. */
    const rim = cornerOf(solid, index + 1).at;
    const far = cornerOf(solid, index + 1, reach).at;
    const across = index === 0 ? 0.43 : 0.29;
    /* The reflected censer and cap hang just above Miriam's arm. */
    const lift = index === 2 && solid.kind === 'dark' ? solid.radius * 0.47 : 0;
    stand.at = mixPt(stand.at, [lerp(rim[0], far[0], across), stand.at[1] - lift], smooth(1, 1.95, reach));
  }
  if (solid.kind === 'stone') {
    /* Separate the foot of the wave from the ridge of the nearer rock. */
    const r = solid.radius * clamp(reach - 1);
    if (index === 0) stand.at = [stand.at[0] + r * 0.69, stand.at[1] + r * 0.25];
    if (index === 1) stand.at = [stand.at[0] + r * 0.23, stand.at[1] - r * 0.13];
  }
  return stand;
}

/** The board of a corner and the size of the figure on it: whoever is nearer to the eye is a little larger. */
export function postOf(solid: Solid, index: number, reach: number, spread = 0): { stand: Corner; scale: number } {
  const stand = standOf(solid, index, reach);
  const { near, at } = cornerOf(solid, index);
  if (spread && (solid.kind === 'clear' || solid.kind === 'dark')) {
    /* In the long chain the small figures flank the facets in two pairs.
       Reflect their perches across the joint to leave room for the serpent. */
    const [cx, cy] = mixPt(solid.from, solid.to, 0.5);
    const side = Math.sign(at[0] - cx);
    const up = solid.kind === 'clear' ? 1 : -1;
    stand.at = mixPt(stand.at, [
      cx + (at[0] - cx) * 2 + side * solid.radius * 1.08,
      cy + up * (solid.radius * 0.32 + (at[1] - cy) * 0.86),
    ], spread);
  }
  return { stand, scale: lerp(0.93, 1.07, (near + 1) / 2) };
}

/* The far rivers run along the horizon, the near pair turn down outside the elements. */
const COURSES: readonly Pt[][] = [
  [[0.24, 0.673], [0.313, 0.684], [0.358, 0.716], [0.326, 0.752], [0.348, 0.782], [0.414, 0.793]],
  [[0.282, 0.608], [0.375, 0.60], [0.428, 0.618], [0.403, 0.651], [0.428, 0.669], [0.475, 0.67]],
  [[0.238, 0.573], [0.322, 0.57], [0.385, 0.587], [0.364, 0.618], [0.408, 0.638], [0.476, 0.64]],
  [[0.307, 0.661], [0.357, 0.677], [0.371, 0.7], [0.323, 0.741], [0.349, 0.766], [0.415, 0.773]],
];

/** Each stream leaves its own arm, then settles into a shallow winding bed. */
export function riverOf(frame: Frame, index: number, [x, y]: Pt): Pt[] {
  const { width: w, height: h } = frame;
  const side = index < 2 ? 1 : -1;
  const bed = COURSES[index].map(([u, v]) => [w / 2 + side * u * h, v * h] as Pt);
  return curve([[x, y], [x + side * 0.045 * h, y - 0.01 * h], ...bed], false, frame.narrow ? 8 : 13);
}

/** In perspective the banks draw together on each bend and open out on the flats. */
export function strandOf(frame: Frame, bed: readonly Pt[], k: number): Pt[] {
  return bed.map(([x, y], i) => {
    const t = i / (bed.length - 1);
    const a = bed[Math.max(0, i - 1)];
    const b = bed[Math.min(bed.length - 1, i + 1)];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const breadth = 0.009 + 0.009 * smooth(0.12, 0.36, t) + 0.004 * Math.sin(6 * Math.PI * t);
    const offset = (frame.height * breadth * k) / (Math.hypot(dx, dy) || 1);
    return [x - dy * offset, y + dx * offset];
  });
}

export const labelSizeOf = (frame: Frame): number => (frame.narrow ? 13 : frame.width < 760 ? 14 : 15);
/** Room between two lines of a label. */
export const rowOf = (size: number): number => size + 3;

/** Places of the four ages at the corners of the picture, clockwise from the upper right, with room for their names. */
export function ageSpot(art: Art, index: number): Pt {
  const { width: w, height: h, narrow } = art.frame;
  const size = labelSizeOf(art.frame);
  const label = size + (narrow ? 6 : 12);
  const lines = index === 0 ? 2 : 1;
  const x = narrow ? 34 : 0.118 * w;
  const y = index === 0 || index === 3 ? label + (lines - 1) * rowOf(size) + art.age(index).size * 1.13 + (narrow ? 4 : 10) : h - label - (narrow ? 5 : 12);
  return [index < 2 ? w - x : x, y];
}

/** Origin of the three axes beside the man of science. */
export function axesSpot(art: Art): Pt {
  const [x] = ageSpot(art, 3);
  const { height, narrow } = art.frame;
  return [x + height * 0.17 + (narrow ? 6 : 0), art.axes.size + (narrow ? 38 : 55)];
}

/** The plates of one frame size. Each is drawn when it is first needed. */
export class Art {
  private readonly made = new Map<string, unknown>();

  constructor(readonly frame: Frame) {}

  private make<T>(key: string, build: () => T): T {
    if (!this.made.has(key)) this.made.set(key, build());
    return this.made.get(key) as T;
  }

  /** One member of the family at a given height. */
  member(name: Member, size: number): Plate {
    const tall = Math.round(size);
    return this.make(`${name}-${tall}`, () => DRAW[name](tall, this.frame.weight * (tall < 70 && !this.frame.narrow ? 0.72 : 0.92)));
  }

  /** The heavenly man on the top point, with rays round his head. */
  get god(): { plate: Plate; size: number } {
    const { height, weight, narrow } = this.frame;
    const size = (narrow ? 0.172 : 0.162) * height;
    return this.make('god', () => {
      const plate = new Plate();
      plate.add(rays(size * 0.2, size * 0.33, narrow ? 28 : 44, weight * 1.05), 0, -size * 0.955);
      plate.add(anthropos(size, weight * 0.9));
      return { plate, size };
    });
  }

  get jointRadius(): number { return this.frame.narrow ? 2.6 : 4; }

  get man(): { plate: Plate; size: number } {
    const { height, weight } = this.frame;
    const size = 0.174 * height;
    return this.make('man', () => ({ plate: mortal(size, weight * 0.92), size: size + this.jointRadius - weight * 0.55 }));
  }

  get board(): { plate: Plate; r: number } {
    const { weight, narrow } = this.frame;
    const r = narrow ? 11 : 24;
    return this.make('board', () => ({ plate: board(r, weight), r }));
  }

  /** The ground under the ordinary man. */
  get ground(): Plate {
    const { width, weight, narrow } = this.frame;
    return this.make('ground', () => {
      const plate = new Plate();
      const random = chance(12);
      const rows = narrow ? 4 : 5;
      for (let row = 0; row < rows; row += 1) {
        const parts = 2 + row;
        for (let part = 0; part < parts; part += 1) {
          const reach = width * lerp(0.44, 0.2, row / rows);
          const x0 = lerp(-reach, reach, (part + 0.1 + 0.3 * random()) / parts);
          const x1 = lerp(-reach, reach, (part + 0.62 + 0.34 * random()) / parts);
          const y = row * (narrow ? 2.6 : 4.2);
          plate.cut([[x0, y], [lerp(x0, x1, 0.4), y + random() - 0.5], [x1, y]], weight * lerp(1.2, 0.6, row / rows), row ? 'shade' : 'line');
        }
      }
      return plate;
    });
  }

  coil(size: number): { back: Plate; front: Plate } {
    const { weight, narrow } = this.frame;
    const wide = Math.round(size);
    return this.make(`coil-${wide}`, () => coiled(wide, weight * (wide < 90 ? 0.72 : 0.9), wide < 60 ? 2.6 : narrow ? 3.6 : wide < 100 ? 3.6 : 5.6));
  }

  thing(index: number, size: number): Plate {
    const { weight } = this.frame;
    const tall = Math.round(size);
    return this.make(`thing-${index}-${tall}`, () => element(ELEMENTS[index], tall, weight * 0.9));
  }

  get ball(): { plate: Plate; r: number } {
    const { weight, narrow } = this.frame;
    const r = narrow ? 9.5 : 17;
    return this.make('ball', () => ({ plate: ball(r, weight), r }));
  }

  /** The great snake for a ring of the given size. */
  ring(size: number): Ring {
    const { weight, height, narrow } = this.frame;
    const half = (narrow ? 0.0215 : 0.0195) * height;
    const wide = Math.round(size);
    return this.make(`ring-${wide}`, () => uroboros(wide + half * 1.05, half, weight, narrow ? 4 : 7));
  }

  /** The four ages, one for each corner of the picture, with their size. */
  age(index: number): { plate: Plate; size: number } {
    const { height, weight, narrow } = this.frame;
    const size = (narrow ? 0.29 : 0.335) * height;
    return this.make(`age-${index}`, () => {
      const plate = new Plate();
      if (index === 1) plate.add(darkMaker(size * 1.2, weight), size * 0.24, 0, 1, 1, 0, { shade: 'shadow' });
      if (index === 2) plate.add(furnace(size * 0.62, weight * 0.85), size * 0.42, 0);
      plate.add(AGES[index].draw(size, weight * 0.95));
      return { plate, size };
    });
  }

  get axes(): { plate: Plate; size: number; apart: number } {
    const { height, weight } = this.frame;
    const size = 0.06 * height;
    const apart = Math.max(37, 1.9 * size);
    return this.make('axes', () => ({ plate: spaceTime(size, apart, weight), size, apart }));
  }

  /** The figure in the middle of the ring, and the rays that each round adds. */
  get self(): { plate: Plate; size: number } {
    const { height, weight, narrow } = this.frame;
    const size = (narrow ? 0.4 : 0.41) * height;
    return this.make('self', () => ({ plate: anthropos(size, weight), size }));
  }

  /** Rays keep clear of the words, which are given as boxes round the middle of the ring. */
  dawn(round: number, words: readonly Box[] = []): Plate {
    const { width, height, weight, narrow } = this.frame;
    return this.make(`dawn-${round}`, () => {
      const plate = new Plate();
      const random = chance(90 + round);
      const inner = (narrow ? 0.352 : 0.362) * height;
      const count = narrow ? 72 : 120;
      if (round < ROUNDS) {
        const from = inner * [0.3, 0.46, 0.64][round - 1];
        const to = inner * [0.44, 0.62, 0.86][round - 1];
        for (let ray = 0; ray < count; ray += 1) {
          if (ray % 2 !== round % 2) continue;
          const angle = (ray / count) * Math.PI * 2;
          const a = from * lerp(0.92, 1.05, random());
          const b = to * lerp(0.86, 1.04, random());
          plate.cut([[Math.sin(angle) * a, -Math.cos(angle) * a], [Math.sin(angle) * b, -Math.cos(angle) * b]], weight * 0.95, 'accent');
        }
        return plate;
      }
      const start = inner + (narrow ? 0.0215 : 0.0195) * height * 2.1 + (narrow ? 5 : 9);
      const far = Math.hypot(width, height) / 2;
      for (let ray = 0; ray < count * 1.5; ray += 1) {
        const angle = ((ray + 0.5) / (count * 1.5)) * Math.PI * 2;
        const a = start + (ray % 2 ? (narrow ? 7 : 14) : 0) + random() * 3;
        const b = lerp(a, far, ray % 6 === 0 ? 1 : lerp(0.18, 0.75, random()));
        /* follow the ray outward and lift the burin wherever a word stands */
        let run: Pt[] = [];
        const parts = Math.max(4, Math.round((b - a) / 5));
        const flush = (): void => {
          const full = parts;
          if (run.length > 2) {
            const first = Math.round((Math.hypot(run[0][0], run[0][1]) - a) / ((b - a) / parts));
            plate.cut(run, (t) => weight * (ray % 2 ? 0.75 : 1.15) * (1 - (0.75 * (first + t * run.length)) / full), 'accent');
          }
          run = [];
        };
        for (let part = 0; part <= parts; part += 1) {
          const r = lerp(a, b, part / parts);
          const x = Math.sin(angle) * r;
          const y = -Math.cos(angle) * r;
          if (words.some((box) => x > box.x0 && x < box.x1 && y > box.y0 && y < box.y1)) flush();
          else run.push([x, y]);
        }
        flush();
      }
      return plate;
    });
  }
}
