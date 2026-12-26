/* The stage that stays from step to step: sea, clouds, rain, mountain and shore, and the sky around the Pole. */

import { BLACK } from '../../sceneKit';
import { Plate, TAU, Tube, add, arc, chance, clamp, curve, cut, drift, even, fade, fin, form, mix, mixPt, pathOf, ring, smooth, stroke, swell } from './engrave';
import type { Line, Pt } from './engrave';

export const HORIZON = 392;
export const FLOOR = 716;
/** The water in front of the beasts starts at this height. */
export const WATERLINE = 548;

/* ---------- sea ---------- */

export interface SeaLook {
  u: number;
  /** Visible part of the stage. */
  left: number;
  right: number;
  /** 0: calm, 1: storm. */
  storm: number;
  time: number;
  /** Rows between these heights are drawn. */
  from: number;
  to: number;
  ink: (depth: number) => string;
  /** 1: the land on the right is there and the water ends at it. */
  land: number;
}

const SHORE: readonly Pt[] = [[392, 640], [470, 664], [508, 712], [532, 780], [556, 868], [590, 965], [620, 1040], [720, 1400]];

/** Where the water ends on the right, at a given height. */
function shoreAt(y: number): number {
  let i = 0;
  while (i < SHORE.length - 2 && SHORE[i + 1][0] < y) i += 1;
  return mix(SHORE[i][1], SHORE[i + 1][1], clamp((y - SHORE[i][0]) / (SHORE[i + 1][0] - SHORE[i][0])));
}

const crest = (phase: number): number => (Math.exp(1.35 * Math.sin(phase)) - 0.26) / 3.6;

/** Water as rows of waves. Each row hides what lies behind it, and its lines get closer and thinner with distance. */
export function drawSea(ctx: CanvasRenderingContext2D, o: SeaLook): void {
  const { u, storm } = o;
  const rows = 17;
  const span = o.right - o.left;
  /* high waves need shorter pieces than calm water, or their crests get corners */
  const parts = Math.max(24, Math.ceil(span / (mix(8.5, 5, clamp(storm * 1.6)) * u)));
  const heights = new Float64Array(parts + 1);
  const slopes = new Float64Array(parts + 1);
  for (let row = 0; row < rows; row += 1) {
    const depth = row / (rows - 1);
    const y = mix(HORIZON, FLOOR, Math.pow(depth, 1.6));
    if (y < o.from || y >= o.to) continue;
    const next = mix(HORIZON, FLOOR, Math.pow((row + 1) / (rows - 1), 1.6));
    const long = 70 + 300 * depth;
    const high = (0.7 + 3.4 * depth) * (1 - storm) + storm * (4 + 58 * Math.pow(depth, 1.05));
    const p1 = chance(row * 3 + 1) * TAU + o.time * (0.24 + 0.16 * chance(row)) * (row % 2 ? 1 : 0.8);
    const p2 = chance(row * 5 + 2) * TAU - o.time * 0.17;
    const end = o.land > 0.5 ? shoreAt(y) : o.right + 40;
    for (let i = 0; i <= parts; i += 1) {
      const x = o.left + (span * i) / parts;
      const size = 0.72 + 0.4 * drift(x / (long * 1.7), row + 40);
      heights[i] = high * size * (0.68 * crest((x / long) * TAU + p1) + 0.32 * crest((x / (long * 0.41)) * TAU + p2) - 0.3);
    }
    for (let i = 0; i <= parts; i += 1) {
      slopes[i] = (heights[Math.min(parts, i + 1)] - heights[Math.max(0, i - 1)]) / (((span / parts) * 2 * high) / long);
    }
    ctx.beginPath();
    let last = 0;
    for (let i = 0; i <= parts; i += 1) {
      const x = o.left + (span * i) / parts;
      if (x > end) break;
      last = x;
      if (i) ctx.lineTo(x, y - heights[i]);
      else ctx.moveTo(x, y - heights[i]);
    }
    ctx.lineTo(Math.max(last, Math.min(end, o.right)), y);
    ctx.lineTo(Math.max(last, Math.min(end, o.right)), FLOOR + 60);
    ctx.lineTo(o.left, FLOOR + 60);
    ctx.closePath();
    ctx.fillStyle = BLACK;
    ctx.fill();

    const room = next - y;
    const lines = Math.max(1, Math.round(room / (mix(2.6, 6.4, depth) * u)));
    ctx.beginPath();
    for (let line = 0; line < lines; line += 1) {
      const down = line / lines;
      const weight = (0.5 + 0.62 * depth) * (line === 0 ? 1.25 : 1 - 0.3 * down) * u;
      const cells = 26 + 90 * depth;
      const drawn = parts;
      for (let i = 0; i <= drawn; i += 1) {
        const x = o.left + (span * i) / parts;
        const flank = smooth(-0.9, 1.1, -slopes[i]);
        const gap = drift(x / cells + row * 5.3 + o.time * 0.05, row * 7 + line * 3);
        const open = smooth(line === 0 ? -0.95 : -0.42, line === 0 ? -0.5 : 0.12, gap);
        const w = weight * open * mix(0.75, 0.25 + 0.95 * flank, clamp(storm * 1.2)) * smooth(end + 4, end - 40, x);
        if (w > 0.06 * u) add(x, y + down * room - heights[i] * (1 - 0.62 * down), w);
        else cut(ctx);
      }
      cut(ctx);
    }
    ctx.fillStyle = o.ink(depth);
    ctx.fill();
  }
}

