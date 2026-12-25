/*
 * The pair of scales. The column stands with its foot on y = 0 and carries the
 * beam at the height `POST`. The beam turns round 0, 0. A hanger is drawn from
 * the hook at the end of the beam, 0, 0, down to its pan.
 */

import { Body, Plate, TAU, clamp, curve, ellipse, lerp, mixPt, place, profile, turned } from './engrave';
import type { Pt } from './engrave';

/** Measures of the great pair of scales, in units of the drawing. */
export const POST = 470;
export const ARM = 288;
/** From the hook to the middle of the rim. */
export const DROP = 322;
export const PAN = 108;
export const PAN_FLAT = 0.17;
/** The hook hangs a little below the end of the beam. */
export const HOOK = 12;

export interface Make {
  /** Pixels for one unit. */
  k: number;
  weight: number;
}

const on = (k: number, points: readonly Pt[]): Pt[] => points.map(([x, y]) => [x * k, y * k] as Pt);

/** Leaves that stand side by side round a turned form and bend over at the top. */
function leaves(plate: Plate, y0: number, y1: number, radius: (t: number) => number, count: number, flat: number, weight: number): void {
  const spot = (angle: number, t: number, out = 0): Pt => {
    const r = radius(t) + out;
    return [Math.cos(angle) * r, lerp(y0, y1, t) + Math.sin(angle) * r * flat];
  };
  const step = Math.PI / count;
  const order = Array.from({ length: count }, (_, index) => index).sort((a, b) => Math.abs(b - (count - 1) / 2) - Math.abs(a - (count - 1) / 2));
  for (const index of order) {
    const middle = Math.PI - step * (index + 0.5);
    const wide = step * 0.62;
    const high = Math.abs(y1 - y0);
    const left = curve([spot(middle + wide * 0.8, 1), spot(middle + wide, 0.5, high * 0.05), spot(middle + wide * 0.55, 0.14, high * 0.12), spot(middle, -0.04, high * 0.2)], false, 7);
    const right = curve([spot(middle, -0.04, high * 0.2), spot(middle - wide * 0.55, 0.14, high * 0.12), spot(middle - wide, 0.5, high * 0.05), spot(middle - wide * 0.8, 1)], false, 7);
    const shape = [...left, ...right.slice(1)];
    plate.form(shape, weight * 0.7, weight * 1.4);
    plate.cut([spot(middle, 1), spot(middle, 0.5, high * 0.04), spot(middle, 0.1, high * 0.12)], weight);
    const veins = weight > 0.85 ? 3 : 1;
    for (let vein = 0; vein < veins; vein += 1) {
      const t = 0.82 - vein * 0.24;
      for (const way of [-1, 1]) plate.cut([spot(middle, t, 0), spot(middle + way * wide * 0.62, t - 0.16, high * 0.05)], weight * 0.6, 'shade');
    }
  }
}

