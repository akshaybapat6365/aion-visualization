/*
 * The church, twice: as it stands on the hill, seen from the side, and as a
 * wall seen from close by, with the great window and the row of smaller pictures.
 */

import { Plate, TAU, chance, clamp, curve, dense, ellipse, lerp, pointed, smooth } from './engrave';
import type { Pt } from './engrave';
import { HEADS, christ, gospelBook } from './people';

/** Measures of the far church in its own units: from the west tower to the apse. y runs down, the ground is 0. */
export const CHURCH = { wide: 356, tall: 270, window: [214, -84] as Pt, hole: [199, -22] as Pt, stone: [24, 15] as Pt };

type Edge = readonly [number, number, number, number];
const quad = ([x0, y0, x1, y1]: Edge): Pt[] => [[x0, y0], [x0, y1], [x1, y1], [x1, y0]];

/** Courses of cut stone with staggered joints; only some of the joints are drawn. */
export function masonry(plate: Plate, [x0, y0, x1, y1]: Edge, course: number, block: number, weight: number, seed: number, share = 0.6, skip?: (x: number, y: number) => boolean): void {
  const random = chance(seed);
  const rows = Math.max(1, Math.round((y1 - y0) / course));
  const free = skip ?? ((): boolean => false);
  for (let row = 0; row <= rows; row += 1) {
    const y = lerp(y0, y1, row / rows);
    if (row && row < rows) {
      const wait = random();
      plate.broken(Math.max(6, Math.round((x1 - x0) / 5)), (t) => {
        const x = lerp(x0, x1, t);
        return [[x, y], free(x, y) ? -1 : share + 0.35 * Math.sin(x / (block * 1.7) + wait * TAU)];
      }, weight, 'shade');
    }
    if (row === rows) break;
    const next = lerp(y0, y1, (row + 1) / rows);
    for (let x = x0 + (row % 2 ? 0.5 : 1) * block; x < x1 - 2; x += block * lerp(0.86, 1.14, random())) {
      if (random() < share && !free(x, (y + next) / 2)) plate.cut([[x, y], [x, next]], () => weight, 'shade');
    }
  }
}