/** Foam and drops where a body breaks through the water. */
export function drawFoam(plate: Plate, x: number, y: number, wide: number, high: number, seed: number): void {
  const { u } = plate;
  plate.lines((p) => {
    const count = Math.max(5, Math.round(wide / (5 * u)));
    for (let i = 0; i < count; i += 1) {
      const f = (i + 0.5) / count;
      const px = x + (f - 0.5) * wide * 1.25;
      const side = f < 0.5 ? -1 : 1;
      const rise = high * (0.35 + 0.75 * chance(seed + i * 3)) * (0.4 + 0.9 * Math.abs(f - 0.5) * 2);
      stroke(p, [[px, y + 5], [px + side * rise * 0.18, y - rise * 0.6], [px + side * rise * 0.55, y - rise], [px + side * rise * 0.85, y - rise * 0.68]], u * mix(0.8, 1.35, chance(seed + i)), swell, 9);
      if (i % 3 === 0) form(p, ring(px + side * rise * (0.7 + chance(i)), y - rise * (1.1 + 0.6 * chance(i * 5 + seed)), 1.15 * u, 1.15 * u, 0, 7));
    }
    for (let i = 0; i < 4; i += 1) arc(p, x, y + 5 + i * 5, wide * (0.62 + i * 0.13), 0.12 + 0.3 * chance(seed + i), Math.PI - 0.12 - 0.3 * chance(seed + i * 2), (1.3 - i * 0.2) * u, swell, 0.16);
  });
}

/** Rings on the water around something that stands or swims in it. */
export function drawRipples(plate: Plate, x: number, y: number, rx: number, count: number, tone = 1, seed = 0): void {
  plate.lines((p) => {
    for (let i = 0; i < count; i += 1) {
      const r = rx * (1 + i * 0.16);
      const w = (1.05 - i * (0.6 / count)) * plate.u;
      const a = 0.12 + 0.3 * chance(seed + i);
      const b = 0.1 + 0.35 * chance(seed + i * 3 + 1);
      arc(p, x, y, r, a, Math.PI - b, w, swell, 0.17);
      arc(p, x, y, r, Math.PI + 0.1 + b, Math.PI * 1.32, w * 0.8, swell, 0.17);
      arc(p, x, y, r, TAU - 0.9 + a, TAU - 0.05, w * 0.8, swell, 0.17);
    }
  }, tone);
}

/* ---------- clouds and rain ---------- */

type Puff = readonly [x: number, y: number, r: number];

