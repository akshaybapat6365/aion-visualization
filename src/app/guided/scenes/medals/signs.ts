/* The stone, the cross and the circle. */

import { Body, Plate, TAU, chance, clamp, curve, ellipse, lerp, place, profile, smooth } from '../aion/engrave';
import type { Pt } from '../aion/engrave';
import { bush, cypress, roundTree } from '../paradise/flora';
import { face, leg, skin } from './folk';
import { borrow, clear, flame, night, picture, rays, rock, spark, spot, tuft } from './kit';
import { circle } from './medal';
import type { Picture } from './medal';

/* ---------- the stone ---------- */

type P3 = readonly [number, number, number];

/** A cut stone with a flat top, two rows of facets above the girdle and long facets down to the point. */
function cutStone(plate: Plate, w: number, x: number, y: number, r: number): Pt[] {
  const tilt = 0.42;
  const put = ([px, py, pz]: P3): Pt => [x + px * r, y + (-py * Math.cos(tilt) + pz * Math.sin(tilt)) * r];
  const deep = ([, py, pz]: P3): number => py * Math.sin(tilt) + pz * Math.cos(tilt);
  const ring = (reach: number, high: number, turn: number): P3[] => Array.from({ length: 8 }, (_, index) => {
    const angle = ((index + turn) / 8) * TAU + 0.2;
    return [Math.cos(angle) * reach, high, Math.sin(angle) * reach] as P3;
  });
  const [table, star, girdle] = [ring(0.5, 0.56, 0), ring(0.8, 0.36, 0.5), ring(1, 0.06, 0)];
  const [belt, waist] = [ring(1, -0.04, 0), ring(0.62, -0.5, 0.5)];
  const foot: P3 = [0, -1.06, 0];
  const faces: P3[][] = [[...table].reverse()];
  for (let index = 0; index < 8; index += 1) {
    const next = (index + 1) % 8;
    const last = (index + 7) % 8;
    faces.push([table[index], table[next], star[index]], [star[last], table[index], star[index], girdle[index]], [girdle[index], star[index], girdle[next]]);
    faces.push([girdle[index], girdle[next], belt[next], belt[index]]);
    faces.push([belt[index], belt[next], waist[index]], [waist[last], belt[index], waist[index], foot]);
  }
  const seen: { points: Pt[]; light: number; front: boolean; mid: Pt }[] = faces.map((face) => {
    const points = face.map(put);
    const [a, b, c] = face;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const middle = face.reduce((sum, p) => [sum[0] + p[0], sum[1] + p[1], sum[2] + p[2]], [0, 0, 0]).map((part) => part / face.length);
    if (n[0] * middle[0] + n[1] * (middle[1] + 0.1) + n[2] * middle[2] < 0) n = n.map((part) => -part);
    const span = Math.hypot(n[0], n[1], n[2]) || 1;
    const light = (n[0] * -0.45 + n[1] * 0.75 + n[2] * 0.48) / span;
    return { points, light, front: deep(n as unknown as P3) > 0, mid: put(middle as unknown as P3) };
  });
  const front = seen.filter((face) => face.front);
  /* the outline of the whole stone */
  const hull = convex(faces.flat().map(put));
  plate.halo(hull, w * 2.4);
  /* the stone is clear: the edges on its far side shine through */
  for (const { points, front: before } of seen) if (!before) plate.cut([...points, points[0]], () => w * 0.6, 'accentShade');
  front.forEach(({ points, light, mid }, index) => {
    const dark = clamp(0.86 - light * 0.95);
    if (dark < 0.18) plate.cover(points.map(([px, py]) => [lerp(mid[0], px, 0.96), lerp(mid[1], py, 0.96)] as Pt));
    const angle = Math.atan2(points[1][1] - points[0][1], points[1][0] - points[0][0]) + (index % 2 ? 0.15 : 1.35);
    plate.hatch(points, angle, 2.2 * w, w * 0.8, { ink: dark > 0.55 ? 'accent' : 'accentShade', tone: () => dark * 1.25 });
  });
  for (const { points } of front) plate.cut([...points, points[0]], () => w * 1.15, 'accent');
  plate.contour(hull, w * 1.5, w * 2.6, 'accent');
  return hull;
}

/** The outer border of a set of points. */
function convex(points: readonly Pt[]): Pt[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: Pt, a: Pt, b: Pt): number => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: readonly Pt[]): Pt[] => {
    const out: Pt[] = [];
    for (const point of list) {
      while (out.length > 1 && cross(out[out.length - 2], out[out.length - 1], point) <= 0) out.pop();
      out.push(point);
    }
    return out.slice(0, -1);
  };
  return [...half(sorted), ...half([...sorted].reverse())];
}

/** The face that old pictures give to the sun and the moon. */
function features(plate: Plate, w: number, x: number, y: number, r: number): void {
  const put = (points: readonly Pt[]): Pt[] => points.map(([px, py]) => [x + px * r, y + py * r] as Pt);
  for (const side of [-1, 1]) {
    plate.cut(curve(put([[side * 0.16, -0.2], [side * 0.32, -0.28], [side * 0.5, -0.18]])), w * 1.3);
    plate.cut(curve(put([[side * 0.18, -0.06], [side * 0.32, -0.12], [side * 0.46, -0.05]])), w * 1.2);
    plate.cut(curve(put([[side * 0.2, -0.05], [side * 0.32, 0], [side * 0.45, -0.05]])), w * 0.9);
    spot(plate, x + side * 0.32 * r, y - 0.055 * r, 0.07 * r);
  }
  plate.cut(curve(put([[0.07, -0.16], [0.05, 0.1], [0.13, 0.22], [0, 0.27], [-0.08, 0.23]])), w * 1.1);
  plate.cut(curve(put([[-0.22, 0.42], [-0.08, 0.39], [0, 0.42], [0.08, 0.39], [0.22, 0.42]])), w * 1.2);
  plate.cut(curve(put([[-0.15, 0.46], [0, 0.53], [0.15, 0.46]])), w * 1.1);
}

