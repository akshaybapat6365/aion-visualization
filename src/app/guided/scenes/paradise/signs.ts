/*
 * The gold stone and the signs that grow out of it: the spring, the four
 * senses at the gates of the garden, the sleeping Father in the ocean, and the
 * Greek letter iota.
 */

import { BLACK, INK } from '../../sceneKit';
import type { Layer } from '../../sceneKit';
import { Plate, TAU, bundle, chance, clamp, curve, ellipse, lerp, mixPt, place, resample, smooth } from './engrave';
import type { Pt } from './engrave';

type Facet = readonly [points: readonly Pt[], angle: number, tone: number];

/* The stone in parts of its height. A cleft runs down its middle; there the spring rises, and there it opens. */
const LEFT_EDGE: readonly Pt[] = [[0.0, 0.07], [-0.3, 0.085], [-0.56, 0.055], [-0.8, 0.02], [-0.77, -0.2], [-0.62, -0.36], [-0.6, -0.6], [-0.43, -0.74], [-0.34, -0.97], [-0.17, -1.06], [-0.05, -0.94], [0.015, -0.62], [-0.035, -0.3]];
const RIGHT_EDGE: readonly Pt[] = [[0.0, 0.07], [-0.035, -0.3], [0.015, -0.62], [0.05, -0.88], [0.17, -1.0], [0.32, -0.88], [0.4, -0.66], [0.57, -0.56], [0.63, -0.32], [0.78, -0.17], [0.82, 0.02], [0.58, 0.06], [0.3, 0.085]];
const LEFT_FACETS: readonly Facet[] = [
  [[[-0.8, 0.02], [-0.77, -0.2], [-0.62, -0.36], [-0.48, -0.28], [-0.56, 0.055]], 1.15, 0.36],
  [[[-0.62, -0.36], [-0.6, -0.6], [-0.43, -0.74], [-0.34, -0.52], [-0.48, -0.28]], 0.5, 0.22],
  [[[-0.43, -0.74], [-0.34, -0.97], [-0.17, -1.06], [-0.19, -0.66], [-0.34, -0.52]], 1.3, 0.42],
  [[[-0.17, -1.06], [-0.05, -0.94], [0.015, -0.62], [-0.19, -0.66]], 1.75, 0.8],
  [[[-0.48, -0.28], [-0.34, -0.52], [-0.22, -0.26], [-0.3, 0.085], [-0.56, 0.055]], 1.5, 0.55],
  [[[-0.34, -0.52], [-0.19, -0.66], [0.015, -0.62], [-0.035, -0.3], [-0.22, -0.26]], 0.25, 0.3],
  [[[-0.22, -0.26], [-0.035, -0.3], [0, 0.07], [-0.3, 0.085]], 1.62, 0.92],
];
const RIGHT_FACETS: readonly Facet[] = [
  [[[0.015, -0.62], [0.05, -0.88], [0.17, -1.0], [0.21, -0.62]], 1.4, 0.4],
  [[[0.17, -1.0], [0.32, -0.88], [0.4, -0.66], [0.21, -0.62]], 1.9, 0.86],
  [[[0.015, -0.62], [0.21, -0.62], [0.27, -0.3], [-0.035, -0.3]], 0.3, 0.34],
  [[[0.21, -0.62], [0.4, -0.66], [0.57, -0.56], [0.45, -0.28], [0.27, -0.3]], 0.62, 0.62],
  [[[0.57, -0.56], [0.63, -0.32], [0.78, -0.17], [0.45, -0.28]], 2.0, 1.02],
  [[[-0.035, -0.3], [0.27, -0.3], [0.3, 0.085], [0, 0.07]], 1.55, 0.58],
  [[[0.27, -0.3], [0.45, -0.28], [0.58, 0.06], [0.3, 0.085]], 1.42, 0.76],
  [[[0.45, -0.28], [0.78, -0.17], [0.82, 0.02], [0.58, 0.06]], 1.8, 1.06],
];

