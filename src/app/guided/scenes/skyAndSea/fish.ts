/* Fishes: the one in the middle, the pair in the sky, the shoal and Leviathan. All swim to the left. */

import { Body, Plate, chance, clamp, curve, ellipse, lerp, profile, smooth } from './engrave';
import type { Ink, Pt } from './engrave';

export interface FishDrawing {
  plate: Plate;
  body: Body;
  eye: Pt;
  sideLine: Pt[];
  /** Where a cord is tied: the root of the tail. */
  root: Pt;
  /** The upper tip of the tail. */
  tip: Pt;
}

export interface FishLook {
  length: number;
  /** Half the height of the body. */
  height: number;
  /** Course of the back bone in parts of the length: x from 0 at the nose to 1 at the tip of the tail. */
  spine?: readonly Pt[];
  /** Size of a scale in pixels. */
  scale: number;
  /** Line weight. */
  weight: number;
  /** Draws the two arcs of the old Christian sign over the fish. */
  sign?: boolean;
  /** Longer, fuller fins. */
  fins?: number;
}

const BODY = 0.8;
const UPPER = profile([0.03, 0.4, 0.68, 0.87, 0.97, 1, 0.96, 0.86, 0.71, 0.53, 0.35, 0.2, 0.13]);
const LOWER = profile([0.03, 0.36, 0.62, 0.82, 0.95, 1, 0.98, 0.89, 0.74, 0.55, 0.36, 0.2, 0.13]);

/** A fin: rays that fan out from a base line, with a skin between them that is notched at the rim. */
export function fin(plate: Plate, base: readonly Pt[], tips: readonly Pt[], rays: number, weight: number, ink: Ink = 'line'): void {
  const root = curve(base);
  const rim = curve(tips);
  const pick = (points: readonly Pt[], t: number): Pt => {
    const spot = clamp(t) * (points.length - 1);
    const index = Math.min(points.length - 2, Math.floor(spot));
    return [
      lerp(points[index][0], points[index + 1][0], spot - index),
      lerp(points[index][1], points[index + 1][1], spot - index),
    ];
  };
  const notched: Pt[] = [];
  for (let ray = 0; ray < rays; ray += 1) {
    for (let part = 0; part < 4; part += 1) {
      const t = (ray + part / 4) / rays;
      const from = pick(root, t);
      const to = pick(rim, t);
      const dip = 1 - 0.09 * Math.sin((Math.PI * part) / 4);
      notched.push([lerp(from[0], to[0], dip), lerp(from[1], to[1], dip)]);
    }
  }
  notched.push(pick(rim, 1));
  plate.cover([...root, ...[...notched].reverse()]);
  for (let ray = 0; ray <= rays; ray += 1) {
    const t = ray / rays;
    const from = pick(root, t);
    const to = pick(rim, t);
    const middle: Pt = [
      (from[0] + to[0]) / 2 + (to[1] - from[1]) * 0.05,
      (from[1] + to[1]) / 2 - (to[0] - from[0]) * 0.05,
    ];
    const strong = ray === 0 || ray === rays;
    plate.cut(curve([from, middle, to], false, 6), (k) => weight * (strong ? 1 : 0.62) * (1 - 0.6 * k), strong ? ink : 'shade');
    if (!strong && rays < 26) {
      const half = 0.5 / rays;
      const near = pick(rim, t + half);
      plate.cut([[lerp(from[0], to[0], 0.45), lerp(from[1], to[1], 0.45)], [lerp(from[0], near[0], 0.94), lerp(from[1], near[1], 0.94)]], weight * 0.42, 'shade');
    }
  }
  plate.cut(notched, weight * 0.8, ink);
}

