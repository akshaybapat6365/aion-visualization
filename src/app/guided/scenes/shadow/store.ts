/*
 * What one life has put away: a chest with things in it, a rocking horse, a shelf
 * with jars, books and a doll, sacks, a barrel, a violin that nobody plays any
 * more, and a mirror under a cloth. Measures are in heads of the man; every thing
 * is drawn round the middle of its foot.
 */

import { LEVEL } from './compose';
import type { Frame } from './compose';
import { Body, Plate, TAU, chance, curve, dense, ellipse, lerp, place, profile, smooth } from './engrave';
import type { Pt } from './engrave';
import { drape } from './people';
import { plank, turned } from './things';

interface Bench {
  plate: Plate;
  s: number;
  weight: number;
}

const put = ({ s }: Bench, x: number, y: number, points: readonly Pt[], turn = 0): Pt[] => place(points, x, y, s, s, turn);

/** A jar closed with a cloth and a string. */
function jar(bench: Bench, x: number, y: number, wide: number, high: number, cloth = true): void {
  const { plate, s, weight } = bench;
  turned(plate, x, y, high * s, [0.74, 0.94, 1, 1, 0.96, 0.78, 0.6, 0.62].map((part) => (part * wide * s) / 2), { weight: weight * 0.9, gap: 2.1, stations: 22 });
  if (!cloth) return;
  const top = y - high * s;
  const r = wide * s * 0.36;
  const cap = curve([[x - r * 1.35, top + r * 0.62], [x - r * 0.92, top + r * 0.12], [x - r * 0.7, top - r * 0.42], [x, top - r * 0.66], [x + r * 0.7, top - r * 0.42], [x + r * 0.92, top + r * 0.12], [x + r * 1.35, top + r * 0.62], [x + r * 0.5, top + r * 0.44], [x - r * 0.4, top + r * 0.5]], true, 4);
  plate.form(cap, weight * 0.8, weight * 1.2);
  plate.cut([[x - r * 0.92, top + r * 0.12], [x, top + r * 0.24], [x + r * 0.92, top + r * 0.12]], () => weight * 1.1);
}

function books(bench: Bench, x: number, y: number, seed: number, count: number): void {
  const { plate, s, weight } = bench;
  const random = chance(seed);
  let left = x;
  for (let book = 0; book < count; book += 1) {
    const wide = (0.17 + 0.12 * random()) * s;
    const high = (0.92 + 0.36 * random()) * s;
    const turn = book === count - 1 ? 0.24 : 0;
    const base = left + (turn ? high * 0.24 : 0);
    const shape = place([[0, 0], [wide, 0], [wide, -high], [0, -high]], base, y, 1, 1, -turn);
    plate.form(dense(shape, 3), weight * 0.8, weight * 1.3);
    for (const k of [0.16, 0.24, 0.8]) plate.cut(place([[1, -high * k], [wide - 1, -high * k]], base, y, 1, 1, -turn), () => weight * 0.8);
    if (book % 2) plate.hatch(shape, Math.PI / 2 - turn, 2.2, weight * 0.75, { tone: () => 0.8 });
    left += wide + 0.6;
  }
}

