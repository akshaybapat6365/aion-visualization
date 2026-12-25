/*
 * The twelve signs. Each is drawn round its own middle, feet toward the hub of
 * the wheel, inside a field of about 380 by 200 units, with a few of its stars.
 */

import { Body, Plate, TAU, clamp, ellipse, lerp, place, profile } from './engrave';
import type { Pt } from './engrave';
import { dot, flip, scaled, soft, strands } from './burin';
import type { Burin } from './burin';
import { fin, fish } from './fish';
import { snakeSkin } from './lion';
import { ram } from './ram';
import { star } from './stars';
import { feather } from './wings';

export type SignId =
  | 'fishes' | 'waterBearer' | 'goat' | 'archer' | 'scorpion' | 'scales'
  | 'virgin' | 'lion' | 'crab' | 'twins' | 'bull' | 'ram';

const gapOf = (w: number, wide = 2.15): number => Math.max(1.8, wide * w);

/** A limb, a neck or a horn: a round body with an outline that is heavy on the side in shadow. */
function limb({ plate, k, w }: Burin, points: readonly Pt[], widths: readonly number[], options: { far?: boolean; from?: number; hatch?: number } = {}): Body {
  const { far = false, from = 0, hatch = 0.1 } = options;
  const body = new Body(scaled(points, k), profile(widths.map((value) => value * k)), undefined, 28);
  const outline = body.outline(0, 1, 22);
  plate.halo(outline, w * 0.9);
  plate.round(body, gapOf(w), w * 0.6, { bulge: 0.3, from: from * 0.6, tone: (u, v) => body.shade(u, v) * 1.2 + hatch + 0.12 + (far ? 0.22 : 0) });
  plate.cut(body.edge(1, from, 1, 20), w * (far ? 0.9 : 1.5));
  plate.cut(body.edge(-1, from, 1, 20), w * (far ? 0.7 : 1));
  return body;
}

/** A closed form with lines that bend over it. */
function mass({ plate, k, w }: Burin, points: readonly Pt[], options: { angle?: number; bend?: number; dark?: number; lit?: Pt } = {}): Pt[] {
  const { angle = 1.35, bend = 0.07, dark = 0.1, lit = [-0.35, -0.8] } = options;
  const outline = soft(scaled(points, k), true, 7);
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  plate.halo(outline, w);
  plate.hatch(outline, angle, gapOf(w), w * 0.6, {
    bend,
    tone: (x, y) => dark + 0.52 - 0.5 * (lit[0] * ((2 * (x / k - x0)) / (x1 - x0) - 1) + lit[1] * ((2 * (y / k - y0)) / (y1 - y0) - 1)),
  });
  plate.contour(outline, w * 0.85, w * 1.7);
  return outline;
}

const stroke = ({ plate, k, w }: Burin, points: readonly Pt[], width = 1, ink: 'line' | 'shade' | 'gap' = 'line'): void => {
  plate.cut(soft(scaled(points, k)), w * width, ink);
};

function stars({ plate, k, w }: Burin, spots: readonly (readonly [number, number, number])[]): void {
  for (const [x, y, size] of spots) {
    const r = Math.max(2.5, 9.5 * k) * size;
    plate.cut(ellipse(x * k, y * k, r * 0.35, r * 0.35), () => r * 0.95 + w, 'gap');
    star(plate, [x * k, y * k], r);
  }
}

const leg = (burin: Burin, points: readonly Pt[], thick: number, far = false, hoof = true): void => {
  limb(burin, points, [1.9, 1.5, 0.95, 0.8, 0.66, 0.62, 0.7].map((value) => value * thick), { far, from: 0.22 });
  const [x, y] = points[points.length - 1];
  const t = thick * 0.8;
  const foot: Pt[] = hoof ? [[x - t * 1.2, y - t], [x + t * 0.9, y - t], [x + t, y + t * 0.5], [x - t * 1.8, y + t * 0.5]] : [[x - t * 2.3, y + t * 0.5], [x - t * 1.8, y - t * 0.7], [x - t * 0.4, y - t * 1.2], [x + t * 0.9, y - t * 0.6], [x + t * 0.9, y + t * 0.5]];
  const outline = hoof ? scaled(foot, burin.k) : soft(scaled(foot, burin.k), true, 5);
  burin.plate.form(outline, burin.w * 0.8, burin.w * 1.5);
  if (hoof) burin.plate.hatch(outline, 0.1, 1.8, burin.w * 0.6);
};

/* ---------- people ---------- */

interface Figure {
  x: number;
  y: number;
  size: number;
  /** Arms as shoulder, elbow, hand; right is the right side of the picture. */
  left: readonly Pt[];
  right: readonly Pt[];
  legs?: readonly (readonly Pt[])[];
  turn?: number;
  hair?: 'short' | 'long';
  behind?: 'left' | 'right';
}

