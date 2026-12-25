/* Small things in the picture: ball, rays, the four elements, the axes of space and time. */

import { Body, Plate, TAU, chance, curve, ellipse, lerp, place, profile } from './engrave';
import type { Ink, Pt } from './engrave';

const sized = (points: readonly Pt[], s: number): Pt[] => points.map(([x, y]) => [x * s, y * s] as Pt);

/** The rotundum: a ball with its circles of latitude and length. */
export function ball(r: number, weight: number, ink: Ink = 'accent'): Plate {
  const plate = new Plate();
  const rim = ellipse(0, 0, r, r).slice(0, -1);
  plate.cover(rim);
  const turn = -0.4;
  const rows = r > 14 ? 7 : r > 8 ? 5 : 3;
  for (let row = 1; row < rows; row += 1) {
    const y = lerp(-1, 1, row / rows);
    const wide = Math.sqrt(1 - y * y) * r;
    plate.cut(place(ellipse(0, y * r * 0.96, wide, wide * 0.26, 0, 0.1, Math.PI - 0.1, 14), 0, 0, 1, 1, turn), weight * lerp(0.5, 1.1, row / rows), ink);
  }
  for (const k of r > 8 ? [-0.62, -0.2, 0.3, 0.72] : [-0.4, 0.4]) plate.cut(place(ellipse(0, 0, r * k, r, 0, -Math.PI / 2, Math.PI / 2, 14), 0, 0, 1, 1, turn), weight * (k > 0 ? 1 : 0.6), ink);
  plate.contour(rim, weight * 1.1, weight * 2.2, ink);
  return plate;
}

/** Fine rays round a middle, long and short in turn. */
export function rays(inner: number, outer: number, count: number, weight: number, ink: Ink = 'accent', from = 0, to = TAU): Plate {
  const plate = new Plate();
  for (let ray = 0; ray < count; ray += 1) {
    const angle = from + ((to - from) * (ray + 0.5)) / count;
    const end = lerp(inner, outer, [1, 0.62, 0.82, 0.5][ray % 4]);
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    plate.cut([[c * inner, s * inner], [c * lerp(inner, end, 0.5), s * lerp(inner, end, 0.5)], [c * end, s * end]], (t) => weight * (1 - 0.8 * t), ink);
  }
  return plate;
}

/** The round board at the end of an arm, seen from a little above. */
export function board(r: number, weight: number): Plate {
  const plate = new Plate();
  const flat = r * 0.3;
  const thick = r * 0.2;
  const top = ellipse(0, 0, r, flat, 0, 0, TAU, 32);
  const under = ellipse(0, thick, r, flat, 0, 0, Math.PI, 20);
  plate.cover([...ellipse(0, 0, r, flat, 0, Math.PI, TAU, 20), ...under]);
  for (let mark = 1; mark < 12; mark += 1) {
    const angle = (mark / 12) * Math.PI;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * flat;
    plate.cut([[x, y], [x, y + thick]], () => weight * (mark < 6 ? 0.9 : 0.5), 'shade');
  }
  plate.cut(top, () => weight);
  plate.cut(under, (t) => weight * lerp(1.9, 1, t));
  return plate;
}

export const ELEMENTS = ['earth', 'water', 'air', 'fire'] as const;
export type Element = (typeof ELEMENTS)[number];

