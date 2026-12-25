/*
 * The mandala: a circle divided by a cross into four parts, with rings, leaves
 * and four gates. It is cut in parts that open one after the other, from the
 * point in the middle outward. Round it the tangle of the disorientation.
 */

import { Body, Plate, TAU, chance, clamp, curve, ellipse, lerp, mixPt, profile, smooth } from './engrave';
import type { Pt } from './engrave';

/** Radius of the outer wall in parts of the size; the gates reach a little further. */
export const WALL = 0.93;
export const GATE_TOP = 1.07;

interface Hand {
  plate: Plate;
  r: number;
  weight: number;
  fine: boolean;
}

/** A place at an angle (0 is above, clockwise) and a distance from the middle. */
const polar = (r: number, angle: number, out: number): Pt => [Math.sin(angle) * out * r, -Math.cos(angle) * out * r];

const circle = ({ plate, r, weight }: Hand, out: number, wide: number): void => {
  plate.cut(ellipse(0, 0, out * r, out * r, 0, 0, TAU, Math.max(48, Math.round(out * r * 0.8))), () => weight * wide);
};

const band = ({ plate, r }: Hand, out: number): void => {
  plate.cover(ellipse(0, 0, out * r, out * r, 0, 0, TAU, 120).slice(0, -1));
};

/** One petal or leaf that grows outward from `from` to `to`; half is its half width as an angle at the widest place. */
function petal(hand: Hand, angle: number, from: number, to: number, half: number, options: { belly?: number; point?: number; veins?: number; inner?: boolean; weight?: number } = {}): void {
  const { plate, r } = hand;
  const { belly = 0.5, point = 0.16, veins = 0, inner = true } = options;
  const weight = hand.weight * (options.weight ?? 1);
  const at = (t: number, v: number): Pt => polar(r, angle + v * half, lerp(from, to, t));
  const side = (way: number, grow = 1): Pt[] => curve([at(0.02, way * 0.34 * grow), at(belly * 0.55, way * 0.92 * grow), at(belly, way * grow), at(0.8, way * 0.62 * grow), at(1 - point * 0.35, way * 0.16 * grow), at(1 - (1 - grow) * 0.3, 0)], false, 7);
  const outline = [...side(-1), ...side(1).reverse().slice(1)];
  plate.cover(outline);
  /* the half that turns from the light is hatched along the leaf */
  const lines = Math.max(2, Math.round((half * lerp(from, to, belly) * r) / 2.7));
  for (let line = 1; line <= lines; line += 1) {
    const v = line / (lines + 0.6);
    plate.cut(Array.from({ length: 10 }, (_, index) => {
      const t = lerp(0.1 + 0.16 * (line % 2), lerp(0.93, 0.55, v), index / 9);
      const wide = Math.sin(Math.PI * clamp(t * 0.9 + 0.1)) ** 0.7;
      return at(t, v * wide * 0.92);
    }), weight * 0.6, 'shade');
  }
  if (inner && hand.fine) {
    plate.cut(side(-0.66).slice(0, -5), weight * 0.55, 'shade');
  }
  plate.cut([at(0.06, 0), at(0.5, 0), at(0.9, 0)], weight * 0.95);
  for (let vein = 0; vein < veins; vein += 1) {
    const t = lerp(0.2, 0.62, vein / Math.max(1, veins - 1));
    plate.cut([at(t, 0), at(t + 0.1, -0.34), at(t + 0.17, -0.62)], weight * 0.6, 'shade');
  }
  plate.cut(side(-1), (t) => weight * lerp(1.05, 0.9, t));
  plate.cut(side(1), (t) => weight * lerp(1.7, 1.1, t));
}

/** The point and the rose round it. */
function core(hand: Hand): void {
  const { plate, r, weight, fine } = hand;
  band(hand, 0.2);
  circle(hand, 0.2, 1.5);
  circle(hand, 0.165, 0.9);
  const beads = fine ? 32 : 20;
  for (let bead = 0; bead < beads; bead += 1) {
    const [x, y] = polar(r, (bead / beads) * TAU, 0.1825);
    plate.cut(ellipse(x, y, 0.004 * r, 0.004 * r, 0, 0, TAU, 8), () => weight * 1.2);
  }
  for (let index = 0; index < 8; index += 1) petal(hand, ((index + 0.5) / 8) * TAU, 0.03, 0.158, 0.34, { belly: 0.6 });
  for (let index = 0; index < 8; index += 1) petal(hand, (index / 8) * TAU, 0.03, 0.14, 0.33, { belly: 0.6 });
  plate.cover(ellipse(0, 0, 0.042 * r, 0.042 * r, 0, 0, TAU, 30).slice(0, -1));
  circle(hand, 0.042, 1.3);
}

