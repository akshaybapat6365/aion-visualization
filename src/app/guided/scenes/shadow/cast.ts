/*
 * The others: a neighbor who has brought bread, people in the street, and two
 * figures in the cave. All of them are built like the man himself and look to
 * the right; whoever looks to the left is mirrored.
 */

import { Body, Plate, curve, lerp, place, profile, smooth } from './engrave';
import type { Pt } from './engrave';
import { drape, hand, scaled, shoe, sleeve, toolOf, trouser } from './people';
import type { Tool } from './people';

const put = (tool: Tool, points: readonly Pt[]): Pt[] => scaled(points, tool.s);

export function mirrored(plate: Plate): Plate {
  return new Plate(plate.light).add(plate, 0, 0, -1, 1);
}

/** A closed form with an outline and a few parallel lines. */
function piece(tool: Tool, points: readonly Pt[], angle: number, tone: number, density = 5): Pt[] {
  const shape = curve(put(tool, points), true, density);
  tool.plate.cover(shape);
  tool.plate.hatch(shape, angle, 2.2, tool.weight * 0.75, { tone: (x) => tone + (x / tool.s) * 0.12 });
  tool.plate.contour(shape, tool.weight * 0.8, tool.weight * 1.4);
  return shape;
}

/* ---------- the neighbor ---------- */

/** A round, friendly face under a straw hat, turned half toward us. The origin is the pit of the neck. */
function friendHead(tool: Tool, x: number, y: number): void {
  const { plate, s, weight } = tool;
  const at = (points: readonly Pt[]): Pt[] => place(put(tool, points), x * s, y * s);
  const neck = at([[-0.24, 0.12], [-0.22, -0.42], [0.2, -0.36], [0.24, 0.12]]);
  plate.cover(neck);
  plate.cut([neck[0], neck[1]], () => weight * 1.2);
  const face = curve(at([[-0.36, -0.86], [-0.33, -0.52], [-0.18, -0.26], [0.06, -0.17], [0.25, -0.26], [0.36, -0.46], [0.42, -0.62], [0.41, -0.86], [0.3, -1.12], [-0.02, -1.2], [-0.28, -1.12]]), true, 5);
  plate.cover(face);
  plate.hatch(face, 1.2, 2.3, weight * 0.55, { tone: (px) => 0.42 - 0.85 * (px / s - x + 0.18) });
  plate.contour(face, weight * 0.9, weight * 1.5);
  /* ear and hair at the temple */
  plate.form(curve(at([[-0.35, -0.84], [-0.47, -0.86], [-0.49, -0.7], [-0.4, -0.56], [-0.32, -0.6]]), true, 4), weight * 0.8, weight * 1.2);
  for (const [a, b] of [[-0.33, -1.02], [-0.27, -0.98], [-0.21, -0.97]] as const) plate.cut(at([[a, b], [a - 0.02, b + 0.12], [a + 0.01, b + 0.22]]), weight * 0.9);
  /* laughing eyes, a broad nose, a moustache and a smile */
  const k = s > 17 ? 1 : 1.15;
  plate.cut(at(curve([[0.0, -0.76], [0.06, -0.82], [0.13, -0.77]], false, 5)), () => weight * 1.25 * k);
  plate.cut(at(curve([[0.27, -0.77], [0.33, -0.82], [0.385, -0.77]], false, 5)), () => weight * 1.25 * k);
  if (s > 17) {
    plate.cut(at(curve([[-0.03, -0.93], [0.06, -0.97], [0.15, -0.93]], false, 5)), weight * 1.2);
    plate.cut(at(curve([[0.27, -0.94], [0.34, -0.97], [0.4, -0.93]], false, 5)), weight * 1.2);
    for (const off of [0, 0.05]) plate.cut(at([[-0.1 - off, -0.8 + off], [-0.15 - off, -0.76 + off]]), () => weight * 0.6);
  }
  plate.cut(at(curve([[0.22, -0.8], [0.27, -0.68], [0.33, -0.61], [0.26, -0.57], [0.19, -0.6]], false, 5)), () => weight * 1.05);
  plate.cut(at(curve([[0.02, -0.41], [0.17, -0.33], [0.32, -0.4]], false, 6)), () => weight * 1.3 * k);
  const lobes = at(curve([[0.21, -0.55], [0.11, -0.54], [0.01, -0.46], [-0.06, -0.5], [0.0, -0.4], [0.12, -0.41], [0.22, -0.48], [0.31, -0.42], [0.4, -0.43], [0.42, -0.52], [0.36, -0.48], [0.3, -0.54]], true, 4));
  plate.form(lobes, weight * 0.8, weight * 1.1);
  plate.hatch(lobes, 0.4, 1.9, weight * 0.8, { tone: () => 0.9 });
  /* a straw hat with a broad brim */
  const crown = at(curve([[-0.46, -1.02], [-0.47, -1.36], [-0.34, -1.58], [0.02, -1.64], [0.36, -1.57], [0.48, -1.35], [0.47, -1.02]], false, 6));
  plate.cover(crown);
  const plaits = Math.max(3, Math.round((0.6 * s) / 2.6));
  for (let plait = 1; plait < plaits; plait += 1) {
    const k = plait / plaits;
    plate.broken(20, (t) => {
      const u = 2 * t - 1;
      return [[(x + u * 0.46 * Math.sqrt(1 - (k * 0.8) ** 4)) * s, (y - 1.04 - 0.54 * k + 0.06 * (1 - u * u)) * s], 0.62 + 0.4 * u + 0.15 * Math.sin(t * 40 + plait)];
    }, weight * 0.8);
  }
  plate.cut(crown, () => weight * 1.35);
  plate.cut(at(curve([[-0.46, -1.17], [0, -1.09], [0.47, -1.17]], false, 6)), () => weight * 1.9);
  const brim = at(curve([[-0.96, -0.95], [-0.62, -1.06], [-0.2, -1.02], [0.2, -1.02], [0.62, -1.06], [0.98, -0.95], [0.7, -0.88], [0.1, -0.86], [-0.6, -0.88]], true, 6));
  plate.cover(brim);
  plate.hatch(brim, 0.03, 2, weight * 0.75, { tone: (px) => 0.6 + 0.3 * (px / s - x) });
  plate.contour(brim, weight * 0.9, weight * 1.5);
}

