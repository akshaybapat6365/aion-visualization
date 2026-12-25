/*
 * What stands on the left pan, the conscious world: a slice of solid ground
 * with a house and a tree. And the open landscape in which the scales stand.
 */

import { Body, Plate, TAU, chance, clamp, dense, ellipse, lerp, mixPt, profile } from './engrave';
import type { Pt } from './engrave';

/** Half width and height of the slice of ground, in units. Its top lies `GROUND` above the rim of the pan. */
export const SLICE = 97;
export const GROUND = 13;
const FLAT = 0.16;

/** The slice of ground: turf on top, earth with stones and roots below. The rim of the pan lies on y = 0. */
export function slice(k: number, weight: number, half = SLICE): Plate {
  const plate = new Plate();
  const random = chance(31);
  const top = -GROUND * k;
  const deep = 15 * k;
  const r = half * k;
  const arc = (y: number, from = Math.PI, to = 0, count = 50): Pt[] => ellipse(0, y, r, r * FLAT, 0, from, to, count);
  const back = arc(top, Math.PI, TAU);
  const front = arc(top);
  plate.cover([...back, ...arc(top + deep, 0, Math.PI)]);
  /* the cut edge */
  const rows = Math.max(3, Math.round(deep / 3));
  for (let row = 1; row < rows; row += 1) {
    const phase = random() * TAU;
    plate.broken(70, (t) => {
      const angle = Math.PI * (1 - t);
      return [[Math.cos(angle) * r, top + (deep * row) / rows + Math.sin(angle) * r * FLAT + Math.sin(t * 40 + phase) * 0.8 * k], 0.3 + 0.55 * Math.sin(t * 23 + phase * 2) + 0.35 * (t - 0.5)];
    }, weight * 0.8);
  }
  for (let stone = 0; stone < (k > 0.7 ? 13 : 7); stone += 1) {
    const angle = Math.PI * (0.06 + 0.88 * random());
    const size = lerp(1.6, 3.6, random()) * Math.max(k, 0.6);
    const x = Math.cos(angle) * r;
    const y = top + deep * lerp(0.4, 0.75, random()) + Math.sin(angle) * r * FLAT;
    plate.form(ellipse(x, y, size * 1.3, size * 0.8, random(), 0, TAU, 8).slice(0, -1), weight * 0.7, weight * 1.2);
  }
  /* the turf: short level strokes, denser at the back */
  for (let row = 0; row < (k > 0.7 ? 7 : 4); row += 1) {
    const v = lerp(-0.86, 0.72, row / (k > 0.7 ? 6 : 3));
    const reach = Math.sqrt(1 - v * v) * 0.96;
    const phase = random() * TAU;
    plate.broken(40, (t) => {
      const u = lerp(-reach, reach, t);
      return [[u * r, top + v * r * FLAT], Math.sin(u * 17 + phase) * Math.sin(u * 5 + phase * 2) - 0.05];
    }, weight * 0.7);
  }
  plate.cut(back, () => weight * 1);
  plate.cut(front, () => weight * 1.5);
  const blades = k > 0.7 ? 64 : 30;
  for (let blade = 0; blade < blades; blade += 1) {
    const angle = Math.PI * (1 - (blade + random() * 0.7) / blades);
    const x = Math.cos(angle) * r;
    const y = top + Math.sin(angle) * r * FLAT;
    const tall = lerp(3, 6.5, random()) * Math.max(k, 0.55);
    const lean = lerp(-2, 2, random()) * k;
    plate.cut([[x, y + 1], [x + lean * 0.4, y - tall * 0.6], [x + lean, y - tall]], (t) => weight * (1.1 - 0.8 * t));
  }
  return plate;
}