/** Rows of overlapping scales that follow the body and grow smaller toward its edges. */
export function scales(plate: Plate, body: Body, from: (v: number) => number, to: number, size: number, weight: number): void {
  const tallest = Math.max(body.width(0.4, -1), body.width(0.4, 1));
  const turns = Math.max(4, Math.round((tallest * Math.PI * 0.86) / size));
  const step = (Math.PI * 0.86) / turns;
  const pace = (size * 0.8) / body.length;
  const columns = Math.floor(to / pace);
  for (let column = 0; column <= columns; column += 1) {
    const u = column * pace;
    const shrink = clamp((body.width(u, -1) + body.width(u, 1)) / (2 * tallest), 0.3, 1);
    for (let row = 0; row <= turns; row += 1) {
      const phi = -Math.PI * 0.43 + (row + (column % 2 ? 0.5 : 0)) * step;
      const v = Math.sin(phi);
      if (Math.abs(phi) > Math.PI * 0.45 || u < from(v) || u > to) continue;
      const dark = body.shade(u, v);
      const reach = pace * lerp(0.7, 1.05, shrink);
      const arc: Pt[] = [];
      for (let part = 0; part <= 6; part += 1) {
        const k = -1 + part / 3;
        arc.push(body.at(u + reach * (1 - k * k), Math.sin(clamp(phi + k * step * 0.5, -Math.PI / 2, Math.PI / 2))));
      }
      plate.cut(arc, weight * lerp(0.5, 1.25, smooth(0.1, 0.8, dark)), 'line');
      const marks = dark > 0.62 ? 3 : dark > 0.4 ? 2 : dark > 0.22 ? 1 : 0;
      if (size < 6 && marks < 2) continue;
      for (let mark = 0; mark < marks; mark += 1) {
        const lean = phi + step * 0.5 * (marks === 1 ? 0.35 : lerp(-0.45, 0.55, mark / (marks - 1)));
        plate.cut([body.at(u + reach * 0.1, Math.sin(lean)), body.at(u + reach * 0.72, Math.sin(lean))], weight * 0.55, 'shade');
      }
    }
  }
}

export function fish(look: FishLook): FishDrawing {
  const { length, height, weight } = look;
  const fins = look.fins ?? 1;
  const course = curve((look.spine ?? [[0, 0], [0.35, 0], [0.7, 0], [1, 0]]).map(([x, y]) => [x * length, y * length] as Pt), false, 24);
  const cutAt = Math.round((course.length - 1) * BODY);
  const body = new Body(course.slice(0, cutAt + 1), (u) => UPPER(u) * height, (u) => LOWER(u) * height, 72);
  const plate = new Plate();
  const root = body.at(1, 0);
  const end = course[course.length - 1];
  const way = Math.hypot(end[0] - root[0], end[1] - root[1]) || 1;
  const along: Pt = [(end[0] - root[0]) / way, (end[1] - root[1]) / way];
  const across: Pt = [-along[1], along[0]];
  const tail = (a: number, b: number): Pt => [root[0] + along[0] * way * a + across[0] * height * b, root[1] + along[1] * way * a + across[1] * height * b];
  const lifted = (u: number, side: number, back: number, up: number): Pt => {
    const [x, y] = body.at(u, side);
    const [nx, ny] = body.normal(u);
    const out = side * height * up;
    const behind = height * back;
    return [x + nx * out + ny * behind, y + ny * out - nx * behind];
  };

  /* tail */
  const spread = look.sign ? 0.86 : 0.8;
  fin(plate, [tail(-0.12, -0.1), tail(-0.05, 0), tail(-0.12, 0.1)], [tail(1, -spread), tail(0.72, -0.36), tail(0.6, 0), tail(0.72, 0.36), tail(1, spread)], 16, weight * 0.95);

  /* fins behind the body */
  const back = Array.from({ length: 5 }, (_, index) => body.at(0.3 + index * 0.1, -0.94));
  const crest = [0.18, 0.44, 0.46, 0.36, 0.2].map((up, index) => lifted(0.33 + index * 0.105, -1, 0.12, up * fins));
  fin(plate, back, crest, 15, weight * 0.9);
  fin(plate, [body.at(0.42, 0.94), body.at(0.5, 0.95)], [lifted(0.5, 1, 0.1, 0.42 * fins), lifted(0.58, 1, 0.14, 0.34 * fins)], 6, weight * 0.85);
  fin(plate, [body.at(0.7, 0.9), body.at(0.82, 0.9)], [lifted(0.77, 1, 0.12, 0.36 * fins), lifted(0.9, 1, 0.12, 0.2 * fins)], 6, weight * 0.85);

  /* body */
  const outline = body.outline();
  plate.cover(outline);
  const gill = (v: number): number => 0.255 - 0.075 * v * v;
  scales(plate, body, (v) => gill(v) + 0.012, 0.985, look.scale, weight * 0.72);

  /* head */
  const headTone = (u: number, v: number): number => (u < gill(v) - 0.008 ? body.shade(u, v) + 0.06 : -1);
  plate.round(body, Math.max(2.1, look.scale * 0.3), weight * 0.6, { from: 0, to: 0.27, bulge: 0.2, tone: headTone });
  const line = (at: (v: number) => number, v0: number, v1: number, width: number): void => {
    plate.cut(Array.from({ length: 19 }, (_, index) => {
      const v = lerp(v0, v1, index / 18);
      return body.at(at(v), v);
    }), width);
  };
  line(gill, -0.92, 0.95, weight * 1.5);
  line((v) => gill(v) - 0.022, -0.6, 0.9, weight * 0.7);
  line((v) => 0.165 - 0.05 * v * v, -0.1, 0.86, weight * 0.8);
  /* mouth */
  plate.cut(curve([body.at(0, 0.3), body.at(0.03, 0.5), body.at(0.072, 0.44), body.at(0.09, 0.3)]), (t) => weight * (1.5 - t));
  plate.cut(curve([body.at(0.012, 0.95), body.at(0.045, 0.78), body.at(0.085, 0.66)]), weight * 0.7);
  /* eye */
  const eye = body.at(0.108, -0.26);
  const ball = Math.max(1.7, height * 0.105);
  plate.cover(ellipse(eye[0], eye[1], ball * 1.5, ball * 1.5));
  plate.contour(ellipse(eye[0], eye[1], ball * 1.42, ball * 1.42).slice(0, -1), weight * 0.7, weight * 1.25);
  plate.contour(ellipse(eye[0], eye[1], ball * 0.92, ball * 0.92).slice(0, -1), weight * 0.5, weight * 0.8);
  plate.cut(ellipse(eye[0], eye[1], ball * 0.3, ball * 0.3), () => ball * 0.62);
  /* side line and breast fin */
  const sideLine = Array.from({ length: 30 }, (_, index) => body.at(0.27 + index * 0.024, -0.12 + 0.12 * (index / 29)));
  plate.cut(sideLine, weight * 0.7, 'shade');
  const joint = body.at(0.285, 0.34);
  const [nx, ny] = body.normal(0.3);
  const reach = (a: number, b: number): Pt => [joint[0] + (ny * a + nx * b) * height, joint[1] + (-nx * a + ny * b) * height];
  fin(plate, [reach(0, -0.08), reach(0.02, 0.1)], [reach(0.72 * fins, 0.02), reach(0.74 * fins, 0.26), reach(0.52 * fins, 0.46)], 8, weight * 0.9);

  /* outline */
  if (look.sign) {
    for (const side of [-1, 1]) {
      const edge = body.edge(side, 0, 0.97, 60);
      const sweep = curve([edge[edge.length - 8], edge[edge.length - 1], tail(0.3, -side * 0.24), tail(1.02, -side * spread)], false, 14).slice(14);
      plate.cut([...edge, ...sweep], (t) => weight * (side < 0 ? 1.7 : 2.7) * Math.min(1, 0.5 + 6 * Math.min(t, 1 - t)), 'line');
    }
  } else {
    plate.contour(outline, weight * 0.8, weight * 1.9);
  }
  return { plate, body, eye, sideLine, root: tail(0.02, 0), tip: tail(1, -spread) };
}