/** A nude youth seen from the front; the measure is the height of the head. */
function youth(burin: Burin, figure: Figure): void {
  const { x, y, size: s } = figure;
  const at = (points: readonly Pt[]): Pt[] => points.map(([px, py]) => [x + px * s, y + py * s] as Pt);
  const arm = (points: readonly Pt[]): void => {
    limb(burin, at(points), [0.27, 0.25, 0.2, 0.19, 0.15, 0.12].map((value) => value * s));
    const [hx, hy] = at(points)[points.length - 1];
    burin.plate.form(scaled(ellipse(hx, hy, 0.16 * s, 0.16 * s, 0, 0, TAU, 12).slice(0, -1), burin.k), burin.w * 0.8, burin.w * 1.3);
  };
  if (figure.behind === 'left') arm(figure.left);
  if (figure.behind === 'right') arm(figure.right);
  for (const points of figure.legs ?? [[[-0.32, 3.4], [-0.4, 5], [-0.42, 6.6]], [[0.32, 3.4], [0.42, 5], [0.46, 6.6]]]) {
    limb(burin, at(points), [0.42, 0.4, 0.32, 0.27, 0.28, 0.2, 0.14].map((value) => value * s), { from: 0.06 });
    const [fx, fy] = at(points)[points.length - 1];
    const side = points[points.length - 1][0] < 0 ? -1 : 1;
    burin.plate.form(soft(scaled(([[-0.14, -0.1], [0.1, -0.12], [0.3, 0.16], [0.24, 0.28], [-0.16, 0.26]] as Pt[]).map(([px, py]) => [fx + px * s * side, fy + py * s] as Pt), burin.k), true, 5), burin.w * 0.8, burin.w * 1.5);
  }
  mass(burin, at([[-0.26, 1.02], [-0.72, 1.28], [-0.76, 1.6], [-0.56, 2.3], [-0.46, 2.8], [-0.6, 3.5], [-0.3, 3.86], [0, 3.72], [0.3, 3.86], [0.6, 3.5], [0.46, 2.8], [0.56, 2.3], [0.76, 1.6], [0.72, 1.28], [0.26, 1.02]]), { angle: 0.05, bend: 0.04, dark: -0.06, lit: [-0.95, -0.2] });
  stroke(burin, at([[-0.56, 1.94], [-0.28, 2.02], [-0.03, 1.9]]));
  stroke(burin, at([[0.03, 1.9], [0.28, 2.02], [0.56, 1.94]]));
  stroke(burin, at([[0, 1.9], [0, 2.9]]), 0.8);
  stroke(burin, at([[-0.4, 3.3], [-0.1, 3.72]]), 0.8);
  stroke(burin, at([[0.4, 3.3], [0.1, 3.72]]), 0.8);
  if (figure.behind !== 'left') arm(figure.left);
  if (figure.behind !== 'right') arm(figure.right);
  head(burin, at([[0, 0.55]])[0], s, figure.turn ?? 0, figure.hair ?? 'short');
}

function head(burin: Burin, [cx, cy]: Pt, s: number, turn: number, hair: 'short' | 'long'): void {
  const { plate, k, w } = burin;
  const at = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [cx + x * s, cy + y * s] as Pt);
  limb(burin, at([[0, 0.2], [0, 0.66]]), [0.17, 0.19, 0.26].map((value) => value * s));
  if (hair === 'long') {
    for (const side of [-1, 1]) {
      const fall = new Body(scaled(at(flip([[0.1, -0.44], [0.4, -0.2], [0.44, 0.24], [0.6, 0.72]], side)), k), profile([0.16, 0.2, 0.19, 0.03].map((value) => value * s * k)), undefined, 20);
      plate.halo(fall.outline(0, 1, 16), w * 0.8);
      strands(plate, fall, 4, w * 0.7, { lift: 0.3 });
      plate.contour(fall.outline(0, 1, 16), w * 0.7, w * 1.3);
    }
  }
  const face = soft(scaled(at([[0, -0.5], [0.3, -0.38], [0.36, -0.06], [0.28, 0.26], [0.1, 0.46], [-0.1, 0.46], [-0.28, 0.26], [-0.36, -0.06], [-0.3, -0.38]]), k), true, 6);
  plate.halo(face, w * 0.7);
  plate.contour(face, w * 0.8, w * 1.5);
  const o = turn * 0.1;
  for (const side of [-1, 1]) {
    dot(burin, scaled(at([[o + side * 0.14, -0.05]]), k)[0], Math.max(0.55, 0.045 * s * k));
    stroke(burin, at([[o + side * 0.24, -0.14], [o + side * 0.14, -0.18], [o + side * 0.05, -0.13]]), 0.8);
  }
  stroke(burin, at([[o + 0.03, -0.08], [o + turn * 0.06, 0.1], [o - 0.05, 0.12]]), 0.8);
  stroke(burin, at([[o - 0.1, 0.25], [o, 0.27], [o + 0.1, 0.25]]), 0.9);
  for (let curl = 0; curl < 9; curl += 1) {
    const angle = lerp(-Math.PI * 1.04, 0.04 * Math.PI, curl / 8);
    const [hx, hy] = scaled(at([[Math.cos(angle) * 0.34, -0.14 + Math.sin(angle) * 0.36]]), k)[0];
    const r = 0.15 * s * k;
    plate.cover(ellipse(hx, hy, r, r));
    plate.cut(ellipse(hx, hy, r * 0.8, r * 0.8, curl, 0, 5.2, 9), w);
  }
}

/* ---------- the signs ---------- */