/** Signs of the four elements. Each stands on y = 0 and is `s` high. */
export function element(kind: Element, s: number, weight: number): Plate {
  const plate = new Plate();
  if (kind === 'earth') {
    /* a rock with broken faces */
    const faces: { points: Pt[]; angle: number; dark: number }[] = [
      { points: [[-0.62, 0.04], [-0.5, -0.42], [-0.16, -0.94], [-0.08, -0.36], [-0.2, 0.1]], angle: 1.9, dark: 0.3 },
      { points: [[-0.16, -0.94], [0.2, -0.72], [0.3, -0.28], [-0.08, -0.36]], angle: 0.5, dark: 0.5 },
      { points: [[-0.08, -0.36], [0.3, -0.28], [0.26, 0.13], [-0.2, 0.1]], angle: 1.35, dark: 0.75 },
      { points: [[0.2, -0.72], [0.52, -0.46], [0.66, 0.04], [0.26, 0.13], [0.3, -0.28]], angle: 1.0, dark: 1 },
    ];
    for (const { points, angle, dark } of faces) {
      const face = sized(points, s);
      plate.cover(face);
      plate.hatch(face, angle, Math.max(2.1, s * 0.045), weight * 0.7, { tone: () => dark });
      plate.cut([...face, face[0]], () => weight * lerp(0.9, 1.6, dark));
    }
  } else if (kind === 'water') {
    /* a wave that curls over */
    const crest = curve(sized([[-0.78, 0.06], [-0.66, -0.36], [-0.3, -0.78], [0.18, -0.94], [0.56, -0.74], [0.62, -0.42], [0.42, -0.3], [0.28, -0.46], [0.36, -0.62], [0.1, -0.6], [-0.06, -0.34], [0.12, -0.06], [0.72, 0.06]], s), false, 7);
    plate.cover(crest);
    for (let line = 1; line <= 5; line += 1) {
      const k = line / 6;
      plate.cut(curve(sized([[-0.78 + 0.18 * k, 0.05], [lerp(-0.66, -0.2, k), lerp(-0.36, -0.2, k)], [lerp(-0.3, 0, k), lerp(-0.78, -0.42, k)], [lerp(0.18, 0.12, k), lerp(-0.94, -0.62, k)], [lerp(0.5, 0.3, k), lerp(-0.76, -0.62, k)]], s)), (t) => weight * lerp(1, 0.4, t), 'shade');
    }
    plate.cut(crest, () => weight * 1.5);
    for (const [x, y] of [[0.78, -0.62], [0.84, -0.36], [0.72, -0.86]]) plate.cut(ellipse(x * s, y * s, s * 0.035, s * 0.05, 0.3, 0, TAU, 10), () => weight * 0.9);
  } else if (kind === 'air') {
    /* three gusts that roll up at their ends */
    const gusts: readonly { y: number; x0: number; x1: number; r: number; up: number }[] = [
      { y: -0.62, x0: -0.7, x1: 0.24, r: 0.2, up: -1 },
      { y: -0.4, x0: -0.92, x1: 0.56, r: 0.22, up: -1 },
      { y: -0.2, x0: -0.62, x1: 0.2, r: 0.17, up: 1 },
    ];
    for (const { y, x0, x1, r, up } of gusts) {
      for (const d of [0, 0.075]) {
        const own = r - d * 0.9;
        const roll: Pt[] = Array.from({ length: 22 }, (_, index) => {
          const angle = (index / 21) * 4.5;
          const reach = own * (1 - 0.14 * angle * 0.6);
          return [x1 + Math.sin(angle) * reach, y + up * (own - Math.cos(angle) * reach) + d * up * -0.2 + (up < 0 ? d : -d) * 0.9] as Pt;
        });
        plate.cut([...curve(sized([[x0 + d * 2, y + d], [lerp(x0, x1, 0.4), y - 0.05 + d * 0.8], [x1 - 0.1, y + (up < 0 ? d : -d) * 0.9]], s)), ...sized(roll, s)], (t) => weight * (d ? 0.75 : 1.5) * Math.min(1, 0.3 + 3 * t));
      }
    }
  } else {
    /* a flame of three tongues */
    const flame = curve(sized([[0, 0.05], [-0.34, -0.04], [-0.5, -0.3], [-0.4, -0.56], [-0.42, -0.78], [-0.2, -0.6], [-0.12, -0.84], [0.06, -1.06], [0.08, -0.78], [0.26, -0.62], [0.36, -0.82], [0.48, -0.44], [0.4, -0.12], [0.24, 0.02]], s), true, 6);
    plate.cover(flame);
    for (const k of [0.78, 0.58, 0.38]) plate.cut(place(flame, 0, -0.04 * s * (1 - k), k, k * 0.96), () => weight * (k > 0.7 ? 0.9 : 0.7), k > 0.7 ? 'line' : 'shade');
    plate.contour(flame, weight * 1.1, weight * 1.9);
  }
  return plate;
}

