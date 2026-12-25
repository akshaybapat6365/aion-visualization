/*
 * The four signs of the gospel writers: angel, lion, ox and eagle, each with wings and a book. Every sign is
 * drawn into a square from -1 to 1 and then brought to its size; lion and ox walk to the right.
 */

import { Body, Plate, TAU, bumps, chance, curve, ellipse, lerp, mixPt, place, profile, resample, smooth } from './engrave';
import type { Bump, Pt } from './engrave';
import { arm, cloth, head } from './people';
import type { Hand } from './people';

interface Tool {
  plate: Plate;
  /** Pixels for one unit of the square. */
  k: number;
  weight: number;
  /** Room for small things such as joints and barbs. */
  fine: boolean;
}

const on = (tool: Tool, points: readonly Pt[]): Pt[] => points.map(([x, y]) => [x * tool.k, y * tool.k] as Pt);

function feather(tool: Tool, from: Pt, to: Pt, half: number, bend: number, dark: number): void {
  const { plate, weight, fine } = tool;
  const span = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
  const side: Pt = [-(to[1] - from[1]) / span, (to[0] - from[0]) / span];
  const mid: Pt = [lerp(from[0], to[0], 0.55) + side[0] * bend * span, lerp(from[1], to[1], 0.55) + side[1] * bend * span];
  const body = new Body([from, mid, to], profile([0.55, 0.85, 1, 1.02, 0.95, 0.7, 0.05].map((w) => w * half)), undefined, 24);
  const outline = body.outline(0, 1, 16);
  plate.cover(outline);
  plate.contour(outline, weight * 0.7, weight * 1.25);
  if (!fine) return;
  plate.cut(Array.from({ length: 9 }, (_, index) => body.at(0.06 + index * 0.105, 0)), weight * 0.65);
  const barbs = Math.max(3, Math.round(span / 4.4));
  for (let barb = 1; barb < barbs; barb += 1) {
    const u = barb / barbs;
    if (dark < 0.5 && barb % 2) continue;
    plate.cut([body.at(u, 0.06), body.at(Math.min(0.99, u + 0.09), 0.86)], weight * 0.45, 'shade');
  }
}

/** A wing: long feathers in two rows, a row of small ones, and the arm of the wing along the front edge. */
function wing(tool: Tool, lead: readonly Pt[], trail: readonly Pt[], count: number, thick = 0.1): void {
  const { plate, k, weight, fine } = tool;
  const a = resample(curve(on(tool, lead)), 61);
  const b = resample(curve(on(tool, trail)), 61);
  const at = (line: readonly Pt[], t: number): Pt => {
    const spot = Math.min(59.999, Math.max(0, t * 60));
    const index = Math.floor(spot);
    return mixPt(line[index], line[index + 1], spot - index);
  };
  const way = Math.sign((a[60][0] - a[0][0]) * (b[30][1] - a[30][1]) - (a[60][1] - a[0][1]) * (b[30][0] - a[30][0])) || 1;
  const rows: readonly [number, number, number][] = [[count, 1, 0.62], [Math.max(4, count - 1), 0.62, 0.6], [count + 1, 0.36, 0.5]];
  for (const [feathers, reach, dark] of rows) {
    if (!fine && reach < 0.4) continue;
    const gap = Math.hypot(b[60][0] - b[0][0], b[60][1] - b[0][1]) / feathers;
    for (let index = 0; index < feathers; index += 1) {
      const t = (index + 0.5) / feathers;
      const from = at(a, 0.04 + 0.92 * t);
      const to = mixPt(from, at(b, t), reach);
      feather(tool, from, to, Math.max(1.6, gap * lerp(0.62, 0.74, 1 - reach)), 0.05 * way, dark);
    }
  }
  const breadth = profile([0.9, 1, 0.95, 0.78, 0.55, 0.3].map((w) => w * thick * k));
  const edge = new Body(on(tool, lead), (u) => breadth(u) * Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, u / 0.1)) ** 2)) * Math.sqrt(Math.max(0, 1 - (Math.max(0, u - 0.95) / 0.05) ** 2)), undefined, 60);
  const outline = edge.outline(0, 1, 40);
  plate.cover(outline);
  if (fine) {
    const scales = Math.round(edge.length / 7);
    for (let index = 1; index < scales; index += 1) {
      const u = index / scales;
      for (const v of [-0.55, 0, 0.55]) {
        const [x, y] = edge.at(u + (v === 0 ? 0 : 0.5 / scales), v);
        const [nx, ny] = edge.normal(u);
        const r = edge.width(u, 1) * 0.42;
        const turn = Math.atan2(ny, nx) - Math.PI / 2;
        plate.cut(ellipse(x, y, r, r, turn, -1.2, 1.2, 6), weight * 0.55, 'shade');
      }
    }
  } else plate.round(edge, 2.6, weight * 0.5);
  plate.contour(outline, weight * 0.9, weight * 1.5);
}