/** On the slice: a path that parts in two before the man's feet. The rim lies on y = 0. */
export function fork(k: number, weight: number): Plate {
  const plate = new Plate();
  /* Let the ground rise a little behind the post so both paths can be seen. */
  const hill = ellipse(0, -GROUND * k, SLICE * k, 44 * k, 0, Math.PI, TAU, 64);
  plate.cover([...hill, [70 * k, -4 * k], [-70 * k, -4 * k]]);
  plate.cut(hill, () => weight * 1.3);
  for (let index = 1; index < 9; index += 1) {
    const angle = Math.PI + 0.16 * index;
    const reach = -Math.cos(angle) * SLICE * k;
    plate.broken(32, (t) => [[reach * (1 - 2 * t), (-GROUND + 44 * Math.sin(angle) * 0.9 + Math.sin(t * 18 + index) * 1.4) * k], Math.cos(23 * t + index * 4) - 0.18], weight * 0.7, 'shade');
  }
  for (const way of [-1, 1]) {
    const middle: Pt[] = [[-14, -9], [-10 + way * 26, -24], [way * 46, -29], [way * 55, -39], [way * 68, -44]];
    const road = new Body(middle.map(([x, y]) => [x * k, y * k] as Pt), profile([8, 7, 5, 3, 1].map((r) => r * k)), undefined, 40);
    plate.cover(road.outline(0, 1, 30));
    plate.rails(road, 0, 1, weight * 1.5, weight * 2);
    plate.broken(26, (t) => [road.at(lerp(0.08, 0.95, t), 0), Math.sin(t * 40) > 0 ? 1 : -1], weight * 0.7);
  }
  return plate;
}

/** A small house with a gable, seen a little from the left. It stands on y = 0; h is the height of the ridge. */
export function house(h: number, weight: number, lit = false): Plate {
  const plate = new Plate();
  const on = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [x * h, y * h] as Pt);
  /* chimney */
  const stack = dense(on([[0.36, -0.86], [0.36, -1.1], [0.47, -1.1], [0.47, -0.8]]), 4);
  plate.form(stack, weight * 0.8, weight * 1.5);
  plate.cut(on([[0.34, -1.06], [0.49, -1.06]]), () => weight * 1.1);
  /* long side in shadow */
  const side = dense(on([[0.12, 0], [0.12, -0.54], [0.72, -0.5], [0.72, -0.05]]), 6);
  plate.form(side, weight * 0.9, weight * 1.8);
  plate.hatch(side, 0.06, 2.4, weight * 0.62, { tone: () => 0.6 });
  for (const x of [0.28, 0.52]) {
    const pane = dense(on([[x, -0.2], [x, -0.38], [x + 0.11, -0.372], [x + 0.11, -0.196]]), 4);
    plate.form(pane, weight * 0.9, weight * 1.2);
    plate.cut(on([[x + 0.055, -0.2], [x + 0.055, -0.375]]), () => weight * 0.8);
  }
  /* roof with rows of tiles */
  const roof: Pt[] = [[-0.17, -1.0], [0.17, -0.5], [0.79, -0.46], [0.5, -0.94]];
  plate.cover(on(roof));
  const rows = Math.max(4, Math.round((h * 0.56) / 4.6));
  for (let row = 1; row < rows; row += 1) {
    const t = row / rows;
    const a = mixPt(roof[0], roof[1], t);
    const b = mixPt(roof[3], roof[2], t);
    plate.cut(on([a, mixPt(a, b, 0.5), b]), weight * 0.9, 'shade');
    const tiles = Math.max(5, Math.round((h * 0.64) / 5));
    for (let tile = 0; tile < tiles; tile += 1) {
      const s = (tile + (row % 2) * 0.5) / tiles;
      if (s > 0.97 || s < 0.03) continue;
      const from = mixPt(a, b, s);
      const back = mixPt(mixPt(roof[0], roof[1], t - 1 / rows), mixPt(roof[3], roof[2], t - 1 / rows), s);
      plate.cut(on([mixPt(from, back, 0.1), mixPt(from, back, 0.85)]), weight * 0.7, 'shade');
    }
  }
  plate.contour(dense(on(roof), 6), weight * 0.9, weight * 1.8);
  /* gable front in the light */
  const front = on([[-0.46, 0.02], [-0.46, -0.5], [-0.17, -0.96], [0.12, -0.52], [0.12, 0]]);
  plate.form(dense(front, 6), weight * 1, weight * 1.6);
  plate.cut(on([[-0.53, -0.4], [-0.17, -1.0], [0.19, -0.44]]), () => weight * 1.6);
  const door = dense(on([[-0.29, 0.01], [-0.29, -0.3], [-0.24, -0.34], [-0.12, -0.34], [-0.07, -0.3], [-0.07, 0.005]]), 3);
  plate.form(door, weight * 0.9, weight * 1.5);
  if (!lit) plate.hatch(door, Math.PI / 2, 2, weight * 0.6, { tone: () => 0.7 });
  const eye = ellipse(-0.17 * h, -0.64 * h, 0.075 * h, 0.075 * h, 0, 0, TAU, 14).slice(0, -1);
  plate.form(eye, weight * 0.9, weight * 1.2);
  plate.cut(on([[-0.17, -0.71], [-0.17, -0.57]]), () => weight * 0.7);
  return plate;
}

