/*
 * The creatures of the scene. The serpent with seven heads, the sea fish and the bull share their
 * bodies: when the serpent is pulled apart, the left half of its coils becomes the fish and the right half the bull.
 */

import { Plate, TAU, Tube, add, chance, clamp, curve, cut, fade, fin, form, limbTube, loop, mix, mixPt, pathOf, profile, ring, smooth, stroke, swell } from './engrave';
import type { Limb, Line, Pt } from './engrave';

const SAMPLES = 72;

/* ---------- the two halves of the serpent ---------- */

/** From the neck down into the sea, up over the arch and out to the tip of the tail. */
const LEFT_COIL: readonly Pt[] = [
  [453, 492], [446, 526], [424, 578], [374, 620], [320, 592], [282, 505], [222, 428], [152, 462], [114, 556], [84, 612], [52, 592], [34, 520], [46, 462],
];
const RIGHT_COIL: readonly Pt[] = [
  [487, 492], [494, 526], [518, 580], [570, 624], [624, 596], [662, 512], [718, 440], [784, 474], [818, 560], [846, 612], [876, 592], [892, 528], [878, 474],
];
const FISH_SPINE: readonly Pt[] = [
  [440, 478], [404, 481], [352, 488], [288, 495], [222, 498], [160, 490], [108, 470], [72, 442],
];
const BULL_ORIGIN: Pt = [672, 474];
const BULL_SPINE: readonly Pt[] = [
  [2, -104], [55, -112], [125, -120], [195, -122], [250, -112],
];

const COIL_BACK = profile([[0, 34], [0.14, 34], [0.4, 31], [0.52, 31], [0.72, 22], [0.88, 12], [1, 1.5]]);
const COIL_BELLY = profile([[0, 18], [0.14, 20], [0.3, 26], [0.52, 25], [0.72, 18], [0.88, 10], [1, 1.5]]);
export const FISH_BACK = profile([[0, 9], [0.05, 25], [0.12, 43], [0.22, 62], [0.36, 72], [0.52, 65], [0.7, 42], [0.86, 19], [0.94, 13], [1, 15]]);
export const FISH_BELLY = profile([[0, 10], [0.05, 22], [0.12, 38], [0.22, 56], [0.38, 70], [0.54, 60], [0.7, 36], [0.86, 16], [0.94, 12], [1, 14]]);
const BULL_BACK = profile([[0, 34], [0.18, 78], [0.36, 70], [0.6, 52], [0.86, 50], [1, 30]]);
const BULL_BELLY = profile([[0, 36], [0.2, 60], [0.5, 54], [0.76, 42], [0.9, 36], [1, 26]]);

const leftCoil = curve(LEFT_COIL, SAMPLES);
const rightCoil = curve(RIGHT_COIL, SAMPLES);
const fishLine = curve(FISH_SPINE, SAMPLES);
const bullLine = curve(BULL_SPINE.map(([x, y]) => [BULL_ORIGIN[0] + x, BULL_ORIGIN[1] + y] as Pt), SAMPLES);

/** The seven necks at rest, from the left to the right. The last point is where the head sits. */
const NECKS: readonly (readonly Pt[])[] = [
  [[442, 552], [404, 452], [334, 424], [262, 436], [204, 412], [188, 362], [214, 322]],
  [[450, 556], [420, 436], [366, 386], [304, 366], [270, 324], [288, 282]],
  [[459, 552], [442, 424], [406, 364], [370, 326], [360, 286], [384, 254]],
  [[470, 556], [476, 430], [462, 376], [450, 344], [464, 312]],
  [[481, 552], [500, 424], [540, 364], [574, 324], [580, 284], [556, 254]],
  [[490, 556], [522, 436], [578, 386], [640, 366], [676, 324], [658, 282]],
  [[498, 552], [538, 452], [610, 424], [682, 436], [740, 410], [756, 360], [730, 322]],
];
const NECK_ORDER = [3, 1, 5, 2, 4, 0, 6];
const HEAD_ANGLES = [-0.62, -0.72, -0.95, -1.62, -2.2, -2.42, -2.52];
const HEAD_SIZES = [62, 58, 54, 56, 54, 58, 62];
const HEAD_GAPES = [0.9, 0.35, 0.8, 1, 0.45, 0.95, 0.7];

function blendLine(a: Line, b: Line, t: (f: number) => number, dy: (f: number) => number): Line {
  const n = a.x.length;
  const x = new Float64Array(n);
  const y = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    const f = i / (n - 1);
    const k = t(f);
    x[i] = mix(a.x[i], b.x[i], k);
    y[i] = mix(a.y[i], b.y[i], k) + dy(f);
  }
  return { x, y };
}

export interface BeastPose {
  /** 0: one serpent, 1: fish and bull. */
  split: number;
  /** 0: under the water, 1: risen. */
  rise: number;
  /** How far the fish has moved to the left and the bull to the right. */
  apart?: number;
}

/** How far each place of a body has gone from coil to beast: the head leads and the tail follows. */
const lead = (split: number) => (f: number): number => smooth(0, 1, clamp(split * 1.45 - 0.45 * f));

export interface Halves {
  left: Tube;
  right: Tube;
}