function limb(tool: Tool, joints: readonly Pt[], widths: readonly number[], dark = 0): Body {
  const { plate, k, weight } = tool;
  const body = new Body(on(tool, joints), profile(widths.map((w) => w * k)), undefined, 40);
  const outline = body.outline(0, 1, 30);
  plate.cover(outline);
  plate.round(body, 2.4, weight * 0.55, { bulge: 0.35, lift: dark });
  plate.contour(outline, weight * 0.9, weight * 1.7);
  return body;
}

/** A closed book lying under a paw, a hoof or a claw, or held upright. */
function book(tool: Tool, x: number, y: number, wide: number, tall: number, turn: number): void {
  const { plate, k, weight, fine } = tool;
  const put = (points: readonly Pt[]): Pt[] => place(points, x * k, y * k, k, k, turn);
  const cover: Pt[] = [[-wide, -tall], [wide, -tall], [wide, tall], [-wide, tall]];
  const depth = Math.min(wide, tall) * 0.34;
  plate.form(put([[wide, -tall], [wide + depth, -tall + depth * 0.7], [wide + depth, tall + depth * 0.7], [-wide + depth, tall + depth * 0.7], [-wide, tall], [wide, tall]]), weight * 0.8, weight * 1.4);
  plate.form(put(cover), weight, weight * 1.5);
  if (fine) {
    const n = 0.78;
    plate.contour(put(cover.map(([px, py]) => [px * n, py * n] as Pt)), weight * 0.6, weight * 0.8);
    for (let page = 1; page < 4; page += 1) plate.cut(put([[wide + (depth * page) / 4, -tall + (depth * 0.7 * page) / 4 + 0.02], [wide + (depth * page) / 4, tall + (depth * 0.7 * page) / 4 - 0.01]]), weight * 0.5, 'shade');
  }
  plate.cut(put([[0, -tall * 0.5], [0, tall * 0.5]]), weight);
  plate.cut(put([[-wide * 0.42, 0], [wide * 0.42, 0]]), weight);
}

function ring(tool: Tool, x: number, y: number, r: number): void {
  const { plate, k, weight, fine } = tool;
  plate.form(ellipse(x * k, y * k, r * k, r * k, 0, 0, TAU, 40).slice(0, -1), weight * 0.8, weight * 1.3);
  if (fine) plate.cut(ellipse(x * k, y * k, r * 0.86 * k, r * 0.86 * k, 0, 0, TAU, 40), () => weight * 0.6);
}

function claws(tool: Tool, x: number, y: number, size: number, way: number): void {
  const { plate, k, weight } = tool;
  const paw = curve(place([[-0.5, -0.62], [0.42, -0.66], [1.05, -0.3], [1.16, 0.12], [0.95, 0.36], [-0.5, 0.36], [-0.72, 0]], x * k, y * k, size * k * way, size * k), true, 5);
  plate.form(paw, weight * 0.9, weight * 1.6);
  for (const toe of [0.12, 0.48, 0.8]) plate.cut(place([[toe, -0.16], [toe + 0.1, 0.1], [toe + 0.03, 0.34]], x * k, y * k, size * k * way, size * k), weight * 0.8);
}

function hoof(tool: Tool, x: number, y: number, size: number, way: number): void {
  const { plate, k, weight } = tool;
  const put = (points: readonly Pt[]): Pt[] => place(points, x * k, y * k, size * k * way, size * k);
  const shape = put([[-0.55, -0.6], [0.45, -0.62], [0.9, 0.42], [-0.66, 0.42]]);
  plate.form(shape, weight * 0.9, weight * 1.6);
  plate.hatch(shape, 1.2, 2, weight * 0.6, { tone: () => 0.4 });
  plate.cut(put([[0.3, -0.5], [0.5, 0.4]]), weight * 1.1);
}

