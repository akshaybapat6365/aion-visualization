/* The ram in its poses and the lying lamb. All look to the left and stand on y = 0; the measure is the height at the shoulder. */

import { Body, Plate, TAU, chance, clamp, curve, ellipse, inside, lengthOf, lerp, place, profile, resample, smooth } from './engrave';
import type { Pt } from './engrave';

type Leg = readonly [hip: Pt, knee: Pt, ankle: Pt, hoof: Pt];

/** A rim of small locks along an outline. */
function locks(outline: readonly Pt[], size: number): Pt[] {
  const closed = [...outline, outline[0]];
  const count = Math.max(8, Math.round(lengthOf(closed) / size));
  const stations = resample(closed, count + 1);
  const out: Pt[] = [];
  let area = 0;
  for (let index = 0; index < count; index += 1) area += stations[index][0] * stations[index + 1][1] - stations[index + 1][0] * stations[index][1];
  const side = area > 0 ? 1 : -1;
  for (let index = 0; index < count; index += 1) {
    const [ax, ay] = stations[index];
    const [bx, by] = stations[index + 1];
    const nx = side * (by - ay);
    const ny = -side * (bx - ax);
    for (let part = 0; part < 5; part += 1) {
      const t = part / 5;
      const up = 0.34 * Math.sin(Math.PI * t);
      out.push([lerp(ax, bx, t) + nx * up, lerp(ay, by, t) + ny * up]);
    }
  }
  return out;
}

/** Curls of wool inside an outline, tighter and heavier where the form is dark. */
function wool(plate: Plate, outline: readonly Pt[], size: number, weight: number, tone: (x: number, y: number) => number, seed: number): void {
  const random = chance(seed);
  const xs = outline.map((point) => point[0]);
  const ys = outline.map((point) => point[1]);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const y1 = Math.max(...ys);
  let row = 0;
  for (let y = Math.min(...ys); y < y1; y += size * 0.8, row += 1) {
    for (let x = x0 + (row % 2) * size * 0.5; x < x1; x += size) {
      const cx = x + (random() - 0.5) * size * 0.3;
      const cy = y + (random() - 0.5) * size * 0.3;
      const start = random() * TAU;
      if (!inside(outline, cx, cy)) continue;
      const dark = clamp(tone(cx, cy));
      const turn = random() < 0.5 ? 1 : -1;
      const sweep = lerp(2.9, 6.6, dark);
      const curl: Pt[] = [];
      const parts = Math.round(lerp(7, 13, dark));
      for (let part = 0; part <= parts; part += 1) {
        const t = part / parts;
        const radius = size * lerp(0.5, 0.17, t);
        const angle = start + turn * sweep * t;
        curl.push([cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius]);
      }
      plate.cut(curl, weight * lerp(0.5, 1.15, dark), dark > 0.45 ? 'line' : 'shade');
    }
  }
}

function leg(plate: Plate, joints: Leg, s: number, thick: number, weight: number, far: boolean): void {
  const body = new Body(joints.map(([x, y]) => [x * s, y * s] as Pt), profile([0.105, 0.085, 0.05, 0.042, 0.034, 0.03, 0.034].map((w) => w * s * thick)), undefined, 28);
  const [hx, hy] = [joints[3][0] * s, joints[3][1] * s];
  const w = 0.038 * s * thick;
  const outline = body.outline(0, 1, 20);
  plate.cover(outline);
  plate.round(body, 2.6, weight * 0.62, { from: 0.35, bulge: 0.3, lift: far ? 0.4 : 0.05 });
  plate.cut(body.edge(1, 0.25, 1, 20), weight * (far ? 0.8 : 1.5));
  plate.cut(body.edge(-1, 0.25, 1, 20), weight * (far ? 0.6 : 0.9));
  const hoof: Pt[] = [[hx - w * 1.1, hy - w * 1.3], [hx + w * 1.05, hy - w * 1.3], [hx + w * 1.15, hy], [hx - w * 1.9, hy]];
  plate.form(hoof, weight * 0.7, weight * 1.2);
  plate.hatch(hoof, 0.1, 1.8, weight * 0.6);
}

