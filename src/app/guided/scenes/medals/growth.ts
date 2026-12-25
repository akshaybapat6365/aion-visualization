/* What grows: bare branches, roots, single leaves and the wide tree. */

import { Body, Plate, TAU, chance, clamp, curve, lerp, place, profile } from '../aion/engrave';
import type { Ink, Pt } from '../aion/engrave';

export interface Growth {
  long: number;
  wide: number;
  depth: number;
  seed: number;
  /** How far the twigs of one fork stand apart. */
  open?: number;
  /** How much each limb winds. */
  wind?: number;
  /** Draws every limb toward this angle. */
  pull?: { angle: number; by: number };
  ink?: Ink;
  shade?: Ink;
}

/** A limb that forks again and again: the bare tree with its twigs, or a root. Returns the tips. */
export function limb(plate: Plate, w: number, from: Pt, angle: number, growth: Growth): Pt[] {
  const { long, wide, depth, seed, open = 0.5, wind = 0.24, pull, ink = 'line', shade = 'shade' } = growth;
  const random = chance(seed);
  const tips: Pt[] = [];
  const grow = (x: number, y: number, way: number, reach: number, thick: number, level: number): void => {
    const steps = 5;
    const spine: Pt[] = [[x, y]];
    let heading = way;
    const sway = (random() - 0.5) * 2;
    let [px, py] = [x, y];
    for (let step = 0; step < steps; step += 1) {
      heading += wind * (sway * (step % 2 ? 1 : -1) + (random() - 0.5) * 1.2);
      if (pull) heading += Math.sin(pull.angle - heading) * pull.by;
      px += (Math.cos(heading) * reach) / steps;
      py += (Math.sin(heading) * reach) / steps;
      spine.push([px, py]);
    }
    const last = level === 0;
    const thin = last ? 0.12 * thick : 0.62 * thick;
    const body = new Body(spine, (u) => lerp(thick, thin, u), undefined, 30);
    if (!last) {
      const forks = random() < 0.32 ? 3 : 2;
      for (let fork = 0; fork < forks; fork += 1) {
        const side = forks === 2 ? fork * 2 - 1 : fork - 1;
        const at = 0.99 - (forks === 3 && side === 0 ? 0 : random() * 0.12);
        const [fx, fy] = body.at(at, 0);
        grow(fx, fy, heading + side * open * lerp(0.7, 1.3, random()), reach * lerp(0.62, 0.86, random()), thick * 0.62, level - 1);
      }
      if (random() < 0.7) {
        const at = lerp(0.35, 0.7, random());
        const [fx, fy] = body.at(at, 0);
        grow(fx, fy, heading + (random() < 0.5 ? -1 : 1) * open * 1.5, reach * 0.5, thick * 0.4, Math.max(0, level - 2));
      }
    } else tips.push([px, py]);
    if (thick < 1.5 * w) {
      plate.cut(body.edge(0, 0, 1, 8), (t) => Math.max(w * 0.6, thick * 1.5) * lerp(1, last ? 0.4 : 0.7, t), ink);
      return;
    }
    const outline = body.outline(0, 1, 14);
    plate.cover(outline);
    const lines = Math.max(1, Math.round((thick * 2) / (2 * w)));
    for (let index = 1; index <= lines; index += 1) {
      const v = -1 + (2 * index) / (lines + 1);
      plate.broken(18, (t) => [body.at(t, v), body.shade(t, v) + 0.24 - [0.1, 0.42, 0.26][index % 3] + 0.22 * Math.sin(t * 17 + index * 2)], w * 0.8, index % 2 ? ink : shade);
    }
    plate.cut(body.edge(-1, 0, 1, 14), () => w * (Math.cos(heading) < 0 ? 1.7 : 0.95), ink);
    plate.cut(body.edge(1, 0, 1, 14), () => w * (Math.cos(heading) < 0 ? 0.95 : 1.7), ink);
  };
  grow(from[0], from[1], angle, long, wide, depth);
  return tips;
}

