/*
 * The house, cut open from the attic beam to the rock: one room with a lit stone
 * wall, the floor with its broken boards, a store cellar, and under it a cave
 * that nobody built.
 */

import { EDGE, GAP, LEVEL, PLACE } from './compose';
import type { Frame } from './compose';
import { Plate, TAU, chance, clamp, ellipse, lerp } from './engrave';
import type { Pt } from './engrave';
import { NECK, POSES, leaning } from './people';
import { brightness, engraveStone, stones } from './wall';
import type { Stone, WallLight } from './wall';

/* ---------- wood ---------- */

/** Wood in long lines that flow round its knots. */
function grain(plate: Plate, [x0, y0, x1, y1]: readonly [number, number, number, number], count: number, seed: number, lit: (x: number, y: number) => number, width: number): void {
  const random = chance(seed);
  const high = y1 - y0;
  const several = Math.max(1, Math.round((x1 - x0) / (high * 7)));
  const knots = Array.from({ length: several }, (_, index) => [lerp(x0, x1, (index + 0.25 + 0.5 * random()) / several), lerp(y0, y1, 0.3 + 0.4 * random()), high * (0.16 + 0.14 * random())] as const);
  const parts = Math.max(8, Math.round((x1 - x0) / 9));
  for (let line = 0; line < count; line += 1) {
    const y = lerp(y0, y1, (line + 0.5) / count);
    const phase = random() * 9;
    plate.broken(parts, (t) => {
      const x = lerp(x0, x1, t);
      let py = y + high * 0.03 * Math.sin(x * 0.012 + phase);
      for (const [kx, ky, r] of knots) {
        const near = Math.exp(-(((x - kx) / (r * 2.6)) ** 2));
        py += Math.sign(y - ky || 1) * near * Math.max(0, r - Math.abs(y - ky) * 0.55);
      }
      return [[x, clamp(py, y0 + 0.4, y1 - 0.4)], lit(x, y) + 0.32 * Math.sin(x * 0.031 + phase * 2) * Math.sin(x * 0.0117 + phase) - 0.22];
    }, width, 'shade');
  }
  for (const [kx, ky, r] of knots) for (const k of [0.62, 0.3]) plate.cut(ellipse(kx, ky, r * k * 1.7, r * k * 0.8, 0, 0, TAU, 14), () => width * 0.8, 'shade');
}

/** The beam under the roof, held by pegs. */
export function beam(frame: Frame): Plate {
  const plate = new Plate();
  const { width: w, height: h, weight } = frame;
  const [x0, x1] = [EDGE.left * w, EDGE.right * w];
  const [y0, y1] = [0.002 * h, LEVEL.beam * h];
  const box: readonly [number, number, number, number] = [x0, y0, x1, y1];
  plate.cover([[x0, EDGE.top * h], [x1, EDGE.top * h], [x1, y1 + 2.5], [x0, y1 + 2.5]]);
  /* boards of the attic floor */
  grain(plate, [x0, EDGE.top * h, x1, y0 - 2], frame.narrow ? 4 : 6, 3, () => 0.6, weight * 0.8);
  grain(plate, box, frame.narrow ? 6 : 10, 5, (x) => frame.dusk * (0.5 + 0.5 * Math.exp(-(((x - frame.light.x) / (0.5 * w)) ** 2))), weight * 1.05);
  plate.cut([[x0, y0], [x1, y0]], () => weight * 1.1);
  plate.cut(Array.from({ length: 60 }, (_, index) => [lerp(x0, x1, index / 59), y1 + 0.5 * Math.sin(index * 1.7)] as Pt), () => weight * 1.8);
  for (const k of [0.06, 0.36, 0.72, 0.965]) for (const side of [-0.008, 0.008]) plate.form(ellipse((k + side) * w, lerp(y0, y1, 0.5), 0.0035 * h, 0.0035 * h, 0, 0, TAU, 10).slice(0, -1), weight * 0.8, weight * 1.1);
  return plate;
}

/* ---------- the room ---------- */

/** The courses of the wall. Behind the head of the shadow and behind the hand that it throws up lies one large stone each, so that no joint runs into the profile or the fingers, and the wall is whole where the head is missing. */
export const wallStones = (frame: Frame): Stone[] => {
  const s = frame.shadeHead;
  const [x, y] = [PLACE.shadow * frame.width, LEVEL.store * frame.height];
  const [nx, ny] = [x + NECK[0] * s, y + NECK[1] * s];
  const [wrist, elbow] = [2, 1].map((joint) => leaning(POSES.thrown)(POSES.thrown.right[joint]));
  const [hx, hy] = [x + wrist[0] * s, y + wrist[1] * s];
  const rise = (wrist[1] - elbow[1]) / (wrist[0] - elbow[0]);
  return stones(0, frame.width, LEVEL.beam * frame.height + 2, LEVEL.wall * frame.height, frame.narrow ? 7 : 8, 7, [
    { x0: nx - 1.15 * s, x1: nx + 1.6 * s, y0: ny - 1.2 * s, y1: ny - 0.05 * s, angle: -0.6 },
    { x0: hx - 0.45 * s, x1: hx + 1.3 * s, y0: hy + (0.7 * rise - 0.4) * s, y1: hy, angle: 0.55 },
  ]);
};