/** The first point, solid. */
export function seed(r: number): Plate {
  const plate = new Plate();
  plate.cut(ellipse(0, 0, r * 0.5, r * 0.5, 0, 0, TAU, 20), () => r);
  return plate;
}

/** The cross, and in each of the four parts a plant with leaves and a flower. */
function garden(hand: Hand): void {
  const { plate, r, weight, fine } = hand;
  band(hand, 0.535);
  /* a fine ground of short arcs behind the plants */
  const rings = fine ? 9 : 5;
  for (let ring = 1; ring < rings; ring += 1) {
    const out = lerp(0.215, 0.52, ring / rings);
    for (let quarter = 0; quarter < 4; quarter += 1) {
      const from = quarter * (TAU / 4) + 0.05 / out;
      const to = (quarter + 1) * (TAU / 4) - 0.05 / out;
      plate.broken(60, (t) => {
        const angle = lerp(from, to, t);
        return [polar(r, angle, out), 0.32 + 0.24 * Math.sin(t * Math.PI * 6 + ring * 2) - 0.75 * Math.sin(Math.PI * t) ** 4];
      }, weight * 0.55);
    }
  }
  for (let quarter = 0; quarter < 4; quarter += 1) {
    const middle = quarter * (TAU / 4) + TAU / 8;
    const place = (out: number, side: number): Pt => {
      const [cx, cy] = polar(r, middle, out);
      return [cx + Math.cos(middle) * side * r, cy + Math.sin(middle) * side * r];
    };
    /* leaves on both sides of a stem, the lowest the widest */
    for (const [out, long, lean] of [[0.235, 0.15, 1.22], [0.29, 0.155, 1.0], [0.345, 0.125, 0.8], [0.392, 0.085, 0.6]] as const) {
      for (const way of [-1, 1]) {
        const line: Pt[] = [place(out, 0), place(out + long * 0.34 * Math.cos(lean), way * long * 0.42 * Math.sin(lean) * 1.1), place(out + long * 0.82 * Math.cos(lean * 0.8), way * long * 0.86 * Math.sin(lean)), place(out + long * 1.2 * Math.cos(lean * 0.55), way * long * 1.02 * Math.sin(lean))];
        const leaf = new Body(line.map(([x, y]) => [x, y] as Pt), profile([0.002, 0.016, 0.021, 0.016, 0.001].map((w) => w * r * (long / 0.13))), undefined, 26);
        plate.cover(leaf.outline(0, 1, 18));
        plate.cut(leaf.edge(0, 0.02, 0.92, 14), weight * 0.9);
        const veins = fine ? 6 : 3;
        for (let vein = 1; vein < veins; vein += 1) for (const v of [-0.8, 0.8]) plate.cut([leaf.at(vein / veins - 0.06, 0), leaf.at(vein / veins + 0.06, v)], weight * 0.5, 'shade');
        plate.rails(leaf, 0, 1, weight * 0.95, weight * 1.45);
      }
    }
    plate.cut([place(0.2, 0), place(0.32, 0), place(0.42, 0)], () => weight * 1.7);
    /* the flower: three petals open to the wall */
    for (const way of [-1, 1]) {
      const cup = curve([place(0.41, 0), place(0.425, way * 0.04), place(0.47, way * 0.062), place(0.505, way * 0.046), place(0.47, way * 0.026), place(0.44, way * 0.006)], true, 6);
      plate.form(cup, weight * 0.9, weight * 1.4);
    }
    const bud = curve([place(0.412, 0), place(0.45, -0.024), place(0.512, 0), place(0.45, 0.024)], true, 7);
    plate.form(bud, weight * 0.9, weight * 1.5);
    plate.cut([place(0.42, 0), place(0.46, 0), place(0.5, 0)], weight * 0.8);
  }
  /* the four arms of the cross: a braid between two edges */
  for (let arm = 0; arm < 4; arm += 1) {
    const angle = (arm * TAU) / 4;
    const at = (out: number, side: number): Pt => {
      const [x, y] = polar(r, angle, out);
      return [x + Math.cos(angle) * side * r, y + Math.sin(angle) * side * r];
    };
    const wide = 0.03;
    plate.cover([at(0.19, -wide), at(0.53, -wide), at(0.53, wide), at(0.19, wide)]);
    const waves = 4;
    for (const way of [-1, 1]) {
      for (const shift of [-0.0042, 0.0042]) {
        plate.cut(Array.from({ length: 61 }, (_, index) => {
          const t = index / 60;
          return at(lerp(0.2, 0.52, t), way * Math.sin(t * Math.PI * waves) * 0.0175 + shift);
        }), () => weight * 0.85);
      }
    }
    for (let knot = 0; knot < waves; knot += 1) {
      const [x, y] = at(lerp(0.2, 0.52, (knot + 0.5) / waves), 0);
      plate.form(ellipse(x, y, 0.0065 * r, 0.0065 * r, 0, 0, TAU, 10).slice(0, -1), weight * 0.8, weight * 1.1);
    }
    for (const way of [-1, 1]) plate.cut([at(0.195, way * wide), at(0.36, way * wide), at(0.525, way * wide)], () => weight * (way > 0 ? 1.6 : 1.1));
  }
  circle(hand, 0.522, 1);
  circle(hand, 0.535, 1.7);
}