/** The column with its carved foot and the arch in which the pointer plays. */
export function column({ k, weight }: Make): Plate {
  const plate = new Plate();
  const fine = weight > 0.85;
  const gap = fine ? 2.7 : 2.3;
  const ring = (y: number, r: number, high: number): void => turned(plate, 0, (y - high) * k, y * k, profile([r * 0.86, r, r * 1.03, r, r * 0.86].map((v) => v * k)), { weight, gap: gap * 0.8 });
  /* three round steps; the lowest rests on claws */
  for (const angle of [2.62, 1.05, 0.52, 2.09]) {
    const x = Math.cos(angle) * 104;
    const y = Math.sin(angle) * 104 * 0.2;
    const way = Math.cos(angle) < 0 ? -1 : 1;
    const paw = curve(on(k, [[x - way * 14, y - 13], [x + way * 6, y - 15], [x + way * 17, y - 6], [x + way * 17, y + 2], [x, y + 4], [x - way * 14, y + 2]]), true, 6);
    plate.form(paw, weight * 0.8, weight * 1.6);
    for (const toe of [3, 9]) plate.cut(curve(on(k, [[x + way * toe, y - 8], [x + way * (toe + 4), y - 3], [x + way * (toe + 3), y + 3]])), weight * 0.9);
  }
  const step = (y: number, r: number, high: number): void => turned(plate, 0, (y - high) * k, y * k, () => r * k, { weight, gap, flat: 0.2, lid: true });
  step(-7, 104, 15);
  /* a row of small arches on the front of the lowest step */
  const arches = fine ? 17 : 11;
  for (let index = 0; index < arches; index += 1) {
    const at = (share: number, y: number): Pt => {
      const angle = Math.PI * (1 - (index + share) / arches);
      return [Math.cos(angle) * 104 * k, (y + Math.sin(angle) * 104 * 0.2) * k];
    };
    plate.cut(curve([at(0.12, -8.6), at(0.14, -14), at(0.5, -19), at(0.86, -14), at(0.88, -8.6)], false, 5), weight * 0.9);
  }
  step(-22, 82, 12);
  /* the bell under the shaft, set with leaves */
  const bell = profile([25, 25, 27, 32, 41, 54, 63].map((r) => r * k));
  turned(plate, 0, -96 * k, -34 * k, bell, { weight, gap, flat: 0.2 });
  leaves(plate, -84 * k, -34 * k, (t) => bell(clamp(0.2 + 0.8 * t)), fine ? 7 : 5, 0.2, weight);
  ring(-94, 30, 9);
  const knop = profile([17, 25, 29, 30, 28, 23, 17].map((r) => r * k));
  turned(plate, 0, -140 * k, -102 * k, knop, { weight, gap, flutes: fine ? 13 : 8 });
  ring(-139, 23, 8);
  /* the shaft, slightly swelling, with grooves */
  turned(plate, 0, -262 * k, -146 * k, profile([17.5, 18.6, 19.4, 19.6, 18.6].map((r) => r * k)), { weight, gap: gap * 1.25, flutes: fine ? 9 : 5, dark: -0.12 });
  ring(-256, 24.5, 13);
  turned(plate, 0, -384 * k, -269 * k, profile([15, 15.6, 16.4, 17, 17.4].map((r) => r * k)), { weight, gap: gap * 1.25, flutes: fine ? 9 : 5, dark: -0.12 });
  const cup = profile([33, 27, 20.5, 17, 15.6].map((r) => r * k));
  turned(plate, 0, -424 * k, -382 * k, cup, { weight, gap });
  leaves(plate, -420 * k, -384 * k, (t) => cup(clamp(0.1 + 0.9 * t)) * 0.98, fine ? 5 : 3, 0.17, weight);
  ring(-380, 20, 7);
  ring(-423, 38, 8);
  /* the arch in which the pointer plays */
  const post = (way: number): Body => new Body(on(k, [[way * 23, -430], [way * 23.5, -470], [way * 19, -512], [way * 8, -536], [0, -545]]), profile([5, 3.6, 3.2, 3, 3, 3.4].map((r) => r * k)), undefined, 40);
  for (const way of [-1, 1]) {
    const body = post(way);
    plate.cover(body.outline(0, 1, 30));
    plate.round(body, gap, weight * 0.55, { bulge: 0.4 });
    plate.rails(body, 0, 1, weight * 0.9, weight * 1.7);
  }
  turned(plate, 0, -566 * k, -543 * k, profile([0.5, 3, 6.5, 7, 4.5, 6.5].map((r) => r * k)), { weight, gap: gap * 0.8 });
  /* the mark for the level */
  plate.cut(on(k, [[0, -541], [0, -531]]), () => weight * 1.6);
  return plate;
}

