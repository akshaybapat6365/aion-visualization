/*
 * The constellation of the alchemists: a still. A brick furnace heats a round
 * glass in which a tiny fish swims; the vapour rises into the helm and runs
 * down the long beak into a second glass.
 */

import { Body, TAU, chance, curve, ellipse, lerp, profile } from '../aion/engrave';
import type { Pt } from '../aion/engrave';
import { scaled, strands } from '../aion/burin';
import type { Burin } from '../aion/burin';
import { fish } from '../aion/fish';

const LEFT = -236;
const RIGHT = -8;
const TOP = 88;
const FOOT = 256;
const DOOR: Pt = [-122, 232];

/** An outline with points along its straight edges. */
const dense = (points: readonly Pt[], parts = 6): Pt[] => points.flatMap((point, index) => {
  const next = points[(index + 1) % points.length];
  return Array.from({ length: parts }, (_, part) => [lerp(point[0], next[0], part / parts), lerp(point[1], next[1], part / parts)] as Pt);
});

function furnace(burin: Burin): void {
  const { plate, k, w } = burin;
  const wall = scaled(dense([[LEFT, TOP + 14], [RIGHT, TOP + 14], [RIGHT + 6, FOOT], [LEFT - 6, FOOT]]), k);
  plate.halo(wall, w);
  const door = [...ellipse(DOOR[0], DOOR[1] - 44, 46, 46, 0, Math.PI, TAU, 24), [DOOR[0] + 46, DOOR[1]] as Pt, [DOOR[0] - 46, DOOR[1]] as Pt];
  /* bricks, darker toward the right */
  const rows = 8;
  const high = (FOOT - TOP - 14) / rows;
  const free = ([x, y]: Pt): boolean => Math.hypot(x - DOOR[0], (y - DOOR[1] + 44)) > 64 && !(Math.abs(x - DOOR[0]) < 62 && y > DOOR[1] - 44);
  for (let row = 0; row < rows; row += 1) {
    const y = TOP + 14 + row * high;
    const wide = 34;
    for (let brick = -1; brick * wide < RIGHT - LEFT; brick += 1) {
      const x0 = Math.max(LEFT, LEFT + (brick + (row % 2) * 0.5) * wide);
      const x1 = Math.min(RIGHT, LEFT + (brick + 1 + (row % 2) * 0.5) * wide);
      if (x1 - x0 < 5) continue;
      const middle: Pt = [(x0 + x1) / 2, y + high / 2];
      if (!free(middle)) continue;
      plate.cut(scaled([[x0 + 1.5, y], [(x0 + x1) / 2, y + 0.4], [x1 - 1.5, y]], k), w * 0.9);
      if (x1 < RIGHT) plate.cut(scaled([[x1, y + 1], [x1, y + high - 1]], k), w * 0.8);
      const dark = 0.15 + 0.85 * ((middle[0] - LEFT) / (RIGHT - LEFT)) ** 1.5;
      const lines = Math.round((high * k * dark) / (1.9 * w));
      for (let line = 0; line < lines; line += 1) {
        const ly = y + high - ((line + 0.7) * 1.9 * w) / k;
        plate.cut(scaled([[x0 + 3 + (line % 2) * 3, ly], [x1 - 3, ly]], k), w * 0.6, 'shade');
      }
    }
  }
  plate.contour(wall, w, w * 2);
  /* the arch and the fire in it */
  for (let stone = 0; stone < 9; stone += 1) {
    const a = Math.PI + (stone / 9) * Math.PI;
    const b = Math.PI + ((stone + 1) / 9) * Math.PI;
    const at = (angle: number, r: number): Pt => [DOOR[0] + Math.cos(angle) * r, DOOR[1] - 44 + Math.sin(angle) * r];
    plate.form(scaled(dense([at(a, 47), at(a, 64), at(b, 64), at(b, 47)], 2), k), w * 0.8, w * 1.4);
  }
  for (const side of [-1, 1]) for (let stone = 0; stone < 2; stone += 1) {
    const [x, y] = [DOOR[0] + side * 55.5, DOOR[1] - 44 + stone * 22];
    plate.form(scaled(dense([[x - 8.5, y], [x + 8.5, y], [x + 8.5, y + 22], [x - 8.5, y + 22]], 2), k), w * 0.8, w * 1.4);
  }
  plate.cover(scaled(door, k));
  plate.hatch(scaled(door, k), 0, 1.8 * w, w * 0.7, { tone: (x, y) => 1.05 - Math.hypot(x / k - DOOR[0], (y / k - DOOR[1] + 14) * 1.1) / -90 - 0.75 });
  const random = chance(8);
  for (let tongue = 0; tongue < 7; tongue += 1) {
    const s = tongue / 6 - 0.5;
    const high2 = 74 * (1 - 1.9 * s * s) * (0.82 + 0.3 * random());
    const x = DOOR[0] + s * 72;
    const lean = (random() - 0.5) * 16;
    const flame = new Body(scaled([[x, DOOR[1] - 2], [x + lean * 0.4 - 5, DOOR[1] - high2 * 0.36], [x + lean * 0.7 + 5, DOOR[1] - high2 * 0.7], [x + lean, DOOR[1] - high2]], k), profile([6, 11, 10, 6.5, 3, 0.3].map((value) => value * k)), undefined, 26);
    plate.halo(flame.outline(0, 1, 18), w * 0.6);
    plate.contour(flame.outline(0, 1, 18), w * 0.9, w * 1.5);
    strands(plate, flame, 3, w * 0.7, { from: 0.04, to: 0.7, seed: tongue + 3, lift: 0.3 });
  }
  for (const [x, turn] of [[-150, 0.12], [-122, -0.1], [-96, 0.16]] as const) {
    const log = new Body(scaled([[x - 20, DOOR[1] - 3 - turn * 20], [x + 20, DOOR[1] - 3 + turn * 20]], k), () => 5 * k, undefined, 12);
    plate.form(log.outline(0, 1, 8), w * 0.9, w * 1.6);
  }
  plate.cut(scaled(door, k).slice(0, 26), () => w * 1.3);
  /* the slab on which the glass stands */
  const slab = scaled(curve([[LEFT - 14, TOP], [LEFT, TOP - 7], [-122, TOP - 10], [RIGHT, TOP - 7], [RIGHT + 14, TOP], [RIGHT + 12, TOP + 15], [-122, TOP + 19], [LEFT - 12, TOP + 15]], true, 7), k);
  plate.form(slab, w * 1.1, w * 2);
  plate.hatch(slab, 0, 1.9 * w, w * 0.6, { tone: (x, y) => 0.3 + (x / k + 60) / 260 + (y / k - TOP - 4) / 40 });
  plate.cut(scaled(curve([[LEFT - 13, TOP + 2], [-122, TOP + 6], [RIGHT + 13, TOP + 2]]), k), w * 0.9);
}

