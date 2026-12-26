/* The composition: where everything stands in each step, and the plates that the picture is made of. */

import { Body, Plate, chance, curve, lerp, mixPt, place, smooth } from './engrave';
import type { Pt } from './engrave';
import { fish, minnow } from './fish';
import type { FishDrawing } from './fish';
import { lamb, lambShadow, ram } from './flock';
import { fallen, shepherd, victor } from './people';
import { fishStars, polar, ring, skyRam, star } from './sky';
import { STORY_DRAWINGS } from './stories';
import { cup, dragon, island, leviathan, rope, wave } from './things';

export const STEP_COUNT = 6;
export const TIE_STEP = 4;
/** Below this width the six names form a key at the foot of the picture. */
export const ROOM_FOR_NAMES = 740;
/** Height of that key. */
export const KEY_ROOM = 49;

export interface Thread {
  key: string;
  name: string;
  /** What the visitor sees, in words. */
  text: string;
  /** The same in few words, for the moment when all six have been tried. */
  brief: string;
  /** Fish of the sky and place on it from which the thread hangs. */
  from: readonly ['mother' | 'son', number, number];
}

export const THREADS: readonly Thread[] = [
  { key: 'cross', name: 'cross', text: 'Above, the two Fishes lie at right angles. Below, Christ dies on the cross.', brief: 'Right angles above, the cross below.', from: ['mother', 0.34, 1] },
  { key: 'against', name: 'Christ and Antichrist', text: 'Above, one Fish stands and one lies. Below, Christ and his dark opposite.', brief: 'One stands, one lies: Christ and his rival.', from: ['mother', 1, 0] },
  { key: 'virgin', name: 'son of a virgin', text: 'Above, the small Fish is the son of a goddess. Below, Mary holds her child.', brief: 'A goddess with her son, Mary with hers.', from: ['mother', 0.62, -1] },
  { key: 'mourning', name: 'mother and son', text: 'Above, a cord ties mother and son. Below, the mother mourns her dead son.', brief: 'One cord ties the Fishes, Mary mourns her son.', from: ['son', 0.96, 1] },
  { key: 'danger', name: 'danger at birth', text: 'Above, the dragon of Revelation 12 hunts the child. Below, Herod’s soldier does.', brief: 'A dragon hunts the child, Herod’s soldier too.', from: ['son', 0.56, 1] },
  { key: 'healer', name: 'healer', text: 'Above, a fish that cures the blind, as in Tobit. Below, Christ heals a blind man.', brief: 'Tobit’s fish cures the blind, Christ does too.', from: ['son', 0.2, 1] },
];

/** Every quantity that moves between the steps. Values for groups run from 0 (absent) to 1 (there). */
export interface Look {
  rise: number;
  turn: number;
  ramTone: number;
  motherX: number;
  motherY: number;
  motherTurn: number;
  motherSize: number;
  motherTone: number;
  sonX: number;
  sonY: number;
  sonTurn: number;
  sonSize: number;
  sonTone: number;
  heroX: number;
  heroY: number;
  heroSize: number;
  heroTurn: number;
  heroTone: number;
  hero: number;
  split: number;
  open: number;
  horizon: number;
  front: number;
  seaTone: number;
  land: number;
  ages: number;
  shepherds: number;
  light: number;
  lamb: number;
  kings: number;
  once: number;
  threads: number;
  deep: number;
  ropes: number;
}

/** Groups are cut line by line when they come and fade when they go. */
export const GROUPS = ['ages', 'shepherds', 'light', 'lamb', 'kings', 'once', 'deep', 'ropes'] as const;
export type Group = (typeof GROUPS)[number];

export interface Frame {
  width: number;
  height: number;
  narrow: boolean;
  /** Line weight. */
  weight: number;
  /** Radius, half height and centre of the band of sky. */
  radius: number;
  half: number;
  centre: Pt;
  ground: number;
}

export function frameOf(width: number, height: number): Frame {
  const narrow = width < 560;
  const radius = 1.15 * width;
  const half = 0.165 * height;
  return {
    width,
    height,
    narrow,
    weight: narrow ? 0.72 : width < 760 ? 0.9 : 1.05,
    radius,
    half,
    centre: [width / 2, 0.185 * height + radius],
    ground: 0.862 * height,
  };
}

