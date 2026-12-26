/* The composition: where the clock stands in each step, what is there, and the plates it is made of. */

import {
  DEG, DOOR, DOORS, HUB, PANEL, RIM, SKY, angleOf, boss, clockCase, constellation, distantLeaf, doorFrame, doorLeaf, duskLines, gear, hand, jupiter, leaves, magnifier, polar, ringFish, saturn, skyRing, sun, waterCarrier, windRose, yearRing,
} from './clockwork';
import { Plate, TAU, curve, lerp } from './engrave';
import type { Pt } from './engrave';
import { fish } from './fish';
import { cardinal, christ, darkKing, enemy, pope, writer } from './people';
import { crescent, dragonHead, plume, smallCrown, smallLight, splitChurch, twoPowers } from './signs';
import type { Plume } from './signs';

export const STEP_COUNT = 6;
export const TURN_STEP = 3;

export interface Stop {
  year: number;
  /** The year as it stands on the door. */
  mark: string;
  /** The same year in a sentence. */
  date: string;
  /** Name under the figure. */
  name: string;
  short: string;
  /** What the visitor sees, in words. */
  text: string;
  figure: ((size: number, weight: number) => Plate) | null;
}

/** The series of Pierre d'Ailly: one stroke of the clock for every ten circuits of Saturn. */
export const STOPS: readonly Stop[] = [
  { year: -11, mark: '11 B.C.', date: '11 B.C.', name: 'Christ', short: 'Christ', text: 'The first door is open: Christ. Now move Saturn.', figure: christ },
  { year: 289, mark: '289', date: 'A.D. 289', name: 'the religion of Mani', short: 'Mani', text: 'The clock strikes: the religion of Mani, light against darkness.', figure: twoPowers },
  { year: 589, mark: '589', date: 'A.D. 589', name: 'Islam', short: 'Islam', text: 'The clock strikes: Islam, which in fact began about 610. Its sign is the crescent.', figure: crescent },
  { year: 889, mark: '889', date: 'A.D. 889', name: 'no event named', short: 'no event', text: 'The clock strikes, but nobody comes out. Jung names no event here.', figure: null },
  { year: 1189, mark: '1189', date: 'A.D. 1189', name: 'Pope Innocent III', short: 'Innocent III', text: 'The clock strikes: Pope Innocent III, who in fact reigned from 1198 to 1216.', figure: pope },
  { year: 1489, mark: '1489', date: 'A.D. 1489', name: 'a split in the Church', short: 'Church splits', text: 'The clock strikes: a split in the Church.', figure: splitChurch },
  { year: 1789, mark: '1789', date: 'A.D. 1789', name: 'the Antichrist', short: 'Antichrist', text: 'Twelve o’clock: the Antichrist. He was simply the next stroke.', figure: enemy },
];

export const FIRST_YEAR = STOPS[0].year;
export const LAST_STOP = STOPS[STOPS.length - 1].year;
export const LAST_YEAR = 1792;
/** Years of one circuit of Saturn, as d'Ailly rounds them. */
export const CIRCUIT = 30;

export interface Frame {
  width: number;
  height: number;
  narrow: boolean;
  weight: number;
  /** Radius of the dial for which the plates are cut. */
  radius: number;
  /** Width of the towers in parts of the radius. */
  tower: number;
}

export function frameOf(width: number, height: number): Frame {
  const narrow = width < 560;
  const radius = Math.min(height / 2.88, width / 3.3);
  const room = width / 2 / radius - PANEL;
  return { width, height, narrow, weight: narrow ? 0.72 : width < 760 ? 0.9 : 1.05, radius, tower: room > 0.4 ? Math.min(0.62, room - 0.02) : 0 };
}

