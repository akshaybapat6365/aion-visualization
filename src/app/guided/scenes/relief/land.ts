/*
 * The view in the small window: meadow, bare field and Arctic winter.
 * The upper left corner is (0, 0).
 */

import { Body, Plate, TAU, chance, clamp, curve, ellipse, lerp, place, profile, smooth } from './engrave';
import type { Pt } from './engrave';

export type Season = 'summer' | 'autumn' | 'winter';

interface Tool {
  plate: Plate;
  w: number;
  h: number;
  weight: number;
  fine: boolean;
}

/** Height of the far hills and of the near ground, as shares of the window. */
const HILL = 0.5;
const GROUND = 0.62;

const hillAt = (x: number): number => HILL - 0.075 * Math.sin(2.6 * x + 0.5) - 0.03 * Math.sin(7 * x + 2);
const nearAt = (x: number): number => GROUND - 0.035 * Math.sin(3.4 * x + 1.1);

function hills({ plate, w, h, weight }: Tool): void {
  const line: Pt[] = Array.from({ length: 41 }, (_, index) => [(index / 40) * w, hillAt(index / 40) * h]);
  plate.cover([...line, [w, h], [0, h]]);
  const rows = Math.round((0.14 * h) / 2.3);
  for (let row = 1; row <= rows; row += 1) {
    plate.broken(60, (t) => {
      const y = hillAt(t) * h + row * 2.3 + 1.4 * Math.sin(9 * t + row);
      return [[t * w, y], 0.5 + 0.5 * Math.sin(2.6 * t + 1.9 + row * 0.1) - row / rows * 0.5];
    }, weight * 0.55, 'shadow');
  }
  plate.cut(line, () => weight * 0.85, 'shade');
}

function sun({ plate, w, h, weight, fine }: Tool, x: number, y: number, r: number, rays: boolean): void {
  const at: Pt = [x * w, y * h];
  const big = r * h;
  const disc = ellipse(at[0], at[1], big, big, 0, 0, TAU, 36).slice(0, -1);
  plate.form(disc, weight * 1.2, weight * 1.5, 'accent');
  plate.hatch(disc, 0, 2.2, weight * 0.8, { ink: 'accent', tone: (_, py) => 0.35 + (py - at[1]) / big });
  if (!rays) return;
  const count = fine ? 28 : 18;
  for (let ray = 0; ray < count; ray += 1) {
    const angle = (ray / count) * TAU;
    const far = big * (ray % 2 ? 1.65 : 2.05);
    plate.cut([[at[0] + Math.cos(angle) * big * 1.25, at[1] + Math.sin(angle) * big * 1.25], [at[0] + Math.cos(angle) * far, at[1] + Math.sin(angle) * far]], weight * 1.05, 'accent');
  }
}

