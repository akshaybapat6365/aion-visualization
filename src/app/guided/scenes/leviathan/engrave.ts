/*
 * Drawing tools in the manner of a copper engraving. Lines swell and taper,
 * a body is a spine with a width on each side, and every hatch follows that body.
 * All lengths are units of the stage; `u` is the length of one screen pixel in those units.
 */

import { BLACK } from '../../sceneKit';

export type Pt = readonly [x: number, y: number];

/** The part of a canvas path that these tools use. */
export interface Trace {
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  closePath(): void;
}

export const TAU = Math.PI * 2;

/** Direction in which the shadow side of every form lies: the light comes from the upper left. */
export const SHADOW: Pt = [0.6, 0.8];

export const clamp = (value: number, low = 0, high = 1): number => Math.min(high, Math.max(low, value));
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const mixPt = (a: Pt, b: Pt, t: number): Pt => [mix(a[0], b[0], t), mix(a[1], b[1], t)];

export function smooth(from: number, to: number, value: number): number {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
}

/** A fixed number from 0 to 1 for every seed, so that each picture is drawn the same way every time. */
export function chance(seed: number): number {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

/** A slow, irregular curve between -1 and 1. */
export function drift(x: number, seed = 0): number {
  const cell = Math.floor(x);
  const f = x - cell;
  const k = f * f * (3 - 2 * f);
  return mix(chance(cell * 1.31 + seed * 17.7), chance((cell + 1) * 1.31 + seed * 17.7), k) * 2 - 1;
}

/** Opaque colour of a line: a tint between black (0) and the full colour (1). */
export function tint(color: string, strength: number): string {
  const k = clamp(strength);
  const part = (at: number): number => Math.round(Number.parseInt(color.slice(at, at + 2), 16) * k);
  return `rgb(${part(1)},${part(3)},${part(5)})`;
}

/** A smooth curve through given values, read at any place from 0 to 1. */
export function profile(keys: readonly Pt[]): (t: number) => number {
  const last = keys.length - 1;
  const slope = keys.map((_, i) => {
    const a = keys[Math.max(0, i - 1)];
    const b = keys[Math.min(last, i + 1)];
    return (b[1] - a[1]) / (b[0] - a[0] || 1);
  });
  return (t) => {
    if (t <= keys[0][0]) return keys[0][1];
    if (t >= keys[last][0]) return keys[last][1];
    let i = 0;
    while (keys[i + 1][0] < t) i += 1;
    const [x0, y0] = keys[i];
    const [x1, y1] = keys[i + 1];
    const w = x1 - x0;
    const f = (t - x0) / w;
    const f2 = f * f;
    const f3 = f2 * f;
    return (2 * f3 - 3 * f2 + 1) * y0 + (f3 - 2 * f2 + f) * w * slope[i] + (3 * f2 - 2 * f3) * y1 + (f3 - f2) * w * slope[i + 1];
  };
}

/* ---------- curves ---------- */

export interface Line {
  x: Float64Array;
  y: Float64Array;
}

/** Points of a soft curve through the given points (centripetal Catmull-Rom). */
function soften(points: readonly Pt[], parts: number, closed: boolean): Pt[] {
  const n = points.length;
  const at = (i: number): Pt => (closed ? points[((i % n) + n) % n] : points[clamp(i, 0, n - 1)]);
  const out: Pt[] = [];
  const spans = closed ? n : n - 1;
  for (let i = 0; i < spans; i += 1) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const gap = (a: Pt, b: Pt): number => Math.max(1e-4, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])));
    const d1 = gap(p1, p2);
    const d0 = p0 === p1 ? d1 : gap(p0, p1);
    const d2 = p2 === p3 ? d1 : gap(p2, p3);
    const tangent = (axis: 0 | 1): [number, number] => [
      ((p1[axis] - p0[axis]) / d0 - (p2[axis] - p0[axis]) / (d0 + d1) + (p2[axis] - p1[axis]) / d1) * d1,
      ((p2[axis] - p1[axis]) / d1 - (p3[axis] - p1[axis]) / (d1 + d2) + (p3[axis] - p2[axis]) / d2) * d1,
    ];
    const tx = tangent(0);
    const ty = tangent(1);
    for (let k = 0; k < parts; k += 1) {
      const f = k / parts;
      const f2 = f * f;
      const f3 = f2 * f;
      const a = 2 * f3 - 3 * f2 + 1;
      const b = f3 - 2 * f2 + f;
      const c = 3 * f2 - 2 * f3;
      const d = f3 - f2;
      out.push([a * p1[0] + b * tx[0] + c * p2[0] + d * tx[1], a * p1[1] + b * ty[0] + c * p2[1] + d * ty[1]]);
    }
  }
  if (!closed) out.push(points[n - 1]);
  return out;
}