/** A room corner seen from above, and a separate direction for time. */
export function spaceTime(s: number, apart: number, weight: number): Plate {
  const plate = new Plate();
  const arrow = (from: Pt, to: Pt, ink: Ink): void => {
    const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
    const length = Math.max(4, s * 0.21);
    plate.cut([from, to], () => weight * 1.75, ink);
    for (const side of [-0.42, 0.42]) {
      plate.cut([to, [to[0] - Math.cos(angle + side) * length, to[1] - Math.sin(angle + side) * length]], (t) => weight * lerp(1.95, 1.25, t), ink);
    }
    const tick = Math.max(1.1, s * 0.045);
    for (const t of [0.23, 0.46, 0.69]) {
      const x = lerp(from[0], to[0], t);
      const y = lerp(from[1], to[1], t);
      const u = tick * Math.sin(angle);
      const v = tick * Math.cos(angle);
      plate.cut([[x - u, y + v], [x + u, y - v]], () => weight, ink);
    }
  };
  arrow([0, 0], [0, -s], 'line');
  arrow([0, 0], [-0.88 * s, 0.43 * s], 'line');
  arrow([0, 0], [0.83 * s, 0.55 * s], 'line');
  arrow([apart - 0.66 * s, -0.65 * s], [apart + 0.66 * s, -0.65 * s], 'line');
  return plate;
}

/** The furnace of the alchemist with its fire. */
export function furnace(s: number, weight: number): Plate {
  const plate = new Plate();
  const body = new Body(sized([[0, -0.98], [0, -0.5], [0, 0]], s), profile([0.24, 0.33, 0.37, 0.4, 0.42].map((w) => w * s)), undefined, 30);
  const outline = body.outline(0, 1, 20);
  plate.cover(outline);
  const random = chance(7);
  for (let row = 1; row < 7; row += 1) {
    const u = row / 7;
    plate.cut([-1, -0.5, 0, 0.5, 1].map((v) => body.at(u + 0.03 * (1 - v * v), v)), () => weight * 0.8, 'shade');
    for (let brick = 0; brick < 4; brick += 1) {
      const v = -0.9 + (brick + (row % 2 ? 0.2 : 0.65)) * 0.5 + 0.05 * random();
      if (Math.abs(v) < 0.96) plate.cut([body.at(u - 1 / 7, v), body.at(u, v)], () => weight * 0.7, 'shade');
    }
  }
  plate.contour(outline, weight, weight * 2);
  const door = curve(sized([[-0.17, -0.1], [-0.17, -0.36], [0, -0.48], [0.17, -0.36], [0.17, -0.1]], s), false, 6);
  plate.form(door, weight, weight * 1.5);
  plate.add(element('fire', s * 0.27, weight * 0.8), 0, -0.13 * s);
  return plate;
}

