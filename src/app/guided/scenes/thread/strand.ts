/*
 * The thread itself. A strand is a row of places. To change its shape it is
 * never blended from one figure into another: it runs. It is pulled off the
 * old figure at one end, flies across in a loose span and is laid round the
 * new one, so that it stays one unbroken line at every moment.
 */

import { clamp, lerp, place, smooth } from './engrave';
import type { Pt } from './engrave';
import { FIGURES, lineOf } from './figures';
import type { FigureName, Line } from './figures';

export type { Line };

export interface Strand {
  x: Float32Array;
  y: Float32Array;
  /** Strength of the thread at each place. */
  w: Float32Array;
  /** Share of the strand, counted from its beginning, that lies behind the people. */
  behind: number;
}

/** A figure of thread, put on its place in the picture. */
export function figure(name: FigureName, x: number, y: number, size: number, options: { mirror?: boolean; back?: boolean; lean?: number } = {}): Line {
  const { points, weights } = lineOf(FIGURES[name]);
  const { lean = 0 } = options;
  const bent = points.map(([px, py]) => [px + lean * Math.max(0, -py / 7.9) ** 1.4, py] as Pt);
  const placed = place(bent, x, y, options.mirror ? -size : size, size);
  return options.back ? { points: placed.reverse(), weights: [...weights].reverse() } : { points: placed, weights };
}

/** A run between two figures. */
export const run = (points: Pt[], strength = 0.9): Line => ({ points, weights: points.map(() => strength) });

/** Lets a line leave its figure at the place nearest to `spot`, run along `path` and come back. */
export function detour(line: Line, spot: Pt, path: readonly Pt[], strength = 1): Line {
  let best = 0;
  let near = Infinity;
  line.points.forEach(([x, y], index) => {
    const far = Math.hypot(x - spot[0], y - spot[1]);
    if (far < near) [best, near] = [index, far];
  });
  return {
    points: [...line.points.slice(0, best + 1), ...path, ...line.points.slice(best)],
    weights: [...line.weights.slice(0, best + 1), ...path.map(() => strength), ...line.weights.slice(best)],
  };
}

/** One strand out of several runs that follow one another. Places are spread so that small forms get as many as large ones. */
export function weave(parts: readonly Line[], count: number, behind = 1): Strand {
  const points = parts.flatMap((part) => part.points);
  const weights = parts.flatMap((part) => part.weights);
  const strand: Strand = { x: new Float32Array(count), y: new Float32Array(count), w: new Float32Array(count), behind };
  for (let index = 0; index < count; index += 1) {
    const at = (index / (count - 1)) * (points.length - 1);
    const low = Math.min(points.length - 2, Math.floor(at));
    const k = at - low;
    strand.x[index] = lerp(points[low][0], points[low + 1][0], k);
    strand.y[index] = lerp(points[low][1], points[low + 1][1], k);
    strand.w[index] = lerp(weights[low], weights[low + 1], k);
  }
  return strand;
}

/** Share of a strand that its first runs take. */
export function shareOf(parts: readonly Line[], first: number): number {
  const sizes = parts.map((part) => part.points.length);
  const sum = (list: readonly number[]): number => list.reduce((total, size) => total + size, 0);
  return sum(sizes.slice(0, first)) / sum(sizes);
}

export const copyOf = ({ x, y, w, behind }: Strand): Strand => ({ x: x.slice(), y: y.slice(), w: w.slice(), behind });

/** Part of the strand that is in the air at the same time. */
const SPAN = 0.2;

/**
 * The strand between two shapes. With `from` and `to` only that part of it
 * runs; the rest lies the same in both. The loose span swings upward by `lift`.
 */
export function running(a: Strand, b: Strand, t: number, out: Strand, options: { from?: number; to?: number; lift?: number } = {}): void {
  const { from = 0, to = 1, lift = 0 } = options;
  const count = out.x.length;
  const front = t * (1 + SPAN);
  for (let index = 0; index < count; index += 1) {
    const u = clamp((index / (count - 1) - from) / (to - from || 1));
    const k = smooth(0, 1, (front - u) / SPAN);
    const dx = b.x[index] - a.x[index];
    const dy = b.y[index] - a.y[index];
    const air = k > 0 && k < 1 ? Math.sin(Math.PI * k) : 0;
    const far = Math.min(1, Math.hypot(dx, dy) / 60);
    out.x[index] = a.x[index] + dx * k + air * far * lift * 0.16 * Math.sin(u * 60 + t * 9);
    out.y[index] = a.y[index] + dy * k - air * far * lift * (0.8 + 0.2 * Math.sin(u * 47 + t * 7));
    out.w[index] = lerp(a.w[index], b.w[index], k);
  }
  out.behind = t < 0.5 ? a.behind : b.behind;
}

/** The strand while it is drawn out of its beginning, up to the share t of its length. */
export function drawn(goal: Strand, t: number, out: Strand): void {
  const count = out.x.length;
  const end = clamp(t) * (count - 1);
  const low = Math.min(count - 2, Math.floor(end));
  const k = end - low;
  const tip: Pt = [lerp(goal.x[low], goal.x[low + 1], k), lerp(goal.y[low], goal.y[low + 1], k)];
  for (let index = 0; index < count; index += 1) {
    const done = index <= end;
    out.x[index] = done ? goal.x[index] : tip[0];
    out.y[index] = done ? goal.y[index] : tip[1];
    out.w[index] = done ? goal.w[index] : 0;
  }
  out.behind = goal.behind;
}

/** Places that are drawn with one width. Short pieces keep every stroke small, which is quick to draw. */
const PIECE = 14;

/** A spun thread is never quite even. */
const uneven = (index: number): number => 1 + 0.15 * Math.sin(index * 0.021) + 0.11 * Math.sin(index * 0.053 + 1);

/** Lays the strand between two shares of its length. `extra` widens it, for the dark edge that lifts it off what lies behind. */
export function lay(ctx: CanvasRenderingContext2D, { x, y, w }: Strand, wide: number, from = 0, to = 1, extra = 0): void {
  const last = Math.min(x.length - 1, Math.ceil(to * (x.length - 1)));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let first = Math.max(0, Math.floor(from * (x.length - 1))); first < last; first += PIECE) {
    const end = Math.min(last, first + PIECE);
    const middle = (first + end) >> 1;
    if (w[middle] < 0.02) continue;
    ctx.lineWidth = wide * w[middle] * uneven(middle) + extra;
    ctx.beginPath();
    ctx.moveTo(x[first], y[first]);
    for (let index = first + 1; index <= end; index += 1) ctx.lineTo(x[index], y[index]);
    ctx.stroke();
  }
}