/** Every quantity that moves between the steps. */
export interface Look {
  /** Middle and radius of the dial. */
  x: number;
  y: number;
  r: number;
  /** Tones run from 0 (gray) over 1 (ivory) to 2 (gold); the others from 0 (absent) to 1 (there). */
  case: number;
  caseTone: number;
  doors: number;
  sky: number;
  first: number;
  second: number;
  jar: number;
  years: number;
  yearsTone: number;
  /** The middle of the dial: 1 closed, 0 open. */
  shut: number;
  works: number;
  worksTone: number;
  hand: number;
  handYear: number;
  sun: number;
  planet: number;
  /** The planets on their wheels, and the turn of the wheels that still separates them. */
  meet: number;
  apart: number;
  king: number;
  writer: number;
  cardinal: number;
  leap: number;
  older: number;
  stage: number;
  rose: number;
  dragon: number;
  smoke: number;
  great: number;
  crowns: number;
}

/** Drawings that are cut line by line when they come and fade when they go. */
export const GROUPS = ['king', 'writer', 'cardinal', 'leap', 'older', 'rose', 'dragon', 'smoke', 'crowns', 'great'] as const;
export type Group = (typeof GROUPS)[number];

export function looksOf(frame: Frame): Look[] {
  const { width: w, height: h, radius, narrow } = frame;
  const base: Look = {
    x: 0.5 * w, y: 0.5 * h, r: radius,
    /* on a phone the edges of the case would run through the words in the corners */
    case: narrow ? 0 : 1, caseTone: 0.12, doors: 1, sky: 1, first: 1, second: 1, jar: 1, years: 1, yearsTone: 1,
    shut: 1, works: 0, worksTone: 0, hand: 1, handYear: 1530, sun: 1, planet: 0, meet: 0, apart: -1.2,
    king: 0, writer: 0, cardinal: 0, leap: 0, older: 0, stage: 0, rose: 0, dragon: 0, smoke: 0, great: 0, crowns: 0,
  };
  const small: Partial<Look> = { case: 1, x: (narrow ? 0.6 : 0.585) * w, y: 0.652 * h, r: 0.24 * h };
  return [
    base,
    { ...base, ...small, caseTone: 0, doors: 0.85, first: 0, second: 0, jar: 0.6, yearsTone: 0.8, handYear: 1558, king: 1, writer: 1, leap: 1 },
    {
      ...base, x: (narrow ? 0.58 : 0.56) * w, y: 0.63 * h, r: 0.385 * h, case: 0, doors: 0, cardinal: 1, sky: 0, first: -1, second: -1, jar: 0,
      shut: 0, works: 1, worksTone: 1, hand: 0, handYear: 1693, sun: 0, meet: 1, apart: 0, leap: 1, older: 1,
    },
    { ...base, case: narrow ? 0 : 0.6, caseTone: 0, first: 0, second: 0, jar: 0.7, yearsTone: 0.8, shut: 0, works: 0.75, worksTone: -1, handYear: FIRST_YEAR, sun: 0, planet: 1, apart: 0.4, stage: 1 },
    { ...base, x: 0.5 * w, y: 0.665 * h, r: 0.292 * h, case: 0, doors: 0, sky: 0, first: -1, second: -1, jar: 0, yearsTone: 0.6, handYear: LAST_YEAR, sun: 0, rose: 1, dragon: 1, smoke: 1 },
    { ...base, ...small, case: 0.6, caseTone: -0.3, doors: 0.55, first: -0.2, second: -1, jar: 0, yearsTone: 0.1, hand: 0.0, handYear: 1558, sun: 0, king: 1, crowns: 1, great: 1 },
  ];
}

/* ---------- the works ---------- */

const PITCH = 0.5 / 60;
export interface Wheel {
  key: string;
  x: number;
  y: number;
  teeth: number;
  arms: number;
  /** Wheel that drives this one. */
  by?: string;
  /** Behind the two planet wheels. */
  back?: boolean;
  /** Turn of the arms, so that the name of the wheel has room between two of them. */
  phase?: number;
}