/** The beam with its pointer. */
export function beam({ k, weight }: Make, pointer = true): Plate {
  const plate = new Plate();
  const fine = weight > 0.85;
  if (pointer) {
    const spear = curve(on(k, [[-3.2, -14], [-2.4, -34], [-3.8, -42], [-1, -50], [0, -57], [1, -50], [3.8, -42], [2.4, -34], [3.2, -14]]), false, 6);
    plate.form(spear, weight * 0.9, weight * 1.5);
  }
  for (const way of [-1, 1]) {
    /* the scroll that stiffens the middle of the beam */
    const vine = new Body(on(k, ([[126, 6], [104, 12], [82, 21], [62, 29], [46, 30], [36, 22], [38, 12], [47, 10], [51, 17], [46, 20]] as const).map(([x, y]) => [way * x, y] as Pt)), profile([0.8, 1.8, 2.8, 3.3, 3.2, 2.8, 2.3, 1.7, 1].map((r) => r * k)), undefined, 80);
    plate.cover(vine.outline(0, 1, 60));
    plate.rails(vine, 0, 1, weight * 0.8, weight * 1.5);
    const leaf = curve(on(k, [[way * 90, 17], [way * 92, 27], [way * 78, 35], [way * 66, 35], [way * 74, 25]]), true, 6);
    plate.form(leaf, weight * 0.7, weight * 1.3);
    plate.cut(on(k, [[way * 89, 19], [way * 80, 28], [way * 69, 34]]), weight * 0.8);
    /* the arm */
    const spine: Pt[] = [[0, 0], [way * 60, -3.5], [way * 140, -5], [way * 220, -2], [way * (ARM - 8), 3]];
    const body = new Body(on(k, spine), profile([15, 12.6, 10.4, 9, 8, 7, 6.2, 5.4, 4.6].map((r) => r * k)), undefined, 70);
    const outline = body.outline(0, 1, 60);
    plate.cover(outline);
    const strands = fine ? 7 : 4;
    for (let row = 1; row < strands; row += 1) {
      const v = -1 + (2 * row) / strands;
      const side = way > 0 ? v : -v;
      plate.broken(70, (t) => {
        const u = lerp(0.07, 0.97, t);
        return [body.at(u, v), 0.42 + 0.5 * side + 0.34 * Math.sin(u * 38 + row * 2.1) - waitOfRow(row)];
      }, weight * 0.75, row % 2 ? 'shade' : 'line');
    }
    /* bands that part the arm, and a leaf pattern in the first field */
    for (const u of [0.34, 0.365, 0.66, 0.685, 0.95]) plate.cut([-1, -0.5, 0, 0.5, 1].map((v) => body.at(u + 0.004 * (1 - v * v), v * 1.12)), () => weight * 1.2);
    const marks = fine ? 9 : 5;
    for (let mark = 0; mark < marks; mark += 1) {
      const u = lerp(0.1, 0.32, mark / (marks - 1));
      for (const v of [-0.75, 0.75]) plate.cut([body.at(u, 0), body.at(u + 0.012, v * 0.6), body.at(u + 0.026, v)], weight * 0.8);
    }
    for (const v of [-1, 1]) plate.cut(body.edge(v, 0, 1, 40), () => weight * ((way > 0 ? v : -v) > 0 ? 1.9 : 1));
    /* the end curls up, and the hook hangs under it */
    const curl: Pt[] = Array.from({ length: 22 }, (_, index) => {
      const t = index / 21;
      const angle = Math.PI / 2 - t * TAU * 0.94;
      const r = lerp(9, 2.6, t);
      return [way * (ARM - 8 + Math.cos(angle) * r * 1.0 + 2), -4.6 + Math.sin(angle) * r + 1] as Pt;
    });
    const tail = new Body(on(k, curl), (t) => lerp(3.6, 1.2, t) * k, undefined, 40);
    plate.cover(tail.outline(0, 1, 30));
    plate.rails(tail, 0, 1, weight * 0.9, weight * 1.6);
    const eye = ellipse(way * ARM * k, (HOOK - 4) * k, 4.2 * k, 5.4 * k).slice(0, -1);
    plate.cover(eye);
    plate.contour(eye, weight * 1, weight * 1.7);
  }
  /* the boss that hides the axle */
  for (const [r, thick] of [[17, 2], [13, 1], [5.5, 1.5]] as const) {
    const disc = ellipse(0, 0, r * k, r * k, 0, 0, TAU, 40).slice(0, -1);
    plate.form(disc, weight * thick * 0.6, weight * thick);
    if (r === 13) for (let petal = 0; petal < 8; petal += 1) {
      const angle = (petal / 8) * TAU + 0.39;
      const at = (a: number, d: number): Pt => [Math.cos(angle + a) * d * k, Math.sin(angle + a) * d * k];
      plate.cut(curve([at(0, 5.5), at(-0.3, 9), at(0, 12.4), at(0.3, 9), at(0, 5.5)], false, 4), weight * 0.8);
    }
  }
  return plate;
}
const waitOfRow = (row: number): number => [0.2, 0.58, 0.36, 0.74][row % 4];