export function church(k: number, weight: number): Plate {
  const plate = new Plate();
  const on = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [x * k, y * k] as Pt);
  const random = chance(77);
  /** A wall: dark grows from the lit left side to the right. */
  const wall = (shape: readonly Pt[], from: number, to: number, low = 0, thick = 1.4): void => {
    const outline = dense(on(shape), 6);
    plate.cover(outline);
    plate.hatch(outline, 0, 2.5, weight * 0.55, { tone: (x) => low + (0.95 - low) * clamp((x / k - from) / (to - from)) ** 1.6 });
    plate.contour(outline, weight * 0.75, weight * thick);
  };
  const box = (x0: number, y0: number, x1: number, y1: number, low = 0, thick = 1.4): void => wall(quad([x0, y0, x1, y1]), x0, x1, low, thick);
  const line = (points: readonly Pt[], width = 1): void => void plate.cut(on(points), () => weight * width);
  /** A roof: lines that run down the slope, closer where the shade lies. */
  const roof = (shape: readonly Pt[], low = 0.34): void => {
    const outline = dense(on(shape), 6);
    plate.cover(outline);
    plate.hatch(outline, Math.PI / 2, 2.4, weight * 0.62, { tone: (x, y) => low + 0.34 * Math.sin(x / (k * 17)) * Math.sin(y / (k * 9) + x / (k * 31)) + 0.12 });
    plate.contour(outline, weight * 0.8, weight * 1.5);
  };
  const lancet = (cx: number, sill: number, half: number, spring: number, rise: number, lights = true): void => {
    const shape = pointed(cx, sill, half, spring, rise).map(([x, y]) => [x * k, y * k] as Pt);
    plate.form(shape, weight * 0.9, weight * 1.5);
    if (!lights) return;
    line([[cx, sill], [cx, spring + rise * 0.05]], 0.8);
    if (half * k > 5) {
      plate.cut(ellipse(cx * k, (spring - rise * 0.42) * k, half * 0.36 * k, half * 0.36 * k, 0, 0, TAU, 14), () => weight * 0.8);
      for (let y = sill - 6; y > spring; y -= 6) line([[cx - half, y], [cx + half, y]], 0.45);
    }
  };
  const pinnacle = (x: number, y: number, half: number, tall: number): void => {
    const shape = dense(on([[x - half, y], [x - half * 0.8, y - tall * 0.3], [x, y - tall], [x + half * 0.8, y - tall * 0.3], [x + half, y]]), 3);
    plate.form(shape, weight * 0.8, weight * 1.5);
    plate.hatch(shape, 0, 2, weight * 0.55, { tone: (px) => 0.15 + (px / k - x) / half });
  };
  const pier = (x: number, top: number): void => {
    wall([[x - 5.4, 0], [x - 5.4, -28], [x - 4, -32], [x - 4, top], [x + 4, top], [x + 4, -32], [x + 5.4, -28], [x + 5.4, 0]], x - 2, x + 3, 0.1, 1.7);
    line([[x - 5.4, -28], [x + 5.4, -28]], 0.9);
    pinnacle(x, top, 4.4, 20);
  };

  /* high wall and roof of nave and choir */
  const bays = [80, 118, 156];
  const choir = [268, 305];
  roof([[56, -100], [56, -143], [326, -143], [326, -100]]);
  line([[56, -143], [326, -143]], 1.9);
  for (let x = 62; x < 326; x += 6.4) line([[x, -143], [x, -146.5]], 0.8);
  roof([[326, -143], [326, -100], [353, -100]], 0.6);
  wall([[324, -100], [324, -44], [349, -44], [352, -100]], 322, 350, 0.35, 1.8);
  lancet(337, -62, 5.4, -80, 9);
  wall([[56, -60], [56, -100], [326, -100], [326, -60]], -900, 900, 0.1);
  for (const x of [...bays, ...choir]) lancet(x, -66, 9, -82, 12);
  line([[56, -97], [326, -97]], 0.8);
  /* aisles */
  roof([[56, -46], [60, -63], [326, -63], [326, -46]], 0.24);
  wall([[56, 0], [56, -46], [326, -46], [326, 0]], -700, 900, 0.1);
  if (k > 0.6) masonry(plate, [58 * k, -46 * k, 326 * k, 0], 6.5 * k, 13 * k, weight * 0.5, 9, 0.4);
  for (const x of [...bays, ...choir]) lancet(x, -11, 9.4, -28, 12.5);
  /* the chapel at the east end */
  wall([[324, 0], [324, -46], [342, -46], [357, -41], [357, 0]], 318, 356, 0.2, 2);
  roof([[322, -46], [326, -63], [340, -60], [359, -41], [342, -46]], 0.55);
  lancet(333, -11, 5, -27, 9);
  lancet(349.5, -11, 3.4, -26, 8);
  for (const x of [61, 99, 137, 175, 249.5, 286.5, 324]) pier(x, -64);

  /* the small spire over the crossing */
  const needle = dense(on([[206, -150], [208, -168], [214, -212], [220, -168], [222, -150]]), 4);
  plate.form(needle, weight * 0.9, weight * 1.6);
  plate.hatch(needle, 0, 2.1, weight * 0.55, { tone: (x) => 0.1 + (x / k - 212) / 7 });

  /* the arm of the cross, with the great window */
  wall([[181, 0], [181, -104], [214, -162], [247, -104], [247, 0]], 150, 262, 0, 1.6);
  if (k > 0.6) masonry(plate, [188 * k, -40 * k, 240 * k, -4 * k], 7.2 * k, 14 * k, weight * 0.55, 21, 0.7, (x, y) => Math.abs(x / k - CHURCH.hole[0]) < 13 && Math.abs(y / k - CHURCH.hole[1]) < 9);
  line([[184, -106], [214, -157], [244, -106]], 0.8);
  plate.form(ellipse(214 * k, -135 * k, 6.4 * k, 6.4 * k, 0, 0, TAU, 20).slice(0, -1), weight * 0.8, weight * 1.4);
  for (let leaf = 0; leaf < 3; leaf += 1) line([[214, -135], [214 + 6 * Math.sin(leaf * 2.1), -135 - 6 * Math.cos(leaf * 2.1)]], 0.7);
  const arch = pointed(214, -44, 20, -88, 30).map(([x, y]) => [x * k, y * k] as Pt);
  plate.form(arch, weight * 1.1, weight * 1.9);
  plate.cut(pointed(214, -44, 17, -88, 26).map(([x, y]) => [x * k, y * k] as Pt), () => weight * 0.6);
  const figure = christ(56 * k, weight * 0.62);
  plate.add(figure, 214 * k, -46 * k, 1, 1, 0, { accent: 'line' });
  line([[181, -40], [247, -40]], 1.2);
  line([[181, -36.5], [247, -36.5]], 0.7);
  for (const x of [181, 247]) {
    wall([[x - 7, 0], [x - 7, -48], [x - 5, -52], [x - 5, -104], [x + 5, -104], [x + 5, -52], [x + 7, -48], [x + 7, 0]], x - 2, x + 5, 0.1, 1.9);
    line([[x - 7, -48], [x + 7, -48]], 0.9);
    pinnacle(x, -104, 5.6, 27);
  }

  /* the west tower */
  box(6, 0, 56, -160, 0, 1.8);
  if (k > 0.6) masonry(plate, [10 * k, -100 * k, 52 * k, 0], 7.4 * k, 13 * k, weight * 0.5, 31, 0.5, (x, y) => Math.abs(x / k - 31) < 12 && (y / k > -38 || (y / k > -92 && y / k < -56)));
  lancet(31, -8, 9.5, -26, 13, false);
  plate.cut(pointed(31, -8, 6.6, -26, 9).map(([x, y]) => [x * k, y * k] as Pt), () => weight * 0.7);
  for (const x of [22.5, 39.5]) lancet(x, -58, 5, -78, 9, false);
  for (const x of [20.5, 41.5]) {
    lancet(x, -106, 6.8, -136, 13, false);
    for (let y = -109; y > -138; y -= 4) line([[x - 6.4, y], [x + 6.4, y - 1.6]], 0.75);
  }
  for (const y of [-50, -99, -158]) {
    line([[1, y], [61, y]], 1.6);
    line([[2, y + 3], [60, y + 3]], 0.7);
  }
  for (const side of [-1, 1]) {
    const at = (x: number): number => 31 + side * x;
    wall([[at(20), 0], [at(20), -150], [at(28), -150], [at(28), -102], [at(31), -98], [at(31), -54], [at(34), -50], [at(34), 0]], side < 0 ? -30 : at(18), side < 0 ? 60 : at(30), side < 0 ? 0 : 0.2, 1.9);
  }
  box(2, -158, 60, -167, 0.15);
  for (let x = 6; x < 58; x += 6) line([[x, -159], [x, -166]], 0.8);
  const tip: Pt = [31, -262];
  const spire = dense(on([[9, -167], tip, [53, -167]]), 14);
  plate.cover(spire);
  plate.hatch(spire, 0, 2.3, weight * 0.6, { tone: (x, y) => {
    const wide = 22 * clamp((y / k + 262) / 95);
    const u = (x / k - 31) / (wide || 1);
    return u > 0.42 ? 1 : u > -0.42 ? 0.3 : -0.05;
  } });
  for (const u of [-0.42, 0.42]) line([[31 + 22 * u, -167], tip], 0.9);
  plate.contour(spire, weight * 1, weight * 1.9);
  for (let step = 1; step < 9; step += 1) {
    const t = step / 9;
    for (const side of [-1, 1]) line([[31 + side * 22 * (1 - t), lerp(-167, -262, t)], [31 + side * (22 * (1 - t) + 2.6), lerp(-167, -262, t) - 2]], 1.1);
  }
  for (const x of [6, 56]) pinnacle(x, -166, 5, 30);
  const dormer = pointed(31, -167, 5.6, -178, 11).map(([x, y]) => [x * k, y * k] as Pt);
  plate.form(dormer, weight * 0.9, weight * 1.5);
  line([[31, -260], [31, -272]], 1.6);
  line([[27.4, -268], [34.6, -268]], 1.6);

  /* a step along the foot of the walls */
  const foot = dense(on([[-6, 0], [-6, -3.4], [360, -3.4], [360, 0]]), 20);
  plate.form(foot, weight * 0.8, weight * 1.6);
  void random;
  return plate;
}