/** A basket of willow with loaves under a cloth; the origin is the middle of its foot. */
function basket(tool: Tool, x: number, y: number): void {
  const { plate, s, weight } = tool;
  const at = (points: readonly Pt[]): Pt[] => place(put(tool, points), x * s, y * s);
  /* loaves first, the basket stands before them */
  const loaf = (cx: number, cy: number, long: number, turn: number): void => {
    const shape = place(curve(put(tool, [[-long, 0.04], [-long * 0.86, -0.14], [-long * 0.3, -0.24], [long * 0.4, -0.23], [long * 0.9, -0.12], [long, 0.05], [long * 0.6, 0.15], [-long * 0.6, 0.15]]), true, 4), (x + cx) * s, (y + cy) * s, 1, 1, turn);
    plate.cover(shape);
    plate.contour(shape, weight * 0.9, weight * 1.4);
    for (const k of [-0.5, -0.12, 0.26, 0.62]) plate.cut(place(put(tool, [[long * k - 0.05, -0.17], [long * k + 0.03, -0.08], [long * k + 0.04, 0.02]]), (x + cx) * s, (y + cy) * s, 1, 1, turn), weight * 1.0);
  };
  loaf(-0.24, -0.92, 0.46, -0.5);
  loaf(0.3, -0.94, 0.48, 0.42);
  loaf(0.02, -0.82, 0.5, -0.04);
  const cloth = curve(at([[0.18, -0.74], [0.48, -0.86], [0.78, -0.72], [0.86, -0.4], [0.66, -0.34], [0.54, -0.46], [0.36, -0.3], [0.24, -0.52]]), true, 4);
  const wall = curve(at([[-0.82, -0.66], [-0.72, -0.3], [-0.58, 0], [0.58, 0], [0.72, -0.3], [0.82, -0.66]]), false, 6);
  plate.cover(wall);
  const rows = s > 17 ? 6 : 4;
  for (let row = 0; row < rows; row += 1) {
    const k = (row + 0.5) / rows;
    const half = lerp(0.8, 0.58, k);
    const parts = s > 17 ? 36 : 22;
    plate.cut(at(Array.from({ length: parts + 1 }, (_, index) => {
      const t = index / parts;
      return [lerp(-half, half, t), lerp(-0.64, -0.03, k) + 0.045 * Math.sin(Math.PI * t) + 0.024 * Math.sin(t * 26 + (row % 2) * Math.PI)] as Pt;
    })), () => weight * 1.05);
  }
  plate.cut(wall, () => weight * 1.4);
  plate.form(at(curve([[-0.86, -0.72], [0, -0.66], [0.86, -0.72], [0.88, -0.62], [0, -0.56], [-0.88, -0.62]], true, 4)), weight * 0.9, weight * 1.3);
  plate.form(cloth, weight * 0.9, weight * 1.3);
  plate.hatch(cloth, 1.0, 2.3, weight * 0.7, { tone: () => 0.6 });
  /* the handle goes up to the hands */
  const bow = new Body(at([[-0.8, -0.66], [-0.6, -1.16], [0, -1.38], [0.6, -1.16], [0.8, -0.66]]), () => 0.045 * s, undefined, 30);
  plate.form(bow.outline(0, 1, 24), weight * 0.8, weight * 1.2);
}