/** A doll that sits on the edge of the board and lets her legs hang. */
function doll(bench: Bench, x: number, y: number): void {
  const { plate, s, weight } = bench;
  for (const side of [-1, 1]) {
    const leg = new Body(put(bench, x, y, [[0.12 * side, -0.1], [0.17 * side, 0.12], [0.16 * side, 0.5]]), () => 0.055 * s, undefined, 10);
    plate.form(leg.outline(0, 1, 8), weight * 0.7, weight * 1.1);
    plate.form(ellipse(x + 0.2 * side * s, y + 0.52 * s, 0.1 * s, 0.055 * s, 0, 0, TAU, 9).slice(0, -1), weight * 0.8, weight);
  }
  for (const side of [-1, 1]) {
    const arm = new Body(put(bench, x, y, [[0.14 * side, -0.66], [0.32 * side, -0.42], [0.34 * side, -0.12]]), () => 0.05 * s, undefined, 10);
    plate.form(arm.outline(0, 1, 8), weight * 0.7, weight * 1.1);
  }
  const dress = curve(put(bench, x, y, [[-0.12, -0.72], [0.12, -0.72], [0.2, -0.4], [0.38, 0.03], [0, 0.08], [-0.38, 0.03], [-0.2, -0.4]]), true, 4);
  plate.cover(dress);
  plate.hatch(dress, Math.PI / 2, 2.3, weight * 0.8, { tone: (px) => 0.5 + (px - x) / s });
  plate.contour(dress, weight * 0.8, weight * 1.3);
  plate.form(ellipse(x, y - 0.93 * s, 0.2 * s, 0.22 * s, 0, 0, TAU, 14).slice(0, -1), weight * 0.8, weight * 1.2);
  const hair = curve(put(bench, x, y, [[-0.24, -0.72], [-0.27, -0.98], [-0.12, -1.19], [0.12, -1.19], [0.27, -0.98], [0.24, -0.72], [0.17, -0.92], [0.02, -1.04], [-0.16, -0.94]]), true, 4);
  plate.form(hair, weight * 0.8, weight * 1.2);
  if (s > 17) for (const side of [-0.07, 0.07]) plate.cut(ellipse(x + side * s, y - 0.9 * s, 0.02 * s, 0.026 * s, 0, 0, TAU, 6), () => weight * 0.9);
}

function shelf(bench: Bench, x: number, y: number, wide: number, high: number): void {
  const { plate, s, weight } = bench;
  const [x0, x1] = [x - wide / 2, x + wide / 2];
  const boards = [y - high * 0.05, y - high * 0.4, y - high * 0.74];
  /* the back of the shelf is dark, so that the things on it stand out */
  plate.cover([[x0, y], [x1, y], [x1, y - high], [x0, y - high]]);
  for (let line = 1; line < 5; line += 1) plate.broken(20, (t) => [[lerp(x0, x1, line / 5), lerp(y, y - high, t)], 0.18 + 0.2 * Math.sin(t * 9 + line * 2)], weight * 0.7);
  for (const board of boards) plank(plate, [x0, board, x1, board + s * 0.13], weight * 0.95, Math.round(board), 0.6);
  for (const side of [x0, x1]) plank(plate, [side - s * 0.09, y - high - s * 0.08, side + s * 0.09, y + s * 0.02], weight * 0.95, Math.round(side), 0.6);
  const at = (k: number): number => lerp(x0 + s * 0.2, x1 - s * 0.2, k);
  jar(bench, at(0.08), boards[2], 0.52, 0.72);
  jar(bench, at(0.24), boards[2], 0.46, 0.52);
  jar(bench, at(0.41), boards[2], 0.56, 0.82);
  turned(plate, at(0.6), boards[2], s * 0.94, [0.17, 0.2, 0.2, 0.19, 0.12, 0.06, 0.055, 0.07].map((k) => k * s), { weight: weight * 0.9, gap: 2.2, stations: 20 });
  jar(bench, at(0.76), boards[2], 0.42, 0.6);
  jar(bench, at(0.92), boards[2], 0.5, 0.76);
  books(bench, at(0.0), boards[1], 7, 5);
  doll(bench, at(0.6), boards[1]);
  jar(bench, at(0.88), boards[1], 0.62, 0.86);
  /* below: a crock and a small box with a lock */
  turned(plate, at(0.17), boards[0], s * 0.98, [0.36, 0.44, 0.47, 0.46, 0.4, 0.33, 0.37].map((k) => k * s), { weight, gap: 2.2, stations: 24 });
  plank(plate, [at(0.42), boards[0] - s * 0.72, at(0.92), boards[0] - s * 0.02], weight, 31, 0.6);
  plate.cut([[at(0.42), boards[0] - s * 0.52], [at(0.92), boards[0] - s * 0.52]], () => weight * 1.2);
  plate.form(ellipse(at(0.67), boards[0] - s * 0.45, s * 0.08, s * 0.1, 0, 0, TAU, 8).slice(0, -1), weight, weight * 1.2);
}

