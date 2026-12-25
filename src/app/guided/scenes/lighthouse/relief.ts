/*
 * Rock as a relief: a sheet of heights toward the viewer, built from ridges
 * that fork on their way down and broken into facets. The burin follows the
 * way water would run off; its lines stand close where light falls and stay
 * away where it is dark.
 */

import { chance, clamp, inside, lerp, smooth } from './engrave';
import type { Ink, Plate, Pt } from './engrave';

/** Soft, repeatable unevenness between -1 and 1. */
export function unevenness(seed: number): (x: number, y: number) => number {
  const random = chance(seed);
  const table = Float32Array.from({ length: 256 }, () => random() * 2 - 1);
  const at = (i: number, j: number): number => table[(((i * 37) ^ (j * 101)) + i * 7 + j * 13) & 255];
  return (x, y) => {
    const i = Math.floor(x);
    const j = Math.floor(y);
    const u = (x - i) * (x - i) * (3 - 2 * (x - i));
    const v = (y - j) * (y - j) * (3 - 2 * (y - j));
    const top = at(i, j) + (at(i + 1, j) - at(i, j)) * u;
    const low = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * u;
    return top + (low - top) * v;
  };
}

/** Heights on a coarse lattice. */
export class Relief {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
  readonly cell: number;
  readonly cols: number;
  readonly rows: number;
  readonly data: Float32Array;

  constructor(x0: number, y0: number, x1: number, y1: number, cell: number, floor = -60) {
    this.x0 = x0;
    this.y0 = y0;
    this.x1 = x1;
    this.y1 = y1;
    this.cell = cell;
    this.cols = Math.ceil((x1 - x0) / cell) + 1;
    this.rows = Math.ceil((y1 - y0) / cell) + 1;
    this.data = new Float32Array(this.cols * this.rows).fill(floor);
  }

  /** A ridge from a to b with its height at both ends; its sides fall off evenly. */
  ridge(a: Pt, b: Pt, highA: number, highB: number, fall: number, reach: number): void {
    const { cell, cols, rows, x0, y0, data } = this;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const long = dx * dx + dy * dy || 1e-6;
    const left = Math.max(0, Math.floor((Math.min(a[0], b[0]) - reach - x0) / cell));
    const right = Math.min(cols - 1, Math.ceil((Math.max(a[0], b[0]) + reach - x0) / cell));
    const top = Math.max(0, Math.floor((Math.min(a[1], b[1]) - reach - y0) / cell));
    const low = Math.min(rows - 1, Math.ceil((Math.max(a[1], b[1]) + reach - y0) / cell));
    for (let row = top; row <= low; row += 1) {
      const py = y0 + row * cell - a[1];
      for (let col = left; col <= right; col += 1) {
        const px = x0 + col * cell - a[0];
        let t = (px * dx + py * dy) / long;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const qx = px - dx * t;
        const qy = py - dy * t;
        const high = highA + (highB - highA) * t - fall * Math.sqrt(qx * qx + qy * qy);
        const spot = row * cols + col;
        if (high > data[spot]) data[spot] = high;
      }
    }
  }

  height(x: number, y: number): number {
    const { cols, rows, data, cell } = this;
    let u = (x - this.x0) / cell;
    let v = (y - this.y0) / cell;
    u = u < 0 ? 0 : u > cols - 1.001 ? cols - 1.001 : u;
    v = v < 0 ? 0 : v > rows - 1.001 ? rows - 1.001 : v;
    const i = u | 0;
    const j = v | 0;
    const spot = j * cols + i;
    const top = data[spot] + (data[spot + 1] - data[spot]) * (u - i);
    const low = data[spot + cols] + (data[spot + cols + 1] - data[spot + cols]) * (u - i);
    return top + (low - top) * (v - j);
  }
}

/** Splits a rock face into plane pieces. Every piece has a tilt of its own. */
export class Facets {
  private readonly wide: number;
  private readonly high: number;
  private readonly seed: number;
  private readonly lean: number;