/** The neighbor, before he is mirrored: he looks to the right. */
export function neighbor(size: number, weight: number): Plate {
  const tool = toolOf(size, weight);
  const { plate, s } = tool;
  trouser(tool, [[0.24, -3.5], [0.3, -1.95], [0.42, -0.28]], 1, 0);
  trouser(tool, [[-0.24, -3.5], [-0.28, -1.95], [-0.36, -0.24]], 1, 0.15);
  /* shirt with wide shoulders, a waistcoat over it, and an apron */
  drape(tool, [[-0.24, -6.18], [-0.72, -5.98], [-0.9, -5.5], [-0.84, -4.7], [-0.8, -3.9], [-0.84, -3.2]], [[0.28, -6.18], [0.6, -5.96], [0.78, -5.4], [0.92, -4.6], [0.86, -3.9], [0.78, -3.2]], { pleats: 3, from: 0.5, dim: 0.0, bright: 0.85, hem: 0.03 });
  drape(tool, [[-0.42, -4.72], [-0.52, -4.0], [-0.56, -3.0], [-0.58, -2.2]], [[0.84, -4.74], [0.94, -4.0], [0.92, -3.0], [0.92, -2.24]], { pleats: 3, from: 0.2, phase: 0.6, dim: 0.35, bright: 1.0, hem: 0.05 });
  plate.cut(put(tool, curve([[-0.86, -4.66], [0, -4.56], [0.9, -4.68]], false, 6)), () => weight * 1.8);
  for (const [x0, x1] of [[-0.44, -0.3], [0.5, 0.62]] as const) plate.cut(put(tool, curve([[x0, -6.02], [x1, -5.4], [x1 + 0.05, -4.72]], false, 6)), () => weight * 1.5);
  /* the far arm, the basket, the near arm */
  hand(tool, [1.3, -4.76], 0.1, { kind: 'hold', thumb: 1 });
  sleeve(tool, [[0.62, -5.76], [0.98, -4.96], [1.3, -4.76]], { rolled: true, dim: 0 });
  basket(tool, 1.02, -3.4);
  hand(tool, [0.62, -4.62], -0.12, { kind: 'hold', thumb: 1 });
  sleeve(tool, [[-0.62, -5.74], [-0.66, -4.62], [0.62, -4.62]], { rolled: true, dim: 0.05 });
  friendHead(tool, 0.06, -6.2);
  /* a neckerchief */
  piece(tool, [[-0.36, -6.34], [0.04, -6.18], [0.4, -6.32], [0.42, -6.1], [0.14, -5.98], [0.2, -5.68], [0.02, -5.72], [-0.02, -5.98], [-0.38, -6.12]], 0.5, 0.65, 4);
  return plate;
}