/** Height of the lower rim of the band above a place x. */
export function rimAt(frame: Frame, x: number, rise: number): number {
  const inner = frame.radius - frame.half;
  const dx = x - frame.centre[0];
  return frame.centre[1] - rise - Math.sqrt(Math.max(0, inner * inner - dx * dx));
}

const DEG = Math.PI / 180;

export function looksOf(frame: Frame): Look[] {
  const { width: w, height: h } = frame;
  /* sizes that must fit into the band follow its height as well as the width of the frame */
  const unit = Math.min(w, h * 1.4);
  const base: Look = {
    rise: 0,
    turn: 0,
    ramTone: 1,
    motherX: 0.655 * w,
    motherY: 0.2 * h,
    motherTurn: 62 * DEG,
    motherSize: 0.225 * unit,
    motherTone: 1,
    sonX: 0.855 * w,
    sonY: 0.285 * h,
    sonTurn: 18 * DEG,
    sonSize: 0.2 * unit,
    sonTone: 1,
    heroX: 0.5 * w,
    heroY: frame.ground - 0.249 * h,
    heroSize: 0.235 * unit,
    heroTurn: 0,
    heroTone: 2,
    hero: 1,
    split: 0,
    open: 0,
    horizon: 0.832 * h,
    front: 1.0 * h,
    seaTone: 0.45,
    land: 1,
    ages: 1,
    shepherds: 1,
    light: 0,
    lamb: 0,
    kings: 0,
    once: 0,
    threads: 0,
    deep: 0,
    ropes: 0,
  };
  const away: Partial<Look> = {
    rise: 0.1 * h,
    turn: -5 * DEG,
    ramTone: 0,
    motherTone: 0,
    sonTone: 0,
    motherX: 0.62 * w,
    motherY: 0.1 * h,
    sonX: 0.83 * w,
    sonY: 0.17 * h,
    hero: 0,
    heroY: 0.95 * h,
    ages: 0,
    shepherds: 0,
  };
  const near: Partial<Look> = {
    turn: -30 * DEG,
    ramTone: 0,
    land: 0,
    ages: 0,
    shepherds: 0,
    motherX: 0.5 * w - 0.05 * unit,
    motherY: 0.133 * h,
    motherTurn: -3 * DEG,
    motherSize: 0.315 * unit,
    sonX: 0.5 * w + 0.045 * unit,
    sonY: 0.254 * h,
    sonTurn: -3 * DEG,
    sonSize: 0.262 * unit,
    once: 1,
    heroY: 0.655 * h,
    heroSize: 0.58 * unit,
    split: 1,
    horizon: 0.86 * h,
  };
  /* above the key the fish grows only as far as the numbers over its back stay clear of the sky */
  const keyed = w < ROOM_FOR_NAMES;
  const tiedSize = keyed ? Math.min(0.53 * unit, (0.676 * h - KEY_ROOM - 39) / 0.534) : 0.53 * unit;
  const tied: Partial<Look> = {
    turn: -30 * DEG,
    ramTone: 0,
    land: 0,
    ages: 0,
    shepherds: 0,
    rise: 0.026 * h,
    motherX: 0.5 * w - 0.262 * unit,
    motherY: 0.158 * h,
    motherTurn: 90 * DEG,
    motherSize: 0.2 * unit,
    sonX: 0.5 * w + 0.222 * unit,
    sonY: 0.152 * h,
    sonTurn: 2 * DEG,
    sonSize: 0.215 * unit,
    heroY: keyed ? Math.min(0.684 * h, h - KEY_ROOM - 5 - 0.264 * tiedSize) : 0.684 * h,
    heroSize: tiedSize,
    open: 1,
    threads: 1,
    horizon: keyed ? Math.min(0.876 * h, h - KEY_ROOM - 10) : 0.876 * h,
  };
  return [
    base,
    { ...base, ...away, light: 1, lamb: 1 },
    { ...base, ...away, kings: 1, horizon: 0.82 * h },
    { ...base, ...near },
    { ...base, ...tied },
    {
      ...base,
      ...tied,
      rise: (frame.narrow ? 0.119 : 0.099) * h,
      motherY: 0.107 * h,
      sonY: 0.107 * h,
      motherTone: 0,
      sonTone: 0,
      open: 0,
      heroY: 0.445 * h,
      heroSize: Math.min(0.372 * unit, (frame.narrow ? 0.46 : 0.51) * h),
      horizon: 0.625 * h,
      front: 0.675 * h,
      seaTone: 1,
      deep: 1,
      ropes: 1,
    },
  ];
}