/* ---------- the wall from close by ---------- */

export interface Near {
  /** The axis on which window, ladder and way lie. */
  axis: number;
  ground: number;
  /** Sill, springing and point of the great window, and half its width. */
  sill: number;
  spring: number;
  top: number;
  half: number;
  figureHeight: number;
  figureFoot: number;
  bookEdge: Pt;
  /** Half the width of the ladder. */
  rail: number;
  /** Size of things. */
  n: number;
}

export function nearOf(width: number, height: number): Near {
  const n = Math.min(height / 645, width / 800);
  const axis = 0.36 * width;
  const ground = 0.872 * height;
  const sill = 0.418 * height;
  const top = 0.028 * height;
  const figureHeight = (sill - top) * 0.86;
  const figureFoot = sill - 9 * n;
  const s = figureHeight / HEADS;
  const bookEdge: Pt = [axis + 0.84 * s, figureFoot - 4.96 * s];
  return { axis, ground, sill, spring: 0.168 * height, top, half: 64 * n, rail: 32 * n, n, figureHeight, figureFoot, bookEdge };
}

/** The great window with its figure, and round it the wall of the church. Behind, in gray, the other pictures. */
export function nearWall(width: number, height: number, weight: number): { back: Plate; front: Plate; book: Plate } {
  const near = nearOf(width, height);
  const { axis, ground, sill, spring, top, half, n } = near;
  const back = new Plate();
  const front = new Plate();
  const big = weight * 1.05;

  /* behind: the walls to the left and right, with their own windows */
  const edge = 172 * n;
  /* it goes on beyond the frame, because it is seen smaller while the view comes near */
  const out = 0.24 * width;
  const windowsAt = [axis - 268 * n, axis + 268 * n, axis + 430 * n, axis + 592 * n, axis + 754 * n, axis - 430 * n];
  masonry(back, [-out, -4, axis - edge, ground], 21 * n, 46 * n, weight * 0.7, 4, 0.55, (x, y) => windowsAt.some((cx) => Math.abs(x - cx) < 47 * n && y < 0.6 * height));
  masonry(back, [axis + edge, -4, width + out, ground], 21 * n, 46 * n, weight * 0.7, 6, 0.55, (x, y) => windowsAt.some((cx) => Math.abs(x - cx) < 47 * n && y < 0.6 * height));
  windowsAt.forEach((cx, index) => {
    const base = 0.545 * height;
    for (const [grow, wide] of [[44, 1.3], [38, 0.8], [34, 1]] as const) back.contour(dense(pointed(cx, base, grow * n, 0.235 * height, grow * 1.55 * n, 12), 2), weight * wide * 0.8, weight * wide * 1.5);
    back.cut([[cx - 48 * n, base], [cx + 48 * n, base]], () => weight * 2);
    glass(back, cx, base, 34 * n, 0.235 * height, 34 * 1.55 * n, 13 * n, weight * 0.62, index % 2 ? 0.55 : 0.4);
    const middle = 0.4 * height;
    const badge = ellipse(cx, middle, 29 * n, 36 * n, 0, 0, TAU, 40).slice(0, -1);
    back.form(badge, weight, weight * 1.7);
    (index % 2 ? lambOf : doveOf)(back, cx, middle, n, weight);
  });
  for (const cx of [axis - 187 * n, axis + 349 * n, axis + 511 * n, axis + 673 * n, axis - 349 * n]) {
    const pier = dense([[cx - 15 * n, ground], [cx - 15 * n, 0.5 * height], [cx - 11 * n, 0.47 * height], [cx - 11 * n, -6], [cx + 11 * n, -6], [cx + 11 * n, 0.47 * height], [cx + 15 * n, 0.5 * height], [cx + 15 * n, ground]], 8);
    back.cover(pier);
    back.hatch(pier, 0, 2.7, weight * 0.55, { tone: (x) => (x - cx + 4 * n) / (17 * n) });
    back.contour(pier, weight * 0.9, weight * 1.8);
  }

  /* the arm of the church that stands forward */
  const face = quad([axis - edge, ground, axis + edge, -8]);
  front.cover(face);
  const inWindow = (x: number, y: number): boolean => Math.abs(x - axis) < half + 24 * n && y < sill + 9 * n;
  masonry(front, [axis - edge, -6, axis + edge, ground - 40 * n], 32 * n, 52 * n, weight * 0.85, 12, 0.78, inWindow);
  front.hatch(quad([axis - edge, ground, axis + edge, 0]), 0, 3, weight * 0.5, { tone: (x, y) => {
    if (inWindow(x, y)) return -1;
    const past = (x - axis - half - 24 * n) / (26 * n);
    const cast = past > 0 && past < 1 && y < sill ? 0.8 - 0.7 * past : 0;
    return Math.max(cast, 0.72 * smooth(edge * 0.5, edge, x - axis));
  } });
  for (const side of [-1, 1]) {
    const cx = axis + side * (edge - 4 * n);
    const pier = dense([[cx - 24 * n, ground], [cx - 24 * n, 0.55 * height], [cx - 18 * n, 0.52 * height], [cx - 18 * n, -8], [cx + 18 * n, -8], [cx + 18 * n, 0.52 * height], [cx + 24 * n, 0.55 * height], [cx + 24 * n, ground]], 9);
    front.cover(pier);
    front.hatch(pier, 0, 2.6, weight * 0.6, { tone: (x) => -0.05 + (x - cx + 3 * n) / (22 * n) });
    masonry(front, [cx - 18 * n, 0, cx + 18 * n, 0.52 * height], 32 * n, 30 * n, weight * 0.7, 3, 0.3);
    front.contour(pier, big, big * 2);
    front.cut([[cx - 26 * n, 0.55 * height], [cx + 26 * n, 0.55 * height]], () => big * 1.7);
    front.cut([[cx - 19 * n, 0.52 * height], [cx + 19 * n, 0.52 * height]], () => big);
  }

  /* window: three mouldings, glass, the figure */
  const rise = spring - top;
  for (const [grow, thin, thick] of [[22, 1, 2.2], [15, 0.7, 1.1], [8, 0.9, 1.6], [0, 1.1, 1.9]] as const) {
    const shape = dense(pointed(axis, sill, half + grow * n, spring, rise + grow * n, 14), 2);
    front.form(shape, big * thin, big * thick);
  }
  glass(front, axis, sill, half, spring, rise, 17 * n, weight * 0.55, 0.3);
  const tall = near.figureHeight;
  /* light round the figure, as in the glass of old windows */
  const heart: Pt = [axis, sill - tall * 0.56];
  const almond = curve([[axis, sill - 3 * n], [axis - half * 0.72, sill - tall * 0.42], [axis - half * 0.62, sill - tall * 0.82], [axis, sill - tall * 1.1], [axis + half * 0.62, sill - tall * 0.82], [axis + half * 0.72, sill - tall * 0.42]], true, 12);
  front.form(almond, big, big * 1.6);
  for (let ray = 0; ray < 64; ray += 1) {
    const angle = (ray / 64) * TAU;
    const spot = almond.reduce((best, point) => {
      const off = Math.abs(Math.atan2(Math.sin(Math.atan2(point[1] - heart[1], point[0] - heart[0]) - angle), Math.cos(Math.atan2(point[1] - heart[1], point[0] - heart[0]) - angle)));
      return off < best.off ? { off, point } : best;
    }, { off: 9, point: heart }).point;
    front.cut([[lerp(heart[0], spot[0], ray % 2 ? 0.72 : 0.5), lerp(heart[1], spot[1], ray % 2 ? 0.72 : 0.5)], [lerp(heart[0], spot[0], 0.95), lerp(heart[1], spot[1], 0.95)]], weight * 0.7, 'shade');
  }
  front.add(christ(tall, weight * 1.05), axis, near.figureFoot);
  const book = new Plate().add(gospelBook(tall, weight * 1.35), axis, near.figureFoot);
  /* sill and string course */
  const ledge = dense([[axis - half - 30 * n, sill], [axis - half - 30 * n, sill + 8 * n], [axis + half + 30 * n, sill + 8 * n], [axis + half + 30 * n, sill]], 10);
  front.form(ledge, big, big * 2);

  /* the foot of the wall */
  const plinth = dense([[axis - edge - 26 * n, ground], [axis - edge - 26 * n, ground - 30 * n], [axis - edge - 20 * n, ground - 40 * n], [axis + edge + 20 * n, ground - 40 * n], [axis + edge + 26 * n, ground - 30 * n], [axis + edge + 26 * n, ground]], 14);
  front.form(plinth, big, big * 2);
  front.cut([[axis - edge - 26 * n, ground - 30 * n], [axis + edge + 26 * n, ground - 30 * n]], () => big);
  front.hatch([[axis - edge - 22 * n, ground - 31 * n], [axis + edge + 22 * n, ground - 31 * n], [axis + edge + 20 * n, ground - 40 * n], [axis - edge - 20 * n, ground - 40 * n]], 0, 2.5, weight * 0.6);
  masonry(front, [axis - edge - 24 * n, ground - 30 * n, axis + edge + 24 * n, ground], 15 * n, 60 * n, weight * 0.7, 8, 0.7);
  return { back, front, book };
}

