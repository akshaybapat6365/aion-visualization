/* Curves, sheets and line work: every form in the picture is built from these. */

export type Pt = readonly [number, number];

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const clamp = (x: number, low = 0, high = 1): number => Math.min(high, Math.max(low, x));
export const mix = (a: Pt, b: Pt, t: number): Pt => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

export function smooth(low: number, high: number, x: number): number {
  const t = clamp((x - low) / (high - low));
  return t * t * (3 - 2 * t);
}

/** An even scatter between 0 and 1 that is the same at every visit. */
export function scatter(index: number, salt = 0): number {
  const x = Math.sin(index * 127.1 + salt * 311.7 + 17.3) * 43758.5453;
  return x - Math.floor(x);
}

/** Smooth curve through the given points. */
export function curve(points: readonly Pt[], per = 8, closed = false): Pt[] {
  const count = points.length;
  const at = (index: number): Pt =>
    closed ? points[(index + count) % count] : points[Math.min(count - 1, Math.max(0, index))];
  const out: Pt[] = [];
  const spans = closed ? count : count - 1;
  for (let span = 0; span < spans; span += 1) {
    const a = at(span - 1);
    const b = at(span);
    const c = at(span + 1);
    const d = at(span + 2);
    for (let part = 0; part < per; part += 1) {
      const t = part / per;
      const t2 = t * t;
      const t3 = t2 * t;
      const blend = (k: 0 | 1): number =>
        0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3);
      out.push([blend(0), blend(1)]);
    }
  }
  if (!closed) out.push(points[count - 1]);
  return out;
}

/** The same line with its points at even distances. */
export function even(points: readonly Pt[], parts: number): Pt[] {
  const far: number[] = [0];
  for (let index = 1; index < points.length; index += 1) {
    far.push(far[index - 1] + Math.hypot(points[index][0] - points[index - 1][0], points[index][1] - points[index - 1][1]));
  }
  const total = far[far.length - 1] || 1;
  const out: Pt[] = [];
  let index = 1;
  for (let part = 0; part <= parts; part += 1) {
    const want = (total * part) / parts;
    while (index < points.length - 1 && far[index] < want) index += 1;
    const span = far[index] - far[index - 1] || 1;
    out.push(mix(points[index - 1], points[index], clamp((want - far[index - 1]) / span)));
  }
  return out;
}

/** The same line with its points at even heights; the line has to run downward or upward throughout. */
export function evenHeights(points: readonly Pt[], parts: number): Pt[] {
  const top = points[0][1];
  const foot = points[points.length - 1][1];
  const sign = foot >= top ? 1 : -1;
  const out: Pt[] = [];
  let index = 1;
  for (let part = 0; part <= parts; part += 1) {
    const want = lerp(top, foot, part / parts);
    while (index < points.length - 1 && (points[index][1] - want) * sign < 0) index += 1;
    const span = points[index][1] - points[index - 1][1] || 1;
    out.push([lerp(points[index - 1][0], points[index][0], clamp((want - points[index - 1][1]) / span)), want]);
  }
  return out;
}

export function lengthOf(points: readonly Pt[]): number {
  let sum = 0;
  for (let index = 1; index < points.length; index += 1) {
    sum += Math.hypot(points[index][0] - points[index - 1][0], points[index][1] - points[index - 1][1]);
  }
  return sum;
}

const short = (value: number): string => String(Math.round(value * 10) / 10);

export function pathOf(points: readonly Pt[], closed = false): string {
  if (!points.length) return '';
  let d = `M${short(points[0][0])} ${short(points[0][1])}`;
  for (let index = 1; index < points.length; index += 1) d += `L${short(points[index][0])} ${short(points[index][1])}`;
  return closed ? `${d}Z` : d;
}

export const pathsOf = (lines: readonly (readonly Pt[])[]): string => lines.map((line) => pathOf(line)).join('');

/** A line that swells and tapers like the cut of a burin, given as a closed outline. */
export function swell(points: readonly Pt[], weight: (t: number) => number): string {
  const last = points.length - 1;
  if (last < 1) return '';
  const one: Pt[] = [];
  const other: Pt[] = [];
  for (let index = 0; index <= last; index += 1) {
    const before = points[Math.max(0, index - 1)];
    const after = points[Math.min(last, index + 1)];
    const dx = after[0] - before[0];
    const dy = after[1] - before[1];
    const length = Math.hypot(dx, dy) || 1;
    const half = Math.max(0.12, weight(index / last) / 2);
    one.push([points[index][0] - (dy / length) * half, points[index][1] + (dx / length) * half]);
    other.push([points[index][0] + (dy / length) * half, points[index][1] - (dx / length) * half]);
  }
  return pathOf([...one, ...other.reverse()], true);
}

/** Weight of a line that is thin at both ends and full in the middle. */
export const belly = (thin: number, full: number, peak = 0.5): ((t: number) => number) => (t) => {
  const x = t < peak ? t / peak : (1 - t) / (1 - peak);
  return thin + (full - thin) * Math.sin((clamp(x) * Math.PI) / 2);
};

/** The skin of a form between two of its edges. Shading follows it and bends with it. */
export class Sheet {
  constructor(
    readonly a: readonly Pt[],
    readonly b: readonly Pt[],
  ) {}

  at(u: number, t: number): Pt {
    const last = this.a.length - 1;
    const place = clamp(t) * last;
    const index = Math.min(last - 1, Math.floor(place));
    const part = place - index;
    return mix(mix(this.a[index], this.a[index + 1], part), mix(this.b[index], this.b[index + 1], part), u);
  }

