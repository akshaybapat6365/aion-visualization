/*
 * The street behind the wall. It opens where stones go away from the door, and
 * it runs back between two rows of houses to a church. Every line of a house
 * points to one place, so that the room gets a far distance.
 */

import { EDGE, LEVEL } from './compose';
import type { Frame } from './compose';
import { Plate, chance, dense, lerp, smooth } from './engrave';
import type { Pt } from './engrave';
import type { Passer } from './cast';
import type { Stone } from './wall';
import { wallStones } from './house';

/** The point to which the street runs, as shares of width and height. */
const FAR: Pt = [0.758, 0.25];
/** The wall is open from here to the right side of the house. */
export const OPEN = 0.585;

const openAt = (stone: Stone, frame: Frame): boolean => (stone.box[0] + stone.box[2]) / 2 > OPEN * frame.width;

/** The stones that go away, each with the moment at which it goes: first those beside the door. */
export function openings(frame: Frame): { box: readonly [number, number, number, number]; at: number }[] {
  const middle: Pt = [(frame.door[0] + frame.door[1]) / 2, 0.36 * frame.height];
  const wide = frame.door[1] - OPEN * frame.width;
  const random = chance(19);
  return wallStones(frame).filter((stone) => openAt(stone, frame)).map(({ box }) => ({
    box: [box[0] - 1.6, box[1] - 1.6, box[2] + 1.6, box[3] + 1.6] as const,
    at: Math.min(0.86, (Math.hypot((box[0] + box[2]) / 2 - middle[0], ((box[1] + box[3]) / 2 - middle[1]) * 0.8) / wide) * 0.72 + 0.1 * random()),
  }));
}

export function street(frame: Frame): Plate {
  const plate = new Plate([-0.5, -0.6, 0.6]);
  const { width: w, height: h, weight, narrow } = frame;
  const [fx, fy] = [FAR[0] * w, FAR[1] * h];
  const ground = LEVEL.wall * h;
  const [x0, x1] = [(OPEN - 0.07) * w, EDGE.right * w];
  plate.cover([[x0, 0], [x1, 0], [x1, ground], [x0, ground]]);
  /** A place on a front that runs away from the viewer: its side, its height at the wall of the room, and how far away it is. */
  const at = (side: number, y: number, far: number): Pt => [fx + (side * w - fx) / far, fy + (y * h - fy) / far];
  /* a few lines of cloud over the roofs */
  const random = chance(5);
  for (let line = 0; line < (narrow ? 5 : 9); line += 1) {
    const y = lerp(0.06, 0.2, (line + random() * 0.6) / (narrow ? 5 : 9)) * h;
    const phase = random() * 9;
    plate.broken(60, (t) => [[lerp(x0, x1, t), y + 1.6 * Math.sin(t * 12 + phase)], 0.55 * Math.sin(t * 8 + phase) * Math.sin(t * 19 + phase * 2) - 0.08], weight * 0.9);
  }
  church(plate, frame, fx - 0.012 * w, fy + 0.02 * h, 0.034 * h);
  /* houses on both sides, the farthest first */
  const cuts = [1, 1.42, 2.05, 2.95, 4.2, 6];
  for (let house = cuts.length - 2; house >= 0; house -= 1) {
    for (const side of [0.52, 1.075]) {
      const [near, far] = [cuts[house], cuts[house + 1]];
      const seed = chance(house * 7 + (side < 0.8 ? 3 : 11));
      const eaves = 0.015 + 0.07 * seed() - (house === 0 ? 0.05 : 0);
      front(plate, frame, (y, depth) => at(side, y, depth), near, far, eaves, 0.9 - 0.09 * house, side < 0.8 ? 1 : 0.72, seed);
    }
  }
  /* cobbles: short arcs in rows that close up toward the distance */
  const rows = narrow ? 10 : 16;
  for (let row = 0; row < rows; row += 1) {
    const depth = 1 / lerp(1, 0.17, (row / rows) ** 0.8);
    const y = fy + (ground - fy) / depth;
    const [left, right] = [fx + (0.52 * w - fx) / depth, fx + (1.075 * w - fx) / depth];
    const stone = (narrow ? 11 : 17) / depth;
    const count = Math.max(4, Math.round((right - left) / stone));
    for (let index = 0; index < count; index += 1) {
      const x = left + (index + (row % 2 ? 0.5 : 0)) * stone;
      if (x < x0 || x > x1 || random() < 0.2) continue;
      const high = Math.min(3.4, stone * 0.24);
      plate.cut([[x + stone * 0.1, y], [x + stone * 0.24, y - high], [x + stone * 0.6, y - high * 1.05], [x + stone * 0.88, y]], () => weight * lerp(1, 0.6, row / rows), 'shade');
    }
  }
  return plate;
}