  constructor(seed: number, wide: number, high: number, lean = 0) {
    this.seed = seed;
    this.wide = wide;
    this.high = high;
    this.lean = lean;
  }

  private static hash(i: number, j: number, k: number): number {
    let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 2147483647)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  /** The number of the piece in which a place lies. */
  at(x: number, y: number): readonly [i: number, j: number] {
    const u = (x + this.lean * y) / this.wide;
    const v = y / this.high;
    const i0 = Math.floor(u);
    const j0 = Math.floor(v);
    let best = Infinity;
    let bi = i0;
    let bj = j0;
    for (let j = j0 - 1; j <= j0 + 1; j += 1) {
      for (let i = i0 - 1; i <= i0 + 1; i += 1) {
        const du = u - i - 0.1 - 0.8 * Facets.hash(i, j, this.seed);
        const dv = v - j - 0.1 - 0.8 * Facets.hash(i, j, this.seed + 1);
        const far = du * du + dv * dv;
        if (far < best) {
          best = far;
          bi = i;
          bj = j;
        }
      }
    }
    return [bi, bj];
  }

  tilt([i, j]: readonly [number, number]): Pt {
    return [2 * Facets.hash(i, j, this.seed + 2) - 1, 2 * Facets.hash(i, j, this.seed + 3) - 1];
  }
}

/** The finished rock face: for every place its slope and the light on it. */
export interface Face {
  x0: number;
  y0: number;
  cell: number;
  cols: number;
  rows: number;
  dx: Float32Array;
  dy: Float32Array;
  light: Float32Array;
}

export interface Finish {
  cell: number;
  box: readonly [number, number, number, number];
  /** Adds what the ridges do not have: facets, steps and small unevenness. Gives the slope to the right and downward. */
  slope: (x: number, y: number, dx: number, dy: number) => Pt;
  light: (x: number, y: number, dx: number, dy: number) => number;
}

export function* faceOf(relief: Relief, finish: Finish): Generator<void, Face> {
  const { cell, box, slope, light } = finish;
  const [x0, y0, x1, y1] = box;
  const cols = Math.ceil((x1 - x0) / cell) + 1;
  const rows = Math.ceil((y1 - y0) / cell) + 1;
  const face: Face = { x0, y0, cell, cols, rows, dx: new Float32Array(cols * rows), dy: new Float32Array(cols * rows), light: new Float32Array(cols * rows) };
  const step = relief.cell * 0.75;
  for (let row = 0; row < rows; row += 1) {
    const y = y0 + row * cell;
    for (let col = 0; col < cols; col += 1) {
      const x = x0 + col * cell;
      const right = (relief.height(x + step, y) - relief.height(x - step, y)) / (2 * step);
      const down = (relief.height(x, y + step) - relief.height(x, y - step)) / (2 * step);
      const [dx, dy] = slope(x, y, right, down);
      const spot = row * cols + col;
      face.dx[spot] = dx;
      face.dy[spot] = dy;
      face.light[spot] = light(x, y, dx, dy);
    }
    if (row % 8 === 7) yield;
  }
  return face;
}

export interface Burin {
  /** The part of the rock that is engraved, in units. */
  box: readonly [number, number, number, number];
  /** Pixels for one unit. */
  scale: number;
  inside: (x: number, y: number) => boolean;
  /** Distance of the lines in full light and in the deepest shade, in pixels. */
  near: number;
  far: number;
  /** Longest line, in pixels. */
  long: number;
  width: number;
  seed: number;
  /** Turns the lines away from the fall of the slope, for a second layer across the first. */
  turn?: number;
  /** Changes the light, for instance where a layer belongs to the brightest places only. */
  tone?: (light: number, x: number, y: number) => number;
  ink?: (light: number, x: number, y: number) => Ink;
  /** Darker places than this stay black. */
  dark?: number;
}

/**
 * Covers a rock face with lines that run down its slopes at even distances. It
 * hands back control after every few lines, so that the work can be spread
 * over many moments. The plate is measured in pixels from the origin of the units.
 */