/** One round mass of leaves with a scalloped edge. */
function clump(plate: Plate, cx: number, cy: number, rx: number, ry: number, leaf: number, weight: number, random: () => number, dark = 0): void {
  const count = Math.max(6, Math.round((Math.PI * (rx + ry)) / (leaf * 1.35)));
  const phase = random() * TAU;
  const outline: Pt[] = [];
  for (let bump = 0; bump < count; bump += 1) {
    const wobble = 1 + (random() - 0.5) * 0.14;
    for (let part = 0; part < 4; part += 1) {
      const angle = phase + (TAU * (bump + part / 4)) / count;
      const swell = leaf * 0.46 * Math.sin((Math.PI * part) / 4);
      outline.push([cx + Math.cos(angle) * (rx * wobble + swell), cy + Math.sin(angle) * (ry * wobble + swell)]);
    }
  }
  plate.cover(outline);
  const depth = (x: number, y: number): number => {
    const px = (x - cx) / rx;
    const py = (y - cy) / ry;
    return clamp((0.72 + 0.5 * px + 0.68 * py - 0.54 * Math.sqrt(Math.max(0, 1 - px * px - py * py))) / 1.35 + dark);
  };
  const pace = leaf * 1.02;
  let odd = 0;
  for (let y = cy - ry + pace * 0.6; y < cy + ry; y += pace * 0.82) {
    odd = 1 - odd;
    for (let x = cx - rx + pace * (0.4 + odd * 0.5); x < cx + rx; x += pace) {
      const px = x + (random() - 0.5) * pace * 0.5;
      const py = y + (random() - 0.5) * pace * 0.4;
      if (((px - cx) / rx) ** 2 + ((py - cy) / ry) ** 2 > 0.84) continue;
      const deep = depth(px, py);
      if (random() > deep * 1.5 + 0.14) continue;
      const lean = 0.55 + (random() - 0.5) * 0.9;
      const arc: Pt[] = [-1.15, -0.55, 0, 0.55, 1.15].map((turn) => [px + Math.cos(lean + turn) * leaf * 0.48, py + Math.sin(lean + turn) * leaf * 0.48] as Pt);
      plate.cut(arc, weight * (0.55 + 0.5 * deep), deep > 0.5 ? 'line' : 'shade');
    }
  }
  plate.hatch(outline, 0.95, 2.5, weight * 0.55, { tone: (x, y) => (depth(x, y) - 0.42) * 1.5 });
  plate.contour(outline, weight * 0.6, weight * 1.35);
}

export function tree(h: number, seed: number, weight: number): Plate {
  const plate = new Plate();
  const random = chance(seed);
  const stem = (points: readonly Pt[], widths: readonly number[], heavy: number): void => {
    const body = new Body(points.map(([x, y]) => [x * h, y * h] as Pt), profile(widths.map((r) => r * h)), undefined, 30);
    plate.cover(body.outline(0, 1, 20));
    plate.round(body, 2.4, heavy * 0.55, { bulge: 0.5 });
    plate.rails(body, 0, 1, heavy * 0.8, heavy * 1.6);
  };
  stem([[0, 0], [0.01, -0.2], [0, -0.46]], [0.062, 0.036, 0.028, 0.03], weight);
  for (const way of [-1, 1]) stem([[0.005, -0.3], [way * 0.06, -0.4], [way * 0.14, -0.5]], [0.018, 0.013, 0.009], weight * 0.8);
  const leaf = clamp(0.075 * h, 3.3, 8);
  const many = h < 60 ? 6 : 8;
  const start = random() * TAU;
  const lobes = Array.from({ length: many }, (_, index) => {
    const angle = start + (TAU * index) / many;
    const reach = 0.19 + 0.05 * random();
    return [Math.cos(angle) * reach * 1.12, -0.66 + Math.sin(angle) * reach, 0.135 + 0.04 * random(), Math.sin(angle)] as const;
  }).sort((a, b) => a[3] - b[3]);
  for (const [x, y, r, low] of lobes) clump(plate, x * h, y * h, r * 1.12 * h, r * h, leaf, weight, random, 0.1 * low);
  clump(plate, -0.05 * h, -0.7 * h, 0.19 * h, 0.165 * h, leaf, weight, random, -0.04);
  if (h > 46) clump(plate, 0.09 * h, -0.57 * h, 0.15 * h, 0.125 * h, leaf, weight, random, 0.06);
  return plate;
}