export function halves(pose: BeastPose): Halves {
  const { split } = pose;
  const sink = (1 - pose.rise) * 330;
  const apart = pose.apart ?? 0;
  const k = lead(split);
  const pull = 26 * Math.sin(Math.PI * clamp(split * 1.3));
  const left = blendLine(leftCoil, fishLine, k, () => sink);
  const right = blendLine(rightCoil, bullLine, k, (f) => sink - pull * Math.sin(Math.PI * f) * 1.6);
  for (let i = 0; i < SAMPLES; i += 1) {
    left.x[i] -= apart * 74;
    right.x[i] += apart * 48;
  }
  return {
    left: new Tube(left, (t) => mix(COIL_BACK(t), FISH_BACK(t), k(t)), (t) => mix(COIL_BELLY(t), FISH_BELLY(t), k(t)), -1),
    right: new Tube(right, (t) => mix(COIL_BACK(t), BULL_BACK(t), k(t)), (t) => mix(COIL_BELLY(t), BULL_BELLY(t), k(t)), 1),
  };
}

/** Where the mouth of the middle head, the mouth of the fish and the horns of the bull are, for the line of the fight. */
export function fightEnds(pose: BeastPose): { serpent: Pt; fish: Pt; bull: Pt } {
  const { left, right } = halves(pose);
  const sink = (1 - pose.rise) * 330;
  const chest = right.at(0, 0);
  return { serpent: [470, 268 + sink], fish: left.at(0, 0), bull: [chest[0] - 100, chest[1] - 62] };
}

/* ---------- heads of the serpent ---------- */

interface Frame {
  at: (forward: number, up: number) => Pt;
}

function frame(x: number, y: number, angle: number, size: number, crown: 1 | -1): Frame {
  const c = Math.cos(angle) * size;
  const s = Math.sin(angle) * size;
  return { at: (f, u) => [x + f * c + crown * u * s, y + f * s - crown * u * c] };
}

function turnAbout(p: Pt, hinge: Pt, angle: number): Pt {
  const dx = p[0] - hinge[0];
  const dy = p[1] - hinge[1];
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [hinge[0] + dx * c - dy * s, hinge[1] + dx * s + dy * c];
}

function serpentHead(plate: Plate, neck: Tube, angle: number, size: number, gape: number, crown: 1 | -1, fine: boolean): void {
  const [x, y] = neck.at(1);
  const { u, quick } = plate;
  const { at } = frame(x, y, angle, size, crown);
  const hinge = at(0.12, -0.05);
  const open = gape * 0.5 * crown;
  const jaw = (f: number, h: number): Pt => turnAbout(at(f, h), hinge, open);
  const skull = loop([at(-0.3, 0.17), at(-0.06, 0.27), at(0.14, 0.33), at(0.3, 0.3), at(0.5, 0.2), at(0.76, 0.17), at(0.95, 0.12), at(1.02, 0.02), at(0.9, -0.05), at(0.62, -0.02), at(0.36, -0.05), at(0.12, -0.1), at(-0.12, -0.2), at(-0.3, -0.18)], 5);
  const lower = loop([hinge, jaw(0.4, -0.08), jaw(0.7, -0.07), jaw(0.88, -0.05), jaw(0.9, -0.12), jaw(0.66, -0.18), jaw(0.34, -0.23), jaw(0.04, -0.26), at(-0.16, -0.2)], 5);
  const horn = Tube.through([at(0.1, 0.26), at(-0.12, 0.42), at(-0.4, 0.5), at(-0.62, 0.44)], (t) => size * 0.055 * (1 - t) + 0.3, undefined, 1, 14);
  const frill: Pt[] = [at(0.02, 0.18), at(-0.42, 0.3), at(-0.26, 0.12), at(-0.5, 0.06), at(-0.27, -0.05), at(-0.44, -0.22), at(-0.18, -0.16), at(-0.2, -0.38), at(0.02, -0.18)];

  plate.contour(
    pathOf((p) => {
      neck.body(p, 0, 1);
      for (let i = 0; i < (fine ? 13 : 8); i += 1) {
        const n = fine ? 13 : 8;
        const t = mix(0.22, 0.93, i / (n - 1));
        const a = neck.at(t - 0.022, 0.95);
        const b = neck.at(t + 0.022, 0.95);
        const c = neck.at(t - 0.03, 1);
        const away = 0.8 + 0.55 * Math.sin(Math.PI * t);
        neck.put(t - 0.03, 0);
        form(p, [a, [c[0] + (c[0] - neck.x) * 0.62 * away, c[1] + (c[1] - neck.y) * 0.62 * away], b]);
      }
      form(p, frill);
      horn.body(p, 0, 1);
      form(p, skull);
      form(p, lower);
    }),
    0.6,
    1.15,
  );
  plate.lines((p) => {
    const across = clamp(Math.round((neck.up[8] * 2) / (8 * u)), 3, 6);
    if (neck.up[8] / u > 7.5) neck.scales(p, { u, across, width: 0.95, from: 0.05, to: 0.96, low: -0.45, quick });
    else neck.rings(p, { u, gap: 2.7, width: 0.8, from: 0.05, to: 0.96, reach: 1.1 });
    if (fine) neck.along(p, -0.45, 0.06, 0.96, 0.7 * u);
    if (!quick) neck.rings(p, { u, gap: fine ? 4.6 : 4, width: 0.75, from: 0.06, to: 0.95, reach: 0.52, side: -1, bulge: 0.2 });
    neck.along(p, 1, 0.01, 1, 1 * u, (f) => smooth(0, 0.12, f));
    neck.along(p, -1, 0.01, 1, 1.1 * u, (f) => smooth(0, 0.12, f));
    horn.rings(p, { u, gap: 2.4, width: 0.6, reach: 1.2 });
    /* rays of the frill, mouth, brow, nostril */
    for (const [f, h] of [[-0.36, 0.26], [-0.44, 0.05], [-0.38, -0.19], [-0.17, -0.32]] as const) stroke(p, [at(0.0, 0.02 + h * 0.3), at(f, h)], 0.75 * u, fade);
    stroke(p, [at(0.14, -0.07), at(0.36, -0.03), at(0.62, 0), at(0.92, -0.03)], 1.1 * u);
    stroke(p, [at(0.14, 0.26), at(0.3, 0.24), at(0.46, 0.14)], 1.3 * u);
    stroke(p, [at(0.82, 0.1), at(0.88, 0.12), at(0.9, 0.08)], 0.9 * u);
    if (fine) {
      for (let i = 0; i < 6; i += 1) stroke(p, [at(0.02 + i * 0.045, -0.09 + i * 0.006), at(0.05 + i * 0.045, 0.06 + i * 0.012)], 0.6 * u, fade);
      for (let i = 0; i < 6; i += 1) stroke(p, [jaw(0.16 + i * 0.1, -0.225 + i * 0.012), jaw(0.2 + i * 0.1, -0.13)], 0.6 * u, fade);
      for (let i = 0; i < 4; i += 1) stroke(p, [at(0.5 + i * 0.08, 0.18 - i * 0.012), at(0.52 + i * 0.08, 0.09)], 0.55 * u, fade);
    }
    /* eye */
    const eye = at(0.31, 0.15);
    form(p, ring(eye[0], eye[1], size * 0.052, size * 0.034, angle, 12));
    /* fangs */
    if (gape > 0.25) {
      for (const f of [0.84, 0.66, 0.5]) form(p, [at(f + 0.035, -0.02), at(f - 0.035, -0.02), at(f - 0.01, -0.02 - 0.12 * gape)]);
      for (const f of [0.78, 0.58]) form(p, [jaw(f + 0.03, -0.07), jaw(f - 0.03, -0.07), jaw(f, 0.03)]);
    }
  });
  if (gape > 0.5) {
    plate.lines((p) => {
      const tip = jaw(1.12, 0.16);
      stroke(p, [at(0.3, -0.08), jaw(0.62, 0.05), jaw(0.9, 0.07), tip], 1.3 * u, even);
      stroke(p, [tip, jaw(1.26, 0.26)], 0.9 * u, fade);
      stroke(p, [tip, jaw(1.3, 0.12)], 0.9 * u, fade);
    });
  }
}