/** The stones of the wall in portions, so that a slow device can engrave them bit by bit. */
export function wall(frame: Frame, from: number, to: number): Plate {
  const plate = new Plate();
  for (const stone of wallStones(frame).slice(from, to)) engraveStone(plate, stone, frame.light, frame.narrow ? 2.25 : 2.6, frame.weight);
  return plate;
}

/** The end of a broken board, from its upper to its lower edge: long splinters with the grain. */
function splinters(x: number, y0: number, y1: number, way: 1 | -1, long: number, random: () => number): Pt[] {
  const count = 6;
  return Array.from({ length: count + 1 }, (_, index) => [x + way * long * (index % 2 ? 0.35 + 0.75 * random() : -0.35 * random()), lerp(y0, y1, index / count)] as Pt);
}

/** Floor boards that run along the wall, broken where the shadow goes down, and the ends of the joists that carry them. */
export function floor(frame: Frame): Plate {
  const plate = new Plate();
  const { width: w, height: h, weight, narrow, light } = frame;
  const random = chance(17);
  const [y0, y1] = [LEVEL.wall * h, LEVEL.front * h];
  const rows = narrow ? 4 : 5;
  const eye: Pt = [0.5 * w, 0.26 * h];
  const [g0, g1] = [GAP[0] * w, GAP[1] * w];
  const edge = (row: number): number => lerp(y0, y1, (row / rows) ** 1.25);
  for (let row = 0; row < rows; row += 1) {
    const [a, b] = [edge(row) + 0.9, edge(row + 1) - 0.4];
    const long = (narrow ? 7 : 13) * (0.8 + row * 0.12);
    for (const [from, to, side] of [[0, g0, -1], [g1, w, 1]] as const) {
      const at = side < 0 ? to + (random() - 0.6) * long : from + (random() - 0.4) * long;
      const torn = splinters(at, a, b, side < 0 ? 1 : -1, long, random);
      plate.cover(side < 0 ? [[from, a], ...torn, [from, b]] : [[to, a], ...torn, [to, b]]);
      const lines = Math.max(2, Math.round((b - a) / (narrow ? 1.9 : 2.3)));
      const inner = side < 0 ? [from, a, at + long * 0.1, b] as const : [at - long * 0.1, a, to, b] as const;
      grain(plate, inner, lines, 40 + row * 2 + (side > 0 ? 1 : 0), (x, y) => 0.16 + 0.74 * brightness(light, x, y), weight * 0.95);
      plate.cut(torn, () => weight * 1.2);
      const last = torn[torn.length - 1];
      plate.cut(side < 0 ? [[from, b], last] : [last, [to, b]], () => weight * (row === rows - 1 ? 1.9 : 0.9));
      /* here and there two boards of one row meet; the joints point at the eye */
      for (let x = from + (0.1 + 0.16 * random()) * w; x < to - 0.05 * w; x += (0.24 + 0.2 * random()) * w) {
        const slope = (py: number): number => eye[0] + ((x - eye[0]) * (py - eye[1])) / (b - eye[1]);
        plate.cut([[slope(a), a], [x, b]], () => weight * 2.6, 'cover');
        plate.cut([[slope(a) + 1.4, a], [x + 1.4, b]], () => weight * 0.75);
      }
    }
  }
  /* the cut edge of the floor with the ends of the joists; it goes on over the gap, before which the boards are broken */
  const [z0, z1] = [LEVEL.front * h + 0.6, LEVEL.under * h];
  const size = z1 - z0;
  const apart = (narrow ? 0.092 : 0.078) * w;
  const [left, right] = [g0 - size * 0.3, g1 + size * 0.3];
  plate.cover([[left - size, z0 - 1], [right + size, z0 - 1], [right + size, z1], [left - size, z1]]);
  plate.cut(Array.from({ length: 12 }, (_, index) => [lerp(left - size, right + size, index / 11), y1 - 0.4] as Pt), () => weight * 1.9);
  const ends = (from: number, to: number): number[] => {
    const many = Math.max(1, Math.round((to - from) / apart));
    return Array.from({ length: many }, (_, index) => lerp(from, to, (index + 0.5) / many));
  };
  const [near, far] = [ends(0, left), ends(right, w)];
  const between = Math.round((far[0] - near[near.length - 1]) / apart);
  const over = Array.from({ length: between - 1 }, (_, index) => lerp(near[near.length - 1], far[0], (index + 1) / between));
  for (const [from, to] of [[0, left], [right, w]] as const) plate.cover([[from, z0], [to, z0], [to, z1], [from, z1]]);
  for (const middle of [...near, ...far, ...over]) {
    const x = middle - size * 0.6;
    const wide = size * 1.2;
    plate.form([[x, z0 + 1], [x + wide, z0 + 1], [x + wide, z1 - 0.6], [x, z1 - 0.6]], weight * 0.9, weight * 1.1);
    const [cx, cy] = [x + size * (0.45 + 0.25 * random()), lerp(z0, z1, 0.8 + 0.35 * random())];
    for (let ring = 1; ring < (narrow ? 4 : 6); ring += 1) {
      const r = (ring * size) / (narrow ? 3.2 : 4.8);
      plate.broken(24, (t) => {
        const turn = Math.PI * (1 + t);
        const [px, py] = [cx + Math.cos(turn) * r * 1.1, cy + Math.sin(turn) * r];
        return [[px, py], px > x + 1 && px < x + wide - 1 && py > z0 + 2 && py < z1 - 1.4 ? 0.5 : -1];
      }, weight * 0.8);
    }
  }
  return plate;
}