/** The hut: a gable of logs toward us and the long side of the roof. `u` is the width of the gable. */
function hut(tool: Tool, season: Season): void {
  const { plate, w, h, weight, fine } = tool;
  const u = 0.36 * h;
  const x = 0.585 * w;
  const y = 0.8 * h;
  const on = (points: readonly Pt[]): Pt[] => points.map(([px, py]) => [x + px * u, y + py * u] as Pt);
  /* long side with its roof */
  plate.form(on([[0.5, -0.62], [1.62, -0.66], [1.62, -0.06], [0.5, 0]]), weight * 0.8, weight * 1.5);
  const logs = fine ? 6 : 4;
  for (let log = 1; log < logs; log += 1) {
    const t = log / logs;
    plate.cut(on([[0.5, lerp(-0.62, 0, t)], [1.62, lerp(-0.66, -0.06, t)]]), () => weight * 0.7, 'shade');
  }
  const roof = on([[0, -1.2], [1.12, -1.22], [1.74, -0.6], [0.62, -0.54]]);
  plate.form(roof, weight, weight * 1.7);
  for (let row = 1; row < logs; row += 1) {
    const t = row / logs;
    const [a, b] = on([[lerp(0, 0.62, t), lerp(-1.2, -0.54, t)], [lerp(1.12, 1.74, t), lerp(-1.22, -0.6, t)]]);
    plate.cut([a, b], () => weight * 0.7, 'shade');
    const boards = fine ? 9 : 5;
    for (let board = 0; board < boards; board += 1) {
      const k = (board + (row % 2 ? 0.5 : 0.1)) / boards;
      const [px, py] = [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
      plate.cut([[px, py], [px - (0.62 * u) / logs, py - (0.66 * u) / logs]], () => weight * 0.55, 'shade');
    }
  }
  /* the chimney */
  plate.form(on([[0.86, -1.5], [1.04, -1.5], [1.04, -1.08], [0.86, -1.08]]), weight * 0.9, weight * 1.5);
  /* gable */
  const gable = on([[-0.5, 0], [-0.5, -0.62], [0, -1.16], [0.5, -0.62], [0.5, 0]]);
  plate.form(gable, weight, weight * 1.7);
  for (let log = 1; log < logs * 1.8; log += 1) {
    const py = (-0.62 * log) / logs;
    const wide = py > -0.62 ? 0.5 : 0.5 * (1 - (-0.62 - py) / 0.54);
    if (wide < 0.08) break;
    plate.cut(on([[-wide, py], [wide, py]]), () => weight * 0.65, 'shade');
  }
  if (fine) for (const side of [-0.5, 0.5]) for (let log = 0; log < logs; log += 1) {
    const [cx, cy] = on([[side, (-0.62 * (log + 0.5)) / logs]])[0];
    plate.form(ellipse(cx, cy, u * 0.045, u * 0.045, 0, 0, TAU, 9).slice(0, -1), weight * 0.7, weight);
  }
  /* door and window */
  const door = on([[-0.34, 0], [-0.34, -0.48], [-0.06, -0.48], [-0.06, 0]]);
  plate.form(door, weight * 0.9, weight * 1.4);
  if (season === 'summer') plate.form(on([[-0.34, 0], [-0.34, -0.48], [-0.5, -0.42], [-0.5, 0.08]]), weight * 0.9, weight * 1.4);
  else plate.hatch(door, Math.PI / 2, 2.4, weight * 0.7, { tone: () => 0.5 });
  const pane = on([[0.1, -0.24], [0.1, -0.5], [0.38, -0.5], [0.38, -0.24]]);
  plate.form(pane, weight * 0.9, weight * 1.3);
  plate.cut(on([[0.24, -0.5], [0.24, -0.24]]), () => weight * 0.8);
  plate.cut(on([[0.1, -0.37], [0.38, -0.37]]), () => weight * 0.8);
  plate.cut(on([[-0.62, -0.5], [0, -1.24], [0.62, -0.5]]), () => weight * 1.7);
}

/** The same tree in summer and autumn. */
function tree(tool: Tool, season: Season): void {
  const { plate, w, h, weight, fine } = tool;
  const x = 0.2 * w;
  const y = 0.8 * h;
  const tall = 0.62 * h;
  const random = chance(12);
  const tips: Pt[] = [];
  const twigs: { points: Pt[]; wide: number }[] = [];
  const grow = (from: Pt, angle: number, long: number, wide: number, depth: number): void => {
    const bend = (random() - 0.5) * 0.5;
    const mid: Pt = [from[0] + Math.cos(angle) * long * 0.5, from[1] + Math.sin(angle) * long * 0.5];
    const to: Pt = [mid[0] + Math.cos(angle + bend) * long * 0.5, mid[1] + Math.sin(angle + bend) * long * 0.5];
    twigs.push({ points: curve([from, mid, to]), wide });
    if (depth === 0) {
      tips.push(to);
      return;
    }
    const count = depth > 2 ? 3 : 2;
    for (let branch = 0; branch < count; branch += 1) {
      const spread = count === 3 ? (branch - 1) * 0.72 : (branch - 0.5) * 0.95;
      grow(branch === 1 && count === 3 ? to : [lerp(mid[0], to[0], 0.55 + 0.45 * random()), lerp(mid[1], to[1], 0.55 + 0.45 * random())], angle + bend + spread + (random() - 0.5) * 0.3, long * (0.66 + 0.14 * random()), wide * 0.6, depth - 1);
    }
  };
  grow([x, y - tall * 0.3], -Math.PI / 2 + 0.05, tall * 0.3, tall * 0.05, fine ? 4 : 3);
  const trunk = new Body([[x - tall * 0.015, y + tall * 0.02], [x, y - tall * 0.16], [x, y - tall * 0.34]], profile([0.085, 0.052, 0.046, 0.04].map((t) => t * tall)), undefined, 24);
  const outline = trunk.outline(0, 1, 20);
  for (const { points, wide } of twigs) plate.cut(points, (t) => Math.max(weight * 0.7, 1.15 * wide * (1 - 0.45 * t)), wide > tall * 0.02 ? 'line' : 'shade');
  plate.cover(outline);
  plate.round(trunk, 2.4, weight * 0.6, { bulge: 0.5, lift: 0.2 });
  plate.contour(outline, weight * 0.8, weight * 1.5);
  if (season === 'summer') {
    /* the crown: clumps of leaves, the far ones first */
    const spots: Pt[] = [[-0.26, -0.5], [0.26, -0.48], [-0.12, -0.42], [0.14, -0.4], [-0.3, -0.68], [0.3, -0.66], [-0.16, -0.86], [0.16, -0.84], [0, -0.96], [0, -0.68]];
    for (const [dx, dy] of spots) {
      const [cx, cy] = [x + dx * tall, y + dy * tall];
      const r = tall * 0.17;
      const lobes = 9;
      const clump: Pt[] = [];
      for (let lobe = 0; lobe < lobes; lobe += 1) {
        const a = (lobe / lobes) * TAU + dx * 5;
        clump.push(...ellipse(cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.7, r * 0.34, r * 0.34, a, -1.25, 1.25, 6));
      }
      plate.form(clump, weight * 0.8, weight * 1.35);
      const leaves = fine ? 9 : 4;
      for (let leaf = 0; leaf < leaves; leaf += 1) {
        const a = random() * TAU;
        const far = r * 0.62 * Math.sqrt(random());
        plate.cut(ellipse(cx + Math.cos(a) * far + r * 0.1, cy + Math.sin(a) * far + r * 0.1, r * 0.17, r * 0.13, 0.5, -0.4, 2.6, 6), weight * 0.75, 'shade');
      }
    }
  }
  if (season === 'autumn') {
    /* the last leaves */
    tips.forEach(([tx, ty], index) => {
      if (index % 3) return;
      leafAt(plate, tx, ty, fine ? 3 : 2.2, index, weight);
    });
  }
}

function leafAt(plate: Plate, x: number, y: number, size: number, seed: number, weight: number): void {
  plate.form(place(curve([[-1, 0], [0, -0.6], [1.1, 0], [0, 0.6]], true, 4), x, y, size, size, seed * 1.7), weight * 0.8, weight);
}

function meadow({ plate, w, h, weight, fine }: Tool): void {
  const random = chance(3);
  const base: Pt[] = Array.from({ length: 31 }, (_, index) => [(index / 30) * w, nearAt(index / 30) * h]);
  plate.cover([...base, [w, h], [0, h]]);
  plate.cut(base, () => weight * 0.8, 'shade');
  /* the path to the door */
  const rows = fine ? 9 : 6;
  for (let row = 0; row < rows; row += 1) {
    const t = (row + 0.6) / rows;
    const y = lerp(GROUND + 0.02, 1.02, t ** 1.25);
    const tall = lerp(0.03, 0.115, t) * h;
    const step = lerp(4.6, 9.5, t) * (fine ? 1 : 0.8);
    for (let x = random() * step; x < w; x += step * (0.7 + 0.6 * random())) {
      const path = 0.56 - 0.2 * t;
      if (Math.abs(x / w - path) < 0.02 + 0.05 * t) continue;
      const blades = 2 + Math.floor(random() * 2.4);
      for (let blade = 0; blade < blades; blade += 1) {
        const lean = (blade - (blades - 1) / 2) * 0.42 + (random() - 0.5) * 0.25;
        const high = tall * (0.65 + 0.5 * random());
        const [bx, by] = [x + blade * 0.8, y * h + (random() - 0.5) * 2];
        plate.cut(curve([[bx, by], [bx + lean * high * 0.35, by - high * 0.6], [bx + lean * high, by - high]], false, 4), weight * lerp(0.65, 1.05, t), t > 0.55 ? 'line' : 'shade');
      }
    }
  }
  const flowers = fine ? 13 : 7;
  for (let flower = 0; flower < flowers; flower += 1) {
    const t = 0.35 + 0.6 * random();
    const x = ((flower + 0.2 + 0.6 * random()) / flowers) * w;
    const y = lerp(GROUND + 0.02, 0.98, t) * h;
    const r = lerp(1.5, 3.4, t) * (fine ? 1 : 0.75);
    const high = lerp(0.05, 0.15, t) * h;
    plate.cut([[x, y], [x + 1, y - high]], weight * 0.9);
    for (let petal = 0; petal < 6; petal += 1) {
      const a = (petal / 6) * TAU;
      plate.form(ellipse(x + 1 + Math.cos(a) * r, y - high + Math.sin(a) * r, r * 0.66, r * 0.42, a, 0, TAU, 8).slice(0, -1), weight * 0.6, weight * 0.8);
    }
    plate.form(ellipse(x + 1, y - high, r * 0.5, r * 0.5, 0, 0, TAU, 8).slice(0, -1), weight * 0.7, weight * 0.8, 'accent');
  }
}

/** A ploughed field: furrows that run together in the distance. */
function furrows({ plate, w, h, weight }: Tool): void {
  const random = chance(8);
  const base: Pt[] = Array.from({ length: 31 }, (_, index) => [(index / 30) * w, nearAt(index / 30) * h]);
  plate.cover([...base, [w, h], [0, h]]);
  plate.cut(base, () => weight * 0.8, 'shade');
  const eye: Pt = [0.42 * w, 0.42 * h];
  for (let line = -16; line <= 16; line += 1) {
    const x = 0.42 * w + line * w * 0.085;
    const points: Pt[] = [];
    for (let part = 0; part <= 16; part += 1) {
      const t = lerp(0.36, 1.02, part / 16);
      const px = lerp(eye[0], x, t);
      const py = lerp(eye[1], 1.02 * h, t) + (random() - 0.5) * 1.6 * t;
      if (py > nearAt(clamp(px / w)) * h + 1) points.push([px, py]);
    }
    if (points.length > 2) plate.cut(points, (t) => weight * lerp(0.5, 1.5, t), line % 2 ? 'line' : 'shade');
  }
  for (let straw = 0; straw < 40; straw += 1) {
    const t = random();
    const x = random() * w;
    const y = lerp(GROUND + 0.05, 0.99, t) * h;
    const high = lerp(2, 6, t);
    plate.cut([[x, y], [x + (random() - 0.5) * 2, y - high]], weight * 0.9, 'shade');
  }
}

const inWindow = ({ w, h }: Tool) => (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [x * w, y * h]);

/** The lower edge of each curtain doubles back. The ribs rise from the folds and taper into the sky. */
function arcticSky(tool: Tool): void {
  const { plate, w, h, weight, fine } = tool;
  const on = inWindow(tool);
  const random = chance(29);
  for (let star = 0; star < (fine ? 26 : 12); star += 1) {
    const [x, y, r] = [random() * w, random() * 0.45 * h, 0.4 + 0.7 * random()];
    plate.cut([[x - r, y], [x + r, y]], () => r * 1.25, 'shade');
  }
  const ribbon = (fold: Pt[], high: number): void => {
    const hem = curve(on(fold), false, fine ? 14 : 8);
    const count = hem.length;
    for (let i = 0; i < count; i += 1) {
      const [x, y] = hem[i];
      const long = high * h * (0.8 + 0.15 * Math.sin(i * 0.21) + 0.2 * random());
      const shine = 0.7 + 0.35 * Math.cos(i * 0.37);
      plate.cut([[x, y], [x + long * 0.08, y - long * 0.33], [x + long * 0.32, y - long]],
        (t) => weight * shine * (1.45 - 1.39 * t), i % 4 ? 'shade' : 'line');
    }
    plate.cut(hem, weight * 1.45);
    plate.cut(hem.map(([x, y]): Pt => [x - 0.7, y + h * 0.027]), weight * 0.7, 'shade');
  };
  ribbon([[-0.04, 0.34], [0.13, 0.14], [0.25, 0.095], [0.285, 0.126], [0.215, 0.227], [0.26, 0.269], [0.39, 0.19], [0.55, 0.08]], 0.2);
  ribbon([[0.27, 0.344], [0.44, 0.287], [0.64, 0.145], [0.734, 0.17], [0.656, 0.247], [0.584, 0.335], [0.675, 0.36], [0.86, 0.164], [1.04, 0.22]], 0.28);
}

/** A low roof under packed snow. Only the top of the doorway clears the drift. */
function buriedHut(tool: Tool): void {
  const { plate, fine, weight, h } = tool;
  const on = inWindow(tool);
  const face = on([[0.085, 0.77], [0.085, 0.56], [0.18, 0.45], [0.29, 0.56], [0.48, 0.57], [0.48, 0.76]]);
  plate.form(face, weight, weight * 1.4);
  for (let i = 0; i < (fine ? 8 : 5); i += 1) {
    const y = 0.54 + i * (fine ? 0.026 : 0.04);
    plate.cut(on([[0.095, y], [0.285, y], [0.476, y + 0.01]]), () => weight * 0.65, 'shade');
  }
  plate.form(on([[0.14, 0.74], [0.14, 0.565], [0.205, 0.565], [0.205, 0.74]]), weight, weight * 1.5);
  plate.cut(on([[0.15, 0.725], [0.15, 0.587], [0.196, 0.587]]), () => weight * 0.9);
  plate.cut(on([[0.29, 0.56], [0.29, 0.745]]), () => weight * 1.7);
  const roof = curve(on([[0.05, 0.58], [0.078, 0.5], [0.161, 0.402], [0.245, 0.396], [0.36, 0.405], [0.417, 0.427], [0.518, 0.561], [0.47, 0.582], [0.401, 0.569], [0.322, 0.578], [0.279, 0.565]]));
  plate.cover([...roof, ...on([[0.18, 0.46], [0.05, 0.59]])]);
  plate.cut(roof, (t) => weight * (1.15 + 0.66 * t));
  plate.cut(on([[0.05, 0.59], [0.179, 0.452], [0.298, 0.596], [0.51, 0.593]]), () => weight * 1.65);
  for (let i = 0; i < (fine ? 5 : 3); i += 1) {
    const t = i / (fine ? 5 : 3);
    const x = 0.22 + 0.074 * t;
    const y = 0.452 + 0.11 * t;
    plate.cut(curve(on([[x, y], [x + 0.115, y - 0.017], [x + 0.2, y + 0.008]])), weight * 0.8, 'shade');
  }
  const count = fine ? 13 : 7;
  for (let i = 0; i < count; i += 1) {
    const x = 0.303 + i * 0.202 / (count - 1);
    const long = 0.045 + 0.102 * Math.sin(1.9 * i + 0.7) ** 2;
    plate.cut(on([[x, 0.583], [x - 0.001, 0.605], [x + 0.002, 0.59 + long]]), (t) => weight * (4.2 * (1 - t) ** 1.4 + 0.24));
  }
  const drift = curve(on([[-0.01, 0.608], [0.064, 0.595], [0.158, 0.659], [0.218, 0.636], [0.284, 0.667], [0.398, 0.723], [0.483, 0.64], [0.56, 0.69]]));
  plate.cover([...drift, ...on([[0.67, 0.8], [0, 0.8]])]);
  plate.cut(drift, () => weight * 1.45);
  for (const i of [1, 2, 3]) plate.cut(drift.slice(i * 7, -i * 6).map(([x, y]): Pt => [x - i, y + h * 0.026 * i]), weight * (1 - i * 0.13), 'shade');
}

/** A laden sledge with upturned runners, lashings and a high push rail. */
function sledge(tool: Tool): void {
  const { plate, weight, fine } = tool;
  const on = inWindow(tool);
  for (const shift of [-0.035, 0]) {
    const runner = curve(on([[0.56, 0.94 + shift], [0.83, 0.927 + shift], [0.91, 0.895 + shift], [0.961, 0.809 + shift], [0.951, 0.775 + shift], [0.93, 0.79 + shift]]));
    plate.cut(runner, (t) => weight * (shift ? 1 : 2.2 - 0.95 * t), shift ? 'shade' : 'line');
  }
  for (const x of [0.61, 0.706, 0.803, 0.872]) {
    plate.cut(on([[x, 0.925], [x + 0.014, 0.82]]), () => weight * 1.55);
    if (fine) plate.cut(on([[x + 0.01, 0.925], [x + 0.023, 0.82]]), () => weight * 0.9, 'shade');
  }
  plate.form(on([[0.586, 0.814], [0.91, 0.799], [0.893, 0.837], [0.588, 0.855]]), weight, weight * 1.6);
  const bundle = curve(on([[0.606, 0.812], [0.631, 0.686], [0.68, 0.676], [0.721, 0.63], [0.79, 0.636], [0.82, 0.696], [0.87, 0.724], [0.886, 0.793]]));
  plate.form(bundle, weight, weight * 1.6);
  plate.hatch(bundle, 0.24, fine ? 3 : 2, weight * 0.82, { tone: () => 0.65 });
  for (const [x, y] of [[0.65, 0.68], [0.74, 0.629], [0.831, 0.705]]) {
    plate.cut(curve(on([[x, y], [x + 0.014, (y + 0.8) / 2], [x + 0.01, 0.82]])), () => weight * 1.7);
  }
  plate.cut(curve(on([[0.602, 0.859], [0.59, 0.648], [0.576, 0.608], [0.552, 0.61]])), () => weight * 1.85);
  plate.cut(on([[0.592, 0.678], [0.662, 0.823]]), () => weight * 1.1);
}

/** A level horizon, broken pack ice, then the wind-scoured foreground. */
function winter(tool: Tool): void {
  const { plate, weight, fine } = tool;
  const on = inWindow(tool);
  arcticSky(tool);
  plate.cut(on([[0, 0.477], [1, 0.477]]), () => weight);
  const random = chance(4);
  for (let i = 0; i < (fine ? 30 : 15); i += 1) {
    const x = random();
    const y = 0.492 + 0.118 * random();
    const width = 0.012 + 0.056 * random();
    plate.cut(on([[x - width, y], [x, y - random() * 0.052], [x + width * 0.5, y], [x + width * 2.3, y]]), weight * 0.95, 'shade');
  }
  for (const line of [
    [[0.99, 0.512], [0.814, 0.554], [0.925, 0.586], [0.775, 0.604]],
    [[0.967, 0.562], [0.916, 0.62], [0.945, 0.655], [0.88, 0.698]],
    [[0.45, 1], [0.569, 0.922], [0.483, 0.893], [0.514, 0.822], [0.338, 0.775]],
    [[1, 0.947], [0.905, 0.986], [0.82, 0.962], [0.676, 1]],
  ] as Pt[][]) plate.cut(on(line), weight * 1.25);
  buriedHut(tool);
  sledge(tool);
}

function birds({ plate, w, h, weight }: Tool, spots: readonly Pt[]): void {
  for (const [x, y] of spots) {
    const s = 0.035 * h;
    plate.cut(curve([[x * w - s * 1.6, y * h - s * 0.3], [x * w - s * 0.7, y * h - s * 0.9], [x * w, y * h], [x * w + s * 0.8, y * h - s * 0.8], [x * w + s * 1.7, y * h - s * 0.1]]), weight * 1.3);
  }
}

/** The view at one time of the year, on its own black ground. */
export function landOf(season: Season, w: number, h: number, weight: number): Plate {
  const plate = new Plate();
  const tool: Tool = { plate, w, h, weight, fine: h > 130 };
  plate.cover([[0, 0], [w, 0], [w, h], [0, h]]);
  if (season === 'summer') sun(tool, 0.47, 0.2, 0.088, true);
  if (season === 'autumn') sun(tool, 0.47, 0.44, 0.075, false);
  if (season === 'winter') {
    winter(tool);
    return plate;
  }
  hills(tool);
  if (season === 'summer') {
    meadow(tool);
    birds(tool, [[0.62, 0.17], [0.68, 0.12]]);
  }
  if (season === 'autumn') {
    furrows(tool);
    birds(tool, [[0.56, 0.2], [0.62, 0.26], [0.66, 0.17], [0.73, 0.23]]);
  }
  tree(tool, season);
  hut(tool, season);
  return plate;
}

/** The season in the window when the marker has come down to `low` (0 to 1). */
export const seasonOf = (low: number): Season => (low < 0.33 ? 'summer' : low < 0.64 ? 'autumn' : 'winter');
