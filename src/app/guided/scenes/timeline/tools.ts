/*
 * What the things on the strip are built with. Every thing is drawn round its
 * own foot: x = 0 is the place it stands for, y = 0 the ground, and y runs
 * down. Measures are units; k says how many pixels a unit has, so that lines
 * keep their distance and their weight when a thing stands smaller on a phone.
 */

import { Body, Plate, TAU, chance, clamp, curve, ellipse, lerp, mixPt, profile } from '../aion/engrave';
import type { Ink, Pt } from '../aion/engrave';
import { bush, cypress, palm, roundTree } from '../paradise/flora';

export type { Ink, Pt };
export { Body, Plate, TAU, chance, clamp, curve, ellipse, lerp, mixPt, profile };

type Tone = (x: number, y: number) => number;
/** The cuts of any plate of the book: the chapters each have a copy of the tools, with the same kind of cuts. */
export type Cuts = { readonly cuts: readonly { readonly ink: string; readonly data: Float32Array }[] };

/** Straight edges get points at short distances, so that the outline can change its weight on the way. */
export function dense(points: readonly Pt[], step = 5): Pt[] {
  const out: Pt[] = [];
  points.forEach((a, index) => {
    const b = points[(index + 1) % points.length];
    const parts = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let part = 0; part < parts; part += 1) out.push(mixPt(a, b, part / parts));
  });
  return out;
}

/** Light comes from the left: the dark grows from x0 to x1. */
export const rise = (x0: number, x1: number, low = 0, high = 0.92): Tone => (x) => lerp(low, high, clamp((x - x0) / (x1 - x0)) ** 1.5);

/** An opening with a round arch. */
export const arch = (cx: number, base: number, half: number, spring: number, parts = 12): Pt[] => [
  [cx - half, base],
  ...Array.from({ length: parts + 1 }, (_, index) => {
    const angle = Math.PI - (Math.PI * index) / parts;
    return [cx + Math.cos(angle) * half, spring - Math.sin(angle) * half] as Pt;
  }),
  [cx + half, base],
];

/** An opening with a pointed arch. */
export const pointed = (cx: number, base: number, half: number, spring: number, high: number, parts = 8): Pt[] => {
  const side = (way: 1 | -1): Pt[] => Array.from({ length: parts + 1 }, (_, index) => {
    const t = index / parts;
    return [cx - way * half * (1 - t ** 1.75), spring - high * Math.sin((t * Math.PI) / 2)] as Pt;
  });
  return [[cx - half, base], ...side(1), ...side(-1).reverse().slice(1), [cx + half, base]];
};

export const box = (x0: number, y0: number, x1: number, y1: number): Pt[] => [[x0, y1], [x0, y0], [x1, y0], [x1, y1]];

export class Burin {
  readonly plate = new Plate();

  constructor(readonly k: number, readonly w: number) {}

  on(points: readonly Pt[]): Pt[] {
    return points.map(([x, y]) => [x * this.k, y * this.k] as Pt);
  }

  /** A closed form with straight edges: black, shaded by its tone, outlined. */
  wall(shape: readonly Pt[], tone?: Tone, look: { angle?: number; gap?: number; thin?: number; thick?: number; ink?: Ink } = {}): this {
    const { angle = 0, gap = 2.6, thin = 0.8, thick = 1.6, ink = 'line' } = look;
    const { plate, k, w } = this;
    const outline = dense(this.on(shape));
    plate.cover(outline);
    if (tone) plate.hatch(outline, angle, gap, w * 0.58, { tone: (x, y) => tone(x / k, y / k), ink: ink === 'accent' ? 'accentShade' : 'shade' });
    plate.contour(outline, w * thin, w * thick, ink);
    return this;
  }

  /** The same for a form with bent edges. */
  mass(points: readonly Pt[], tone?: Tone, look: { angle?: number; gap?: number; bend?: number; thin?: number; thick?: number; ink?: Ink } = {}): this {
    const { angle = 0, gap = 2.6, bend = 0, thin = 0.8, thick = 1.7, ink = 'line' } = look;
    const { plate, k, w } = this;
    const outline = curve(this.on(points), true, 7);
    plate.cover(outline);
    if (tone) plate.hatch(outline, angle, gap, w * 0.58, { bend, tone: (x, y) => tone(x / k, y / k), ink: ink === 'accent' ? 'accentShade' : 'shade' });
    plate.contour(outline, w * thin, w * thick, ink);
    return this;
  }

  /** A roof: lines run down its slope. */
  roof(shape: readonly Pt[], low = 0.4, angle = Math.PI / 2): this {
    return this.wall(shape, (x, y) => low + 0.24 * Math.sin(x / 13) * Math.sin(y / 7 + x / 29), { angle, gap: 2.4, thick: 1.7 });
  }

