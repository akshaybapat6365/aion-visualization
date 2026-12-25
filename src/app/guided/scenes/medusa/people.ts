/*
 * The two people of this scene, built in the same way: a spine for the back,
 * limbs with a width that changes along them, cloth that falls between two
 * guide curves. Faces stay a calm outline. Both look to the right.
 * The point 0, 0 is the place on which a person sits.
 */

import { BLACK, GRAY, INK, SOFT, Sketch, between, chance, curve, even, hatch, mix, piece, reversed } from './ink';
import type { Dot, Ink, Line } from './ink';

interface Tube {
  left: Line;
  right: Line;
  form: Line;
}

function tube(spine: readonly Dot[], widths: readonly number[], parts = 20): Tube {
  const line = even(curve(spine, 8), parts);
  const wide = even(curve(widths.map((w, i) => [i, w] as Dot), 6), parts);
  const left: Line = [];
  const right: Line = [];
  for (let i = 0; i <= parts; i += 1) {
    const p = Math.max(0, i - 1);
    const n = Math.min(parts, i + 1);
    const dx = line[2 * n] - line[2 * p];
    const dy = line[2 * n + 1] - line[2 * p + 1];
    const size = Math.hypot(dx, dy) || 1;
    const half = wide[2 * i + 1] / 2;
    left.push(line[2 * i] + (dy / size) * half, line[2 * i + 1] - (dx / size) * half);
    right.push(line[2 * i] - (dy / size) * half, line[2 * i + 1] + (dx / size) * half);
  }
  return { left, right, form: [...left, ...reversed(right)] };
}

/** A sleeve: rounded strokes across it, denser on the lower side, a few folds at the elbow. */
function sleeve(ink: Ink, spine: readonly Dot[], widths: readonly number[], coarse: number): void {
  const parts = 26;
  const { left, right, form } = tube(spine, widths, parts);
  ink.area(form, BLACK, 1);
  for (let i = 1; i < parts; i += Math.max(1, Math.round(coarse))) {
    const a: Dot = [left[2 * i], left[2 * i + 1]];
    const b: Dot = [right[2 * i], right[2 * i + 1]];
    const j = Math.min(parts, i + 2);
    const from = i % 5 === 0 ? 0.18 : 0.5;
    ink.line(
      [mix(a[0], b[0], from), mix(a[1], b[1], from), mix(mix(a[0], b[0], 0.8), mix(left[2 * j], right[2 * j], 0.8), 0.7), mix(mix(a[1], b[1], 0.8), mix(left[2 * j + 1], right[2 * j + 1], 0.8), 0.7), b[0], b[1]],
      0.75,
      INK,
      0.85,
      'in',
    );
  }
  ink.line(left, 1.1, INK, 1, 'none');
  ink.line(right, 1.9, INK, 1, 'none');
}

function hand(ink: Ink, x: number, y: number, size: number, angle: number): void {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const at = ([a, b]: Dot): Dot => [x + (a * cos - b * sin) * size, y + (a * sin + b * cos) * size];
  const form = curve(([[-0.6, -0.42], [0.1, -0.55], [0.75, -0.35], [0.8, 0.2], [0.35, 0.55], [-0.55, 0.42]] as Dot[]).map(at), 5, true);
  ink.area(form, BLACK, 1);
  ink.line(form, 1.1, INK, 1, 'none');
  for (const b of [-0.12, 0.16]) ink.line([...at([0.2, b]), ...at([0.78, b * 0.8])], 0.6, INK, 0.9, 'none');
}