/** A wreath of laurel whose leaves run from each gate to the next. */
function wreath(hand: Hand): void {
  const { plate, r, weight, fine } = hand;
  band(hand, 0.635);
  const count = fine ? 72 : 48;
  for (let index = 0; index < count; index += 1) {
    const angle = ((index + 0.5) / count) * TAU;
    const quarter = (angle % (TAU / 4)) / (TAU / 4);
    const way = quarter < 0.5 ? 1 : -1;
    const step = (TAU / count) * 1.2;
    for (const out of [-1, 1]) {
      const line = curve([polar(r, angle, 0.585), polar(r, angle + way * step * 0.5, 0.585 + out * 0.02), polar(r, angle + way * step * 1.2, 0.585 + out * 0.031)], false, 5);
      const leaf = new Body(line, profile([0.001, 0.0085, 0.0105, 0.007, 0.0005].map((w) => w * r)), undefined, 14);
      plate.cover(leaf.outline(0, 1, 10));
      plate.contour(leaf.outline(0, 1, 10), weight * 0.65, weight * 1.15);
      if (fine) plate.cut(leaf.edge(0, 0.1, 0.8, 5), weight * 0.55, 'shade');
    }
  }
  circle(hand, 0.585, 0.9);
  for (let knot = 0; knot < 4; knot += 1) {
    const [x, y] = polar(r, (knot * TAU) / 4 + TAU / 8, 0.585);
    plate.form(ellipse(x, y, 0.017 * r, 0.017 * r, 0, 0, TAU, 16).slice(0, -1), weight, weight * 1.5);
    plate.form(ellipse(x, y, 0.007 * r, 0.007 * r, 0, 0, TAU, 10).slice(0, -1), weight * 0.8, weight * 1);
  }
  circle(hand, 0.622, 0.9);
  circle(hand, 0.635, 1.6);
}

/** The great ring of petals, like an open lotus. */
function lotus(hand: Hand): void {
  band(hand, 0.852);
  for (let index = 0; index < 16; index += 1) petal(hand, ((index + 0.5) / 16) * TAU, 0.64, 0.84, 0.172, { belly: 0.56, veins: 0 });
  for (let index = 0; index < 16; index += 1) petal(hand, (index / 16) * TAU, 0.63, 0.815, 0.176, { belly: 0.52, veins: hand.fine ? 3 : 0 });
  circle(hand, 0.852, 1.6);
}