/** A chain of round links seen in turn from the front and from the side. */
function chain(plate: Plate, line: readonly Pt[], link: number, weight: number): void {
  let total = 0;
  for (let index = 1; index < line.length; index += 1) total += Math.hypot(line[index][0] - line[index - 1][0], line[index][1] - line[index - 1][1]);
  const count = Math.max(4, Math.round(total / link));
  const at = (share: number): Pt => {
    let goal = clamp(share) * total;
    for (let index = 1; index < line.length; index += 1) {
      const span = Math.hypot(line[index][0] - line[index - 1][0], line[index][1] - line[index - 1][1]);
      if (goal <= span) return mixPt(line[index - 1], line[index], goal / (span || 1));
      goal -= span;
    }
    return line[line.length - 1];
  };
  for (let index = 0; index < count; index += 1) {
    const a = at(index / count);
    const b = at((index + 1) / count);
    const way = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const half = (total / count) * 0.66;
    const [x, y] = mixPt(a, b, 0.5);
    if (index % 2) plate.cut([[x - Math.cos(way) * half, y - Math.sin(way) * half], [x, y], [x + Math.cos(way) * half, y + Math.sin(way) * half]], () => weight * 1.7);
    else plate.contour(ellipse(x, y, half, half * 0.52, way, 0, TAU, 12).slice(0, -1), weight * 0.85, weight * 1.35);
  }
}

export interface Hanger {
  /** Chains and the inside of the pan: behind whatever lies on it. */
  back: Plate;
  /** The outside of the pan: in front of what lies in it. */
  front: Plate;
}