export interface Stone {
  left: Plate;
  right: Plate;
  water: Plate;
}

export function stone(h: number, weight: number): Stone {
  const half = (edge: readonly Pt[], facets: readonly Facet[], seed: number): Plate => {
    const plate = new Plate();
    const random = chance(seed);
    /* the foot runs round like the water in which the stone stands */
    const scaled = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [x * 0.86 * h, (y > 0 ? 0.02 + 0.13 * Math.sqrt(Math.max(0, 1 - (x / 0.83) ** 2)) : y) * h] as Pt);
    const outline = scaled(edge);
    plate.cover(outline);
    for (const [points, angle, tone] of facets) {
      const face = scaled(points);
      const gap = lerp(h > 90 ? 6.2 : 5, h > 90 ? 2.5 : 2.7, clamp(tone));
      const [mx, my] = face.reduce<Pt>((sum, point) => [sum[0] + point[0] / face.length, sum[1] + point[1] / face.length], [0, 0]);
      plate.hatch(face, angle, gap, weight * 0.72, { tone: (x, y) => 0.5 + tone * 0.5 + ((x - mx) * 0.6 + (y - my) * 0.4) / (0.4 * h) });
      if (tone > 0.9 && h > 60) plate.hatch(face, angle + 0.75, gap * 1.6, weight * 0.55);
      face.forEach((point, index) => {
        const next = face[(index + 1) % face.length];
        const long = Math.hypot(next[0] - point[0], next[1] - point[1]);
        const parts = Math.max(3, Math.round(long / 7));
        const line = Array.from({ length: parts + 1 }, (_, part) => {
          const [x, y] = mixPt(point, next, part / parts);
          const shake = part && part < parts ? (random() - 0.5) * 0.02 * h : 0;
          return [x + shake, y + shake * 0.6] as Pt;
        });
        plate.cut(line, weight * 0.95);
      });
    }
    plate.contour(outline, weight * 1.2, weight * 2.3);
    return plate;
  };
  return { left: half(LEFT_EDGE, LEFT_FACETS, 5), right: half(RIGHT_EDGE, RIGHT_FACETS, 9), water: spring(h, weight) };
}

/** The spring wells up in the cleft, falls over the front of the stone and spreads in a round basin. */
function spring(h: number, weight: number): Plate {
  const plate = new Plate();
  const random = chance(77);
  const fall = Math.max(5, Math.round((0.17 * h) / 2.3));
  const at = (k: number, t: number): Pt => {
    const wide = (0.022 + 0.066 * t ** 0.7) * h;
    const middle = 0.012 * h * Math.sin(t * 5) - 0.012 * h;
    return [middle + (k * 2 - 1) * wide, lerp(-0.86, 0.17, t) * h];
  };
  const parts = 18;
  const edge = (k: number): Pt[] => Array.from({ length: parts + 1 }, (_, index) => at(k, index / parts));
  plate.cover([...edge(0), ...edge(1).reverse()]);
  for (let index = 0; index <= fall; index += 1) {
    const k = index / fall;
    const line = edge(k).map(([x, y], spot) => [x + (random() - 0.5) * 0.008 * h * (spot > 1 ? 1 : 0), y] as Pt);
    plate.cut(line, (t) => weight * (index % 2 ? 1.1 : 0.7) * Math.min(1, 0.2 + 3 * Math.min(t, 1.02 - t)), index % 2 ? 'line' : 'shade');
  }
  /* it wells up at the top in three small arcs */
  for (const [dx, up] of [[-0.075, 0.09], [0.07, 0.1], [0, 0.15]] as const) {
    plate.cut(curve([[-0.012 * h, -0.84 * h], [(-0.012 + dx * 0.55) * h, (-0.86 - up) * h], [(-0.012 + dx * 1.25) * h, -0.8 * h]], false, 7), weight * 1.2);
  }
  return plate;
}