/** The outer walls of the house, cut through: their stones carry the slanting lines of a section. */
export function sections(frame: Frame): Plate {
  const plate = new Plate();
  const { width: w, height: h, weight, narrow } = frame;
  const wide = 0.05 * w;
  for (const [x0, x1, side] of [[-wide, 0, -1], [w, w + wide, 1]] as const) {
    const out = side < 0 ? EDGE.left * w : EDGE.right * w;
    plate.cover([[out, EDGE.top * h], [side < 0 ? x1 : x0, EDGE.top * h], [side < 0 ? x1 : x0, LEVEL.rock * h], [out, LEVEL.rock * h]]);
    const random = chance(side < 0 ? 91 : 97);
    const rows = 11;
    let y = LEVEL.beam * h;
    for (let row = 0; row < rows; row += 1) {
      const next = lerp(LEVEL.beam * h, LEVEL.rock * h, (row + 1) / rows) + (row < rows - 1 ? (random() - 0.5) * 0.014 * h : 0);
      const cut = row % 2 ? 0.62 : 0.38;
      for (const [a, b] of [[x0, lerp(x0, x1, cut)], [lerp(x0, x1, cut), x1]] as const) {
        const box: Pt[] = [[a + 1.1, y + 1.1], [b - 1.1, y + 1.1 + random()], [b - 1.1, next - 1.1], [a + 1.1, next - 1.1 - random()]];
        plate.hatch(box, -0.85, narrow ? 2.7 : 3.3, weight * 0.95, { tone: () => 0.8 * frame.dusk });
        plate.cut([...box, box[0]], () => weight * 0.9);
      }
      y = next;
    }
    plate.cut([[side < 0 ? x1 : x0, LEVEL.beam * h], [side < 0 ? x1 : x0, LEVEL.rock * h]], () => weight * 1.5);
    /* the ground outside, up to the height of the floor */
    const layers = narrow ? 9 : 15;
    for (let layer = 0; layer < layers; layer += 1) {
      const y2 = lerp(LEVEL.front * h, LEVEL.rock * h, layer / layers);
      plate.broken(16, (t) => [[lerp(side < 0 ? out : x1 + 1, side < 0 ? x0 - 1 : out, t), y2 + 0.9 * Math.sin(t * 9 + layer * 2)], (layer ? 0.3 : 0.9) + 0.4 * Math.sin(t * 14 + layer * 3)], weight * (layer ? 0.8 : 1.4));
    }
  }
  return plate;
}

/* ---------- the store cellar ---------- */

/** Light falls through the gap in the boards, so the wall round the feet of the shadow can be seen. */
const cellarLight = (frame: Frame): WallLight => ({ x: 0.235 * frame.width, y: 0.7 * frame.height, reach: 0.25 * frame.width, low: 0.3 * frame.dusk, high: 1.15 * frame.dusk });

export function cellar(frame: Frame): Plate {
  const plate = new Plate();
  const { width: w, height: h, weight, narrow } = frame;
  const [x0, x1] = [0, w];
  plate.cover([[x0, LEVEL.wall * h], [x1, LEVEL.wall * h], [x1, LEVEL.rock * h], [x0, LEVEL.rock * h]]);
  const light = cellarLight(frame);
  const [g0, g1] = [(GAP[0] - 0.03) * w, (GAP[1] + 0.03) * w];
  /* behind the gap in the boards the wall of the room goes on down */
  for (const stone of [...stones(g0, g1, LEVEL.wall * h + 1, LEVEL.under * h, 2, 29), ...stones(x0, x1, LEVEL.under * h + 1, LEVEL.back * h, narrow ? 4 : 5, 23)]) engraveStone(plate, stone, light, narrow ? 2.5 : 2.9, weight * 0.8);
  /* floor of beaten earth */
  const rows = narrow ? 4 : 7;
  for (let row = 0; row < rows; row += 1) {
    const y = lerp(LEVEL.back * h + 1, LEVEL.rock * h - 1, row / (rows - 1));
    plate.broken(120, (t) => {
      const x = lerp(x0, x1, t);
      return [[x, y + 0.7 * Math.sin(t * 60 + row * 2)], 0.2 + 0.5 * brightness(light, x, light.y) + 0.5 * Math.sin(t * 47 + row * 2.1) * Math.sin(t * 19 + row) - 0.24];
    }, weight * 0.85, 'shade');
  }
  plate.cut([[x0, LEVEL.back * h], [x1, LEVEL.back * h]], () => weight * 0.8);
  return plate;
}