/** Moves a point of a drawing that is centred, scaled, mirrored and turned. */
export interface Pose {
  x: number;
  y: number;
  scale: number;
  turn: number;
  mirror: boolean;
}

export function posed([px, py]: Pt, centreX: number, pose: Pose): Pt {
  const x = (px - centreX) * pose.scale * (pose.mirror ? -1 : 1);
  const y = py * pose.scale;
  const cos = Math.cos(pose.turn);
  const sin = Math.sin(pose.turn);
  return [pose.x + x * cos - y * sin, pose.y + x * sin + y * cos];
}

/** The plates of one frame size. Each is drawn when it is first needed. */
export class Art {
  private readonly made = new Map<string, unknown>();
  readonly unit: number;

  constructor(readonly frame: Frame) {
    this.unit = Math.min(frame.width, frame.height * 1.4);
  }

  private make<T>(key: string, build: () => T): T {
    if (!this.made.has(key)) this.made.set(key, build());
    return this.made.get(key) as T;
  }

  get ring(): Plate {
    const { radius, half, weight, narrow } = this.frame;
    return this.make('ring', () => ring({ radius, half, from: -0.8, to: 1.02, weight, small: narrow }));
  }

  get ages(): { ram: Plate; fishes: Plate; both: Plate } {
    const { radius, half, weight, narrow } = this.frame;
    return this.make('ages', () => {
      const inner = radius - half;
      const span = (from: number, to: number, drop: number, wide: number): Plate => {
        const plate = new Plate();
        const r = inner - drop;
        plate.cut(Array.from({ length: 50 }, (_, index) => polar(lerp(from, to, index / 49), r)), () => wide);
        const cap = narrow ? 3 : 5;
        for (const end of [from, to]) plate.cut([polar(end, r - cap), polar(end, r + cap)], () => wide);
        return plate;
      };
      const [a, b] = narrow ? [6, 11] : [11, 20];
      const both = new Plate();
      const marks = narrow ? 11 : 17;
      for (let mark = 0; mark <= marks; mark += 1) {
        const angle = lerp(-0.075, 0.075, mark / marks);
        both.cut([polar(angle, inner - a - 1), polar(angle, inner - b + 1)], () => weight * 0.8);
      }
      return { ram: span(-0.43, 0.075, a, weight * 1.7), fishes: span(-0.075, 0.43, b, weight * 1.7), both };
    });
  }

  get ram(): Plate {
    const { weight, narrow } = this.frame;
    return this.make('ram', () => skyRam(0.168 * this.unit, weight * 0.92, narrow ? 4.6 : 8.4));
  }

  private skyFish(key: string, length: number, full: number): FishDrawing & { stars: Plate } {
    const { weight, narrow } = this.frame;
    return this.make(key, () => {
      const drawing = fish({
        length,
        height: length * full,
        scale: narrow ? 4.8 : 8.6,
        weight: weight * 0.88,
        fins: 1.2,
        spine: [[0, 0.015], [0.28, -0.03], [0.6, 0.02], [1, -0.05]],
      });
      return { ...drawing, stars: fishStars(drawing.body, narrow ? 2.6 : 4.6) };
    });
  }

  get mother(): FishDrawing & { stars: Plate } {
    return this.skyFish('mother', 0.25 * this.unit, 0.165);
  }

  get son(): FishDrawing & { stars: Plate } {
    return this.skyFish('son', 0.225 * this.unit, 0.142);
  }

  /** The Christian fish, once for the small and once for the large view. */
  hero(large: boolean): FishDrawing {
    const { weight, narrow } = this.frame;
    const length = (large ? 0.53 : 0.235) * this.unit;
    return this.make(large ? 'hero' : 'hero-small', () =>
      fish({ length, height: length * 0.187, scale: large ? (narrow ? 7 : 13.5) : narrow ? 4.4 : 7.6, weight: weight * (large ? 1.1 : 0.85), sign: true }),
    );
  }

  /** The outline of the one fish that mother and son once were. */
  get once(): Plate {
    const { weight } = this.frame;
    return this.make('once', () => {
      const plate = new Plate();
      const long = (this.frame.width < 760 ? 0.625 : 0.66) * this.unit;
      const high = 0.147 * this.frame.height;
      for (const side of [-1, 1]) {
        plate.cut(curve(([[-0.5, 0], [-0.4, 0.55], [-0.2, 0.94], [0.02, 0.98], [0.23, 0.68], [0.4, 0], [0.5, -0.56]] as const).map(([x, y]) => [x * long, y * side * high] as Pt), false, 14), () => weight * 1.15);
      }
      return plate;
    });
  }