const LEFT_BANK: readonly Puff[] = [
  [-30, 20, 70], [62, -8, 74], [150, 4, 60], [236, -6, 54], [312, 2, 44], [24, 84, 60], [112, 66, 58], [196, 52, 50], [274, 48, 42], [-18, 146, 46], [62, 134, 46], [140, 116, 42], [212, 98, 34], [340, 40, 28],
];
const RIGHT_BANK: readonly Puff[] = [
  [1032, 14, 72], [944, -6, 72], [852, 2, 62], [764, -8, 54], [690, 4, 42], [990, 84, 58], [902, 66, 56], [820, 52, 48], [742, 46, 40], [1010, 142, 44], [936, 128, 42], [862, 108, 38], [792, 92, 30], [664, 44, 26],
];
const SEAT: readonly Puff[] = [
  [396, 214, 26], [604, 214, 26], [428, 206, 32], [574, 206, 32], [360, 236, 25], [642, 236, 25], [466, 214, 32], [536, 214, 34], [326, 250, 18], [676, 250, 18], [402, 244, 27], [600, 244, 27], [446, 246, 30], [554, 246, 30], [500, 240, 34], [372, 258, 17], [630, 258, 17], [474, 262, 21], [526, 263, 20],
];
export const BANKS = { left: LEFT_BANK, right: RIGHT_BANK, seat: SEAT };

export function drawClouds(plate: Plate, puffs: readonly Puff[], fine: boolean, seed: number): void {
  const { u } = plate;
  puffs.forEach(([x, y, r], index) => {
    const key = seed + index * 11;
    const wobble = (a: number): number => r * (1 + 0.045 * Math.sin(a * 3 + key) + 0.03 * Math.sin(a * 5 + key * 2));
    const at = (a: number, k: number): Pt => [x + Math.cos(a) * wobble(a) * k, y + Math.sin(a) * wobble(a) * k * 0.92];
    plate.mask(pathOf((p) => form(p, Array.from({ length: 28 }, (_, i) => at((TAU * i) / 28, 1)))));
    plate.lines((p) => {
      const n = 34;
      const curl = index % 3 === 1 ? 1.25 : index % 3 === 2 ? 0.5 : 0;
      const start = Math.PI * (0.98 - 0.12 * chance(key));
      const end = TAU + 0.55 + curl * Math.PI;
      for (let i = 0; i <= n; i += 1) {
        const a = mix(start, end, i / n);
        const inside = smooth(TAU + 0.1, TAU + 0.6 + 1.4 * Math.PI, a);
        const q = at(a, 1 - 0.78 * inside);
        add(q[0], q[1], u * (0.55 + 1.15 * smooth(Math.PI * 1.3, TAU + 0.3, a)) * swell(clamp(i / n, 0.02, 0.98)));
      }
      cut(p);
      const step = (fine ? 3.5 : 3.7) * u;
      const lines = Math.min(12, Math.floor((r * 0.62) / step));
      for (let j = 1; j <= lines; j += 1) {
        const k = 1 - (j * step) / r;
        const long = j % 2 ? 1 : 0.7;
        const from = -0.95 * long + 0.05 * j + 0.2 * chance(key + j);
        const to = 0.95 * long - 0.03 * j;
        for (let i = 0; i <= 12; i += 1) {
          const q = at(mix(from, to, i / 12), k);
          add(q[0], q[1], u * mix(0.95, 0.5, j / lines) * swell(i / 12));
        }
        cut(p);
      }
    });
  });
}

export function drawRain(plate: Plate, fine: boolean): void {
  const { u } = plate;
  plate.lines((p) => {
    const count = fine ? 210 : 96;
    for (let i = 0; i < count; i += 1) {
      const side = i % 2 ? 1 : 0;
      const x = side ? mix(640, 1040, chance(i * 3)) : mix(-20, 372, chance(i * 3));
      const y = mix(110, 330, chance(i * 5 + 1));
      const long = mix(26, 92, chance(i * 7 + 2));
      stroke(p, [[x, y], [x - long * 0.3, y + long]], u * mix(0.5, 1, chance(i * 11)), swell);
    }
  });
}

/* ---------- mountain and shore ---------- */

function ridge(points: readonly Pt[], rough: number, seed: number): Pt[] {
  const line = curve(points, 34);
  return Array.from({ length: 34 }, (_, i) => {
    const hold = Math.sin((Math.PI * i) / 33);
    return [line.x[i] + rough * 0.6 * drift(i * 0.7, seed) * hold, line.y[i] + rough * drift(i * 0.9 + 5, seed + 2) * hold] as Pt;
  });
}

