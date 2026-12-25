/*
 * What grows in the garden: round trees, cypresses, palms, bushes, hills, and
 * the great tree with the serpent. Every plant stands on y = 0 around x = 0.
 */

import { Body, Plate, TAU, chance, clamp, curve, lerp, mixPt, place, profile, smooth } from './engrave';
import type { Pt } from './engrave';

export type PlantKind = 'round' | 'cypress' | 'palm' | 'bush' | 'hill';

/** Short level strokes at the foot, longer on the side away from the light. */
function footing(plate: Plate, half: number, weight: number, random: () => number, rows = 3): void {
  for (let row = 0; row < rows; row += 1) {
    const y = row * 1.9 + 0.6;
    const left = -half * (0.55 + 0.35 * random()) * (1 - row * 0.22);
    const right = half * (1.35 + 0.7 * random()) * (1 - row * 0.2);
    plate.cut([[left, y], [(left + right) / 2, y + 0.4], [right, y]], weight * 0.7, 'shade');
  }
}

/** One round mass of leaves: a scalloped edge and leaf marks that close up in the shade. */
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
    const round = Math.sqrt(Math.max(0, 1 - px * px - py * py));
    return clamp((0.72 + 0.5 * px + 0.68 * py - 0.54 * round) / 1.35 + dark);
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
      const r = leaf * 0.48;
      const arc: Pt[] = [-1.15, -0.55, 0, 0.55, 1.15].map((turn) => [px + Math.cos(lean + turn) * r, py + Math.sin(lean + turn) * r] as Pt);
      plate.cut(arc, weight * (0.55 + 0.5 * deep), deep > 0.5 ? 'line' : 'shade');
    }
  }
  plate.hatch(outline, 0.95, 2.5, weight * 0.55, { tone: (x, y) => (depth(x, y) - 0.42) * 1.5 });
  plate.contour(outline, weight * 0.6, weight * 1.35);
}

function trunk(plate: Plate, points: readonly Pt[], widths: readonly number[], weight: number, gap = 2.4): Body {
  const body = new Body(points, profile(widths), undefined, 40);
  plate.cover(body.outline(0, 1, 24));
  plate.round(body, gap, weight * 0.55, { bulge: 0.5, lift: 0.02 });
  plate.rails(body, 0, 1, weight * 0.75, weight * 1.5);
  return body;
}

export function roundTree(h: number, seed: number, weight: number): Plate {
  const plate = new Plate();
  const random = chance(seed);
  footing(plate, 0.16 * h, weight, random);
  const lean = (random() - 0.5) * 0.06 * h;
  trunk(plate, [[0, 0], [lean * 0.4, -0.2 * h], [lean, -0.44 * h]], [0.05, 0.03, 0.026, 0.03].map((w) => w * h), weight);
  for (const side of [-1, 1]) {
    trunk(plate, [[lean * 0.6, -0.3 * h], [lean + side * 0.06 * h, -0.4 * h], [lean + side * 0.14 * h, -0.5 * h]], [0.016, 0.012, 0.008].map((w) => w * h), weight * 0.8);
  }
  const leaf = clamp(0.075 * h, 3.3, 7.5);
  const many = h < 34 ? 4 : h < 60 ? 6 : 8;
  const cx = lean;
  const cy = -0.66 * h;
  const start = random() * TAU;
  const lobes: [number, number, number, number][] = [];
  for (let index = 0; index < many; index += 1) {
    const angle = start + (TAU * index) / many;
    const reach = 0.19 + 0.05 * random();
    lobes.push([cx + Math.cos(angle) * reach * 1.12 * h, cy + Math.sin(angle) * reach * h, 0.135 + 0.04 * random(), Math.sin(angle)]);
  }
  lobes.sort((a, b) => a[3] - b[3]);
  for (const [x, y, r, low] of lobes) clump(plate, x, y, r * 1.12 * h, r * h, leaf, weight, random, 0.1 * low);
  clump(plate, cx - 0.05 * h, cy - 0.04 * h, 0.19 * h, 0.165 * h, leaf, weight, random, -0.04);
  if (h > 46) clump(plate, cx + 0.09 * h, cy + 0.09 * h, 0.15 * h, 0.125 * h, leaf, weight, random, 0.06);
  return plate;
}