/** The ground at the foot of the wall: again a thin light layer above a thick dark one. */
export function nearGround(width: number, height: number, weight: number): Plate {
  const { ground, n } = nearOf(width, height);
  const plate = new Plate();
  const random = chance(29);
  /* it goes on beyond the frame, because it is seen smaller while the view comes near */
  const out = 0.24 * width;
  const floor = height + 0.34 * height;
  const surface = (x: number): number => ground + 2.4 * n * Math.sin(x / (61 * n)) * smooth(0, 1, Math.abs(x - 0.36 * width) / (230 * n));
  plate.cover([[-out, ground], [width + out, ground], [width + out, floor], [-out, floor]]);
  const row = (at: (x: number) => number, wide: number, tone: (x: number) => number): void => void plate.broken(220, (t) => {
    const x = lerp(-out, width + out, t);
    return [[x, at(x)], tone(x)];
  }, wide, 'line');
  /* earth: stones of many sizes, and between them short strokes that grow fewer with the depth */
  const stones: { x: number; y: number; r: number }[] = [];
  for (let tries = 0; tries < 420 && stones.length < 96; tries += 1) {
    const r = lerp(4, 15, random() ** 2) * n;
    const x = lerp(-out, width + out, random());
    const y = lerp(ground + r * 0.9 + 4 * n, floor, random() ** 1.6);
    if (stones.some((other) => Math.hypot(other.x - x, (other.y - y) * 1.5) < (other.r + r) * 1.25)) continue;
    stones.push({ x, y, r });
    const phase = random() * TAU;
    const shape = Array.from({ length: 18 }, (_, index) => {
      const angle = (index / 18) * TAU;
      const reach = r * (1 + 0.1 * Math.sin(angle * 2 + phase) + 0.07 * Math.sin(angle * 3 + phase * 2));
      return [x + Math.cos(angle) * reach, y + Math.sin(angle) * reach * 0.62] as Pt;
    });
    plate.form(shape, weight * 0.8, weight * 1.7);
    if (r > 6 * n) plate.hatch(shape, 0.2, 2.6, weight * 0.6, { tone: (px, py) => 0.1 + (px - x) / (1.6 * r) + (py - y) / r });
  }
  const strokes = Math.round(((width + 2 * out) * (floor - ground)) / (300 * n * n));
  for (let index = 0; index < strokes; index += 1) {
    const x = lerp(-out, width + out, random());
    const y = lerp(ground + 5 * n, floor, random() ** 1.9);
    const long = lerp(4, 15, random()) * n;
    if (stones.some((stone) => Math.abs(stone.x - x) < stone.r + long * 0.6 && Math.abs(stone.y - y) < stone.r * 0.72 + 1.5 * n)) continue;
    const lean = lerp(-0.12, 0.16, random()) * long;
    plate.cut([[x - long / 2, y - lean], [x, y + 0.5 * n], [x + long / 2, y + lean]], (t) => weight * (0.35 + 0.75 * Math.sin(Math.PI * t)), 'shade');
  }
  row(surface, weight * 2.6, () => 1);
  for (let x = -out; x < width + out; x += lerp(2, 9, random()) * Math.max(n, 0.6)) {
    if (Math.abs(x - 0.36 * width) < 190 * n) continue;
    const tall = lerp(4, 11, random() ** 2) * n;
    const lean = lerp(-3, 4, random()) * n;
    plate.cut([[x, surface(x) + 1], [x + lean * 0.4, surface(x) - tall * 0.6], [x + lean, surface(x) - tall]], (t) => weight * (1.1 - 0.8 * t));
  }
  return plate;
}