/** Head in profile, turned to the right, with hair gathered in a knot or a hat. */
function head(ink: Ink, x: number, y: number, size: number, tilt: number, wears: 'knot' | 'hat', coarse: number): void {
  const cos = Math.cos(tilt);
  const sin = Math.sin(tilt);
  const at = ([a, b]: Dot): Dot => [x + (a * cos - b * sin) * size, y + (a * sin + b * cos) * size];
  const set = (points: readonly Dot[]): Dot[] => points.map(at);
  const face = curve(set([[-0.1, -1], [0.38, -0.86], [0.6, -0.5], [0.62, -0.2], [0.78, 0.1], [0.64, 0.2], [0.66, 0.36], [0.6, 0.46], [0.62, 0.62], [0.5, 0.82], [0.2, 0.8], [-0.12, 0.52]]), 5);
  const skull = curve(set([[-0.12, 0.52], [-0.52, 0.42], [-0.78, 0.05], [-0.76, -0.45], [-0.5, -0.85], [-0.1, -1]]), 5);
  ink.area([...face, ...skull], BLACK, 1);
  ink.line(face, 1.2, INK, 1, 'none');
  /* the closed line of the eye, the only mark in the face */
  if (coarse < 1.5) ink.line(curve(set([[0.36, -0.12], [0.46, -0.07], [0.56, -0.12]]), 4), 0.8, INK, 0.9, 'both');
  if (wears === 'knot') {
    const knot = curve(set([[-0.7, 0.05], [-0.92, -0.22], [-1.26, -0.12], [-1.32, 0.22], [-1.08, 0.46], [-0.78, 0.36]]), 6, true);
    ink.area(knot, BLACK, 1);
    ink.line(knot, 1.3, INK, 1, 'none');
    for (const k of [0.3, 0.6]) ink.line(curve(set([[-0.78, 0.1 + 0.2 * k], [-1 - 0.1 * k, 0.05 + 0.1 * k], [-1.2, 0.05 + 0.25 * k]]), 5), 0.8, INK, 0.95, 'both');
    const hairline = curve(set([[0.42, -0.84], [0.3, -0.46], [0.06, -0.12], [-0.1, 0.22], [-0.2, 0.5]]), 6);
    const hair = [...reversed(hairline), ...reversed(skull).slice(0, 2), ...reversed(skull)];
    ink.area(hair, BLACK, 1);
    const strands = Math.round(9 / Math.sqrt(coarse));
    for (let i = 0; i <= strands; i += 1) {
      const k = i / strands;
      const start = piece(hairline, 0.02 + 0.9 * k, 0.03 + 0.9 * k);
      const mid = at([mix(-0.32, -0.42, k), mix(-0.98, 0.12, k)]);
      const end = at([-0.76, mix(-0.3, 0.2, k)]);
      ink.line(curve([[start[0], start[1]], mid, end], 7), mix(1.1, 0.8, k), INK, 1, 'both');
    }
    ink.line(hairline, 1, INK, 1, 'both');
    ink.line(skull, 1.4, INK, 1, 'none');
    return;
  }
  ink.line(skull, 1.4, INK, 1, 'none');
  for (let k = 0; k < 1; k += 0.2 * Math.sqrt(coarse)) {
    ink.line(curve(set([[mix(0.1, -0.5, k), -0.42], [mix(-0.02, -0.6, k), 0], [mix(-0.12, -0.5, k), 0.5]]), 5), 0.9, INK, 0.95, 'both');
  }
  /* a soft hat with a brim */
  const crown = curve(set([[-0.8, -0.5], [-0.78, -0.92], [-0.42, -1.16], [0.02, -1.06], [0.4, -1.12], [0.62, -0.82], [0.64, -0.5]]), 6);
  ink.area(crown, BLACK, 1);
  ink.inside(crown, () => hatch(ink, [x - size, y - 1.5 * size, x + size, y - 0.3 * size], 1.2 + tilt, 2.6 * coarse, 0.75, INK, 0.85));
  ink.line(crown, 1.4, INK, 1, 'none');
  const brim = curve(set([[-1.55, -0.2], [-0.8, -0.56], [0.6, -0.6], [1.5, -0.42], [0.6, -0.38], [-0.7, -0.32]]), 6, true);
  ink.area(brim, BLACK, 1);
  ink.line(brim, 1.3, INK, 1, 'none');
}