function fishes(burin: Burin): void {
  const { plate, k, w } = burin;
  const spine: readonly Pt[] = [[0, 0.03], [0.3, -0.03], [0.68, 0.03], [1, -0.05]];
  const one = fish({ length: 292 * k, height: 37 * k, scale: Math.max(3.5, 12.5 * k), weight: w * 0.95, fins: 1.05, spine });
  const cord = soft(scaled([[104, -50], [146, -48], [172, -28], [160, -4], [90, 1], [0, 0], [-90, -1], [-160, 4], [-172, 28], [-146, 48], [-104, 50]], k), false, 14);
  plate.cut(cord, () => w * 3.6, 'gap');
  plate.cut(cord, () => w * 1.5, 'line');
  plate.add(one.plate, -176 * k, -47 * k);
  plate.add(one.plate, 176 * k, 47 * k, 1, 1, Math.PI);
  stars(burin, [[-104, -66, 0.85], [-60, -40, 0.8], [8, -56, 0.8], [58, -44, 1], [104, 66, 0.85], [60, 40, 0.8], [-8, 56, 0.8], [-58, 44, 1], [0, 0, 1.15]]);
}

function waterBearer(burin: Burin): void {
  const { plate, k, w } = burin;
  /* the water: strands that fall from the urn and run on in waves */
  const strandsOfWater = k > 0.3 ? 8 : 5;
  for (let index = 0; index < strandsOfWater; index += 1) {
    const s = index / (strandsOfWater - 1);
    const course: Pt[] = [[62 - s * 10, -38 + s * 8], [lerp(104, 72, s), lerp(-22, -6, s)], [lerp(126, 78, s), lerp(26, 36, s)], [lerp(142, 84, s), lerp(56, 70, s)], [lerp(172, 118, s), lerp(70, 92, s)], [lerp(190, 168, s), lerp(62, 96, s)]];
    const line = soft(scaled(course, k), false, 12);
    plate.cut(line.map(([x, y], spot) => [x + Math.sin(spot * 0.62 + index) * 2.4 * k, y + Math.cos(spot * 0.55 + index * 0.6) * 1.6 * k] as Pt), w * (index % 2 ? 0.8 : 1.35), index % 2 ? 'shade' : 'line');
  }
  youth(burin, {
    x: -44, y: -92, size: 26, turn: 1, behind: 'right',
    left: [[-0.7, 1.45], [-1.25, 2.35], [-0.72, 3.1]],
    right: [[0.7, 1.4], [1.7, 1.7], [2.5, 0.95]],
    legs: [[[-0.3, 3.4], [-0.86, 4.9], [-1.0, 6.5]], [[0.34, 3.4], [0.86, 4.8], [0.66, 6.6]]],
  });
  /* cloth over the hips, flying back */
  mass(burin, [[-62, -10], [-28, -12], [-20, 10], [-32, 32], [-50, 28], [-64, 38], [-84, 30], [-104, 52], [-122, 44], [-104, 24], [-82, 8]], { angle: 0.75, bend: -0.05, dark: 0.12 });
  for (const lift of [0, 1, 2]) stroke(burin, [[-32 - lift * 2, -4 + lift * 7], [-56, 4 + lift * 9], [-84, 16 + lift * 6], [-108, 40 + lift * 4]], 1);
  stroke(burin, [[-62, -7], [-44, -3], [-27, -8]], 1.3);
  /* urn */
  const urn = scaled(place([[-13, -30], [13, -30], [11, -23], [8, -17], [22, -4], [25, 12], [15, 30], [0, 35], [-15, 30], [-25, 12], [-22, -4], [-8, -17], [-11, -23]], 32, -58, 1, 1, 1.95), k);
  const shape = soft(urn, true, 5);
  plate.halo(shape, w);
  plate.hatch(shape, 0.38, gapOf(w), w * 0.7, { tone: (x, y) => 0.3 + (x / k - 20) / 80 + (y / k + 60) / 60, bend: 0.05 });
  plate.contour(shape, w, w * 1.9);
  stroke(burin, place([[-22, -3], [0, 4], [22, -3]], 32, -58, 1, 1, 1.95), 1.1);
  stroke(burin, place([[-10, -21], [0, -18], [10, -21]], 32, -58, 1, 1, 1.95), 1.1);
  stars(burin, [[-62, -50, 0.8], [-26, -52, 0.9], [8, -76, 1], [-46, 20, 0.8], [-66, 56, 0.9], [104, 6, 0.8], [146, 74, 1.1]]);
}