export interface Land {
  width: number;
  height: number;
  /** Depth of the ground from the horizon to the lower edge. */
  deep: number;
  k: number;
  weight: number;
}

/** Hills, fields and a road under an open sky. The horizon lies on y = 0, the left edge on x = 0. */
export function land({ width: w, deep, k, weight }: Land): Plate {
  const plate = new Plate();
  const random = chance(12);
  const fine = weight > 0.85;
  const from = -0.04 * w;
  const to = 1.04 * w;
  const ridge = (tall: number, wide: number, phase: number, lift: number): Pt[] => Array.from({ length: 71 }, (_, index) => {
    const x = lerp(from, to, index / 70);
    const u = (x - w / 2) / (434 * k);
    return [x, lift * k - tall * k * (0.5 + 0.32 * Math.sin(u * wide + phase) + 0.18 * Math.sin(u * wide * 2.3 + phase * 2) + 0.03 * Math.sin(u * 23 + phase))] as Pt;
  });
  /* two chains of hills */
  for (const [tall, wide, phase, lift, long] of [[58, 2.6, 0.9, 6, 20], [30, 3.7, 3.6, 8, 14]] as const) {
    const line = ridge(tall, wide, phase, lift);
    plate.cover([...line, [to, deep + 4], [from, deep + 4]]);
    plate.cut(line, () => weight * 1.15);
    for (let index = 1; index < line.length - 1; index += 1) {
      const strokes = fine ? 3 : 2;
      for (let stroke = 0; stroke < strokes; stroke += 1) {
        const [x, y] = mixPt(line[index], line[index + 1], stroke / strokes);
        const slope = (line[index + 1][1] - line[index][1]) / (line[index + 1][0] - line[index][0]);
        const reach = long * k * lerp(0.4, 1.2, random()) * (0.6 + clamp(slope * 2.4 + 0.35));
        plate.cut([[x, y + 1], [x + reach * (0.35 + slope), y + reach * 0.5], [x + reach * (0.6 + slope * 1.6), y + reach]], weight * 0.75, 'shade');
      }
    }
  }
  /* the plain: a cover, then furrows that close up toward the horizon */
  plate.cover([[from, 4 * k], [to, 4 * k], [to, deep + 6], [from, deep + 6]]);
  const rows = fine ? 25 : 17;
  for (let row = 0; row < rows; row += 1) {
    const t = (row + 0.4) / rows;
    const y = 5 * k + (deep + 6 * k) * t ** 1.75;
    const phase = random() * TAU;
    const roll = (2 + 9 * t) * k;
    plate.broken(110, (s) => {
      const x = lerp(from, to, s);
      const u = (x - w / 2) / (434 * k);
      const breaks = Math.sin(u * lerp(9, 3.6, t) + phase) + 0.7 * Math.sin(u * lerp(21, 9, t) + phase * 3);
      return [[x, y + Math.sin(u * 2.4 + phase * 0.3 + row * 0.24) * roll], 0.2 + 0.5 * breaks];
    }, weight * lerp(0.75, 1.15, t), row % 3 === 1 ? 'line' : 'shade');
  }
  /* tufts of grass and stones near the viewer */
  for (let tuft = 0; tuft < (fine ? 46 : 26); tuft += 1) {
    const t = lerp(0.24, 1, random());
    const x = lerp(0, 1, random()) * w;
    const y = 5 * k + deep * t ** 1.5;
    const tall = lerp(3, 11, t) * Math.max(k, 0.6);
    for (let blade = 0; blade < 4; blade += 1) {
      const lean = (blade - 1.5) * tall * 0.34;
      plate.cut([[x + blade * 1.4 * t, y], [x + blade * 1.4 * t + lean * 0.35, y - tall * 0.62], [x + blade * 1.4 * t + lean, y - tall * lerp(0.75, 1.1, random())]], (s) => weight * (1.05 - 0.7 * s));
    }
  }
  return plate;
}