export function bush(h: number, seed: number, weight: number): Plate {
  const plate = new Plate();
  const random = chance(seed);
  footing(plate, 0.62 * h, weight, random);
  const leaf = clamp(0.2 * h, 3, 6);
  clump(plate, 0.42 * h, -0.36 * h, 0.44 * h, 0.38 * h, leaf, weight, random, 0.08);
  clump(plate, -0.4 * h, -0.36 * h, 0.44 * h, 0.4 * h, leaf, weight, random);
  clump(plate, 0.02 * h, -0.5 * h, 0.5 * h, 0.48 * h, leaf, weight, random);
  return plate;
}

export function cypress(h: number, seed: number, weight: number): Plate {
  const plate = new Plate();
  const random = chance(seed);
  footing(plate, 0.1 * h, weight, random);
  trunk(plate, [[0, 0], [0, -0.1 * h]], [0.026 * h, 0.022 * h], weight);
  const lean = (random() - 0.5) * 0.05 * h;
  const body = new Body([[0, -0.07 * h], [lean * 0.4, -0.45 * h], [lean, -h]], profile([0.05, 0.1, 0.122, 0.125, 0.115, 0.095, 0.066, 0.034, 0.004].map((w) => w * h)), undefined, 48);
  const bumps = Math.max(7, Math.round(h / 7));
  const outline: Pt[] = [];
  for (const side of [-1, 1]) {
    const edge: Pt[] = [];
    for (let index = 0; index <= bumps * 3; index += 1) {
      const u = index / (bumps * 3);
      const tooth = 1 + 0.16 * (1 - ((index % 3) / 3)) * Math.min(1, 6 * (1 - u));
      edge.push(body.at(u, side * tooth));
    }
    outline.push(...(side < 0 ? edge : edge.reverse()));
  }
  plate.cover(outline);
  const lines = Math.max(5, Math.round((0.25 * h) / 2.6));
  for (let index = 1; index < lines; index += 1) {
    const v = -1 + (2 * index) / lines;
    const wait = [0.24, 0.62, 0.4, 0.8][index % 4];
    plate.broken(22, (t) => {
      const u = 0.04 + 0.92 * t;
      const w = v + 0.1 * Math.sin(u * 21 + index * 1.7);
      return [body.at(u, w), 0.42 + 0.45 * v - wait * 0.7 + 0.28 * Math.sin(u * 30 + index * 2.2)];
    }, weight * 0.9, index % 2 ? 'line' : 'shade');
  }
  plate.contour(outline, weight * 0.7, weight * 1.5);
  return plate;
}

export function palm(h: number, seed: number, weight: number): Plate {
  const plate = new Plate();
  const random = chance(seed);
  footing(plate, 0.13 * h, weight, random);
  const way = random() > 0.5 ? 1 : -1;
  const top: Pt = [way * 0.07 * h, -0.72 * h];
  const stem = new Body([[0, 0], [-way * 0.02 * h, -0.34 * h], top], profile([0.034, 0.024, 0.022, 0.024].map((w) => w * h)), undefined, 40);
  plate.cover(stem.outline(0, 1, 20));
  const rings = Math.max(6, Math.round(h / 7));
  for (let ring = 1; ring < rings; ring += 1) {
    const u = ring / rings;
    plate.cut([-1, -0.5, 0, 0.5, 1].map((v) => stem.at(u - 0.014 * (1 - v * v), v)), weight * 0.75, ring % 2 ? 'line' : 'shade');
  }
  plate.rails(stem, 0, 1, weight * 0.75, weight * 1.4);
  const fronds = h < 40 ? 7 : 10;
  const order = Array.from({ length: fronds }, (_, index) => index).sort((a, b) => Math.abs(b - (fronds - 1) / 2) - Math.abs(a - (fronds - 1) / 2));
  for (const index of order.reverse()) {
    const spread = -Math.PI / 2 + ((index - (fronds - 1) / 2) / (fronds - 1)) * 4.1;
    const reach = (0.3 + 0.06 * random()) * h;
    const drop = (0.14 + 0.1 * Math.abs(Math.cos(spread))) * h;
    const tip: Pt = [top[0] + Math.cos(spread) * reach, top[1] + Math.sin(spread) * reach * 0.72 + drop];
    const mid: Pt = [top[0] + Math.cos(spread) * reach * 0.6, top[1] + Math.sin(spread) * reach * 0.86];
    const frond = new Body([top, mid, tip], profile([0.012, 0.04, 0.045, 0.034, 0.004].map((w) => w * h)), undefined, 24);
    plate.cover(frond.outline(0, 1, 12));
    plate.cut(frond.edge(0, 0, 1, 12), weight * 1.15);
    const blades = Math.max(6, Math.round(frond.length / Math.max(2.6, h * 0.035)));
    for (let blade = 1; blade < blades; blade += 1) {
      const u = blade / blades;
      for (const side of [-1, 1]) {
        plate.cut([frond.at(u * 0.95, 0), frond.at(Math.min(1, u + 0.1), side * 0.7), frond.at(Math.min(1, u + 0.17), side * 1.25)], weight * (side > 0 ? 0.95 : 0.7), side > 0 ? 'line' : 'shade');
      }
    }
  }
  return plate;
}