/** A ram's horn: a coil with ridges. */
function coil(plate: Plate, x: number, y: number, size: number, weight: number): void {
  const spine: Pt[] = [];
  for (let part = 0; part <= 22; part += 1) {
    const t = part / 22;
    const radius = size * lerp(1, 0.34, t ** 0.8);
    const angle = -2.2 + t * 6.5;
    spine.push([x + Math.cos(angle) * radius * 0.96, y + Math.sin(angle) * radius]);
  }
  const body = new Body(spine, (u) => size * lerp(0.3, 0.05, u ** 0.85), undefined, 60);
  const outline = body.outline(0, 1, 60);
  plate.cover(outline);
  const ridges = Math.max(12, Math.round(body.length / Math.max(2.6, size * 0.17)));
  for (let ridge = 1; ridge < ridges; ridge += 1) {
    const u = ridge / ridges;
    plate.cut([-1, -0.5, 0, 0.5, 1].map((v) => body.at(u + 0.018 * (1 - v * v), v)), weight * 0.75, 'line');
  }
  plate.round(body, 2, weight * 0.45, { lift: -0.15 });
  plate.contour(outline, weight * 0.9, weight * 1.7);
}

export interface RamLook {
  /** Height at the shoulder in pixels. */
  size: number;
  weight: number;
  curl: number;
  pose?: 'walk' | 'stand';
  seed?: number;
}

const WALK: readonly Leg[] = [
  [[-0.27, -0.62], [-0.42, -0.37], [-0.36, -0.12], [-0.42, 0]],
  [[0.4, -0.66], [0.4, -0.44], [0.6, -0.25], [0.68, 0]],
  [[-0.31, -0.6], [-0.27, -0.31], [-0.22, -0.1], [-0.24, 0]],
  [[0.4, -0.64], [0.27, -0.45], [0.4, -0.25], [0.33, 0]],
];
const STAND: readonly Leg[] = [
  [[-0.24, -0.6], [-0.2, -0.31], [-0.21, -0.1], [-0.23, 0]],
  [[0.44, -0.64], [0.38, -0.45], [0.55, -0.26], [0.53, 0]],
  [[-0.33, -0.6], [-0.35, -0.31], [-0.34, -0.1], [-0.37, 0]],
  [[0.38, -0.64], [0.29, -0.45], [0.45, -0.26], [0.42, 0]],
];

const RAM_BODY: readonly Pt[] = [
  [0.6, -0.84], [0.44, -0.95], [0.12, -0.94], [-0.18, -0.98], [-0.36, -1.12], [-0.5, -1.29], [-0.6, -1.3], [-0.66, -1.2],
  [-0.6, -1.02], [-0.56, -0.84], [-0.55, -0.66], [-0.44, -0.5], [-0.24, -0.45], [0.06, -0.41], [0.26, -0.44], [0.42, -0.42], [0.58, -0.5], [0.66, -0.68],
];
const RAM_FACE: readonly Pt[] = [
  [-0.55, -1.33], [-0.66, -1.31], [-0.77, -1.2], [-0.87, -1.07], [-0.925, -0.985], [-0.9, -0.925], [-0.82, -0.915], [-0.72, -0.965], [-0.6, -1.02], [-0.51, -1.12],
];