/** The goal of the work: the cut stone on its cushion, between sun and moon. */
export function stoneBright(w: number): Picture {
  const { back, front } = picture();
  const [x, y] = [0, 5];
  rays(back, x, y, 76, 330, 96, w * 1.05, { ink: 'shade', short: 0.8, taper: 0.4 });
  rays(front, x, y, 74, 96, 48, w * 1.7, { short: 0.4, taper: 0.7 });
  /* the sun */
  const [sx, sy, sr] = [-101, -62, 21];
  front.cover(circle(sr * 1.95, 50, sx, sy));
  for (let ray = 0; ray < 16; ray += 1) {
    const angle = (ray / 16) * TAU;
    if (ray % 2) front.cut([[sx + Math.cos(angle) * (sr + 2.5), sy + Math.sin(angle) * (sr + 2.5)], [sx + Math.cos(angle) * sr * 1.66, sy + Math.sin(angle) * sr * 1.66]], () => w * 1.2);
    else {
      const flare = place([[sr + 1.5, -3.4], [sr * 1.86, 0], [sr + 1.5, 3.4]], sx, sy, 1, 1, angle);
      front.form(flare, w, w * 1.4);
    }
  }
  front.form(circle(sr, 50, sx, sy), w * 1.1, w * 2);
  front.hatch(circle(sr - 1, 40, sx, sy), 0.9, 2.2 * w, w * 0.7, { tone: (px, py) => 0.05 + ((px - sx) * 0.7 + (py - sy) * 0.6) / sr });
  features(front, w, sx, sy, sr);
  /* the moon */
  const [mx, my, mr] = [102, -62, 27];
  front.cover(circle(mr * 1.3, 50, mx, my));
  const sickle = [...ellipse(mx, my, mr, mr, 0, -1.9, 1.9, 40), ...ellipse(mx - mr * 0.52, my, mr * 0.965, mr * 0.965, 0, 1.38, -1.38, 34)];
  front.form(sickle, w * 1.1, w * 2);
  front.hatch(sickle, 1.2, 2.2 * w, w * 0.75, { tone: (px) => 0.08 + (px - mx) / mr });
  front.cut(curve([[mx + 0.4 * mr, my - 0.36 * mr], [mx + 0.52 * mr, my - 0.28 * mr], [mx + 0.66 * mr, my - 0.32 * mr]]), w * 1.1);
  front.cut(curve([[mx + 0.44 * mr, my - 0.16 * mr], [mx + 0.55 * mr, my - 0.1 * mr], [mx + 0.68 * mr, my - 0.15 * mr]]), w * 1.1);
  front.cut(curve([[mx + 0.42 * mr, my + 0.32 * mr], [mx + 0.54 * mr, my + 0.36 * mr], [mx + 0.66 * mr, my + 0.28 * mr]]), w * 1.1);
  for (const [px, py, size] of [[-52, -124, 4], [48, -128, 4.6], [-134, -14, 3.6], [136, -8, 4], [-20, -138, 3], [84, -112, 3]] as const) spark(front, w, px, py, size * 1.5, 'line');

  /* the cushion */
  const pillow = curve([[-112, 62], [-84, 54], [-40, 56], [0, 62], [40, 56], [84, 54], [112, 62], [104, 88], [112, 118], [80, 122], [40, 130], [0, 132], [-40, 130], [-80, 122], [-112, 118], [-104, 88]], true, 9);
  const tassel = (tx: number, ty: number, lean: number): void => {
    for (let thread = 0; thread < 9; thread += 1) {
      const k = (thread - 4) / 4;
      front.cut(curve([[tx, ty], [tx + lean * 7 + k * 5, ty + 9], [tx + lean * 9 + k * 7.5, ty + 24 - Math.abs(k) * 3]]), w * (thread % 2 ? 0.8 : 1.2));
    }
    front.form(circle(4, 18, tx, ty), w, w * 1.6);
  };
  for (const side of [-1, 1]) {
    tassel(side * 116, 64, side * 0.7);
    tassel(side * 116, 120, side * 0.5);
  }
  front.halo(pillow, w * 1.8);
  const dent: Pt = [0, 74];
  for (let fold = 0; fold < 46; fold += 1) {
    const angle = (fold / 46) * TAU + 0.07;
    const far = 1 + 0.4 * Math.sin(fold * 2.4);
    const from: Pt = [dent[0] + Math.cos(angle) * 24, dent[1] + Math.sin(angle) * 9];
    const to: Pt = [dent[0] + Math.cos(angle) * lerp(48, 88, far / 1.4), dent[1] + Math.sin(angle) * lerp(24, 46, far / 1.4) + 6];
    for (const run of clear(curve([from, [(from[0] + to[0]) / 2 + 3, (from[1] + to[1]) / 2 - 3], to], false, 6), [])) front.cut(run.filter((point) => within(pillow, point)), w * (fold % 3 ? 0.75 : 1.2), fold % 3 ? 'shade' : 'line');
  }
  front.hatch(pillow, 0.12, 2.6 * w, w * 0.7, { tone: (px, py) => 0.02 + 0.5 * smooth(80, 130, py) + 0.42 * smooth(10, 110, px) });
  front.contour(pillow, w * 1.1, w * 2.4);
  const seam = pillow.map(([px, py]) => [px * 0.93, 94 + (py - 94) * 0.86] as Pt);
  front.cut([...seam, seam[0]].filter((_, index) => index % 5 !== 4), () => w * 0.9, 'shade');
  cutStone(front, w, x, y, 67);
  /* the fold of silk in which it rests */
  const lip = curve([[-27, 66], [-14, 74], [0, 76.5], [14, 74], [27, 66]], false, 7);
  front.cover([...lip, [22, 82], [-22, 82]]);
  front.cut(lip, w * 2);
  front.cut(lip.map(([px, py]) => [px * 1.12, py + 4.5] as Pt), w * 1.1, 'shade');
  spark(front, w, x - 32, y - 49, 13, 'line');
  return { back, front };
}