/** A hill as the old maps draw it: seen from the side, one flank in shade. */
export function hill(h: number, seed: number, weight: number): Plate {
  const plate = new Plate();
  const random = chance(seed);
  const wide = 1.15 + 0.3 * random();
  const peak = -0.1 + 0.2 * random();
  const crest = profile([0, 0.12, 0.42, 0.8, 1, 0.86, 0.6, 0.27, 0.08, 0]);
  const at = (t: number): Pt => [(lerp(-1, 1, t) + peak * Math.sin(Math.PI * t)) * wide * h, -h * crest(t) * (1 + 0.05 * Math.sin(t * 17 + seed)) + 0.02 * h];
  const line = Array.from({ length: 49 }, (_, index) => at(index / 48));
  plate.cover([...line, [wide * h, 0.03 * h], [-wide * h, 0.03 * h]]);
  const rows = Math.max(8, Math.round((wide * h * 1.15) / 2.7));
  for (let row = 0; row < rows; row += 1) {
    const t = lerp(0.46, 0.96, row / rows);
    const [x, y] = at(t);
    const fall = -y * (0.5 + 0.5 * (row % 3 === 0 ? 1 : random()));
    if (fall < 2) continue;
    plate.cut(curve([[x, y + 0.5], [x + fall * 0.28, y + fall * 0.42], [x + fall * 0.42, y + fall]], false, 5), weight * (row % 2 ? 0.95 : 0.65), row % 2 ? 'line' : 'shade');
  }
  for (let row = 0; row < rows * 0.35; row += 1) {
    const t = lerp(0.22, 0.42, random());
    const [x, y] = at(t);
    const fall = -y * (0.2 + 0.25 * random());
    plate.cut(curve([[x + fall * 0.2, y + fall * 0.6], [x, y + fall * 1.1], [x - fall * 0.35, y + fall * 1.9]], false, 4), weight * 0.6, 'shade');
  }
  plate.cut(line, (t) => weight * lerp(0.8, 1.7, smooth(0.35, 0.75, t)) * Math.min(1, 0.1 + 8 * Math.min(t, 1 - t)));
  return plate;
}

/* ---------- the great tree ---------- */

function leafAt(plate: Plate, x: number, y: number, angle: number, long: number, wide: number, weight: number, dark: number): void {
  const side = (way: number): Pt[] => [0, 0.16, 0.36, 0.58, 0.8, 1].map((t) => [t * long, way * wide * Math.sin(Math.PI * t ** 0.78)] as Pt);
  const outline = place([...side(-1), ...side(1).slice(1, -1).reverse()], x, y, 1, 1, angle);
  plate.cover(outline);
  plate.contour(outline, weight * 0.6, weight * 1.25, dark > 0.66 ? 'shade' : 'line');
  plate.cut(place([[0, 0], [long * 0.5, wide * 0.08], [long * 0.92, 0]], x, y, 1, 1, angle), weight * 0.6, 'shade');
  const lower = Math.cos(angle) > 0 ? 1 : -1;
  const veins = dark > 0.42 ? 5 : dark > 0.2 ? 3 : 0;
  for (let vein = 1; vein <= veins; vein += 1) {
    const t = vein / (veins + 1);
    plate.cut(place([[t * long * 0.85, 0], [t * long * 0.85 + wide * 0.55, lower * wide * 0.82 * Math.sin(Math.PI * t ** 0.78)]], x, y, 1, 1, angle), weight * 0.55, 'shade');
  }
}