/** A chest with iron bands. Its lid does not quite close: a sleeve hangs out. */
function chest(bench: Bench, x: number, y: number, wide: number): void {
  const { plate, s, weight } = bench;
  const [x0, x1] = [x - wide / 2, x + wide / 2];
  const [front, lid] = [y - 1.12 * s, y - 1.24 * s];
  plank(plate, [x0, front, x1, y], weight, 3, 0.7);
  for (const k of [0.36, 0.7]) plate.cut([[x0 + 1, lerp(front, y, k)], [x1 - 1, lerp(front, y, k)]], () => weight * 1.1);
  const dome = [...ellipse(x, lid, wide / 2 + s * 0.05, 0.62 * s, -0.035, Math.PI, TAU, 22)];
  plate.cover(dome);
  const rows = Math.max(3, Math.round((0.62 * s) / 2.4));
  for (let row = 0; row < rows; row += 1) {
    const k = (row + 0.5) / rows;
    plate.broken(30, (t) => [[x + (wide / 2) * Math.cos(Math.PI * (1 + t)) * Math.sqrt(1 - (k * 0.96) ** 2) * 0.99, lid - 0.62 * s * k * 0.96 - 0.035 * (wide / 2) * Math.cos(Math.PI * (1 + t))], 0.35 + 0.45 * k + 0.25 * Math.sin(t * 11 + row)], weight * 0.95);
  }
  plate.contour(dome, weight * 0.9, weight * 1.6);
  for (const k of [0.17, 0.83]) {
    const bx = lerp(x0, x1, k);
    const up = lid - Math.sqrt(1 - (2 * k - 1) ** 2) * 0.62 * s;
    plate.form(dense([[bx - s * 0.1, up], [bx + s * 0.1, up], [bx + s * 0.1, lid], [bx - s * 0.1, lid]], 3), weight * 0.9, weight * 1.2);
    plate.form(dense([[bx - s * 0.1, front], [bx + s * 0.1, front], [bx + s * 0.1, y], [bx - s * 0.1, y]], 3), weight * 0.9, weight * 1.2);
  }
  plate.form(curve([[x - s * 0.18, front - s * 0.12], [x + s * 0.18, front - s * 0.12], [x + s * 0.16, front + s * 0.24], [x, front + s * 0.36], [x - s * 0.16, front + s * 0.24]], true, 4), weight, weight * 1.5);
  plate.cut(ellipse(x, front + s * 0.08, s * 0.05, s * 0.06, 0, 0, TAU, 8), () => weight);
  /* the sleeve */
  const sleeve = new Body(put(bench, x0 + wide * 0.31, front, [[0.02, -0.1], [-0.02, 0.3], [0.08, 0.72]]), profile([0.12, 0.15, 0.17].map((k) => k * s)), undefined, 16);
  plate.cover(sleeve.outline(0, 1, 12));
  plate.round(sleeve, 2.2, weight * 0.7, { bulge: 0.6 });
  plate.rails(sleeve, 0, 1, weight, weight * 1.4);
  plate.cut(sleeve.edge(0, 1, 1, 1).length ? [sleeve.at(1, -1), sleeve.at(1, 0), sleeve.at(1, 1)] : [], () => weight * 1.2);
}

function sack(bench: Bench, x: number, y: number, wide: number, high: number, lean: number, seed: number): void {
  const { plate, s, weight } = bench;
  const w = wide / 2;
  const shape = curve(put(bench, x, y, [[-w * 0.86, 0], [-w * 1.04, -high * 0.3], [-w * 0.84, -high * 0.62], [-w * 0.24 + lean, -high * 0.83], [-w * 0.42 + lean, -high], [lean * 1.1, -high * 0.95], [w * 0.4 + lean, -high * 1.02], [w * 0.24 + lean, -high * 0.83], [w * 0.88, -high * 0.6], [w * 1.03, -high * 0.28], [w * 0.88, 0]]), true, 6);
  plate.cover(shape);
  const neck = put(bench, x, y, [[lean, -high * 0.83]])[0];
  const random = chance(seed);
  /* folds fall from the tied neck and lose themselves in the belly */
  const folds = Math.max(6, Math.round((wide * s) / 2.6));
  for (let fold = 0; fold < folds; fold += 1) {
    const k = (fold + 0.5) / folds;
    const out = (2 * k - 1) * w * 0.94;
    const line = curve([[neck[0] + (2 * k - 1) * w * 0.2 * s, neck[1] + 1], ...put(bench, x, y, [[lerp(lean, out, 0.72), -high * 0.62], [out, -high * 0.3], [out * 0.9, -0.03]])], false, 9);
    const long = 0.35 + 0.65 * random();
    plate.broken(line.length - 1, (t) => [line[Math.round(t * (line.length - 1))], (t < long ? 0.75 : 0.28) - 0.75 * (1 - k) ** 2 + 0.14 * Math.sin(t * 9 + fold)], weight * 0.95);
  }
  plate.contour(shape, weight * 0.85, weight * 1.5);
  plate.cut(put(bench, x, y, [[-w * 0.27 + lean, -high * 0.84], [lean, -high * 0.8], [w * 0.27 + lean, -high * 0.84]]), () => weight * 1.8);
}