/** Cloth that falls from one edge to another: folds between two guide curves, in groups like real drapery. */
function falls(ink: Ink, a: Line, b: Line, count: number, seed: number, color = INK): void {
  const next = chance(seed);
  const parts = 20;
  const p = even(a, parts);
  const q = even(b, parts);
  for (let i = 1; i < count; i += 1) {
    const k = (i + (next() - 0.5) * 0.5) / count;
    const deep = i % 3 === 0;
    const from = deep ? 0 : 0.1 + next() * 0.35;
    const to = deep ? 1 : 0.7 + next() * 0.3;
    ink.line(piece(between(p, q, k), from, to), deep ? 1.5 : 0.75, color, deep ? 1 : 0.85, deep ? 'none' : 'both');
  }
}

/** The woman who fishes in her dream. She sits; her feet rest 62 below the seat. */
export function makeWoman(coarse: number): Sketch {
  const ink = new Sketch();
  const count = (n: number): number => Math.max(3, Math.round(n / Math.pow(coarse, 0.8)));

  /* the arm behind the body, further up the rod */
  sleeve(ink, [[17, -79], [42, -56], [74, -64]], [15, 14, 9], coarse);
  hand(ink, 81, -66, 8, -0.5);

  /* shoes under the hem */
  for (const [x, y] of [[62, 57], [78, 55]] as const) {
    const shoe = curve([[x - 10, y - 6], [x + 4, y - 7], [x + 17, y + 1], [x + 14, y + 6], [x - 10, y + 6]], 6, true);
    ink.area(shoe, BLACK, 1);
    ink.line(shoe, 1.3, INK, 1, 'none');
  }

  /* skirt: over the lap to the knee, then down to the hem */
  const front = curve([[72, -14], [78, 4], [77, 26], [86, 52]], 8);
  const behind = curve([[-24, 0], [-14, 16], [-8, 32], [-6, 47]], 8);
  const lap = curve([[13, -42], [32, -30], [56, -26], [72, -14]], 8);
  const seat = curve([[-13, -42], [-24, -26], [-28, -10], [-24, 0]], 8);
  const hem = curve([[-6, 47], [6, 52], [14, 47], [28, 55], [38, 49], [52, 57], [62, 50], [74, 57], [86, 52]], 6);
  const skirt = [...lap, ...front, ...reversed(hem), ...reversed(behind), ...reversed(seat)];
  ink.area(skirt, BLACK, 1);
  ink.inside(skirt, () => {
    const knee = curve([[66, -13], [70, 4], [70, 28], [76, 54]], 8);
    const under = curve([[-14, 0], [6, 10], [12, 28], [10, 50]], 8);
    falls(ink, knee, under, count(20), 4);
    falls(ink, front, knee, count(6), 8);
    falls(ink, under, behind, count(9), 12);
    /* the cloth drawn tight along the thigh */
    const thighTop = curve([[10, -38], [34, -26], [66, -18]], 8);
    const thighLow = curve([[-20, -10], [16, 2], [62, -4]], 8);
    falls(ink, thighTop, thighLow, count(11), 23);
  });
  ink.line(lap, 1.3, INK, 1, 'none');
  ink.line(front, 2.2, INK, 1, 'none');
  ink.line(hem, 1.5, INK, 1, 'none');
  ink.line(behind, 1.4, INK, 1, 'none');
  ink.line(seat, 1.2, INK, 1, 'none');

  /* neck, then the bodice */
  const neck = tube([[13, -82], [16, -92], [18, -102]], [21, 13, 13]);
  ink.area(neck.form, BLACK, 1);
  ink.line(neck.left, 1.1, INK, 1, 'none');
  ink.line(neck.right, 1.5, INK, 1, 'none');
  const backLine = curve([[10, -92], [0, -86], [-9, -70], [-13, -54], [-13, -40]], 8);
  const chest = curve([[22, -91], [28, -82], [30, -70], [22, -54], [14, -40]], 8);
  const bodice = [...backLine, ...reversed(chest)];
  ink.area(bodice, BLACK, 1);
  ink.inside(bodice, () => {
    falls(ink, backLine, chest, count(13), 31);
    hatch(ink, [8, -88, 34, -40], -0.25, (k) => mix(4.4, 2.8, k) * coarse, 0.65, SOFT, 0.75);
  });
  ink.line(backLine, 1.3, INK, 1, 'none');
  ink.line(chest, 1.9, INK, 1, 'none');
  ink.line(curve([[10, -92], [16, -87], [22, -91]], 6), 1.3, INK, 1, 'none');
  /* belt */
  const belt = [-14, -45, 2, -41, 15, -44, 15, -38, 1, -35, -14, -39];
  ink.area(belt, BLACK, 1);
  ink.line([...belt, -14, -45], 1.2, INK, 1, 'none');

  head(ink, 22, -110, 19, 0.16, 'knot', coarse);
  sleeve(ink, [[7, -80], [20, -50], [52, -52]], [18, 16, 10], coarse);
  hand(ink, 59, -53, 8.2, -0.45);
  return ink;
}

