/*
 * Drawing tools of this scene: fine lines that swell and taper like the cut of
 * a graver, forms that hide what lies behind them, and sketches that are drawn
 * once and can then be placed, turned and bent.
 */

import { BLACK, GOLD, GRAY, INK, SOFT } from '../../sceneKit';

/** Points of a line in one flat list: x0, y0, x1, y1 and so on. */
export type Line = number[];
export type Dot = readonly [x: number, y: number];
/** How the width of a line changes from its first to its last point. */
export type Taper = 'both' | 'out' | 'in' | 'none';

export { BLACK, GOLD, GRAY, INK, SOFT };
/** The second, deeper gray for what waits far behind. */
export const DEEP = '#746f66';

export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;

export const clamp = (value: number, low = 0, high = 1): number => Math.min(high, Math.max(low, value));
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Rises softly from 0 at a to 1 at b. */
export function smooth(a: number, b: number, value: number): number {
  const t = clamp((value - a) / (b - a));
  return t * t * (3 - 2 * t);
}

/** Chance that repeats itself: the same seed gives the same irregular lines at every visit. */
export function chance(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A smooth curve through the given points (centripetal Catmull and Rom). */
export function curve(points: readonly Dot[], parts = 8, closed = false): Line {
  const count = points.length;
  const line: Line = [];
  if (count < 2) return line;
  const at = (index: number): Dot => {
    if (closed) return points[((index % count) + count) % count];
    if (index < 0) return [2 * points[0][0] - points[1][0], 2 * points[0][1] - points[1][1]];
    if (index >= count) return [2 * points[count - 1][0] - points[count - 2][0], 2 * points[count - 1][1] - points[count - 2][1]];
    return points[index];
  };
  const knot = (a: Dot, b: Dot): number => Math.max(1e-4, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])));
  const spans = closed ? count : count - 1;
  for (let span = 0; span < spans; span += 1) {
    const [a, b, c, d] = [at(span - 1), at(span), at(span + 1), at(span + 2)];
    const t1 = knot(a, b);
    const t2 = t1 + knot(b, c);
    const t3 = t2 + knot(c, d);
    for (let part = 0; part < parts; part += 1) {
      const t = t1 + ((t2 - t1) * part) / parts;
      for (const axis of [0, 1] as const) {
        const p1 = (a[axis] * (t1 - t) + b[axis] * t) / t1;
        const p2 = (b[axis] * (t2 - t) + c[axis] * (t - t1)) / (t2 - t1);
        const p3 = (c[axis] * (t3 - t) + d[axis] * (t - t2)) / (t3 - t2);
        const q1 = (p1 * (t2 - t) + p2 * t) / t2;
        const q2 = (p2 * (t3 - t) + p3 * (t - t1)) / (t3 - t1);
        line.push((q1 * (t2 - t) + q2 * (t - t1)) / (t2 - t1));
      }
    }
  }
  const end = closed ? points[0] : points[count - 1];
  line.push(end[0], end[1]);
  return line;
}

/** Samples a function of t between two values into a line. */
export function trace(parts: number, point: (t: number) => Dot, from = 0, to = 1): Line {
  const line: Line = [];
  for (let index = 0; index <= parts; index += 1) {
    const [x, y] = point(from + ((to - from) * index) / parts);
    line.push(x, y);
  }
  return line;
}

/** The point at a share t of the length of a line, with the direction of the line there. */
export function along(line: Line, t: number): [x: number, y: number, dx: number, dy: number] {
  const count = line.length / 2;
  let total = 0;
  for (let i = 1; i < count; i += 1) total += Math.hypot(line[2 * i] - line[2 * i - 2], line[2 * i + 1] - line[2 * i - 1]);
  let rest = clamp(t) * total;
  for (let i = 1; i < count; i += 1) {
    const dx = line[2 * i] - line[2 * i - 2];
    const dy = line[2 * i + 1] - line[2 * i - 1];
    const step = Math.hypot(dx, dy);
    if (rest <= step || i === count - 1) {
      const k = step ? clamp(rest / step) : 0;
      return [line[2 * i - 2] + dx * k, line[2 * i - 1] + dy * k, dx / (step || 1), dy / (step || 1)];
    }
    rest -= step;
  }
  return [line[0], line[1], 1, 0];
}

/** The same curve with evenly spaced points. */
export function even(line: Line, parts: number): Line {
  return trace(parts, (t) => {
    const point = along(line, t);
    return [point[0], point[1]];
  });
}