const even = (): number => 1;

/* ---------- the fish ---------- */

export interface FishLook {
  /** 0: still a coil of the serpent, 1: a fish with fins and jaws. */
  grow: number;
  gape: number;
  /** Detail for large pictures. */
  fine: boolean;
  /** Size of the fish against the fish of the second step. */
  size: number;
}

/** Draws a fish on a body whose spine runs from the mouth to the root of the tail. */
export function drawFish(plate: Plate, body: Tube, look: FishLook): void {
  const { u, quick } = plate;
  const { grow, fine, size } = look;
  const g = smooth(0.35, 1, grow);
  const back = (t: number, v: number, out: number, along: number): Pt => {
    body.put(t, 0);
    const mx = body.x;
    const my = body.y;
    body.put(t, v);
    const d = Math.hypot(body.x - mx, body.y - my) || 1;
    const angle = body.angle(clamp(t, 0.02, 0.98));
    return [body.x + ((body.x - mx) / d) * out + Math.cos(angle) * along, body.y + ((body.y - my) / d) * out + Math.sin(angle) * along];
  };
  const s = size * g;
  let tail: Path2D | null = null;
  const finLines = new Path2D();
  const finMasks = new Path2D();
  const tailLines = new Path2D();
  const outline = new Path2D();

  if (g > 0.02) {
    /* tail, two dorsal fins and the fin under the tail */
    const angle = body.angle(0.985);
    const c = Math.cos(angle);
    const d = Math.sin(angle);
    const root = body.at(1, 0);
    const up: Pt = body.side === -1 ? [d, -c] : [-d, c];
    const tailMasks = new Path2D();
    const way = (along: number, high: number): Pt => [root[0] + c * along * s + -up[0] * high * s, root[1] + d * along * s + -up[1] * high * s];
    fin(tailMasks, tailLines, { u, base: [body.at(0.955, 1.02), body.at(0.985, 0.4), body.at(0.985, -0.4), body.at(0.955, -1.02)], edge: [way(74, 92), way(60, 48), way(42, 8), way(52, -34), way(58, -74)], rays: fine ? 17 : 10, width: 1.15, notch: 0.07, bow: 0.06 });
    tail = tailMasks;
    fin(finMasks, finLines, {
      u,
      base: [body.at(0.27, 0.96), body.at(0.45, 0.97), body.at(0.66, 0.96)],
      edge: [back(0.29, 1, 14 * s, 10 * s), back(0.35, 1, 56 * s, 22 * s), back(0.47, 1, 48 * s, 30 * s), back(0.6, 1, 32 * s, 30 * s), back(0.68, 1, 17 * s, 24 * s)],
      rays: fine ? 15 : 9, width: 1.15, notch: 0.2, bow: 0.05,
    });
    fin(finMasks, finLines, { u, base: [body.at(0.76, 0.96), body.at(0.86, 0.96)], edge: [back(0.79, 1, 25 * s, 16 * s), back(0.86, 1, 21 * s, 20 * s), back(0.9, 1, 9 * s, 18 * s)], rays: fine ? 6 : 4, width: 0.9 });
    fin(finMasks, finLines, { u, base: [body.at(0.68, -0.96), body.at(0.84, -0.96)], edge: [back(0.71, -1, 32 * s, 18 * s), back(0.8, -1, 28 * s, 22 * s), back(0.88, -1, 10 * s, 20 * s)], rays: fine ? 8 : 5, width: 0.9 });
  }
  plate.contour(finMasks, 0.5, 0.9);
  plate.lines((p) => p.addPath(finLines));

  /* body, with the lower jaw turned open about its hinge */
  const gape = look.gape * g;
  const hinge = body.at(0.135, -0.42);
  const mouth = (t: number): number => mix(-0.05, -0.42, smooth(0, 0.135, t));
  const jaw = (t: number, v: number): Pt => turnAbout(body.at(t, v), hinge, -gape * 0.42 * body.side * -1 * smooth(0.2, 0.11, t));
  if (g > 0.05) {
    const upper: Pt[] = [];
    for (let i = 0; i <= 10; i += 1) upper.push(body.at((0.135 * (10 - i)) / 10, mouth((0.135 * (10 - i)) / 10)));
    for (let i = 0; i <= 60; i += 1) upper.push(body.at(i / 60, 1));
    for (let i = 60; i >= 11; i -= 1) upper.push(body.at(i / 60, -1));
    const lower: Pt[] = [];
    for (let i = 0; i <= 10; i += 1) lower.push(jaw(0.012 + (0.123 * (10 - i)) / 10, mouth((0.135 * (10 - i)) / 10) - 0.02));
    for (let i = 0; i <= 12; i += 1) lower.push(jaw(0.012 + (0.21 * i) / 12, -1));
    form(outline, upper);
    form(outline, lower);
  } else {
    body.body(outline, 0, 1, { start: 0.7 });
  }
  plate.contour(outline, 0.75, 1.9);

  plate.lines((p) => {
    const px = body.up[24] / u;
    const across = clamp(Math.round((px * 2) / (fine ? 9 : 6.4)), 4, 11);
    const first = mix(0.02, 0.245, g);
    body.scales(p, { u, across, width: 1.05, from: first, to: 0.985, low: mix(-0.45, -0.98, g), inner: fine && px > 26 && !quick ? 3 : 0, bright: 0.5, quick });
    if (g < 0.6) body.rings(p, { u, gap: fine ? 6 : 5, width: 0.8, from: 0.03, to: 0.97, reach: 0.55 * (1 - g), side: -1, bulge: 0.2 });
    body.rings(p, { u, gap: fine ? 3.1 : 3.4, width: 0.75, from: Math.max(0.03, first), to: 0.985, reach: 0.62, seed: 3 });
  });

  if (tail) {
    plate.contour(tail, 0.5, 0.9);
    plate.lines((p) => p.addPath(tailLines));
  }
  if (g > 0.05) {
    plate.lines((p) => {
      /* cover of the gills, cheek, jaws */
      for (let i = 0; i < 4; i += 1) {
        const shift = i * 0.013;
        for (let k = 0; k <= 16; k += 1) {
          const f = k / 16;
          const v = mix(0.86 - i * 0.05, -0.9 + i * 0.04, f);
          body.put(0.2 - shift + 0.05 * Math.sin(Math.PI * f), v);
          add(body.x, body.y, (i ? 0.75 : 1.9) * u * swell(f) * g);
        }
        cut(p);
      }
      body.rings(p, { u, gap: 2.8, width: 0.7 * g, from: 0.15, to: 0.2, reach: 0.8, seed: 9 });
      const lip = (shift: number, w: number): void => stroke(p, [body.at(0.004, mouth(0) + shift), body.at(0.05, mouth(0.05) + shift), body.at(0.1, mouth(0.1) + shift), hinge], w * u * g, even);
      lip(0, 1.3);
      lip(0.13, 0.7);
      stroke(p, [jaw(0.012, mouth(0) - 0.02), jaw(0.05, mouth(0.05) - 0.02), jaw(0.1, mouth(0.1) - 0.02), hinge], 1.2 * u * g, even);
      for (let i = 0; i < (fine ? 12 : 6); i += 1) {
        const t = mix(0.02, 0.19, i / (fine ? 11 : 5));
        const depth = mix(0.3, 0.5, i / 12);
        stroke(p, [jaw(t, -0.98), jaw(t + 0.012, -0.98 + depth)], 0.75 * u * g, fade);
      }
      for (let i = 0; i < (fine ? 9 : 4); i += 1) {
        const t = mix(0.015, 0.15, i / (fine ? 8 : 3));
        stroke(p, [body.at(t, 0.97), body.at(t + 0.012, 0.76)], 0.6 * u * g, fade);
      }
      if (gape > 0.15) {
        const tooth = (a: Pt, b: Pt, c: Pt): void => form(p, [a, b, c]);
        for (let i = 0; i < 6; i += 1) {
          const t = 0.012 + i * 0.018;
          const m = mouth(t);
          tooth(body.at(t - 0.006, m), body.at(t + 0.008, m), body.at(t + 0.002, m - 0.24 * gape - 0.1 * (1 - t * 8) * gape));
          tooth(jaw(t + 0.002, m), jaw(t + 0.014, m), jaw(t + 0.007, m + 0.22 * gape));
        }
      }
      /* the flank line */
      body.along(p, (f) => 0.16 + 0.12 * Math.sin(f * 2.6), 0.26, 0.95, 1 * u * g);
    });
    /* eye */
    const eye = body.at(0.098, 0.36);
    const r = 9.2 * size * g;
    plate.contour(pathOf((p) => form(p, ring(eye[0], eye[1], r * 1.28, r * 1.18))), 0.55, 0.9);
    plate.lines((p) => {
      form(p, ring(eye[0], eye[1], r * 0.94));
    });
    plate.mask(pathOf((p) => form(p, ring(eye[0], eye[1], r * 0.6))));
    plate.lines((p) => {
      form(p, ring(eye[0] - r * 0.22, eye[1] - r * 0.24, r * 0.17, r * 0.17, 0, 9));
      stroke(p, [body.at(0.045, 0.72), body.at(0.1, 0.72), body.at(0.14, 0.5)], 1.7 * u * g);
    });
    /* breast fin, over the body */
    const masks = new Path2D();
    const lines = new Path2D();
    fin(masks, lines, {
      u,
      base: [body.at(0.265, -0.18), body.at(0.27, -0.4), body.at(0.285, -0.6)],
      edge: [back(0.42, -0.02, 0, 6 * s), back(0.45, -0.38, 0, 10 * s), back(0.42, -0.78, 0, 10 * s), back(0.36, -0.98, 6 * s, 4 * s)],
      rays: fine ? 11 : 7,
      width: 1.2,
      notch: 0.09,
      bow: -0.08,
    });
    plate.contour(masks, 0.6, 1.2);
    plate.lines((p) => p.addPath(lines));
  }
}