function goat(burin: Burin): void {
  const { plate, k, w } = burin;
  /* the body turns into the tail of a fish that rolls up */
  const body = new Body(scaled([[-66, 0], [-20, 6], [36, 26], [92, 40], [140, 16], [138, -28], [102, -40], [92, -62]], k), profile([38, 40, 37, 33, 28, 22, 16, 11, 7].map((value) => value * k)), undefined, 60);
  const root = body.at(1, 0);
  fin(plate, [[root[0] - 5 * k, root[1]], [root[0], root[1] + 2 * k], [root[0] + 5 * k, root[1]]], scaled([[52, -78], [66, -100], [94, -88], [124, -102], [136, -76]], k), 10, w * 0.9);
  fin(plate, [body.at(0.34, -0.9), body.at(0.44, -0.9), body.at(0.52, -0.9)], scaled([[28, -34], [58, -26], [88, -8]], k), 7, w * 0.85);
  leg(burin, [[-50, 20], [-46, 48], [-30, 70], [-42, 92]], 8.4, true);
  leg(burin, [[-78, 12], [-116, 32], [-112, 62], [-134, 72]], 8.8);
  const outline = body.outline(0, 1, 60);
  plate.halo(outline, w);
  snakeSkin(burin, body, 0.33, 1, Math.max(3.8, 13 * k));
  plate.round(body, gapOf(w), w * 0.62, { to: 0.33, from: 0, bulge: 0.2, tone: (u, v) => body.shade(u, v) + 0.12 });
  plate.cut([-1, -0.5, 0, 0.5, 1].map((v) => body.at(0.33 + 0.03 * (1 - v * v), v)), w * 1.3);
  plate.cut(body.edge(1, 0.07, 1, 60), w * 1.9);
  plate.cut(body.edge(-1, 0.05, 1, 60), w * 1.1);
  limb(burin, [[-56, 0], [-78, -28], [-92, -60]], [36, 32, 25, 19], { from: 0.3, hatch: 0.14 });
  /* horns, head and beard */
  for (const [dx, dy] of [[9, 2], [0, 0]] as const) {
    const horn = limb(burin, [[-94 + dx, -72 + dy], [-78 + dx, -98 + dy], [-44 + dx, -104 + dy], [-14 + dx, -84 + dy]], [7.5, 6.6, 5, 0.6]);
    for (let ridge = 1; ridge < 9; ridge += 1) plate.cut([horn.at(ridge / 9, -1), horn.at(ridge / 9 + 0.02, 0), horn.at(ridge / 9, 1)], w * 0.75);
  }
  mass(burin, [[-88, -80], [-106, -78], [-128, -60], [-146, -44], [-144, -32], [-128, -32], [-110, -38], [-94, -46], [-80, -58]], { angle: 2.1, dark: 0.02 });
  for (let lock = 0; lock < 4; lock += 1) stroke(burin, [[-132 + lock * 6, -33], [-134 + lock * 6, -16 + lock], [-126 + lock * 5, -4 - lock * 3]], 1);
  mass(burin, [[-88, -66], [-74, -62], [-58, -52], [-72, -48], [-86, -54]], { dark: 0.2 });
  dot(burin, scaled([[-113, -60]], k)[0], Math.max(0.9, 3 * k));
  stroke(burin, [[-122, -62], [-113, -67], [-104, -63]], 1);
  stroke(burin, [[-143, -37], [-132, -39], [-124, -44]], 1);
  stars(burin, [[-92, -70, 1.1], [-74, -26, 0.8], [-52, 8, 0.8], [10, 14, 0.8], [66, 36, 0.8], [118, 30, 0.9], [120, -36, 0.9]]);
}

function horse(burin: Burin): void {
  leg(burin, [[-30, 24], [-66, 38], [-74, 62], [-98, 64]], 8.4, true);
  leg(burin, [[98, 18], [112, 44], [134, 62], [138, 92]], 8.6, true);
  leg(burin, [[-22, 26], [-36, 52], [-24, 72], [-34, 93]], 8.8);
  /* tail */
  for (let lock = 0; lock < 6; lock += 1) stroke(burin, [[104, 0], [130 + lock * 2, -8 + lock * 3], [150 + lock * 3 - lock * lock, 14 + lock * 6], [146 + lock * 7 - lock * lock * 2, 42 + lock * 5]], lock % 2 ? 0.8 : 1.3);
  mass(burin, [[-36, -18], [-4, -8], [40, -14], [82, -14], [106, 2], [104, 28], [84, 42], [40, 34], [0, 44], [-34, 42], [-52, 20], [-52, -4]], { bend: 0.05, dark: 0.06 });
  leg(burin, [[88, 16], [70, 46], [92, 66], [82, 93]], 9.4);
}

function archer(burin: Burin): void {
  const { plate, k, w } = burin;
  horse(burin);
  /* bow, string and arrow */
  const bow = new Body(scaled([[-112, -100], [-132, -94], [-146, -66], [-150, -44], [-146, -22], [-132, 6], [-112, 12]], k), profile([1.2, 3.4, 4.2, 4.6, 4.2, 3.4, 1.2].map((value) => value * k)), undefined, 40);
  plate.cut(scaled([[-112, -100], [-46, -48], [-112, 12]], k), () => w * 0.9, 'line');
  plate.halo(bow.outline(0, 1, 30), w);
  plate.contour(bow.outline(0, 1, 30), w, w * 1.7);
  mass(burin, [[-58, -72], [-34, -74], [-18, -66], [-20, -40], [-26, -12], [-32, 8], [-52, 10], [-58, -14], [-62, -44]], { angle: 0.05, dark: -0.02, lit: [-0.95, -0.2] });
  stroke(burin, [[-56, -46], [-46, -42], [-40, -46]], 0.9);
  stroke(burin, [[-38, -46], [-30, -42], [-23, -46]], 0.9);
  stroke(burin, [[-40, -44], [-42, -8]], 0.8);
  limb(burin, [[-56, -64], [-96, -56], [-142, -47]], [8.2, 7, 6, 5, 4.4]);
  limb(burin, [[-24, -64], [8, -60], [4, -50]], [8.2, 7.6, 7]);
  limb(burin, [[6, -52], [-20, -50], [-46, -48]], [7, 6.2, 5, 4.4]);
  plate.cut(scaled([[-40, -48], [-178, -44]], k), () => w * 1.4, 'line');
  plate.form(scaled([[-192, -43.6], [-174, -51], [-177, -43.8], [-173, -37]], k), w, w * 1.6);
  head(burin, [-40, -92], 27, -2, 'short');
  stars(burin, [[-146, -44, 1.1], [-120, 10, 0.8], [-114, -98, 0.8], [-40, -62, 0.8], [-16, 14, 0.9], [44, 6, 0.8], [88, 14, 1]]);
}