/** The curve that runs at a share k between two curves with the same number of points. */
export function between(a: Line, b: Line, k: number): Line {
  return a.map((value, index) => value + (b[index] - value) * k);
}

/** A piece of an evenly spaced line, from one share of its points to another. */
export function piece(line: Line, from: number, to: number): Line {
  const last = line.length / 2 - 1;
  const start = clamp(from) * last;
  const end = clamp(to) * last;
  const at = (place: number): Dot => {
    const i = Math.min(last - 1, Math.floor(place));
    const k = place - i;
    return [mix(line[2 * i], line[2 * i + 2], k), mix(line[2 * i + 1], line[2 * i + 3], k)];
  };
  const cut: Line = [...at(start)];
  for (let i = Math.floor(start) + 1; i < end; i += 1) cut.push(line[2 * i], line[2 * i + 1]);
  cut.push(...at(end));
  return cut;
}

export function reversed(line: Line): Line {
  const back: Line = [];
  for (let i = line.length - 2; i >= 0; i -= 2) back.push(line[i], line[i + 1]);
  return back;
}

/** What both the pen on the canvas and a sketch can do. */
export interface Ink {
  line(points: Line, width: number, color: string, alpha?: number, taper?: Taper): void;
  area(points: Line, color: string, alpha?: number): void;
  /** Draws only inside a form. */
  inside(outline: Line, draw: () => void): void;
}

const PROFILE: Record<Taper, (t: number) => number> = {
  both: (t) => Math.sqrt(Math.max(0, 4 * t * (1 - t))),
  out: (t) => Math.pow(1 - t, 0.62) * Math.min(1, 0.35 + t * 9),
  in: (t) => Math.pow(t, 0.62) * Math.min(1, 0.35 + (1 - t) * 9),
  none: () => 1,
};

/** Draws on the canvas. Lines that follow each other in the same ink go to the canvas together. */
export class Pen implements Ink {
  /** Strength of everything drawn from now on, from 0 to 1. */
  strength = 1;
  private open = '';
  private asStroke = false;

  constructor(readonly context: CanvasRenderingContext2D) {}

  private ready(color: string, alpha: number, width: number): boolean {
    const a = Math.round(clamp(alpha * this.strength) * 200) / 200;
    if (a <= 0) return false;
    const key = `${color}/${a}/${width}`;
    if (key !== this.open) {
      this.flush();
      this.open = key;
      this.asStroke = width > 0;
      this.context.globalAlpha = a;
      if (width > 0) {
        this.context.strokeStyle = color;
        this.context.lineWidth = width;
      } else {
        this.context.fillStyle = color;
      }
      this.context.beginPath();
    }
    return true;
  }

  flush(): void {
    if (!this.open) return;
    if (this.asStroke) this.context.stroke();
    else this.context.fill();
    this.open = '';
  }

  line(points: Line, width: number, color: string, alpha = 1, taper: Taper = 'both'): void {
    const count = points.length / 2;
    if (count < 2 || width <= 0) return;
    const { context } = this;
    if (taper === 'none') {
      if (!this.ready(color, alpha, Math.round(width * 20) / 20)) return;
      context.moveTo(points[0], points[1]);
      for (let i = 2; i < points.length; i += 2) context.lineTo(points[i], points[i + 1]);
      return;
    }
    const profile = PROFILE[taper];
    this.brush(points, (t) => width * profile(t), color, alpha);
  }

  /** A line whose width is given at every share of its points. */
  brush(points: Line, widthAt: (t: number) => number, color: string, alpha = 1): void {
    const count = points.length / 2;
    if (count < 2 || !this.ready(color, alpha, 0)) return;
    const { context } = this;
    const back: Line = [];
    for (let i = 0; i < count; i += 1) {
      const p = Math.max(0, i - 1);
      const n = Math.min(count - 1, i + 1);
      const dx = points[2 * n] - points[2 * p];
      const dy = points[2 * n + 1] - points[2 * p + 1];
      const size = Math.hypot(dx, dy) || 1;
      const half = widthAt(i / (count - 1)) / 2;
      const ox = (-dy / size) * half;
      const oy = (dx / size) * half;
      const x = points[2 * i];
      const y = points[2 * i + 1];
      if (i === 0) context.moveTo(x + ox, y + oy);
      else context.lineTo(x + ox, y + oy);
      back.push(x - ox, y - oy);
    }
    for (let i = back.length - 2; i >= 0; i -= 2) context.lineTo(back[i], back[i + 1]);
    context.closePath();
  }

