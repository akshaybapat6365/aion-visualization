/* The four wings. Each feather is a body of its own with a shaft and barbs; they lie in rows, the short ones over the long ones. */

import { Body, lerp, mixPt, profile, smooth } from './engrave';
import type { Plate, Pt } from './engrave';
import { flip, scaled, soft } from './burin';
import type { Burin } from './burin';

const VANE = profile([0.42, 0.72, 0.9, 1, 1, 1, 1, 0.97, 0.86, 0.62, 0.06]);

export interface FeatherLook {
  half: number;
  bend: number;
  barbs: number;
  /** From where on along the feather the barbs are cut; what lies nearer to the root is covered anyway. */
  bare: number;
  side: number;
}

export function feather({ plate, k, w }: Burin, root: Pt, tip: Pt, look: FeatherLook): void {
  const { half, bend, barbs, bare, side } = look;
  const dx = tip[0] - root[0];
  const dy = tip[1] - root[1];
  const at = (t: number, off: number): Pt => [(root[0] + dx * t - dy * off) * k, (root[1] + dy * t + dx * off) * k];
  const body = new Body([at(0, 0), at(0.3, bend * 0.8), at(0.65, bend), at(1, 0)], (u) => VANE(u) * half * k, undefined, 36);
  const outline = body.outline(0, 1, 24);
  plate.halo(outline, w * 0.9);
  const rows = Math.max(3, Math.round((body.length * (1 - bare)) / barbs));
  const slant = (half * k * 1.25) / body.length;
  for (let row = 0; row < rows; row += 1) {
    const u = lerp(bare, 0.97, row / rows);
    for (const v of [-1, 1]) {
      const far = v === side;
      /* the inner half of a feather lies in the shadow of its neighbour and takes every line, the outer half every other */
      if (!far && row % 2) continue;
      const to = Math.min(1, u + slant * 0.86);
      plate.cut([body.at(u, v * 0.06), body.at(lerp(u, to, 0.55), v * 0.55), body.at(to, v * 0.97)], (t) => w * lerp(far ? 0.72 : 0.6, 0.34, t), 'shade');
    }
  }
  plate.cut(body.edge(0, Math.max(0, bare - 0.1), 0.95, 16), (t) => w * lerp(1.5, 0.6, t), 'line');
  plate.contour(outline, w * 0.7, w * 1.35);
}

interface WingLook {
  arm: readonly Pt[];
  tips: readonly Pt[];
  long: number;
  half: number;
  /** Part of the arm from which the long feathers grow, from the outermost to the innermost. */
  span: readonly [number, number];
}

const UPPER: WingLook = {
  arm: [[84, -300], [176, -424], [300, -512], [434, -520], [546, -430], [612, -296]],
  tips: [[722, -150], [716, -32], [686, 74], [634, 152], [566, 200], [488, 222], [406, 220], [328, 200], [258, 168], [200, 128]],
  long: 17,
  half: 31,
  span: [0.99, 0.2],
};

const LOWER: WingLook = {
  arm: [[70, 40], [160, 6], [272, 30], [376, 108], [448, 212], [488, 318]],
  tips: [[592, 396], [568, 462], [522, 516], [462, 554], [394, 576], [324, 580], [258, 566], [200, 540], [156, 498]],
  long: 13,
  half: 27,
  span: [0.99, 0.22],
};

const pick = (points: readonly Pt[], t: number): Pt => {
  const spot = Math.min(0.9999, Math.max(0, t)) * (points.length - 1);
  const index = Math.floor(spot);
  return mixPt(points[index], points[index + 1], spot - index);
};

function wing(burin: Burin, look: WingLook, side: number): void {
  const { plate, k, w } = burin;
  const arm = soft(flip(look.arm, side), false, 12);
  const tips = soft(flip(look.tips, side), false, 12);
  const barbs = Math.max(2.5, 3.1 * w);
  /* rows from the back to the front: long feathers, then coverts that grow smaller toward the arm */
  const rows: readonly { count: number; reach: number; half: number; bend: number; from: number; to: number; bare: number; spread: number }[] = [
    { count: look.long, reach: 1, half: look.half, bend: 0.07, from: look.span[0], to: look.span[1], bare: 0.42, spread: 1 },
    { count: look.long - 1, reach: 0.58, half: look.half * 0.88, bend: 0.08, from: 0.97, to: 0.14, bare: 0.42, spread: 0.97 },
    { count: look.long + 1, reach: 0.37, half: look.half * 0.74, bend: 0.08, from: 0.96, to: 0.1, bare: 0.4, spread: 0.95 },
    { count: look.long + 5, reach: 0.235, half: look.half * 0.56, bend: 0.05, from: 0.97, to: 0.06, bare: 0.35, spread: 0.93 },
    { count: look.long + 8, reach: 0.145, half: look.half * 0.47, bend: 0.03, from: 0.98, to: 0.04, bare: 0.2, spread: 0.92 },
  ];
  for (const row of rows) {
    for (let index = 0; index < row.count; index += 1) {
      const s = index / (row.count - 1);
      const root = pick(arm, lerp(row.from, row.to, s));
      const goal = pick(tips, lerp(0.5 - row.spread / 2, 0.5 + row.spread / 2, s));
      const tip = mixPt(root, goal, row.reach * lerp(1, 0.96, index % 2));
      feather(burin, root, tip, { half: row.half * lerp(0.92, 1.04, Math.sin(Math.PI * s)), bend: -side * row.bend * lerp(1.1, 0.5, s), barbs, bare: row.bare, side });
    }
  }
  /* the arm of the wing: a narrow ridge of small feathers */
  const path = new Body(scaled(arm, k), profile([10, 17, 20, 20, 17, 10, 2].map((value) => (value * look.half * k) / 29)), undefined, 60);
  const outline = path.outline(0, 1, 50);
  plate.halo(outline, w * 0.9);
  const pace = Math.max(3.4, 13 * k) / path.length;
  for (let column = Math.floor(1 / pace); column >= 0; column -= 1) {
    const u = column * pace;
    for (const v of column % 2 ? [-0.55, 0.45] : [-0.05, 0.95]) {
      const scale: Pt[] = Array.from({ length: 7 }, (_, part) => {
        const q = -1 + part / 3;
        return path.at(u + pace * 1.2 * (1 - q * q), Math.max(-1, Math.min(1, v + q * 0.5)));
      });
      plate.cut(scale, w * lerp(0.75, 1.15, smooth(0.1, 0.7, path.shade(u, v))), 'line');
    }
  }
  plate.contour(outline, w * 0.9, w * 1.7);
}

/** The wings of one side: the lower one lies behind the upper one. */
export function wings(plate: Plate, k: number, w: number, side: number): void {
  const burin: Burin = { plate, k, w };
  wing(burin, LOWER, side);
  wing(burin, UPPER, side);
}

/** The joint at the shoulder round which the wings of one side stir. */
export const JOINT: Pt = [110, -290];