/** A fish of any size on a free spine from the mouth to the tail; `side` says on which side its back lies. */
export function fishOn(points: readonly Pt[], size: number, side: 1 | -1): Tube {
  return new Tube(curve(points, SAMPLES), (t) => FISH_BACK(t) * size, (t) => FISH_BELLY(t) * size, side);
}

/* ---------- animals on four feet ---------- */

interface Quadruped {
  neck: Limb;
  head: Limb;
  legs: { near: boolean; limb: Limb }[];
  tail: Limb;
  hoof: number;
}

const BULL: Quadruped = {
  neck: { points: [[70, -124], [26, -138], [-16, -134], [-44, -120]], widths: [58, 56, 44, 30] },
  head: { points: [[-28, -140], [-48, -108], [-64, -72], [-76, -44]], widths: [25, 29, 20, 16] },
  legs: [
    { near: false, limb: { points: [[236, -112], [240, -76], [260, -44], [254, -14], [249, -4]], widths: [34, 24, 11, 8, 10] } },
    { near: false, limb: { points: [[34, -100], [2, -66], [-18, -46], [-6, -24], [2, -12]], widths: [30, 18, 11, 8, 9] } },
    { near: true, limb: { points: [[212, -110], [207, -78], [230, -46], [224, -15], [218, -4]], widths: [50, 33, 14, 9.5, 12.5] } },
    { near: true, limb: { points: [[50, -98], [42, -62], [46, -34], [41, -13], [36, -4]], widths: [38, 21, 13, 9, 12] } },
  ],
  tail: { points: [[252, -130], [274, -116], [284, -78], [276, -42], [288, -18]], widths: [7, 4, 3, 5, 1] },
  hoof: 10,
};