/** Diamond panes held by lead. */
function glass(plate: Plate, cx: number, sill: number, half: number, spring: number, rise: number, pane: number, width: number, tone: number): void {
  const shape = pointed(cx, sill, half, spring, rise, 12);
  for (const angle of [1.02, -1.02]) plate.hatch(shape, angle, pane, width, { tone: (x, y) => 1 + tone * Math.sin(x * 0.07 + y * 0.05) });
}

function lambOf(plate: Plate, x: number, y: number, n: number, weight: number): void {
  const on = (points: readonly Pt[], closed = true): Pt[] => curve(points.map(([px, py]) => [x + px * n, y + py * n] as Pt), closed, 5);
  for (const leg of [-9, -5, 7, 11]) plate.cut(on([[leg, 8], [leg + 0.5, 13], [leg, 19]], false), () => weight * 1.5);
  const body = on([[-15, 2], [-10, -7], [0, -8], [11, -6], [16, 1], [13, 9], [0, 11], [-11, 9]]);
  plate.form(body, weight * 1.1, weight * 1.9);
  for (let curl = 0; curl < 9; curl += 1) plate.cut(ellipse(x + (-9 + (curl % 5) * 5) * n, y + (curl < 5 ? -2 : 4) * n, 2.4 * n, 2.4 * n, 0, 0.4, 5.4, 9), () => weight * 0.8);
  plate.form(on([[-15, -2], [-12, -10], [-17, -14], [-24, -9], [-24, -5], [-18, -3]]), weight * 1.1, weight * 1.7);
  plate.cut(on([[6, 14], [2, -8], [-3, -27]], false), () => weight * 1.5);
  plate.form(on([[-3, -26], [6, -26], [15, -22], [12, -17], [4, -18], [-1, -16]]), weight, weight * 1.4);
}