/** One crag: its left side lies in the light, its right side is hatched down the slope. */
function crag(plate: Plate, apex: Pt, left: Pt, right: Pt, seed: number, fine: boolean): void {
  const { u } = plate;
  const high = left[1] - apex[1];
  const west = ridge([left, [mix(left[0], apex[0], 0.5), left[1] - high * 0.36], [mix(left[0], apex[0], 0.82), left[1] - high * 0.78], apex], high * 0.05, seed);
  const east = ridge([apex, [mix(apex[0], right[0], 0.2), apex[1] + high * 0.26], [mix(apex[0], right[0], 0.55), apex[1] + high * 0.62], right], high * 0.05, seed + 5);
  const spine = ridge([apex, [apex[0] + high * 0.07, apex[1] + high * 0.2], [apex[0] - high * 0.05, apex[1] + high * 0.5], [apex[0] + high * 0.05, apex[1] + high * 0.78], [apex[0] - high * 0.04, left[1]]], high * 0.05, seed + 9);
  const body = pathOf((p) => form(p, [...west, ...east, [right[0], right[1] + 60], [left[0], left[1] + 60]]));
  plate.mask(body);
  plate.lines((p) => {
    const reader = (line: readonly Pt[]) => (t: number): Pt => {
      const f = clamp(t) * (line.length - 1);
      const i = Math.min(line.length - 2, Math.floor(f));
      return mixPt(line[i], line[i + 1], f - i);
    };
    const s = reader(spine);
    const e = reader(east);
    const w = reader([...west].reverse());
    /* hachures run down the slope: long and close on the shadow side, few and short in the light */
    const slope = (right[0] - apex[0]) / (high || 1);
    for (let band = 0; band < 3; band += 1) {
      const count = Math.floor((high * (1 - band * 0.22)) / ((fine ? 3.3 : 4) * u));
      for (let i = 0; i < count; i += 1) {
        const t = (i + 0.5) / count;
        const a = mixPt(s(t * 0.96), e(clamp(t * 0.96 + 0.02)), band * 0.31 + 0.1 * band * chance(i + band * 7 + seed));
        const wave = 0.75 + 0.45 * drift(i * 0.28 + band * 9, seed + 3);
        const long = high * (0.17 - 0.03 * band) * wave * (0.45 + 0.9 * t);
        if (long < 5 * u) continue;
        stroke(p, [a, [a[0] + long * slope * 0.42, a[1] + long * 0.42], [a[0] + long * slope * 0.78, a[1] + long]], u * mix(1.05, 0.65, band / 2), fade, 8);
      }
    }
    const lit = Math.floor(high / ((fine ? 7 : 10) * u));
    for (let i = 0; i < lit; i += 1) {
      const t = (i + 0.5) / lit;
      const a = mixPt(s(t), w(clamp(t * 0.97 + 0.02)), 0.12 + 0.5 * chance(i * 3 + seed));
      const long = high * 0.1 * (0.5 + chance(i + seed));
      stroke(p, [a, [a[0] - long * 0.3, a[1] + long * 0.45], [a[0] - long * 0.52, a[1] + long]], u * 0.65, fade, 7);
    }
    stroke(p, spine.filter((_, i) => i % 3 === 0), u * 1.05, (t) => 1 - 0.5 * t, 40);
  }, 1, body);
  plate.lines((p) => {
    stroke(p, west, u * 0.95, (t) => 0.45 + 0.55 * t, 60);
    stroke(p, east, u * 1.7, (t) => 1 - 0.4 * t, 60);
  });
}

/** The land goes on past the side of a very wide picture. */
const LAND_END = 1400;
const onward = (edge: readonly Pt[], seed: number): Pt[] => Array.from({ length: 24 }, (_, i) => [mix(1060, LAND_END, (i + 1) / 24), edge[edge.length - 1][1] + 2 * drift(i * 0.7, seed)] as Pt);

const LEDGE_TOP: readonly Pt[] = [[626, 500], [642, 482], [690, 473], [770, 470], [850, 472], [930, 468], [1060, 462]];