  area(points: Line, color: string, alpha = 1): void {
    if (points.length < 6 || !this.ready(color, alpha, 0)) return;
    this.context.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) this.context.lineTo(points[i], points[i + 1]);
    this.context.closePath();
    /* forms never share a path with their neighbours, so that overlapping forms do not cut holes */
    this.flush();
  }

  inside(outline: Line, draw: () => void): void {
    this.flush();
    this.context.save();
    this.context.beginPath();
    this.context.moveTo(outline[0], outline[1]);
    for (let i = 2; i < outline.length; i += 2) this.context.lineTo(outline[i], outline[i + 1]);
    this.context.closePath();
    this.context.clip();
    draw();
    this.flush();
    this.context.restore();
  }

  /** Places a sketch. A bend moves every point of the sketch before it is placed. */
  play(sketch: Sketch, place: Place): void {
    const { x, y, size = 1, turn = 0, flip = false, weight = 1, bend, fade, tint } = place;
    const strength = this.strength;
    this.strength = strength * (place.strength ?? 1);
    if (this.strength <= 0.004) {
      this.strength = strength;
      return;
    }
    const cos = Math.cos(turn) * size;
    const sin = Math.sin(turn) * size;
    const side = flip ? -1 : 1;
    const set = (points: Line): Line => {
      const out: Line = new Array(points.length);
      for (let i = 0; i < points.length; i += 2) {
        let px = points[i];
        let py = points[i + 1];
        if (bend) [px, py] = bend(px, py);
        px *= side;
        out[i] = x + px * cos - py * sin;
        out[i + 1] = y + px * sin + py * cos;
      }
      return out;
    };
    const run = (marks: readonly Mark[]): void => {
      for (const mark of marks) {
        if (mark.inner) {
          this.inside(set(mark.points), () => run(mark.inner ?? []));
          continue;
        }
        const color = mark.color === BLACK ? BLACK : (tint ?? mark.color);
        if (mark.width === 0) this.area(set(mark.points), color, mark.alpha);
        else this.line(set(mark.points), mark.width * weight, color, mark.alpha * (fade ?? 1), mark.taper);
      }
    };
    run(sketch.marks);
    this.flush();
    this.strength = strength;
  }
}

export interface Place {
  x: number;
  y: number;
  size?: number;
  turn?: number;
  flip?: boolean;
  strength?: number;
  /** Factor for the width of every line. */
  weight?: number;
  /** Factor for the strength of the lines alone; the black of the forms stays full. */
  fade?: number;
  /** One color for all lines. */
  tint?: string;
  bend?: (x: number, y: number) => Dot;
}

interface Mark {
  points: Line;
  width: number;
  color: string;
  alpha: number;
  taper: Taper;
  inner?: Mark[];
}

/** A drawing that is kept, so that it can be placed again in every frame. */
export class Sketch implements Ink {
  marks: Mark[] = [];

  line(points: Line, width: number, color: string, alpha = 1, taper: Taper = 'both'): void {
    if (points.length >= 4) this.marks.push({ points, width, color, alpha, taper });
  }

  area(points: Line, color: string, alpha = 1): void {
    this.marks.push({ points, width: 0, color, alpha, taper: 'none' });
  }

  inside(outline: Line, draw: () => void): void {
    const outer = this.marks;
    this.marks = [];
    draw();
    const inner = this.marks;
    this.marks = outer;
    this.marks.push({ points: outline, width: 0, color: BLACK, alpha: 0, taper: 'none', inner });
  }
}

/** Fine parallel lines across a box, to be drawn inside a form. */
export function hatch(
  ink: Ink,
  box: readonly [x0: number, y0: number, x1: number, y1: number],
  angle: number,
  gap: number | ((share: number) => number),
  width: number,
  color: string,
  alpha = 1,
): void {
  const cx = (box[0] + box[2]) / 2;
  const cy = (box[1] + box[3]) / 2;
  const reach = Math.hypot(box[2] - box[0], box[3] - box[1]) / 2;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  for (let offset = -reach; offset <= reach; ) {
    const x = cx - sin * offset;
    const y = cy + cos * offset;
    ink.line([x - cos * reach, y - sin * reach, x, y, x + cos * reach, y + sin * reach], width, color, alpha, 'none');
    offset += Math.max(0.8, typeof gap === 'number' ? gap : gap((offset + reach) / (2 * reach)));
  }
}