/** A soft curve through the points, given as `n` places at equal distances. */
export function curve(points: readonly Pt[], n: number): Line {
  const fine = soften(points, 14, false);
  const run = new Float64Array(fine.length);
  for (let i = 1; i < fine.length; i += 1) run[i] = run[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]);
  const total = run[fine.length - 1] || 1;
  const x = new Float64Array(n);
  const y = new Float64Array(n);
  let j = 0;
  for (let i = 0; i < n; i += 1) {
    const goal = (total * i) / (n - 1);
    while (j < fine.length - 2 && run[j + 1] < goal) j += 1;
    const f = clamp((goal - run[j]) / (run[j + 1] - run[j] || 1));
    x[i] = mix(fine[j][0], fine[j + 1][0], f);
    y[i] = mix(fine[j][1], fine[j + 1][1], f);
  }
  return { x, y };
}

/** A closed soft outline through the points. */
export function loop(points: readonly Pt[], parts = 7): Pt[] {
  return soften(points, parts, true);
}

const ROOM = 4096;
/** How far a line may stray from its true course, set by every new plate: a small part of one screen pixel. */
let stray = 0.1;

/**
 * Leaves out every point that lies on the way between its neighbours, in place as well as in width.
 * Returns how many points stay.
 */
function thin(x: Float64Array, y: Float64Array, w: Float64Array, n: number, loose: number): number {
  let kept = 1;
  let a = 0;
  for (let b = 2; b < n; b += 1) {
    const dx = x[b] - x[a];
    const dy = y[b] - y[a];
    const d = dx * dx + dy * dy;
    let direct = d > 1e-9 && b - a < 12;
    const long = Math.sqrt(d);
    for (let i = a + 1; direct && i < b; i += 1) {
      const qx = x[i] - x[a];
      const qy = y[i] - y[a];
      const t = (qx * dx + qy * dy) / d;
      const off = Math.abs(qx * dy - qy * dx) / long + Math.abs(w[i] - w[a] - (w[b] - w[a]) * t) / 2;
      direct = t >= 0 && t <= 1 && off < loose;
    }
    if (direct) continue;
    a = b - 1;
    x[kept] = x[a];
    y[kept] = y[a];
    w[kept] = w[a];
    kept += 1;
  }
  x[kept] = x[n - 1];
  y[kept] = y[n - 1];
  w[kept] = w[n - 1];
  return kept + 1;
}

const formX = new Float64Array(ROOM);
const formY = new Float64Array(ROOM);
const formW = new Float64Array(ROOM);

/** Adds a closed form to a path. Every form runs clockwise, so that forms laid over each other join. */
export function form(trace: Trace, points: readonly Pt[]): void {
  const n = Math.min(ROOM, points.length);
  if (n < 3) return;
  let area = 0;
  for (let i = 0; i < n; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % n];
    area += a[0] * b[1] - b[0] * a[1];
  }
  for (let i = 0; i < n; i += 1) {
    const p = points[area >= 0 ? i : n - 1 - i];
    formX[i] = p[0];
    formY[i] = p[1];
  }
  const kept = thin(formX, formY, formW, n, 0.8 * stray);
  trace.moveTo(formX[0], formY[0]);
  for (let i = 1; i < kept; i += 1) trace.lineTo(formX[i], formY[i]);
  trace.closePath();
}

