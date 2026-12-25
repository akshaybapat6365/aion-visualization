/*
 * The double pyramid as a solid body: two tips, four corners between them,
 * eight facets. It is turned, lit and hatched anew for every frame, so that
 * the lines wander over the facets while the body turns.
 */

import { clamp, lerp, smooth } from './engrave';
import type { Pt } from './engrave';

/** What the crystal is made of: each kind has its own hatching. */
export type Kind = 'clear' | 'dark' | 'water' | 'stone';
export const KINDS: readonly Kind[] = ['clear', 'dark', 'water', 'stone'];

export interface Solid {
  kind: Kind;
  /** Upper and lower tip in the picture. */
  from: Pt;
  to: Pt;
  /** Distance of the corners from the axis. */
  radius: number;
  /** Turn round its own axis, in radians. */
  yaw: number;
  /** Sine of the angle under which one looks down on it. */
  tilt: number;
  weight: number;
}

export interface Corner {
  at: Pt;
  /** Distance toward the eye, from -1 (behind) to 1 (in front). */
  near: number;
  /** Size of things that stand there. */
  scale: number;
}

export interface Colors {
  line: string;
  shade: string;
  hidden: string;
  accent: string;
}

/** Light falls from the upper left and a little from the front. */
const LIGHT: readonly [number, number, number] = [-0.5, -0.66, 0.56];
const DEPTH = 5.2;
const QUARTER = Math.PI / 2;

interface Axes {
  middle: Pt;
  /** Across the axis and along it, both in the picture. */
  side: Pt;
  along: Pt;
  half: number;
}

function axesOf(solid: Solid): Axes {
  const [ax, ay] = solid.from;
  const [bx, by] = solid.to;
  const span = Math.hypot(bx - ax, by - ay) || 1e-6;
  const along: Pt = [(bx - ax) / span, (by - ay) / span];
  return { middle: [(ax + bx) / 2, (ay + by) / 2], side: [along[1], -along[0]], along, half: span / 2 };
}

/** A place at the height of the corners, `reach` times as far out as they are. */
export function cornerOf(solid: Solid, index: number, reach = 1): Corner {
  const { middle, side, along } = axesOf(solid);
  const angle = solid.yaw + index * QUARTER;
  const across = Math.sin(angle) * solid.radius * reach;
  const toward = Math.cos(angle) * solid.radius * reach;
  const scale = 1 / (1 - Math.cos(angle) / DEPTH);
  const down = toward * solid.tilt;
  return {
    at: [middle[0] + (side[0] * across + along[0] * down) * scale, middle[1] + (side[1] * across + along[1] * down) * scale],
    near: Math.cos(angle),
    scale,
  };
}

/** Collects thin wedges, which is how a burin line looks from close by. */
export class Burin {
  private path: Path2D | null = null;

  constructor(private readonly ctx: CanvasRenderingContext2D) {}

  /** A straight cut whose width runs from w0 to w1. */
  wedge(ax: number, ay: number, bx: number, by: number, w0: number, w1: number): void {
    const dx = bx - ax;
    const dy = by - ay;
    const span = Math.hypot(dx, dy);
    if (span < 0.6 || (w0 < 0.05 && w1 < 0.05)) return;
    this.path ??= new Path2D();
    const nx = -dy / span / 2;
    const ny = dx / span / 2;
    this.path.moveTo(ax + nx * w0, ay + ny * w0);
    this.path.lineTo(bx + nx * w1, by + ny * w1);
    this.path.lineTo(bx - nx * w1, by - ny * w1);
    this.path.lineTo(ax - nx * w0, ay - ny * w0);
    this.path.closePath();
  }

  ink(color: string): void {
    if (!this.path) return;
    this.ctx.fillStyle = color;
    this.ctx.fill(this.path);
    this.path = null;
  }
}

/** Neighbouring lines wait for different degrees of dark, so they close up where a facet turns away from the light. */
const WAIT: readonly number[] = [0.1, 0.56, 0.3, 0.74];