function tail(tool: Tool, path: readonly Pt[], tuft: number): void {
  const { plate, k, weight, fine } = tool;
  limb(tool, path, [0.05, 0.038, 0.032, 0.03, 0.03]);
  const last = path[path.length - 1];
  const before = path[path.length - 2];
  const angle = Math.atan2(last[1] - before[1], last[0] - before[0]);
  const shape = place(curve([[-0.04, 0], [0.1, -0.09], [0.26, -0.07], [0.42, 0.02], [0.24, 0.1], [0.08, 0.08]], true, 6), last[0] * k, last[1] * k, tuft * k * 2.4, tuft * k * 2.4, angle);
  plate.form(shape, weight * 0.9, weight * 1.5);
  if (fine) for (const v of [-0.04, 0, 0.045]) plate.cut(place(curve([[0, v * 0.4], [0.16, v * 1.2], [0.36, 0.02]]), last[0] * k, last[1] * k, tuft * k * 2.4, tuft * k * 2.4, angle), weight * 0.7);
}

/** The body of a walking animal: a modelled trunk whose lines run round shoulder, belly and haunch. */
function trunk(tool: Tool, outline: readonly Pt[], hills: readonly Bump[]): void {
  const { plate, k, weight } = tool;
  const shape = curve(on(tool, outline), true, 7);
  plate.cover(shape);
  plate.mold(shape, bumps(hills.map(([x, y, rx, ry, rise, turn]) => [x * k, y * k, rx * k, ry * k, rise * k, turn] as Bump)), { gap: 2.4, width: weight * 0.6, lean: 1.42, climb: 0.4, dark: 0.12 });
  plate.contour(shape, weight * 0.95, weight * 1.9);
}

/** Flame-shaped locks in rings round a face. */
function mane(tool: Tool, x: number, y: number, rings: readonly (readonly [number, number, number])[]): void {
  const { plate, k, weight, fine } = tool;
  const random = chance(7);
  for (const [count, r, long] of rings) {
    for (let lock = 0; lock < count; lock += 1) {
      const angle = ((lock + 0.5 * random()) / count) * TAU;
      const down = Math.max(0, Math.sin(angle));
      const reach = long * (1 + 0.45 * down);
      const wide = ((TAU * r) / count) * 0.72;
      const shape = curve([[r - 0.06, -wide * 0.6], [r + reach * 0.4, -wide * 0.62], [r + reach * 0.8, -wide * 0.1], [r + reach, wide * 0.55], [r + reach * 0.62, wide * 0.55], [r + reach * 0.3, wide * 0.7], [r - 0.06, wide * 0.6]], true, 4);
      const put = (points: readonly Pt[]): Pt[] => place(points, x * k, y * k, k, k, angle);
      plate.form(put(shape), weight * 0.75, weight * 1.35);
      if (fine) plate.cut(put(curve([[r, 0], [r + reach * 0.45, 0], [r + reach * 0.82, wide * 0.3]])), weight * 0.65, 'shade');
    }
  }
}