/* ---------- the swelling line ---------- */

const lineX = new Float64Array(ROOM);
const lineY = new Float64Array(ROOM);
const lineW = new Float64Array(ROOM);
const sideX = new Float64Array(ROOM);
const sideY = new Float64Array(ROOM);
let used = 0;

/** Adds a point to the line that is being cut, with the width the line has there. */
export function add(x: number, y: number, width: number): void {
  if (used >= ROOM) return;
  lineX[used] = x;
  lineY[used] = y;
  lineW[used] = width;
  used += 1;
}

/** Ends the line and adds it to the path as a thin form. */
export function cut(trace: Trace): void {
  const count = used;
  used = 0;
  if (count < 2) return;
  const n = thin(lineX, lineY, lineW, count, stray);
  for (let i = 0; i < n; i += 1) {
    const a = i > 0 ? i - 1 : 0;
    const b = i < n - 1 ? i + 1 : n - 1;
    const dx = lineX[b] - lineX[a];
    const dy = lineY[b] - lineY[a];
    const half = lineW[i] / 2 / (Math.sqrt(dx * dx + dy * dy) || 1);
    sideX[i] = dy * half;
    sideY[i] = -dx * half;
  }
  trace.moveTo(lineX[0] + sideX[0], lineY[0] + sideY[0]);
  for (let i = 1; i < n; i += 1) trace.lineTo(lineX[i] + sideX[i], lineY[i] + sideY[i]);
  for (let i = n - 1; i >= 0; i -= 1) trace.lineTo(lineX[i] - sideX[i], lineY[i] - sideY[i]);
  trace.closePath();
}

/** One line through the points, thin at both ends unless `width` says otherwise. */
export function stroke(trace: Trace, points: readonly Pt[], width: number, shape: (t: number) => number = swell, n = 14): void {
  const line = points.length > 2 ? curve(points, n) : null;
  if (!line) {
    for (let i = 0; i <= 6; i += 1) {
      const p = mixPt(points[0], points[1], i / 6);
      add(p[0], p[1], width * shape(i / 6));
    }
  } else {
    for (let i = 0; i < n; i += 1) add(line.x[i], line.y[i], width * shape(i / (n - 1)));
  }
  cut(trace);
}

export const swell = (t: number): number => Math.pow(Math.sin(Math.PI * clamp(t)), 0.6);
export const fade = (t: number): number => Math.pow(1 - clamp(t), 0.75);
export const even = (): number => 1;

/** A part of a circle, as one swelling line. */
export function arc(trace: Trace, x: number, y: number, r: number, from: number, to: number, width: number, shape = swell, squash = 1): void {
  const n = Math.max(6, Math.min(40, Math.ceil(Math.abs(to - from) * 7)));
  for (let i = 0; i <= n; i += 1) {
    const f = i / n;
    const a = mix(from, to, f);
    add(x + Math.cos(a) * r, y + Math.sin(a) * r * squash, width * shape(f));
  }
  cut(trace);
}

export function ring(x: number, y: number, rx: number, ry = rx, turn = 0, n = 22): Pt[] {
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  return Array.from({ length: n }, (_, i) => {
    const a = (TAU * i) / n;
    const dx = Math.cos(a) * rx;
    const dy = Math.sin(a) * ry;
    return [x + dx * c - dy * s, y + dx * s + dy * c] as Pt;
  });
}

/* ---------- bodies ---------- */

export type Width = number | ((t: number) => number);
const widthAt = (width: Width, t: number): number => (typeof width === 'number' ? width : width(t));

/**
 * A body: a spine with a width on its upper and on its lower side.
 * A place on it is given by t along the spine (0 to 1) and v across it (1 the upper edge, -1 the lower edge).
 */