/* ---------- the pull of the stone ---------- */

/** Short chains of filings stand normal to each facet and fan out at its ends. */
export function filings(h: number, weight: number): Plate {
  const plate = new Plate();
  const random = chance(43);
  for (const flank of [LEFT_EDGE.slice(3, 10), RIGHT_EDGE.slice(4, 10)]) {
    for (let i = 1; i < flank.length; i += 1) {
      const [a, b] = place([flank[i - 1], flank[i]], 0, 0, 0.86 * h, h);
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const rows = Math.max(3, Math.round(Math.hypot(dx, dy) / (2.8 * weight)));
      for (let j = 0; j < rows; j += 1) {
        const t = (j + 0.5) / rows;
        const [x, y] = mixPt(a, b, t);
        const angle = Math.atan2(-dx, dy) + (t - 0.5) * 0.54 + (random() - 0.5) * 0.12;
        const length = h * (0.045 + random() * 0.066) * (j % 2 ? 0.74 : 1);
        const dir: Pt = [Math.cos(angle), Math.sin(angle)];
        const at = (d: number): Pt => [x + d * dir[0], y + d * dir[1]];
        const start = weight * 1.2;
        plate.cut([at(start), at(start + length * 0.45), at(start + length)], (s) => weight * (1.45 - s));
        if (random() < 0.46) plate.cut([at(length + 2.6 * weight), at(length + 4.3 * weight)], () => weight * 0.86);
      }
    }
  }
  return plate;
}

/* The point that touches the stone is the origin of each piece. */
const IRON = {
  nail: {
    outline: 'M0 0L9 -1L31 -2.1L34 -2.9L34 -5.5L37 -6L40 -3L40 3L38 5.5L34 5L34 2.7L30 2.1L11 1.1Z',
    cuts: 'M6 0L34 0.4M34 -3V3M37 -5.6L38 -2L37.4 3.6L35 5M24 0L26 1.7M27 0L29 1.9M30 0L32 2.1M36 -4L37 1',
  },
  ring: {
    outline: 'M0 0A19.5 20 0 1 0 39 0A19.5 20 0 1 0 0 0ZM6 -1A14 13.8 0 1 1 34 -1A14 13.8 0 1 1 6 -1Z',
    cuts: 'M3 3A17 17 0 0 1 27 -15M8 8Q21 25 35 7M12 13L15 19M16 15L19 20M21 15L24 19M25 14L28 18M29 12L32 15',
  },
  arrowhead: {
    outline: 'M0 0Q12 -7 30 -11L24 -4L28 -2L39 -2L40 2L28 2L24 4L30 11Q12 7 0 0Z',
    cuts: 'M1 0H39M25 -4L6 0L25 4M10 -3L26 -10M9 2L14 6M13 2L18 7M17 3L23 9M21 4L27 10M29 -2V2M32 -2V2M35 -2V2',
  },
};

const PIECES = [
  { kind: 'nail', x: -0.33, y: -0.86, angle: 216, length: 0.37 },
  { kind: 'ring', x: 0.305, y: -0.79, angle: -18, length: 0.25 },
  { kind: 'nail', x: -0.52, y: -0.48, angle: 183, length: 0.355 },
  { kind: 'arrowhead', x: 0.51, y: -0.47, angle: -9, length: 0.405, period: 7 },
  { kind: 'nail', x: -0.425, y: -0.68, angle: 200, length: 0.31, period: 9.5 },
] as const;