/** The place of his face, in heads from the middle of his feet (before he is mirrored). */
export const FACE_OF_NEIGHBOR: Pt = [0.04, -6.22];

/* ---------- people in the street ---------- */

export type Passer = 'shawl' | 'hat' | 'child' | 'old' | 'maid';

function plainHead(tool: Tool, x: number, y: number): void {
  const { plate, s, weight } = tool;
  const at = (points: readonly Pt[]): Pt[] => place(put(tool, points), x * s, y * s);
  plate.cover(at([[-0.22, 0.14], [-0.2, -0.4], [0.2, -0.4], [0.22, 0.14]]));
  const face = curve(at([[-0.35, -0.84], [-0.3, -0.5], [-0.14, -0.26], [0.06, -0.2], [0.24, -0.34], [0.36, -0.6], [0.38, -0.86], [0.26, -1.14], [0, -1.24], [-0.26, -1.12]]), true, 4);
  plate.form(face, weight * 0.8, weight * 1.3);
}

/** Somebody who passes by. Their faces are covered in the picture, so only hats and clothes tell them apart. */
export function passer(kind: Passer, size: number, weight: number): Plate {
  const tool = toolOf(size, weight);
  const { plate, s } = tool;
  if (kind === 'hat') {
    trouser(tool, [[0.22, -3.5], [0.3, -1.95], [0.42, -0.28]], 1, 0.1);
    trouser(tool, [[-0.22, -3.5], [-0.28, -1.95], [-0.38, -0.24]], 1, 0.2);
    drape(tool, [[-0.26, -6.2], [-0.76, -6.0], [-0.9, -5.4], [-0.72, -4.5], [-0.94, -3.2], [-1.06, -2.0]], [[0.26, -6.2], [0.7, -5.98], [0.84, -5.4], [0.7, -4.5], [0.86, -3.2], [0.94, -2.05]], { pleats: 4, from: 0.45, dim: 0.05, bright: 0.85 });
    plate.cut(put(tool, [[0.24, -6.1], [0.32, -5.0], [0.26, -2.1]]), () => weight * 1.1);
    hand(tool, [1.16, -3.7], 1.3, { kind: 'hold' });
    plate.cut(put(tool, [[1.24, -3.62], [1.36, 0]]), () => weight * 2);
    sleeve(tool, [[0.62, -5.74], [1.0, -4.66], [1.16, -3.7]], {});
    hand(tool, [-0.98, -3.5], 1.5, { kind: 'rest' });
    sleeve(tool, [[-0.68, -5.74], [-1.02, -4.6], [-0.98, -3.5]], { dim: 0.2 });
    plainHead(tool, 0, -6.2);
    piece(tool, [[-0.36, -7.22], [-0.4, -7.96], [-0.3, -8.06], [0.3, -8.06], [0.42, -7.96], [0.38, -7.22]], Math.PI / 2, 0.55, 3);
    piece(tool, [[-0.62, -7.26], [0, -7.16], [0.66, -7.26], [0.6, -7.12], [0, -7.04], [-0.56, -7.12]], 0, 0.5, 4);
    return plate;
  }
  if (kind === 'old') {
    /* bent forward over a stick */
    trouser(tool, [[0.0, -3.2], [0.16, -1.8], [0.24, -0.28]], 1, 0.1);
    trouser(tool, [[-0.36, -3.2], [-0.42, -1.8], [-0.56, -0.24]], 1, 0.2);
    drape(tool, [[0.0, -5.66], [-0.6, -5.5], [-0.92, -4.7], [-0.86, -3.6], [-0.9, -2.3]], [[0.46, -5.6], [0.82, -5.2], [0.74, -4.4], [0.5, -3.6], [0.52, -2.3]], { pleats: 3, from: 0.4, dim: 0.05, bright: 0.85 });
    hand(tool, [1.28, -3.5], 0.5, { kind: 'hold' });
    plate.cut(put(tool, curve([[1.18, -3.66], [1.42, -3.7], [1.46, -3.4], [1.5, 0]], false, 5)), () => weight * 2);
    sleeve(tool, [[0.2, -5.2], [0.42, -4.1], [1.28, -3.5]], {});
    plainHead(tool, 0.56, -5.56);
    piece(tool, [[0.06, -6.5], [0.16, -6.92], [0.62, -7.02], [0.98, -6.76], [1.04, -6.46]], 0.3, 0.55, 4);
    piece(tool, [[-0.2, -6.52], [0.5, -6.5], [1.34, -6.34], [1.26, -6.24], [0.5, -6.38], [-0.16, -6.42]], 0, 0.5, 4);
    return plate;
  }
  if (kind === 'child') {
    for (const [x, dim] of [[0.24, 0.8], [-0.24, 1]] as const) {
      const leg = new Body(put(tool, [[x, -2.4], [x * 1.1, -1.2], [x * 1.2, -0.3]]), profile([0.24, 0.2, 0.17].map((k) => k * s)), undefined, 14);
      plate.form(leg.outline(0, 1, 12), weight * 0.8 * dim, weight * 1.3 * dim);
      shoe(tool, x * 1.2, 0, 1);
    }
    drape(tool, [[-0.24, -4.86], [-0.6, -4.7], [-0.7, -4.0], [-0.84, -2.9], [-1.0, -1.7]], [[0.24, -4.86], [0.56, -4.7], [0.68, -4.0], [0.84, -2.9], [1.0, -1.72]], { pleats: 4, from: 0.3, dim: 0.1, bright: 0.95 });
    for (const [joints, dim] of [[[[0.52, -4.5], [0.86, -3.7], [1.08, -2.96]], 0], [[[-0.54, -4.5], [-0.88, -3.7], [-0.98, -2.9]], 0.2]] as const) {
      hand(tool, joints[2], 1.2, { kind: 'rest' }, 0.85);
      sleeve(tool, joints, { wide: 0.8, dim });
    }
    plainHead(tool, 0, -4.84);
    piece(tool, [[-0.42, -5.8], [-0.42, -6.12], [-0.2, -6.32], [0.2, -6.32], [0.42, -6.12], [0.42, -5.8]], 0.3, 0.6, 4);
    piece(tool, [[-0.8, -5.74], [-0.4, -5.88], [0.4, -5.88], [0.8, -5.74], [0.4, -5.66], [-0.4, -5.66]], 0, 0.55, 4);
    return plate;
  }
  /* two women: one in a long shawl, one with a jug on her arm */
  drape(tool, [[-0.4, -4.6], [-0.7, -3.4], [-1.04, -1.6], [-1.24, 0]], [[0.42, -4.6], [0.68, -3.4], [0.98, -1.6], [1.18, 0]], { pleats: 6, from: 0.15, dim: 0.05, bright: 0.9, hem: 0.06 });
  if (kind === 'shawl') {
    plainHead(tool, 0, -6.1);
    drape(tool, [[-0.2, -7.42], [-0.6, -7.0], [-0.58, -6.3], [-1.0, -5.6], [-1.14, -4.4], [-0.86, -3.3]], [[0.16, -7.44], [0.2, -7.1], [-0.18, -6.3], [0.3, -5.8], [0.42, -4.6], [0.1, -3.0]], { pleats: 3, from: 0.2, dim: 0.1, bright: 0.9, hem: 0.12 });
    drape(tool, [[0.1, -7.44], [0.42, -7.0], [0.34, -6.3], [0.3, -5.8], [0.34, -4.6], [0.1, -3.0]], [[0.18, -7.44], [0.54, -7.1], [0.5, -6.3], [0.84, -5.6], [1.02, -4.5], [0.78, -3.4]], { pleats: 2, from: 0.2, dim: 0.2, bright: 1, hem: 0.12 });
    return plate;
  }
  drape(tool, [[-0.24, -6.1], [-0.6, -5.92], [-0.72, -5.4], [-0.5, -4.5]], [[0.24, -6.1], [0.58, -5.92], [0.7, -5.4], [0.5, -4.5]], { pleats: 2, from: 0.3, dim: 0.1, bright: 0.95, hem: 0.0 });
  hand(tool, [0.94, -4.3], -0.4, { kind: 'hold' }, 0.9);
  sleeve(tool, [[0.56, -5.66], [0.78, -4.62], [0.94, -4.3]], { wide: 0.86 });
  hand(tool, [-0.62, -3.6], 1.4, { kind: 'rest' }, 0.9);
  sleeve(tool, [[-0.58, -5.66], [-0.86, -4.6], [-0.62, -3.6]], { wide: 0.86, dim: 0.15 });
  plainHead(tool, 0, -6.12);
  piece(tool, [[-0.38, -6.66], [-0.46, -7.1], [-0.26, -7.42], [0.1, -7.5], [0.4, -7.28], [0.46, -7.02], [0.2, -7.2], [-0.1, -7.16], [-0.24, -6.9], [-0.26, -6.6]], 0.7, 0.6, 4);
  piece(tool, [[-0.42, -7.3], [-0.62, -7.36], [-0.7, -7.16], [-0.58, -6.96], [-0.42, -7.02]], 0.7, 0.6, 4);
  return plate;
}