export function lion(k: number, weight: number): Plate {
  const plate = new Plate();
  const tool: Tool = { plate, k, weight, fine: k > 44 };
  ring(tool, 0.44, -0.36, 0.6);
  tail(tool, [[-0.74, 0.06], [-0.98, 0.0], [-0.98, -0.28], [-0.82, -0.46]], 0.36);
  /* far legs */
  limb(tool, [[-0.36, 0.26], [-0.34, 0.52], [-0.22, 0.66], [-0.26, 0.88]], [0.15, 0.13, 0.08, 0.07, 0.07], 0.2);
  claws(tool, -0.22, 0.91, 0.11, 1);
  book(tool, 0.74, 0.72, 0.17, 0.2, 0.05);
  limb(tool, [[0.44, 0.1], [0.62, 0.24], [0.72, 0.42]], [0.14, 0.12, 0.085, 0.075], 0.12);
  claws(tool, 0.73, 0.47, 0.115, 1);
  /* near legs, then the trunk over them */
  limb(tool, [[-0.56, 0.2], [-0.68, 0.46], [-0.54, 0.66], [-0.6, 0.88]], [0.2, 0.18, 0.1, 0.075, 0.075]);
  claws(tool, -0.55, 0.91, 0.12, 1);
  limb(tool, [[0.2, 0.12], [0.24, 0.48], [0.2, 0.88]], [0.17, 0.13, 0.095, 0.085, 0.085]);
  claws(tool, 0.25, 0.91, 0.12, 1);
  trunk(tool, [[-0.78, 0.08], [-0.66, -0.12], [-0.3, -0.14], [0.1, -0.22], [0.42, -0.2], [0.56, 0.04], [0.44, 0.3], [0.2, 0.36], [-0.1, 0.24], [-0.38, 0.28], [-0.62, 0.42], [-0.8, 0.3]], [[-0.58, 0.14, 0.28, 0.32, 0.26], [-0.12, 0.04, 0.42, 0.24, 0.2], [0.3, 0.06, 0.32, 0.36, 0.28]]);
  wing(tool, [[0.12, 0.06], [0.0, -0.36], [-0.26, -0.72], [-0.66, -0.94]], [[-0.3, 0.1], [-0.56, -0.06], [-0.76, -0.38], [-0.9, -0.84]], tool.fine ? 7 : 5, 0.11);
  mane(tool, 0.46, -0.32, tool.fine ? [[17, 0.3, 0.24], [14, 0.2, 0.22]] : [[12, 0.24, 0.26]]);
  /* the face, seen from the front */
  const at = (points: readonly Pt[]): Pt[] => place(points, 0.46 * k, -0.33 * k, k, k, 0.04);
  for (const side of [-1, 1]) plate.form(at(curve([[side * 0.1, -0.2], [side * 0.17, -0.31], [side * 0.27, -0.24], [side * 0.23, -0.12]], true, 5)), weight * 0.8, weight * 1.4);
  const face = at(curve([[0, -0.25], [0.15, -0.22], [0.23, -0.1], [0.2, 0.05], [0.17, 0.17], [0.08, 0.27], [0, 0.29], [-0.08, 0.27], [-0.17, 0.17], [-0.2, 0.05], [-0.23, -0.1], [-0.15, -0.22]], true, 6));
  plate.cover(face);
  if (tool.fine) plate.mold(face, bumps((([[0.46, -0.45, 0.2, 0.14, 0.1], [0.46, -0.26, 0.08, 0.2, 0.09], [0.4, -0.15, 0.09, 0.08, 0.07], [0.53, -0.15, 0.09, 0.08, 0.07]]) as Bump[]).map(([x, y, rx, ry, rise]) => [x * k, y * k, rx * k, ry * k, rise * k] as Bump)), { gap: 2.2, width: weight * 0.5, lean: 0.1, climb: 0.3 });
  plate.contour(face, weight * 0.9, weight * 1.6);
  for (const side of [-1, 1]) {
    plate.cut(at(curve([[side * 0.05, -0.085], [side * 0.11, -0.12], [side * 0.18, -0.09]])), weight * 1.2);
    plate.cut(at(curve([[side * 0.06, -0.055], [side * 0.115, -0.03], [side * 0.165, -0.06]])), weight * 0.9);
    plate.cut(at([[side * 0.115, -0.085], [side * 0.115, -0.05]]), () => weight * 1.5);
    plate.cut(at(curve([[side * 0.035, -0.1], [side * 0.045, 0.02], [side * 0.075, 0.075]])), weight * 0.8);
    plate.cut(at(curve([[0, 0.15], [side * 0.05, 0.19], [side * 0.12, 0.15]])), weight * 1.1);
  }
  plate.form(at([[-0.07, 0.07], [0.07, 0.07], [0.025, 0.125], [-0.025, 0.125]]), weight, weight * 1.4);
  plate.hatch(at([[-0.07, 0.07], [0.07, 0.07], [0.025, 0.125], [-0.025, 0.125]]), 0, 1.5, weight * 0.9);
  plate.cut(at([[0, 0.12], [0, 0.155]]), () => weight * 1.1);
  return plate;
}