/** The arrowhead and the short nail linger between successive pulls. */
export function drawIron(layer: Layer, cx: number, foot: number, h: number, elapsed: number, still: boolean): void {
  layer.begin();
  PIECES.forEach((piece, index) => {
    const { kind, x, y, angle, length } = piece;
    const time = Math.max(0, elapsed - index * 0.24);
    const repeating = 'period' in piece;
    const age = repeating ? time % piece.period : time;
    const flight = repeating && time >= piece.period ? 2.65 : 0.84;
    const left = still ? 0 : 1 - clamp(age / flight) ** 2;
    const opacity = still ? 1 : smooth(0, 0.19, age) * (repeating ? smooth(piece.period, piece.period - 0.65, age) : 1);
    const dx = x + left * (kind === 'ring' ? 0.11 : x > 0 ? 0.58 : -0.23);
    const dy = y - left * (kind === 'ring' ? 0.36 : 0.055);
    const transform = `translate(${cx + dx * h} ${foot + dy * h}) rotate(${angle + left * (x > 0 ? 12 : -15)}) scale(${h * length / 40})`;
    const { outline, cuts } = IRON[kind];
    const stroke = Math.max(0.8, 0.009 * h) * 40 / (h * length);
    const common = { transform, opacity, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' };
    layer.shape(`back-${index}`, 'path', { ...common, d: outline, stroke: BLACK, fill: BLACK, 'fill-rule': 'evenodd', 'stroke-width': stroke * 3 });
    layer.shape(`piece-${index}`, 'path', { ...common, d: outline, stroke: INK, fill: 'none', 'stroke-width': stroke, 'data-iron': kind });
    layer.shape(`cut-${index}`, 'path', { ...common, d: cuts, stroke: INK, fill: 'none', 'stroke-width': stroke * 0.66 });
  });
  layer.end();
}

/* ---------- the four senses ---------- */

export type Sense = 'eye' | 'ear' | 'nose' | 'mouth';

/** One of the four gates: a ring of stones with a sense in it, as in the old drawing books. */
export function gate(kind: Sense, r: number, weight: number): Plate {
  const plate = new Plate();
  const fine = r > 30;
  const disc = ellipse(0, 0, 1.2 * r, 1.2 * r, 0, 0, TAU, 60).slice(0, -1);
  plate.form(disc, weight * 0.9, weight * 2);
  const stones = fine ? 20 : 12;
  for (let index = 0; index < stones; index += 1) {
    const angle = (TAU * (index + 0.5)) / stones;
    plate.cut([[Math.cos(angle) * 1.02 * r, Math.sin(angle) * 1.02 * r], [Math.cos(angle) * 1.18 * r, Math.sin(angle) * 1.18 * r]], weight * 0.9);
  }
  plate.contour(ellipse(0, 0, 1.02 * r, 1.02 * r, 0, 0, TAU, 60).slice(0, -1), weight * 1.4, weight * 0.8);
  const put = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [x * r, y * r] as Pt);
  const line = (points: readonly Pt[], width: number, ink: 'line' | 'shade' = 'line'): void => void plate.cut(curve(put(points), false, 9), weight * width, ink);
  if (kind === 'eye') eye(plate, r, weight, fine, put, line);
  else if (kind === 'ear') ear(plate, r, weight, fine, put, line);
  else if (kind === 'nose') nose(plate, r, weight, fine, put, line);
  else mouth(plate, r, weight, fine, put);
  return plate;
}

type Put = (points: readonly Pt[]) => Pt[];
type Line = (points: readonly Pt[], width: number, ink?: 'line' | 'shade') => void;

