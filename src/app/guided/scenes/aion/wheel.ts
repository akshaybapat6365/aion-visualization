/* The wheel of the zodiac: a ring with two graduated rims and twelve fields, one for each sign. */

import { Plate, TAU, chance, lerp } from './engrave';
import type { Ink, Pt } from './engrave';
import { SIGNS, signPlate } from './signs';
import { star } from './stars';

export const INNER = 734;
export const OUTER = 1000;
const RIM = 21;
/** Distance of the middle of a sign from the hub. */
const MIDDLE = 867;
/** The signs fill their fields almost to the rims. */
const SIZE = 1.07;
export const FIELD = TAU / 12;

/** Angles are counted from the top, clockwise, in radians. */
export const polar = (angle: number, r: number): Pt => [Math.sin(angle) * r, -Math.cos(angle) * r];

const arc = (r: number, from: number, to: number, k: number): Pt[] => {
  const parts = Math.max(2, Math.ceil(((to - from) * r * k) / 7));
  return Array.from({ length: parts + 1 }, (_, index) => {
    const [x, y] = polar(lerp(from, to, index / parts), r);
    return [x * k, y * k] as Pt;
  });
};

function dust(plate: Plate, from: number, to: number, count: number, k: number, w: number, seed: number, ink: Ink): void {
  const random = chance(seed);
  for (let index = 0; index < count; index += 1) {
    const [x, y] = polar(lerp(from, to, random()), lerp(INNER + RIM * 1.7, OUTER - RIM * 1.7, random()));
    const size = lerp(0.55, 1.15, random() ** 2) * w;
    plate.cut([[x * k - size * 0.5, y * k], [x * k + size * 0.5, y * k]], () => size * 1.5, ink);
  }
}

/** The ring with all twelve signs; the first stands at the top. */
export function wheelPlate(k: number, w: number): Plate {
  const plate = new Plate();
  plate.cover(arc(OUTER, 0, TAU, k).slice(0, -1));
  const small = k < 0.3;
  for (const [r, way] of [[INNER, 1], [OUTER, -1]] as const) {
    plate.cut(arc(r, 0, TAU + 0.02, k), () => w * 1.5, 'line');
    plate.cut(arc(r + way * RIM, 0, TAU + 0.02, k), () => w * 0.9, 'line');
    const marks = small ? 120 : 180;
    for (let mark = 0; mark < marks; mark += 2) plate.cut(arc(r + (way * RIM) / 2, (mark / marks) * TAU, ((mark + 1) / marks) * TAU, k), () => RIM * k * 0.42, 'shade');
  }
  for (let field = 0; field < 12; field += 1) {
    const edge = (field + 0.5) * FIELD;
    for (const shift of [-3.4, 3.4]) {
      const points = [INNER + RIM, (INNER + OUTER) / 2, OUTER - RIM].map((r) => polar(edge + shift / r, r)).map(([x, y]) => [x * k, y * k] as Pt);
      plate.cut(points, () => w * 0.9, 'line');
    }
    dust(plate, (field - 0.44) * FIELD, (field + 0.44) * FIELD, small ? 14 : 24, k, w, 40 + field, 'shade');
    const [x, y] = polar(field * FIELD, MIDDLE);
    plate.add(signPlate(field, k * SIZE, w), x * k, y * k, 1, 1, field * FIELD);
  }
  return plate;
}

/** The field of one sign in gold, as it stands at the top of the wheel. It lies over the same field of the ring and hides it. */
export function goldPlate(index: number, k: number, w: number): Plate {
  const plate = new Plate();
  const half = FIELD / 2;
  const gap = 3.4 / MIDDLE;
  plate.cover([...arc(OUTER, -half, half, k), ...arc(INNER, -half, half, k).reverse()]);
  const gilt = { line: 'accent', shade: 'accentShade' } as const;
  dust(plate, -0.44 * FIELD, 0.44 * FIELD, k < 0.3 ? 14 : 24, k, w, 40 + index, 'accentShade');
  const [x, y] = polar(0, MIDDLE);
  plate.add(signPlate(index, k * SIZE, w * 1.06), x * k, y * k, 1, 1, 0, gilt);
  for (const [r, way] of [[INNER, 1], [OUTER, -1]] as const) {
    plate.cut(arc(r + way * 1.5, -half, half, k), () => w * 2.4, 'accent');
    plate.cut(arc(r + way * RIM, -half + gap, half - gap, k), () => w * 1.2, 'accent');
    const marks = k < 0.3 ? 10 : 15;
    for (let mark = 0; mark < marks; mark += 2) plate.cut(arc(r + (way * RIM) / 2, -half + (mark / marks) * FIELD, -half + ((mark + 1) / marks) * FIELD, k), () => RIM * k * 0.42, 'accentShade');
  }
  for (const side of [-1, 1]) {
    const points = [INNER, (INNER + OUTER) / 2, OUTER].map((r) => polar(side * (half - 2 / r), r)).map(([px, py]) => [px * k, py * k] as Pt);
    plate.cut(points, () => w * 2.2, 'accent');
  }
  return plate;
}

/** The quiet field of stars behind the wheel. Rooms are boxes with words, which stay free. */
export function skyPlate(width: number, height: number, w: number, rooms: readonly { x0: number; y0: number; x1: number; y1: number }[]): Plate {
  const plate = new Plate();
  const random = chance(77);
  const count = Math.round((width * height) / 2300);
  for (let index = 0; index < count; index += 1) {
    const x = random() * width;
    const y = random() * height;
    const size = random();
    const big = size > 0.93;
    if (rooms.some((room) => x > room.x0 - 8 && x < room.x1 + 8 && y > room.y0 - 8 && y < room.y1 + 8)) continue;
    if (big) star(plate, [x, y], lerp(2.4, 4, random()), 'line');
    else plate.cut([[x - 0.4, y], [x + 0.4, y]], () => lerp(0.8, 1.6, size) * w, 'shade');
  }
  return plate;
}

export const SIGN_COUNT = SIGNS.length;