function barrel(bench: Bench, x: number, y: number, wide: number, high: number): void {
  const { plate, s, weight } = bench;
  const body = new Body([[x, y], [x, y - (high * s) / 2], [x, y - high * s]], profile([0.82, 0.95, 1, 0.95, 0.82].map((k) => (k * wide * s) / 2)), undefined, 30);
  const outline = body.outline(0, 1, 24);
  plate.cover(outline);
  const staves = Math.max(5, Math.round((wide * s) / 4));
  for (let stave = 0; stave <= staves; stave += 1) {
    const v = Math.sin(((stave / staves) * 2 - 1) * 1.45);
    plate.broken(24, (t) => [body.at(t, v), 0.75 - body.shade(t, v, plate.light) * 1.1 + 0.15 * Math.sin(t * 12 + stave * 2)], weight * 1.05);
  }
  plate.contour(outline, weight * 0.9, weight * 1.6);
  for (const u of [0.13, 0.27, 0.73, 0.87]) {
    const hoop = (off: number): Pt[] => Array.from({ length: 13 }, (_, index) => {
      const v = -1 + index / 6;
      const [px, py] = body.at(u + off, v);
      return [px, py + 0.09 * s * Math.sqrt(1 - v * v)] as Pt;
    });
    plate.form([...hoop(0.022), ...hoop(-0.022).reverse()], weight * 0.8, weight * 1.1);
  }
  plate.form(ellipse(x, y - high * s, wide * s * 0.41, s * 0.1, 0, 0, TAU, 18).slice(0, -1), weight * 0.9, weight * 1.3);
}

