/*
 * The water. Its surface is made of long strokes that come closer together and
 * grow thinner toward the horizon; in the cut below it a few quiet lines run up
 * to the flanks of the mountain and end there. What the lamp reaches is ivory.
 */

import { HORIZON, ISLES, ROCK_Y, mainSpan } from './compose';
import type { Frame, Look } from './compose';
import { Plate, TAU, chance, clamp, curve, ellipse, lerp, palette, place, smooth } from './engrave';
import type { Pt } from './engrave';
import { FOOT, edgesOf, spanAt } from './mountain';

const DEEP = palette(0);
const GRAY = palette(1);
const IVORY = palette(2);

/** A steady random number for a place in a row. */
function hash(row: number, cell: number, salt: number): number {
  const value = Math.sin(row * 127.1 + cell * 311.7 + salt * 74.7) * 43758.5453;
  return value - Math.floor(value);
}

const ROWS = 17;
const rowAt = (row: number): number => HORIZON - HORIZON * ((row + 0.6) / ROWS) ** 1.62;

/** A field of light: its middle on the water and how far it has opened. */
export interface Lit {
  x: number;
  r: number;
}

/** How much of the light falls on a place of the sea, from 0 to 1. */
function litSea(x: number, y: number, lights: readonly Lit[]): number {
  let most = 0;
  for (const { x: middle, r } of lights) if (r > 2) most = Math.max(most, smooth(1.06, 0.9, Math.hypot((x - middle) / r, (y - ROCK_Y) / (r * 0.105))));
  return most;
}

interface Pen {
  path: Path2D;
  color: string;
  width: number;
}

/** The surface between the horizon and the edge of the cut. */
export function drawSurface(ctx: CanvasRenderingContext2D, frame: Frame, look: Look, seconds: number, lights: readonly Lit[]): void {
  const { x: ox, y: oy, s } = look;
  const left = -ox / s - 8;
  const right = (frame.width - ox) / s + 8;
  const pens = new Map<string, Pen>();
  const pen = (color: string, width: number): Path2D => {
    const key = `${color}${width}`;
    let found = pens.get(key);
    if (!found) {
      found = { path: new Path2D(), color, width };
      pens.set(key, found);
    }
    return found.path;
  };
  for (let row = 0; row < ROWS; row += 1) {
    const y = rowAt(row);
    const near = (row + 0.6) / ROWS;
    /* seen from afar the rows would run together: every second one steps back */
    const gap = (rowAt(row + 1) - y) * s;
    if ((row % 2 && gap < 1.75) || (row % 4 === 2 && gap < 0.95)) continue;
    const long = lerp(12, 44, near);
    const drift = seconds * lerp(0.5, 2.6, near) * (row % 2 ? 1 : 0.7);
    const high = Math.min(2.4, gap * 0.3);
    const first = Math.floor((left - drift) / long);
    const last = Math.ceil((right - drift) / long);
    for (let cell = first; cell <= last; cell += 1) {
      const chanceOf = hash(row, cell, 1);
      const from = cell * long + drift + long * 0.34 * hash(row, cell, 2);
      const span = long * lerp(0.44, 1.02, hash(row, cell, 3));
      const middle = from + span / 2;
      const share = litSea(middle, y, lights);
      if (chanceOf > (share > 0.4 ? 0.95 : 0.74)) continue;
      const heavy = hash(row, cell, 4) > 0.52;
      const width = near > 0.55 ? (heavy ? 1.25 : 0.85) : near > 0.28 ? (heavy ? 0.95 : 0.7) : 0.6;
      const color = share > 0.4 ? (heavy || near > 0.7 ? IVORY.line : IVORY.shade) : near > 0.45 ? (heavy ? GRAY.shade : GRAY.dim) : DEEP.line;
      const path = pen(color, width);
      const parts = 5;
      const lift = high * (heavy ? 1 : 0.6);
      for (let part = 0; part <= parts; part += 1) {
        const u = part / parts;
        const px = ox + (from + span * u) * s;
        const py = oy + y * s - lift * Math.sin(Math.PI * u) + 0.25 * lift * Math.sin(u * 9 + cell);
        if (part) path.lineTo(px, py);
        else path.moveTo(px, py);
      }
    }
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const { path, color, width } of pens.values()) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(path);
  }
  /* the horizon */
  const line = new Path2D();
  line.moveTo(0, oy + HORIZON * s);
  line.lineTo(frame.width, oy + HORIZON * s);
  ctx.strokeStyle = GRAY.dim;
  ctx.lineWidth = 0.8;
  ctx.stroke(line);
}