export class Tube {
  readonly n: number;
  readonly nx: Float64Array;
  readonly ny: Float64Array;
  readonly up: Float64Array;
  readonly down: Float64Array;
  readonly length: number;
  /** The place asked for last, and how far it lies on the shadow side (-1 to 1). */
  x = 0;
  y = 0;
  shade = 0;
  half = 0;

  constructor(readonly line: Line, up: Width, down: Width = up, readonly side: 1 | -1 = 1) {
    const n = line.x.length;
    this.n = n;
    this.nx = new Float64Array(n);
    this.ny = new Float64Array(n);
    this.up = new Float64Array(n);
    this.down = new Float64Array(n);
    let length = 0;
    for (let i = 0; i < n; i += 1) {
      const a = i > 0 ? i - 1 : 0;
      const b = i < n - 1 ? i + 1 : n - 1;
      const dx = line.x[b] - line.x[a];
      const dy = line.y[b] - line.y[a];
      const d = Math.hypot(dx, dy) || 1;
      this.nx[i] = (side * dy) / d;
      this.ny[i] = (-side * dx) / d;
      const t = i / (n - 1);
      this.up[i] = Math.max(0, widthAt(up, t));
      this.down[i] = Math.max(0, widthAt(down, t));
      if (i) length += Math.hypot(line.x[i] - line.x[i - 1], line.y[i] - line.y[i - 1]);
    }
    this.length = length || 1;
  }

  static through(points: readonly Pt[], up: Width, down: Width = up, side: 1 | -1 = 1, n = 26): Tube {
    return new Tube(curve(points, n), up, down, side);
  }

  put(t: number, v: number): void {
    const f = clamp(t) * (this.n - 1);
    const i = Math.min(this.n - 2, Math.floor(f));
    const k = f - i;
    const nx = mix(this.nx[i], this.nx[i + 1], k);
    const ny = mix(this.ny[i], this.ny[i + 1], k);
    const w = v >= 0 ? mix(this.up[i], this.up[i + 1], k) : mix(this.down[i], this.down[i + 1], k);
    this.half = w;
    this.x = mix(this.line.x[i], this.line.x[i + 1], k) + nx * w * v;
    this.y = mix(this.line.y[i], this.line.y[i + 1], k) + ny * w * v;
    this.shade = v * (nx * SHADOW[0] + ny * SHADOW[1]);
  }

  at(t: number, v = 0): Pt {
    this.put(t, v);
    return [this.x, this.y];
  }

  /** Direction of the spine at t, as an angle on the screen. */
  angle(t: number): number {
    const i = clamp(Math.round(t * (this.n - 1)), 1, this.n - 2);
    return Math.atan2(this.line.y[i + 1] - this.line.y[i - 1], this.line.x[i + 1] - this.line.x[i - 1]);
  }

  /** How much room a bend leaves on the skin: 1 on a straight body, 0 or less where the inner side folds over itself. */
  private room(t: number, v: number): number {
    const i = clamp(Math.round(t * (this.n - 1)), 1, this.n - 2);
    const { x, y } = this.line;
    const w = (v >= 0 ? this.up[i] : this.down[i]) * v;
    const dx = x[i + 1] - x[i - 1];
    const dy = y[i + 1] - y[i - 1];
    return 1 + ((this.nx[i + 1] - this.nx[i - 1]) * dx + (this.ny[i + 1] - this.ny[i - 1]) * dy) * w / (dx * dx + dy * dy || 1);
  }

  /** The closed outline between two places, with round, flat or shaped ends. */
  body(trace: Trace, from = 0, to = 1, ends: { start?: number; end?: number; hem?: (v: number) => number } = {}): void {
    const points: Pt[] = [];
    const n = Math.max(3, Math.ceil((to - from) * (this.n - 1)));
    for (let i = 0; i <= n; i += 1) points.push(this.at(mix(from, to, i / n), 1));
    this.cap(points, to, 1, ends.end ?? 0, ends.hem);
    for (let i = n; i >= 0; i -= 1) points.push(this.at(mix(from, to, i / n), -1));
    this.cap(points, from, -1, ends.start ?? 0);
    form(trace, points);
  }