function eye(plate: Plate, r: number, weight: number, fine: boolean, put: Put, line: Line): void {
  const upper = curve(put([[-0.8, 0.12], [-0.5, -0.17], [-0.05, -0.31], [0.42, -0.2], [0.8, 0.16]]), false, 9);
  const lower = curve(put([[0.8, 0.16], [0.45, 0.33], [0, 0.4], [-0.45, 0.32], [-0.8, 0.12]]), false, 9);
  const open = [...upper, ...lower];
  const [cx, cy, big] = [0, 0.02 * r, 0.335 * r];
  const rays = fine ? 40 : 18;
  for (let index = 0; index < rays; index += 1) {
    const angle = (TAU * index) / rays;
    const from = 0.44 * big;
    const to = big * (index % 2 ? 0.94 : 0.8);
    if (cy + Math.sin(angle) * to < -0.27 * r) continue;
    plate.cut([[cx + Math.cos(angle) * from, cy + Math.sin(angle) * from], [cx + Math.cos(angle) * to, cy + Math.sin(angle) * to]], weight * 0.8, index % 2 ? 'line' : 'shade');
  }
  const iris = ellipse(cx, cy, big, big, 0, -0.16 * Math.PI, 1.16 * Math.PI, 36);
  plate.cut(iris, weight * 1.5);
  plate.contour(ellipse(cx, cy, 0.42 * big, 0.42 * big, 0, 0, TAU, 24).slice(0, -1), weight * 1, weight * 1);
  plate.cut(ellipse(cx - 0.13 * big, cy - 0.15 * big, 0.12 * big, 0.12 * big, 0, 0, TAU, 10), () => weight * 1.3);
  if (fine) plate.hatch(open, 0.12, 3, weight * 0.5, { tone: (x) => Math.abs(x) / (0.8 * r) - 0.35, holes: [ellipse(cx, cy, big, big, 0, 0, TAU, 24)] });
  plate.cut(upper, (t) => weight * (1.2 + 1.9 * Math.sin(Math.PI * t)));
  plate.cut(lower, weight * 1.1);
  line([[-0.78, -0.08], [-0.48, -0.36], [-0.02, -0.48], [0.46, -0.36], [0.82, -0.02]], 1);
  line([[-0.5, 0.48], [0, 0.56], [0.5, 0.48]], 0.8, 'shade');
  const lashes = fine ? 13 : 7;
  for (let index = 1; index < lashes; index += 1) {
    const [x, y] = upper[Math.round((index / lashes) * (upper.length - 1))];
    const lean = (x / r) * 0.5;
    plate.cut([[x, y], [x + lean * 0.12 * r, y - 0.08 * r], [x + lean * 0.3 * r, y - 0.13 * r]], weight * 0.9);
  }
  const hairs = fine ? 24 : 11;
  for (let index = 0; index < hairs; index += 1) {
    const t = index / (hairs - 1);
    const x = lerp(-0.8, 0.78, t);
    const y = -0.56 - 0.2 * Math.sin(Math.PI * (t * 0.8 + 0.12));
    plate.cut(put([[x, y + 0.07], [x + 0.07, y], [x + 0.18, y - 0.015]]), weight * 1.25);
  }
}

function ear(plate: Plate, r: number, weight: number, fine: boolean, put: Put, line: Line): void {
  const outer = curve(put([[-0.32, 0.02], [-0.42, -0.42], [-0.2, -0.78], [0.2, -0.82], [0.48, -0.54], [0.46, -0.1], [0.26, 0.24], [0.14, 0.6], [-0.1, 0.8], [-0.28, 0.62], [-0.3, 0.34]]), true, 8);
  plate.cover(outer);
  if (fine) plate.hatch(outer, 0.75, 2.8, weight * 0.55, { tone: (x, y) => 0.2 + (x * 0.7 + y * 0.35) / (0.6 * r) });
  const shell = curve(put([[-0.24, 0.06], [-0.2, -0.24], [0.02, -0.36], [0.2, -0.2], [0.16, 0.08], [0.0, 0.28], [-0.16, 0.26]]), true, 8);
  plate.cover(shell);
  plate.hatch(shell, 1.0, fine ? 2.5 : 3, weight * 0.75, { tone: (x, y) => 0.45 + (y - x * 0.6) / (0.5 * r) });
  plate.contour(outer, weight * 1.2, weight * 2.2);
  line([[-0.26, -0.12], [-0.28, -0.4], [-0.12, -0.63], [0.18, -0.66], [0.34, -0.44], [0.31, -0.1], [0.14, 0.2]], 1.3);
  line([[-0.02, -0.52], [0.1, -0.38], [0.24, -0.3]], 1);
  line([[0.16, -0.54], [0.2, -0.4], [0.24, -0.18], [0.17, 0.08], [0.04, 0.27]], 1.2);
  plate.contour(shell, weight * 1.5, weight * 0.8);
  line([[-0.32, 0.02], [-0.2, 0.04], [-0.14, 0.14], [-0.22, 0.25], [-0.3, 0.34]], 1.5);
  line([[-0.02, 0.36], [0.02, 0.5], [-0.06, 0.64]], 0.8, 'shade');
}