/** A dove in flight, seen from the side. */
function doveOf(plate: Plate, x: number, y: number, n: number, weight: number): void {
  const on = (points: readonly Pt[], closed = true): Pt[] => curve(points.map(([px, py]) => [x + px * n, y + py * n] as Pt), closed, 5);
  const wing = (tips: readonly Pt[], root: Pt): void => {
    plate.form(on([root, ...tips]), weight * 1.1, weight * 1.8);
    for (const tip of tips.slice(1)) plate.cut(on([root, [(root[0] + tip[0]) / 2 + 1, (root[1] + tip[1]) / 2], tip], false), weight * 0.9);
  };
  wing([[-4, -14], [2, -27], [9, -24], [10, -15], [9, -6]], [-3, -1]);
  plate.form(on([[10, 4], [22, 2], [25, 8], [20, 13], [9, 9]]), weight * 1.1, weight * 1.7);
  plate.form(on([[-22, 0], [-18, -5], [-12, -4], [-4, -2], [6, 0], [13, 5], [6, 11], [-6, 11], [-14, 5]]), weight * 1.1, weight * 1.9);
  wing([[2, -12], [14, -22], [18, -16], [16, -8], [10, 2]], [-4, 2]);
  plate.cut(on([[-22, 0], [-26, 1.6], [-21, 2.4]], false), () => weight * 1.3);
  plate.cut(ellipse(x - 17 * n, y - 1.4 * n, 0.8 * n, 0.8 * n), () => weight * 1.2);
}