/** Two wheels touch in the middle of the dial: Saturn on the left, Jupiter on the right. The others stand behind them. */
export const WHEELS: readonly Wheel[] = (() => {
  const list: Wheel[] = [
    { key: 'saturn', x: -60 * PITCH, y: 0, teeth: 60, arms: 6 },
    { key: 'jupiter', x: 38 * PITCH, y: 0, teeth: 38, arms: 5, by: 'saturn', phase: 24.6 },
  ];
  const touch = (key: string, by: string, angle: number, teeth: number, arms: number): void => {
    const from = list.find((wheel) => wheel.key === by) as Wheel;
    const [dx, dy] = polar(angle * DEG, (from.teeth + teeth) * PITCH);
    list.push({ key, x: from.x + dx, y: from.y + dy, teeth, arms, by, back: true });
  };
  touch('low', 'saturn', 146, 34, 5);
  touch('high', 'saturn', 36, 32, 5);
  touch('east', 'jupiter', 48, 28, 4);
  touch('south', 'jupiter', 146, 36, 6);
  return list;
})();

/** Turn of every wheel when that of Saturn stands at the given angle, so that tooth meets gap. */
export function turnsOf(saturnTurn: number): Map<string, number> {
  const turns = new Map<string, number>([['saturn', saturnTurn]]);
  for (const wheel of WHEELS) {
    if (!wheel.by) continue;
    const from = WHEELS.find(({ key }) => key === wheel.by) as Wheel;
    const a1 = turns.get(from.key) ?? 0;
    const p1 = TAU / from.teeth;
    const p2 = TAU / wheel.teeth;
    const direction = Math.atan2(wheel.x - from.x, -(wheel.y - from.y));
    turns.set(wheel.key, direction + Math.PI + p2 * ((direction - a1) / p1 - 0.5));
  }
  return turns;
}

/* ---------- plates ---------- */

/** The plates of one frame size. Each is cut when it is first needed. */
export class Art {
  readonly frame: Frame;
  private readonly made = new Map<string, unknown>();

  constructor(frame: Frame) {
    this.frame = frame;
  }

  private make<T>(key: string, build: () => T): T {
    if (!this.made.has(key)) this.made.set(key, build());
    return this.made.get(key) as T;
  }

  get case(): Plate {
    const { radius: R, weight, narrow: small, tower } = this.frame;
    return this.make('case', () => clockCase({ R, weight, small, tower }));
  }

  get dial(): { sky: Plate; years: Plate; jar: Plate; leaves: Plate[] } {
    const { radius: R, weight, narrow } = this.frame;
    return this.make('dial', () => ({ sky: skyRing(R, weight, narrow), years: yearRing(R, weight, narrow), jar: waterCarrier(R, weight, narrow), leaves: leaves(R, weight, narrow) }));
  }

  get fishes() {
    const { radius: R, weight, narrow } = this.frame;
    return this.make('fishes', () => ({ first: ringFish(R, 20, 1470, 0.098, weight, narrow), second: ringFish(R, 1510, 2150, 0.1, weight, narrow, true) }));
  }

  get door() {
    const { radius: R, weight, narrow } = this.frame;
    return this.make('door', () => ({ frame: doorFrame(DOOR * R, weight, narrow), leaf: doorLeaf(DOOR * R, weight, narrow), distant: distantLeaf(DOOR * R, weight, narrow) }));
  }

  get stageSize(): number {
    return 0.62 * this.frame.radius;
  }

  get smallSize(): number {
    return DOOR * 1.62 * this.frame.radius;
  }

  /** The same figure travels from its door to the stage. */
  figure(index: number): Plate | null {
    const { figure } = STOPS[index];
    if (!figure) return null;
    const { weight } = this.frame;
    return this.make(`figure-${index}`, () => figure(this.stageSize, weight));
  }

  wheel(key: string): Plate {
    const { radius: R, weight, narrow } = this.frame;
    const wheel = WHEELS.find((item) => item.key === key) as Wheel;
    return this.make(`wheel-${key}`, () => gear({ r: wheel.teeth * PITCH * R, teeth: wheel.teeth, arms: wheel.arms, weight, swept: wheel.back, small: narrow, phase: wheel.phase }));
  }