function nose(plate: Plate, r: number, weight: number, fine: boolean, put: Put, line: Line): void {
  /* from the front, a little from below, light from the left */
  const rows = fine ? 15 : 8;
  for (let row = 0; row < rows; row += 1) {
    const t = row / (rows - 1);
    const y = lerp(-0.78, 0.34, t);
    const near = lerp(0.12, 0.2, t ** 2);
    line([[near, y], [near + 0.08, y + 0.07], [lerp(0.24, 0.5, t ** 1.6), y + 0.17]], row % 2 ? 0.95 : 0.7, row % 2 ? 'line' : 'shade');
  }
  line([[-0.44, -0.72], [-0.2, -0.66], [-0.14, -0.4], [-0.16, -0.1], [-0.24, 0.14]], 1.2);
  line([[0.46, -0.74], [0.26, -0.68], [0.17, -0.42]], 1.4);
  const wing = (way: number): Pt[] => [[0.24 * way, 0.14], [0.46 * way, 0.24], [0.54 * way, 0.44], [0.4 * way, 0.56], [0.28 * way, 0.5]];
  line(wing(-1), 1.3);
  line(wing(1), 2.1);
  line([[-0.28, 0.5], [-0.14, 0.6], [0, 0.66], [0.14, 0.6], [0.28, 0.5]], 1.8);
  line([[-0.2, 0.26], [-0.12, 0.4], [0, 0.44], [0.13, 0.4], [0.2, 0.26]], 0.7, 'shade');
  for (const way of [-1, 1]) {
    const hole = curve(put([[0.14 * way, 0.5], [0.26 * way, 0.4], [0.4 * way, 0.45], [0.36 * way, 0.52], [0.24 * way, 0.53]]), true, 6);
    plate.hatch(hole, 0.2, 1.7, weight * 1.2);
    plate.contour(hole, weight * 1, weight * 1.2);
  }
  line([[-0.06, 0.7], [-0.1, 0.86]], 0.8, 'shade');
  line([[0.08, 0.7], [0.12, 0.86]], 0.9, 'shade');
}

function mouth(plate: Plate, r: number, weight: number, fine: boolean, put: Put): void {
  const top = curve(put([[-0.84, 0.02], [-0.46, -0.24], [-0.15, -0.36], [0, -0.28], [0.15, -0.36], [0.46, -0.24], [0.84, 0.02]]), false, 9);
  const upper = curve(put([[-0.84, 0.02], [-0.36, -0.07], [0, -0.02], [0.36, -0.07], [0.84, 0.02]]), false, 9);
  const lower = curve(put([[-0.84, 0.02], [-0.38, 0.13], [0, 0.17], [0.38, 0.13], [0.84, 0.02]]), false, 9);
  const base = curve(put([[-0.84, 0.02], [-0.46, 0.35], [0, 0.48], [0.46, 0.35], [0.84, 0.02]]), false, 9);
  const lip = (a: readonly Pt[], b: readonly Pt[], lift: number): void => {
    plate.cover([...a, ...[...b].reverse()]);
    const many = fine ? 26 : 13;
    const from = resample(a, many + 1);
    const to = resample(b, many + 1);
    for (let index = 1; index < many; index += 1) {
      const t = index / many;
      const start = lift + 0.16 * Math.abs(Math.sin(index * 2.3));
      const p = mixPt(from[index], to[index], start);
      const q = mixPt(from[index], to[index], 0.97);
      plate.cut([p, [(p[0] + q[0]) / 2 + (t - 0.5) * 0.05 * r, (p[1] + q[1]) / 2], q], weight * (index % 2 ? 1 : 0.7), index % 2 ? 'line' : 'shade');
    }
  };
  lip(top, upper, 0.16);
  lip(base, lower, 0.08);
  plate.cut(top, weight * 1.3);
  plate.cut(base, weight * 2.1);
  plate.cut(upper, weight * 2);
  plate.cut(lower, weight * 1.4);
  plate.cut(curve(put([[-0.08, -0.62], [-0.1, -0.44]])), weight * 0.8, 'shade');
  plate.cut(curve(put([[0.08, -0.62], [0.1, -0.44]])), weight * 0.9, 'shade');
  plate.cut(curve(put([[-0.3, 0.64], [0, 0.7], [0.3, 0.64]])), weight * 0.9, 'shade');
}