/** A horse on rockers, with a mane of wool and a small saddle. */
function rockingHorse(bench: Bench, x: number, y: number, k: number): void {
  const { plate, weight } = bench;
  const b: Bench = { plate, s: bench.s * k, weight };
  const s = b.s;
  const at = (points: readonly Pt[]): Pt[] => put(b, x, y, points);
  /* two rockers with a rung between them */
  const rocker = (dx: number, dy: number, w: number): void => {
    const line = at([[-1.35, -0.36], [-0.9, -0.12], [-0.3, 0], [0.3, 0], [0.9, -0.12], [1.35, -0.36]].map(([px, py]) => [px + dx, py + dy] as Pt));
    const body = new Body(line, () => 0.065 * s, undefined, 40);
    plate.form(body.outline(0, 1, 30), weight * w, weight * w * 1.5);
  };
  rocker(0.12, -0.12, 0.7);
  const leg = (points: readonly Pt[], w: number): void => {
    const body = new Body(at(points), profile([0.16, 0.11, 0.075, 0.07, 0.085].map((part) => part * s)), undefined, 20);
    plate.form(body.outline(0, 1, 16), weight * w, weight * w * 1.5);
  };
  leg([[-0.42, -1.2], [-0.62, -0.72], [-0.74, -0.24]], 0.75);
  leg([[0.5, -1.2], [0.82, -0.78], [0.86, -0.28]], 0.75);
  const tail = new Body(at([[-0.72, -1.46], [-1.0, -1.42], [-1.1, -1.0], [-1.02, -0.66]]), profile([0.05, 0.11, 0.12, 0.02].map((part) => part * s)), undefined, 20);
  plate.cover(tail.outline(0, 1, 14));
  for (const v of [-1, -0.35, 0.35, 1]) plate.cut(tail.edge(v, 0, 1, 14), weight * 0.95);
  /* body, neck and head in one outline */
  const shape = curve(at([[-0.74, -1.5], [-0.42, -1.6], [0, -1.5], [0.34, -1.6], [0.5, -1.94], [0.66, -2.3], [0.76, -2.52], [0.82, -2.36], [0.98, -2.24], [1.24, -1.98], [1.27, -1.86], [1.12, -1.8], [0.93, -1.9], [0.82, -1.72], [0.72, -1.4], [0.6, -1.12], [0.2, -1.02], [-0.3, -1.04], [-0.66, -1.1], [-0.82, -1.3]]), true, 6);
  plate.cover(shape);
  plate.hatch(shape, 0.5, 2.2, weight * 0.75, { tone: (_px, py) => 0.3 + 0.75 * smooth(y - 1.4 * s, y - 1.05 * s, py) + 0.25 * smooth(y - 1.8 * s, y - 2.2 * s, py), bend: 0.05 });
  plate.contour(shape, weight * 0.9, weight * 1.5);
  leg([[-0.52, -1.18], [-0.72, -0.62], [-0.88, -0.12]], 1);
  leg([[0.42, -1.16], [0.7, -0.66], [0.76, -0.1]], 1);
  for (let lock = 0; lock < 6; lock += 1) {
    const t = lock / 5;
    const [mx, my] = [lerp(0.7, 0.3, t), lerp(-2.42, -1.62, t)];
    plate.form(curve(at([[mx, my], [mx - 0.2, my + 0.06], [mx - 0.25, my + 0.27], [mx - 0.1, my + 0.2], [mx + 0.03, my + 0.16]]), true, 3), weight * 0.8, weight * 1.1);
  }
  const saddle = curve(at([[-0.34, -1.64], [0.02, -1.53], [0.24, -1.62], [0.24, -1.4], [0.1, -1.16], [-0.18, -1.16], [-0.32, -1.38]]), true, 4);
  plate.form(saddle, weight * 0.9, weight * 1.4);
  plate.cut(at([[-0.04, -1.16], [-0.02, -0.98]]), () => weight);
  if (s > 17) {
    plate.cut(ellipse(...(at([[0.93, -2.13]])[0] as [number, number]), 0.028 * s, 0.028 * s, 0, 0, TAU, 7), () => weight);
    plate.cut(at([[1.03, -1.86], [1.0, -2.04], [0.92, -2.2]]), weight * 0.9);
    plate.cut(at([[1.0, -2.04], [0.72, -1.86], [0.44, -1.64]]), weight * 0.9);
  }
  rocker(0, 0, 1);
}

/** A violin and its bow on a nail in the wall. */
function violin(bench: Bench, x: number, y: number, k: number): void {
  const { plate, weight } = bench;
  const b: Bench = { plate, s: bench.s * k, weight };
  const s = b.s;
  const turn = 0.12;
  const at = (points: readonly Pt[]): Pt[] => put(b, x, y, points, turn);
  plate.cut(at([[0.52, -2.5], [0.58, -1.3], [0.55, -0.1]]), () => weight * 1.4);
  plate.cut(at([[0.6, -2.46], [0.64, -1.3], [0.6, -0.14]]), () => weight * 0.6);
  const half: Pt[] = [[0, 0], [0.22, -0.02], [0.38, -0.16], [0.41, -0.36], [0.33, -0.52], [0.24, -0.64], [0.25, -0.78], [0.33, -0.9], [0.31, -1.1], [0.18, -1.22], [0, -1.24]];
  const shape = [...curve(half, false, 4), ...curve(half.map(([px, py]) => [-px, py] as Pt), false, 4).reverse()];
  plate.cover(at(shape));
  plate.hatch(at(shape), Math.PI / 2 + turn, 2.2, weight * 0.75, { tone: (px) => 0.45 + ((px - x) / s) * 0.9 });
  plate.contour(at(shape), weight * 0.9, weight * 1.5);
  const neck = at([[-0.05, -0.55], [0.05, -0.55], [0.035, -1.98], [-0.035, -1.98]]);
  plate.form(neck, weight * 0.8, weight * 1.1);
  plate.form(ellipse(...(at([[0, -2.06]])[0] as [number, number]), 0.07 * s, 0.1 * s, turn, 0, TAU, 10).slice(0, -1), weight * 0.9, weight * 1.2);
  for (const side of [-1, 1]) {
    plate.cut(at([[side * 0.2, -0.42], [side * 0.14, -0.52], [side * 0.18, -0.68]]), weight * 1.2);
    plate.cut(at([[side * 0.04, -1.98], [side * 0.14, -2.0]]), () => weight * 0.9);
  }
  plate.cut(at([[-0.12, -0.44], [0.12, -0.44]]), () => weight * 1.2);
}

