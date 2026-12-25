/*
 * What stands in the room: a table with a lamp and a jug, a chair and the door.
 * Measures are in heads of the man, so that everything fits him.
 */

import { LEVEL, PLACE } from './compose';
import type { Frame } from './compose';
import { Body, Plate, TAU, chance, curve, dense, ellipse, lerp, profile } from './engrave';
import type { Pt } from './engrave';

/** Turned wood, brass or clay: a form that is the same all round. The spine runs from the foot upward. */
export function turned(plate: Plate, x: number, foot: number, high: number, widths: readonly number[], options: { gap?: number; weight: number; tone?: number; stations?: number }): Body {
  const { gap = 2.3, weight, tone = 0, stations = 40 } = options;
  const body = new Body([[x, foot], [x, foot - high * 0.5], [x, foot - high]], profile(widths), undefined, stations);
  const outline = body.outline(0, 1, stations);
  plate.cover(outline);
  plate.round(body, gap, weight * 0.75, { bulge: -0.45, tone: (u, v) => 1.05 - body.shade(u, v, plate.light) * 1.55 + tone });
  plate.contour(outline, weight * 0.8, weight * 1.5);
  return body;
}

/** A board seen from the front, with a few lines of its grain. */
export function plank(plate: Plate, [x0, y0, x1, y1]: readonly [number, number, number, number], weight: number, seed: number, tone = 0.6): void {
  const random = chance(seed);
  const shape: Pt[] = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  plate.cover(shape);
  const upright = y1 - y0 > x1 - x0;
  const count = Math.max(1, Math.round((upright ? x1 - x0 : y1 - y0) / 2.6));
  for (let line = 0; line < count; line += 1) {
    const phase = random() * 9;
    const k = (line + 0.5) / count;
    plate.broken(30, (t) => {
      const wave = 0.05 * Math.sin(t * 7 + phase);
      return [upright ? [lerp(x0, x1, k + wave / count), lerp(y0, y1, t)] : [lerp(x0, x1, t), lerp(y0, y1, k + wave / count)], tone - 0.25 + 0.4 * Math.sin(t * 13 + phase)];
    }, weight * 0.8);
  }
  plate.contour(dense(shape, 4), weight * 0.8, weight * 1.4);
}

export function table(frame: Frame): Plate {
  const plate = new Plate();
  const { width: w, height: h, head: s, weight } = frame;
  const [x0, x1] = [PLACE.table[0] * w, PLACE.table[1] * w];
  const [top, foot] = [frame.table, (LEVEL.stand + 0.005) * h];
  const leg = (x: number, y: number, k: number): void => {
    turned(plate, x, y, y - top - s * 0.3, [0.09, 0.13, 0.1, 0.16, 0.1, 0.12, 0.15, 0.13, 0.17, 0.12, 0.17, 0.19, 0.19].map((part) => part * s), { weight: weight * k, tone: k < 1 ? -0.25 : 0, gap: 2.2 });
  };
  /* the far legs, the near ones, and the frame that joins them */
  leg(x0 + s * 0.62, foot - s * 0.34, 0.75);
  leg(x1 - s * 0.62, foot - s * 0.34, 0.75);
  leg(x0 + s * 0.24, foot, 1);
  leg(x1 - s * 0.24, foot, 1);
  plank(plate, [x0 + s * 0.08, top + s * 0.14, x1 - s * 0.08, top + s * 0.52], weight, 12, 0.5);
  const mid = (x0 + x1) / 2;
  plate.cut([[mid - s * 0.6, top + s * 0.2], [mid - s * 0.6, top + s * 0.47], [mid + s * 0.6, top + s * 0.47], [mid + s * 0.6, top + s * 0.2]], () => weight * 0.9);
  plate.form(ellipse(mid, top + s * 0.34, s * 0.07, s * 0.07, 0, 0, TAU, 10).slice(0, -1), weight * 0.9, weight * 1.2);
  /* the board of the table, seen a little from above */
  const board: Pt[] = [[x0 + s * 0.12, top - s * 0.2], [x1 - s * 0.12, top - s * 0.2], [x1 + s * 0.1, top], [x0 - s * 0.1, top]];
  plate.cover(board);
  const lines = Math.max(3, Math.round((s * 0.2) / 1.7));
  plate.swell(lines, 24, (k, t) => [lerp(lerp(board[0][0], board[3][0], k), lerp(board[1][0], board[2][0], k), t), lerp(board[0][1], board[3][1], k)], (_k, t) => 0.75 + 0.35 * Math.sin(t * 15) * Math.sin(t * 5 + 1), weight * 1.1);
  plank(plate, [x0 - s * 0.1, top, x1 + s * 0.1, top + s * 0.15], weight, 14, 0.7);
  plate.cut([board[0], board[1]], () => weight * 0.9);
  plate.cut([[x0 - s * 0.1, top], [x1 + s * 0.1, top]], () => weight * 1.7);
  return plate;
}