/* ---------- the Father in not-knowing ---------- */

/**
 * A sleeping face whose hair and beard run out into the ocean. The face stands
 * on (0, 0) with half its width as measure; `flow` gives a place on the ring of
 * water: the angle from the top, to the right positive, and the distance from
 * the garden (0) to the edge of the map (1).
 */
export function father(size: number, weight: number, flow: (angle: number, out: number) => Pt): Plate {
  const plate = new Plate();
  const s = size;
  const fine = s > 26;
  const put = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [x * s, y * s] as Pt);
  const line = (points: readonly Pt[], width: number, ink: 'line' | 'shade' = 'line'): void => void plate.cut(curve(put(points), false, 9), weight * width, ink);
  for (const way of [-1, 1]) {
    const flip = (points: readonly Pt[]): Pt[] => put(points.map(([x, y]) => [x * way, y] as Pt));
    const run = (outs: readonly number[], to: number): Pt[] => outs.map((out, index) => flow(way * lerp(0.42, to, index / (outs.length - 1)), out));
    /* locks of hair, from the outermost to the one along the cheek; each runs out as a wave of the sea */
    const locks: [Pt[], Pt[], number, readonly number[], readonly number[]][] = [
      [[[0.02, -1.36], [0.7, -1.4], [1.25, -0.92]], [[0.02, -1.24], [0.62, -1.18], [1.1, -0.66]], 1.72, [0.93, 0.86, 0.95, 0.88, 0.96], [0.8, 0.7, 0.8, 0.76, 0.92]],
      [[[0.02, -1.24], [0.62, -1.18], [1.1, -0.66]], [[0.02, -1.13], [0.55, -1.0], [0.98, -0.36]], 1.34, [0.76, 0.66, 0.74, 0.62, 0.72], [0.6, 0.48, 0.56, 0.5, 0.68]],
      [[[0.02, -1.13], [0.55, -1.0], [0.98, -0.36]], [[0.03, -1.03], [0.46, -0.86], [0.9, -0.1]], 1.02, [0.57, 0.45, 0.5, 0.36], [0.4, 0.27, 0.34, 0.32]],
    ];
    for (const [from, to, reach, high, low] of locks) {
      bundle(plate, [...flip(from), ...run(high, reach)], [...flip(to), ...run(low, reach)], fine ? 8 : 5, weight * 0.95, { parts: 64, taper: 0.05 });
    }
  }
  /* the face */
  const face = curve(put([[0, -1.06], [0.5, -0.92], [0.84, -0.42], [0.86, 0.12], [0.68, 0.62], [0.3, 0.96], [-0.3, 0.96], [-0.68, 0.62], [-0.86, 0.12], [-0.84, -0.42], [-0.5, -0.92]]), true, 8);
  plate.cover(face);
  if (fine) plate.hatch(face, 0.22, 2.9, weight * 0.55, { tone: (x, y) => ((x * 0.75 + y * 0.25) / s - 0.2) * 1.2 });
  plate.contour(face, weight * 0.9, weight * 1.5);
  for (const way of [-1, 1]) {
    const flip = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [x * way, y] as Pt);
    /* closed lids: the round of the eye above, the line of the lashes below */
    line(flip([[0.15, 0.0], [0.27, 0.115], [0.45, 0.15], [0.62, 0.1], [0.74, -0.02]]), 2.3);
    line(flip([[0.15, -0.05], [0.28, -0.17], [0.46, -0.2], [0.63, -0.14], [0.75, -0.03]]), 1.1);
    line(flip([[0.24, 0.26], [0.45, 0.31], [0.64, 0.23]]), 0.8, 'shade');
    if (fine) for (let lash = 0; lash < 6; lash += 1) line(flip([[0.26 + lash * 0.075, 0.12 + 0.028 * Math.sin((lash / 5) * Math.PI)], [0.27 + lash * 0.088, 0.215 + 0.03 * Math.sin((lash / 5) * Math.PI)]]), 0.9);
    const brow = fine ? 9 : 5;
    for (let hair = 0; hair < brow; hair += 1) {
      const t = hair / (brow - 1);
      line(flip([[0.12 + t * 0.56, -0.28 - 0.12 * Math.sin(t * 2.6)], [0.2 + t * 0.6, -0.4 - 0.1 * Math.sin(t * 2.4)], [0.34 + t * 0.56, -0.41 + 0.05 * t]]), 1.2);
    }
    line(flip([[0.11, -0.24], [0.085, 0.1], [0.1, 0.32]]), way > 0 ? 1.5 : 0.8);
    line(flip([[0.1, 0.32], [0.215, 0.38], [0.23, 0.48], [0.12, 0.53]]), way > 0 ? 1.7 : 1.1);
  }
  line([[-0.12, 0.53], [0, 0.585], [0.12, 0.53]], 1.5);
  line([[-0.4, -0.66], [0, -0.72], [0.4, -0.66]], 0.8, 'shade');
  line([[-0.32, -0.54], [0, -0.59], [0.32, -0.54]], 0.7, 'shade');
  /* moustache and beard, parted in the middle, flow away along the wall of the garden */
  for (const way of [-1, 1]) {
    const flip = (points: readonly Pt[]): Pt[] => put(points.map(([x, y]) => [x * way, y] as Pt));
    const run = (outs: readonly number[], to: number): Pt[] => outs.map((out, index) => flow(way * lerp(0.36, to, index / (outs.length - 1)), out));
    bundle(plate, [...flip([[0.8, 0.28], [0.98, 0.56]]), ...run([0.3, 0.18, 0.27, 0.16], 0.98)], [...flip([[0.05, 0.92], [0.34, 1.16]]), ...run([0.05, 0.06, 0.1, 0.12], 0.98)], fine ? 9 : 5, weight * 0.95, { parts: 60, taper: 0.05 });
    bundle(plate, flip([[0.03, 0.62], [0.3, 0.62], [0.62, 0.74], [0.96, 0.62], [1.22, 0.72]]), flip([[0.03, 0.74], [0.28, 0.84], [0.62, 0.96], [0.98, 0.78], [1.22, 0.72]]), fine ? 6 : 3, weight * 0.95, { taper: 0.1 });
  }
  return plate;
}

/** The Greek letter iota as one stroke of the pen, standing on y = 0. */
export function iota(h: number, weight: number): Plate {
  const plate = new Plate();
  const stroke = curve(place([[0, -1], [0, -0.46], [0, -0.15], [0.028, -0.044], [0.095, 0], [0.21, -0.03]], 0, 0, h));
  const width = Math.max(2.4 * weight, h * 0.096);
  plate.cut(stroke, (t) => width * (1 - 0.68 * smooth(0.52, 1, t)));
  return plate;
}