  /** Into an opening one looks as into the dark: it stays black. */
  hole(shape: readonly Pt[], width = 1.1): this {
    const outline = dense(this.on(shape), 4);
    this.plate.cover(outline).cut([...outline, outline[0]], () => this.w * width);
    return this;
  }

  /** An even line. */
  line(points: readonly Pt[], width = 1, ink: Ink = 'line'): this {
    this.plate.cut(this.on(points), () => this.w * width, ink);
    return this;
  }

  /** A bent line that swells and runs out. */
  stroke(points: readonly Pt[], width = 1, ink: Ink = 'line'): this {
    this.plate.cut(curve(this.on(points)), this.w * width, ink);
    return this;
  }

  /** Courses of cut stone; only some of the joints are drawn. */
  stones(x0: number, y0: number, x1: number, y1: number, course: number, block: number, seed: number, share = 0.45): this {
    if (course * this.k < 4.4) return this;
    const random = chance(seed);
    const rows = Math.max(1, Math.round((y1 - y0) / course));
    for (let row = 0; row < rows; row += 1) {
      const top = lerp(y0, y1, row / rows);
      const low = lerp(y0, y1, (row + 1) / rows);
      for (let x = x0 + (row % 2 ? 0.4 : 0.9) * block; x < x1 - 2; x += block * lerp(0.8, 1.2, random())) {
        if (random() < share) this.line([[x, top], [x, low]], 0.5, 'shade');
        if (row && random() < share) this.line([[x, top], [Math.min(x1, x + block * lerp(0.6, 1.5, random())), top]], 0.55, 'shade');
      }
    }
    return this;
  }

  /** A column with flutes, a head and a foot. */
  column(x: number, foot: number, top: number, half: number, flutes = 4): this {
    const high = foot - top;
    const cap = Math.min(high * 0.1, half * 1.3);
    const shaft: Pt[] = [[x - half, foot - cap * 0.6], [x - half * 0.84, top + cap], [x + half * 0.84, top + cap], [x + half, foot - cap * 0.6]];
    this.wall(shaft, undefined, { thin: 0.9, thick: 1.9 });
    for (let flute = 1; flute < flutes; flute += 1) {
      const v = -1 + (2 * flute) / flutes;
      this.line([[x + v * half * 0.92, foot - cap * 0.6], [x + v * half * 0.78, top + cap]], lerp(0.5, 1.05, flute / flutes), 'shade');
    }
    this.wall(box(x - half * 1.35, foot - cap * 0.6, x + half * 1.35, foot), undefined, { thick: 1.4 });
    this.wall([[x - half * 0.84, top + cap], [x - half * 1.4, top + cap * 0.35], [x - half * 1.4, top], [x + half * 1.4, top], [x + half * 1.4, top + cap * 0.35], [x + half * 0.84, top + cap]], undefined, { thick: 1.5 });
    return this;
  }

  /** A row of openings, spread evenly. */
  windows(x0: number, x1: number, sill: number, count: number, half: number, high: number, kind: 'round' | 'flat' | 'point' = 'flat'): this {
    for (let index = 0; index < count; index += 1) {
      const x = lerp(x0, x1, (index + 0.5) / count);
      if (kind === 'round') this.hole(arch(x, sill, half, sill - high + half, 7), 0.95);
      else if (kind === 'point') this.hole(pointed(x, sill, half, sill - high + half * 1.5, half * 1.5, 4), 0.95);
      else this.hole(box(x - half, sill - high, x + half, sill), 0.95);
    }
    return this;
  }

  /** A block of a house with a flat roof, seen a little from the right and from above. */
  cube(x: number, y: number, wide: number, tall: number, deep: number, seed = 1): this {
    const random = chance(seed);
    const up = deep * 0.34;
    const top = y - tall;
    this.wall([[x, top], [x + deep, top - up], [x + wide + deep, top - up], [x + wide, top]], undefined, { thick: 1.1 });
    this.wall([[x + wide, y], [x + wide, top], [x + wide + deep, top - up], [x + wide + deep, y - up]], () => 0.86, { angle: Math.PI / 2, gap: 2.3 });
    this.wall(box(x, top, x + wide, y), rise(x, x + wide, -0.1, 0.42));
    const count = Math.max(1, Math.round(wide / 16));
    for (let index = 0; index < count; index += 1) {
      const cx = x + (wide * (index + 0.5)) / count;
      if (random() < 0.42) this.hole(arch(cx, y, 3.6, y - 9, 6), 1);
      else if (random() < 0.85) this.hole(box(cx - 2.2, top + tall * 0.26, cx + 2.2, top + tall * 0.26 + 6), 0.9);
    }
    return this;
  }