interface Facet {
  tip: Pt;
  a: Pt;
  b: Pt;
  tone: number;
  upper: boolean;
  seen: boolean;
}

function facetsOf(solid: Solid): { corners: Corner[]; facets: Facet[] } {
  const { side, along, half } = axesOf(solid);
  const corners = [0, 1, 2, 3].map((index) => cornerOf(solid, index));
  const flat = solid.radius / Math.SQRT2;
  const size = Math.hypot(half, flat) || 1;
  const cos = Math.sqrt(1 - solid.tilt * solid.tilt);
  const facets: Facet[] = [];
  for (const upper of [true, false]) {
    const tip = upper ? solid.from : solid.to;
    for (let index = 0; index < 4; index += 1) {
      const a = corners[index].at;
      const b = corners[(index + 1) % 4].at;
      const turn = (a[0] - tip[0]) * (b[1] - tip[1]) - (a[1] - tip[1]) * (b[0] - tip[0]);
      const angle = solid.yaw + (index + 0.5) * QUARTER;
      const out = half / size;
      const up = ((upper ? -1 : 1) * flat) / size;
      const across = Math.sin(angle) * out;
      const toward = Math.cos(angle) * out;
      /* the normal of the facet, turned into the picture */
      const down = toward * solid.tilt + up * cos;
      const light = (side[0] * across + along[0] * down) * LIGHT[0] + (side[1] * across + along[1] * down) * LIGHT[1] + (toward * cos - up * solid.tilt) * LIGHT[2];
      facets.push({ tip, a, b, upper, seen: upper ? turn < 0 : turn > 0, tone: clamp((0.74 - light) / 1.3) });
    }
  }
  return { corners, facets };
}

/** Moves the corners of a facet inward, so that its hatching stops short of the edges. */
function inset(facet: Facet, by: number): [Pt, Pt, Pt] | null {
  const { tip, a, b } = facet;
  const area = Math.abs((a[0] - tip[0]) * (b[1] - tip[1]) - (a[1] - tip[1]) * (b[0] - tip[0])) / 2;
  const la = Math.hypot(a[0] - b[0], a[1] - b[1]);
  const lb = Math.hypot(b[0] - tip[0], b[1] - tip[1]);
  const lc = Math.hypot(tip[0] - a[0], tip[1] - a[1]);
  const around = la + lb + lc;
  const inner = (2 * area) / (around || 1);
  if (inner < by * 1.15) return null;
  /* the centre of the inscribed circle keeps the margin even on all three sides */
  const cx = (tip[0] * la + a[0] * lb + b[0] * lc) / around;
  const cy = (tip[1] * la + a[1] * lb + b[1] * lc) / around;
  const k = 1 - by / inner;
  const move = ([x, y]: Pt): Pt => [cx + (x - cx) * k, cy + (y - cy) * k];
  return [move(tip), move(a), move(b)];
}

/** Lines that run from the base of a facet to its tip and grow finer on the way. */
function fan(burin: Burin, [tip, a, b]: readonly Pt[], gap: number, width: number, tone: (across: number) => number): void {
  const wide = Math.hypot(a[0] - b[0], a[1] - b[1]);
  const rows = Math.max(2, Math.round(wide / gap));
  for (let row = 0; row <= rows; row += 1) {
    const t = rows ? row / rows : 0;
    const strong = clamp((tone(t) - WAIT[row % 4]) * 2.6 + 0.12);
    if (strong <= 0.06) continue;
    const reach = row % 8 === 0 ? 0.985 : row % 4 === 0 ? 0.9 : row % 2 === 0 ? 0.74 : 0.5;
    const x = lerp(a[0], b[0], t);
    const y = lerp(a[1], b[1], t);
    const w = width * lerp(0.5, 1.15, strong);
    burin.wedge(x, y, lerp(x, tip[0], reach), lerp(y, tip[1], reach), w, w * 0.22);
  }
}