  private cap(points: Pt[], t: number, way: 1 | -1, round: number, hem?: (v: number) => number): void {
    if (!round && !hem) return;
    const angle = this.angle(clamp(t, 0.001, 0.999));
    const parts = hem ? 26 : 9;
    for (let i = 1; i < parts; i += 1) {
      const v = hem ? 1 - (2 * i) / parts : Math.cos((Math.PI * i) / parts) * way;
      this.put(t, v);
      const reach = hem ? hem(v) : Math.sin((Math.PI * i) / parts) * this.half * round;
      points.push([this.x + Math.cos(angle) * reach * way, this.y + Math.sin(angle) * reach * way]);
    }
  }

  /** A line along the body at a fixed place across it. */
  along(trace: Trace, v: number | ((f: number) => number), from: number, to: number, width: number, shape: (f: number) => number = swell): void {
    const n = Math.max(5, Math.ceil(Math.abs(to - from) * (this.n - 1)));
    for (let i = 0; i <= n; i += 1) {
      const f = i / n;
      this.put(mix(from, to, f), typeof v === 'number' ? v : v(f));
      add(this.x, this.y, width * shape(f));
    }
    cut(trace);
  }

  /** Fine lines around the body, cut from its shadow edge toward the light. */
  rings(
    trace: Trace,
    o: { u: number; gap: number; width: number; from?: number; to?: number; reach?: Width; bulge?: number; seed?: number; side?: 1 | -1 },
  ): void {
    const from = o.from ?? 0;
    const to = o.to ?? 1;
    const step = (o.gap * o.u) / this.length;
    const count = Math.floor((to - from) / step);
    const bulge = o.bulge ?? 0.35;
    for (let k = 0; k < count; k += 1) {
      const t = from + (k + 0.5) * step;
      this.put(t, 1);
      const lean = this.shade;
      const edge = o.side ?? (lean >= 0 ? 1 : -1);
      const long = k % 4 === 0 ? 1 : k % 2 === 0 ? 0.74 : 0.5;
      const reach = widthAt(o.reach ?? 0.9, t) * long * (o.side ? 1 : 0.4 + 0.6 * Math.abs(lean)) * (0.88 + 0.24 * chance(k + (o.seed ?? 0) * 31));
      if (reach < 0.05 || this.room(t, edge * 0.9) < 0.1) continue;
      const parts = 6;
      for (let i = 0; i <= parts; i += 1) {
        const f = i / parts;
        const v = edge * (1 - f * reach);
        this.put(t, v);
        const push = (bulge * Math.sqrt(Math.max(0, 1 - v * v)) * this.half) / this.length;
        this.put(t + push, v);
        add(this.x, this.y, o.width * o.u * fade(f));
      }
      cut(trace);
    }
  }

  /** Fine lines that run along the body, as folds of cloth, flutes of a column or strands of hair do. */
  strands(
    trace: Trace,
    o: { u: number; count: number; width: number; from?: number; to?: number; seed?: number; wave?: number; low?: number; high?: number; loose?: number },
  ): void {
    const seed = o.seed ?? 0;
    const from = o.from ?? 0;
    const to = o.to ?? 1;
    const low = o.low ?? -0.92;
    const high = o.high ?? 0.92;
    const loose = o.loose ?? 1;
    for (let k = 0; k < o.count; k += 1) {
      const base = mix(low, high, (k + 0.5 + (chance(k + seed) - 0.5) * 0.5 * loose) / o.count);
      const a = from + (to - from) * 0.22 * chance(k * 3 + seed) * loose;
      const b = to - (to - from) * 0.16 * chance(k * 5 + seed) * loose;
      const wave = o.wave ?? 0;
      const phase = chance(k * 7 + seed) * TAU;
      this.put(0.5, base);
      const weight = 0.55 + 0.45 * smooth(-0.6, 0.6, this.shade);
      this.along(trace, (f) => clamp(base + wave * Math.sin(phase + f * 5) * f, -0.97, 0.97), a, b, o.width * o.u * weight);
    }
  }