  /** A dome on its drum. */
  dome(x: number, y: number, half: number, high: number, tip = 6): this {
    const shape: Pt[] = Array.from({ length: 17 }, (_, index) => {
      const angle = Math.PI - (Math.PI * index) / 16;
      return [x + Math.cos(angle) * half, y - Math.sin(angle) ** 0.86 * high] as Pt;
    });
    this.wall([...shape], undefined, { thin: 0.9, thick: 1.8 });
    for (const v of [-0.62, -0.24, 0.16, 0.5, 0.76]) {
      this.plate.cut(this.on(Array.from({ length: 9 }, (_, index) => {
        const a = (index / 8) * (Math.PI / 2) * 0.94;
        return [x + v * half * Math.cos(a), y - Math.sin(a) ** 0.86 * high] as Pt;
      })), this.w * (v > 0 ? 1.1 : 0.7), 'shade');
    }
    if (tip) this.line([[x, y - high], [x, y - high - tip]], 1.3);
    return this;
  }

  /** A house with a gable to the front; its long side with the roof runs back to the right. */
  house(x: number, y: number, wide: number, tall: number, peak: number, deep: number, look: { seed?: number; door?: boolean; beams?: boolean; floors?: number; lit?: number } = {}): this {
    const { seed = 1, door = true, beams = false, floors = 1 } = look;
    const random = chance(seed);
    const up = deep * 0.26;
    const top = y - tall;
    const mid = x + wide / 2;
    if (deep) {
      this.wall([[x + wide, y], [x + wide, top], [x + wide + deep, top - up], [x + wide + deep, y - up]], () => 0.82, { angle: Math.PI / 2, gap: 2.4 });
      this.roof([[mid, top - peak], [x + wide + 3, top + 3], [x + wide + deep + 3, top - up + 3], [mid + deep, top - peak - up]], 0.5, 1.2);
    }
    this.wall([[x, y], [x, top], [mid, top - peak], [x + wide, top], [x + wide, y]], rise(x, x + wide, -0.12, 0.44));
    this.line([[x - 3, top + 4], [mid, top - peak - 1], [x + wide + 3, top + 4]], 1.9);
    if (beams && this.k > 0.6) {
      for (let floor = 0; floor <= floors; floor += 1) this.line([[x, lerp(top, y, floor / floors)], [x + wide, lerp(top, y, floor / floors)]], 0.9);
      this.line([[mid, top - peak], [mid, top]], 0.8).line([[x + wide * 0.22, top - peak * 0.42], [x + wide * 0.78, top - peak * 0.42]], 0.8);
    }
    const count = Math.max(1, Math.round(wide / 15));
    for (let floor = 0; floor < floors; floor += 1) {
      const sill = lerp(top, y, (floor + 0.68) / floors);
      for (let index = 0; index < count; index += 1) {
        const cx = x + (wide * (index + 0.5)) / count;
        if (door && floor === floors - 1 && index === Math.floor(count / 2)) this.hole(box(cx - 3.4, y - Math.min(13, tall * 0.6), cx + 3.4, y));
        else if (random() < 0.9) this.hole(box(cx - 2.3, sill - 7, cx + 2.3, sill), 0.9);
      }
    }
    if (peak > 14) this.hole(box(mid - 2, top - peak * 0.36, mid + 2, top - peak * 0.36 + 6), 0.9);
    return this;
  }

  /** Smoke: a few long lines that rise from one place, sway and part. */
  smoke(x: number, y: number, high: number, lean: number, wide: number, seed: number, count = 6): this {
    const random = chance(seed);
    const phase = random() * TAU;
    for (let strand = 0; strand < count; strand += 1) {
      const v = -1 + (2 * (strand + 0.5)) / count;
      const from = random() * 0.12;
      const to = lerp(0.72, 1, random());
      const points: Pt[] = Array.from({ length: 30 }, (_, index) => {
        const t = lerp(from, to, index / 29);
        const sway = Math.sin(t * 7.4 + phase + v * 0.5) * wide * 0.5 * t;
        const curl = Math.sin(t * 15 + strand * 1.9 + phase) * wide * 0.16 * t;
        return [x + lean * t ** 1.25 + sway + curl + v * lerp(2, wide * 0.55, t ** 0.8), y - high * t];
      });
      this.plate.cut(this.on(points), (t) => this.w * (strand % 2 ? 0.75 : 1.15) * Math.min(1, 0.3 + 3 * t) * (1 - 0.7 * t), strand % 2 ? 'shade' : 'line');
    }
    return this;
  }