export function drawMountain(plate: Plate, fine: boolean): void {
  const { u } = plate;
  crag(plate, [962, 88], [716, 404], [1230, 404], 3, fine);
  crag(plate, [846, 176], [650, 408], [1030, 408], 21, fine);
  crag(plate, [1002, 252], [850, 440], [1170, 440], 47, fine);
  const top = curve(LEDGE_TOP, 60);
  const edge: Pt[] = Array.from({ length: 60 }, (_, i) => [top.x[i], top.y[i] + 2.4 * drift(i * 0.8, 71)]);
  const far = onward(edge, 73);
  const cliff = pathOf((p) => form(p, [...edge, ...far, [LAND_END, 860], [1060, 660], [965, 600], [868, 566], [780, 542], [712, 518], [664, 504]]));
  plate.contour(cliff, 0.4, 0);
  plate.lines((p) => {
    stroke(p, edge.filter((_, i) => i % 2 === 0), 1.5 * u, () => 1, 80);
    stroke(p, [edge[58], ...far], 1.5 * u, even, 40);
    for (let row = 0; row < 3; row += 1) {
      for (let i = 0; i < (fine ? 120 : 56); i += 1) {
        const f = (i + chance(i + row * 90)) / (fine ? 64 : 30);
        const x = mix(660, 1050, f);
        const y = 496 + row * 27 + 60 * (f - 0.2) * row * 0.5 + 8 * drift(f * 9, row);
        const long = mix(9, 26, chance(i * 7 + row)) * (1 - row * 0.12);
        stroke(p, [[x, y], [x + 3, y + long * 0.5], [x + 1, y + long]], u * mix(0.55, 0.9, chance(i)), fade, 7);
        if (i % 4 === 0) stroke(p, [[x - 9, y - 2], [x, y + 2.5 * drift(i, 3)], [x + 13, y - 1]], u * 0.9, swell, 8);
      }
    }
    const count = fine ? 150 : 74;
    for (let i = 0; i < count * 1.78; i += 1) {
      const f = (i + 0.5) / count;
      const j = Math.min(58, Math.floor(f * 59));
      const a = edge[j];
      const group = drift(f * 17, 9);
      const long = (group > 0 ? 62 : 30) * (0.5 + 0.7 * chance(i * 3)) * mix(0.35, 1.1, Math.min(1, f));
      const x = mix(edge[0][0], edge[59][0], f);
      stroke(p, [[x, a[1] + 1.5], [x + 3 + 5 * drift(i * 0.4, 4), a[1] + long * 0.5], [x - 2, a[1] + long]], u * mix(0.6, 1, chance(i)), fade, 8);
    }
    /* grass and stones on the ledge */
    for (let i = 0; i < 26; i += 1) {
      const x = mix(660, 1000, chance(i * 13 + 5));
      const y = 472 - 6 * chance(i * 5);
      stroke(p, [[x, y], [x + 1.5, y - 4], [x + 5 * (chance(i) - 0.3), y - 9]], 0.7 * u, fade, 6);
    }
  }, 1, cliff);
}

const BEACH: readonly Pt[] = [[352, 740], [384, 676], [440, 640], [520, 622], [620, 612], [740, 604], [860, 596], [1060, 584]];