/** The power behind the monk. A folded wing rises on the exposed side of the mantle. */
export function darkMaker(s: number, weight: number): Plate {
  const plate = new Plate();
  const stroke = (path: Pt[], width: number, side = 1): void => {
    plate.cut(curve(path.map(([x, y]) => [side * x * s, y * s] as Pt), false, 6), weight * width, 'shade');
  };
  const ribs: Pt[][] = [
    [[0.196, -0.618], [0.261, -0.501], [0.352, -0.32], [0.42, -0.15]],
    [[0.196, -0.618], [0.237, -0.51], [0.303, -0.33], [0.35, -0.112]],
    [[0.196, -0.618], [0.215, -0.5], [0.263, -0.28], [0.29, -0.047]],
    [[0.196, -0.618], [0.19, -0.5], [0.212, -0.28], [0.232, -0.012]],
  ];
  stroke([[0.09, -0.54], [0.158, -0.57], [0.196, -0.618], [0.182, -0.661]], 1.8);
  for (const [i, rib] of ribs.entries()) {
    stroke(rib, 1.65);
    if (!i) continue;
    const outer = ribs[i - 1];
    stroke([outer[3], [(rib[3][0] + outer[3][0]) / 2, outer[3][1] - 0.073], rib[3]], 1.3);
    const count = Math.max(3, Math.round(s * 0.026));
    for (let j = 1; j < count; j += 1) {
      const k = j / count;
      const web = rib.map(([x, y], p) => [lerp(x, outer[p][0], k) - 0.006 * Math.sin(k * Math.PI), lerp(y, outer[p][1], k)] as Pt);
      stroke([web[1], web[2], [web[3][0], web[3][1] - 0.12 * Math.sin(k * Math.PI)]], 0.87);
    }
  }
  const shoulder: Pt[] = [[0.043, -0.69], [0.055, -0.63], [0.146, -0.568], [0.19, -0.486], [0.2, -0.33], [0.225, 0]];
  const cloak = curve(shoulder, false, 6);
  plate.cover(sized([...cloak, ...cloak.map(([x, y]) => [-x, y] as Pt).reverse()], s));
  for (const side of [-1, 1]) {
    stroke(shoulder, 1.7, side);
    /* Broad folds fan out from the neck and hang under the shoulder. */
    const folds = Math.max(9, Math.round(0.22 * s / 2.8));
    for (let i = 0; i < folds; i += 1) {
      const u = i / folds;
      const hem = 0.218 * u;
      const bow = 0.048 * Math.sin(Math.PI * u);
      const top = 0.045 + 0.048 * u;
      const start = i % 3 ? -0.594 + 0.054 * u : -0.622;
      stroke([[top, start], [hem * 0.63 + bow, -0.512], [hem * 0.85 + bow * 0.42, -0.36], [hem, 0]], i % 4 ? 0.77 : 1.5, side);
    }
    /* The ridges wrap round each horn, thinning to a point. */
    const horn = new Body(sized([[side * 0.048, -0.793], [side * 0.103, -0.868], [side * 0.108, -0.932], [side * 0.079, -1]], s), profile([0.034, 0.027, 0.018, 0.011, 0.001].map((w) => w * s)));
    plate.round(horn, Math.max(2, s * 0.012), weight * 0.95, { bulge: 0.52, tone: () => 1 });
    for (const v of [-1, 1]) plate.cut(horn.edge(v), (t) => weight * lerp(1.65, 0.8, t), 'shade');
    stroke([[0.066, -0.791], [0.139, -0.804], [0.077, -0.744]], 1.7, side);
    stroke([[0.067, -0.775], [0.106, -0.788]], 1, side);
    stroke([[0.06, -0.819], [0.082, -0.768], [0.061, -0.702], [0, -0.646]], 1.65, side);
    stroke([[0.064, -0.805], [0.038, -0.787], [0.009, -0.752], [0.022, -0.714]], 1.55, side);
    stroke([[0.013, -0.751], [0.036, -0.756], [0.055, -0.768]], 2.3, side);
    stroke([[0.068, -0.746], [0.039, -0.726], [0.031, -0.706]], 1.2, side);
    stroke([[0.042, -0.682], [0.023, -0.692], [0, -0.69]], 1.35, side);
    for (let i = 0; i < 4; i += 1) {
      const u = 0.01 * i;
      stroke([[0.043 + u, -0.74], [0.033 + u, -0.713], [0.026 + u, -0.698]], 0.8, side);
    }
  }
  stroke([[-0.07, -0.82], [0, -0.84], [0.07, -0.82]], 1.45);
  return plate;
}