  /** A line along the form; `u` says how far it runs from the first edge, and may change on the way. */
  along(u: number | ((t: number) => number), t0 = 0, t1 = 1, parts = 14): Pt[] {
    const out: Pt[] = [];
    for (let part = 0; part <= parts; part += 1) {
      const t = lerp(t0, t1, part / parts);
      out.push(this.at(typeof u === 'number' ? u : u(t), t));
    }
    return out;
  }

  /** A line across the form, bent like a rib by `bulge` (a share of the length of the form). */
  across(t: number, u0 = 0, u1 = 1, bulge = 0, parts = 7): Pt[] {
    const out: Pt[] = [];
    for (let part = 0; part <= parts; part += 1) {
      const u = lerp(u0, u1, part / parts);
      out.push(this.at(u, t + bulge * 4 * u * (1 - u)));
    }
    return out;
  }

  outline(): Pt[] {
    return [...this.a, ...[...this.b].reverse()];
  }
}

type Span = [number, number];

function spansOn(polygon: readonly Pt[], y: number): Span[] {
  const cuts: number[] = [];
  for (let index = 0, last = polygon.length - 1; index < polygon.length; last = index, index += 1) {
    const [x0, y0] = polygon[last];
    const [x1, y1] = polygon[index];
    if (y0 > y !== y1 > y) cuts.push(x0 + ((y - y0) / (y1 - y0)) * (x1 - x0));
  }
  cuts.sort((p, q) => p - q);
  const spans: Span[] = [];
  for (let index = 0; index + 1 < cuts.length; index += 2) spans.push([cuts[index], cuts[index + 1]]);
  return spans;
}

const shared = (one: readonly Span[], other: readonly Span[]): Span[] =>
  one.flatMap((p) => other.map((q): Span => [Math.max(p[0], q[0]), Math.min(p[1], q[1])])).filter((span) => span[1] - span[0] > 0.8);

/** Joins the spans of several outlines into the spans of the whole figure. */
function joined(spans: Span[]): Span[] {
  spans.sort((p, q) => p[0] - q[0]);
  const out: Span[] = [];
  for (const span of spans) {
    const last = out[out.length - 1];
    if (last && span[0] <= last[1]) last[1] = Math.max(last[1], span[1]);
    else out.push([span[0], span[1]]);
  }
  return out;
}

/**
 * Fine parallel lines inside a form. With `inside`, the lines also stay within
 * the figure that these outlines make together.
 */
export function hatch(
  polygon: readonly Pt[],
  degrees: number,
  gap: number,
  options: { inside?: readonly (readonly Pt[])[]; loose?: number; salt?: number } = {},
): string {
  const turn = (degrees * Math.PI) / 180;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const level = (points: readonly Pt[]): Pt[] => points.map((p): Pt => [p[0] * cos + p[1] * sin, p[1] * cos - p[0] * sin]);
  const flat = level(polygon);
  const others = options.inside?.map(level);
  let low = Infinity;
  let high = -Infinity;
  for (const p of flat) {
    low = Math.min(low, p[1]);
    high = Math.max(high, p[1]);
  }
  let d = '';
  let index = 0;
  for (let y = low + gap * 0.5; y < high; y += gap, index += 1) {
    let spans = spansOn(flat, y);
    if (others) spans = shared(spans, joined(others.flatMap((other) => spansOn(other, y))));
    for (const [from, to] of spans) {
      const room = (to - from) * (options.loose ?? 0.12);
      const x0 = from + room * scatter(index, options.salt ?? 1);
      const x1 = to - room * scatter(index, (options.salt ?? 1) + 5);
      if (x1 - x0 < 0.8) continue;
      d += `M${short(x0 * cos - y * sin)} ${short(x0 * sin + y * cos)}L${short(x1 * cos - y * sin)} ${short(x1 * sin + y * cos)}`;
    }
  }
  return d;
}

export function inside(polygon: readonly Pt[], x: number, y: number): boolean {
  let hit = false;
  for (let index = 0, last = polygon.length - 1; index < polygon.length; last = index, index += 1) {
    const a = polygon[index];
    const b = polygon[last];
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) hit = !hit;
  }
  return hit;
}

/** One drawn part of a figure. The color comes from the group that holds it. */
export interface Mark {
  key: string;
  d: string;
  /** cover hides what lies behind; edge is a swelling line; line, fine and hatch are strokes of falling weight. */
  style: 'cover' | 'edge' | 'line' | 'fine' | 'hatch' | 'solid';
  /** Parts inside a form that can step back while its outline stays. */
  inner?: boolean;
}

/** The room a form takes, as flat boxes laid over each other. */
export function slices(polygon: readonly Pt[], step = 8, pad = 2): { x0: number; y0: number; x1: number; y1: number }[] {
  let low = Infinity;
  let high = -Infinity;
  for (const p of polygon) {
    low = Math.min(low, p[1]);
    high = Math.max(high, p[1]);
  }
  const out: { x0: number; y0: number; x1: number; y1: number }[] = [];
  for (let y = low + step / 2; y < high; y += step) {
    for (const [from, to] of spansOn(polygon, y)) out.push({ x0: from - pad, y0: y - step / 2 - pad, x1: to + pad, y1: y + step / 2 + pad });
  }
  return out;
}

export const moved = (points: readonly Pt[], x: number, y: number, degrees = 0): Pt[] => {
  const cos = Math.cos((degrees * Math.PI) / 180);
  const sin = Math.sin((degrees * Math.PI) / 180);
  return points.map((p): Pt => [x + p[0] * cos - p[1] * sin, y + p[0] * sin + p[1] * cos]);
};