/** Low land in the foreground, on which the man walks ashore. */
export function drawBeach(plate: Plate, fine: boolean): void {
  const { u } = plate;
  const top = curve(BEACH, 70);
  const edge: Pt[] = Array.from({ length: 70 }, (_, i) => [top.x[i], top.y[i] + 2 * drift(i * 0.7, 12)]);
  const far = onward(edge, 12);
  const land = pathOf((p) => form(p, [...edge, ...far, [LAND_END, 780], [340, 780]]));
  plate.contour(land, 0.4, 0);
  plate.lines((p) => {
    stroke(p, edge.filter((_, i) => i % 2 === 0), 1.35 * u, (t) => 0.5 + 0.5 * t, 90);
    stroke(p, [edge[68], ...far], 1.35 * u, even, 40);
    /* the last thin wave that runs out on the sand */
    for (let k = 0; k < 3; k += 1) {
      const shift = 7 + k * 6;
      stroke(p, edge.slice(2 + k * 2, 42 - k * 6).filter((_, i) => i % 3 === 0).map(([x, y]) => [x + shift * 0.9, y + shift * 0.75] as Pt), (0.8 - k * 0.15) * u, swell, 60);
    }
    const count = fine ? 330 : 130;
    for (let i = 0; i < count * 1.58; i += 1) {
      const x = i < count ? mix(420, 1040, chance(i * 3 + 7)) : mix(1040, LAND_END, chance(i * 3 + 7));
      const base = edge[clamp(Math.round(((x - 352) / 708) * 69), 0, 69)][1];
      const y = base + 12 + 90 * Math.pow(chance(i * 7 + 3), 1.4);
      const long = mix(3, 16, chance(i * 11)) * (0.6 + (y - base) / 60);
      stroke(p, [[x, y], [x + long, y - 0.6]], u * mix(0.5, 1, chance(i * 17)), swell);
    }
  }, 1, land);
}

/** A thin line of surf and the wet sand beyond it. */
export function drawForeshore(plate: Plate, y: number, fine: boolean): void {
  const { u } = plate;
  const edge: Pt[] = Array.from({ length: 96 }, (_, i) => [
    10 + i * 12, y + 2 * drift(i / 5, 40) + drift(i, 24) + 0.44 * Math.max(0, 17 - i) ** 2,
  ]);
  const sand = pathOf((p) => form(p, [...edge, [1150, 740], [10, 740]]));
  plate.mask(sand);
  plate.lines((p) => {
    stroke(p, edge, 1.2 * u, even, 160);
    for (let i = 1; i < 55; i += 6) {
      stroke(p, edge.slice(i, i + 5).map(([x, top]) => [x, top - 4 - chance(i) * 3] as Pt), 0.9 * u, swell, 12);
    }
  }, 2);
  plate.lines((p) => {
    for (let i = 0; i < (fine ? 260 : 110); i += 1) {
      const x = 60 + chance(i * 3) * 970;
      const level = y + 4 + 110 * chance(5 * i + 1) ** 1.6;
      stroke(p, [[x, level], [x + 4 + 22 * chance(i * 11), level - 0.8]], u * (0.46 + 0.4 * chance(i * 8)));
    }
  }, 2, sand);
}

/* ---------- the sky around the Pole ---------- */

/** Paths of the stars around the point (0, 0). */
export function drawTrails(plate: Plate, fine: boolean): void {
  const { u } = plate;
  const count = fine ? 330 : 170;
  const layers = [1, 2, 3];
  for (const layer of layers) {
    plate.lines((p) => {
      for (let i = layer - 1; i < count; i += 3) {
        const r = 22 + 700 * Math.pow((i + 0.5 + chance(i) * 0.8) / count, 0.86);
        const start = chance(i * 7 + 3) * TAU;
        const long = mix(0.16, 0.85, chance(i * 13 + 1)) * (layer === 1 ? 1.2 : 0.9);
        const weight = layer === 1 ? 1.25 : layer === 2 ? 0.9 : 0.65;
        const n = Math.max(6, Math.min(46, Math.ceil((long * r) / (9 * u))));
        for (let k = 0; k <= n; k += 1) {
          const a = start + (long * k) / n;
          add(Math.cos(a) * r, Math.sin(a) * r, weight * u * Math.pow(k / n, 0.7));
        }
        cut(p);
        const a = start + long;
        const size = (layer === 1 ? 1.5 : layer === 2 ? 1.1 : 0.8) * u;
        form(p, ring(Math.cos(a) * r, Math.sin(a) * r, size, size, 0, 9));
      }
    }, layer);
  }
}

/** A star with six short rays. */
export function star(p: Path2D, x: number, y: number, r: number, turn = 0): void {
  const points: Pt[] = [];
  for (let i = 0; i < 12; i += 1) {
    const a = turn + (TAU * i) / 12;
    const k = i % 2 ? 0.36 : 1;
    points.push([x + Math.cos(a) * r * k, y + Math.sin(a) * r * k]);
  }
  form(p, points);
}

const SKY_FISH_RADIUS = 164;