/** The outer wall with a running scroll, and the gates to the four winds. */
function wall(hand: Hand): void {
  const { plate, r, weight, fine } = hand;
  band(hand, WALL);
  const waves = fine ? 48 : 32;
  for (let wave = 0; wave < waves; wave += 1) {
    const at = (share: number, out: number): Pt => polar(r, ((wave + share) / waves) * TAU, lerp(0.862, WALL - 0.018, out));
    plate.cut(curve([at(0, 0.04), at(0.34, 0.42), at(0.62, 0.92), at(0.98, 0.84), at(1.0, 0.44), at(0.8, 0.36), at(0.74, 0.58)], false, 5), (t) => weight * lerp(1.35, 0.7, t));
    if (fine) plate.cut(curve([at(0.3, 0.12), at(0.62, 0.3), at(0.7, 0.14)], false, 4), weight * 0.6, 'shade');
  }
  circle(hand, 0.862, 0.8);
  circle(hand, WALL - 0.018, 0.8);
  circle(hand, WALL, 2);
  for (let gate = 0; gate < 4; gate += 1) {
    const angle = (gate * TAU) / 4;
    /* out: distance from the middle; side: across, clockwise */
    const on = (points: readonly (readonly [number, number])[]): Pt[] => points.map(([side, out]) => {
      const [x, y] = polar(r, angle, out);
      return [x + Math.cos(angle) * side * r, y + Math.sin(angle) * side * r] as Pt;
    });
    const block = (half: number, low: number, high: number, wide = 1): void => {
      plate.form(on([[-half, low], [-half, high], [half, high], [half, low]]).flatMap((point, index, all) => Array.from({ length: 4 }, (_, part) => mixPt(point, all[(index + 1) % 4], part / 4))), weight * 0.9 * wide, weight * 1.6 * wide);
    };
    block(0.105, 0.822, 0.852);
    block(0.09, 0.852, 0.965);
    /* pillars on both sides of the door */
    for (const way of [-1, 1]) {
      for (const x of [0.078, 0.066, 0.054]) plate.cut(on([[way * x, 0.858], [way * x, 0.958]]), () => weight * (x === 0.066 ? 0.7 : 1));
      for (const y of [0.866, 0.95]) plate.cut(on([[way * 0.084, y], [way * 0.048, y]]), () => weight);
    }
    block(0.102, 0.965, 0.983);
    block(0.074, 0.983, 1.003);
    block(0.046, 1.003, 1.021);
    const finial = curve(on([[-0.014, 1.021], [-0.02, 1.036], [0, GATE_TOP], [0.02, 1.036], [0.014, 1.021]]), false, 5);
    plate.form(finial, weight * 0.9, weight * 1.5);
    /* the door stands open: a pointed arch with light lines in it */
    const door = curve(on([[-0.034, 0.824], [-0.034, 0.9], [-0.024, 0.932], [0, 0.953], [0.024, 0.932], [0.034, 0.9], [0.034, 0.824]]), false, 5);
    plate.form(door, weight * 1, weight * 1.6);
    for (const x of fine ? [-0.02, -0.0068, 0.0068, 0.02] : [-0.012, 0.012]) plate.cut(on([[x, 0.83], [x, 0.93 - Math.abs(x) * 1.2]]), weight * 0.8, 'shade');
  }
}

export const PARTS = ['core', 'garden', 'wreath', 'lotus', 'wall'] as const;
export type Part = (typeof PARTS)[number];

/** One part of the mandala with the radius r. The parts overlap: draw them from the wall to the core. */
export function mandalaPart(part: Part, r: number, weight: number): Plate {
  const hand: Hand = { plate: new Plate(), r, weight, fine: r > 150 };
  ({ core, garden, wreath, lotus, wall })[part](hand);
  return hand.plate;
}

/* ---------- the disorientation ---------- */

export interface Thread {
  points: Pt[];
  /** Places along the thread where it is broken: 1 shown, 0 gap. */
  shown: number[];
  /** How far each point may stir. */
  loose: number[];
  phase: number;
}

/**
 * Lines that run in from everywhere, tangled and broken. The nearer they come to
 * the circle the calmer they grow, and they reach it straight and evenly spaced.
 */
export function tangle(r: number, far: number, count: number, parts: number, blocked: (x: number, y: number) => boolean): Thread[] {
  const random = chance(77);
  return Array.from({ length: count }, (_, index) => {
    const angle = ((index + 0.5) / count) * TAU;
    const end = lerp(0.62, 1.12, random()) * far;
    const start = GATE_TOP * r + 0.035 * r;
    const turns = (random() < 0.5 ? -1 : 1) * lerp(8, 19, random());
    const phase = random() * TAU;
    const reach = lerp(0.08, 0.2, random()) * r;
    const drift = (random() - 0.5) * 0.9;
    const points: Pt[] = [];
    const shown: number[] = [];
    const loose: number[] = [];
    const gaps = random() * TAU;
    for (let part = 0; part <= parts; part += 1) {
      const t = part / parts;
      const wild = smooth(0.13, 0.62, t);
      const out = lerp(start, end, t);
      const spin = phase + turns * t + 1.6 * Math.sin(t * 9 + phase);
      const way = angle + drift * wild * t;
      const x = Math.sin(way) * out + Math.cos(spin) * reach * wild;
      const y = -Math.cos(way) * out + Math.sin(spin) * reach * wild;
      points.push([x, y]);
      loose.push(wild);
      const broken = wild > 0.2 && Math.sin(t * 34 + gaps) > 0.8;
      shown.push(broken || blocked(x, y) ? 0 : 1);
    }
    return { points, shown, loose, phase };
  });
}