  /** Rows of scales that point to the end of the body and shrink with it. */
  scales(
    trace: Trace,
    o: { u: number; across: number; width: number; from?: number; to?: number; low?: number; long?: number; inner?: number; bright?: number; quick?: boolean },
  ): void {
    const to = o.to ?? 1;
    const low = o.low ?? -1;
    const long = o.long ?? 1;
    const turn = Math.PI / o.across;
    let t = o.from ?? 0;
    let row = 0;
    while (t < to) {
      this.put(t, 0.01);
      const size = Math.max(2.2 * o.u, (this.half * 1.75 * long) / o.across);
      for (let k = 0; k <= o.across; k += 1) {
        const middle = -Math.PI / 2 + (k + (row % 2 ? 0.5 : 0)) * turn;
        if (middle > Math.PI / 2 || Math.sin(middle) < low) continue;
        if (this.room(t, Math.sin(middle)) < 0.3) continue;
        this.put(t, Math.sin(middle));
        const light = this.shade;
        const weight = (o.bright ?? 0.42) + 0.62 * smooth(-0.8, 0.75, light);
        const parts = o.quick ? 4 : 6;
        for (let i = 0; i <= parts; i += 1) {
          const f = i / parts;
          const v = Math.sin(clamp(middle + (f - 0.5) * turn, -Math.PI / 2, Math.PI / 2));
          this.put(t + (size * 1.12 * Math.pow(Math.sin(Math.PI * f), 0.7)) / this.length, v);
          add(this.x, this.y, o.width * o.u * weight * (0.45 + 0.55 * Math.sin(Math.PI * f)));
        }
        cut(trace);
        const lines = o.inner ?? 0;
        for (let i = 0; i < lines; i += 1) {
          const off = ((i + 0.5) / lines - 0.5) * 0.62;
          const v = Math.sin(clamp(middle + off * turn, -Math.PI / 2, Math.PI / 2));
          const reach = 0.42 + 0.34 * smooth(-0.7, 0.8, light);
          for (let j = 0; j <= 2; j += 1) {
            this.put(t + (size * (0.1 + (reach * j) / 2)) / this.length, v);
            add(this.x, this.y, o.width * 0.72 * o.u * fade(j / 2.2));
          }
          cut(trace);
        }
      }
      t += size / this.length;
      row += 1;
    }
  }
}

/** A leg, an arm, a neck: joints and the half width at each joint, in the measure of the figure. */
export interface Limb {
  points: readonly Pt[];
  widths: readonly number[];
}

export function limbTube(limb: Limb, place: (p: Pt) => Pt, scale: number, side: 1 | -1 = 1, n = 22): Tube {
  const last = limb.widths.length - 1;
  const width = profile(limb.widths.map((w, i) => [i / last, w * scale] as Pt));
  return Tube.through(limb.points.map(place), width, width, side, n);
}