/** One leaf with its middle vein; the half away from the light is hatched. */
export function leaf(plate: Plate, w: number, x: number, y: number, angle: number, long: number, wide: number, dark: number, ink: Ink = 'line', shade: Ink = 'shade'): void {
  const upper = place([[0, 0], [0.3 * long, -wide], [0.7 * long, -0.72 * wide], [long, 0]], x, y, 1, 1, angle);
  const lower = place([[0, 0], [0.3 * long, wide], [0.7 * long, 0.72 * wide], [long, 0]], x, y, 1, 1, angle);
  const top = curve(upper, false, 4);
  const low = curve(lower, false, 4);
  plate.cover([...top, ...[...low].reverse()]);
  plate.cut(top, () => w * 0.85, ink);
  plate.cut(low, () => w * 1.35, ink);
  plate.cut(place([[0, 0], [0.86 * long, 0]], x, y, 1, 1, angle), w * 0.9, dark > 0.5 ? shade : ink);
  if (dark < 0.3) return;
  const many = Math.max(2, Math.round(long / (2 * w)));
  for (let line = 1; line < many; line += 1) {
    if (dark < 0.62 && line % 2) continue;
    const t = line / many;
    plate.cut(place([[t * long, 0], [t * long + 0.13 * long, wide * 0.86 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.1))]], x, y, 1, 1, angle), () => w * 0.7, shade);
  }
}