function scorpion(burin: Burin): void {
  const { plate, k, w } = burin;
  for (const side of [-1, 1]) {
    const y = (value: number): number => 18 + side * value;
    for (let index = 0; index < 4; index += 1) {
      const x = -52 + index * 20;
      limb(burin, [[x, y(14)], [x - 6 + index * 9, y(44 - index * 2)], [x - 22 + index * 18, y(70 - index * 5)]], [4.4, 3.6, 2.6, 0.8]);
    }
    limb(burin, [[-74, y(12)], [-104, y(34)], [-128, y(30)]], [6, 5.4, 6.4]);
    /* claw */
    mass(burin, [[-122, y(22)], [-136, y(16)], [-158, y(18)], [-178, y(6)], [-164, y(26)], [-180, y(30)], [-158, y(44)], [-134, y(42)], [-122, y(36)]], { dark: 0.08, bend: 0.03 });
  }
  const body = new Body(scaled([[-88, 18], [-50, 18], [0, 20], [48, 22], [92, 14], [122, -14], [122, -50], [94, -72], [66, -66]], k), profile([12, 21, 25, 26, 24, 18, 12.5, 11, 10.5, 10, 9, 8].map((value) => value * k)), undefined, 70);
  const outline = body.outline(0, 1, 70);
  plate.halo(outline, w);
  plate.round(body, gapOf(w), w * 0.62, { bulge: 0.35, tone: (u, v) => body.shade(u, v) + 0.1 });
  for (let ring = 0; ring < 15; ring += 1) {
    const u = 0.2 + ring * 0.054;
    plate.cut([-1, -0.6, 0, 0.6, 1].map((v) => body.at(clamp(u + 0.02 * (1 - v * v)), v)), w * 1.35);
  }
  plate.contour(outline, w, w * 1.9);
  mass(burin, [[72, -78], [58, -80], [42, -66], [34, -42], [48, -52], [62, -54], [74, -60]], { dark: 0.2 });
  for (const side of [-1, 1]) dot(burin, scaled([[-76, 18 + side * 6]], k)[0], Math.max(0.8, 2.6 * k));
  stars(burin, [[-50, 18, 1.2], [-164, -4, 0.8], [-164, 44, 0.8], [2, 22, 0.8], [56, 20, 0.8], [112, -2, 0.8], [120, -46, 0.8], [46, -60, 1]]);
}

function balance(burin: Burin): void {
  const { plate, k, w } = burin;
  for (const side of [-1, 1]) {
    const x = side * 118;
    for (const way of [-1, 0, 1]) plate.cut(scaled([[x, -56], [x + way * 46, 34 + (way ? 0 : 4)]], k), () => w * (way ? 1 : 0.7), way ? 'line' : 'shade');
    const pan = scaled(ellipse(x, 36, 54, 9, 0, 0, TAU, 40).slice(0, -1), k);
    const bowl = scaled([...ellipse(x, 36, 54, 34, 0, 0, Math.PI, 24)], k);
    plate.halo(bowl, w);
    plate.hatch(bowl, 0, gapOf(w, 2.3), w * 0.7, { bend: 0.1, tone: (px, py) => 0.42 + (px / k - x) / 130 + (py / k - 44) / 60 });
    plate.contour(bowl, w * 1.1, w * 2);
    plate.form(pan, w * 1, w * 1.4);
    plate.form(scaled(ellipse(x, -60, 6, 6, 0, 0, TAU, 14).slice(0, -1), k), w, w * 1.4);
  }
  /* column with foot, beam, tongue */
  limb(burin, [[0, -84], [0, 0], [0, 78]], [4.6, 6, 6.6, 7, 7.4]);
  mass(burin, [[-40, 92], [-34, 82], [-12, 76], [12, 76], [34, 82], [40, 92]], { dark: 0.2, angle: 0 });
  for (const y of [-34, 20]) plate.form(soft(scaled([[-11, y - 5], [11, y - 5], [13, y], [11, y + 5], [-11, y + 5], [-13, y]], k), true, 4), w, w * 1.5);
  limb(burin, [[-124, -58], [-66, -70], [0, -58], [66, -70], [124, -58]], [3, 5, 6, 8.6, 6, 5, 3], { hatch: 0.25 });
  mass(burin, [[0, -98], [7, -84], [4, -66], [0, -60], [-4, -66], [-7, -84]], { dark: 0.2 });
  stars(burin, [[-118, -60, 1], [118, -60, 1], [0, -58, 1.15], [-118, 40, 0.9], [118, 40, 0.9], [0, 52, 0.8]]);
}