export function ox(k: number, weight: number): Plate {
  const plate = new Plate();
  const tool: Tool = { plate, k, weight, fine: k > 44 };
  ring(tool, 0.46, -0.34, 0.6);
  tail(tool, [[-0.78, -0.02], [-0.92, 0.12], [-0.94, 0.4], [-0.9, 0.56]], 0.3);
  limb(tool, [[-0.4, 0.26], [-0.36, 0.52], [-0.4, 0.7], [-0.38, 0.86]], [0.15, 0.11, 0.07, 0.06, 0.065], 0.2);
  hoof(tool, -0.37, 0.92, 0.09, 1);
  book(tool, 0.74, 0.74, 0.17, 0.18, 0.05);
  limb(tool, [[0.42, 0.14], [0.62, 0.28], [0.7, 0.46]], [0.14, 0.11, 0.075, 0.065], 0.12);
  hoof(tool, 0.72, 0.51, 0.09, 1);
  limb(tool, [[-0.6, 0.18], [-0.62, 0.48], [-0.68, 0.68], [-0.64, 0.86]], [0.2, 0.14, 0.085, 0.066, 0.07]);
  hoof(tool, -0.63, 0.92, 0.1, 1);
  limb(tool, [[0.18, 0.18], [0.2, 0.52], [0.16, 0.86]], [0.17, 0.115, 0.08, 0.066, 0.07]);
  hoof(tool, 0.17, 0.92, 0.1, 1);
  trunk(tool, [[-0.84, 0.04], [-0.74, -0.17], [-0.36, -0.16], [0.02, -0.24], [0.34, -0.3], [0.58, -0.1], [0.62, 0.16], [0.52, 0.4], [0.26, 0.42], [-0.08, 0.38], [-0.44, 0.36], [-0.7, 0.4], [-0.84, 0.24]], [[-0.62, 0.1, 0.27, 0.32, 0.25], [-0.14, 0.12, 0.46, 0.3, 0.26], [0.32, 0.08, 0.34, 0.4, 0.3]]);
  /* the loose skin under the neck */
  for (const [x, y] of [[0.4, 0.3], [0.46, 0.34], [0.52, 0.32]] as const) plate.cut(on(tool, curve([[x - 0.02, -0.02], [x + 0.02, 0.14], [x, y]])), weight * 0.8);
  wing(tool, [[0.1, 0.08], [-0.02, -0.36], [-0.28, -0.72], [-0.68, -0.94]], [[-0.32, 0.12], [-0.58, -0.05], [-0.78, -0.38], [-0.92, -0.84]], tool.fine ? 7 : 5, 0.11);
  const at = (points: readonly Pt[]): Pt[] => place(points, 0.48 * k, -0.26 * k, k, k, 0.05);
  for (const side of [-1, 1]) {
    /* ears under the horns */
    plate.form(at(curve([[side * 0.15, -0.14], [side * 0.3, -0.18], [side * 0.42, -0.1], [side * 0.3, -0.04], [side * 0.17, -0.05]], true, 5)), weight * 0.8, weight * 1.4);
    const horn = new Body(at([[side * 0.12, -0.24], [side * 0.32, -0.32], [side * 0.4, -0.5], [side * 0.3, -0.68]]), profile([0.07, 0.066, 0.05, 0.032, 0].map((w) => w * k)), undefined, 30);
    const outline = horn.outline(0, 1, 24);
    plate.cover(outline);
    plate.round(horn, 2.8, weight * 0.6, { bulge: 0.7, lift: 0.1 });
    plate.contour(outline, weight * 0.9, weight * 1.6);
  }
  const face = at(curve([[0, -0.3], [0.13, -0.27], [0.2, -0.14], [0.16, 0.06], [0.14, 0.2], [0.18, 0.3], [0.13, 0.4], [0, 0.44], [-0.13, 0.4], [-0.18, 0.3], [-0.14, 0.2], [-0.16, 0.06], [-0.2, -0.14], [-0.13, -0.27]], true, 6));
  plate.cover(face);
  if (tool.fine) plate.mold(face, bumps((([[0.48, -0.42, 0.19, 0.16, 0.12], [0.48, -0.14, 0.12, 0.26, 0.1], [0.48, 0.08, 0.18, 0.12, 0.13]]) as Bump[]).map(([x, y, rx, ry, rise]) => [x * k, y * k, rx * k, ry * k, rise * k] as Bump)), { gap: 2.2, width: weight * 0.52, lean: 0.1, climb: 0.3 });
  plate.contour(face, weight * 0.9, weight * 1.7);
  /* the forelock */
  for (const x of [-0.08, -0.03, 0.03, 0.08]) plate.cut(at(curve([[x * 0.5, -0.33], [x, -0.26], [x * 1.3, -0.17]])), weight * 1.1);
  for (const side of [-1, 1]) {
    plate.cut(at(curve([[side * 0.06, -0.09], [side * 0.11, -0.13], [side * 0.17, -0.09]])), weight * 1.1);
    plate.cut(at(curve([[side * 0.07, -0.07], [side * 0.115, -0.045], [side * 0.16, -0.075]])), weight * 0.9);
    plate.cut(at([[side * 0.115, -0.1], [side * 0.115, -0.065]]), () => weight * 1.6);
    plate.cut(at(curve([[side * 0.05, 0.28], [side * 0.085, 0.245], [side * 0.11, 0.29]])), weight * 1.5);
  }
  plate.cut(at(curve([[-0.13, 0.35], [0, 0.375], [0.13, 0.35]])), weight * 1.1);
  return plate;
}

