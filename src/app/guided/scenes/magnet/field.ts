/* The needles: where they lie, how they turn toward a pull, and how they are drawn. */

import { clamp, inside, scatter } from './forms';
import type { Pt } from './forms';

/** Lines of pull that run from one end to the other, as between two poles. */
export interface Link {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  weight: number;
}

/** A place that the needles around it point to. */
export interface Pole {
  x: number;
  y: number;
  weight: number;
}

export interface Pull {
  /** Length that the strength is measured in: the size of the picture. */
  unit: number;
  links: Link[];
  poles: Pole[];
  /** Needles lie along circles around this place. */
  ring: Pole;
  /** Weight of the loose current that needles follow where no pull reaches them. */
  current: number;
  time: number;
}

/* Results of the last reading. Plain numbers keep thousands of readings per frame cheap. */
let readAngle = 0;
let readStrength = 0;

function read(pull: Pull, x: number, y: number): void {
  /* Needles have two equal ends, so directions are added at twice their angle. */
  let c = 0;
  let s = 0;
  const near = pull.unit * 0.02;
  const add = (ex: number, ey: number, weight: number): void => {
    const size = Math.hypot(ex, ey);
    if (size < 1e-9) return;
    c += ((ex * ex - ey * ey) / size) * weight;
    s += ((2 * ex * ey) / size) * weight;
  };
  for (const link of pull.links) {
    if (link.weight < 0.004) continue;
    const ax = x - link.ax;
    const ay = y - link.ay;
    const bx = x - link.bx;
    const by = y - link.by;
    const a = 1 / Math.max(near * near, ax * ax + ay * ay);
    const b = 1 / Math.max(near * near, bx * bx + by * by);
    add(ax * a - bx * b, ay * a - by * b, link.weight * pull.unit);
  }
  for (const pole of pull.poles) {
    if (pole.weight < 0.004) continue;
    const dx = x - pole.x;
    const dy = y - pole.y;
    const d = 1 / Math.max(near * near, dx * dx + dy * dy);
    add(dx * d, dy * d, pole.weight * pull.unit);
  }
  readStrength = Math.hypot(c, s);
  if (pull.ring.weight > 0.004) {
    const dx = x - pull.ring.x;
    const dy = y - pull.ring.y;
    const size = Math.hypot(dx, dy) || 1;
    add(-dy / size, dx / size, pull.ring.weight);
  }
  if (pull.current > 0.004) {
    const u = 1 / pull.unit;
    const way =
      0.3 * Math.sin(x * u * 6.4 + y * u * 9.1 + pull.time * 0.42) +
      0.24 * Math.sin(y * u * 15.7 - x * u * 3.3 + pull.time * 0.31) +
      0.1 * Math.sin(x * u * 21 - pull.time * 0.6);
    c += Math.cos(2 * way) * pull.current;
    s += Math.sin(2 * way) * pull.current;
  }
  readAngle = 0.5 * Math.atan2(s, c);
}

/** The way a needle settles at a place, and how strongly it is held there. */
export function pullAt(pull: Pull, x: number, y: number): { angle: number; strength: number } {
  read(pull, x, y);
  return { angle: readAngle, strength: readStrength };
}

/** The smaller turn from one needle direction to another; both ends of a needle count as the same. */
export function turnBetween(from: number, to: number): number {
  let turn = (to - from) % Math.PI;
  if (turn > Math.PI / 2) turn -= Math.PI;
  if (turn < -Math.PI / 2) turn += Math.PI;
  return turn;
}

/* ---------- where the needles lie ---------- */

/** Loosely scattered places in a rectangle, at even density. */
export function scattered(x0: number, y0: number, x1: number, y1: number, gap: number): Pt[] {
  const out: Pt[] = [];
  const row = gap * 0.87;
  let index = 0;
  for (let line = 0; y0 + (line + 0.4) * row < y1; line += 1) {
    for (let x = x0 + (line % 2 ? gap * 0.5 : 0); x < x1; x += gap) {
      index += 1;
      out.push([x + (scatter(index, 51) - 0.5) * gap * 0.75, y0 + (line + 0.4) * row + (scatter(index, 52) - 0.5) * row * 0.75]);
    }
  }
  return out;
}

export function within(places: readonly Pt[], shape: readonly Pt[], yes = true): Pt[] {
  return places.filter((p) => inside(shape, p[0], p[1]) === yes);
}