export interface GreatTree {
  /** Coils that run behind the trunk. */
  behind: Plate;
  tree: Plate;
  serpent: Plate;
  /** Mouth of the serpent. */
  mouth: Pt;
}

/** The tree in the middle of the garden. Its trunk stays slim, so that the serpent can wind round it. */
export function greatTree(h: number, weight: number, withSerpent: boolean): GreatTree {
  const tree = new Plate();
  const random = chance(31);
  const fork = -0.47 * h;
  footing(tree, 0.13 * h, weight, random, 4);
  /* branches first, so that leaves and trunk lie over them */
  const boughs: Pt[][] = [
    [[0, fork + 0.05 * h], [-0.09 * h, -0.55 * h], [-0.23 * h, -0.62 * h]],
    [[0, fork + 0.05 * h], [0.1 * h, -0.56 * h], [0.23 * h, -0.63 * h]],
    [[0, fork + 0.02 * h], [-0.05 * h, -0.62 * h], [-0.13 * h, -0.76 * h]],
    [[0, fork + 0.02 * h], [0.05 * h, -0.62 * h], [0.12 * h, -0.78 * h]],
    [[0, fork + 0.02 * h], [0.01 * h, -0.64 * h], [0, -0.82 * h]],
  ];
  const stem = new Body([[0, 0.012 * h], [0.008 * h, -0.14 * h], [-0.008 * h, -0.3 * h], [0, fork]], profile([0.066, 0.036, 0.029, 0.027, 0.028, 0.034].map((w) => w * h)), undefined, 60);
  tree.cover(stem.outline(0, 1, 30));
  const bark = Math.max(4, Math.round((0.06 * h) / 3));
  for (let index = 1; index < bark; index += 1) {
    const v = -1 + (2 * index) / bark;
    tree.broken(30, (t) => [stem.at(0.02 + 0.96 * t, v + 0.16 * Math.sin(t * 12 + index * 2.4)), stem.shade(t, v) + 0.35 - [0.2, 0.55, 0.35, 0.7][index % 4] + 0.25 * Math.sin(t * 23 + index * 3)], weight * 0.85, index % 2 ? 'line' : 'shade');
  }
  tree.round(stem, 3, weight * 0.5, { bulge: 0.5, lift: -0.06 });
  tree.rails(stem, 0, 1, weight * 0.9, weight * 1.8);
  for (const bough of boughs) trunk(tree, bough, [0.024, 0.015, 0.011, 0.007].map((w) => w * h), weight * 0.9);
  /* rosettes of leaves, the outer ones behind */
  const long = clamp(0.05 * h, 7.5, 21);
  const rich = h > 250;
  const rosettes: [number, number, number][] = [];
  const outer = rich ? 13 : 9;
  for (let index = 0; index < outer; index += 1) {
    const angle = -Math.PI + 0.12 + ((TAU - 0.9) * index) / (outer - 1) - 0.42 + 0.3;
    rosettes.push([Math.cos(angle) * 0.29 * h, -0.735 * h + Math.sin(angle) * 0.185 * h, 0.095 * h]);
  }
  const inner = rich ? 8 : 5;
  for (let index = 0; index < inner; index += 1) {
    const angle = 0.5 + (TAU * index) / inner;
    rosettes.push([Math.cos(angle) * 0.165 * h, -0.745 * h + Math.sin(angle) * 0.105 * h, 0.09 * h]);
  }
  rosettes.push([0.01 * h, -0.76 * h, 0.1 * h]);
  const fruits: Pt[] = [];
  rosettes.forEach(([x, y, r], order) => {
    const px = x / (0.38 * h);
    const py = (y + 0.75 * h) / (0.26 * h);
    const dark = clamp(0.3 + 0.42 * px + 0.5 * py);
    const count = Math.max(8, Math.round((rich ? 18 : 13) * (order === rosettes.length - 1 ? 1.1 : 1)));
    for (const [ring, share] of [[1, 0.62], [0.68, 0.5], [0.34, 0.34]] as const) {
      const leaves = Math.round(count * share);
      const start = random() * TAU;
      for (let index = 0; index < leaves; index += 1) {
        const angle = start + (TAU * index) / leaves + (random() - 0.5) * 0.3;
        const reach = r * ring;
        const size = long * (0.85 + 0.3 * random());
        const ox = x + Math.cos(angle) * (reach - size * 0.55);
        const oy = y + Math.sin(angle) * (reach - size * 0.55) * 0.9;
        leafAt(tree, ox, oy, angle + 0.25 * Math.cos(angle), size, size * 0.24, weight, clamp(dark + 0.24 * Math.sin(angle) + 0.14 * Math.cos(angle) + (ring < 1 ? -0.08 : 0.06)));
      }
    }
    if (order % 3 === 1) fruits.push([x + 0.02 * h, y + r * 0.72]);
  });
  for (const [x, y] of fruits) {
    const r = clamp(0.017 * h, 2.6, 7.5);
    const ball = Array.from({ length: 20 }, (_, index) => [x + Math.cos((TAU * index) / 20) * r, y + Math.sin((TAU * index) / 20) * r] as Pt);
    tree.cut([[x, y - r * 1.9], [x - r * 0.15, y - r]], weight * 0.9);
    tree.cover(ball);
    if (r > 4) tree.hatch(ball, 0.9, 2, weight * 0.6, { tone: (px, py) => 0.2 + ((px - x) * 0.6 + (py - y) * 0.7) / r });
    tree.contour(ball, weight * 0.8, weight * 1.7);
  }
  const behind = new Plate();
  const serpent = new Plate();
  const mouth: Pt = withSerpent ? coil(h, weight, behind, serpent) : [0, 0];
  return { behind, tree, serpent, mouth };
}