  get hand(): Plate {
    const { radius: R, weight, narrow } = this.frame;
    return this.make('hand', () => hand(0.9 * R, weight, narrow));
  }

  get planetHand(): Plate {
    const { radius: R, weight, narrow } = this.frame;
    return this.make('planetHand', () => hand(SKY * R, weight, narrow, 0.48));
  }

  get small() {
    const { radius: R, weight, narrow, height } = this.frame;
    return this.make('small', () => ({
      sun: sun(Math.max(5.6, 0.05 * R), weight),
      saturn: saturn(Math.max(6.6, 0.058 * R), weight),
      jupiter: jupiter(Math.max(7.6, 0.068 * R), weight),
      boss: boss(0.06 * R, weight),
      crown: smallCrown(narrow ? 25 : 0.21 * R, weight),
      light: smallLight(0.049 * height, weight),
    }));
  }

  get kingSize(): number {
    return 0.25 * this.frame.height;
  }

  get king(): { king: Plate; dusk: Plate } {
    const { weight, height, width, narrow } = this.frame;
    return this.make('king', () => {
      /* the lines leave room for the name at the right of the king */
      const [x, y] = kingName(this.frame);
      const { x: cx, y: cy, r } = looksOf(this.frame)[1];
      const edge = cy - 1.6 * r + 4;
      const free = narrow ? ([width - 78 - cx, -height, width, 38 - edge] as const) : ([x - 72 - cx, y - 21 - edge, x + 72 - cx, y + 13 - edge] as const);
      return { king: darkKing(this.kingSize, weight), dusk: duskLines(0.46 * height, 0.34 * height, narrow ? 4.2 : 6.4, weight * 0.85, free) };
    });
  }

  get writerSize(): number {
    return 0.375 * this.frame.height;
  }

  get writer(): { plate: Plate; pen: Pt; quill: Pt } {
    return this.make('writer', () => writer(this.writerSize, this.frame.weight));
  }

  get cardinal(): { plate: Plate; axle: Pt } {
    const { weight, height } = this.frame;
    return this.make('cardinal', () => cardinal(0.52 * height, weight));
  }

  get glass(): { plate: Plate; radius: number } {
    return this.make('glass', () => {
      const { height, width, weight } = this.frame;
      const radius = Math.min(width * 0.16, Math.max(53, height * 0.178));
      return { plate: magnifier(radius, weight), radius };
    });
  }

  get rose(): Plate {
    const { radius: R, weight, narrow } = this.frame;
    return this.make('rose', () => windRose(R, weight, narrow));
  }

  get dragonSize(): number {
    return Math.min(0.27 * this.frame.height, 0.21 * this.frame.width);
  }

  get dragon(): { plate: Plate; mouth: Pt } {
    const { weight, narrow } = this.frame;
    return this.make('dragon', () => dragonHead(this.dragonSize, weight, narrow));
  }

  /** Where the dragon stands and how its threefold smoke runs; the light burns in the eye of the middle stream. */
  get north(): { at: Pt; plumes: Plume[]; light: Pt } {
    const { width: w, height: h, narrow } = this.frame;
    return this.make('north', () => {
      const s = this.dragonSize;
      const at: Pt = [(narrow ? 0.54 : 0.5) * w - 0.62 * s, 0.168 * h];
      const [mx, my] = this.dragon.mouth;
      const mouth: Pt = [at[0] + mx, at[1] + my];
      const reach = Math.min(w - mouth[0], 0.62 * h);
      const light: Pt = [mouth[0] + 0.56 * reach, 0.205 * h];
      const lines = narrow ? 7 : 11;
      return {
        at,
        light,
        plumes: [
          plume(mouth, [mouth[0] + 0.83 * reach, 0.1 * h], 0.066 * h, Math.PI * 0.95, 1.2, 1, -0.42, narrow ? 5 : 7),
          plume(mouth, [mouth[0] + 0.36 * reach, 0.372 * h], 0.05 * h, Math.PI * 1.2, 1.15, -1, 0.5, narrow ? 5 : 7),
          plume(mouth, light, 0.135 * h, Math.PI * 0.98, 1.12, 1, -0.06, lines),
        ],
      };
    });
  }