/** Interlock the tips in one narrow ring. Leave space before the distant rows. */
export function rows(x: number, y: number, radius: number, gap: number, width: number, height: number, limit: number): Pt[] {
  const out: Pt[] = [];
  const far = Math.hypot(width, height) / 2 + gap;
  const around = (r: number, count: number, shift: number): void => {
    for (let index = 0; index < count; index += 1) {
      const angle = ((index + shift) / count) * Math.PI * 2;
      const px = x + Math.cos(angle) * r;
      const py = y + Math.sin(angle) * r;
      if (px > -gap && px < width + gap && py > -gap && py < height + gap) out.push([px, py]);
    }
  };
  const count = Math.round((Math.PI * 2 * radius) / gap);
  const inset = gap * 0.17;
  around(radius, count, 0);
  around(radius - inset, count, 0.5);
  around(radius + inset, count, 0.5);
  for (let r = radius + gap * 1.5; r < far && out.length < limit; r += gap) {
    around(r, Math.round((Math.PI * 2 * r) / (gap * 1.12)), 0);
  }
  return out.slice(0, limit);
}

export interface Bed {
  x: Float32Array;
  y: Float32Array;
  /** 0 for a needle that has no place in this bed. */
  shown: Float32Array;
}

/**
 * Gives every needle its place in a new bed so that neighbours stay
 * neighbours and the whole field moves like one stream.
 */
export function bedOf(places: readonly Pt[], first: readonly Pt[], order: 'columns' | 'angle', x: number, y: number): Bed {
  const count = first.length;
  const rank = (points: readonly Pt[]): number[] => {
    const list = points.map((_, index) => index);
    if (order === 'angle') {
      const key = points.map((p) => Math.atan2(p[0] - x, y - p[1]));
      return list.sort((a, b) => key[a] - key[b]);
    }
    list.sort((a, b) => points[a][0] - points[b][0]);
    const column = Math.max(1, Math.ceil(points.length / Math.max(1, Math.round(Math.sqrt(points.length)))));
    const out: number[] = [];
    for (let start = 0; start < list.length; start += column) {
      out.push(...list.slice(start, start + column).sort((a, b) => points[a][1] - points[b][1]));
    }
    return out;
  };
  const bed: Bed = { x: new Float32Array(count), y: new Float32Array(count), shown: new Float32Array(count) };
  if (!places.length) return bed;
  const from = rank(first);
  const to = rank(places);
  const all = places.length >= count;
  let used = -1;
  for (let index = 0; index < count; index += 1) {
    const goal = Math.min(places.length - 1, Math.floor((index * places.length) / count));
    const needle = from[index];
    bed.x[needle] = places[to[goal]][0];
    bed.y[needle] = places[to[goal]][1];
    bed.shown[needle] = all || goal !== used ? 1 : 0;
    used = goal;
  }
  return bed;
}

/* ---------- the living field ---------- */

export interface Look {
  /** Brightness from 0 to 1 and the share of gold from 0 to 1. */
  light: number;
  gold: number;
}

/** Room that stays free of needles, such as the box of a label. */
export interface Clear {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  weight: number;
}

const TONES = 9;

export class Needles {
  readonly count: number;
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly angle: Float32Array;
  readonly strength: Float32Array;
  private readonly shown: Float32Array;
  private readonly spin: Float32Array;
  private readonly fromX: Float32Array;
  private readonly fromY: Float32Array;
  private readonly fromShown: Float32Array;
  private readonly wait: Float32Array;
  private readonly length: Float32Array;
  private readonly shade: Float32Array;
  private bed: Bed;

  constructor(
    bed: Bed,
    readonly gap: number,
  ) {
    const count = bed.x.length;
    this.count = count;
    this.bed = bed;
    this.x = Float32Array.from(bed.x);
    this.y = Float32Array.from(bed.y);
    this.shown = Float32Array.from(bed.shown);
    this.fromX = Float32Array.from(bed.x);
    this.fromY = Float32Array.from(bed.y);
    this.fromShown = Float32Array.from(bed.shown);
    this.angle = new Float32Array(count);
    this.spin = new Float32Array(count);
    this.strength = new Float32Array(count);
    this.wait = Float32Array.from({ length: count }, (_, index) => scatter(index, 61));
    /* a few needles lie nearer to the eye and are drawn larger */
    this.length = Float32Array.from({ length: count }, (_, index) => {
      const near = scatter(index, 62);
      return near > 0.93 ? 1.45 : near < 0.3 ? 0.72 : 0.9 + 0.25 * scatter(index, 63);
    });
    this.shade = Float32Array.from({ length: count }, (_, index) => 0.78 + 0.34 * scatter(index, 64));
  }