function within(shape: readonly Pt[], [x, y]: Pt): boolean {
  let hit = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i, i += 1) {
    const [xi, yi] = shape[i];
    const [xj, yj] = shape[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/** A spoked wheel. */
function wheel(plate: Plate, w: number, x: number, y: number, r: number, spokes: number, turn: number): void {
  const flat = 0.86;
  const ring = (k: number): Pt[] => ellipse(x, y, r * k * flat, r * k, 0, 0, TAU, 60).slice(0, -1);
  plate.halo(ring(1), w * 1.6);
  for (let spoke = 0; spoke < spokes; spoke += 1) {
    const angle = turn + (spoke / spokes) * TAU;
    const at = (k: number): Pt => [x + Math.cos(angle) * r * k * flat, y + Math.sin(angle) * r * k];
    const bar = new Body([at(0.12), at(0.5), at(0.86)], profile([0.05, 0.036, 0.05].map((part) => part * r)), undefined, 24);
    plate.halo(bar.outline(0, 1, 10), w * 0.8);
    plate.cut(bar.edge(0.3, 0, 1, 10), w * 0.8, 'shade');
    plate.contour(bar.outline(0, 1, 10), w * 0.9, w * 1.6);
  }
  /* the rim in segments, with the iron tyre */
  for (const [k, weight] of [[1, 2.4], [0.955, 1], [0.84, 1.6]] as const) plate.contour(ring(k), w * weight * 0.6, w * weight);
  const joints = 40;
  for (let joint = 0; joint < joints; joint += 1) {
    const angle = (joint / joints) * TAU;
    const at = (k: number): Pt => [x + Math.cos(angle) * r * k * flat, y + Math.sin(angle) * r * k];
    const dark = smooth(-0.6, 0.9, Math.cos(angle - 0.9));
    plate.cut([at(0.85), at(0.95)], () => w * lerp(0.4, 1.1, dark), joint % 5 === 0 ? 'line' : 'shade');
  }
  plate.form(ring(0.17), w * 1.1, w * 1.9);
  plate.form(ring(0.08), w, w * 1.4);
}

/** A thing without value: the stone lies in the mud, and a cart rolls past. */
export function stoneDark(w: number): Picture {
  const { back, front } = picture();
  const road = 18;
  night(back, w, { gap: 2.9, tone: (_, y) => (y < road ? 1 : -1) });
  /* a row of old houses */
  const house = (x0: number, x1: number, eaves: number, top: number, seed: number): void => {
    const random = chance(seed);
    const middle = lerp(x0, x1, 0.5);
    const wall: Pt[] = [[x0, road + 2], [x0, eaves], [middle, top], [x1, eaves], [x1, road + 2]];
    front.cover(wall);
    front.hatch(wall, Math.PI / 2, 3 * w, w * 0.75, { tone: (x, y) => 0.36 + 0.5 * smooth(x0, x1, x) + 0.4 * smooth(eaves + 10, top, y) });
    front.cut([[x0 - 6, eaves + 6], [middle, top - 3], [x1 + 6, eaves + 6]], () => w * 5, 'gap');
    front.cut([[x0 - 6, eaves + 6], [middle, top - 3]], () => w * 1.5, 'line');
    front.cut([[middle, top - 3], [x1 + 6, eaves + 6]], () => w * 2.2, 'line');
    front.cut([[x0, eaves + 2], [x0, road]], () => w * 0.9, 'shade');
    front.cut([[x1, eaves + 2], [x1, road]], () => w * 1.6, 'line');
    /* timber and windows */
    front.cut([[x0, lerp(eaves, road, 0.42)], [x1, lerp(eaves, road, 0.42)]], () => w * 1.1, 'shade');
    front.cut([[x0, eaves + 3], [x1, eaves + 3]], () => w * 1.1, 'shade');
    const many = Math.max(1, Math.round((x1 - x0) / 22));
    for (let window = 0; window < many; window += 1) {
      const wx = lerp(x0, x1, (window + 0.5) / many);
      for (const level of [0.2, 0.7]) {
        if (random() < 0.12) continue;
        const wy = lerp(eaves, road, level);
        const pane: Pt[] = [[wx - 4.4, wy - 6], [wx + 4.4, wy - 6], [wx + 4.4, wy + 6], [wx - 4.4, wy + 6]];
        front.halo(pane, w * 0.8);
        front.contour(pane, w * 0.8, w * 1.2, 'shade');
        front.cut([[wx, wy - 6], [wx, wy + 6]], () => w * 0.7, 'shade');
      }
    }
  };
  house(-168, -106, -58, -98, 3);
  house(42, 92, -52, -104, 5);
  house(96, 168, -40, -86, 9);
  house(-108, -58, -40, -84, 7);
  house(-56, 0, -56, -112, 11);
  house(0, 44, -36, -70, 13);
  /* the street: mud with ruts and puddles */
  const mud: Pt[] = [[-170, road], [170, road], [170, 170], [-170, 170]];
  front.cover(mud);
  front.cut([[-160, road], [160, road]], () => w * 1.4);
  for (let row = 0; row * 2.7 * w < 140; row += 1) {
    const y = road + 4 + row * 2.7 * w * lerp(0.9, 1.15, row / 60);
    front.broken(100, (t) => {
      const x = lerp(-160, 160, t);
      const rut = Math.sin(x * 0.02 + y * 0.055) + 0.6 * Math.sin(x * 0.055 - y * 0.09 + 2);
      return [[x, y + 2.4 * Math.sin(x * 0.05 + row * 0.6)] as Pt, 0.42 + 0.3 * rut - [0.15, 0.5, 0.3, 0.68][row % 4]];
    }, w * 1.05, row % 3 === 1 ? 'line' : 'shade');
  }
  for (const [y0, bow] of [[58, 5], [66, 5], [104, 10], [114, 10]] as const) {
    front.cut(curve([[-160, y0 + bow], [-60, y0], [40, y0 - bow * 0.2], [160, y0 - bow]]), w * 3.4, 'gap');
    front.cut(curve([[-160, y0 + bow], [-60, y0], [40, y0 - bow * 0.2], [160, y0 - bow]]), w * 1.4);
  }
  for (const [px, py, rx] of [[-108, 74, 22], [104, 104, 20], [30, 132, 24]] as const) {
    const puddle = ellipse(px, py, rx, rx * 0.24, -0.03, 0, TAU, 34).slice(0, -1);
    front.halo(puddle, w);
    front.contour(puddle, w * 0.9, w * 1.5);
    for (const k of [0.66, 0.36]) front.cut(ellipse(px, py, rx * k, rx * 0.24 * k, -0.03, 0.3, 2.6, 14), w * 0.9, 'shade');
  }

  /* the cart */
  wheel(front, w, 118, 28, 30, 10, 0.2);
  const floor: Pt[] = [[-18, 2], [170, -10], [170, 2], [-18, 14]];
  const side: Pt[] = [[-26, -40], [170, -56], [170, -10], [-18, 2]];
  front.halo(side, w * 1.8);
  for (let plank = 1; plank < 5; plank += 1) front.cut([[lerp(-26, -18, plank / 5), lerp(-40, 2, plank / 5)], [170, lerp(-56, -10, plank / 5)]], () => w * 1.3);
  front.hatch(side, -0.08, 2.4 * w, w * 0.75, { tone: (x, y) => 0.24 + 0.36 * smooth(0, 150, x) + 0.3 * Math.sin(x * 0.14 + y * 0.5) });
  for (const t of [0.02, 0.24, 0.46, 0.68]) {
    const post = place([[-3, 4], [3, 4], [3, -58], [-3, -58]], lerp(-20, 170, t), lerp(2, -10, t), 1, 1, -0.05);
    front.halo(post, w * 0.8);
    front.hatch(post, 1.5, 1.8 * w, w * 0.7, { tone: (x) => 0.4 + 0.02 * x });
    front.contour(post, w, w * 1.8);
  }
  front.contour(side, w * 1.2, w * 2.2);
  front.halo(floor, w);
  front.hatch(floor, -0.06, 2 * w, w * 0.8);
  front.contour(floor, w * 1.1, w * 2);
  /* sacks on it */
  for (const [px, py, r] of [[20, -58, 22], [62, -62, 25], [100, -66, 24], [40, -76, 19]] as const) {
    const sack = curve([[px - r, py + r * 0.5], [px - r * 0.86, py - r * 0.4], [px - r * 0.2, py - r * 0.72], [px + r * 0.5, py - r * 0.62], [px + r, py + r * 0.1], [px + r * 0.9, py + r * 0.6]], true, 6).map(([ax, ay]) => [ax, Math.min(ay, py + r * 0.62)] as Pt);
    front.halo(sack, w * 1.2);
    front.hatch(sack, 0.6, 2.4 * w, w * 0.75, { bend: 0.08, tone: (ax, ay) => 0.12 + ((ax - px) * 0.8 + (ay - py) * 0.7) / (1.3 * r) });
    front.contour(sack, w, w * 2);
    front.cut(curve([[px - r * 0.2, py - r * 0.7], [px - r * 0.06, py - r * 0.3], [px - r * 0.24, py + r * 0.1]]), w);
  }
  front.halo(side.map(([px, py]) => [px, py] as Pt).slice(0, 0).concat([[-26, -40], [170, -56], [170, -52], [-26, -36]]), w * 0.6);
  front.contour([[-26, -40], [170, -56], [170, -52], [-26, -36]], w, w * 1.6);
  wheel(front, w, 34, 38, 41, 10, 0.05);

  /* the stone, rough and gray, with a seam that glints */
  const [ox, oy] = [-60, 92];
  const near = (points: readonly Pt[]): Pt[] => points.map(([px, py]) => [ox + px, oy + py] as Pt);
  const stone = near([[-60, 30], [-63, 12], [-55, -4], [-57, -14], [-42, -25], [-33, -39], [-17, -36], [-6, -45], [13, -41], [26, -30], [38, -28], [44, -11], [55, 0], [54, 18], [60, 32], [22, 39], [-22, 38]]);
  rock(front, w, stone, [
    near([[-33, -39], [-28, -20], [-38, -4], [-30, 14], [-40, 34]]),
    near([[-57, -14], [-38, -4]]),
    near([[26, -30], [22, -12], [30, 4], [22, 20], [26, 38]]),
    near([[44, -11], [30, 4]]),
    near([[-30, 14], [-8, 20]]),
  ], { dark: 0.24, angle: 0.95, gap: 2.1 });
  const crack = near([[-6, -45], [2, -31], [-5, -22], [6, -10], [-3, 2], [7, 13], [-1, 24], [5, 38]]);
  front.cut(crack, () => w * 7, 'gap');
  front.cut(crack, () => w * 2.2, 'accent');
  /* mud sticks to its foot */
  for (const [y0, k] of [[oy + 34, 1], [oy + 40, 1.14], [oy + 46, 1.26]] as const) front.cut(curve([[ox - 60 * k, y0 - 2], [ox - 20, y0 + 4], [ox + 24, y0 + 3], [ox + 60 * k, y0 - 3]]), w * 1.4, k > 1.2 ? 'shade' : 'line');
  return { back, front };
}

/* ---------- the cross ---------- */

/** One arm of the even cross: it widens outward and has a ridge along its middle. */
function crossArm(plate: Plate, w: number, turn: number, from: number, to: number, slim: number, broad: number): void {
  const wide = (t: number): number => lerp(slim, broad, t ** 1.7);
  const at = (t: number, v: number): Pt => place([[lerp(from, to, t), v * wide(t)]], 0, 0, 1, 1, turn)[0];
  const edge = (v: number, start = 0, end = 1): Pt[] => Array.from({ length: 17 }, (_, index) => at(lerp(start, end, index / 16), v));
  const outline = [...edge(-1), ...edge(1).reverse()];
  plate.halo(outline, w * 2);
  for (const v of [-1, 1]) {
    const facet = [...edge(v), ...edge(0).reverse()];
    /* how far this slope looks away from the light */
    const away = place([[0, v]], 0, 0, 1, 1, turn)[0];
    const dark = clamp(0.34 + 0.5 * (away[0] * 0.6 + away[1] * 0.8));
    const rows = Math.round((to - from) / (2.3 * w));
    for (let row = 0; row < rows; row += 1) {
      if (dark < [0.12, 0.6, 0.34, 0.78][row % 4]) continue;
      const t = row / rows;
      plate.cut([at(t, v * 0.04), at(t + 0.02, v * 0.97)], w * lerp(0.7, 1.15, dark), dark > 0.5 ? 'line' : 'shade');
    }
    plate.contour(facet, w * 0.8, w * 1.4);
  }
  plate.contour(outline, w * 1.2, w * 2.4);
  /* a border inside the edge, with a row of pearls and a jewel at the end */
  for (const v of [-1, 1]) {
    plate.cut(edge(v * 0.8, 0.12, 0.955), () => w * 3.2, 'gap');
    plate.cut(edge(v * 0.8, 0.12, 0.955), () => w * 1.1);
  }
  plate.cut(Array.from({ length: 9 }, (_, index) => at(0.955, lerp(-0.8, 0.8, index / 8))), () => w * 1.1);
  const pearls = 7;
  for (let pearl = 1; pearl < pearls; pearl += 1) {
    const t = 0.08 + (pearl / pearls) * 0.68;
    const [px, py] = at(t, 0);
    const r = lerp(1.6, 3.2, t);
    plate.halo(circle(r, 16, px, py), w * 1.1);
    plate.contour(circle(r, 16, px, py), w * 0.9, w * 1.5);
  }
  const [jx, jy] = at(0.86, 0);
  const jewel = place([[-7.5, 0], [0, -10], [7.5, 0], [0, 10]], jx, jy, 1, 1, turn);
  plate.halo(jewel, w * 1.4);
  plate.contour(jewel, w * 1.2, w * 2);
  plate.contour(place([[-3.6, 0], [0, -5], [3.6, 0], [0, 5]], jx, jy, 1, 1, turn), w * 0.9, w * 1.2);
}

/** Four arms and one middle: the even cross in its circle, with a light where the arms meet. */
export function crossBright(w: number): Picture {
  const { back, front } = picture();
  const [outer, inner] = [146, 122];
  rays(back, 0, 0, 24, inner - 2, 144, w * 1.05, { ink: 'shade', short: 0.86, taper: 0.1 });
  /* the ring: a round moulding */
  const ringShape = circle(outer, 120);
  front.contour(ringShape, w * 1.1, w * 2.3);
  front.contour(circle(inner, 110), w * 1.3, w * 1.6);
  front.contour(circle(outer - 5, 110), w * 0.8, w * 1);
  front.contour(circle(inner + 5, 110), w * 0.8, w * 1);
  const joints = 36;
  const strokes = Math.round(420 / Math.max(1, w));
  for (let stroke = 0; stroke < strokes; stroke += 1) {
    const angle = (stroke / strokes) * TAU;
    const dark = smooth(-0.7, 0.95, Math.cos(angle - 0.93));
    if (dark < [0.24, 0.7, 0.45, 0.88][stroke % 4]) continue;
    front.cut([[Math.cos(angle) * (inner + 5), Math.sin(angle) * (inner + 5)], [Math.cos(angle + 0.012) * (outer - 5), Math.sin(angle + 0.012) * (outer - 5)]], () => w * 0.8, 'shade');
  }
  for (let joint = 0; joint < joints; joint += 1) {
    const angle = (joint / joints) * TAU;
    if (joint % 9 === 0) continue;
    front.cut([[Math.cos(angle) * (inner + 5), Math.sin(angle) * (inner + 5)], [Math.cos(angle) * (outer - 5), Math.sin(angle) * (outer - 5)]], () => w * 1.1);
  }
  /* a star in each of the four fields */
  for (let quarter = 0; quarter < 4; quarter += 1) {
    const angle = Math.PI / 4 + (quarter * Math.PI) / 2;
    const [px, py] = [Math.cos(angle) * 82, Math.sin(angle) * 82];
    front.cover(circle(17, 26, px, py));
    spark(front, w, px, py, 14, 'line');
  }
  for (let turn = 0; turn < 4; turn += 1) crossArm(front, w, (turn * Math.PI) / 2, 17, inner + 0.5, 12, 37);
  /* the middle */
  const hub = circle(25, 44);
  front.halo(hub, w * 2.4);
  front.contour(hub, w * 1.2, w * 2.2);
  rays(front, 0, 0, 9, 23, 24, w * 2, { short: 0.6, taper: 0.7 });
  front.form(circle(7.4, 26), w * 1.4, w * 2, 'accent');
  spot(front, 0, 0, 5, 'accent');
  return { back, front };
}

/** A cross of rough beams. */
function beamCross(plate: Plate, w: number, x: number, y: number, h: number, lean: number): void {
  const beam = (from: Pt, to: Pt, wide: number): void => {
    const body = new Body(place([from, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2], to], x, y, 1, 1, lean), profile([1, 0.94, 1.03, 0.96, 1].map((part) => part * wide)), undefined, 40);
    const shape = body.outline(0, 1, 24);
    plate.halo(shape, w * 1.8);
    const grain = Math.max(3, Math.round(wide / (1.05 * w)));
    for (let index = 1; index < grain; index += 1) {
      const v = -1 + (2 * index) / grain;
      plate.broken(46, (t) => [body.at(t, v + 0.05 * Math.sin(t * 19 + index)), 0.44 + 0.3 * v + 0.3 * Math.sin(t * 24 + index * 2.4) - [0.1, 0.5, 0.3][index % 3]], w * 0.95, index % 2 ? 'line' : 'shade');
    }
    plate.contour(shape, w * 1.1, w * 2.3);
  };
  const wide = h * 0.042;
  beam([0, 4], [0, -h], wide);
  beam([-h * 0.34, -h * 0.74], [h * 0.34, -h * 0.74], wide * 0.94);
  /* the rope that holds the beams */
  for (let turn = -1; turn <= 1; turn += 1) plate.cut(place([[-wide * 1.2, -h * 0.74 - wide + turn * 2.4], [wide * 1.2, -h * 0.74 + wide + turn * 2.4]], x, y, 1, 1, lean), () => w * 1.2);
}

/** Between two thieves: three crosses under a sky that is bright on one side and black on the other. */
export function crossDark(w: number): Picture {
  const { back, front } = picture();
  const [x, y] = [0, -62];
  /* light on the left */
  rays(front, x, y, 26, 330, 58, w * 1.3, { ink: 'line', short: 0.72, start: Math.PI * 0.525, end: Math.PI * 1.485, taper: 0.45 });
  /* night on the right */
  const dark: Pt[] = [[0, -170], [170, -170], [170, 100], [0, 100]];
  back.hatch(dark, 0, 2.7 * w, w * 0.8);
  front.cut([[0, -160], [0, 70]], () => w * 1.2, 'shade');
  /* the hill */
  const crest: Pt[] = [[-172, 112], [-128, 86], [-96, 78], [-62, 60], [-28, 42], [0, 38], [30, 42], [60, 56], [94, 76], [130, 84], [172, 114]];
  const hill = [...curve(crest, false, 5), [172, 172] as Pt, [-172, 172] as Pt];
  front.halo(curve(crest, false, 5).concat([[172, 172], [-172, 172]]), w * 2);
  rock(front, w, hill, [
    curve([[-28, 42], [-44, 70], [-40, 98], [-58, 132], [-54, 158]], false, 5),
    curve([[30, 42], [36, 72], [54, 96], [48, 128], [62, 158]], false, 5),
    curve([[-96, 78], [-104, 104], [-94, 130]], false, 5),
    curve([[94, 76], [104, 104], [96, 130]], false, 5),
    curve([[2, 42], [-2, 72], [8, 100]], false, 5),
  ], { angle: 1.15, dark: 0.08 });
  for (const [px, py, h, seed] of [[-118, 92, 10, 2], [-52, 62, 9, 4], [48, 58, 9, 6], [118, 90, 10, 8], [-16, 60, 8, 3], [80, 112, 9, 5], [-82, 118, 9, 9]] as const) tuft(front, w, px, py, h, seed);
  beamCross(front, w, -86, 84, 124, -0.09);
  beamCross(front, w, 86, 84, 124, 0.09);
  beamCross(front, w, 0, 52, 172, 0);
  /* the light where the beams of the middle cross meet */
  const meet = 52 - 172 * 0.74;
  front.cover(circle(8, 20, 0, meet));
  spark(front, w, 0, meet, 15);
  return { back, front };
}

/* ---------- the circle ---------- */

/** Order and middle: a round garden with four gates and a fountain. */
export function circleBright(w: number): Picture {
  const { back, front } = picture();
  const [cx, cy, rx, ry] = [0, 14, 140, 96];
  const at = (angle: number, k: number, up = 0): Pt => [cx + Math.cos(angle) * rx * k, cy + Math.sin(angle) * ry * k - up];
  const arc = (k: number, from: number, to: number, up = 0, parts = 60): Pt[] => Array.from({ length: parts + 1 }, (_, index) => at(lerp(from, to, index / parts), k, up));
  /* land round the garden */
  for (let row = 0; row < 7; row += 1) for (const [from, to] of [[0.2, 1.3], [1.8, 2.9], [3.4, 4.5], [4.95, 6.0]] as const) {
    back.cut(arc(1.1 + row * 0.07, from + row * 0.13, to + row * 0.09), w * 1, 'shade');
  }
  const wallHigh = 15;
  /** A stretch of the wall with its battlements. */
  const wall = (from: number, to: number): void => {
    const foot = arc(1, from, to, 0, 40);
    const top = arc(1, from, to, wallHigh, 40);
    front.halo([...foot, ...[...top].reverse()], w * 1.2);
    for (const up of [wallHigh * 0.34, wallHigh * 0.67]) front.cut(arc(1, from, to, up, 40), () => w * 0.7, 'shade');
    const stones = Math.round(Math.abs(to - from) * 22);
    for (let stone = 0; stone <= stones; stone += 1) {
      const angle = lerp(from, to, stone / stones);
      const level = stone % 3;
      front.cut([at(angle, 1, (wallHigh * level) / 3), at(angle, 1, (wallHigh * (level + 1)) / 3)], () => w * 0.75, 'shade');
    }
    front.cut(foot, () => w * 1.6);
    front.cut(top, () => w * 1.2);
    const teeth = Math.round(Math.abs(to - from) * 11);
    for (let tooth = 0; tooth < teeth; tooth += 1) {
      const a = lerp(from, to, (tooth + 0.2) / teeth);
      const b = lerp(from, to, (tooth + 0.8) / teeth);
      front.form([at(a, 1, wallHigh), at(a, 1, wallHigh + 5), at(b, 1, wallHigh + 5), at(b, 1, wallHigh)], w * 0.9, w * 1.5);
    }
  };
  /** A gate with two towers, seen from the front. */
  const gate = (x: number, y: number, s: number): void => {
    const box = (x0: number, x1: number, y0: number, y1: number, dark: number): void => {
      const shape: Pt[] = [[x + x0 * s, y - y0 * s], [x + x1 * s, y - y0 * s], [x + x1 * s, y - y1 * s], [x + x0 * s, y - y1 * s]];
      front.halo(shape, w);
      front.hatch(shape, 0, 2.6 * w, w * 0.7, { tone: (px) => dark + 0.7 * ((px - x) / s - x0) / (x1 - x0) });
      front.contour(shape, w, w * 2);
    };
    box(-0.5, 0.5, 0, 1.02, 0.06);
    for (const side of [-1, 1]) {
      box(side < 0 ? -0.86 : 0.42, side < 0 ? -0.42 : 0.86, 0, 1.36, 0.1);
      for (let tooth = 0; tooth < 3; tooth += 1) {
        const tx = side * 0.64 - 0.22 + tooth * 0.165;
        front.form(place([[tx, -1.36], [tx, -1.52], [tx + 0.11, -1.52], [tx + 0.11, -1.36]], x, y, s), w * 0.9, w * 1.4);
      }
      front.cut(place([[side * 0.64, -0.66], [side * 0.64, -0.92]], x, y, s), () => w * 1.8);
    }
    const arch = place([[-0.27, 0], [-0.27, -0.46], ...ellipse(0, -0.46, 0.27, 0.32, 0, Math.PI, TAU, 14), [0.27, -0.46], [0.27, 0]], x, y, s);
    front.halo(arch, w);
    front.cut(arch, () => w * 1.7);
    front.cut(place([[-0.19, 0], [-0.19, -0.44], ...ellipse(0, -0.44, 0.19, 0.23, 0, Math.PI, TAU, 12), [0.19, -0.44], [0.19, 0]], x, y, s), () => w * 0.9, 'shade');
  };
  wall(Math.PI + 0.13, TAU - 0.13);
  gate(cx, cy - ry - 0, 27);
  /* the lawns: four beds between the paths, with hedges in rings */
  const paths = [0, Math.PI / 2, Math.PI, Math.PI * 1.5];
  for (const start of paths) {
    for (const [k, weight] of [[0.88, 1.2], [0.62, 1.2], [0.56, 1.2], [0.36, 1.4]] as const) {
      const cut = 0.085 / k;
      front.cut(arc(k, start + cut, start + Math.PI / 2 - cut, 0, 26), () => w * weight);
    }
    for (const [k0, k1] of [[0.62, 0.88], [0.36, 0.56]] as const) for (const side of [0, 1]) {
      const angle = (k: number): number => (side ? start + Math.PI / 2 - 0.085 / k : start + 0.085 / k);
      front.cut([at(angle(k0), k0), at(angle(k1), k1)], () => w * 1.2);
    }
  }
  const random = chance(17);
  /* grass in the beds */
  for (let blade = 0; blade < 320; blade += 1) {
    const angle = random() * TAU;
    const k = random() < 0.6 ? lerp(0.65, 0.85, random()) : lerp(0.39, 0.53, random());
    const near = Math.min(...[...paths, TAU].map((path) => Math.abs(angle - path)));
    if (near < 0.13 / k) continue;
    const [px, py] = at(angle, k);
    front.cut([[px, py], [px + 0.8, py - 3.4]], () => w * 0.75, 'shade');
  }
  /* what stands in the garden, from the back to the front */
  const things: { y: number; draw: () => void }[] = [];
  const plant = (angle: number, k: number, kind: 'round' | 'cypress' | 'bush', h: number, seed: number): void => {
    const [px, py] = at(angle, k);
    const size = h * lerp(0.82, 1.12, (py - cy + ry) / (2 * ry));
    const tree = kind === 'round' ? roundTree(size, seed, w * 0.95) : kind === 'cypress' ? cypress(size, seed, w * 0.95) : bush(size, seed, w * 0.95);
    things.push({ y: py, draw: () => front.add(borrow(tree), px, py) });
  };
  paths.forEach((start, quarter) => {
    for (const [index, turn] of [0.24, 0.5, 0.76].entries()) plant(start + turn * (Math.PI / 2), 0.76, index === 1 ? 'round' : 'cypress', index === 1 ? 44 : 40, 5 + quarter * 7 + index * 3);
    for (const [index, turn] of [0.34, 0.66].entries()) plant(start + turn * (Math.PI / 2), 0.47, 'bush', 9, 3 + quarter * 5 + index);
  });
  things.push({ y: cy + 4, draw: () => fountain(front, w, cx, cy + 8, 1) });
  things.push({ y: cy + 1, draw: () => gate(cx - rx - 1, cy + 6, 27) }, { y: cy + 2, draw: () => gate(cx + rx + 1, cy + 6, 27) });
  things.sort((a, b) => a.y - b.y).forEach((thing) => thing.draw());
  wall(0.13, Math.PI - 0.13);
  gate(cx, cy + ry + 8, 33);
  return { back, front };
}

/** A fountain with two bowls. */
function fountain(plate: Plate, w: number, x: number, y: number, s: number): void {
  const bowl = (cy: number, rx: number, ry: number, deep: number): void => {
    const rim = ellipse(x, y + cy * s, rx * s, ry * s, 0, 0, TAU, 44).slice(0, -1);
    const belly = [...ellipse(x, y + cy * s, rx * s, ry * s, 0, 0, Math.PI, 26), ...ellipse(x, y + cy * s, rx * s * 0.86, deep * s, 0, Math.PI, 0, 1).slice(1, 1), ...curve([[x - rx * s, y + cy * s], [x - rx * s * 0.8, y + (cy + deep) * s], [x, y + (cy + deep * 1.35) * s], [x + rx * s * 0.8, y + (cy + deep) * s], [x + rx * s, y + cy * s]], false, 8)];
    plate.halo(belly, w * 1.4);
    plate.hatch(belly, Math.PI / 2, 2.2 * w, w * 0.8, { tone: (px) => 0.3 + (px - x) / (1.5 * rx * s) });
    plate.contour(belly, w, w * 2);
    plate.form(rim, w * 1.1, w * 1.9);
    for (const k of [0.8, 0.55]) plate.cut(ellipse(x, y + cy * s, rx * s * k, ry * s * k, 0, 0.3, 2.7, 16), w * 0.9, 'shade');
  };
  bowl(10, 34, 10.5, 9);
  const stem = new Body([[x, y + 12 * s], [x, y - 8 * s], [x, y - 26 * s]], profile([6, 3.4, 4.6, 3, 4.4].map((part) => part * s)), undefined, 30);
  plate.halo(stem.outline(0, 1, 16), w);
  plate.round(stem, 2 * w, w * 0.7);
  plate.contour(stem.outline(0, 1, 16), w, w * 1.8);
  bowl(-24, 17, 4.8, 6);
  /* the water, in gold */
  for (const side of [-1, 1]) for (const reach of [9, 17, 25]) {
    plate.cut(curve([[x, y - 26 * s], [x + side * reach * 0.42 * s, y - (44 - reach * 0.36) * s], [x + side * reach * 0.92 * s, y - (30 - reach * 0.5) * s], [x + side * reach * 1.08 * s, y + (reach < 12 ? -23 : 8) * s]], false, 8), w * 1.5, 'accent');
  }
  plate.cut([[x, y - 25 * s], [x, y - 50 * s]], w * 2, 'accent');
  spot(plate, x, y - 52 * s, 2.4 * s, 'accent');
}

/** One who clings to the turning rim: the hands hold the wheel, the body is flung behind it and bends with it. */
function clinger(plate: Plate, w: number, [hx, hy]: Pt, r: number, angle: number, s: number, seed: number): void {
  const random = chance(seed);
  /* the first number runs along the rim, the second away from it */
  const put = (points: readonly Pt[]): Pt[] => points.map(([along, off]) => {
    const spin = angle + (along * s) / (r + 0.36 * s);
    return [hx + Math.cos(spin) * (r + off * s), hy + Math.sin(spin) * (r + off * s)] as Pt;
  });
  const kick = lerp(-0.05, 0.12, random());
  const wave = random() * TAU;
  leg(plate, w, put, s, [-0.46, 0.4], [-0.72, 0.56 + kick], [-0.96, 0.76 + kick]);
  leg(plate, w, put, s, [-0.46, 0.33], [-0.76, 0.27 + kick * 0.6], [-1.06, 0.42 + kick]);
  /* the far arm */
  skin(plate, w, put, s, [[0.14, 0.33], [0.36, 0.25], [0.53, 0.03]], [0.05, 0.046, 0.04, 0.028], [[0.2, 0.8, 0.3]]);
  /* the shirt, blown back, with its folds and its belt */
  const shirt = new Body(put([[0.2, 0.37], [0.02, 0.38], [-0.18, 0.37], [-0.42, 0.39], [-0.66, 0.42]]), profile([0.07, 0.128, 0.122, 0.092, 0.13, 0.172, 0.2].map((part) => part * s)), undefined, 40);
  const hem = Array.from({ length: 17 }, (_, index) => shirt.at(1 - 0.075 * (1 + Math.sin(index * 1.55 + wave)), -1 + index / 8));
  const cloth = [...shirt.edge(-1, 0, 0.93, 22), ...hem, ...shirt.edge(1, 0, 0.93, 22).reverse()];
  plate.halo(cloth, w * 1.7);
  for (let fold = 1; fold < 10; fold += 1) {
    const v = -1 + fold / 5;
    plate.cut(shirt.edge(v, 0.52 + 0.05 * (fold % 2), 0.93 - 0.06 * (fold % 3), 12), w * (fold % 2 ? 1.5 : 0.9), fold % 2 ? 'line' : 'shade');
    plate.cut(shirt.edge(v * 0.9, 0.1 + 0.06 * (fold % 3), 0.44, 9), w * (fold % 2 ? 1.2 : 0.8), fold % 2 ? 'line' : 'shade');
  }
  plate.contour(cloth, w * 1.3, w * 2.1);
  for (const t of [0.47, 0.515]) plate.cut(Array.from({ length: 7 }, (_, index) => shirt.at(t, -1 + index / 3)), () => w * 1.3);
  /* the head: a face that cries out, and hair in the wind */
  const [size, nod] = [0.148, 0.3];
  const look = (points: readonly Pt[]): Pt[] => put(points.map(([ax, ay]) => [0.335 + (ax * Math.cos(nod) - ay * Math.sin(nod)) * size, 0.55 - (ax * Math.sin(nod) + ay * Math.cos(nod)) * size] as Pt));
  skin(plate, w, put, s, [[0.13, 0.4], [0.2, 0.44], [0.28, 0.5]], [0.06, 0.052, 0.056]);
  const mane: Pt[] = [[0.62, -0.74], [0.1, -1.16], [-0.62, -1.08], [-1.4, -1.1], [-2.3, -0.78], [-3.0, -0.86], [-2.3, -0.42], [-2.7, -0.1], [-1.7, 0.02], [-1.9, 0.42], [-1.0, 0.34], [-0.5, 0.5], [-0.1, 0.1]];
  plate.cover(look(curve(mane, true, 5)));
  face(plate, w, look);
  for (let hair = 0; hair < 13; hair += 1) {
    const t = hair / 12;
    const from: Pt = [lerp(0.56, -0.24, t), lerp(-0.8, 0.34, t ** 1.3)];
    const end: Pt = [lerp(-1.6, -1.2, t) - 1.3 * Math.abs(Math.sin(hair * 1.9 + wave)), lerp(-1.0, 0.3, t) + 0.14 * Math.sin(hair * 2.6)];
    const lift = 0.2 * Math.sin(hair * 1.3 + wave);
    plate.cut(curve(look([from, [lerp(-0.3, -0.7, t), lerp(-1.12, 0.2, t)], [lerp(-1.0, -1.2, t), lerp(-1.02, 0.1, t) + lift], end]), false, 5), w * (hair % 3 === 1 ? 1 : 1.7), hair % 3 === 1 ? 'shade' : 'line');
  }
  /* the near arm in its sleeve; both hands close round the rim */
  skin(plate, w, put, s, [[0.16, 0.26], [0.18, 0.13], [0.3, 0.02]], [0.046, 0.044, 0.04, 0.028], [[0.3, 0.9, 0.3]]);
  const sleeve = new Body(put([[0.06, 0.41], [0.14, 0.31], [0.17, 0.2]]), profile([0.07, 0.092, 0.08].map((part) => part * s)), undefined, 16);
  const cuff = sleeve.outline(0, 1, 10);
  plate.halo(cuff, w * 1.2);
  for (const v of [-0.45, 0, 0.45]) plate.cut(sleeve.edge(v, 0.2, 0.96, 8), w * (v ? 1.1 : 0.8), v ? 'line' : 'shade');
  plate.contour(cuff, w * 1.1, w * 1.8);
  for (const along of [0.31, 0.54]) {
    skin(plate, w, put, s, [[along - 0.052, -0.02], [along, -0.012], [along + 0.052, -0.02]], [0.042, 0.052, 0.042]);
    for (const finger of [-0.022, 0.006, 0.032]) plate.cut(put([[along + finger, 0.016], [along + finger, -0.066]]), w * 0.9, 'gap');
  }
}

/** The wheel of fire: it burns and turns, and people cling to its rim. */
export function circleDark(w: number): Picture {
  const { back, front } = picture();
  night(back, w, { gap: 2.9 });
  const [x, y, r] = [0, 0, 88];
  const on = (angle: number, k: number): Pt => [x + Math.cos(angle) * r * k, y + Math.sin(angle) * r * k];
  front.cover(circle(r * 1.04, 80, x, y));
  /* flames lean back against the turning */
  const tongues = 26;
  for (let tongue = 0; tongue < tongues; tongue += 1) {
    const angle = (tongue / tongues) * TAU + 0.1;
    const [fx, fy] = on(angle, 0.985);
    flame(front, w, fx, fy, lerp(30, 56, Math.abs(Math.sin(tongue * 2.3))), { turn: angle + Math.PI / 2, lean: -0.62, seed: tongue + 3, ink: 'line', inner: 'shade' });
  }
  /* inside the wheel the night shows again */
  const open = circle(r * 0.83, 70, x, y);
  front.hatch(open, 0, 2.9 * w, w * 0.62, { tone: () => 0.7 });
  /* spokes like turned columns */
  for (let spoke = 0; spoke < 8; spoke += 1) {
    const angle = (spoke / 8) * TAU + 0.18;
    const bar = new Body([on(angle, 0.18), on(angle, 0.5), on(angle, 0.86)], (u) => 3.1 + 2.3 * Math.exp(-(((u - 0.5) / 0.09) ** 2)) + 1.5 * Math.exp(-(((u - 0.08) / 0.08) ** 2)) + 1.5 * Math.exp(-(((u - 0.92) / 0.08) ** 2)), undefined, 40);
    front.halo(bar.outline(0, 1, 30), w * 1.6);
    front.round(bar, 2.2 * w, w * 0.8, { lift: 0.06 });
    front.contour(bar.outline(0, 1, 30), w * 1.1, w * 2);
  }
  const ringOuter = circle(r, 100, x, y);
  const ringInner = circle(r * 0.84, 90, x, y);
  /* the rim: a band between two circles */
  const strokes = Math.round(330 / Math.max(1, w));
  const band = Array.from({ length: 73 }, (_, index) => on((index / 72) * TAU, 0.92));
  front.cut(band, () => r * 0.165, 'gap');
  for (let stroke = 0; stroke < strokes; stroke += 1) {
    const angle = (stroke / strokes) * TAU;
    const dark = smooth(-0.8, 0.95, Math.cos(angle - 0.93));
    if (dark < [0.14, 0.62, 0.38, 0.82][stroke % 4]) continue;
    front.cut([on(angle, 0.85), on(angle + 0.02, 0.955)], () => w * 0.85, 'shade');
  }
  for (let joint = 0; joint < 16; joint += 1) {
    const angle = (joint / 16) * TAU + 0.18;
    front.cut([on(angle, 0.84), on(angle, 1)], () => w * 1.4);
    const [nx, ny] = on(angle + 0.09, 0.9);
    spot(front, nx, ny, 1.5);
  }
  front.contour(ringOuter, w * 1.4, w * 2.6);
  front.contour(circle(r * 0.955, 100, x, y), w * 0.9, w * 1.2);
  front.contour(ringInner, w * 1.2, w * 2);
  /* the hub with its spark */
  for (const [k, weight] of [[0.21, 2.2], [0.155, 1.2]] as const) front.form(circle(r * k, 40, x, y), w * weight * 0.6, w * weight);
  spark(front, w, x, y, 12);
  for (const [turn, seed] of [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]] as const) clinger(front, w, [x, y], r, -1.32 + (turn / 5) * TAU, 66, seed);
  return { back, front };
}