export function ram(look: RamLook): Plate {
  const { size: s, weight, curl } = look;
  const plate = new Plate();
  const legs = look.pose === 'stand' ? STAND : WALK;
  const at = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [x * s, y * s] as Pt);
  legs.slice(0, 2).forEach((joints) => leg(plate, joints, s, 0.92, weight, true));
  /* tail */
  const tail = curve(at([[0.6, -0.84], [0.69, -0.78], [0.73, -0.62], [0.7, -0.5], [0.63, -0.52], [0.62, -0.68]]), true, 6);
  plate.form(locks(tail, curl * 0.9), weight * 0.7, weight * 1.2);
  wool(plate, tail, curl * 0.9, weight * 0.8, () => 0.6, 5);
  legs.slice(2).forEach((joints) => leg(plate, joints, s, 1.06, weight, false));
  /* fleece */
  const fleece = curve(at(RAM_BODY), true, 7);
  const tone = (x: number, y: number): number => {
    const across = x / s;
    const down = -y / s;
    const middle = lerp(0.72, 1.12, smooth(-0.2, -0.55, across));
    return smooth(-0.34, 0.3, middle - down + 0.16 * smooth(0.2, 0.66, across) - 0.1 * smooth(-0.3, -0.6, across));
  };
  plate.form(locks(fleece, curl), weight * 0.8, weight * 1.7);
  wool(plate, fleece, curl, weight * 0.85, tone, look.seed ?? 11);
  face(plate, at(RAM_FACE), s, weight);
  coil(plate, -0.44 * s, -1.12 * s, 0.24 * s, weight);
  return plate;
}

function face(plate: Plate, points: readonly Pt[], s: number, weight: number): void {
  const outline = curve(points, true, 7);
  plate.form(outline, weight * 0.8, weight * 1.6);
  /* the length of the face runs from the poll to the muzzle */
  const [px, py] = points[0];
  const [mx, my] = points[4];
  const span = Math.hypot(mx - px, my - py);
  const ux = (mx - px) / span;
  const uy = (my - py) / span;
  const on = (a: number, b: number): Pt => [px + ux * span * a - uy * span * b, py + uy * span * a + ux * span * b];
  plate.hatch(outline, Math.atan2(uy, ux) + 1.3, 2.2, weight * 0.6, {
    tone: (x, y) => 0.3 + ((x - px) * uy - (y - py) * ux) / (0.2 * s),
    bend: 0.05,
  });
  const eye = on(0.36, -0.01);
  plate.cut(curve([on(0.26, 0.03), on(0.34, 0.06), on(0.45, 0)]), weight * 1.3);
  plate.cut(ellipse(eye[0], eye[1], 0.004 * s, 0.004 * s, 0, 0, TAU, 8), () => Math.max(1.1, 0.026 * s));
  plate.cut(curve([on(0.28, -0.05), on(0.36, -0.08), on(0.44, -0.05)]), weight * 0.7);
  plate.cut(curve([on(0.985, 0.02), on(0.93, 0.03), on(0.9, -0.02)]), weight * 1.1);
  plate.cut(curve([on(0.985, -0.1), on(0.88, -0.13), on(0.78, -0.1)]), weight * 1.1);
}

const LAMB_BODY: readonly Pt[] = [
  [0.66, -0.2], [0.6, -0.4], [0.42, -0.53], [0.16, -0.55], [-0.08, -0.55], [-0.26, -0.62], [-0.38, -0.78], [-0.47, -0.93], [-0.58, -0.96], [-0.64, -0.88],
  [-0.6, -0.72], [-0.6, -0.54], [-0.62, -0.36], [-0.56, -0.18], [-0.4, -0.06], [-0.1, -0.02], [0.3, -0.01], [0.58, -0.05],
];
const LAMB_FACE: readonly Pt[] = [
  [-0.52, -0.98], [-0.62, -0.985], [-0.72, -0.91], [-0.82, -0.81], [-0.85, -0.75], [-0.81, -0.695], [-0.72, -0.695], [-0.62, -0.73], [-0.53, -0.8], [-0.49, -0.9],
];
const LAMB_EAR: readonly Pt[] = [[-0.52, -0.92], [-0.42, -0.95], [-0.31, -0.88], [-0.29, -0.8], [-0.39, -0.81], [-0.49, -0.85]];

function brow(plate: Plate, s: number, curl: number, weight: number): void {
  for (let index = 0; index < 4; index += 1) {
    const x = (-0.6 + index * 0.035) * s;
    plate.cut(ellipse(x, -0.975 * s, curl * 0.42, curl * 0.36, 0, 2.6, 6.6, 8), weight);
  }
}