  /** Send every needle from where it is now to its place in another bed. */
  move(bed: Bed): void {
    this.fromX.set(this.x);
    this.fromY.set(this.y);
    this.fromShown.set(this.shown);
    this.bed = bed;
  }

  /** `t` runs from 0 to 1 while the needles travel. */
  travel(t: number): void {
    const { bed } = this;
    for (let index = 0; index < this.count; index += 1) {
      const p = clamp(t * 1.35 - this.wait[index] * 0.35);
      const k = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      this.x[index] = this.fromX[index] + (bed.x[index] - this.fromX[index]) * k;
      this.y[index] = this.fromY[index] + (bed.y[index] - this.fromY[index]) * k;
      this.shown[index] = this.fromShown[index] + (bed.shown[index] - this.fromShown[index]) * k;
    }
  }

  /** Turn every needle to its final direction at once. */
  settle(pull: Pull): void {
    for (let index = 0; index < this.count; index += 1) {
      read(pull, this.x[index], this.y[index]);
      this.angle[index] = readAngle;
      this.strength[index] = readStrength;
      this.spin[index] = 0;
    }
  }

  /** Turn the needles for a moment of `dt` seconds. Near a pull they snap round and quiver, far from it they follow slowly. */
  turn(pull: Pull, dt: number): void {
    const step = Math.min(dt, 0.034);
    for (let index = 0; index < this.count; index += 1) {
      read(pull, this.x[index], this.y[index]);
      const strength = readStrength;
      this.strength[index] += (strength - this.strength[index]) * Math.min(1, step * 14);
      const stiff = 60 + 340 * clamp((strength + pull.ring.weight * 0.6) / 9);
      const damp = 1.15 * Math.sqrt(stiff);
      this.spin[index] += (turnBetween(this.angle[index], readAngle) * stiff - this.spin[index] * damp) * step;
      this.angle[index] += this.spin[index] * step;
    }
  }

  draw(context: CanvasRenderingContext2D, look: (x: number, y: number, strength: number, out: Look) => void, clears: readonly Clear[], thick: number): void {
    const ivory: number[][] = Array.from({ length: TONES }, () => []);
    const gold: number[][] = Array.from({ length: TONES }, () => []);
    const out: Look = { light: 0, gold: 0 };
    const reach = this.gap * 0.45;
    for (let index = 0; index < this.count; index += 1) {
      const shown = this.shown[index];
      if (shown < 0.03) continue;
      const x = this.x[index];
      const y = this.y[index];
      look(x, y, this.strength[index], out);
      let light = out.light * this.shade[index] * shown;
      for (const clear of clears) {
        if (x > clear.x0 - reach && x < clear.x1 + reach && y > clear.y0 - reach * 0.6 && y < clear.y1 + reach * 0.6) light *= 1 - clear.weight;
      }
      const tone = Math.min(TONES, Math.round(light * TONES));
      if (tone < 1) continue;
      (scatter(index, 65) < out.gold ? gold : ivory)[tone - 1].push(index);
    }
    const lay = (sets: number[][], color: string): void => {
      for (let tone = 0; tone < TONES; tone += 1) {
        const set = sets[tone];
        if (!set.length) continue;
        const light = (tone + 1) / TONES;
        context.fillStyle = `rgba(${color},${light.toFixed(2)})`;
        context.beginPath();
        for (const index of set) {
          const x = this.x[index];
          const y = this.y[index];
          const c = Math.cos(this.angle[index]);
          const s = Math.sin(this.angle[index]);
          const long = this.gap * 0.5 * this.length[index] * (0.86 + 0.3 * light);
          const wide = thick * (0.4 + 0.42 * light) * (this.length[index] > 1.3 ? 1.25 : 1);
          context.moveTo(x - c * long, y - s * long);
          context.lineTo(x - s * wide, y + c * wide);
          context.lineTo(x + c * long, y + s * long);
          context.lineTo(x + s * wide, y - c * wide);
          context.closePath();
        }
        context.fill();
      }
    };
    lay(ivory, '244,240,232');
    lay(gold, '226,186,64');
  }
}