  get dragon(): Plate {
    return this.make('dragon', () => {
      const { weight, narrow } = this.frame;
      const long = 0.262 * this.unit;
      const plate = dragon(long, weight * 0.9);
      for (const [x, y] of [[0.2, 0.07], [0.42, -0.1], [0.66, 0.09], [0.86, -0.14]] as const) star(plate, [x * long, y * long], narrow ? 2.4 : 4);
      return plate;
    });
  }

  get island(): Plate {
    const { width, height, weight } = this.frame;
    return this.make('island', () => island(0.455 * width, 0.082 * height, weight * 0.92));
  }

  get shepherdSize(): number {
    return 0.392 * this.frame.height;
  }

  /** Distance of each shepherd from the middle. */
  get stand(): number {
    return 0.117 * this.unit + (2.32 * this.shepherdSize) / 7.5;
  }

  get shepherds(): { attis: Plate; christ: Plate; flock: Plate } {
    const { weight, narrow } = this.frame;
    return this.make('shepherds', () => ({
      attis: shepherd(this.shepherdSize, weight, 'attis', 1),
      christ: shepherd(this.shepherdSize, weight, 'christ', -1),
      flock: ram({ size: 0.118 * this.frame.height, weight: weight * 0.82, curl: narrow ? 4 : 7, pose: 'stand' }),
    }));
  }

  get lambSize(): number {
    return 0.272 * this.frame.height;
  }

  get lamb(): Plate {
    const { weight, narrow } = this.frame;
    return this.make('lamb', () => lamb({ size: this.lambSize, weight: weight * 1.05, curl: narrow ? 6 : 10.5 }));
  }

  get shadowSize(): number {
    return 0.282 * this.frame.height;
  }

  get wallFoot(): number {
    return this.frame.ground - 0.071 * this.frame.height;
  }

  /** Light falls across the wall from the left. */
  get light(): Plate {
    const { width: w, height: h, weight, narrow, ground } = this.frame;
    return this.make('light', () => {
      const plate = new Plate();
      const from: Pt = [-0.16 * w, 0.7 * h];
      const random = chance(3);
      const rays = narrow ? 148 : 204;
      for (let ray = 0; ray < rays; ray += 1) {
        const angle = lerp(-0.62, 0.24, (ray + 0.5) / rays);
        const wait = [0, 0.5, 0.2, 0.68][ray % 4];
        const start = 0.17 * w + wait * 0.62 * w + random() * 0.05 * w;
        const end = w * lerp(1.14, 1.3, random());
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const at = (r: number): Pt => [from[0] + cos * r, from[1] + sin * r];
        const reach = Math.min(end, sin > 0 ? (ground + 0.05 * h - from[1]) / sin : end, sin < 0 ? (from[1] + 0.02 * h) / -sin : end);
        if (reach <= start) continue;
        plate.cut([at(start), at(lerp(start, reach, 0.25)), at(lerp(start, reach, 0.6)), at(reach)], (t) => weight * lerp(0.95, 0.78, t) * Math.min(1, 0.2 + 8 * t) * Math.min(1, 0.1 + 9 * (1 - t)), 'line');
      }
      return plate;
    });
  }

  /** The floor recedes to the wall. One unbroken shadow covers the grass and waterlines as well as the light. */
  get shadow(): Plate {
    const { ground, weight, narrow } = this.frame;
    return this.make('shadow', () => {
      const plate = new Plate();
      const s = this.shadowSize;
      const x = this.shadowX;
      const y = this.wallFoot;
      const rise = ground - y;
      const a = this.lambX;
      const b = this.lambSize;
      const floor = curve([
        [a - 0.4 * b, ground], [a + 0.28 * b, ground - 0.39 * rise], [x - 0.75 * s, y],
        [x - 0.59 * s, y - 1], [x - 0.65 * s, y + rise * 0.12], [x - 0.34 * s, y],
        [x - 0.18 * s, y - 1], [x - 0.29 * s, y + rise * 0.16], [x + 0.3 * s, y],
        [x + 0.46 * s, y - 1], [x + 0.32 * s, y + rise * 0.14], [x + 0.71 * s, y],
        [x + 0.88 * s, y - 1],
      ]);
      const edge = curve([floor[floor.length - 1], [x + 0.58 * s, y + 0.25 * rise],
        [x + 0.13 * s, y + 0.52 * rise], [a + 0.61 * b, ground + 0.04 * b], [a - 0.2 * b, ground + 0.04 * b]]);
      plate.cover([...floor, ...edge]);
      plate.cut(edge, weight, 'shade');
      plate.add(lambShadow({ size: s, weight: weight * 0.43, curl: narrow ? 7 : 12 }), x, y);
      return plate;
    });
  }