/* ---------- the cut ---------- */

const swell = (x: number, seconds: number): number => 0.62 * Math.sin(x / 13 + seconds * 0.55) + 0.4 * Math.sin(x / 5.3 - seconds * 0.4) + 0.3 * Math.sin(x / 31 + 1);

/** The edge where the water is cut: the threshold. */
export function drawThreshold(ctx: CanvasRenderingContext2D, frame: Frame, look: Look, seconds: number, lights: readonly Lit[]): void {
  const { x: ox, y: oy, s } = look;
  const size = Math.max(0.7, Math.min(1.5, s ** 0.6));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [offset, width, wave] of [[0, 1.9, 1], [3.4, 0.9, 0.8]] as const) {
    let lit: boolean | null = null;
    ctx.beginPath();
    const flush = (): void => {
      ctx.strokeStyle = lit ? (offset ? IVORY.shade : IVORY.line) : offset ? GRAY.shade : GRAY.line;
      ctx.lineWidth = width;
      ctx.stroke();
      ctx.beginPath();
    };
    for (let px = -4; px <= frame.width + 4; px += 5) {
      const x = (px - ox) / s;
      const y = oy + offset * size + wave * size * 1.5 * swell(x, seconds);
      const now = lights.some(({ x: middle, r }) => Math.abs(x - middle) < r);
      if (lit === null) {
        ctx.moveTo(px, y);
        lit = now;
      } else {
        ctx.lineTo(px, y);
        if (now !== lit) {
          flush();
          ctx.moveTo(px, y);
          lit = now;
        }
      }
    }
    flush();
  }
}

const DEPTHS = [6, 11.5, 18, 26, 35, 46, 58, 72, 88, 106, 127, 151, 178, 209, 244, 283, 327, 376];
/** Rows that fill the wide gaps when the water is seen from near. */
const BETWEEN = [14.6, 21.8, 30.4, 40.4, 51.8, 65, 80, 97];
const OTHERS = ISLES.map(({ x, peak }) => ({ x, edges: edgesOf(peak) }));

/** The rock that stands in the water at a depth, as pairs of a left and a right edge. */
function rocksAt(y: number, others: number): [number, number][] {
  const [left, right] = mainSpan(y);
  const rocks: [number, number][] = [[left, right]];
  if (others > 0.02) for (const { x, edges } of OTHERS) {
    const [a, b] = spanAt(edges, y);
    rocks.push([x + a, x + b]);
  }
  return rocks;
}

/** Long quiet lines in the deep water; they end where the mountain begins. */
export function drawDeep(ctx: CanvasRenderingContext2D, frame: Frame, look: Look, seconds: number): void {
  const { x: ox, y: oy, s, water } = look;
  if (water <= 0.02) return;
  const left = -ox / s - 10;
  const right = (frame.width - ox) / s + 10;
  const step = 9 / s;
  ctx.lineCap = 'round';
  [...DEPTHS, ...BETWEEN].forEach((y, row) => {
    const between = row >= DEPTHS.length;
    if (oy + y * s > frame.height + 4 || (between && s < 1.1)) return;
    if (!between && row % 2 && (DEPTHS[row + 1] ?? 430) * s - y * s < 4) return;
    const rocks = rocksAt(y, look.others);
    const share = Math.min(1, DEPTHS.findIndex((depth) => depth >= y) / DEPTHS.length);
    const long = lerp(64, 150, share);
    const drift = seconds * (row % 2 ? 1.5 : -1.1);
    const path = new Path2D();
    const first = Math.floor((left - drift) / long);
    const last = Math.ceil((right - drift) / long);
    for (let cell = first; cell <= last; cell += 1) {
      if (hash(row + 40, cell, 1) > lerp(0.92, 0.5, share)) continue;
      const from = cell * long + drift + long * 0.3 * hash(row + 40, cell, 2);
      const to = from + long * lerp(0.5, 1, hash(row + 40, cell, 3));
      let open = false;
      for (let x = from; x <= to; x += step) {
        const free = rocks.every(([a, b]) => x < a - 4 || x > b + 4);
        const py = oy + y * s + 0.8 * Math.sin(x / 19 + row) + 0.5 * Math.sin(x / 7 + row * 2);
        if (!free) open = false;
        else if (open) path.lineTo(ox + x * s, py);
        else {
          path.moveTo(ox + x * s, py);
          open = true;
        }
      }
    }
    ctx.globalAlpha = water * lerp(1, 0.5, y / 376) * (between ? smooth(1.1, 2, s) : 1);
    ctx.strokeStyle = y < 30 ? GRAY.dim : DEEP.line;
    ctx.lineWidth = lerp(1, 0.7, share);
    ctx.stroke(path);
  });
  ctx.globalAlpha = 1;
}