/** The wide tree: a gnarled trunk, boughs that reach out, and a crown of leaf rosettes. Gives back places where birds can sit. */
export function wideTree(plate: Plate, w: number, options: { x: number; y: number; h: number; wide: number; leaf: number; seed?: number; ink?: Ink; shade?: Ink; rows?: number }): Pt[] {
  const { x, y, h, wide, leaf: long, seed = 5, ink = 'line', shade = 'shade', rows = 1 } = options;
  const random = chance(seed);
  const put = (px: number, py: number): Pt => [x + px * wide, y + py * h];
  const boughs: Pt[][] = [
    [[-0.01, -0.36], [-0.12, -0.46], [-0.27, -0.5], [-0.42, -0.6]],
    [[0.01, -0.36], [0.13, -0.45], [0.27, -0.49], [0.42, -0.58]],
    [[-0.01, -0.38], [-0.07, -0.54], [-0.19, -0.66], [-0.27, -0.8]],
    [[0.01, -0.38], [0.08, -0.53], [0.18, -0.67], [0.28, -0.78]],
    [[0, -0.38], [0.01, -0.58], [-0.02, -0.74], [0.01, -0.92]],
  ].map((way) => way.map(([px, py]) => put(px, py)));
  const drawBough = (way: Pt[]): void => {
    const body = new Body(way, profile([0.05, 0.032, 0.022, 0.01].map((part) => part * h)), undefined, 40);
    plate.cover(body.outline(0, 1, 24));
    const lines = Math.max(2, Math.round((0.08 * h) / (2.2 * w)));
    for (let index = 1; index < lines; index += 1) {
      const v = -1 + (2 * index) / lines;
      plate.broken(26, (t) => [body.at(t, v), body.shade(t, v) + 0.3 - [0.15, 0.5, 0.3][index % 3]], w * 0.8, index % 2 ? ink : shade);
    }
    plate.cut(body.edge(-1, 0, 1, 24), () => w * 1.1, ink);
    plate.cut(body.edge(1, 0, 1, 24), () => w * 1.7, ink);
  };
  /* leaves in rosettes: the outer ring lies behind, the middle in front */
  const rosettes: [number, number, number][] = [];
  const middle: Pt = [0, -0.69];
  const ringOf = (count: number, rx: number, ry: number, r: number, turn: number): void => {
    for (let index = 0; index < count; index += 1) {
      const angle = turn + (index / count) * TAU;
      const [px, py] = [middle[0] + Math.cos(angle) * rx, middle[1] + Math.sin(angle) * ry];
      /* the crown is open below, where trunk and boughs show */
      if (py > -0.5 && Math.abs(px) < 0.2) continue;
      rosettes.push([px, py, r * lerp(0.88, 1.12, random())]);
    }
  };
  ringOf(17, 0.405, 0.235, 0.09, 0.1);
  boughs.slice(0, 4).forEach(drawBough);
  drawBough(boughs[4]);
  const second = rosettes.length;
  ringOf(11, 0.25, 0.15, 0.092, 0.4);
  ringOf(5, 0.115, 0.075, 0.09, 0.2);
  rosettes.push([0, -0.7, 0.085]);
  const drawRosette = ([cx, cy, r]: [number, number, number]): void => {
    const [ox, oy] = put(cx, cy);
    const size = r * wide;
    const dark = clamp(0.3 + 0.85 * cx + 0.95 * (cy - middle[1]) / 0.24 * 0.5);
    for (const [ring, share] of [[1, 1.7], [0.66, 1.25], [0.32, 0.8]] as const) {
      const leaves = Math.max(5, Math.round(((size * ring * 4.6) / long) * share * 0.62 * rows));
      const start = random() * TAU;
      for (let index = 0; index < leaves; index += 1) {
        const angle = start + (index / leaves) * TAU + (random() - 0.5) * 0.34;
        const big = long * lerp(0.85, 1.15, random());
        const reach = size * ring - big * 0.55;
        leaf(plate, w, ox + Math.cos(angle) * reach, oy + Math.sin(angle) * reach * 0.9, angle + 0.28 * Math.cos(angle), big, big * 0.26, clamp(dark + 0.26 * Math.sin(angle) + 0.16 * Math.cos(angle)), ink, shade);
      }
    }
  };
  rosettes.slice(0, second).forEach(drawRosette);
  boughs.forEach((way) => drawBough(way.slice(0, 3)));
  rosettes.slice(second).forEach(drawRosette);
  /* the trunk with its roots */
  for (const [side, far, low] of [[-1, 0.19, 0.035], [1, 0.2, 0.03], [-1, 0.1, 0.055], [1, 0.105, 0.06]] as const) {
    const root = new Body([put(side * 0.012, -0.09), put(side * far * 0.42, -0.014 + low * 0.2), put(side * far * 0.76, low * 0.62), put(side * far, low)], profile([0.045, 0.026, 0.015, 0.003].map((part) => part * h)), undefined, 30);
    plate.cover(root.outline(0, 1, 18));
    plate.round(root, 2.2 * w, w * 0.7);
    plate.cut(root.edge(-1, 0, 1, 18), () => w * 1.2, ink);
    plate.cut(root.edge(1, 0, 1, 18), () => w * 1.5, ink);
  }
  const stem = new Body([put(0, 0.02), put(0.012, -0.12), put(-0.012, -0.26), put(0, -0.42)], profile([0.098, 0.062, 0.05, 0.05, 0.062].map((part) => part * h)), undefined, 60);
  plate.cover(stem.outline(0, 1, 30));
  const bark = Math.max(5, Math.round((0.11 * h) / (1.7 * w)));
  for (let index = 1; index < bark; index += 1) {
    const v = -1 + (2 * index) / bark;
    plate.broken(44, (t) => [stem.at(0.01 + 0.98 * t, clamp(v + 0.13 * Math.sin(t * 13 + index * 2.4), -1, 1)), stem.shade(t, v) + 0.42 - [0.15, 0.55, 0.32, 0.7][index % 4] + 0.24 * Math.sin(t * 25 + index * 3)], w * 0.95, index % 2 ? ink : shade);
  }
  plate.cut(stem.edge(-1, 0, 0.94, 30), () => w * 1.2, ink);
  plate.cut(stem.edge(1, 0, 0.94, 30), () => w * 2.1, ink);
  return [[-0.405, -0.77], [-0.2, -0.915], [0.04, -0.965], [0.255, -0.895], [0.42, -0.755], [0.36, -0.56], [-0.33, -0.545]].map(([px, py]) => put(px, py));
}