/** The eagle spreads its wings and turns its head to the left. */
export function eagle(k: number, weight: number): Plate {
  const plate = new Plate();
  const tool: Tool = { plate, k, weight, fine: k > 44 };
  ring(tool, -0.03, -0.52, 0.42);
  /* tail */
  for (const [x, turn] of [[-0.17, 0.2], [0.17, -0.2], [-0.09, 0.1], [0.09, -0.1], [0, 0]] as const) {
    const [from, to] = on(tool, [[x * 0.3, 0.36], [x - turn * 0.35, 1.0 - Math.abs(x) * 0.4]]);
    feather(tool, from, to, 0.075 * k, 0, 0.6);
  }
  book(tool, 0, 0.74, 0.36, 0.09, 0);
  for (const side of [-1, 1]) {
    wing(tool, [[side * 0.1, -0.2], [side * 0.36, -0.56], [side * 0.66, -0.8], [side * 0.96, -0.66]], [[side * 0.2, 0.42], [side * 0.48, 0.5], [side * 0.8, 0.34], [side * 1.0, -0.06]], tool.fine ? 8 : 6, 0.1);
  }
  for (const side of [-1, 1]) {
    limb(tool, [[side * 0.1, 0.26], [side * 0.19, 0.46], [side * 0.18, 0.62]], [0.13, 0.13, 0.085, 0.05]);
    for (const toe of [-0.09, 0, 0.09]) {
      const claw = new Body(on(tool, [[side * 0.18, 0.61], [side * 0.18 + toe, 0.65], [side * 0.18 + toe * 1.3, 0.76]]), profile([0.034, 0.034, 0.026, 0].map((w) => w * k)), undefined, 14);
      plate.form(claw.outline(0, 1, 12), weight * 0.8, weight * 1.3);
    }
  }
  /* the breast with its feathers in rows */
  const breast = new Body(on(tool, [[0, -0.42], [0, -0.1], [0, 0.5]]), profile([0.13, 0.2, 0.27, 0.27, 0.2, 0.09].map((w) => w * k)), undefined, 40);
  const outline = breast.outline(0, 1, 40);
  plate.cover(outline);
  const rows = tool.fine ? 11 : 6;
  for (let row = rows - 1; row >= 1; row -= 1) {
    const u = row / rows;
    const half = breast.width(u, 1);
    const count = Math.max(2, Math.round((2 * half) / (tool.fine ? 8 : 6.4)));
    for (let index = 0; index <= count; index += 1) {
      const v = -1 + (2 * (index + (row % 2 ? 0.5 : 0))) / count;
      if (v > 0.98 || v < -0.98) continue;
      const [x, y] = breast.at(u, v);
      const r = (half / count) * 1.06;
      plate.cut(ellipse(x, y - r * 0.4, r, r * 1.35, 0, 0.15, Math.PI - 0.15, 8), weight * lerp(0.65, 1, smooth(-0.6, 0.9, v)), v > 0.2 ? 'line' : 'shade');
    }
  }
  plate.contour(outline, weight * 0.9, weight * 1.8);
  /* head and hooked beak */
  const at = (points: readonly Pt[]): Pt[] => place(points, 0, -0.52 * k, k, k, 0);
  const skull = at(curve([[-0.13, -0.05], [-0.09, -0.16], [0.03, -0.19], [0.14, -0.11], [0.16, 0.03], [0.15, 0.17], [0.02, 0.22], [-0.11, 0.16], [-0.12, 0.07]], true, 6));
  plate.cover(skull);
  plate.contour(skull, weight * 0.9, weight * 1.6);
  const beak = at(curve([[-0.1, -0.085], [-0.2, -0.09], [-0.285, -0.03], [-0.29, 0.07], [-0.245, 0.03], [-0.19, 0.035], [-0.1, 0.055]], true, 6));
  plate.form(beak, weight, weight * 1.7);
  plate.cut(at(curve([[-0.1, 0.0], [-0.18, 0.005], [-0.24, 0.025]])), weight * 0.8);
  plate.form(at(ellipse(-0.035, -0.05, 0.034, 0.034, 0, 0, TAU, 12).slice(0, -1)), weight, weight * 1.2);
  plate.cut(at(curve([[-0.1, -0.1], [-0.03, -0.11], [0.04, -0.075]])), weight * 1.3);
  if (tool.fine) for (const [x, y] of [[0.06, -0.1], [0.1, -0.02], [0.05, 0.02], [0.0, 0.08], [0.08, 0.09], [-0.05, 0.13], [0.03, 0.16]] as const) plate.cut(at(curve([[x - 0.03, y - 0.015], [x, y + 0.025], [x + 0.03, y - 0.005]])), weight * 0.7, 'shade');
  return plate;
}