function virgin(burin: Burin): void {
  const { plate, k, w } = burin;
  for (const side of [-1, 1]) {
    const on = (points: readonly Pt[]): Pt[] => flip(points, side);
    for (let index = 0; index < 9; index += 1) {
      const s = index / 8;
      const [root] = on([[lerp(76, 20, s), lerp(-66, -44, s)]]);
      const [tip] = on([[lerp(166, 40, s ** 1.2), lerp(-34, 52, s ** 0.7)]]);
      feather(burin, root, tip, { half: 10.5, bend: -side * 0.08, barbs: gapOf(w, 2.7), bare: 0.2, side });
    }
    limb(burin, on([[16, -46], [46, -70], [80, -72], [104, -58]]), [6, 9, 10, 8, 2]);
  }
  /* gown with folds */
  mass(burin, [[-13, -60], [13, -60], [23, -48], [16, -16], [26, 30], [38, 88], [14, 95], [-14, 95], [-38, 88], [-26, 30], [-16, -16], [-23, -48]], { angle: 0.04, dark: -0.32, lit: [-0.9, 0] });
  for (let fold = 0; fold < 9; fold += 1) {
    const s = fold / 8 - 0.5;
    stroke(burin, [[s * 26, -12], [s * 34, 24], [s * 52 + Math.sin(fold * 2) * 2, 58], [s * 68, 92]], fold % 2 ? 0.8 : 1.35, fold % 2 ? 'shade' : 'line');
  }
  stroke(burin, [[-17, -16], [0, -10], [17, -16]], 1.5);
  stroke(burin, [[-17, -11], [0, -5], [17, -11]], 0.9);
  stroke(burin, [[-12, -50], [-4, -36], [0, -20]], 0.9);
  stroke(burin, [[12, -50], [4, -36], [0, -20]], 0.9);
  limb(burin, [[-20, -48], [-34, -18], [-56, 4]], [7, 6.4, 5, 3.8]);
  limb(burin, [[20, -48], [36, -20], [62, -26]], [7, 6.4, 5, 3.8]);
  head(burin, [0, -78], 25, 0, 'long');
  /* the ear of wheat in her hand */
  stroke(burin, [[-50, 34], [-57, 4], [-66, -30], [-70, -52]], 1.3);
  for (let grain = 0; grain < 7; grain += 1) {
    for (const side of [-1, 1]) {
      const y = -78 + grain * 7.4;
      const x = -72 + grain * 1.5;
      const seed = scaled([[x, y + 7], [x + side * 6, y + 2], [x + side * 8, y - 6], [x + side * 2, y - 1]], k);
      plate.form(seed, w * 0.8, w * 1.2);
      plate.cut(scaled([[x + side * 8, y - 6], [x + side * 13, y - 15]], k), w * 0.6);
    }
  }
  stars(burin, [[-66, -26, 1.3], [0, -30, 0.8], [62, -28, 0.9], [100, -62, 0.8], [-100, -62, 0.8], [-16, 44, 0.8], [18, 72, 0.8]]);
}

function lionSign(burin: Burin): void {
  const { plate, k, w } = burin;
  leg(burin, [[-50, 6], [-36, 44], [-34, 72], [-46, 92]], 9.6, true, false);
  leg(burin, [[98, 0], [106, 38], [134, 62], [130, 92]], 9.4, true, false);
  const tail = limb(burin, [[108, -30], [140, -46], [162, -26], [156, 4], [172, 20]], [5, 4, 3.6, 3.4, 3.2]);
  const [tx, ty] = tail.at(1, 0).map((value) => value / k);
  for (let lock = 0; lock < 6; lock += 1) stroke(burin, [[tx, ty], [tx + 6 + lock * 2, ty + 10 - lock * 3], [tx + 22 - lock * 2, ty + 18 - lock * 6]], 1.2);
  mass(burin, [[-60, -58], [-8, -46], [56, -48], [98, -46], [118, -26], [112, 8], [88, 20], [36, 8], [-14, 22], [-54, 32], [-84, 10], [-86, -30]], { bend: 0.06, dark: 0.04 });
  leg(burin, [[-68, 6], [-96, 34], [-94, 58], [-122, 62]], 10, false, false);
  leg(burin, [[90, -2], [70, 38], [96, 60], [84, 92]], 10.6, false, false);
  /* mane */
  for (let row = 0; row < 3; row += 1) {
    const count = 17 - row * 3;
    for (let index = 0; index < count; index += 1) {
      const angle = lerp(-2.35, 2.75, (index + (row % 2) * 0.4) / count);
      const r0 = 34 - row * 10;
      const long = 36 - row * 5;
      const [x, y] = [-94 + Math.cos(angle) * r0 * 0.96, -34 + Math.sin(angle) * r0];
      const lean = angle + 0.75 * Math.sign(Math.cos(angle * 0.6));
      const lock = new Body(scaled([[x, y], [x + Math.cos(angle) * long * 0.5, y + Math.sin(angle) * long * 0.5], [x + Math.cos(angle) * long * 0.7 + Math.cos(lean) * long * 0.32, y + Math.sin(angle) * long * 0.7 + Math.sin(lean) * long * 0.32]], k), profile([5.4, 6.6, 5.6, 3.6, 0.2].map((value) => value * k)), undefined, 16);
      plate.halo(lock.outline(0, 1, 12), w * 0.7);
      strands(plate, lock, k > 0.3 ? 2 : 1, w * 0.65, { seed: index });
      for (const v of [-1, 1]) plate.cut(lock.edge(v, 0, 1, 12), w * (v > 0 ? 1.35 : 0.9));
    }
  }
  mass(burin, [[-86, -66], [-104, -68], [-122, -58], [-130, -46], [-148, -38], [-152, -24], [-142, -14], [-124, -10], [-106, -10], [-88, -24], [-80, -46]], { angle: 2.2, dark: -0.04 });
  dot(burin, scaled([[-122, -46]], k)[0], Math.max(0.9, 3.2 * k));
  stroke(burin, [[-131, -47], [-122, -53], [-112, -48]], 1.2);
  plate.cut(soft(scaled([[-151, -35], [-146, -30], [-150, -25]], k)), () => w * 1.7);
  stroke(burin, [[-147, -22], [-134, -20], [-122, -25]], 1.2);
  stroke(burin, [[-94, -70], [-86, -80], [-78, -72], [-84, -62]], 1.2);
  stars(burin, [[-92, 0, 1.3], [-80, -34, 0.9], [-104, -64, 0.8], [6, -26, 0.8], [92, -24, 1.1], [84, 6, 0.8]]);
}