/** A small fish of the shoal. */
export function minnow(length: number, weight: number, seed: number): Plate {
  const random = chance(seed);
  const plate = new Plate();
  const height = length * lerp(0.145, 0.175, random());
  const sway = lerp(-0.04, 0.04, random());
  const spine: Pt[] = [[0, 0], [length * 0.4, sway * length * 0.6], [length * 0.78, -sway * length]];
  const body = new Body(spine, (u) => UPPER(u) * height, (u) => LOWER(u) * height, 24);
  const root = body.at(1, 0);
  fin(plate, [[root[0] - 2, root[1] - 1], [root[0] - 2, root[1] + 1]], [[length, root[1] - height * 1.05], [length * 0.92, root[1]], [length, root[1] + height * 1.05]], 6, weight * 0.8);
  fin(plate, [body.at(0.38, -0.9), body.at(0.62, -0.9)], [[length * 0.42, -height * 1.6], [length * 0.58, -height * 1.15]], 4, weight * 0.7);
  const outline = body.outline(0, 1, 18);
  plate.cover(outline);
  plate.round(body, 2.5, weight * 0.75, { from: 0.26, to: 0.98, bulge: 0.5 });
  plate.cut([body.at(0.2, -0.85), body.at(0.26, 0), body.at(0.2, 0.85)], weight * 0.9);
  plate.contour(outline, weight * 0.7, weight * 1.5);
  const eye = body.at(0.12, -0.2);
  plate.cut(ellipse(eye[0], eye[1], 0.5, 0.5, 0, 0, Math.PI * 2, 8), () => Math.max(1, length * 0.022));
  return plate;
}