export function* engrave(plate: Pick<Plate, 'cut'>, face: Face, burin: Burin): Generator<void> {
  const { box, scale, inside, near, far, long, width, seed, turn = 0, dark = 0.1, tone } = burin;
  const ink = burin.ink ?? ((value: number): Ink => (value > 0.56 ? 'line' : value > 0.3 ? 'shade' : 'dim'));
  const random = chance(seed);
  const [x0, y0, x1, y1] = box;
  const cols = Math.ceil((x1 - x0) * scale) + 2;
  const rows = Math.ceil((y1 - y0) * scale) + 2;
  /* places too close to a line for another one to begin, and for another one to go on */
  const closed = new Uint8Array(cols * rows);
  const tight = new Uint8Array(cols * rows);
  const stride = 1.7;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const most = Math.max(4, Math.round(long / stride));

  let spot = 0;
  /** Looks up a place and gives its light, or -1 outside the rock. */
  const look = (px: number, py: number): number => {
    const x = x0 + px / scale;
    const y = y0 + py / scale;
    if (!inside(x, y)) return -1;
    const col = Math.round((x - face.x0) / face.cell);
    const row = Math.round((y - face.y0) / face.cell);
    if (col < 0 || row < 0 || col >= face.cols || row >= face.rows) return -1;
    spot = row * face.cols + col;
    return tone ? tone(face.light[spot], x, y) : face.light[spot];
  };
  let fx = 0;
  let fy = 1;
  /** Direction of the fall line at the place that was looked up last. */
  const flow = (): void => {
    const dx = face.dx[spot];
    const down = Math.max(0.3, face.dy[spot]);
    const size = 1 + dx * dx + down * down;
    const ax = (-dx * down) / size;
    const ay = 1 - (down * down) / size;
    const span = Math.hypot(ax, ay) || 1;
    fx = (ax * cos - ay * sin) / span;
    fy = (ax * sin + ay * cos) / span;
  };
  const apart = (value: number): number => far + (near - far) * Math.pow(clamp(value), 0.75);
  const stamp = (sheet: Uint8Array, px: number, py: number, radius: number): void => {
    const r2 = radius * radius;
    const top = Math.max(0, Math.ceil(py - radius));
    const low = Math.min(rows - 1, Math.floor(py + radius));
    for (let row = top; row <= low; row += 1) {
      const half = Math.sqrt(Math.max(0, r2 - (row - py) * (row - py)));
      const from = Math.max(0, Math.ceil(px - half));
      const to = Math.min(cols - 1, Math.floor(px + half));
      for (let col = from; col <= to; col += 1) sheet[row * cols + col] = 1;
    }
  };
  const taken = (sheet: Uint8Array, px: number, py: number): boolean => {
    const col = Math.round(px);
    const row = Math.round(py);
    return col < 0 || row < 0 || col >= cols || row >= rows || sheet[row * cols + col] > 0;
  };

  const walk = (px: number, py: number, way: 1 | -1, steps: number, points: Pt[], lights: number[]): void => {
    look(px, py);
    flow();
    let ox = fx;
    let oy = fy;
    let x = px;
    let y = py;
    for (let step = 0; step < steps; step += 1) {
      const nx = x + way * ox * stride;
      const ny = y + way * oy * stride;
      if (taken(tight, nx, ny)) return;
      const value = look(nx, ny);
      if (value < dark) return;
      flow();
      /* at the edge of a facet the line ends */
      if (fx * ox + fy * oy < 0.86) return;
      ox += (fx - ox) * 0.45;
      oy += (fy - oy) * 0.45;
      x = nx;
      y = ny;
      points.push([x, y]);
      lights.push(value);
    }
  };

  const queue: Pt[] = [];
  let made = 0;
  const cutAt = (px: number, py: number): boolean => {
    if (taken(closed, px, py)) return false;
    const value = look(px, py);
    if (value < dark) return false;
    const steps = Math.round(most * (0.35 + 0.65 * random()));
    const back: Pt[] = [];
    const backLights: number[] = [];
    walk(px, py, -1, Math.round(steps * 0.45), back, backLights);
    const points: Pt[] = back.reverse();
    const lights = backLights.reverse();
    points.push([px, py]);
    lights.push(value);
    walk(px, py, 1, Math.round(steps * 0.55), points, lights);
    if (points.length < 4) {
      stamp(closed, px, py, 1);
      return false;
    }
    let sum = 0;
    for (let index = 0; index < points.length; index += 1) {
      sum += lights[index];
      const gap = apart(lights[index]);
      stamp(closed, points[index][0], points[index][1], gap * 0.94);
      stamp(tight, points[index][0], points[index][1], gap * 0.5);
    }
    const last = points.length - 1;
    plate.cut(
      points.map(([x, y]) => [x + x0 * scale, y + y0 * scale] as Pt),
      (t) => width * (0.42 + 0.78 * clamp(lights[Math.round(t * last)])) * Math.min(1, 0.3 + 3.4 * Math.min(t, 1 - t)),
      ink(sum / points.length, x0 + px / scale, y0 + py / scale),
    );
    for (let index = 1; index < points.length; index += 5) {
      const a = points[index - 1];
      const b = points[Math.min(last, index + 1)];
      const span = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const gap = apart(lights[index]) * 1.02;
      const nx = (-(b[1] - a[1]) / span) * gap;
      const ny = ((b[0] - a[0]) / span) * gap;
      queue.push([points[index][0] + nx, points[index][1] + ny], [points[index][0] - nx, points[index][1] - ny]);
    }
    return true;
  };

  /* seeds on an uneven lattice; every line then calls for its neighbours */
  const lattice = 10;
  for (let row = 0; row * lattice < rows; row += 1) {
    for (let col = 0; col * lattice < cols; col += 1) {
      queue.length = 0;
      queue.push([(col + random()) * lattice, (row + random()) * lattice]);
      for (let next = 0; next < queue.length; next += 1) {
        if (cutAt(queue[next][0], queue[next][1])) {
          made += 1;
          if (made % 24 === 0) yield;
        }
      }
    }
  }
}