function crab(burin: Burin): void {
  const { plate, k, w } = burin;
  for (const side of [-1, 1]) {
    const on = (points: readonly Pt[]): Pt[] => flip(points, side);
    for (let index = 0; index < 4; index += 1) {
      const y = 0 + index * 14;
      limb(burin, on([[60 - index * 4, y + 2], [104 - index * 8, y - 14 + index * 9], [138 - index * 17, y + 26 + index * 10]]), [5.6, 5.4, 4.6, 3.4, 0.8]);
    }
    limb(burin, on([[52, -18], [92, -30], [106, -52]]), [9, 8.4, 8, 9]);
    /* claw: a broad hand with a thumb */
    mass(burin, on([[96, -50], [88, -66], [92, -84], [74, -98], [104, -100], [126, -86], [130, -64], [118, -48]]), { dark: 0.06 });
    mass(burin, on([[92, -62], [80, -66], [66, -82], [70, -92], [80, -80], [94, -74]]), { dark: 0.2 });
  }
  mass(burin, [[0, -38], [34, -36], [62, -20], [70, 8], [56, 38], [26, 56], [0, 60], [-26, 56], [-56, 38], [-70, 8], [-62, -20], [-34, -36]], { angle: 0, bend: 0.07, dark: 0.02 });
  for (const side of [-1, 1]) {
    stroke(burin, flip([[8, -14], [30, -16], [46, 0], [40, 20], [22, 30]], side), 1.2);
    stroke(burin, flip([[12, 44], [34, 38], [50, 22]], side), 1);
    limb(burin, flip([[15, -36], [18, -47]], side), [3, 2.6, 2.6]);
    dot(burin, scaled(flip([[18.5, -50]], side), k)[0], Math.max(1.1, 4.6 * k));
  }
  stroke(burin, [[-6, 4], [0, 14], [6, 4]], 1.1);
  stars(burin, [[0, -8, 1.2], [-34, 24, 0.9], [34, 24, 0.9], [-108, -76, 0.9], [108, -76, 0.9], [0, 38, 0.8]]);
}

function twins(burin: Burin): void {
  const { plate, k, w } = burin;
  /* a lyre and a club, the old signs of the two brothers */
  for (const side of [-1, 1]) {
    const lyre = new Body(scaled([[-104, 14], [-104 + side * 24, -6], [-104 + side * 18, -36], [-104 + side * 28, -58]], k), profile([5, 6, 5, 3, 1.6].map((value) => value * k)), undefined, 20);
    plate.form(lyre.outline(0, 1, 16), w * 0.9, w * 1.6);
  }
  for (let string = -2; string <= 2; string += 1) plate.cut(scaled([[-104 + string * 5.4, -42], [-104 + string * 4, 10]], k), () => w * 0.75, 'line');
  plate.cut(scaled([[-126, -42], [-82, -42]], k), () => w * 2, 'line');
  mass(burin, [[-124, 12], [-104, 6], [-84, 12], [-86, 28], [-104, 34], [-122, 28]], { dark: 0.15, angle: 0 });
  mass(burin, [[88, 66], [96, 68], [110, 16], [126, -40], [122, -58], [106, -60], [98, -44], [94, 14]], { angle: 0.15, dark: 0.2, bend: 0.03 });
  for (const [x, y] of [[108, -44], [115, -30], [106, -18], [111, -4]] as const) stroke(burin, [[x - 4, y], [x, y - 4], [x + 4, y]], 1.2);
  youth(burin, { x: 38, y: -94, size: 27, turn: -1, left: [[-0.7, 1.42], [-1.5, 1.7], [-2.0, 1.5]], right: [[0.72, 1.42], [1.42, 2.2], [2.2, 2.55]], behind: 'left' });
  youth(burin, { x: -38, y: -94, size: 27, turn: 1, right: [[0.7, 1.42], [1.5, 1.56], [2.1, 1.44]], left: [[-0.72, 1.42], [-1.36, 2.3], [-1.9, 3.1]] });
  stars(burin, [[-38, -96, 1.2], [38, -96, 1.2], [-40, -30, 0.8], [38, -30, 0.8], [-48, 38, 0.8], [48, 38, 0.8], [0, -52, 0.8], [-50, 84, 0.8], [50, 84, 0.8]]);
}