/** An oil lamp with a glass chimney. The flame itself moves and is drawn apart. */
export function lamp(frame: Frame): Plate {
  const plate = new Plate([0.1, -0.85, 0.6]);
  const { head: s, weight, flame: [x, y] } = frame;
  const foot = frame.table - s * 0.08;
  const collar = y + s * 0.34;
  /* foot, stem, a glass bowl for the oil, and the burner */
  turned(plate, x, foot, foot - collar, [0.56, 0.54, 0.3, 0.14, 0.12, 0.2, 0.46, 0.55, 0.5, 0.32, 0.22, 0.26, 0.24].map((part) => part * s), { weight, gap: 2.1, tone: 0.12, stations: 52 });
  plate.cut(ellipse(x, foot - s * 0.02, s * 0.56, s * 0.09, 0, 0, Math.PI, 16), () => weight * 1.4);
  /* the chimney: only its two sides, so that the glass stays clear */
  const glass: Pt[] = [[0.2, 0], [0.33, -0.3], [0.3, -0.62], [0.17, -0.95], [0.145, -1.4], [0.17, -1.52]];
  const shape = (way: 1 | -1): Pt[] => curve(glass, false, 7).map(([px, py]) => [x + way * px * s, collar + py * s] as Pt);
  plate.cover([...shape(-1), ...shape(1).reverse()]);
  plate.cut(shape(-1), (t) => weight * (1.25 - 0.4 * t));
  plate.cut(shape(1), (t) => weight * (1.25 - 0.4 * t));
  plate.cut(ellipse(x, collar - 1.52 * s, s * 0.17, s * 0.045, 0, 0, TAU, 14), () => weight * 0.9);
  if (s > 17) {
    plate.cut(curve([[x - s * 0.22, collar - s * 0.24], [x - s * 0.24, collar - s * 0.42], [x - s * 0.17, collar - s * 0.66]], false, 6), weight * 0.8, 'shade');
    plate.cut([[x + s * 0.08, collar - s * 1.02], [x + s * 0.07, collar - s * 1.4]], weight * 0.7, 'shade');
  }
  return plate;
}

/** The outline of the flame. `sway` runs from -1 to 1. */
export function flame(frame: Frame, sway: number, high = 1): Pt[] {
  const { head: s, flame: [x, y] } = frame;
  const shape: Pt[] = [[0, 0.24], [0.1, 0.17], [0.135, 0.03], [0.08 + 0.02 * sway, -0.16], [0.01 + 0.06 * sway, -0.42 * high], [-0.07 + 0.03 * sway, -0.17], [-0.135, 0.02], [-0.1, 0.17]];
  return curve(shape.map(([px, py]) => [x + px * s, y + py * s] as Pt), true, 5);
}

/** A jug for water; the origin is the middle of its foot. */
export function jug(frame: Frame): Plate {
  const plate = new Plate();
  const { head: s, weight } = frame;
  const handle = new Body([[-0.24, -1.06], [-0.6, -1.0], [-0.62, -0.62], [-0.38, -0.42]].map(([x, y]) => [x * s, y * s] as Pt), () => 0.055 * s, undefined, 20);
  plate.form(handle.outline(0, 1, 16), weight * 0.8, weight * 1.2);
  turned(plate, 0, 0, s * 1.12, [0.3, 0.32, 0.4, 0.45, 0.44, 0.36, 0.25, 0.22, 0.24, 0.28].map((part) => part * s), { weight, gap: 2.1, stations: 34 });
  /* the spout */
  plate.form(curve([[0.22, -1.12], [0.42, -1.2], [0.3, -0.98], [0.23, -0.86]].map(([x, y]) => [x * s, y * s] as Pt), true, 4), weight * 0.8, weight * 1.3);
  plate.form(ellipse(0.02 * s, -1.12 * s, 0.27 * s, 0.06 * s, 0, 0, TAU, 16).slice(0, -1), weight * 0.9, weight * 1.1);
  return plate;
}