/** The bull. `grow` lets legs, neck and head come out of the body. */
export function drawBull(plate: Plate, torso: Tube, grow: number, scale: number, fine: boolean): void {
  const { u } = plate;
  const g = smooth(0.34, 0.86, grow);
  /* legs, neck and head swell out of the body from nothing */
  const bud = smooth(0, 0.45, g);
  const chest = torso.at(0, 0);
  const rump = torso.at(1, 0);
  const origin: Pt = [chest[0] - 2 * scale, chest[1] + 104 * scale];
  const end: Pt = [rump[0] - 250 * scale, rump[1] + 112 * scale];
  /** Each joint belongs to the front or to the rear of the body while that body still stretches. */
  const place = (p: Pt): Pt => {
    const rear = smooth(70, 200, p[0]);
    return [mix(origin[0], end[0], rear) + p[0] * scale, mix(origin[1], end[1], rear) + p[1] * scale];
  };
  const out = (limb: Limb): Limb => {
    const root = limb.points[0];
    return { points: limb.points.map((p) => mixPt(root, p, mix(0.12, 1, g))), widths: limb.widths.map((w) => w * bud * mix(0.5, 1, g)) };
  };
  const legs = BULL.legs.map((leg) => ({ near: leg.near, tube: limbTube(out(leg.limb), place, scale, 1) }));
  const neck = limbTube(out(BULL.neck), place, scale, -1);
  const head = limbTube({ points: BULL.head.points.map((p) => mixPt([20, -128], p, g)), widths: BULL.head.widths.map((w) => w * bud * mix(0.5, 1, g)) }, place, scale, -1);
  const tail = limbTube(out(BULL.tail), place, scale, 1, 26);
  const horn = (points: readonly Pt[]): Tube => Tube.through(points.map((p) => place(mixPt([-34, -140], p, g))), (t) => (9 * (1 - t) + 0.5) * scale * g, undefined, 1, 16);
  const nearHorn = horn([[-42, -140], [-72, -150], [-98, -166], [-104, -196]]);
  const farHorn = horn([[-30, -146], [-54, -162], [-72, -182], [-72, -210]]);

  const hoof = (tube: Tube, p: Path2D): void => {
    const t = 0.93;
    stroke(p, [tube.at(t, 1), tube.at(t + 0.02, 0), tube.at(t, -1)], 1 * u * g, even);
    for (let i = 0; i < 4; i += 1) stroke(p, [tube.at(t + 0.02, 0.6 - i * 0.4), tube.at(1, 0.6 - i * 0.4)], 0.7 * u * g, fade);
  };
  for (const leg of legs.filter((entry) => !entry.near)) {
    plate.contour(pathOf((p) => leg.tube.body(p, 0, 1, { end: 0.4 })), 0.5, 0.9, 2);
    plate.lines((p) => {
      leg.tube.rings(p, { u, gap: 2.6, width: 0.7, reach: 1.25 });
      hoof(leg.tube, p);
    }, 2);
  }
  plate.contour(pathOf((p) => { tail.body(p, 0, 1); farHorn.body(p, 0, 1); }), 0.55, 1);
  plate.lines((p) => {
    tail.strands(p, { u, count: 4, width: 0.8, from: 0.55, to: 1, loose: 0.3 });
    farHorn.rings(p, { u, gap: 3, width: 0.6, reach: 1.1 });
  });

  const dewlap: Pt[] = [place(mixPt([20, -110], [-46, -70], g)), place(mixPt([20, -100], [-26, -56], g)), place(mixPt([24, -90], [2, -46], g)), place(mixPt([30, -84], [34, -52], g)), place([60, -90]), place([30, -130])];
  plate.contour(
    pathOf((p) => {
      torso.body(p, 0, 1, { start: 0.6, end: 0.5 });
      for (const leg of legs) if (leg.near) leg.tube.body(p, 0, 1, { end: 0.35 });
      neck.body(p, 0, 1, { start: 0.3 });
      form(p, loop(dewlap));
    }),
    0.8,
    2,
  );
  plate.lines((p) => {
    torso.rings(p, { u, gap: fine ? 2.9 : 3.2, width: 0.9, from: 0.2, to: 0.99, reach: 1.15, bulge: 0.16, seed: 2 });
    torso.rings(p, { u, gap: fine ? 6 : 6.5, width: 0.7, from: 0.28, to: 0.97, reach: 0.5, side: 1, bulge: 0.16, seed: 5 });
    /* short hair along the flank, the ribs and the hollow in front of the hip */
    for (let i = 0; i < (fine ? 210 : 80); i += 1) {
      const t = 0.2 + 0.77 * chance(i * 3 + 1);
      const v = -0.62 + 1.36 * chance(i * 7 + 2);
      stroke(p, [torso.at(t, v), torso.at(t + 0.022, v - 0.05), torso.at(t + 0.045, v - 0.14)], 0.7 * u * g, fade, 6);
    }
    for (let i = 0; i < 5; i += 1) torso.along(p, (f) => mix(0.25, -0.62, f) + 0.05 * Math.sin(i), 0.42 + i * 0.055, 0.36 + i * 0.055, 1 * u * g);
  });
  for (const leg of legs.filter((entry) => entry.near)) {
    plate.mask(pathOf((p) => leg.tube.body(p, 0.1, 1, { start: 0.5, end: 0.35 })));
    plate.lines((p) => {
      leg.tube.rings(p, { u, gap: fine ? 2.7 : 3, width: 0.85, from: 0.04, reach: 1.2, seed: 4 });
      for (let i = 0; i < 6; i += 1) leg.tube.along(p, (f) => mix(-0.62 + i * 0.25, -0.2 + i * 0.1, f), 0.02 + 0.03 * chance(i), 0.3 + 0.1 * chance(i * 3), 0.85 * u * g);
      leg.tube.along(p, 1, 0.12, 1, 1.1 * u);
      leg.tube.along(p, -1, 0.16, 1, 1.1 * u);
      hoof(leg.tube, p);
    });
  }
  plate.mask(pathOf((p) => neck.body(p, 0.12, 1, { start: 0.8 })));
  plate.lines((p) => {
    /* the mane: short, curled hair in rows */
    const rows = fine ? 15 : 9;
    for (let i = 0; i < rows; i += 1) {
      for (let k = 0; k < (fine ? 11 : 7); k += 1) {
        const t = 0.03 + (0.93 * (i + (k % 2) * 0.5)) / rows;
        const v = 0.92 - (1.72 * k) / (fine ? 10 : 6);
        const [ax, ay] = neck.at(clamp(t + 0.05 * (chance(i * 5 + k * 3) - 0.5)), clamp(v + 0.12 * (chance(i * 7 + k) - 0.5), -0.96, 0.96));
        const long = (10 + 8 * chance(i * 3 + k * 11)) * scale;
        const lean = 1.25 + 0.75 * chance(i * 13 + k * 5) + 0.3 * (v < 0 ? 1 : 0);
        const c = Math.cos(lean);
        const d = Math.sin(lean);
        stroke(p, [[ax, ay], [ax + c * long * 0.4 - d * long * 0.16, ay + d * long * 0.4 + c * long * 0.16], [ax + c * long * 0.75 - d * long * 0.02, ay + d * long * 0.75], [ax + c * long + d * long * 0.14, ay + d * long - c * long * 0.14]], (0.75 + 0.6 * chance(i * 9 + k)) * u * g, swell, 9);
      }
    }
    for (let i = 0; i < 4; i += 1) stroke(p, [place([-34 + i * 11, -74 + i * 4]), place([-20 + i * 11, -62 + i * 3]), place([-4 + i * 10, -58 + i])], 0.85 * u * g);
  });
  const ear = Tube.through([place(mixPt([20, -128], [-24, -128], g)), place(mixPt([20, -128], [-2, -122], g)), place(mixPt([20, -128], [20, -108], g))], (t) => 9.5 * scale * Math.sin(Math.PI * clamp(t * 0.92 + 0.06)) * g, undefined, 1, 14);
  plate.contour(pathOf((p) => ear.body(p)), 0.65, 1.1);
  plate.lines((p) => ear.strands(p, { u, count: 3, width: 0.6, low: -0.5, high: 0.5 }));
  plate.contour(pathOf((p) => { head.body(p, 0, 1, { start: 0.75, end: 0.75 }); nearHorn.body(p, 0, 1); }), 0.75, 1.5);
  plate.lines((p) => {
    head.rings(p, { u, gap: 2.7, width: 0.85, from: 0.1, to: 1, reach: 0.95, seed: 6 });
    nearHorn.rings(p, { u, gap: 2.8, width: 0.75, to: 0.8, reach: 1.1 });
    if (g > 0.4) {
      for (let i = 0; i < 9; i += 1) {
        const a = head.at(0.02 + (i % 3) * 0.1, -0.6 + Math.floor(i / 3) * 0.6);
        stroke(p, [a, [a[0] - 5 * scale, a[1] + 3 * scale], [a[0] - 2 * scale, a[1] + 8 * scale]], 0.95 * u, swell, 8);
      }
      const eye = head.at(0.42, 0.34);
      form(p, ring(eye[0], eye[1], 4.4 * scale, 2.9 * scale, 0.9, 10));
      stroke(p, [head.at(0.3, 0.6), head.at(0.4, 0.62), head.at(0.52, 0.34)], 1.4 * u);
      const nose = head.at(0.96, -0.42);
      form(p, ring(nose[0], nose[1], 3.2 * scale, 2 * scale, 0.7, 9));
      stroke(p, [head.at(1, 0.55), head.at(0.9, 0.35), head.at(0.82, 0.55)], 1 * u);
    }
  });
}