  get greatLong(): number {
    const { width: w, height: h, narrow } = this.frame;
    return Math.min((narrow ? 0.58 : 0.57) * w, 0.78 * h);
  }

  /** The second fish, grown large, with its flank open. */
  get great() {
    const { weight, narrow } = this.frame;
    const length = this.greatLong;
    return this.make('great', () => {
      const drawing = fish({ length, height: length * 0.19, scale: narrow ? 6.4 : 12, weight: weight * 1.05, open: [0.29, 0.77], fins: 0.44 });
      return { plate: drawing.plate, ...constellation(drawing.body, narrow ? 4.25 : 7.8, weight, true) };
    });
  }

  /** Nostradamus once more, at the size of the room in the fish. */
  get guest(): { plate: Plate; size: number } {
    return this.make('guest', () => {
      const size = 0.245 * this.greatLong;
      return { plate: writer(size, this.frame.weight * 0.9).plate, size };
    });
  }
}

/** Place of the name beside the dark king: between his shoulder and the right pinnacle. */
export const kingName = ({ width: w, height: h, narrow }: Frame): Pt => (narrow ? [w - 6, 17] : [0.585 * w + 0.265 * h, 0.115 * h]);

/** Foot of the cardinal, so that the axle of his crank lies on the rim of the dial. */
export const cardinalAt = (art: Art): Pt => {
  const { x, y, r } = looksOf(art.frame)[2];
  const [ax, ay] = art.cardinal.axle;
  const floor = 0.985 * art.frame.height;
  const drop = floor + ay - y;
  return [x - Math.sqrt(Math.max(0, (RIM * r) ** 2 - drop * drop)) - ax, floor];
};

/** Middle of the great fish in the last step. */
export const greatAt = ({ width: w, height: h, narrow }: Frame): Pt => [(narrow ? 0.60 : 0.62) * w, 0.697 * h];

/** Keep the meeting of the planets visible just to the left of the glass, and its handle inside a low picture. */
export const glassAt = (look: Look, r: number): Pt => [look.x + 0.765 * r, Math.max(look.y - RIM * look.r - 0.035 * r, 1.02 * r)];

/** Foot of Nostradamus at his desk. */
export const writerAt = (art: Art): Pt => {
  const { height: h, narrow } = art.frame;
  return [(narrow ? 4 : 24) + (1.66 * art.writerSize) / 6, 0.984 * h];
};

/** Turns a place on the clock into a place in the picture. */
export const on = (look: Look, [px, py]: Pt): Pt => [look.x + px * look.r, look.y + py * look.r];

/** A leap over the ring of years from one year to a later one. */
export function leapOver(look: Look, from: number, to: number, high: number): Pt[] {
  const a = angleOf(from);
  const b = angleOf(to);
  return Array.from({ length: 41 }, (_, index) => {
    const t = index / 40;
    return on(look, polar(lerp(a, b, t), RIM + 0.03 + high * Math.sin(Math.PI * t)));
  });
}

/** The line that leaves the pen of Nostradamus and comes down on 1792. */
export function leapOfPen(look: Look, quill: Pt): Pt[] {
  const end = on(look, polar(angleOf(LAST_YEAR), RIM + 0.03));
  const high = quill[1] - end[1];
  return curve([
    quill,
    [lerp(quill[0], end[0], 0.06), quill[1] - 0.52 * high],
    [lerp(quill[0], end[0], 0.3), end[1] - 0.12 * high],
    [lerp(quill[0], end[0], 0.62), end[1] - 0.42 * high],
    [lerp(quill[0], end[0], 0.88), end[1] - 0.3 * high],
    end,
  ], false, 12);
}

/** How far the ray of 1693 reaches over the ring. */
export const RAY = 1.44;

export { DOOR, DOORS, HUB, PANEL, RIM, SKY };