/** Reads a profile given as pairs of place and value, with a smooth course between them. */
export function course(stations: readonly Pt[]): (at: number) => number {
  const last = stations.length - 1;
  return (at) => {
    if (at <= stations[0][0]) return stations[0][1];
    if (at >= stations[last][0]) return stations[last][1];
    let index = 0;
    while (stations[index + 1][0] < at) index += 1;
    const [x0, y0] = stations[index];
    const [x1, y1] = stations[index + 1];
    const [xa, ya] = stations[index - 1] ?? stations[index];
    const [xb, yb] = stations[index + 2] ?? stations[index + 1];
    const span = x1 - x0;
    const m0 = ((y1 - ya) / (x1 - xa || 1)) * span;
    const m1 = ((yb - y0) / (xb - x0 || 1)) * span;
    const t = (at - x0) / span;
    return lerp(y0, y1, smooth(0, 1, t)) + m0 * t * (1 - t) * (1 - t) - m1 * t * t * (1 - t);
  };
}

export interface Planes {
  seed: number;
  /** Size of a plane, in units. */
  wide: number;
  high: number;
  /** Slope of the whole rock at a place, to the right and downward. */
  slope: (x: number, y: number) => Pt;
  light: (x: number, y: number, dx: number, dy: number) => number;
  /** Distance of the lines in light and in shade, in pixels. */
  near: number;
  far: number;
  /** How much the planes differ in their tilt. */
  tilt?: number;
  /** Planes that are hidden or left out. */
  skip?: (x: number, y: number) => boolean;
}