/** The place of the face of each of them, in heads from the middle of the feet. */
export const FACE_OF: Record<Passer, Pt> = { shawl: [0.02, -6.12], hat: [0.02, -6.22], child: [0.02, -4.86], old: [0.58, -5.58], maid: [0.02, -6.14] };

/* ---------- the two figures in the cave ---------- */

/** A profile that is softer than that of the man. */
const SOFT_FACE: readonly Pt[] = [[0.12, -1.22], [0.27, -1.1], [0.335, -0.94], [0.335, -0.83], [0.36, -0.73], [0.445, -0.625], [0.41, -0.575], [0.35, -0.555], [0.38, -0.49], [0.345, -0.455], [0.36, -0.41], [0.31, -0.365], [0.3, -0.29], [0.2, -0.23], [0.06, -0.28]];

function softHead(tool: Tool, x: number, y: number, turn: number, long: boolean): void {
  const { plate, s, weight } = tool;
  const at = (points: readonly Pt[]): Pt[] => place(put(tool, points), x * s, y * s, 1, 1, turn);
  const neck = at([...curve([[0.12, -0.3], [0.09, -0.08], [0.2, 0.14]]), ...curve([[-0.26, 0.16], [-0.2, -0.12], [-0.24, -0.44]])]);
  plate.cover(neck);
  plate.cut(at(curve([[0.12, -0.3], [0.09, -0.08], [0.2, 0.14]])), weight * 1.1);
  if (long) {
    /* loose hair falls down the back in long strands */
    const back = at(curve([[-0.1, -1.36], [-0.42, -1.16], [-0.52, -0.7], [-0.56, -0.1], [-0.74, 0.6], [-0.66, 1.3], [-0.36, 1.52], [-0.2, 0.9], [-0.1, 0.2], [-0.12, -0.5]], true, 6));
    plate.cover(back);
    const strands = Math.max(4, Math.round((0.5 * s) / 2));
    for (let strand = 0; strand < strands; strand += 1) {
      const k = strand / (strands - 1);
      plate.cut(at(curve([[-0.06 - 0.1 * k, -1.3], [lerp(-0.14, -0.5, k), -0.84], [lerp(-0.12, -0.55, k), -0.1], [lerp(-0.22, -0.72, k), 0.6], [lerp(-0.34, -0.62, k), 1.36 + 0.14 * Math.sin(k * 3)]], false, 8)), (t) => weight * (0.5 + 0.55 * smooth(0, 0.3, t) * (1 - 0.4 * t)));
    }
    plate.contour(back, weight * 0.7, weight * 1.3);
  }
  const face = at([...curve(SOFT_FACE, false, 5), ...curve([[-0.1, -0.36], [-0.3, -0.5], [-0.42, -0.84], [-0.3, -1.14], [-0.08, -1.27], [0.12, -1.22]], false, 5)]);
  plate.cover(face);
  plate.cut(at(curve(SOFT_FACE.slice(1), false, 6)), () => weight * 1.3);
  if (s > 11) {
    plate.cut(at(curve([[0.29, -0.79], [0.23, -0.775], [0.17, -0.8]], false, 4)), weight * 1.1);
    plate.cut(at(curve([[0.31, -0.9], [0.23, -0.92], [0.15, -0.89]], false, 4)), weight * 0.9);
    plate.cut(at([[0.345, -0.46], [0.27, -0.45]]), weight * 0.9);
  }
  const cap = long
    ? curve([[0.27, -1.1], [0.2, -1.32], [-0.06, -1.42], [-0.34, -1.32], [-0.48, -1.04], [-0.48, -0.66], [-0.38, -0.34], [-0.16, -0.44], [-0.04, -0.66], [0.04, -0.88], [0.14, -1.02]], true, 5)
    : curve([[0.29, -1.08], [0.22, -1.34], [-0.06, -1.42], [-0.36, -1.32], [-0.5, -1.02], [-0.47, -0.6], [-0.3, -0.38], [-0.18, -0.54], [-0.14, -0.78], [0.0, -0.8], [0.06, -1.0], [0.18, -1.05]], true, 5);
  const hair = at(cap);
  plate.cover(hair);
  const waves = Math.max(3, Math.round((0.42 * s) / 2.1));
  for (let wave = 0; wave < waves; wave += 1) {
    const k = (wave + 0.4) / waves;
    plate.cut(at(curve([[lerp(0.2, 0.2, k), lerp(-1.3, -1.06, k)], [lerp(-0.08, -0.02, k), lerp(-1.38, -1.0, k)], [lerp(-0.4, -0.12, k), lerp(-1.16, -0.86, k)], [lerp(-0.45, -0.18, k), lerp(-0.7, -0.58, k)]], false, 8)), weight * 0.95);
  }
  plate.contour(hair, weight * 0.8, weight * 1.4);
  if (!long) {
    /* a short beard */
    const beard = at(curve([[-0.1, -0.72], [0.02, -0.52], [0.18, -0.42], [0.33, -0.46], [0.38, -0.36], [0.34, -0.14], [0.16, -0.06], [-0.04, -0.2], [-0.14, -0.44]], true, 4));
    plate.cover(beard);
    plate.hatch(beard, 1.1, 1.9, weight * 0.8, { tone: () => 0.9 });
    plate.contour(beard, weight * 0.7, weight * 1.2);
  }
}