/** Water that runs out of the fallen jug and over the edge of the table, and breaks into drops. */
export function spill(frame: Frame): Plate {
  const plate = new Plate();
  const { head: s, weight } = frame;
  const strands = s > 17 ? 5 : 3;
  for (let strand = 0; strand < strands; strand += 1) {
    const k = strand / (strands - 1);
    const fall = [1.7, 2.35, 1.35, 2.0, 1.1][strand];
    plate.cut(curve([[0.05, -0.02 + 0.05 * k], [-0.36 - 0.1 * k, 0.01 + 0.05 * k], [-0.6 - 0.24 * k, 0.2], [-0.7 - 0.32 * k, 0.4 + fall * 0.4], [-0.73 - 0.35 * k, fall]].map(([x, y]) => [x * s, y * s] as Pt), false, 7), (t) => weight * (0.95 - 0.55 * t) * Math.min(1, 0.4 + 6 * t));
  }
  for (const [x, y, k] of [[-0.86, 2.0, 1], [-0.76, 2.66, 1.2], [-1.02, 1.72, 0.9], [-0.94, 2.56, 1], [-1.1, 2.28, 0.8]] as const) plate.form(curve([[0, -0.1], [0.045, 0.01], [0, 0.055], [-0.045, 0.01]].map(([px, py]) => [(x + px * k) * s, (y + py * k) * s] as Pt), true, 3), weight * 0.7, weight * 0.9);
  return plate;
}

/** A plain chair seen from the side, its back to the left; the origin is the floor under the middle of its seat. */
export function chair(frame: Frame): Plate {
  const plate = new Plate();
  const { head: s, weight } = frame;
  const put = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [x * s, y * s] as Pt);
  const rod = (points: readonly Pt[], wide: number, k: number): void => {
    const body = new Body(put(points), () => (wide * s) / 2, undefined, 24);
    const outline = body.outline(0, 1, 20);
    plate.cover(outline);
    plate.swell(s > 17 ? 2 : 1, 14, (row, t) => body.at(t, row * 1.3 - 0.35), (_row, t) => 0.55 * k + 0.2 * Math.sin(t * 9), weight * 0.9);
    plate.contour(outline, weight * 0.75 * k, weight * 1.35 * k);
  };
  /* the far side */
  rod([[1.0, -0.2], [0.98, -2.1]], 0.15, 0.75);
  rod([[-0.5, -0.2], [-0.47, -2.1], [-0.72, -4.2]], 0.15, 0.75);
  for (const y of [-4.05, -3.45, -2.85]) {
    const lean = (y + 2.1) * 0.119;
    const slat = curve(put([[-0.82 + lean, y + 0.14], [-0.66 + lean, y - 0.02], [-0.5 + lean, y - 0.06], [-0.48 + lean, y + 0.2], [-0.64 + lean, y + 0.25], [-0.8 + lean, y + 0.42]]), true, 3);
    plate.form(slat, weight * 0.8, weight * 1.1);
  }
  rod([[-0.78, -0.95], [0.78, -0.9]], 0.1, 0.8);
  /* the seat of plaited straw */
  const seat = put([[-0.56, -2.2], [1.08, -2.2], [0.9, -1.95], [-0.86, -1.95]]);
  plate.cover(seat);
  plate.hatch(seat, 0.9, 2.1, weight * 0.8, { tone: () => 0.75 });
  plate.contour(dense(seat, 5), weight * 0.9, weight * 1.5);
  plate.form(dense(put([[-0.9, -1.97], [0.92, -1.97], [0.92, -1.78], [-0.9, -1.78]]), 4), weight * 0.8, weight * 1.4);
  /* the near side */
  rod([[0.8, 0], [0.8, -1.8]], 0.17, 1);
  rod([[-0.82, 0], [-0.8, -1.95], [-1.05, -4.25]], 0.17, 1);
  rod([[-0.8, -1.25], [0.78, -1.2]], 0.1, 1);
  return plate;
}

/* ---------- the door ---------- */

/** The opening of the door as a closed form: upright sides and a low arch. */
export function doorway(frame: Frame, grow = 0): Pt[] {
  const [x0, x1] = [frame.door[0] - grow, frame.door[1] + grow];
  const foot = LEVEL.wall * frame.height;
  const spring = 0.235 * frame.height;
  const rise = 0.055 * frame.height + grow;
  const arch = Array.from({ length: 17 }, (_, index) => {
    const turn = Math.PI + (Math.PI * index) / 16;
    return [(x0 + x1) / 2 + (Math.cos(turn) * (x1 - x0)) / 2, spring + Math.sin(turn) * rise] as Pt;
  });
  return [[x0, foot], ...arch, [x1, foot]];
}