/** The floor of the sea, which one can hardly see. */
export function drawFloor(ctx: CanvasRenderingContext2D, frame: Frame, look: Look): void {
  const { x: ox, y: oy, s } = look;
  const strong = look.water * smooth(0.02, 0.5, Math.max(look.rest, look.bright)) * (1 - look.ground);
  if (strong <= 0.02 || oy + FOOT * s > frame.height + 30) return;
  const left = -ox / s - 10;
  const right = (frame.width - ox) / s + 10;
  const path = new Path2D();
  for (let row = 0; row < 5; row += 1) {
    const y = FOOT - 3 + row * 6.5;
    const long = 70 + row * 14;
    for (let cell = Math.floor(left / long); cell <= Math.ceil(right / long); cell += 1) {
      if (row && hash(row + 80, cell, 1) > 0.78 - row * 0.09) continue;
      const from = (cell + 0.3 * hash(row + 80, cell, 2)) * long;
      const span = long * lerp(0.62, 1.02, hash(row + 80, cell, 3));
      for (let part = 0; part <= 8; part += 1) {
        const x = from + (span * part) / 8;
        const py = oy + (y - 2.2 * Math.sin((Math.PI * part) / 8) + 1.6 * Math.sin(x / 47)) * s;
        if (part) path.lineTo(ox + x * s, py);
        else path.moveTo(ox + x * s, py);
      }
    }
  }
  ctx.globalAlpha = strong;
  ctx.strokeStyle = GRAY.dim;
  ctx.lineWidth = 0.9;
  ctx.lineCap = 'round';
  ctx.stroke(path);
  ctx.globalAlpha = 1;
}

/* ---------- surf ---------- */

/** White water round the foot of the rock. The origin is the middle of the tower at the edge of the cut. */
export function surfPlate(k: number, weight: number): Plate {
  const plate = new Plate();
  const random = chance(83);
  const px = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [x * k, y * k] as Pt);
  const fine = k > 1.05;
  const size = fine ? 1 : k > 0.62 ? 1.5 : 2.3;
  /* small scallops cover the lower edge of the rock */
  const scallops = (y: number, from: number, to: number, wide: number, width: number, ink: 'line' | 'shade', hide: boolean): void => {
    let x = from;
    while (x < to) {
      const w = wide * (0.7 + 0.7 * random());
      const h = w * (0.24 + 0.1 * random());
      const base = y + 0.7 * (random() - 0.5);
      const arc = curve([[x, base], [x + w * 0.24, base - h * 0.86], [x + w * 0.62, base - h], [x + w, base + 0.1]], false, 5);
      if (hide) plate.cover(px([[x, base + 3], ...arc, [x + w, base + 3]]));
      plate.cut(px(arc), (t) => weight * width * (0.5 + 0.9 * Math.sin(Math.PI * clamp(0.1 + 0.8 * t))), ink);
      if (fine) plate.cut(px(curve([[x + w * 0.26, base - h * 0.3], [x + w * 0.56, base - h * 0.52], [x + w * 0.82, base - h * 0.1]], false, 4)), weight * width * 0.7, 'shade');
      x += w * (0.86 + 0.2 * random());
    }
  };
  scallops(-0.4, -67, 65, 7 * size, 1.1, 'line', true);
  scallops(1.8, -74, 71, 8.4 * size, 0.95, 'line', true);
  /* spray that climbs the rock on both sides */
  const claw = (x: number, y: number, angle: number, long: number): void => {
    const hook = place(curve([[0, 0], [0.5, -0.32], [0.94, -0.28], [1.12, 0.04]], false, 5), x, y, long, long, angle);
    plate.cut(px(hook), (t) => weight * 1.5 * (1 - 0.8 * t));
  };
  for (const side of [-1, 1]) {
    for (let index = 0; index < (fine ? 9 : 5); index += 1) {
      const t = index / (fine ? 8 : 4);
      const x = side * lerp(64, 50, t);
      claw(x, -1.4 - 4 * t * random(), side < 0 ? -1.9 + 0.7 * random() : -1.5 + 0.7 * random(), lerp(5, 9.5, random()) * (fine ? 1 : 1.15));
    }
    if (fine) {
      for (let drop = 0; drop < 9; drop += 1) {
        const r = 0.3 + 0.4 * random();
        plate.cut(px(ellipse(side * (54 + 16 * random()), -5 - 11 * random(), r, r, 0, 0, TAU, 8)), () => weight * 0.8);
      }
    }
  }
  return plate;
}