  get lambX(): number {
    return 0.5 * this.frame.width - 0.225 * this.unit;
  }

  get shadowX(): number {
    return 0.5 * this.frame.width + 0.17 * this.unit;
  }

  get kings(): { fallen: Plate; victor: Plate; wave: Plate; size: number; left: number; right: number } {
    const { width: w, height: h, weight } = this.frame;
    return this.make('kings', () => ({
      size: 0.415 * h,
      left: 0.5 * w - 0.268 * this.unit,
      right: 0.5 * w + 0.288 * this.unit,
      fallen: fallen(0.415 * h, weight),
      victor: victor(0.415 * h, weight),
      wave: wave(0.33 * h, weight),
    }));
  }

  story(index: number): Plate {
    const { weight } = this.frame;
    return this.make(`story-${index}`, () => STORY_DRAWINGS[index](this.storySize, weight * 0.95));
  }

  get storySize(): number {
    return 0.53 * this.unit * 0.187 * 1.34;
  }

  get cupHeight(): number {
    return 0.245 * this.frame.height;
  }

  get cup(): Plate {
    return this.make('cup', () => cup(this.cupHeight, this.frame.weight));
  }

  /** The shoal: small fishes in loose rows, with their noses to the left. */
  get shoal(): { plate: Plate; long: number } {
    const { weight } = this.frame;
    return this.make('shoal', () => {
      const plate = new Plate();
      const random = chance(12);
      const long = 0.061 * this.unit;
      const rows: readonly (readonly [number, number])[] = [[-1.4, -1.0], [-0.2, -1.16], [0.95, -0.9], [-1.95, -0.28], [-0.75, -0.38], [0.45, -0.24], [-1.3, 0.42], [-0.1, 0.36], [0.92, 0.54]];
      for (const [column, row] of rows) {
        const x = column * long + (random() - 0.5) * long * 0.2;
        const y = row * long * 0.56 + (random() - 0.5) * long * 0.1;
        plate.add(minnow(long, weight * 0.9, Math.round(random() * 90) + 2), x, y, 1, 1, 0.1 * random() - 0.02);
      }
      return { plate, long };
    });
  }

  get leviathan(): { plate: Plate; body: Body } {
    return this.make('leviathan', () => leviathan(this.leviathanLong, this.frame.weight, this.frame.narrow ? 6 : 11.5));
  }

  get leviathanLong(): number {
    return 0.462 * this.unit;
  }

  /** Places in the sea of the last step. */
  get deep(): { cup: Pt; shoal: Pt; leviathan: Pt } {
    const { width: w, height: h } = this.frame;
    return {
      cup: [0.5 * w - 0.365 * this.unit, 0.938 * h],
      shoal: [0.5 * w - 0.12 * this.unit, 0.837 * h],
      leviathan: [0.5 * w + 0.056 * this.unit, 0.842 * h],
    };
  }