/** The spine curves around the Pole, straightening at the head above the gold line. */
export function skyFishBody(back: (t: number) => number, belly: (t: number) => number): Tube {
  const n = 80;
  const line: Line = { x: new Float64Array(n), y: new Float64Array(n) };
  for (let i = 0; i < n; i += 1) {
    const t = i / (n - 1);
    const a = mix(-1.02, -4.68, t);
    const radius = SKY_FISH_RADIUS + 18 * (1 - smooth(0, 0.19, t)) - 18 * smooth(0.62, 1, t);
    line.x[i] = Math.cos(a) * radius;
    line.y[i] = Math.sin(a) * radius;
  }
  return new Tube(line, (t) => back(t) * 0.92, (t) => belly(t) * 0.92, -1);
}

/** The stars of the fish: bright points on its outline, joined by thin lines, over faint scales. */
export function drawSkyFish(plate: Plate, body: Tube, fine: boolean): void {
  const { u } = plate;
  const angle = body.angle(0.99);
  const root = body.at(1, 0);
  const tip = (along: number, out: number): Pt => {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    return [root[0] + c * along - s * out, root[1] + s * along + c * out];
  };
  const fork = [tip(84, 65), tip(62, 27), tip(37, 1), tip(56, -28), tip(74, -62)];
  const tailRoot = 0.965;
  const tail = new Path2D();
  const rays = new Path2D();
  fin(tail, rays, {
    u, base: [body.at(tailRoot, 1), body.at(0.98), body.at(tailRoot, -1)], edge: fork,
    rays: fine ? 18 : 10, width: fine ? 1.25 : 1.1, notch: 0.055, bow: 0.055,
  });
  plate.contour(pathOf((p) => body.body(p, 0, 1, { start: 0.18 })), 0.9, 0.75, 3);
  plate.lines((p) => {
    body.scales(p, { u, across: fine ? 8 : 6, width: 0.95, from: 0.24, to: 1, bright: 0.6 });
    body.rings(p, { u, from: 0.06, to: 0.19, side: -1, gap: 3, width: 0.85, reach: 0.45 });
    body.rings(p, { u, from: 0.035, to: 0.19, side: 1, gap: 3, width: 0.75, reach: 0.25 });
  }, 2);
  plate.contour(tail, 0.75, 0.85, 3);
  plate.lines((p) => p.addPath(rays), 3);
  /* Leave the cheek clear between the lips and the bowed edge of the gill cover. */
  plate.lines((p) => {
    for (const side of [-1, 1]) body.along(p, side, 0, 0.21, 1.45 * u, fade);
    for (let i = 0; i < (fine ? 3 : 2); i += 1) {
      for (let k = 0; k <= 20; k += 1) {
        const f = k / 20;
        body.put(0.175 - i * 0.017 + 0.06 * Math.sin(Math.PI * f), mix(0.92 - i * 0.11, -0.95 + i * 0.12, f));
        add(body.x, body.y, (i ? 0.8 : 1.85) * u * swell(f));
      }
      cut(p);
    }
    const hinge = body.at(0.123, -0.51);
    stroke(p, [body.at(0, 0.96), body.at(0, 0.46), body.at(0.045, -0.1), body.at(0.094, -0.46), hinge], 1.35 * u, even);
    stroke(p, [body.at(0, -0.75), body.at(0.045, -0.58), body.at(0.086, -0.63), hinge], 1.05 * u, fade);
    if (fine) stroke(p, [body.at(0.047, 0.79), body.at(0.108, 0.8), body.at(0.15, 0.52)], 1.15 * u);
  });
  const [x, y] = body.at(0.107, 0.21);
  const r = fine ? 11 : 13;
  plate.contour(pathOf((p) => form(p, ring(x, y, r))), 1.05, 0.55);
  plate.lines((p) => {
    if (fine) arc(p, x, y, r * 0.72, -2.7, 1.5, 0.85 * u);
    star(p, x, y, r * 0.61, 0.3);
  });

  const outline: Pt[] = [];
  plate.lines((p) => {
    for (const side of [1, -1]) {
      for (let i = 2; i <= 10; i += 1) {
        const pt = body.at(i === 10 ? tailRoot : i / 10, side);
        if (i > 2) stroke(p, [outline[outline.length - 1], pt], 0.9 * u, even);
        outline.push(pt);
      }
    }
  }, 3);
  outline.push(fork[0], fork[2], fork[4]);
  plate.lines((p) => {
    outline.forEach((a, i) => star(p, a[0], a[1], (i % 3 === 0 ? 5.2 : i % 3 === 1 ? 3.4 : 4.2) * (fine ? 1.1 : 0.8) * u, chance(i) * 1.5));
  });
}