/** `middle` is the chain at the back; it is left out where it would show between two legs. */
export function hanger({ k, weight }: Make, middle = true, drop = DROP, pan = PAN): Hanger {
  const back = new Plate();
  const fine = weight > 0.85;
  const link = (fine ? 10 : 12) * k + (fine ? 0 : 0.8);
  const rim = (angle: number, grow = 1): Pt => [Math.cos(angle) * pan * k * grow, (drop + Math.sin(angle) * pan * PAN_FLAT * grow) * k + 0];
  if (middle) chain(back, [[0, 10 * k], rim(-Math.PI / 2, 0.96)], link, weight * 0.8);
  const inner = ellipse(0, drop * k, pan * 0.955 * k, pan * PAN_FLAT * 0.9 * k, 0, 0, TAU, 56).slice(0, -1);
  back.cover(ellipse(0, drop * k, pan * k, pan * PAN_FLAT * k, 0, 0, TAU, 56).slice(0, -1));
  back.contour(ellipse(0, drop * k, pan * k, pan * PAN_FLAT * k, 0, 0, TAU, 72).slice(0, -1), weight * 1.1, weight * 1.4);
  back.contour(inner, weight * 1, weight * 0.8);
  back.hatch(inner, 0, 2.2, weight * 0.6, { tone: (x, y) => 0.55 - (0.6 * x) / (pan * k) - ((y - drop * k) / (pan * PAN_FLAT * k)) * 0.35 });
  for (const way of [-1, 1]) chain(back, [[0, 10 * k], rim(way < 0 ? Math.PI : 0, 0.985)], link, weight);
  const boss = ellipse(0, 8 * k, 5 * k, 6 * k, 0, 0, TAU, 16).slice(0, -1);
  back.form(boss, weight, weight * 1.7);

  const front = new Plate();
  const lip = 8;
  const deep = 30;
  const bowl = (t: number): number => pan * k * Math.sqrt(Math.max(0.018, 1 - t ** 2.3 * 0.985));
  /* the drop under the pan */
  turned(front, 0, (drop + lip + deep + pan * PAN_FLAT * 0.12) * k, (drop + lip + deep + 24) * k, profile([10, 11, 7, 4.4, 6, 4, 0.8].map((r) => r * k)), { weight, gap: 2 });
  const arc = (y: number, r: number, count = 60): Pt[] => ellipse(0, y, r, r * PAN_FLAT, 0, Math.PI, 0, count);
  const wall = (way: number): Pt[] => Array.from({ length: 25 }, (_, index) => [way * bowl(index / 24), (drop + lip + (deep * index) / 24) * k] as Pt);
  const top = arc(drop * k, pan * k);
  front.cover([...top, ...wall(1), ...arc((drop + lip + deep) * k, bowl(1), 10).reverse(), ...wall(-1).reverse()]);
  const rows = Math.max(5, Math.round((deep * k + pan * PAN_FLAT * k) / 2.5));
  for (let row = 1; row < rows; row += 1) {
    const t = row / rows;
    front.broken(40, (s) => {
      const angle = Math.PI * (1 - s);
      const v = Math.cos(angle);
      return [[v * bowl(t), (drop + lip + deep * t) * k + Math.sin(angle) * bowl(t) * PAN_FLAT], 0.5 + v * 0.55 + t * 0.3 - 0.2 * Math.sin(angle) - waitOfRow(row)];
    }, weight * 0.65);
  }
  /* long leaves that spread from the foot of the bowl */
  const petals = fine ? 11 : 7;
  for (let petal = 0; petal < petals; petal += 1) {
    const angle = Math.PI * (1 - (petal + 0.5) / petals);
    const at = (a: number, t: number): Pt => [Math.cos(a) * bowl(t), (drop + lip + deep * t) * k + Math.sin(a) * bowl(t) * PAN_FLAT];
    const half = (Math.PI / petals) * 0.46;
    front.cut(curve([at(angle + half * 0.6, 0.98), at(angle + half, 0.6), at(angle, 0.2), at(angle - half, 0.6), at(angle - half * 0.6, 0.98)], false, 7), weight * 0.95);
  }
  for (const way of [-1, 1]) front.cut(wall(way), () => weight * (way > 0 ? 1.9 : 1));
  /* the rim, a band with beads */
  const band = [...top, ...arc((drop + lip) * k, pan * k).reverse()];
  front.cover(band);
  const beads = fine ? 34 : 19;
  for (let bead = 0; bead < beads; bead += 1) {
    const angle = Math.PI * (1 - (bead + 0.5) / beads);
    const v = Math.cos(angle);
    const squeeze = Math.max(0.25, Math.sin(angle));
    front.contour(ellipse(v * pan * k, (drop + lip / 2) * k + Math.sin(angle) * pan * PAN_FLAT * k, 2.3 * k * squeeze + 0.2, 2.3 * k, 0, 0, TAU, 8).slice(0, -1), weight * 0.6, weight * 1.1);
  }
  front.cut(top, (t) => weight * lerp(1.1, 1.6, t));
  front.cut(arc((drop + lip) * k, pan * k), (t) => weight * lerp(1, 1.8, t));
  for (const way of [-1, 1]) {
    front.cut([[way * pan * k, drop * k], [way * pan * k, (drop + lip) * k]], () => weight * 1.5);
    front.form(ellipse(way * pan * 0.985 * k, (drop + 1) * k, 3.4 * k, 4.2 * k, 0, 0, TAU, 12).slice(0, -1), weight * 0.9, weight * 1.5);
  }
  return { back, front };
}

/** Where a hook hangs when the beam is turned: right side down for a positive tilt. */
export function hookAt(way: number, tilt: number, size: number): Pt {
  return place([[way * ARM * size, HOOK * size]], 0, 0, 1, 1, tilt)[0];
}