  /** The three ropes from the sea to the fish, each with a loop round its body. */
  ropes(pose: Pose): Plate[] {
    const { weight, narrow } = this.frame;
    return this.make('ropes', () => {
      const hero = this.hero(true);
      const middle = (0.53 * this.unit) / 2;
      const on = (u: number, v: number): Pt => posed(hero.body.at(u, v), middle, pose);
      const wide = narrow ? 5 : 8.5;
      const loop = (u: number): Pt[] => [on(u, 1), on(u + 0.028, 0.5), on(u + 0.036, 0), on(u + 0.028, -0.5), on(u, -1)];
      const { cup: c, shoal: s, leviathan: l } = this.deep;
      /* a rope under load runs straight; only the last bit bends round the body */
      const taut = (from: Pt, u: number): Plate => {
        const to = on(u, 1);
        return rope([from, mixPt(from, to, 0.3), mixPt(from, to, 0.62), mixPt(from, to, 0.93), ...loop(u)], wide, weight * 0.9);
      };
      /* Two crossing turns, with the second passing in front of the first. */
      const bind = (plate: Plate, knot: Pt, u: number): void => {
        const [tx, ty] = on(u, 1);
        const angle = Math.atan2(ty - knot[1], tx - knot[0]);
        for (const side of [1, -1]) {
          const turn = new Body(place([[0.12, -0.88], [0.05, -0.59], [0.43, 0], [0.94, 0.61], [0.88, 0.87]], knot[0], knot[1], wide, side * wide, angle), () => wide * 0.43, undefined, 24);
          plate.form(turn.outline(), weight * 0.85, weight * 1.45, 'accent');
          for (const t of [0.2, 0.46, 0.72]) {
            plate.cut([-1, -0.5, 0, 0.5, 1].map((v) => turn.at(t + v * 0.13 + (1 - v * v) * 0.07, v)), weight * 0.9, 'accent');
          }
        }
      };
      /* The back of the loop disappears behind the stem, just below the knob. */
      const stem = (points: Pt[]): Pt[] => place(points, c[0], c[1], this.cupHeight);
      const hitch = stem([[0.225, -0.385]])[0];
      const first = taut(hitch, 0.245);
      first.add(rope(stem([[0.055, -0.326], [0.13, -0.344], [0.225, -0.385]]), wide, weight * 0.9));
      first.add(rope(stem([[-0.055, -0.315], [-0.143, -0.3], [-0.157, -0.25], [-0.068, -0.226],
        [0.069, -0.244], [0.167, -0.294], [0.225, -0.385], [0.192, -0.428], [0.163, -0.434]]), wide, weight * 0.9));
      bind(first, hitch, 0.245);

      /* Spread the taut ropes a little farther apart for the caption on small phones. */
      const room = smooth(390, 320, this.frame.width);
      const gather = -0.79 - 0.24 * room;
      const middleTie = 0.4 - 0.018 * room;
      /* One sling under the entire shoal, gathered above the top row. */
      const sling = place([
        [gather, -1.25], [-1.73, -0.87], [-2.2, -0.4], [-2.2, 0.04], [-1.61, 0.5],
        [-0.45, 0.78], [1.18, 0.87], [2.13, 0.74], [2.36, 0.29], [2.17, -0.66],
        [1.54, -0.97], [0.42, -1.14], [gather, -1.25],
      ], s[0], s[1], this.shoal.long);
      const second = taut(sling[0], middleTie);
      second.add(rope(sling, wide, weight * 0.9));
      bind(second, sling[0], middleTie);
      /* the last rope lies round the neck of Leviathan as well as round the tail of the fish */
      const beast = this.leviathan.body;
      const neck = (v: number): Pt => {
        const [x, y] = beast.at(0.215 + 0.042 * room + 0.03 * (1 - v * v), v);
        return [l[0] + x, l[1] + y];
      };
      const tailTie = 0.93 + 0.017 * room;
      const to = on(tailTie, 1);
      const third = rope([neck(1), neck(0.5), neck(0), neck(-0.5), neck(-1), mixPt(neck(-1), to, 0.12), mixPt(neck(-1), to, 0.5), mixPt(neck(-1), to, 0.94), ...loop(tailTie)], wide, weight * 0.9);
      return [first, second, third];
    });
  }
}

/** The curve of the cord between the tails of the two Fishes. */
export function cordOf(a: Pt, wayA: Pt, b: Pt, wayB: Pt, slack = 1): Body {
  const reach = (0.34 * Math.hypot(b[0] - a[0], b[1] - a[1]) + 6) * slack;
  const p1: Pt = [a[0] + wayA[0] * reach, a[1] + wayA[1] * reach];
  const p2: Pt = [b[0] + wayB[0] * reach, b[1] + wayB[1] * reach];
  const points: Pt[] = Array.from({ length: 25 }, (_, index) => {
    const t = index / 24;
    const s = 1 - t;
    return [s * s * s * a[0] + 3 * s * s * t * p1[0] + 3 * s * t * t * p2[0] + t * t * t * b[0], s * s * s * a[1] + 3 * s * s * t * p1[1] + 3 * s * t * t * p2[1] + t * t * t * b[1]] as Pt;
  });
  return new Body(points, () => 1, undefined, 40);
}