/** Rock seen from close by: broken planes, each with its own even hatching, and cracks where they meet. */
export function cutPlanes(plate: Plate, outline: readonly Pt[], k: number, weight: number, planes: Planes): void {
  const { seed, wide, high, slope, light, near, far, tilt = 0.8, skip } = planes;
  const random = chance(seed);
  const rough = unevenness(seed + 3);
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of outline) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  const cols = Math.ceil((x1 - x0) / wide) + 2;
  const rows = Math.ceil((y1 - y0) / high) + 2;
  const sites: Pt[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) sites.push([x0 + (col - 0.5 + (row % 2) * 0.5 + 0.95 * (random() - 0.5)) * wide, y0 + (row - 0.5 + 0.95 * (random() - 0.5)) * high]);
  }
  const lights = sites.map(([x, y]) => {
    const [dx, dy] = slope(x, y);
    const a = dx + tilt * (random() * 2 - 1);
    const b = dy + tilt * (random() * 2 - 1);
    return { dx: a, dy: b, value: clamp(light(x, y, a, b)) };
  });
  const warp = ([x, y]: Pt): Pt => [x + 0.12 * wide * rough((x / wide) * 2.1, (y / high) * 2.1), y + 0.14 * high * rough((x / wide) * 2.3 + 40, (y / high) * 2.2)];
  const within = (x: number, y: number): boolean => inside(outline, x, y);
  const cracks: { line: Pt[]; strong: number }[] = [];
  sites.forEach((site, index) => {
    if (skip?.(site[0], site[1])) return;
    /* the piece of rock that is nearer to this site than to any other */
    let piece: { at: Pt; from: number }[] = [[-3, -3], [3, -3], [3, 3], [-3, 3]].map(([u, v]) => ({ at: [site[0] + u * wide, site[1] + v * high] as Pt, from: -1 }));
    sites.forEach((other, number) => {
      if (number === index || Math.abs(other[0] - site[0]) > 3 * wide || Math.abs(other[1] - site[1]) > 3 * high) return;
      const nx = other[0] - site[0];
      const ny = other[1] - site[1];
      const edge = (nx * (other[0] + site[0]) + ny * (other[1] + site[1])) / 2;
      const next: { at: Pt; from: number }[] = [];
      piece.forEach((point, spot) => {
        const after = piece[(spot + 1) % piece.length];
        const a = nx * point.at[0] + ny * point.at[1] - edge;
        const b = nx * after.at[0] + ny * after.at[1] - edge;
        if (a <= 0) next.push(point);
        if (a <= 0 !== b <= 0) {
          const t = a / (a - b);
          next.push({ at: [lerp(point.at[0], after.at[0], t), lerp(point.at[1], after.at[1], t)], from: a <= 0 ? number : point.from });
        }
      });
      piece = next;
    });
    if (piece.length < 3) return;
    const rim: Pt[] = [];
    piece.forEach(({ at, from }, spot) => {
      const after = piece[(spot + 1) % piece.length].at;
      const parts = Math.max(2, Math.round((Math.hypot(after[0] - at[0], after[1] - at[1]) * k) / 5));
      const side = Array.from({ length: parts + 1 }, (_, part) => warp([lerp(at[0], after[0], part / parts), lerp(at[1], after[1], part / parts)]));
      rim.push(...side.slice(0, -1));
      if (from > index) cracks.push({ line: side, strong: Math.abs(lights[index].value - lights[from].value) });
    });
    const { dx, dy, value } = lights[index];
    if (value < 0.1) return;
    const down = Math.max(0.3, dy);
    const size = 1 + dx * dx + down * down;
    const angle = Math.atan2(1 - (down * down) / size, (-dx * down) / size);
    const shape = rim.map(([x, y]) => [x * k, y * k] as Pt);
    plate.hatch(shape, angle, lerp(far, near, Math.pow(value, 0.8)), weight * (0.5 + 0.5 * value), {
      ink: value > 0.55 ? 'line' : value > 0.3 ? 'shade' : 'dim',
      tone: (x, y) => (within(x / k, y / k) ? 1 : -1),
    });
  });
  for (const { line, strong } of cracks) {
    if (strong < 0.16 && random() < 0.75) continue;
    let run: Pt[] = [];
    const close = (): void => {
      if (run.length > 1) plate.cut(run, weight * (0.7 + 0.9 * strong), strong > 0.28 ? 'line' : 'shade');
      run = [];
    };
    for (const [x, y] of line) {
      if (within(x, y)) run.push([x * k, y * k]);
      else close();
    }
    close();
  }
}