/** Lines parallel to the base of a facet. */
function level(burin: Burin, [tip, a, b]: readonly Pt[], gap: number, width: number, tone: (up: number) => number, lean: number, wave = 0, phase = 0, torn = 0): void {
  const mx = (a[0] + b[0]) / 2;
  const my = (a[1] + b[1]) / 2;
  const tall = Math.hypot(mx - tip[0], my - tip[1]);
  const rows = Math.max(2, Math.round(tall / gap));
  for (let row = 1; row <= rows; row += 1) {
    const t = row / rows;
    const strong = clamp((tone(1 - t) - WAIT[row % 4]) * 2.6 + 0.12);
    if (strong <= 0.06) continue;
    const w = width * lerp(0.5, 1.15, strong);
    const ax = lerp(tip[0], a[0], t);
    const ay = lerp(tip[1], a[1], t);
    const bx = lerp(tip[0], b[0], t);
    const by = lerp(tip[1], b[1], t);
    const w0 = w * (lean > 0 ? 1 : 0.24);
    const w1 = w * (lean > 0 ? 0.24 : 1);
    if (!wave && !torn) {
      burin.wedge(ax, ay, bx, by, w0, w1);
      continue;
    }
    const long = Math.hypot(bx - ax, by - ay);
    const parts = Math.max(2, Math.min(16, Math.round(long / 9)));
    let px = ax;
    let py = ay;
    for (let part = 1; part <= parts; part += 1) {
      const k = part / parts;
      const swing = wave * Math.sin(k * long * 0.11 + row * 1.7 + phase) * Math.sin(Math.PI * k);
      const x = lerp(ax, bx, k) + ((tip[0] - mx) / tall) * swing;
      const y = lerp(ay, by, k) + ((tip[1] - my) / tall) * swing;
      /* stone: the lines are broken, never at the same place */
      if (!torn || Math.sin(row * 12.99 + part * 78.23) > torn) burin.wedge(px, py, x, y, lerp(w0, w1, (part - 1) / parts), lerp(w0, w1, k));
      px = x;
      py = y;
    }
  }
}

export interface Finish {
  /** Strength of the four upper edges in the accent colour, 0 to 1. */
  crown?: number;
  /** All edges in the accent colour. */
  lit?: number;
  /** Phase of the water in the water crystal. */
  phase?: number;
  /** Strength of the black that lets things behind the crystal shine through only faintly. */
  glass?: number;
}

/** Path round the whole body. */
export function silhouette(solid: Solid, corners: readonly Corner[]): Pt[] {
  const { side, middle } = axesOf(solid);
  const off = ([x, y]: Pt): number => (x - middle[0]) * side[0] + (y - middle[1]) * side[1];
  const sorted = [...corners].sort((p, q) => off(p.at) - off(q.at));
  return [solid.from, sorted[3].at, solid.to, sorted[0].at];
}