/** The door with its frame of cut stone. Open, it shows the night outside and its own edge. */
export function door(frame: Frame, open: boolean): Plate {
  const plate = new Plate();
  const { height: h, head: s, weight, narrow } = frame;
  const thick = 0.42 * s;
  const outer = doorway(frame, thick);
  const inner = doorway(frame);
  plate.cover(outer);
  /* the stones of the frame: upright blocks and a ring of wedges */
  const foot = LEVEL.wall * h;
  const spring = 0.235 * h;
  const [x0, x1] = frame.door;
  const stone = (points: readonly Pt[], seed: number, tone: number): void => {
    const shape = dense(points, 3);
    plate.hatch(shape, chance(seed)() * 0.8 - 0.4, narrow ? 2 : 2.4, weight * 0.95, { tone: () => tone });
    plate.contour(shape, weight * 0.8, weight * 1.3);
  };
  for (let row = 0; row < 5; row += 1) {
    const [a, b] = [lerp(foot, spring, row / 5), lerp(foot, spring, (row + 1) / 5)];
    stone([[x0 - thick, a - 0.8], [x0 - 1, a - 0.8], [x0 - 1, b + 0.8], [x0 - thick, b + 0.8]], 30 + row, 0.95);
    stone([[x1 + 1, a - 0.8], [x1 + thick, a - 0.8], [x1 + thick, b + 0.8], [x1 + 1, b + 0.8]], 40 + row, 0.55);
  }
  for (let wedge = 0; wedge < 7; wedge += 1) {
    const at = (list: readonly Pt[], k: number): Pt => {
      const spot = 1 + (k * 16);
      const index = Math.min(16, Math.floor(spot));
      return [lerp(list[index][0], list[index + 1][0], spot - index), lerp(list[index][1], list[index + 1][1], spot - index)];
    };
    const [a, b] = [wedge / 7 + 0.006, (wedge + 1) / 7 - 0.006];
    stone([at(outer, a), at(outer, (a + b) / 2), at(outer, b), at(inner, b), at(inner, (a + b) / 2), at(inner, a)], 50 + wedge, 0.9);
  }
  if (open) {
    plate.cover(inner);
    /* the threshold, and the edge of the door that has been pushed inward */
    plate.cut([[x0, foot], [x1, foot]], () => weight * 1.4);
    const leaf: Pt[] = [[x1 - 1, foot], [x1 - 1, spring + 1], [x1 - s * 0.42, spring + s * 0.1], [x1 - s * 0.42, foot + s * 0.34]];
    plate.cover(leaf);
    plate.hatch(leaf, Math.PI / 2, narrow ? 2.1 : 2.6, weight * 0.9, { tone: () => 0.8 });
    plate.contour(dense(leaf, 5), weight * 0.9, weight * 1.5);
    return plate;
  }
  const boards = 4;
  for (let board = 0; board < boards; board += 1) {
    const [a, b] = [lerp(x0, x1, board / boards) + 0.7, lerp(x0, x1, (board + 1) / boards) - 0.7];
    const top = (x: number): number => spring - Math.sqrt(Math.max(0, 1 - ((2 * (x - x0)) / (x1 - x0) - 1) ** 2)) * 0.055 * h + 1.5;
    const count = Math.max(2, Math.round((b - a) / 2.5));
    for (let line = 0; line < count; line += 1) {
      const x = lerp(a, b, (line + 0.5) / count);
      plate.broken(34, (t) => [[x + 0.4 * Math.sin(t * 9 + line * 2 + board), lerp(top(x), foot - 1, t)], 0.42 + 0.35 * Math.sin(t * 11 + line * 2.4 + board * 3)], weight * 0.9);
    }
    if (board) plate.cut([[a - 0.7, top(a)], [a - 0.7, foot - 1]], () => weight * 1.1);
  }
  plate.contour(dense(inner, 3), weight * 0.9, weight * 1.5);
  for (const y of [lerp(foot, spring, 0.2), lerp(foot, spring, 0.86)]) {
    /* an iron band that runs out in a point */
    const band = curve([[x1 - 1, y - s * 0.09], [x1 - s * 1.4, y - s * 0.06], [x1 - s * 2.1, y - s * 0.13], [x1 - s * 2.45, y], [x1 - s * 2.1, y + s * 0.13], [x1 - s * 1.4, y + s * 0.06], [x1 - 1, y + s * 0.09]], false, 4);
    plate.form(band, weight * 0.9, weight * 1.4);
  }
  const ring = ellipse(x0 + s * 0.5, lerp(foot, spring, 0.5), s * 0.14, s * 0.17, 0, 0, TAU, 14).slice(0, -1);
  plate.form(ring, weight * 1.0, weight * 1.5);
  return plate;
}