/** The long lights on the glass, and the shade on its far side. */
function glass({ plate, k, w }: Burin, [cx, cy]: Pt, r: number): void {
  for (const [reach, from, to, weight] of [[0.84, 2.5, 3.9, 1.5], [0.72, 2.75, 3.5, 1]] as const) plate.cut(scaled(ellipse(cx, cy, r * reach, r * reach, 0, from, to, 16), k), w * weight);
  for (const [reach, from, to] of [[0.94, -0.75, 0.95], [0.87, -0.5, 0.8], [0.8, -0.25, 0.62]] as const) plate.cut(scaled(ellipse(cx, cy, r * reach, r * reach, 0, from, to, 16), k), w * 0.75, 'shade');
}

function vessel(burin: Burin): void {
  const { plate, k, w } = burin;
  const c: Pt = [-122, 2];
  const r = 92;
  const shape = scaled(curve([[-140, -118], [-141, -98], [-150, -84], [-190, -60], [-213, -12], [-204, 44], [-166, 82], [-122, 91], [-78, 82], [-40, 44], [-31, -12], [-54, -60], [-94, -84], [-103, -98], [-104, -118]], false, 9), k);
  plate.halo(shape, w);
  /* the water of the art, with waves on it and a tiny round fish in it */
  const level = -4;
  const half = 89;
  const swimmer = fish({ length: 82 * k, height: 19 * k, scale: Math.max(3.4, 8 * k), weight: w * 0.95, fins: 1.2, spine: [[0, 0.02], [0.35, -0.03], [0.7, 0.02], [1, -0.04]] });
  for (let row = 0; row < 11; row += 1) {
    const y = level + 13 + row * 7.4;
    const reach = Math.sqrt(Math.max(0, (r - 7) ** 2 - (y - c[1]) ** 2));
    for (const [a, b] of [[-1, -0.45 - (row % 3) * 0.06], [0.42 + (row % 4) * 0.07, 1], [-0.32 + (row % 2) * 0.2, 0.3]] as const) {
      const from = c[0] + a * reach;
      const to = c[0] + b * reach;
      if (to - from < 8) continue;
      plate.cut(scaled(Array.from({ length: 12 }, (_, index) => {
        const x = lerp(from, to, index / 11);
        return [x, y + 1.5 * Math.sin(x * 0.17 + row)] as Pt;
      }), k), w * 0.75, 'shade');
    }
  }
  plate.halo(scaled(ellipse(-122, 42, 46, 23, 0, 0, TAU, 30).slice(0, -1), k), 0);
  plate.add(swimmer.plate, -162 * k, 42 * k);
  plate.cut(scaled(ellipse(c[0], level, half, 8, 0, 0, TAU, 44), k), () => w * 1.05);
  for (const [x, y, size] of [[-170, 18, 3.4], [-176, 6, 2.6], [-66, 28, 3], [-60, 14, 2.2]] as const) plate.contour(scaled(ellipse(x, y, size, size, 0, 0, TAU, 12).slice(0, -1), k), w * 0.7, w * 1.1);
  glass(burin, c, r);
  plate.contour(shape, w * 1.1, w * 2.2);
}