/** Rows of scales that follow a body and close up on its dark side. */
export function scales(plate: Plate, body: Body, size: number, weight: number, from = 0, to = 1): void {
  const long = body.length * (to - from);
  const rows = Math.max(3, Math.round(long / (size * 0.72)));
  for (let row = 0; row < rows; row += 1) {
    const u = lerp(from, to, row / rows);
    const wide = (body.width(u, -1) + body.width(u, 1)) || 1;
    const across = Math.max(2, Math.round(wide / size));
    const step = (size * 0.95) / body.length;
    for (let index = 0; index <= across; index += 1) {
      const v = -1 + (2 * (index + (row % 2) * 0.5)) / across;
      if (v > 1.02) continue;
      const half = 1 / across;
      const deep = body.shade(u, clamp(v, -1, 1));
      if (deep < 0.06 && (row + index) % 3) continue;
      const arc = [-1, -0.62, 0, 0.62, 1].map((k) => body.at(clamp(u + step * (1 - k * k)), clamp(v + k * half, -1, 1)));
      plate.cut(arc, weight * lerp(0.5, 1.25, deep), deep > 0.3 ? 'line' : 'shade');
    }
  }
}

/** The serpent climbs the trunk from the ground, leans out and looks down at the man. */
function coil(h: number, weight: number, behind: Plate, front: Plate): Pt {
  const half = 0.0275 * h;
  const turns = 3;
  const low = -0.035 * h;
  const high = -0.4 * h;
  const reach = (y: number): number => (0.034 + 0.018 * smooth(-0.14 * h, 0, y)) * h + half * 0.62;
  const spot = (angle: number): Pt => {
    const y = lerp(low, high, angle / (turns * TAU));
    return [reach(y) * Math.sin(angle), y + 0.0085 * h * Math.cos(angle)];
  };
  const thick = (angle: number): number => half * lerp(0.62, 1, smooth(0, TAU * 0.9, angle));
  const span = (from: number, to: number, count = 14): Pt[] => Array.from({ length: count + 1 }, (_, index) => spot(lerp(from, to, index / count)));
  const wrap = (plate: Plate, points: readonly Pt[], width: (u: number) => number, dark = 0): Body => {
    const body = new Body(points, width, undefined, 60);
    plate.cover(body.outline(0, 1, 40));
    scales(plate, body, half * 0.62, weight * (dark ? 0.8 : 1));
    plate.round(body, 2.5, weight * 0.5, { lift: dark - 0.24, bulge: 0.4 });
    plate.rails(body, 0, 1, weight * 0.95, weight * 1.9);
    return body;
  };
  /* the tail lies on the ground to the right */
  const start = Math.PI * 0.5;
  const tail: Pt[] = [[0.3 * h, 0.012 * h], [0.235 * h, 0.03 * h], [0.17 * h, 0.012 * h], [0.115 * h, 0.022 * h], [0.085 * h, 0.012 * h], ...span(start, start + 0.35, 2)];
  for (let turn = 0; turn < turns; turn += 1) {
    const from = Math.PI * 0.5 + TAU * turn - 0.06;
    wrap(behind, span(from, from + Math.PI + 0.12), (u) => thick(lerp(from, from + Math.PI, u)), 0.3);
  }
  for (let turn = 1; turn < turns; turn += 1) {
    const from = Math.PI * 1.5 + TAU * (turn - 1) - 0.12;
    wrap(front, span(from, from + Math.PI + 0.24), (u) => thick(lerp(from, from + Math.PI, u)));
  }
  wrap(front, tail, (u) => half * lerp(0.05, 0.62, smooth(0, 0.8, u)));
  /* neck: comes round the trunk once more, swings out to the left and rears its head */
  const free: Pt[] = [
    [-0.03 * h, high + 0.052 * h],
    ...[[0.045, 0.02], [0.06, -0.028], [0.0, -0.052], [-0.085, -0.028], [-0.155, 0.022], [-0.215, 0.02], [-0.252, -0.012]].map(([x, y]) => [x * h, high + y * h] as Pt),
  ];
  const body = wrap(front, free, (u) => half * lerp(1, 0.62, smooth(0.35, 0.95, u)));
  /* head, seen from the side */
  const [ex, ey] = body.at(0.985, 0);
  const s = half * 1.5;
  const put = (points: readonly Pt[]): Pt[] => place(points.map(([x, y]) => [x * s, y * s] as Pt), ex, ey, 1, 1, 0.34);
  const top: Pt[] = [[0.5, -0.38], [0.1, -0.56], [-0.5, -0.66], [-1.05, -0.5], [-1.6, -0.2], [-1.86, 0.04]];
  const jaw: Pt[] = [[-1.86, 0.04], [-1.76, 0.2], [-1.2, 0.34], [-0.6, 0.5], [0.05, 0.52], [0.5, 0.42]];
  const skull = [...curve(put(top), false, 6), ...curve(put(jaw), false, 6)];
  front.cut(curve(put([[-1.8, 0.1], [-2.3, 0.24], [-2.62, 0.2]]), false, 6), weight * 0.95);
  front.cut(curve(put([[-2.3, 0.24], [-2.52, 0.42], [-2.72, 0.46]]), false, 6), weight * 0.8);
  front.cover(skull);
  front.hatch(skull, 0.5, 2.3, weight * 0.55, { tone: (_, y) => 0.1 + (y - ey) / (0.9 * s) });
  front.contour(skull, weight * 1, weight * 1.9);
  front.cut(curve(put([[-1.8, 0.08], [-1.2, 0.12], [-0.55, 0.2], [-0.12, 0.08]]), false, 7), weight * 1.15);
  const eye = put([[-0.98, -0.2]])[0];
  const ring = Array.from({ length: 14 }, (_, index) => [eye[0] + Math.cos((TAU * index) / 14) * 0.17 * s, eye[1] + Math.sin((TAU * index) / 14) * 0.15 * s] as Pt);
  front.form(ring, weight * 0.9, weight * 1.3);
  front.cut(curve(put([[-1.4, -0.34], [-0.95, -0.46], [-0.55, -0.32]]), false, 5), weight * 1.1);
  for (const [a, b] of [[[-0.3, -0.5], [-0.12, 0]], [[0.02, -0.5], [0.16, -0.02]]] as [Pt, Pt][]) front.cut(put([a, mixPt(a, b, 0.5), b]), weight * 0.7, 'shade');
  return put([[-1.86, 0.04]])[0];
}