export function drawSolid(ctx: CanvasRenderingContext2D, solid: Solid, colors: Colors, finish: Finish = {}): void {
  const { corners, facets } = facetsOf(solid);
  const { half } = axesOf(solid);
  if (half < 3) return;
  const { weight, kind } = solid;
  const { crown = 0, lit = 0, phase = 0, glass = 0.86 } = finish;
  const burin = new Burin(ctx);
  const big = smooth(60, 240, half);

  /* the dark glass of the body */
  const outline = silhouette(solid, corners);
  const before = ctx.globalAlpha;
  ctx.globalAlpha = before * glass;
  ctx.fillStyle = '#000';
  ctx.beginPath();
  outline.forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = before;

  /* the edges behind, seen through the body */
  const seenAt = (upper: boolean, index: number): boolean => facets[(upper ? 0 : 4) + (index % 4)].seen;
  const dash = (a: Pt, b: Pt): void => {
    const span = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const pace = lerp(5, 9, big);
    const parts = Math.max(1, Math.round(span / pace));
    for (let part = 0; part < parts; part += 1) {
      const t0 = (part + 0.2) / parts;
      const t1 = (part + 0.8) / parts;
      burin.wedge(lerp(a[0], b[0], t0), lerp(a[1], b[1], t0), lerp(a[0], b[0], t1), lerp(a[1], b[1], t1), weight * 0.8, weight * 0.8);
    }
  };
  for (let index = 0; index < 4; index += 1) {
    const back = (index + 3) % 4;
    if (!seenAt(true, index) && !seenAt(true, back)) dash(corners[index].at, solid.from);
    if (!seenAt(false, index) && !seenAt(false, back)) dash(corners[index].at, solid.to);
    if (!seenAt(true, index) && !seenAt(false, index)) dash(corners[index].at, corners[(index + 1) % 4].at);
  }
  burin.ink(colors.hidden);

  /* the facets */
  const margin = lerp(2.2, 6.5, big);
  const fine = weight * lerp(0.62, 0.8, big);
  const gap = lerp(2.7, 3.5, big);
  for (const facet of facets) {
    if (!facet.seen) continue;
    const inner = inset(facet, margin);
    if (!inner) continue;
    const { tone, upper } = facet;
    const lean = tone > 0.45 ? 1 : -1;
    if (kind === 'clear') {
      if (upper) {
        fan(burin, inner, gap * 0.9, fine, (t) => tone + 0.16 + 0.24 * (tone > 0.45 ? 1 - 2 * t : 2 * t - 1));
        /* the glass mirrors its own base: short bands that thin out upward */
        level(burin, inner, gap * 1.9, fine * 0.8, (up) => tone + 0.34 - 1.5 * up, -lean);
      } else level(burin, inner, gap * 0.92, fine, (up) => tone + 0.2 - 0.34 * (1 - up), lean);
    } else if (kind === 'dark') {
      fan(burin, inner, gap, fine, () => tone + 0.34);
      level(burin, inner, gap * 1.25, fine, (up) => tone + 0.3 * up, lean);
    } else if (kind === 'water') {
      level(burin, inner, gap * 1.2, fine * 1.1, (up) => tone + 0.22 - 0.12 * up, lean, lerp(0.9, 2.6, big), phase);
    } else {
      level(burin, inner, gap, fine * 1.2, (up) => tone + 0.26 - 0.1 * up, lean, 0, 0, tone > 0.5 ? -0.55 : -0.05);
      if (tone > 0.5) fan(burin, inner, gap * 2.2, fine, () => tone + 0.1);
    }
    /* a second line inside the edge: the ground bevel */
    if (big > 0.12) {
      const [t, a, b] = inner;
      const w = weight * 0.6 * big;
      burin.wedge(a[0], a[1], t[0], t[1], w, w * 0.5);
      burin.wedge(b[0], b[1], t[0], t[1], w, w * 0.5);
      burin.wedge(a[0], a[1], b[0], b[1], w, w);
    }
  }
  burin.ink(colors.shade);

  /* the edges in front: heavy where the body turns away from the light */
  const golden = new Burin(ctx);
  const edge = (a: Pt, b: Pt, one: Facet, two: Facet, gold: number): void => {
    if (!one.seen && !two.seen) return;
    const rim = one.seen !== two.seen;
    const tone = one.seen && two.seen ? (one.tone + two.tone) / 2 : one.seen ? one.tone : two.tone;
    const w = weight * (rim ? lerp(1.15, 2.5, smooth(0.3, 0.8, tone)) : lerp(1.1, 1.6, tone)) * lerp(0.86, 1.25, big);
    if (gold > 0.02) golden.wedge(a[0], a[1], b[0], b[1], Math.max(w, weight * 1.7) * gold, Math.max(w * 0.8, weight * 1.3) * gold);
    if (gold < 0.98) burin.wedge(a[0], a[1], b[0], b[1], w, w * 0.72);
  };
  for (let index = 0; index < 4; index += 1) {
    const back = (index + 3) % 4;
    edge(corners[index].at, solid.from, facets[index], facets[back], Math.max(crown, lit));
    edge(corners[index].at, solid.to, facets[4 + index], facets[4 + back], lit);
    edge(corners[index].at, corners[(index + 1) % 4].at, facets[index], facets[4 + index], lit);
  }
  burin.ink(colors.line);
  golden.ink(colors.accent);
}