/** A ladder on the wall whose middle rungs are gone; the stumps are left. */
export function ladder(near: Near, weight: number): { plate: Plate; stumps: Plate; rungs: number[]; gap: [number, number] } {
  const { axis, ground, sill, rail, n } = near;
  const plate = new Plate();
  const stumps = new Plate();
  const foot = ground - 2 * n;
  const head = sill - 6 * n;
  const count = 11;
  const pace = (foot - head) / (count + 0.35);
  const rungs = Array.from({ length: count }, (_, index) => head + pace * (index + 0.62));
  const half = 3.6 * n;
  const gap: [number, number] = [rungs[2], rungs[8]];
  /* Keep the mortar courses well back from the break, even just outside the rails. */
  plate.cover(quad([axis - 1.72 * rail, gap[0] - half, axis + 1.72 * rail, gap[1] + half]));
  for (const [index, side, reach, drop] of [[3, 1, 21, 2], [5, -1, 26, 10], [7, 1, 17, -1]]) {
    const splinter = (u: number, v: number): Pt => [axis + side * (rail - half - u * n), rungs[index] + (v + drop * u / reach) * n];
    const wood = [splinter(0, -3.2), splinter(reach, -3.5), splinter(reach - 9, 0.35), splinter(reach - 3, 0.1), splinter(reach - 6, 3.3), splinter(0, 3.2)];
    stumps.form(dense(wood, 3), weight, weight * 1.65);
    stumps.cut(curve([splinter(0, 0), splinter(5, -0.8), splinter(reach - 8, -1.5)]), weight * 0.8);
  }
  rungs.forEach((y, index) => {
    if (index > 2 && index < 8) return;
    const shape = dense([[axis - rail, y - 3 * n], [axis - rail, y + 3 * n], [axis + rail, y + 3 * n], [axis + rail, y - 3 * n]], 6);
    plate.form(shape, weight, weight * 1.8);
    plate.hatch(shape, 0, Math.max(1.5, 2 * n), weight * 0.6, { tone: (_, py) => 0.3 + (py - y) / (5 * n) });
  });
  for (const side of [-1, 1]) {
    const x = axis + side * rail;
    const shape = dense([[x - half, foot], [x - half, head - 14 * n], [x + half, head - 14 * n], [x + half, foot]], 14);
    plate.cover(shape);
    plate.hatch(shape, Math.PI / 2, 2, weight * 0.6, { tone: (px, py) => 0.2 + (px - x) / (half * 1.4) + 0.3 * Math.sin(py / (16 * n)) });
    plate.contour(shape, weight * 1.1, weight * 2);
  }
  return { plate, stumps, rungs, gap };
}