function church(plate: Plate, frame: Frame, x: number, foot: number, s: number): void {
  const { weight } = frame;
  const tower: Pt[] = [[x - 0.42 * s, foot], [x - 0.42 * s, foot - 2 * s], [x, foot - 4.1 * s], [x + 0.42 * s, foot - 2 * s], [x + 0.42 * s, foot]];
  const nave: Pt[] = [[x + 0.42 * s, foot], [x + 0.42 * s, foot - 1.25 * s], [x + 0.8 * s, foot - 1.6 * s], [x + 2.2 * s, foot - 1.6 * s], [x + 2.5 * s, foot - 1.1 * s], [x + 2.5 * s, foot]];
  for (const shape of [nave, tower]) {
    plate.cover(shape);
    plate.hatch(shape, Math.PI / 2, 2.3, weight * 0.8, { tone: (px) => 0.8 - 0.5 * smooth(x - 0.3 * s, x + 0.5 * s, px) });
    plate.contour(dense(shape, 3), weight * 0.7, weight * 1.0);
  }
}

/** The front of one house, seen aslant: courses of plaster, windows with cross bars and a door. */
function front(plate: Plate, frame: Frame, at: (y: number, far: number) => Pt, near: number, far: number, eaves: number, tone: number, light: number, random: () => number): void {
  const { height: h, weight, narrow } = frame;
  const foot = LEVEL.wall;
  /* places on the front lie evenly for the eye when their distance is mixed as its inverse */
  const deep = (t: number): number => 1 / lerp(1 / near, 1 / far, t);
  const quad = (t0: number, y0: number, t1: number, y1: number): Pt[] => [at(y0, deep(t0)), at(y0, deep(t1)), at(y1, deep(t1)), at(y1, deep(t0))];
  const wall = quad(0, eaves, 1, foot);
  /* a gable behind the eaves */
  const roof: Pt[] = [at(eaves, deep(0)), at(eaves - 0.09, deep(0.35)), at(eaves - 0.09, deep(0.9)), at(eaves, deep(1))];
  plate.cover(roof);
  plate.hatch(roof, 0.2, narrow ? 2.6 : 3.2, weight * 0.75, { tone: () => 0.62 * tone });
  plate.contour(dense(roof, 3), weight * 0.6, weight * 0.9);
  plate.cover(wall);
  const high = Math.abs(wall[3][1] - wall[0][1]);
  const lines = Math.max(6, Math.round(high / (narrow ? 3 : 3.6)));
  for (let line = 1; line < lines; line += 1) {
    const y = lerp(eaves, foot, line / lines);
    const phase = random() * 9;
    plate.broken(18, (t) => [at(y + 0.0012 * Math.sin(t * 9 + phase), deep(t)), light * tone * (0.62 + 0.25 * Math.sin(t * 6 + phase)) - (line % 2 ? 0.05 : 0.2)], weight * 0.85);
  }
  plate.contour(dense(wall, 5), weight * 0.8, weight * 1.2);
  plate.cut([at(eaves + 0.008, near), at(eaves + 0.008, far)], () => weight * 1.2);
  const storeys = 3;
  const bays = 2;
  for (let storey = 0; storey < storeys; storey += 1) {
    const top = lerp(eaves + 0.035, foot - 0.03, storey / storeys);
    const low = top + 0.095;
    for (let bay = 0; bay < bays; bay += 1) {
      const [a, b] = [(bay + 0.24) / bays, (bay + 0.72) / bays];
      const door = storey === storeys - 1 && bay === Math.floor(random() * bays);
      const shape = quad(a, door ? top - 0.005 : top, b, door ? foot : low);
      if (Math.abs(shape[1][0] - shape[0][0]) < 2) continue;
      plate.cover(shape);
      plate.contour(dense(shape, 3), weight * 0.8, weight * 1.1);
      if (door) plate.hatch(shape, Math.PI / 2, 2.2, weight * 0.8, { tone: () => 0.6 });
      else if (h > 400 || near < 2) {
        const m = (a + b) / 2;
        plate.cut([at(top, deep(m)), at(low, deep(m))], () => weight * 0.75);
        plate.cut([at(top + 0.032, deep(a)), at(top + 0.032, deep(b))], () => weight * 0.75);
      }
    }
  }
}

export interface Walker {
  kind: Passer;
  /** Place as a share of the width, and height as a share of the height of the frame. */
  x: number;
  size: number;
}

/** The people in the street, the farthest first. Nobody stands between the man and the neighbor, and the child stands last, so that no thread crosses a face. */
export const WALKERS: readonly Walker[] = [
  { kind: 'shawl', x: 0.926, size: 0.17 },
  { kind: 'hat', x: 0.853, size: 0.19 },
  { kind: 'maid', x: 0.892, size: 0.222 },
  { kind: 'child', x: 0.966, size: 0.245 },
];
/** Where the neighbor stands now: a little farther away and a little smaller than before. */
export const RETREAT = { x: 0.806, size: 0.268 } as const;

/** The height of the ground, in pixels, for somebody of this size: the smaller, the farther away. */
export const footOf = (frame: Frame, size: number): number => (FAR[1] + ((LEVEL.stand - FAR[1]) * size) / 0.33) * frame.height;