/** A slender animal on four feet, standing on `foot` and facing right. */
export function drawHind(plate: Plate, foot: Pt, scale: number, fine: boolean, stride: number): void {
  const { u } = plate;
  const place = (p: Pt): Pt => [foot[0] + p[0] * scale, foot[1] + p[1] * scale];
  const step = Math.sin(stride * TAU) * 7;
  const torso = limbTube({ points: [[-58, -72], [-30, -76], [4, -73], [34, -78], [46, -86]], widths: [13, 19, 17, 20, 14] }, place, scale, 1, 30);
  const neck = limbTube({ points: [[34, -84], [50, -104], [58, -124], [64, -136]], widths: [17, 11, 7.5, 7] }, place, scale, 1);
  const head = limbTube({ points: [[58, -138], [70, -136], [84, -129], [93, -125]], widths: [7.5, 8.2, 5.2, 3.6] }, place, scale, 1);
  const leg = (x: number, bend: number, hip: number, w: number): Tube =>
    limbTube({ points: [[x, hip], [x + bend * 0.7, hip * 0.62], [x - bend, hip * 0.36], [x - bend * 0.3 + 1, -5], [x + 3, -1]], widths: [w, w * 0.6, 3.6, 2.6, 3.8] }, place, scale, 1);
  const far = [leg(-46 - step, 7, -66, 11), leg(28 + step, -3, -68, 10)];
  const near = [leg(-56 + step, 8, -66, 14), leg(38 - step, -3, -68, 12)];
  for (const tube of far) {
    plate.contour(pathOf((p) => tube.body(p, 0, 1, { end: 0.4 })), 0.5, 0.7, 2);
    plate.lines((p) => tube.rings(p, { u, gap: 2.6, width: 0.6, reach: 1.2 }), 2);
  }
  const ear = (dx: number): Tube => limbTube({ points: [[60 + dx, -142], [54 + dx, -150], [46 + dx, -156]], widths: [1.5, 4.2, 0.4] }, place, scale, 1, 12);
  const tail = limbTube({ points: [[-66, -76], [-74, -70], [-76, -60]], widths: [4, 4, 0.5] }, place, scale, 1, 12);
  plate.contour(
    pathOf((p) => {
      ear(6).body(p);
      torso.body(p, 0, 1, { start: 0.9, end: 0.6 });
      for (const tube of near) tube.body(p, 0, 1, { end: 0.35 });
      neck.body(p, 0, 1);
      head.body(p, 0, 1, { start: 0.8, end: 0.9 });
      ear(0).body(p);
      tail.body(p);
    }),
    0.7,
    1.3,
  );
  plate.lines((p) => {
    torso.rings(p, { u, gap: fine ? 2.7 : 3, width: 0.75, reach: 1.05, bulge: 0.2 });
    neck.rings(p, { u, gap: 2.7, width: 0.7, reach: 1 });
    head.rings(p, { u, gap: 2.4, width: 0.6, reach: 0.9 });
    for (const tube of near) {
      tube.rings(p, { u, gap: 2.6, width: 0.7, reach: 1.1 });
      tube.along(p, 1, 0.2, 1, 0.9 * u);
      tube.along(p, -1, 0.2, 1, 0.9 * u);
    }
    const eye = head.at(0.32, 0.25);
    form(p, ring(eye[0], eye[1], 1.7 * scale, 1.3 * scale, 0, 8));
  });
}