/** The first six sweep back from the brow. The nearest turns down around the ear. */
const HORNS: readonly Pt[][] = [
  [[-0.74, -0.98], [-1, -1.14], [-1.22, -1.13], [-1.32, -1.01], [-1.27, -0.87], [-1.15, -0.87], [-1.13, -0.96], [-1.19, -0.99]],
  [[-0.75, -1], [-0.96, -1.36], [-1.13, -1.52], [-1.29, -1.48], [-1.34, -1.36], [-1.26, -1.28], [-1.16, -1.32], [-1.19, -1.4]],
  [[-0.7, -1.01], [-0.78, -1.35], [-0.86, -1.58], [-0.76, -1.76], [-0.59, -1.73], [-0.56, -1.59], [-0.67, -1.54], [-0.69, -1.62]],
  [[-0.65, -1.02], [-0.51, -1.36], [-0.37, -1.67], [-0.21, -1.78], [-0.06, -1.71], [-0.07, -1.56], [-0.18, -1.54], [-0.21, -1.63]],
  [[-0.61, -1], [-0.39, -1.28], [-0.11, -1.42], [0.12, -1.48], [0.25, -1.38], [0.2, -1.25], [0.08, -1.26], [0.09, -1.36]],
  [[-0.59, -0.98], [-0.35, -1.13], [-0.13, -1.19], [0, -1.12], [-0.01, -0.99], [-0.12, -0.96], [-0.18, -1.03], [-0.13, -1.09]],
  [[-0.73, -0.94], [-0.46, -1], [-0.25, -0.85], [-0.23, -0.63], [-0.38, -0.48], [-0.56, -0.49], [-0.63, -0.62], [-0.53, -0.7], [-0.45, -0.62]],
];

/** Head down, one hoof planted forward and the hind legs braced. */
export function lambShadow({ size: s, weight, curl }: RamLook): Plate {
  const plate = new Plate();
  const at = (points: readonly Pt[]): Pt[] => place(points, 0, 0, s);
  const legs: Leg[] = [
    [[-0.36, -0.49], [-0.28, -0.29], [-0.21, -0.13], [-0.24, 0]],
    [[0.36, -0.51], [0.29, -0.34], [0.45, -0.18], [0.4, 0]],
    [[-0.41, -0.49], [-0.49, -0.3], [-0.61, -0.15], [-0.65, 0]],
    [[0.51, -0.49], [0.58, -0.32], [0.75, -0.19], [0.81, 0]],
  ];
  for (const joints of legs) {
    const leg = new Body(at(joints), profile([0.13, 0.096, 0.062, 0.049, 0.043, 0.051].map((w) => s * w)));
    plate.cover(leg.outline());
    const [x, y] = leg.at(1, 0);
    plate.cover(place([[-0.046, -0.07], [0.045, -0.07], [0.067, 0], [-0.1, 0], [-0.087, -0.033]], x, y, s));
  }
  const fleece = curve(at([
    [-0.81, -0.96], [-0.48, -0.92], [-0.15, -0.8], [0.18, -0.87], [0.43, -0.87], [0.63, -0.78],
    [0.7, -0.61], [0.66, -0.44], [0.54, -0.32], [0.32, -0.31], [0.06, -0.28], [-0.21, -0.3],
    [-0.45, -0.35], [-0.59, -0.48], [-0.68, -0.62], [-0.84, -0.72],
  ]), true, 8);
  const tail = curve(at([[0.58, -0.77], [0.72, -0.73], [0.8, -0.56], [0.76, -0.51], [0.66, -0.56]]), true);
  plate.cover(locks(tail, curl)).cover(locks(fleece, curl * 1.32));
  /* Only the outer locks catch a little of the light. */
  const lit = new Plate();
  const back = curve(at([[-0.25, -0.8], [0.16, -0.86], [0.43, -0.86], [0.64, -0.75], [0.68, -0.57],
    [0.6, -0.63], [0.43, -0.72], [0.26, -0.67], [0.1, -0.73], [-0.17, -0.68]]), true);
  wool(lit, back, curl, weight * 1.1, () => 0.62, 23);
  plate.add(lit, 0, 0, 1, 1, 0, { line: 'shade' });

  for (const spine of HORNS) {
    const horn = new Body(at(spine), (t) => s * lerp(0.1, 0.002, t ** 1.35));
    plate.cover(horn.outline(0, 1, 56));
    plate.rails(horn, 0.04, 0.94, weight * 0.8, weight * 1.4, 'shade');
    const ridges = Math.round(horn.length / Math.max(5, s * 0.046));
    for (let i = 1; i < ridges * 0.9; i += 1) {
      const u = i / ridges;
      plate.cut([-1, -0.5, 0, 0.5, 1].map((v) => horn.at(u + 0.017 * (1 - v * v), v)), weight * 1.1, 'shade');
    }
  }
  const head = new Plate();
  face(head, at(LAMB_FACE), s, weight);
  brow(head, s, curl, weight);
  plate.add(head, 0.02 * s, -0.02 * s, 1.13, 1.13, -0.17, { line: 'shade' });
  const ear = curve(place(LAMB_EAR, -0.36 * s, 0.29 * s, 1.22 * s, 1.22 * s, 0.21), true);
  plate.form(ear, weight * 1.1, weight * 1.95, 'shade');
  plate.cut(curve(at([[-0.72, -0.91], [-0.62, -0.88], [-0.52, -0.78]])), weight * 1.45, 'shade');
  return plate;
}