  /** A small fire of three tongues. */
  fire(x: number, y: number, size: number, ink: Ink = 'accent'): this {
    for (const [dx, tall, lean] of [[-0.42, 0.72, -0.12], [0.4, 0.66, 0.16], [0, 1.25, 0.06]] as const) {
      const at = (a: number, b: number): Pt => [x + (dx + a) * size, y - b * size];
      this.mass([at(-0.26, 0), at(-0.3, tall * 0.4), at(lean - 0.05, tall), at(0.26, tall * 0.42), at(0.24, 0)], undefined, { thin: 1, thick: 1.4, ink });
      this.stroke([at(0, 0.06), at(-0.04, tall * 0.32), at(lean * 0.6, tall * 0.62)], 0.9, ink);
    }
    return this;
  }

  /** Stones of different size in a heap; the heap is highest in its middle. */
  rubble(x0: number, x1: number, y: number, high: number, seed: number, size = 9): this {
    const random = chance(seed);
    const count = Math.round(((x1 - x0) * (high + size)) / (size * size * 0.9));
    const places = Array.from({ length: count }, () => {
      const u = random();
      return { x: lerp(x0, x1, u), up: random() * high * Math.sin(Math.PI * clamp(u, 0.04, 0.96)) };
    }).sort((a, b) => b.up - a.up);
    for (const { x, up } of places) {
      const r = size * lerp(0.45, 1, random());
      const turn = random() * TAU;
      const shape = Array.from({ length: 5 }, (_, corner) => {
        const angle = turn + (corner / 5) * TAU;
        const reach = r * lerp(0.75, 1.1, random());
        return [x + Math.cos(angle) * reach, y - up - r * 0.4 + Math.sin(angle) * reach * 0.72] as Pt;
      });
      this.wall(shape, (px, py) => 0.12 + (px - x) / (1.5 * r) + (py - y + up + r * 0.4) / (1.4 * r), { angle: 0.5, gap: 2.2, thick: 1.7 });
    }
    return this;
  }

  /** Rows of short waves. */
  water(x0: number, x1: number, y0: number, y1: number, seed: number, rows = 4): this {
    const random = chance(seed);
    for (let row = 0; row < rows; row += 1) {
      const y = lerp(y0, y1, rows > 1 ? row / (rows - 1) : 0);
      const phase = random() * TAU;
      const parts = Math.max(20, Math.round((x1 - x0) / 5));
      this.plate.broken(parts, (t) => {
        const x = lerp(x0, x1, t);
        const end = Math.min(1, Math.min(t, 1 - t) * 12);
        return [[x * this.k, (y + 1.5 * Math.sin(x / 11 + phase)) * this.k], end * (0.5 + 0.55 * Math.sin(x / 34 + phase * 3 + row * 2.2)) - 0.1];
      }, this.w * lerp(0.8, 1.15, row / rows), row % 2 ? 'shade' : 'line');
    }
    return this;
  }

  /** Trees of the garden in chapter 13. */
  tree(kind: 'round' | 'cypress' | 'palm' | 'bush', x: number, y: number, high: number, seed: number): this {
    const make = { round: roundTree, cypress, palm, bush }[kind];
    return this.bring(make(high * this.k, seed, this.w), x, y);
  }

  /** A fir: boughs that hang on both sides of the stem. */
  fir(x: number, y: number, high: number, seed: number): this {
    const random = chance(seed);
    const rows = Math.max(6, Math.round((high * this.k) / 5));
    this.plate.cover(this.on([[x - high * 0.2, y - high * 0.08], [x, y - high], [x + high * 0.2, y - high * 0.08]]));
    this.line([[x, y], [x, y - high]], 1.2);
    for (let row = 0; row < rows; row += 1) {
      const t = (row + 0.6) / rows;
      const wide = high * 0.23 * t * lerp(0.82, 1.12, random());
      const top = y - high + high * 0.92 * t;
      for (const side of [-1, 1]) {
        for (const part of [1, 0.6]) this.plate.cut(curve(this.on([[x, top - wide * 0.34], [x + side * wide * 0.5 * part, top - wide * 0.02], [x + side * wide * part, top + wide * 0.24 * part]])), (s) => this.w * (side > 0 ? 1.5 : 1) * (1 - 0.6 * s), part < 1 ? 'shade' : 'line');
      }
    }
    return this;
  }

  /** Brings in something from another plate of the book, drawn in pixels. */
  bring(source: Cuts, x = 0, y = 0, scale = 1, mirror = false, ink?: Partial<Record<Ink, Ink>>, turn = 0): this {
    this.plate.add(source as unknown as Plate, x * this.k, y * this.k, mirror ? -scale : scale, scale, turn, ink);
    return this;
  }
}