/** The woman in the cave. With `reach` she lifts a hand to the thread that comes down to her. */
export function anima(size: number, weight: number, reach: boolean): Plate {
  const tool = toolOf(size, weight);
  const { plate, s } = tool;
  for (const [x, y] of [[0.34, 0], [-0.16, 0.02]] as const) plate.form(curve(put(tool, [[x - 0.16, y - 0.12], [x + 0.2, y - 0.16], [x + 0.46, y - 0.04], [x + 0.4, y + 0.03], [x - 0.16, y + 0.03]]), true, 4), weight * 0.8, weight * 1.3);
  /* a long plain gown, held under the breast by a cord */
  drape(tool, [[-0.4, -4.86], [-0.62, -3.7], [-0.82, -2.0], [-1.2, -0.06]], [[0.44, -4.86], [0.56, -3.7], [0.64, -2.0], [1.0, -0.1]], { pleats: 6, from: 0.05, phase: 0.5, dim: 0.0, bright: 0.95, hem: 0.09 });
  drape(tool, [[-0.26, -6.08], [-0.58, -5.9], [-0.62, -5.4], [-0.42, -4.8]], [[0.26, -6.08], [0.52, -5.9], [0.68, -5.4], [0.46, -4.8]], { pleats: 3, from: 0.1, phase: 1, dim: 0.15, bright: 1.0, hem: 0.0 });
  plate.cut(put(tool, curve([[-0.43, -4.82], [0.02, -4.74], [0.47, -4.84]], false, 6)), () => weight * 1.9);
  plate.cut(put(tool, curve([[0.2, -4.78], [0.28, -4.2], [0.22, -3.6]], false, 6)), () => weight * 1.1);
  const near: readonly Pt[] = reach ? [[-0.48, -5.66], [-0.82, -4.76], [-0.42, -3.98]] : [[-0.48, -5.66], [-0.84, -4.66], [-0.72, -3.62]];
  const far: readonly Pt[] = reach ? [[0.5, -5.68], [1.08, -5.66], [1.4, -6.62]] : [[0.48, -5.66], [0.76, -4.64], [0.68, -3.62]];
  hand(tool, far[2], reach ? -1.3 : 1.55, { kind: reach ? 'hold' : 'rest', thumb: reach ? -1 : 1 }, 0.86);
  sleeve(tool, far, { wide: 0.86, cuff: false, dim: -0.05 });
  softHead(tool, 0.04, -6.12, reach ? -0.16 : 0.04, true);
  hand(tool, near[2], reach ? 0.7 : 1.45, { kind: 'rest', thumb: -1 }, 0.86);
  sleeve(tool, near, { wide: 0.86, cuff: false, dim: 0.1 });
  return plate;
}