/** A tall mirror that leans on the wall, half under a cloth. */
function mirror(bench: Bench, x: number, y: number, wide: number, high: number): void {
  const { plate, s, weight } = bench;
  const w = wide / 2;
  const outer = curve(put(bench, x, y, [[-w, -0.02], [-w, -high * 0.5], [-w * 0.94, -high * 0.82], [-w * 0.5, -high * 0.98], [0, -high * 1.02], [w * 0.5, -high * 0.98], [w * 0.94, -high * 0.82], [w, -high * 0.5], [w, -0.02]]), false, 6);
  plate.form(outer, weight * 0.9, weight * 1.6);
  const inner = outer.map(([px, py]) => [lerp(x, px, 0.78), lerp(y - (high * s) / 2, py, 0.88)] as Pt);
  plate.contour(inner, weight * 0.8, weight * 1.1);
  /* two streaks of light on the glass */
  for (const k of [-0.1, 0.06, 0.16]) plate.cut(put(bench, x, y, [[w * (k - 0.3), -high * 0.14], [w * (k + 0.24), -high * 0.36]]), weight * 0.85);
  const tool = { plate, s, weight };
  const shift = (points: readonly Pt[]): Pt[] => points.map(([px, py]) => [px + x / s, py + y / s] as Pt);
  drape(tool, shift([[-w * 0.98, -high * 0.86], [-w * 1.2, -high * 0.6], [-w * 1.25, -high * 0.2]]), shift([[w * 0.5, -high * 1.0], [w * 0.42, -high * 0.74], [w * 0.2, -high * 0.5]]), { pleats: 3, from: 0.05, dim: 0.2, bright: 0.85, hem: 0.16, gap: 2.3 });
  drape(tool, shift([[-w * 0.2, -high * 1.04], [-w * 0.1, -high * 0.9], [w * 0.3, -high * 0.66]]), shift([[w * 0.7, -high * 0.97], [w * 1.14, -high * 0.8], [w * 1.2, -high * 0.5]]), { pleats: 2, from: 0.05, phase: 1, dim: 0.3, bright: 0.95, hem: 0.12, gap: 2.3 });
}

/** Everything in the cellar, from left to right. The place round the feet of the shadow stays free. */
export function stores(frame: Frame): Plate {
  const plate = new Plate([-0.45, -0.7, 0.55]);
  const { width: w, height: h, head: s, weight, narrow } = frame;
  const bench: Bench = { plate, s, weight: weight * 0.95 };
  const y = LEVEL.store * h;
  chest(bench, 0.074 * w, y, Math.min(3.5 * s, 0.128 * w));
  violin(bench, 0.052 * w, y - 2.35 * s, 0.86);
  rockingHorse(bench, 0.374 * w, y + 0.06 * s, narrow ? 0.94 : 1.12);
  shelf(bench, 0.536 * w, y, 0.166 * w, 4.05 * s);
  mirror(bench, 0.842 * w, y - 0.05 * s, narrow ? 1.7 : 2.1, 3.5);
  barrel(bench, 0.762 * w, y - 0.06 * s, 1.7, 2.3);
  sack(bench, 0.7 * w, y - 0.02 * s, 1.9, 2.05, 0.1, 4);
  sack(bench, 0.662 * w, y + 0.1 * s, 1.7, 1.45, -0.12, 9);
  return plate;
}

