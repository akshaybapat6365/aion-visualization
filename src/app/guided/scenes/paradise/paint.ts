/*
 * What is drawn straight onto the canvas, because it moves or changes with the
 * view: the ocean, the wall, water, grass and light. All of it is line work.
 */

import { BLACK, GOLD, INK } from '../../sceneKit';
import { Plate, TAU, chance, clamp, curve, lerp, smooth } from './engrave';
import type { Pt } from './engrave';
import { project } from './world';
import type { Blade, Frame, Look } from './world';

type Ctx = CanvasRenderingContext2D;

const gray = (tone: number): string => {
  const level = clamp(tone);
  return `rgb(${[lerp(84, 244, level), lerp(80, 240, level), lerp(74, 232, level)].map(Math.round).join(',')})`;
};

function trace(ctx: Ctx, points: readonly (readonly [number, number, ...number[]])[]): void {
  points.forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
}

export interface Glint {
  x: number;
  y: number;
  /** How far its light reaches, in pixels. */
  reach: number;
}

/** The ocean: rings of waves round the garden, closer together with distance. Near a light the lines grow bright. */
export function drawOcean(ctx: Ctx, frame: Frame, look: Look, time: number, light: Glint | null): void {
  if (look.sea <= 0.01) return;
  const { width: w, height: h, narrow, weight } = frame;
  const sin = Math.sin(look.pitch);
  const gap = (narrow ? 6 : 9.2) / (0.36 + 0.64 * sin);
  const inner = Math.max(1.05 * look.scale + gap * 0.7, look.iota * frame.unit * 0.091);
  const outer = look.edge * look.scale;
  const rings = Math.min(130, Math.floor((outer - inner) / gap));
  const batches: { color: string; width: number; path: Pt[][] }[] = [
    { color: gray(0.1), width: weight * 0.75, path: [] },
    { color: gray(0.24), width: weight * 0.9, path: [] },
    { color: gray(0.4), width: weight * 1.1, path: [] },
    { color: INK, width: weight * 1.35, path: [] },
  ];
  for (let ring = 0; ring < rings; ring += 1) {
    const radius = inner + ring * gap;
    const phase = ring * 2.399;
    const waves = 3 + (ring % 3) + Math.floor(radius / (narrow ? 34 : 62));
    const parts = Math.max(72, Math.min(280, Math.round((TAU * radius) / (narrow ? 7 : 11))));
    let run: Pt[] = [];
    let level = -1;
    const flush = (): void => {
      if (run.length > 1) batches[level].path.push(run);
      run = [];
    };
    for (let part = 0; part <= parts; part += 1) {
      const angle = (TAU * part) / parts;
      const swell = Math.sin(angle * waves + phase + time * (0.5 + 0.12 * (ring % 3))) + 0.32 * Math.sin(angle * (waves * 2 + 1) - phase * 1.7 - time * 0.37);
      const r = (radius + swell * gap * 0.23) / look.scale;
      const z = -Math.cos(angle) * r;
      const [x, y] = project(look, Math.sin(angle) * r, z);
      const here = Math.sin(angle * (3 + (ring % 5)) + phase * 3.1 + time * 0.05) + 0.7 * Math.sin(angle * (11 + (ring % 7)) - phase);
      const seen = x > -20 && x < w + 20 && y > -20 && y < h + 20 && here > -0.62;
      let next = seen ? (z > 0.35 * look.edge ? 2 : 1) - (ring % 3 === 0 ? 1 : 0) : -1;
      if (seen && light) {
        const near = Math.hypot(x - light.x, (y - light.y) * 1.5) / light.reach;
        if (near < 1) next = near < 0.6 ? 3 : 2;
      }
      if (next !== level) {
        if (next >= 0 && level >= 0) run.push([x, y]);
        if (level >= 0) flush();
        run = [];
        level = next;
      }
      if (next >= 0) run.push([x, y]);
    }
    if (level >= 0) flush();
  }
  ctx.save();
  ctx.globalAlpha *= look.sea;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const { color, width, path } of batches) {
    if (!path.length) continue;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (const run of path) trace(ctx, run);
    ctx.stroke();
  }
  ctx.restore();
  if (look.rim > 0.01) {
    ctx.save();
    ctx.globalAlpha *= look.rim;
    ctx.strokeStyle = gray(0.62);
    for (const [r, wide] of [[1.012, 1.8], [1.04, 0.8]] as const) {
      ctx.lineWidth = weight * wide;
      ctx.beginPath();
      trace(ctx, circleOf(look, look.edge * r));
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function circleOf(look: Look, r: number, from = 0, to = TAU, count = 120): Pt[] {
  return Array.from({ length: count + 1 }, (_, index) => {
    const angle = lerp(from, to, index / count);
    const [x, y] = project(look, Math.sin(angle) * r, -Math.cos(angle) * r);
    return [x, y] as Pt;
  });
}

/* ---------- the wall ---------- */

const WALL = 0.06;

/** One half of the wall: at the back one sees its inner side, in front its outer side. */
export function drawWall(ctx: Ctx, frame: Frame, look: Look, front: boolean, alpha: number): void {
  if (alpha <= 0.01 || look.scale < 30) return;
  const { narrow, weight } = frame;
  const blocks = narrow ? 44 : 64;
  const tall = WALL * look.scale * Math.cos(look.pitch);
  const start = front ? Math.PI / 2 : -Math.PI / 2;
  const at = (k: number, y: number, r = 1): Pt => {
    const angle = start + (Math.PI * k) / blocks;
    const [px, py] = project(look, Math.sin(angle) * r, -Math.cos(angle) * r, y);
    return [px, py];
  };
  const foot: Pt[] = [];
  const crest: Pt[] = [];
  for (let block = 0; block <= blocks; block += 0.5) foot.push(at(block, 0));
  for (let block = 0; block < blocks; block += 1) {
    crest.push(at(block, WALL * 1.32), at(block + 0.55, WALL * 1.32), at(block + 0.55, WALL), at(block + 1, WALL));
  }
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = BLACK;
  ctx.beginPath();
  trace(ctx, [...foot, ...[...crest].reverse()]);
  ctx.closePath();
  ctx.fill();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = gray(front ? 0.62 : 0.4);
  ctx.lineWidth = weight * (front ? 1.25 : 0.95);
  ctx.beginPath();
  trace(ctx, crest);
  trace(ctx, foot);
  ctx.stroke();
  /* courses of stone */
  ctx.strokeStyle = gray(front ? 0.34 : 0.2);
  ctx.lineWidth = weight * 0.8;
  ctx.beginPath();
  if (tall > 6.5) {
    const courses = tall > 26 ? 4 : tall > 13 ? 3 : 2;
    for (let course = 1; course <= courses; course += 1) {
      const y = (WALL * course) / courses;
      if (course < courses) trace(ctx, Array.from({ length: blocks + 1 }, (_, block) => at(block, y)));
      for (let block = course % 2 ? 0.5 : 0; block <= blocks; block += 1) {
        const a = at(block, y);
        const b = at(block, y - WALL / courses);
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
      }
    }
  }
  ctx.stroke();
  /* close upright lines where the wall turns away from the light */
  if (front && tall > 9) {
    ctx.beginPath();
    for (let k = 0.2; k < blocks * 0.42; k += 0.34) {
      const a = at(k, WALL * 0.98);
      const b = at(k, WALL * lerp(0.1, 0.8, (k / blocks) * 2.3));
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** Towers of the wall, and the four gates where the rivers leave. */
export function tower(h: number, weight: number, gate: boolean): Plate {
  const plate = new Plate();
  const one = (x: number, wide: number, tall: number): void => {
    const outline: Pt[] = [[x - wide, 0], [x - wide, -tall], [x - wide * 1.2, -tall], [x - wide * 1.2, -tall * 1.2], [x - wide * 0.72, -tall * 1.2], [x - wide * 0.72, -tall * 1.09], [x - wide * 0.24, -tall * 1.09], [x - wide * 0.24, -tall * 1.2], [x + wide * 0.24, -tall * 1.2], [x + wide * 0.24, -tall * 1.09], [x + wide * 0.72, -tall * 1.09], [x + wide * 0.72, -tall * 1.2], [x + wide * 1.2, -tall * 1.2], [x + wide * 1.2, -tall], [x + wide, -tall], [x + wide, 0], [x, wide * 0.16]];
    plate.cover(outline);
    plate.hatch([[x - wide, 0], [x - wide, -tall], [x + wide, -tall], [x + wide, 0]], Math.PI / 2, h > 40 ? 2.6 : 2.2, weight * 0.6, { tone: (px) => (px - x) / wide + 0.32 });
    plate.contour(outline, weight * 0.8, weight * 1.5);
    plate.cut([[x - wide * 1.05, -tall], [x + wide * 1.05, -tall]], weight * 0.9);
    if (h > 26) plate.cut([[x - wide * 0.1, -tall * 0.74], [x - wide * 0.1, -tall * 0.5]], () => weight * 1.6);
  };
  if (!gate) {
    one(0, 0.2 * h, 0.8 * h);
    return plate;
  }
  const arch: Pt[] = [[-0.36 * h, 0], [-0.36 * h, -0.62 * h], [0.36 * h, -0.62 * h], [0.36 * h, 0]];
  plate.form(arch, weight * 0.8, weight * 1.3);
  const door = [[-0.2 * h, 0] as Pt, ...curve([[-0.2 * h, -0.24 * h], [-0.12 * h, -0.42 * h], [0, -0.49 * h], [0.12 * h, -0.42 * h], [0.2 * h, -0.24 * h]], false, 5), [0.2 * h, 0] as Pt];
  plate.cover(door);
  plate.cut(door, weight * 1.3);
  for (let bar = -2; bar <= 2; bar += 1) plate.cut([[bar * 0.066 * h, 0], [bar * 0.066 * h, (-0.46 + 0.045 * bar * bar) * h]], weight * 0.7, 'shade');
  one(-0.46 * h, 0.15 * h, 0.82 * h);
  one(0.46 * h, 0.15 * h, 0.82 * h);
  return plate;
}

/* ---------- water in the garden ---------- */

/**
 * A river from the stone to the wall. Lines lie close together under the banks and leave the
 * middle open, where short waves drift down the stream. `share` tells how far it has run.
 */
export function drawRiver(ctx: Ctx, frame: Frame, look: Look, way: readonly [number, number], share: number, color: string, dim: string, time: number): void {
  if (share <= 0.01) return;
  const { narrow, weight } = frame;
  const [dx, dz] = way;
  const start = 0.09;
  const end = lerp(start, 1, clamp(share));
  const parts = 48;
  const seed = dx * 1.3 + dz * 2.1;
  /* seen from near, the stream comes toward the viewer in wide bends */
  const near = look.forms;
  const at = (t: number, v: number): Pt => {
    const r = lerp(start, end, t);
    const wide = lerp(0.03, 0.053, r) * (1 + 1.25 * near * smooth(0.16, 0.6, r));
    const bend = (0.024 * (1 - near) * Math.sin(r * 8 + seed * 3) - 0.05 * near * Math.sin((r - 0.1) * 13)) * smooth(0.12, 0.35, r) * smooth(1.02, 0.85, r);
    const across = bend + v * wide * (1 + 0.05 * Math.sin(r * 23 + v * 2 + seed));
    const [x, y] = project(look, dx * r - dz * across, dz * r + dx * across);
    return [x, y];
  };
  const lane = (v: number, wave = 0): Pt[] => Array.from({ length: parts + 1 }, (_, index) => at(index / parts, v + wave * Math.sin((index / parts) * (end - start) * 24 + v * 9)));
  const one = at(0.6, -1);
  const other = at(0.6, 1);
  const breadth = Math.hypot(other[0] - one[0], other[1] - one[1]);
  ctx.save();
  ctx.fillStyle = BLACK;
  ctx.beginPath();
  trace(ctx, [...lane(-1.2), ...lane(1.2).reverse()]);
  ctx.closePath();
  ctx.fill();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  /* the bank away from the light is the heavier one */
  const shade = dz > 0 || dx < 0 ? 1 : -1;
  for (const side of [-1, 1]) {
    ctx.lineWidth = weight * (side === shade ? 1.7 : 1.15);
    ctx.beginPath();
    trace(ctx, lane(side));
    ctx.stroke();
  }
  const large = breadth > (narrow ? 34 : 56);
  const insets = large ? [0.08, 0.18, 0.31, 0.47] : breadth > (narrow ? 13 : 22) ? [0.2, 0.42, 0.7] : [0.5];
  const size = (narrow ? 0.62 : 1) * (large ? 1.25 : 1);
  insets.forEach((inset, row) => {
    const open = (row + 1) / insets.length;
    const on = lerp(96, 26, open) * size;
    for (const side of [shade, -shade]) {
      /* fewer lines where the light falls */
      if (side !== shade && row > 0 && row >= insets.length * 0.5) continue;
      const v = side * (1 - (side === shade ? inset : inset * 1.25));
      ctx.setLineDash([on, on * lerp(0.1, 0.55, open), on * 0.42, on * lerp(0.12, 0.7, open)]);
      ctx.lineDashOffset = -time * (narrow ? 13 : 20) * (0.7 + 0.5 * open) - row * 47 - side * 19;
      ctx.strokeStyle = row % 2 ? dim : color;
      ctx.lineWidth = weight * lerp(1.05, 0.75, open);
      ctx.beginPath();
      trace(ctx, lane(v, 0.03));
      ctx.stroke();
    }
  });
  /* short waves across the stream */
  if (breadth > 9) {
    ctx.setLineDash([]);
    const many = Math.max(3, Math.round((end - start) / (large ? 0.034 : narrow ? 0.12 : 0.085)));
    for (const [shift, long, tint] of [[0, 1, color], [0.35, 0.55, dim]] as const) {
      ctx.strokeStyle = tint;
      ctx.lineWidth = weight * 0.95;
      ctx.beginPath();
      for (let index = 0; index < many; index += 1) {
        const t = (((index + 0.5 + shift) / many + (time * 0.035) / (end - start)) % 1 + 1) % 1;
        const v = -shade * 0.16 + 0.34 * Math.sin(index * 2.4 + 1);
        const half = (large ? 0.24 + 0.1 * Math.sin(index * 1.7) : 0.3) * long;
        trace(ctx, [-1, -0.6, -0.2, 0.2, 0.6, 1].map((k) => at(clamp(t + (large ? 0.005 : 0.009) * (1 - k * k)), v + k * half)));
      }
      ctx.stroke();
      if (!large) break;
    }
  }
  ctx.restore();
}

/** Round water: the basin of the spring, or a dark pool. */
export function drawPool(ctx: Ctx, frame: Frame, x: number, y: number, rx: number, ry: number, tone: number, time: number, alpha: number, dark: boolean): void {
  if (alpha <= 0.01) return;
  const { weight, narrow } = frame;
  ctx.save();
  ctx.globalAlpha *= alpha;
  const rim = (k: number, wave = 0): Pt[] => Array.from({ length: 65 }, (_, index) => {
    const angle = (TAU * index) / 64;
    const r = k * (1 + 0.035 * Math.sin(angle * 5 + 1) + wave * Math.sin(angle * 7 + time * 0.9 + k * 9));
    return [x + Math.cos(angle) * rx * r, y + Math.sin(angle) * ry * r] as Pt;
  });
  ctx.fillStyle = BLACK;
  ctx.beginPath();
  trace(ctx, rim(1));
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = gray(tone);
  ctx.lineWidth = weight * (dark ? 1.5 : 1.25);
  ctx.stroke();
  if (dark) {
    /* dark water: level lines, close together, with a black middle */
    const rows = Math.max(4, Math.round((2 * ry) / (narrow ? 3 : 4)));
    ctx.strokeStyle = gray(tone * 0.55);
    ctx.lineWidth = weight * 0.85;
    ctx.beginPath();
    for (let row = 1; row < rows; row += 1) {
      const v = -1 + (2 * row) / rows;
      const half = Math.sqrt(1 - v * v) * rx * 0.95;
      const drift = Math.sin(time * 0.5 + row * 1.9) * rx * 0.03;
      const middle = rx * (0.3 + 0.22 * Math.sin(row * 2.4));
      for (const side of [-1, 1]) {
        if (half <= middle) continue;
        ctx.moveTo(x + side * half, y + v * ry);
        ctx.lineTo(x + side * middle + drift, y + v * ry + 0.4);
      }
    }
    ctx.stroke();
  } else {
    /* the lines of the water follow the rim and open toward the middle */
    ctx.lineWidth = weight * 0.85;
    for (const [k, level] of [[0.93, 0.8], [0.85, 0.6], [0.75, 0.5], [0.63, 0.45]] as const) {
      ctx.strokeStyle = gray(tone * level);
      ctx.setLineDash([rx * k * 1.2, rx * 0.12, rx * 0.34, rx * 0.2 * (1.9 - k)]);
      ctx.lineDashOffset = -time * 5 * k - k * 40;
      ctx.beginPath();
      trace(ctx, rim(k, 0.012));
      ctx.stroke();
    }
  }
  ctx.restore();
}

/* ---------- grass ---------- */

/** How one tuft stands: the way it leans on the ground, and how strongly the pull just passes through it. */
export interface Lean {
  x: number;
  z: number;
  glow: number;
}

/** `free` tells how much room a tuft has: under words the grass is kept short. */
export function drawGrass(ctx: Ctx, frame: Frame, look: Look, tufts: readonly Blade[], leans: readonly Lean[], alpha: number, free: (x: number, y: number, tall: number) => number): void {
  if (alpha <= 0.01 || look.scale < 60) return;
  const { weight, narrow, width: w, height: h } = frame;
  const sin = Math.sin(look.pitch);
  const plain: Pt[][] = [];
  const bright: Pt[][] = [];
  const gold: Pt[][] = [];
  tufts.forEach((tuft, index) => {
    const [x, y, size] = project(look, tuft.x, tuft.z);
    if (x < -20 || x > w + 20 || y < -10 || y > h + 30) return;
    const full = clamp(0.034 * size * tuft.size, narrow ? 3.6 : 5, 34);
    const tall = full * free(x, y, full);
    if (tall < 2) return;
    const lean = leans[index];
    const many = tall > 16 ? 6 : tall > 8 ? 4 : 3;
    for (let blade = 0; blade < many; blade += 1) {
      const k = many > 1 ? blade / (many - 1) - 0.5 : 0;
      const grow = tall * (0.72 + 0.4 * Math.abs(Math.sin(tuft.seed * 40 + blade * 2.1)));
      const rx = x + k * tall * 0.55;
      const tx = rx + (lean.x * 0.72 + k * 0.42) * grow;
      const ty = y - grow * (0.86 - 0.12 * Math.hypot(lean.x, lean.z)) + lean.z * sin * grow * 0.45;
      const mx = rx + (tx - rx) * 0.22;
      const my = y - grow * 0.55;
      const line: Pt[] = [];
      for (let part = 0; part <= 5; part += 1) {
        const t = part / 5;
        const s = 1 - t;
        line.push([s * s * rx + 2 * s * t * mx + t * t * tx, s * s * y + 2 * s * t * my + t * t * ty]);
      }
      (lean.glow > 0.25 ? gold : blade % 2 ? plain : bright).push(line);
    }
  });
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.lineCap = 'round';
  for (const [lines, color, wide] of [[plain, gray(0.24), 0.85], [bright, gray(0.44), 1], [gold, GOLD, 1.35]] as const) {
    if (!lines.length) continue;
    ctx.strokeStyle = color;
    ctx.lineWidth = weight * wide;
    ctx.beginPath();
    for (const line of lines) trace(ctx, line);
    ctx.stroke();
  }
  ctx.restore();
}

/* ---------- light ---------- */

/** A small light: a star with long and short rays, cut in lines. */
export function star(ctx: Ctx, x: number, y: number, r: number, color: string, weight: number, rays = 8, turn = 0): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let ray = 0; ray < rays; ray += 1) {
    const angle = turn + (TAU * ray) / rays;
    const long = ray % 2 ? 0.62 : 1;
    ctx.moveTo(x + Math.cos(angle) * r * 0.42, y + Math.sin(angle) * r * 0.42);
    ctx.lineTo(x + Math.cos(angle) * r * long, y + Math.sin(angle) * r * long);
  }
  ctx.lineWidth = weight;
  ctx.stroke();
  ctx.beginPath();
  const points = 8;
  for (let point = 0; point < points; point += 1) {
    const angle = turn + (TAU * point) / points;
    const reach = r * (point % 2 ? 0.14 : 0.36);
    if (point) ctx.lineTo(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
    else ctx.moveTo(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Light from above: a fan of straight lines that falls from the upper edge into the dark pool. */
export function drawRay(ctx: Ctx, frame: Frame, x: number, y: number, rx: number, ry: number, share: number): void {
  if (share <= 0.01) return;
  const { width: w, narrow, weight, unit } = frame;
  const random = chance(5);
  const lines = narrow ? 14 : 22;
  const top: Pt = [Math.min(w * 0.975, x + 0.2 * unit), -0.05 * unit];
  const start = (k: number): Pt => [top[0] + (k - 0.5) * 0.045 * unit, top[1]];
  const end = (k: number): Pt => [x + (k - 0.5) * 2 * rx * 0.8, y + Math.sin(Math.PI * k) * ry * 0.28];
  const at = (k: number, t: number): Pt => [lerp(start(k)[0], end(k)[0], t), lerp(start(k)[1], end(k)[1], t)];
  ctx.save();
  ctx.fillStyle = BLACK;
  ctx.globalAlpha *= 0.82;
  ctx.beginPath();
  trace(ctx, [at(-0.04, 0), at(1.04, 0), at(1.04, share), at(0.5, share), at(-0.04, share)]);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.lineCap = 'round';
  for (let index = 0; index <= lines; index += 1) {
    const k = index / lines;
    const inner = 1 - Math.abs(k - 0.5) * 2;
    const short = index % 2 ? 0.1 + 0.3 * random() : 0;
    const limit = share * (index % 2 ? 1 - 0.12 * random() : 1);
    ctx.strokeStyle = gray(0.42 + 0.58 * inner ** 0.6);
    ctx.lineWidth = weight * (index % 2 ? 0.7 : 0.95 + 0.6 * inner);
    ctx.beginPath();
    trace(ctx, [at(k, Math.min(short, limit)), at(k, limit)]);
    ctx.stroke();
  }
  ctx.restore();
}

/** The way a spark goes to the form it belongs to: a dotted gold line that bends a little. */
export function wayLine(from: Pt, to: Pt, bow: number): Pt[] {
  const middle: Pt = [(from[0] + to[0]) / 2 + (to[1] - from[1]) * bow, (from[1] + to[1]) / 2 - (to[0] - from[0]) * bow];
  return curve([from, middle, to], false, 14);
}

/** A star as one path for the labels' layer: eight rays and a small body. */
export function starPath(x: number, y: number, r: number, turn = 0): string {
  const at = (angle: number, reach: number): string => `${(x + Math.cos(angle) * reach).toFixed(1)} ${(y + Math.sin(angle) * reach).toFixed(1)}`;
  const angles = Array.from({ length: 8 }, (_, ray) => turn + (TAU * ray) / 8);
  const rays = angles.map((angle, ray) => `M${at(angle, r * 0.42)}L${at(angle, r * (ray % 2 ? 0.62 : 1))}`).join('');
  return `${rays}M${angles.map((angle, ray) => at(angle, r * (ray % 2 ? 0.14 : 0.36))).join('L')}Z`;
}

export function goldPath(ctx: Ctx, from: Pt, to: Pt, bow: number, share: number, weight: number): void {
  if (share <= 0.02) return;
  const line = wayLine(from, to, bow);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.beginPath();
  trace(ctx, line.slice(0, Math.max(2, Math.ceil(line.length * share))));
  ctx.strokeStyle = BLACK;
  ctx.lineWidth = weight * 4.2;
  ctx.stroke();
  ctx.setLineDash([0.1, weight * 5]);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = weight * 2.15;
  ctx.stroke();
  ctx.restore();
}

/** Circle and cross on the ground, drawn as if with a compass. */
export function drawCross(ctx: Ctx, frame: Frame, look: Look, share: number, r: number, tone: number, from: number, casing: boolean, lower = from): void {
  if (share <= 0.01) return;
  const { weight } = frame;
  const round = circleOf(look, r, 0, TAU * clamp(share * 1.25), 140);
  const arms: Pt[][] = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([dx, dz]) => {
    const start = dz > 0 ? lower : from;
    const to = lerp(start, r, clamp(share * 1.6 - 0.6));
    const a = project(look, dx * start, dz * start);
    const b = project(look, dx * to, dz * to);
    return [[a[0], a[1]], [b[0], b[1]]];
  });
  ctx.save();
  ctx.lineCap = 'butt';
  for (const [color, wide] of [[BLACK, 7], [gray(tone), 1.9]] as const) {
    if (color === BLACK && !casing) continue;
    ctx.strokeStyle = color;
    ctx.lineWidth = weight * wide;
    ctx.beginPath();
    trace(ctx, round);
    if (share > 0.38) for (const arm of arms) trace(ctx, arm);
    ctx.stroke();
  }
  ctx.restore();
}

/** Join all four hands, clockwise from Moses. A black cut keeps the ivory clear of the rivers. */
export function drawTies(ctx: Ctx, frame: Frame, joints: readonly Pt[], alpha: number, shown: number): void {
  const [moses, zipporah, miriam, jethro] = joints;
  const square = [moses, zipporah, jethro, miriam];
  const { weight } = frame;
  const r = weight * (frame.narrow ? 4.6 : 5.4);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  for (const [i, a] of square.entries()) {
    const b = square[(i + 1) % 4];
    ctx.moveTo(...a);
    ctx.lineTo(lerp(a[0], b[0], shown), lerp(a[1], b[1], shown));
  }
  for (const [color, width] of [[BLACK, 6], [INK, 2.15]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = weight * width;
    ctx.stroke();
  }
  for (const joint of square) {
    ctx.beginPath();
    ctx.arc(...joint, r, 0, TAU);
    ctx.fillStyle = BLACK;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(...joint, r * 0.34, 0, TAU);
    ctx.fillStyle = INK;
    ctx.fill();
  }
  ctx.restore();
}