/** Water that is thrown up where something breaks through the surface: a crown with a ragged rim and drops that fly off it. The origin lies on the water. */
export function splashPlate(k: number, weight: number): Plate {
  const plate = new Plate();
  const random = chance(41);
  const px = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [x * k, y * k] as Pt);
  const fine = k > 0.95;
  /* rings that run away over the water, open where the light falls */
  for (const [rx, ry, wide] of [[24, 2.6, 1.1], [34, 3.8, 0.8]] as const) {
    for (const [from, to] of [[0.15, 1.2], [Math.PI - 1.2, Math.PI - 0.15]] as const) plate.cut(px(ellipse(0, 2, rx, ry, 0, from, to, 14)), weight * wide);
  }
  const spikes = Array.from({ length: 13 }, () => lerp(3.5, 10.5, random()));
  /** How far the rim is drawn out into a tip at an angle. */
  const drawn = (angle: number): number => {
    const place = (((angle / TAU) % 1) + 1) % 1 * spikes.length;
    const index = Math.floor(place);
    return spikes[index] * (1 - Math.abs(2 * (place - index) - 1)) ** 1.9;
  };
  /** A place on the wall of the crown: around it, and up from the water (0) to the rim (1). */
  const wall = (angle: number, up: number): Pt => {
    const tip = drawn(angle) * smooth(0.3, 1, up);
    const wide = lerp(11.5, 18.5, up ** 1.7) + tip * 0.62;
    return [wide * Math.cos(angle), lerp(1.4, -10.5, up ** 0.85) - tip + lerp(2.2, 4.2, up) * Math.sin(angle)];
  };
  const drop = (x: number, y: number, r: number): void => void plate.cut(px([[x, y - r], [x, y - r * 0.6], [x, y], [x, y + r * 0.6], [x, y + r]]), (t) => k * r * 2 * Math.sqrt(Math.max(0.06, 1 - ([1, 0.6, 0, 0.6, 1][Math.round(t * 4)]) ** 2)));
  /* first the far half, then the near one in front of it */
  for (const start of [Math.PI, 0]) {
    const count = 78;
    const rim = Array.from({ length: count + 1 }, (_, index) => wall(start + (Math.PI * index) / count, 1));
    const foot = Array.from({ length: 15 }, (_, index) => wall(start + Math.PI * (1 - index / 14), 0));
    plate.cover(px([...rim, ...foot]));
    const streaks = fine ? 26 : 15;
    for (let streak = 1; streak < streaks; streak += 1) {
      const angle = start + (Math.PI * (streak + 0.5 * (random() - 0.5))) / streaks;
      const from = lerp(0, 0.35, random());
      plate.cut(px(Array.from({ length: 9 }, (_, index) => wall(angle, lerp(from, lerp(0.8, 0.98, random()), index / 8)))), weight * (start ? 0.6 : 0.8), start || streak % 3 ? 'shade' : 'line');
    }
    plate.cut(px(rim), () => weight * (start ? 1 : 1.35));
  }
  /* drops on the tips and in the air */
  spikes.forEach((high, index) => {
    const angle = ((index + 0.5) / spikes.length) * TAU;
    const [x, y] = wall(angle, 1);
    drop(x, y - 0.4, 0.85);
    if (high > 5) drop(x * lerp(1.06, 1.22, random()), y - lerp(3, 7, random()), lerp(0.55, 0.95, random()));
    if (high > 7.4) drop(x * lerp(1.1, 1.4, random()), y - lerp(7, 13, random()), lerp(0.4, 0.75, random()));
  });
  return plate;
}