/* ---------- serpent, fish and bull in one plate ---------- */

export function drawBeasts(plate: Plate, pose: BeastPose, fine: boolean): void {
  const { split, rise } = pose;
  const { u } = plate;
  const { left, right } = halves(pose);
  const sink = (1 - rise) * 330;
  const melt = smooth(0.32, 0.68, split);

  /* the strands between the halves: they thin out, tear one after the other and spring back */
  if (split > 0.02 && split < 0.86) {
    plate.lines((p) => {
      const count = fine ? 13 : 9;
      for (let i = 0; i < count; i += 1) {
        const f = i / (count - 1);
        const t = mix(0.012, 0.2, f);
        const a = left.at(t, -0.96);
        const b = right.at(t, -0.96);
        const tear = 0.36 + 0.3 * chance(i * 3 + 1);
        const gone = smooth(tear, tear + 0.2, split);
        const sag = (14 + 26 * f) * (1 - 0.6 * split);
        const point = (k: number): Pt => [mix(a[0], b[0], k), mix(a[1], b[1], k) + Math.sin(Math.PI * k) * sag];
        const w = mix(6.4, 1.9, smooth(0, 0.55, split));
        const parts: [number, number][] = gone > 0 ? [[0, 0.5 * (1 - gone)], [1, 1 - 0.5 * (1 - gone)]] : [[0, 1]];
        for (const [from, to] of parts) {
          if (Math.abs(to - from) < 0.02) continue;
          for (let k = 0; k <= 16; k += 1) {
            const at = mix(from, to, k / 16);
            const q = point(at);
            const waist = gone > 0 ? fade(k / 16) : 0.22 + 0.78 * Math.pow(Math.abs(2 * at - 1), 1.6);
            add(q[0], q[1], w * u * waist);
          }
          cut(p);
        }
      }
    });
  }

  const drawNeck = (index: number): void => {
    const isLeft = index < 3;
    const body = isLeft ? left : right;
    const rest = isLeft ? leftCoil : rightCoil;
    const front = body.at(0, 0);
    const shift: Pt = [front[0] - rest.x[0], front[1] - rest.y[0] - sink];
    const goal: Pt = isLeft ? body.at(0.15, -0.15) : [front[0] - 30 * melt, front[1] - 4];
    const points = NECKS[index].map((q, i, list) => {
      const f = i / (list.length - 1);
      const lean = (isLeft ? -1 : 1) * 46 * smooth(0.05, 0.5, split) * f * f;
      const moved: Pt = [q[0] + shift[0] * (1 - 0.22 * f) + lean, q[1] + sink + shift[1] * (1 - 0.3 * f)];
      return mixPt(moved, goal, melt * (0.55 + 0.45 * f));
    });
    const width = mix(1, 0.62, melt);
    const neck = Tube.through(points, (t) => mix(24, 10.5, smooth(0.05, 0.8, t)) * width * Math.pow(smooth(-0.02, 0.17, t), 0.7), undefined, index <= 3 ? 1 : -1, 34);
    const crown = Math.cos(HEAD_ANGLES[index]) >= 0 ? 1 : -1;
    serpentHead(plate, neck, HEAD_ANGLES[index], HEAD_SIZES[index] * mix(1, 0.14, melt), HEAD_GAPES[index], crown, fine);
  };

  const grow = lead(split)(0.5);
  const bodies = (): void => {
    if (split < 0.5) {
      drawFish(plate, left, { grow: split, gape: 1, fine, size: 1 });
      if (split < 0.12) drawCoil(plate, right, fine);
      else drawBull(plate, right, split, 1, fine);
    } else {
      drawFish(plate, left, { grow: split, gape: 1, fine, size: 1 });
      drawBull(plate, right, split, 1, fine);
    }
    if (split < 0.7) drawCoil(plate, right, fine, 1 - smooth(0.35, 0.7, split), split >= 0.12);
  };
  if (melt < 0.9 && grow > 0.05) for (const index of NECK_ORDER) drawNeck(index);
  bodies();
  if (melt < 0.9 && grow <= 0.05) for (const index of NECK_ORDER) drawNeck(index);
}

/** The scaly coil of the serpent. With `skin` only the scales are drawn, over a body that is there already. */
function drawCoil(plate: Plate, body: Tube, fine: boolean, strength = 1, skin = false): void {
  const { u } = plate;
  if (!skin) plate.contour(pathOf((p) => body.body(p, 0, 1, { start: 0.7 })), 0.75, 1.9);
  if (strength < 0.03) return;
  plate.lines((p) => {
    const across = clamp(Math.round((body.up[24] * 2) / u / (fine ? 9 : 6.4)), 4, 8);
    body.scales(p, { u, across, width: 1.05 * strength, from: 0.02, to: 0.985, low: -0.45, bright: 0.5, quick: plate.quick });
    body.rings(p, { u, gap: fine ? 6 : 5, width: 0.8 * strength, from: 0.03, to: 0.97, reach: 0.55, side: -1, bulge: 0.2 });
    body.rings(p, { u, gap: fine ? 3.1 : 3.4, width: 0.75 * strength, from: 0.03, to: 0.985, reach: 0.62, seed: 3 });
  });
}