/** A fan of rays between a line on the body and the outer edge of a fin. */
export function fin(
  masks: Trace,
  lines: Trace,
  o: { u: number; base: readonly Pt[]; edge: readonly Pt[]; rays: number; width: number; bow?: number; notch?: number },
): void {
  const base = curve(o.base, 24);
  const edge = curve(o.edge, 24);
  const at = (line: Line, t: number): Pt => {
    const f = clamp(t) * 23;
    const i = Math.min(22, Math.floor(f));
    return [mix(line.x[i], line.x[i + 1], f - i), mix(line.y[i], line.y[i + 1], f - i)];
  };
  const notch = o.notch ?? 0.12;
  const outer: Pt[] = [];
  for (let i = 0; i < o.rays; i += 1) {
    for (let k = 0; k < 4; k += 1) {
      const t = (i + k / 4) / o.rays;
      outer.push(mixPt(at(edge, t), at(base, t), notch * Math.sin((Math.PI * k) / 4)));
    }
  }
  outer.push(at(edge, 1));
  const inner: Pt[] = [];
  for (let i = 12; i >= 0; i -= 1) inner.push(at(base, i / 12));
  form(masks, [...outer, ...inner]);
  for (let i = 0; i <= o.rays; i += 1) {
    const t = i / o.rays;
    const a = at(base, t);
    const b = at(edge, t);
    const bow = (o.bow ?? 0.08) * Math.hypot(b[0] - a[0], b[1] - a[1]);
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2;
    const m = mixPt(a, b, 0.5);
    stroke(lines, [a, [m[0] + Math.cos(angle) * bow, m[1] + Math.sin(angle) * bow], b], o.width * o.u, fade, 9);
    if (i < o.rays) {
      const c = at(base, t + 0.5 / o.rays);
      const d = mixPt(at(edge, t + 0.5 / o.rays), c, notch + 0.04);
      stroke(lines, [mixPt(c, d, 0.42), d], o.width * 0.6 * o.u);
    }
  }
}

/* ---------- plates: drawings that can be printed again in other colours ---------- */

interface Op {
  path: Path2D;
  tone: number;
  stroke: number;
  dx: number;
  dy: number;
  clip: Path2D | null;
  dash: readonly number[] | null;
}

/** Tone 0 is the black of the paper. Tones 1 and up are chosen when the plate is printed. */
export class Plate {
  private readonly ops: Op[] = [];

  /** `quick` is for drawings that are seen for one frame only: their lines are cut with fewer points. */
  constructor(readonly u: number, readonly quick = false) {
    stray = (quick ? 0.3 : 0.1) * u;
  }

  private push(path: Path2D, tone: number, more: Partial<Op> = {}): void {
    this.ops.push({ path, tone, stroke: 0, dx: 0, dy: 0, clip: null, dash: null, ...more });
  }

  /** Cuts lines that are drawn by the given function. */
  lines(draw: (path: Path2D) => void, tone = 1, clip: Path2D | null = null): void {
    const path = new Path2D();
    draw(path);
    this.push(path, tone, { clip });
  }

  mask(path: Path2D): void {
    this.push(path, 0);
  }

  hair(path: Path2D, width: number, tone = 1, dash: readonly number[] | null = null): void {
    this.push(path, tone, { stroke: width * this.u, dash });
  }

  /** The outline of everything in the path taken together: thin toward the light, heavy on the shadow side. */
  contour(path: Path2D, thin = 0.65, heavy = 1.3, tone = 1): void {
    this.push(path, tone, { stroke: 2 * thin * this.u });
    if (heavy > 0) this.push(path, tone, { dx: SHADOW[0] * heavy * this.u, dy: SHADOW[1] * heavy * this.u });
    this.push(path, 0);
  }

  /** Hides what lies behind the drawing, for a print that is not yet or no longer opaque. */
  cover(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = BLACK;
    for (const op of this.ops) if (op.tone === 0 && !op.stroke && !op.clip) ctx.fill(op.path);
  }

  print(ctx: CanvasRenderingContext2D, inks: readonly string[]): void {
    for (const op of this.ops) {
      const color = op.tone === 0 ? BLACK : (inks[op.tone - 1] ?? inks[0]);
      const guarded = Boolean(op.clip || op.dx || op.dy);
      if (guarded) ctx.save();
      if (op.clip) ctx.clip(op.clip);
      if (op.dx || op.dy) ctx.translate(op.dx, op.dy);
      if (op.stroke) {
        ctx.strokeStyle = color;
        ctx.lineWidth = op.stroke;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.setLineDash(op.dash ? [...op.dash] : []);
        ctx.stroke(op.path);
      } else {
        ctx.fillStyle = color;
        ctx.fill(op.path);
      }
      if (guarded) ctx.restore();
    }
  }
}

export function pathOf(draw: (path: Path2D) => void): Path2D {
  const path = new Path2D();
  draw(path);
  return path;
}
