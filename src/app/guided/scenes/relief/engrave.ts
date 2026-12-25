/*
 * Line work in the manner of a copper engraving. A plate is a list of cuts:
 * lines that swell and taper, and black covers that hide what lies behind a
 * form. Forms are bodies: a spine with a width that changes along it, so that
 * hatching, scales and folds can follow the form and bend with it.
 */

export type Pt = readonly [number, number];

/** A bump of a modelled surface: place, half width, half height, and how far it stands out. */
export type Bump = readonly [x: number, y: number, rx: number, ry: number, rise: number, turn?: number];

/** The height of a surface made of round bumps that flow into each other. */
export function bumps(list: readonly Bump[]): (x: number, y: number) => number {
  const ready = list.map(([x, y, rx, ry, rise, turn = 0]) => ({ x, y, rx, ry, rise, cos: Math.cos(turn), sin: Math.sin(turn) }));
  return (px, py) => {
    let sum = 0;
    for (const { x, y, rx, ry, rise, cos, sin } of ready) {
      const dx = px - x;
      const dy = py - y;
      const u = (dx * cos + dy * sin) / rx;
      const v = (-dx * sin + dy * cos) / ry;
      const far = 1 - u * u - v * v;
      if (far > 0) {
        const z = rise * Math.sqrt(far);
        sum += z * z * z;
      }
    }
    return Math.cbrt(sum);
  };
}

/** Drawing, hatching, receding shadow, accent, and the black behind a form. */
export type Ink = 'line' | 'shade' | 'shadow' | 'accent' | 'cover';

export type Palette = Record<Ink, string>;

/** Anything that takes path commands: a canvas path, or a string builder. */
export interface PathSink {
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  closePath(): void;
}

interface Cut {
  ink: Ink;
  /** Centre line as x, y and half width, three numbers for each point. A cover holds x and y only. */
  data: Float32Array;
  /** The outline of a form. It stays when the form loses its body. */
  edge?: boolean;
}

/** Light falls from the upper left and a little from the front. */
const LIGHT: readonly [number, number, number] = [-0.5, -0.68, 0.54];

export const TAU = Math.PI * 2;

export const clamp = (value: number, low = 0, high = 1): number => Math.min(high, Math.max(low, value));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const mixPt = (a: Pt, b: Pt, t: number): Pt => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
export const smooth = (low: number, high: number, value: number): number => {
  const t = clamp((value - low) / (high - low || 1e-6));
  return t * t * (3 - 2 * t);
};