/** The figure in the small boat, who lets the cord run through both hands. */
export function makeAdept(coarse: number): Sketch {
  const ink = new Sketch();
  const count = (n: number): number => Math.max(3, Math.round(n / Math.pow(coarse, 0.8)));
  sleeve(ink, [[17, -79], [44, -62], [70, -50]], [15, 14, 9], coarse);
  hand(ink, 76, -47, 8, 0.4);
  /* the coat falls from the shoulders over the seat */
  const backLine = curve([[8, -94], [-7, -86], [-17, -58], [-22, -24], [-26, 16]], 8);
  const chest = curve([[24, -92], [31, -78], [28, -50], [40, -26], [54, 16]], 8);
  const coat = [...backLine, ...reversed(chest)];
  ink.area(coat, BLACK, 1);
  ink.inside(coat, () => {
    falls(ink, backLine, chest, count(17), 6);
    hatch(ink, [10, -90, 60, 20], -0.3, 4.2 * coarse, 0.65, SOFT, 0.7);
  });
  ink.line(backLine, 1.3, INK, 1, 'none');
  ink.line(chest, 2, INK, 1, 'none');
  const collar = curve([[4, -95], [14, -88], [27, -93], [24, -101], [10, -102]], 6, true);
  ink.area(collar, BLACK, 1);
  ink.line(collar, 1.2, INK, 1, 'none');
  head(ink, 25, -111, 19, 0.34, 'hat', coarse);
  sleeve(ink, [[7, -80], [26, -52], [62, -42]], [18, 16, 10], coarse);
  hand(ink, 69, -40, 8.2, 0.3);
  return ink;
}

/** A rock of flat faces, each with its own direction of strokes. The seat is at 0, 0. */
export function makeRock(coarse: number): Sketch {
  const ink = new Sketch();
  const faces: readonly { form: readonly Dot[]; angle: number; gap: number; ink: string }[] = [
    { form: [[-42, -2], [-26, -6], [6, -3], [40, 0], [30, 14], [-20, 12]], angle: 0.08, gap: 7, ink: INK },
    { form: [[-42, -2], [-20, 12], [-30, 44], [-58, 66], [-66, 36], [-58, 10]], angle: 1.2, gap: 4.4, ink: GRAY },
    { form: [[-20, 12], [30, 14], [40, 44], [22, 74], [-14, 78], [-30, 44]], angle: 0.5, gap: 5.2, ink: GRAY },
    { form: [[30, 14], [40, 0], [58, 22], [62, 52], [52, 76], [22, 74], [40, 44]], angle: 1.85, gap: 3.1, ink: INK },
    { form: [[-30, 44], [-14, 78], [-58, 80], [-74, 74], [-58, 66]], angle: 0.2, gap: 4, ink: GRAY },
  ];
  for (const face of faces) {
    const form = [...face.form.flat(), ...face.form[0]];
    const xs = face.form.map((p) => p[0]);
    const ys = face.form.map((p) => p[1]);
    ink.area(form, BLACK, 1);
    ink.inside(form, () => hatch(ink, [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], face.angle, face.gap * coarse, 0.75, face.ink, 0.85));
    ink.line(form, 1.3, INK, 0.95, 'none');
  }
  return ink;
}