/** The angel, down to the waist, over a band of cloud, with the book before its breast. */
export function angel(k: number, weight: number): Plate {
  const plate = new Plate();
  const tool: Tool = { plate, k, weight, fine: k > 44 };
  const s = 0.44 * k;
  const y = 0.94 * k;
  const part = new Plate();
  const hand: Hand = { plate: part, s, weight };
  for (const side of [-1, 1]) {
    wing(tool, [[side * 0.16, -0.06], [side * 0.36, -0.5], [side * 0.62, -0.84], [side * 0.9, -0.9]], [[side * 0.3, 0.72], [side * 0.6, 0.7], [side * 0.88, 0.36], [side * 1.0, -0.42]], tool.fine ? 7 : 5, 0.1);
  }
  ring(tool, 0, -0.52, 0.36);
  const side: Pt[] = [[-0.34, -2.42], [-0.92, -2.14], [-0.9, -1.4], [-0.82, -0.7], [-1.0, 0.0]];
  cloth(hand, side, side.map(([px, py]) => [-px, py] as Pt), { folds: tool.fine ? 6 : 4, seed: 61, hem: 0.02, start: [0.1, 0.4] });
  arm(hand, [[-0.78, -1.96], [-1.12, -1.1], [-0.36, -0.82]], { fist: true, wide: 1.05 });
  arm(hand, [[0.78, -1.96], [1.12, -1.1], [0.42, -0.72]], { fist: true, wide: 1.05 });
  head(hand, { x: 0, y: -2.42, look: 0, wear: 'hair' });
  plate.add(part, 0, y);
  book(tool, 0, 0.46, 0.17, 0.22, 0.04);
  /* fingers over the edge of the book */
  for (const way of [-1, 1]) for (const dy of [0, 0.05, 0.1]) plate.cut(on(tool, curve([[way * 0.24, 0.52 + dy], [way * 0.17, 0.51 + dy], [way * 0.12, 0.525 + dy]])), weight * 1.2);
  /* the cloud: ribbons of round waves, one below the other */
  const waves = tool.fine ? 6 : 4;
  for (let row = 0; row < 3; row += 1) {
    const wide = 0.74 - row * 0.13;
    const top = 0.79 + row * 0.075;
    const edge: Pt[] = [];
    for (let wave = 0; wave < waves; wave += 1) {
      const x0 = lerp(-wide, wide, wave / waves);
      const x1 = lerp(-wide, wide, (wave + 1) / waves);
      edge.push(...ellipse((x0 + x1) / 2, top + 0.03, (x1 - x0) / 2, 0.085, 0, Math.PI, TAU, 9));
    }
    const ribbon = on(tool, [...edge, [wide * 0.86, top + 0.16], [0, top + 0.2], [-wide * 0.86, top + 0.16]]);
    plate.cover(ribbon);
    plate.contour(ribbon, weight * 0.85, weight * (row === 2 ? 1.6 : 1.3));
    if (tool.fine) for (let wave = 0; wave < waves; wave += 1) {
      const x = lerp(-wide, wide, (wave + 0.5) / waves);
      plate.cut(on(tool, ellipse(x, top + 0.035, (wide / waves) * 0.62, 0.05, 0, Math.PI, TAU, 9)), weight * 0.7, 'shade');
    }
  }
  return plate;
}

export const SIGNS = { angel, eagle, lion, ox };
export type Sign = keyof typeof SIGNS;