function bull(burin: Burin): void {
  const { plate, k, w } = burin;
  leg(burin, [[-58, 24], [-92, 38], [-92, 62], [-116, 70]], 9.6, true);
  leg(burin, [[104, 10], [112, 44], [134, 64], [130, 92]], 9.6, true);
  const tail = limb(burin, [[116, -34], [146, -50], [160, -22], [150, 12]], [3.6, 3, 2.6, 2.4]);
  const [tx, ty] = tail.at(1, 0).map((value) => value / k);
  for (let lock = 0; lock < 5; lock += 1) stroke(burin, [[tx, ty - 2], [tx - 8 + lock * 4, ty + 12], [tx - 10 + lock * 5 + Math.sin(lock) * 3, ty + 28 - Math.abs(lock - 2) * 3]], 1.2);
  mass(burin, [[-84, -52], [-48, -72], [-6, -58], [44, -52], [88, -56], [116, -40], [124, -10], [112, 22], [78, 36], [30, 30], [-14, 40], [-54, 46], [-86, 26], [-100, -10]], { bend: 0.06, dark: 0.06 });
  leg(burin, [[-44, 22], [-56, 54], [-44, 74], [-54, 93]], 10.2);
  leg(burin, [[96, 10], [74, 46], [98, 66], [86, 93]], 10.8);
  /* folds of the neck, dewlap, haunch */
  for (let fold = 0; fold < 4; fold += 1) stroke(burin, [[-60 + fold * 12, -62 + fold * 3], [-70 + fold * 11, -20], [-58 + fold * 9, 26 - fold * 2]], 1);
  stroke(burin, [[66, -44], [58, -8], [74, 26]], 1.1);
  /* horns and lowered head */
  limb(burin, [[-92, -46], [-88, -76], [-110, -94], [-126, -92]], [7, 6.4, 5, 0.8]);
  mass(burin, [[-82, -52], [-104, -54], [-124, -36], [-138, -8], [-152, 20], [-148, 36], [-130, 38], [-112, 22], [-92, 10], [-78, -16]], { angle: 2, dark: 0.02 });
  limb(burin, [[-112, -46], [-134, -58], [-148, -80], [-142, -98]], [7.4, 6.8, 5, 0.8]);
  mass(burin, [[-86, -44], [-70, -46], [-56, -36], [-70, -30], [-84, -34]], { dark: 0.2 });
  dot(burin, scaled([[-119, -20]], k)[0], Math.max(1, 3.6 * k));
  stroke(burin, [[-130, -20], [-120, -28], [-108, -22]], 1.2);
  plate.cut(soft(scaled([[-150, 22], [-143, 22], [-140, 28]], k)), () => w * 1.5);
  stroke(burin, [[-147, 33], [-134, 30], [-126, 22]], 1);
  for (let curl = 0; curl < 6; curl += 1) plate.cut(ellipse((-104 + (curl % 3) * 9) * k, (-48 + Math.floor(curl / 3) * 8) * k, 4.4 * k, 4.4 * k, curl, 0, 5, 8), w * 0.9);
  stars(burin, [[-118, -19, 1.3], [-144, -92, 0.9], [-124, -90, 0.9], [-60, -58, 0.8], [-50, -8, 0.8], [18, -28, 0.8], [84, -34, 0.8], [98, 18, 0.8]]);
}

function ramSign(burin: Burin): void {
  const { plate, k, w } = burin;
  const size = 146;
  plate.add(ram({ size: size * k, weight: w * 0.95, curl: Math.max(3.4, 14 * k), seed: 3 }), 14 * k, 93 * k);
  stars(burin, [[-92, -72, 0.9], [-72, -90, 1.2], [-52, -20, 0.8], [8, 14, 0.8], [58, -4, 0.8], [96, 26, 0.8]]);
}

export const SIGNS: readonly { id: SignId; name: string; draw: (burin: Burin) => void }[] = [
  { id: 'fishes', name: 'Fishes', draw: fishes },
  { id: 'waterBearer', name: 'Water Bearer', draw: waterBearer },
  { id: 'goat', name: 'Goat', draw: goat },
  { id: 'archer', name: 'Archer', draw: archer },
  { id: 'scorpion', name: 'Scorpion', draw: scorpion },
  { id: 'scales', name: 'Scales', draw: balance },
  { id: 'virgin', name: 'Virgin', draw: virgin },
  { id: 'lion', name: 'Lion', draw: lionSign },
  { id: 'crab', name: 'Crab', draw: crab },
  { id: 'twins', name: 'Twins', draw: twins },
  { id: 'bull', name: 'Bull', draw: bull },
  { id: 'ram', name: 'Ram', draw: ramSign },
];

/** One sign as a plate of its own. */
export function signPlate(index: number, k: number, w: number): Plate {
  const plate = new Plate();
  SIGNS[index].draw({ plate, k, w });
  return plate;
}