/** The hand of the anima that holds the thread, in heads from the middle of her feet. */
export const HAND_OF_ANIMA: Pt = [1.5, -6.96];

/** The man in the cave: a long cloak and a short beard. */
export function animus(size: number, weight: number): Plate {
  const tool = toolOf(size, weight);
  const { plate } = tool;
  shoe(tool, 0.3, 0, 1);
  shoe(tool, -0.3, 0.02, 1);
  drape(tool, [[-0.36, -6.0], [-0.6, -4.6], [-0.68, -2.6], [-0.8, -0.3]], [[0.4, -6.0], [0.6, -4.6], [0.62, -2.6], [0.74, -0.34]], { pleats: 4, from: 0.25, dim: 0.1, bright: 1.0, hem: 0.05 });
  plate.cut(put(tool, curve([[-0.62, -4.3], [0, -4.2], [0.62, -4.32]], false, 6)), () => weight * 1.8);
  hand(tool, [0.66, -4.3], -0.3, { kind: 'rest', thumb: 1 }, 0.95);
  sleeve(tool, [[0.62, -5.72], [0.98, -4.72], [0.66, -4.3]], { cuff: false });
  drape(tool, [[-0.24, -6.24], [-0.86, -6.02], [-1.06, -5.0], [-1.14, -2.8], [-1.22, -0.7]], [[0.2, -6.24], [0.06, -5.6], [-0.2, -4.4], [-0.34, -2.8], [-0.4, -0.6]], { pleats: 4, from: 0.2, phase: 0.8, dim: -0.05, bright: 0.85, hem: 0.08 });
  softHead(tool, 0.04, -6.2, 0.03, false);
  piece(tool, [[-0.4, -6.4], [0.02, -6.2], [0.36, -6.36], [0.4, -6.16], [0.02, -6.0], [-0.44, -6.16]], 0.2, 0.6, 4);
  return plate;
}