function helm(burin: Burin): void {
  const { plate, k, w } = burin;
  /* the beak first, so that the helm lies over its root */
  const beak = new Body(scaled([[-76, -186], [-10, -158], [66, -86], [136, 0], [172, 54]], k), profile([30, 24, 18, 14, 11, 9, 8].map((value) => value * k)), undefined, 70);
  const pipe = beak.outline(0, 1, 60);
  plate.halo(pipe, w);
  plate.round(beak, 2.15 * w, w * 0.62, { bulge: 0.3, from: 0.06, tone: (u, v) => beak.shade(u, v) + 0.04 });
  plate.rails(beak, 0.02, 1, w * 1, w * 2);
  plate.cut(Array.from({ length: 9 }, (_, index) => beak.at(0.99 + 0.01 * (1 - ((index / 4) - 1) ** 2), index / 4 - 1)), () => w * 1.3);
  plate.cut(Array.from({ length: 30 }, (_, index) => beak.at(lerp(0.1, 0.92, index / 29), -0.45)), w * 1);
  const bulb = scaled(curve([[-146, -112], [-158, -132], [-184, -160], [-186, -204], [-156, -240], [-130, -252], [-122, -272], [-114, -252], [-88, -240], [-58, -204], [-60, -160], [-86, -132], [-98, -112]], false, 8), k);
  plate.halo(bulb, w);
  plate.hatch(bulb, 0, 2.15 * w, w * 0.62, { bend: 0.12, tone: (x, y) => -0.02 + (x / k + 122) / 84 + (y / k + 190) / 260 });
  plate.contour(bulb, w * 1.1, w * 2.1);
  plate.cut(scaled(ellipse(-122, -190, 52, 46, 0, 2.7, 4, 16), k), w * 1.5);
  /* the collar where helm and vessel meet, wrapped with a strip of cloth */
  for (const [y, wide] of [[-116, 27], [-106, 25]] as const) {
    const band = scaled(curve([[-122 - wide, y - 4], [-122, y - 1], [-122 + wide, y - 4], [-122 + wide + 2, y + 2], [-122 + wide, y + 7], [-122, y + 10], [-122 - wide, y + 7], [-122 - wide - 2, y + 2]], true, 4), k);
    plate.form(band, w * 0.9, w * 1.6);
    for (let mark = 1; mark < 9; mark += 1) {
      const x = -122 - wide + (mark / 9) * wide * 2;
      plate.cut(scaled([[x, y - 1], [x + 3, y + 6]], k), w * 0.6, 'shade');
    }
  }
}

function receiver(burin: Burin): void {
  const { plate, k, w } = burin;
  const c: Pt = [206, 158];
  /* a ring of straw keeps the round glass upright */
  const straw = new Body(scaled([[c[0] - 62, 236], [c[0], 244], [c[0] + 62, 236]], k), profile([4, 13, 15, 13, 4].map((value) => value * k)), undefined, 30);
  const shape = scaled(curve([[156, 34], [160, 60], [164, 84], [138, 112], [133, 158], [152, 206], [206, 232], [260, 206], [279, 158], [262, 106], [214, 84], [196, 62], [186, 28]], false, 8), k);
  plate.halo(shape, w);
  for (let row = 0; row < 7; row += 1) {
    const y = 178 + row * 7;
    const reach = Math.sqrt(Math.max(0, 69 ** 2 - (y - c[1]) ** 2));
    plate.cut(scaled(ellipse(c[0], y, reach, 5 + row * 0.4, 0, 0.12, Math.PI - 0.12, 20), k), w * 0.85, 'shade');
  }
  plate.cut(scaled(ellipse(c[0], 176, 70, 8, 0, 0, TAU, 40), k), () => w * 1.05);
  glass(burin, c, 73);
  /* two drops on their way down */
  for (const [x, y, size] of [[180, 98, 4.4], [186, 134, 5.4]] as const) {
    plate.form(scaled(curve([[x, y - size * 2.2], [x + size, y], [x, y + size], [x - size, y]], true, 5), k), w * 0.8, w * 1.4);
  }
  plate.contour(shape, w * 1.1, w * 2.2);
  plate.contour(scaled(ellipse(171, 31, 16, 5, -0.2, 0, TAU, 20).slice(0, -1), k), w * 0.9, w * 1.4);
  plate.halo(straw.outline(0, 1, 24), w * 0.6);
  for (let turn = 0; turn < 20; turn += 1) plate.cut([straw.at((turn + 0.2) / 20, -1), straw.at((turn + 0.8) / 20, 0), straw.at((turn + 1) / 20, 1)], w * 0.95, turn % 2 ? 'line' : 'shade');
  plate.contour(straw.outline(0, 1, 24), w * 0.9, w * 1.7);
}

export function still(burin: Burin): void {
  const { plate, k, w } = burin;
  furnace(burin);
  receiver(burin);
  vessel(burin);
  helm(burin);
  plate.cut(scaled([[-268, 262], [-60, 264], [120, 262], [292, 263]], k), w * 1.2);
  plate.cut(scaled([[-150, 271], [40, 273], [238, 271]], k), w * 0.8, 'shade');
}