/* ---------- the flame ---------- */

export function drawFlame(plate: Plate, foot: Pt, scale: number): void {
  const { u } = plate;
  const at = (p: Pt): Pt => [foot[0] + p[0] * scale, foot[1] + p[1] * scale];
  const tongue = (points: readonly Pt[], width: number): Tube =>
    Tube.through(points.map(at), (t) => width * scale * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.14)), 0.9) * (1 - 0.25 * t), undefined, 1, 34);
  const sides = [
    tongue([[-20, 0], [-32, -26], [-22, -50], [-34, -76]], 11),
    tongue([[20, 0], [34, -22], [24, -46], [33, -68]], 10.5),
    tongue([[-9, 0], [-14, -40], [-2, -72], [-13, -106]], 14),
    tongue([[9, 0], [16, -34], [8, -62], [20, -92]], 12.5),
  ];
  /* A few weathered stones, with a light facet toward the fire. */
  for (const [x, y, w, h] of [[-87, 12, 24, 11], [-52, 8, 20, 17], [-29, 13, 10, 7], [43, 9, 17, 12], [70, 14, 22, 9], [121, 12, 9, 5]]) {
    const q = (a: number, b: number): Pt => at([x + Math.sign(x) * w * a, y + h * b]);
    const peak = -0.3 + chance(x) * 0.6;
    const stone = pathOf((p) => form(p, [q(-1, -0.12), q(-0.75, -0.7), q(peak, -1), q(0.65, -0.75), q(1, -0.24), q(0.86, 0), q(-0.4, 0.08)]));
    plate.lines((p) => stroke(p, [q(-1.2, 0.2), q(1.9, 0.2)], 1.6 * u));
    plate.contour(stone, 0.65, 0.9);
    plate.lines((p) => {
      stroke(p, [q(peak, -1), q(-0.34, -0.5), q(-0.42, 0)], 0.85 * u);
      for (let i = 0; i < 7; i += 1) {
        const f = i * 0.18;
        stroke(p, [q(f - 0.34, -0.5 - 0.2 * f), q(f - 0.12, 0.1)], 0.8 * u, even);
      }
    }, 2, stone);
  }
  for (const tube of sides) {
    plate.contour(pathOf((p) => tube.body(p, 0, 1, { start: 0.6 })), 0.55, 1.1);
    plate.lines((p) => tube.strands(p, { u, count: 5, width: 0.85, to: 0.92, seed: tube.length }));
  }
  const middle = tongue([[0, 2], [-6, -34], [8, -68], [0, -124]], 17);
  plate.contour(pathOf((p) => middle.body(p, 0, 1, { start: 0.7 })), 0.6, 1.3);
  plate.lines((p) => middle.strands(p, { u, count: 7, width: 0.95, to: 0.95, seed: 2 }));
  const core = tongue([[0, 0], [-2, -20], [3, -38], [0, -62]], 9.5);
  plate.contour(pathOf((p) => core.body(p, 0, 1, { start: 0.8 })), 1.5, 0.8, 0);
  plate.lines((p) => {
    core.body(p, 0, 1, { start: 0.8 });
  }, 3);
  plate.lines((p) => core.strands(p, { u, count: 3, width: 1.1, from: 0.05, to: 0.8, low: -0.6, high: 0.6, loose: 0.4 }), 0);
  plate.lines((p) => {
    for (let i = 0; i < 4; i += 1) {
      const y = 5 + i * 3;
      const w = 30 - i * 3;
      stroke(p, [at([-w, y]), at([0, y + 0.8]), at([w, y])], (0.95 - i * 0.12) * u, swell, 12);
    }
  }, 2);
}