/** Repeatable chance: the same seed gives the same drawing at every visit. */
export function chance(seed: number): () => number {
  let state = (seed * 2654435761) >>> 0 || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Reads a value from a list of evenly spaced stations, with a smooth course between them. */
export function profile(stations: readonly number[]): (t: number) => number {
  const last = stations.length - 1;
  return (t) => {
    const place = clamp(t) * last;
    const index = Math.min(last - 1, Math.floor(place));
    const k = place - index;
    const p1 = stations[index];
    const p2 = stations[index + 1];
    const p0 = stations[index - 1] ?? 2 * p1 - p2;
    const p3 = stations[index + 2] ?? 2 * p2 - p1;
    return 0.5 * (2 * p1 + (p2 - p0) * k + (2 * p0 - 5 * p1 + 4 * p2 - p3) * k * k + (3 * p1 - p0 - 3 * p2 + p3) * k * k * k);
  };
}

/** A smooth curve through the given points, as a dense line. */
export function curve(points: readonly Pt[], closed = false, density = 9): Pt[] {
  const n = points.length;
  if (n < 3) return n === 2 ? line2(points[0], points[1], density) : [...points];
  const out: Pt[] = [];
  const spans = closed ? n : n - 1;
  const at = (index: number): Pt => {
    if (closed) return points[((index % n) + n) % n];
    if (index < 0) return [2 * points[0][0] - points[1][0], 2 * points[0][1] - points[1][1]];
    if (index >= n) return [2 * points[n - 1][0] - points[n - 2][0], 2 * points[n - 1][1] - points[n - 2][1]];
    return points[index];
  };
  for (let span = 0; span < spans; span += 1) {
    const p0 = at(span - 1);
    const p1 = at(span);
    const p2 = at(span + 1);
    const p3 = at(span + 2);
    const d1 = Math.sqrt(Math.hypot(p1[0] - p0[0], p1[1] - p0[1])) || 1e-3;
    const d2 = Math.sqrt(Math.hypot(p2[0] - p1[0], p2[1] - p1[1])) || 1e-3;
    const d3 = Math.sqrt(Math.hypot(p3[0] - p2[0], p3[1] - p2[1])) || 1e-3;
    const b1: number[] = [];
    const b2: number[] = [];
    for (let axis = 0; axis < 2; axis += 1) {
      b1.push((d1 * d1 * p2[axis] - d2 * d2 * p0[axis] + (2 * d1 * d1 + 3 * d1 * d2 + d2 * d2) * p1[axis]) / (3 * d1 * (d1 + d2)));
      b2.push((d3 * d3 * p1[axis] - d2 * d2 * p3[axis] + (2 * d3 * d3 + 3 * d3 * d2 + d2 * d2) * p2[axis]) / (3 * d3 * (d3 + d2)));
    }
    for (let part = 0; part < density; part += 1) {
      const t = part / density;
      const s = 1 - t;
      out.push([
        s * s * s * p1[0] + 3 * s * s * t * b1[0] + 3 * s * t * t * b2[0] + t * t * t * p2[0],
        s * s * s * p1[1] + 3 * s * s * t * b1[1] + 3 * s * t * t * b2[1] + t * t * t * p2[1],
      ]);
    }
  }
  if (!closed) out.push(points[n - 1]);
  return out;
}

function line2(a: Pt, b: Pt, parts: number): Pt[] {
  return Array.from({ length: parts + 1 }, (_, index) => mixPt(a, b, index / parts));
}

function lengthOf(points: readonly Pt[]): number {
  let total = 0;
  for (let index = 1; index < points.length; index += 1) {
    total += Math.hypot(points[index][0] - points[index - 1][0], points[index][1] - points[index - 1][1]);
  }
  return total;
}

/** The same line with points at even distances. */
export function resample(points: readonly Pt[], count: number): Pt[] {
  const total = lengthOf(points);
  const out: Pt[] = [points[0]];
  let index = 1;
  let walked = 0;
  for (let step = 1; step < count - 1; step += 1) {
    const goal = (total * step) / (count - 1);
    while (index < points.length - 1) {
      const span = Math.hypot(points[index][0] - points[index - 1][0], points[index][1] - points[index - 1][1]);
      if (walked + span >= goal) break;
      walked += span;
      index += 1;
    }
    const span = Math.hypot(points[index][0] - points[index - 1][0], points[index][1] - points[index - 1][1]) || 1e-6;
    out.push(mixPt(points[index - 1], points[index], clamp((goal - walked) / span)));
  }
  out.push(points[points.length - 1]);
  return out;
}

export function ellipse(cx: number, cy: number, rx: number, ry: number, turn = 0, from = 0, to = TAU, count = 28): Pt[] {
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  return Array.from({ length: count + 1 }, (_, index) => {
    const angle = from + ((to - from) * index) / count;
    const x = Math.cos(angle) * rx;
    const y = Math.sin(angle) * ry;
    return [cx + x * cos - y * sin, cy + x * sin + y * cos] as Pt;
  });
}

/** Turns, scales and moves points; a negative scale in x mirrors them. */
export function place(points: readonly Pt[], x: number, y: number, scaleX = 1, scaleY = scaleX, turn = 0): Pt[] {
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  return points.map(([px, py]) => {
    const sx = px * scaleX;
    const sy = py * scaleY;
    return [x + sx * cos - sy * sin, y + sx * sin + sy * cos] as Pt;
  });
}

function inside(poly: readonly Pt[], x: number, y: number): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

export { inside };

/**
 * How dark a place must be before the line with this number is cut there.
 * Neighbouring lines wait for different degrees of dark, so the lines stand
 * closer together where the form turns away from the light.
 */
const WAIT: readonly number[] = [0.16, 0.62, 0.34, 0.78];
const waitOf = (row: number): number => WAIT[((row % 4) + 4) % 4];

/** A spine with a width on either side. u runs along it from 0 to 1, v across it from -1 to 1. */
export class Body {
  readonly spine: Pt[];
  readonly normals: Pt[];
  readonly length: number;
  private readonly upper: (u: number) => number;
  private readonly lower: (u: number) => number;

  constructor(points: readonly Pt[], upper: (u: number) => number, lower: (u: number) => number = upper, stations = 64) {
    this.spine = resample(curve(points), stations + 1);
    this.length = lengthOf(this.spine);
    this.upper = upper;
    this.lower = lower;
    this.normals = this.spine.map((_, index) => {
      const a = this.spine[Math.max(0, index - 1)];
      const b = this.spine[Math.min(this.spine.length - 1, index + 1)];
      const span = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [-(b[1] - a[1]) / span, (b[0] - a[0]) / span] as Pt;
    });
  }

  normal(u: number): Pt {
    const spot = clamp(u) * (this.spine.length - 1);
    const index = Math.min(this.spine.length - 2, Math.floor(spot));
    return mixPt(this.normals[index], this.normals[index + 1], spot - index);
  }

  width(u: number, v: number): number {
    return v < 0 ? this.upper(clamp(u)) : this.lower(clamp(u));
  }

  at(u: number, v: number): Pt {
    const spot = clamp(u) * (this.spine.length - 1);
    const index = Math.min(this.spine.length - 2, Math.floor(spot));
    const [x, y] = mixPt(this.spine[index], this.spine[index + 1], spot - index);
    const [nx, ny] = this.normal(u);
    const reach = this.width(u, v) * v;
    return [x + nx * reach, y + ny * reach];
  }

  /** Degree of dark, 0 to 1, of a place on the round form. */
  shade(u: number, v: number): number {
    const [nx, ny] = this.normal(u);
    const lit = (nx * LIGHT[0] + ny * LIGHT[1]) * v + Math.sqrt(Math.max(0, 1 - v * v)) * LIGHT[2];
    return clamp((0.62 - lit) / 1.15);
  }

  edge(v: number, from = 0, to = 1, count = 48): Pt[] {
    return Array.from({ length: count + 1 }, (_, index) => this.at(lerp(from, to, index / count), v));
  }

  outline(from = 0, to = 1, count = 48): Pt[] {
    return [...this.edge(-1, from, to, count), ...this.edge(1, from, to, count).reverse()];
  }
}

type Width = number | ((t: number) => number);

export class Plate {
  readonly cuts: Cut[] = [];
  private paths: { ink: Ink; path: Path2D }[] | null = null;

  /** Black that hides what lies behind a closed form. */
  cover(outline: readonly Pt[]): this {
    const data = new Float32Array(outline.length * 2);
    /* all covers run the same way round, so that two that overlap never cut a hole */
    let area = 0;
    outline.forEach(([x, y], index) => {
      const [nx, ny] = outline[(index + 1) % outline.length];
      area += x * ny - nx * y;
    });
    outline.forEach(([x, y], index) => {
      const spot = area < 0 ? outline.length - 1 - index : index;
      data[spot * 2] = x;
      data[spot * 2 + 1] = y;
    });
    this.cuts.push({ ink: 'cover', data });
    return this;
  }

  /** One line of the burin. With a plain number the line swells and runs out at both ends. */
  cut(points: readonly Pt[], width: Width, ink: Ink = 'line'): this {
    if (points.length < 2) return this;
    const data = new Float32Array(points.length * 3);
    const last = points.length - 1;
    for (let index = 0; index <= last; index += 1) {
      const t = index / last;
      const w = typeof width === 'number' ? width * Math.min(1, 0.24 + 2.6 * Math.min(t, 1 - t)) : width(t);
      data[index * 3] = points[index][0];
      data[index * 3 + 1] = points[index][1];
      data[index * 3 + 2] = w / 2;
    }
    this.cuts.push({ ink, data });
    return this;
  }

  /** The outline of a closed form: thin toward the light, heavy on the side in shadow. */
  contour(outline: readonly Pt[], thin: number, thick: number, ink: Ink = 'line'): this {
    const n = outline.length;
    let area = 0;
    for (let index = 0; index < n; index += 1) {
      const a = outline[index];
      const b = outline[(index + 1) % n];
      area += a[0] * b[1] - b[0] * a[1];
    }
    const side = area > 0 ? 1 : -1;
    const closed = [...outline, outline[0]];
    const weight = (index: number): number => {
      const a = outline[(index - 2 + n) % n];
      const b = outline[(index + 2) % n];
      const span = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const out: Pt = [(side * (b[1] - a[1])) / span, (-side * (b[0] - a[0])) / span];
      return lerp(thin, thick, smooth(-0.55, 0.75, -(out[0] * LIGHT[0] + out[1] * LIGHT[1]) / 0.85));
    };
    this.cut(closed, (t) => weight(Math.round(t * n) % n), ink);
    this.cuts[this.cuts.length - 1].edge = true;
    return this;
  }

  /** Covers and outlines a closed form in one go. */
  form(outline: readonly Pt[], thin: number, thick: number, ink: Ink = 'line'): this {
    return this.cover(outline).contour(outline, thin, thick, ink);
  }

  /** The two long edges of a body without its ends, thin on the lit side and heavy on the other. */
  rails(body: Body, from: number, to: number, thin: number, thick: number, ink: Ink = 'line'): this {
    for (const v of [-1, 1]) {
      this.cut(body.edge(v, from, to, 26), (t) => lerp(thin, thick, smooth(0.15, 0.85, body.shade(lerp(from, to, t), v))) * Math.min(1, 0.1 + 7 * t), ink);
      this.cuts[this.cuts.length - 1].edge = true;
    }
    return this;
  }

  /** Lines across a body that bend with its round form and close up in the dark. */
  round(
    body: Body,
    gap: number,
    width: number,
    options: { from?: number; to?: number; bulge?: number; tone?: (u: number, v: number) => number; ink?: Ink; lift?: number } = {},
  ): this {
    const { from = 0, to = 1, bulge = 0.35, ink = 'shade', lift = 0 } = options;
    const tone = options.tone ?? ((u: number, v: number) => body.shade(u, v));
    const rows = Math.max(2, Math.round((body.length * (to - from)) / gap));
    for (let row = 1; row < rows; row += 1) {
      const u = from + ((to - from) * row) / rows;
      const wide = (body.width(u, -1) + body.width(u, 1)) / 2;
      const lean = (bulge * wide) / body.length;
      const wait = waitOf(row) - lift;
      const parts = Math.max(6, Math.min(22, Math.round((2 * wide) / 2.4)));
      this.broken(parts, (t) => {
        const v = -1 + 2 * t;
        const spot = u + lean * Math.sqrt(Math.max(0, 1 - v * v));
        return [body.at(spot, v), tone(spot, v) - wait];
      }, width, ink);
    }
    return this;
  }

  /** Cuts a line only where its tone is above zero; the deeper the tone, the wider the line. */
  broken(parts: number, at: (t: number) => readonly [Pt, number], width: number, ink: Ink = 'shade'): this {
    let run: Pt[] = [];
    let deep: number[] = [];
    const flush = (): void => {
      if (run.length > 1) {
        const tones = deep;
        const last = run.length - 1;
        this.cut(run, (t) => width * clamp(0.45 + 1.6 * tones[Math.round(t * last)], 0.3, 1) * Math.min(1, 0.3 + 3 * Math.min(t, 1 - t)), ink);
      }
      run = [];
      deep = [];
    };
    for (let part = 0; part <= parts; part += 1) {
      const [point, tone] = at(part / parts);
      if (tone > 0) {
        run.push(point);
        deep.push(tone);
      } else flush();
    }
    flush();
    return this;
  }

  /** Parallel lines clipped to a closed form. */
  hatch(
    outline: readonly Pt[],
    angle: number,
    gap: number,
    width: number,
    options: { tone?: (x: number, y: number) => number; ink?: Ink; bend?: number; holes?: readonly (readonly Pt[])[] } = {},
  ): this {
    const { ink = 'shade', bend = 0, holes = [] } = options;
    const tone = options.tone ?? (() => 1);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    let a0 = Infinity;
    let a1 = -Infinity;
    let b0 = Infinity;
    let b1 = -Infinity;
    for (const [x, y] of outline) {
      const a = x * cos + y * sin;
      const b = -x * sin + y * cos;
      a0 = Math.min(a0, a);
      a1 = Math.max(a1, a);
      b0 = Math.min(b0, b);
      b1 = Math.max(b1, b);
    }
    const reach = Math.abs(bend) * (a1 - a0);
    const first = Math.ceil((b0 - reach) / gap);
    const last = Math.floor((b1 + reach) / gap);
    const parts = Math.max(8, Math.min(90, Math.round((a1 - a0) / 3.2)));
    for (let row = first; row <= last; row += 1) {
      const wait = waitOf(row);
      this.broken(parts, (t) => {
        const a = lerp(a0, a1, t);
        const b = row * gap + bend * (a1 - a0) * (1 - (2 * t - 1) ** 2);
        const x = a * cos - b * sin;
        const y = a * sin + b * cos;
        if (!inside(outline, x, y)) return [[x, y], -1];
        for (const hole of holes) if (inside(hole, x, y)) return [[x, y], -1];
        return [[x, y], tone(x, y) - wait];
      }, width, ink);
    }
    return this;
  }

  /**
   * Hatching over a surface that is given by its height: the lines climb over every bump, and they close up
   * where the surface turns away from the light. `lean` is the direction of the lines.
   */
  mold(
    outline: readonly Pt[],
    height: (x: number, y: number) => number,
    options: { gap: number; width: number; lean?: number; climb?: number; dark?: number; steep?: number; ink?: Ink; holes?: readonly (readonly Pt[])[]; also?: (x: number, y: number) => number },
  ): this {
    const { gap, width, lean = 0, climb = 0.35, dark = 0, steep = 1, ink = 'shade', holes = [], also } = options;
    const cos = Math.cos(lean);
    const sin = Math.sin(lean);
    let a0 = Infinity;
    let a1 = -Infinity;
    let b0 = Infinity;
    let b1 = -Infinity;
    for (const [x, y] of outline) {
      const a = x * cos + y * sin;
      const b = -x * sin + y * cos;
      a0 = Math.min(a0, a);
      a1 = Math.max(a1, a);
      b0 = Math.min(b0, b);
      b1 = Math.max(b1, b);
    }
    const step = Math.max(0.8, gap * 0.4);
    const parts = Math.max(6, Math.min(140, Math.round((a1 - a0) / 2.6)));
    const reach = climb * (b1 - b0) * 0.6;
    for (let row = Math.floor(b0 / gap); row <= Math.ceil((b1 + reach) / gap); row += 1) {
      const wait = waitOf(row);
      this.broken(parts, (t) => {
        const a = lerp(a0, a1, t);
        const b = row * gap;
        const x0 = a * cos - b * sin;
        const y0 = a * sin + b * cos;
        const up = climb * height(x0, y0);
        const x = x0 + sin * up;
        const y = y0 - cos * up;
        if (!inside(outline, x, y)) return [[x, y], -1];
        for (const hole of holes) if (inside(hole, x, y)) return [[x, y], -1];
        const gx = ((height(x + step, y) - height(x - step, y)) / (2 * step)) * steep;
        const gy = ((height(x, y + step) - height(x, y - step)) / (2 * step)) * steep;
        const size = Math.hypot(gx, gy, 1);
        const lit = (-gx * LIGHT[0] - gy * LIGHT[1] + LIGHT[2]) / size;
        return [[x, y], clamp((0.62 - lit) / 1.15) + dark + (also ? also(x, y) : 0) - wait];
      }, width, ink);
    }
    return this;
  }

  /** The shadow that another plate throws on the ground behind it: hatching inside its moved silhouette. */
  shadow(other: Plate, dx: number, dy: number, angle: number, gap: number, width: number, within: (x: number, y: number) => boolean = () => true): this {
    const forms = other.cuts.filter(({ ink }) => ink === 'cover').map(({ data }) => {
      const points: Pt[] = [];
      let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
      for (let index = 0; index < data.length; index += 2) {
        const [x, y] = [data[index] + dx, data[index + 1] + dy];
        points.push([x, y]);
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
      return { points, x0, y0, x1, y1 };
    });
    if (!forms.length) return this;
    const [left, top, right, low] = [Math.min(...forms.map((f) => f.x0)), Math.min(...forms.map((f) => f.y0)), Math.max(...forms.map((f) => f.x1)), Math.max(...forms.map((f) => f.y1))];
    return this.hatch([[left, top], [right, top], [right, low], [left, low]], angle, gap, width, {
      ink: 'shadow',
      tone: (x, y) => (within(x, y) && forms.some((f) => x > f.x0 && x < f.x1 && y > f.y0 && y < f.y1 && inside(f.points, x, y)) ? 2 : -1),
    });
  }

  /** Adds the cuts of another plate, moved, scaled, turned or mirrored on the way. */
  add(other: Plate, x = 0, y = 0, scaleX = 1, scaleY = Math.abs(scaleX), turn = 0, ink?: Partial<Record<Ink, Ink>>): this {
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    const wide = Math.sqrt(Math.abs(scaleX * scaleY));
    for (const source of other.cuts) {
      const size = source.ink === 'cover' ? 2 : 3;
      const data = new Float32Array(source.data);
      for (let index = 0; index < data.length; index += size) {
        const sx = data[index] * scaleX;
        const sy = data[index + 1] * scaleY;
        data[index] = x + sx * cos - sy * sin;
        data[index + 1] = y + sx * sin + sy * cos;
        if (size === 3) data[index + 2] *= wide;
      }
      this.cuts.push({ ink: ink?.[source.ink] ?? source.ink, data, edge: source.edge });
    }
    return this;
  }

  /**
   * Runs of cuts with the same ink, in the order in which they lie on the plate. With `swell` below 1 folds
   * and hatching are thinner, down to nothing at 0, and of every form only a thin outline is left.
   */
  runs<T extends PathSink>(create: () => T, swell = 1): { ink: Ink; path: T }[] {
    const out: { ink: Ink; path: T }[] = [];
    this.cuts.forEach((item) => {
      const wide = item.edge ? lerp(0.74, 1, swell) : swell;
      if (wide <= 0.02 && item.ink !== 'cover') return;
      let run = out[out.length - 1];
      if (!run || run.ink !== item.ink) {
        run = { ink: item.ink, path: create() };
        out.push(run);
      }
      if (item.ink === 'cover') traceCover(run.path, item.data);
      else traceCut(run.path, item.data, wide);
    });
    return out;
  }

  /** Trace the finished plate once, independently of when it first appears. */
  prepare(): { ink: Ink; path: Path2D }[] {
    return this.paths ??= this.runs(() => new Path2D());
  }

  /** Draws the plate; with swell below 1 its hatching is still thin. */
  draw(ctx: CanvasRenderingContext2D, palette: Palette, swell = 1): void {
    const runs = swell < 0.995 ? this.runs(() => new Path2D(), swell) : this.prepare();
    for (const run of runs) {
      ctx.fillStyle = palette[run.ink];
      ctx.fill(run.path);
    }
  }
}

function traceCover(path: PathSink, data: Float32Array): void {
  path.moveTo(data[0], data[1]);
  for (let index = 2; index < data.length; index += 2) path.lineTo(data[index], data[index + 1]);
  path.closePath();
}

function traceCut(path: PathSink, data: Float32Array, wide: number): void {
  const count = data.length / 3;
  const xs: number[] = [];
  const ys: number[] = [];
  for (let index = 0; index < count; index += 1) {
    const a = Math.max(0, index - 1) * 3;
    const b = Math.min(count - 1, index + 1) * 3;
    const dx = data[b] - data[a];
    const dy = data[b + 1] - data[a + 1];
    const span = Math.hypot(dx, dy) || 1;
    const half = data[index * 3 + 2] * wide;
    const nx = (-dy / span) * half;
    const ny = (dx / span) * half;
    const x = data[index * 3];
    const y = data[index * 3 + 1];
    if (index === 0) path.moveTo(x + nx, y + ny);
    else path.lineTo(x + nx, y + ny);
    xs.push(x - nx);
    ys.push(y - ny);
  }
  for (let index = count - 1; index >= 0; index -= 1) path.lineTo(xs[index], ys[index]);
  path.closePath();
}