/** The lamb, lying with folded legs and raised head. */
export function lamb(look: RamLook): Plate {
  const { size: s, weight, curl } = look;
  const plate = new Plate();
  const at = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [x * s, y * s] as Pt);
  const limb = (points: readonly Pt[], w0: number, w1: number): void => {
    const body = new Body(at(points), (u) => s * lerp(w0, w1, u), undefined, 24);
    plate.cover(body.outline(0, 1, 16));
    plate.cut(body.edge(1, 0, 1, 16), weight * 1.5);
    plate.cut(body.edge(-1, 0, 1, 16), weight * 1.1);
    plate.round(body, 2.4, weight * 0.6, { from: 0.1, bulge: 0.3 });
    const [ex, ey] = body.at(1, 0);
    plate.form(place([[-0.045, -0.03], [0.02, -0.035], [0.03, 0.03], [-0.06, 0.032]].map(([x, y]) => [x * s, y * s] as Pt), ex, ey), weight * 0.8, weight * 1.2);
  };
  limb([[-0.3, -0.12], [-0.62, -0.075], [-0.9, -0.03]], 0.06, 0.028);
  limb([[-0.36, -0.2], [-0.6, -0.17], [-0.74, -0.1], [-0.66, -0.035], [-0.5, -0.03]], 0.062, 0.028);
  const fleece = curve(at(LAMB_BODY), true, 7);
  const tone = (x: number, y: number): number => {
    const across = x / s;
    const down = -y / s;
    return smooth(-0.3, 0.3, lerp(0.3, 0.72, smooth(-0.2, -0.5, across)) - down + 0.12 * smooth(0.2, 0.66, across));
  };
  plate.form(locks(fleece, curl), weight * 0.8, weight * 1.7);
  wool(plate, fleece, curl, weight * 0.85, tone, look.seed ?? 23);
  /* hind leg, and the haunch over it */
  limb([[0.42, -0.1], [0.2, -0.05], [-0.04, -0.032]], 0.06, 0.028);
  const haunch = curve(at([[0.16, -0.05], [0.14, -0.24], [0.28, -0.4], [0.48, -0.42], [0.62, -0.28], [0.63, -0.1], [0.5, -0.02], [0.32, -0.015]]), true, 7);
  plate.cover(haunch);
  wool(plate, haunch, curl, weight * 0.85, (x, y) => tone(x, y) + 0.12, 31);
  plate.contour(locks(haunch, curl), weight * 0.9, weight * 1.5);
  face(plate, at(LAMB_FACE), s, weight);
  /* ear */
  const ear = curve(at(LAMB_EAR), true, 6);
  plate.form(ear, weight * 0.8, weight * 1.5);
  plate.hatch(ear, 0.5, 2, weight * 0.55, { tone: (_, y) => 0.4 + (y / s + 0.88) * 5 });
  brow(plate, s, curl, weight);
  return plate;
}
