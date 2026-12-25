/* The North, and Sun and Moon. */

import { Body, Plate, TAU, chance, clamp, curve, ellipse, lerp, place, profile, smooth } from '../aion/engrave';
import type { Pt } from '../aion/engrave';
import { lock } from './beasts';
import { limb } from './growth';
import { cloud, night, picture, rays, rock, spark, spot, water } from './kit';
import { circle } from './medal';
import type { Picture } from './medal';

/* ---------- the North ---------- */

/** An empty throne on three steps, seen from the front. The foot of the seat lies at (x, y). */
function throne(plate: Plate, w: number, x: number, y: number, s: number): void {
  const put = (points: readonly Pt[]): Pt[] => place(points, x, y, s);
  const slab = (points: readonly Pt[], angle: number, tone: (px: number, py: number) => number, gap = 2.3): void => {
    const shape = put(points);
    plate.halo(shape, w * 1.3);
    plate.hatch(shape, angle, gap * w, w * 0.75, { tone: (px, py) => tone((px - x) / s, (py - y) / s) });
    plate.contour(shape, w * 1.1, w * 2);
  };
  const box = (x0: number, x1: number, y0: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  /* the back with its arch */
  const back: Pt[] = [[-33, -28], [-33, -84], ...ellipse(0, -84, 33, 30, 0, Math.PI, TAU, 24), [33, -28]];
  slab(back, 0, () => -1);
  const inner: Pt[] = [[-25, -30], [-25, -82], ...ellipse(0, -82, 25, 22.5, 0, Math.PI, TAU, 22), [25, -30]];
  plate.contour(put(inner), w * 1.1, w * 1.8);
  const joints = 15;
  for (let joint = 1; joint < joints; joint += 1) {
    const angle = Math.PI + (joint / joints) * Math.PI;
    plate.cut(put([[Math.cos(angle) * 25, -82 + Math.sin(angle) * 22.5], [Math.cos(angle) * 33, -84 + Math.sin(angle) * 30]]), () => w * 1.1);
  }
  for (const side of [-1, 1]) for (let row = 0; row < 6; row += 1) plate.cut(put([[side * 25, -76 + row * 8.4], [side * 33, -76 + row * 8.4]]), () => w, 'shade');
  /* in the back: rays that rise from the seat like a rising star */
  const heart: Pt = [0, -36];
  for (let ray = 0; ray <= 22; ray += 1) {
    const angle = Math.PI + (ray / 22) * Math.PI;
    const reach = (): number => {
      for (let far = 60; far > 4; far -= 1) if (insideOf(inner, [heart[0] + Math.cos(angle) * far, heart[1] + Math.sin(angle) * far])) return far - 2;
      return 4;
    };
    plate.cut(put([[heart[0] + Math.cos(angle) * 11, heart[1] + Math.sin(angle) * 11], [heart[0] + Math.cos(angle) * reach(), heart[1] + Math.sin(angle) * reach()]]), () => w * (ray % 2 ? 0.8 : 1.5), ray % 2 ? 'shade' : 'line');
  }
  for (const r of [10, 7]) plate.cut(put(ellipse(heart[0], heart[1], r, r, 0, Math.PI, TAU, 16)), () => w * 1.2);
  /* the posts of the back */
  for (const side of [-1, 1]) {
    slab(box(side < 0 ? -42 : 34, side < 0 ? -34 : 42, -88, 0), Math.PI / 2, (px) => 0.22 + 0.09 * (px - side * 38), 1.9);
    for (const up of [-88, -46]) slab(box(side * 38 - 5.5, side * 38 + 5.5, up - 4, up), 0, () => 0.3, 1.6);
    const ball = put(circle(5.6, 26, side * 38, -98));
    plate.halo(ball, w);
    plate.hatch(ball, 0.9, 1.8 * w, w * 0.7, { tone: (px, py) => 0.2 + ((px - x) / s - side * 38 + (py - y) / s + 98) / 9 });
    plate.contour(ball, w, w * 1.9);
  }
  /* the seat: cushion, front with three small arches, arms */
  slab(box(-32, 32, -24, 0), 0, (_, py) => 0.1 - py * 0.004 * 20);
  for (const mid of [-20, 0, 20]) {
    const niche: Pt[] = [[mid - 7, -2], [mid - 7, -12], ...ellipse(mid, -12, 7, 7.5, 0, Math.PI, TAU, 12), [mid + 7, -2]];
    plate.cover(put(niche));
    plate.contour(put(niche), w, w * 1.5);
    plate.hatch(put(niche), Math.PI / 2, 1.9 * w, w * 0.7, { tone: () => 0.6 });
  }
  const cushion = curve([[-31, -30], [-24, -35], [0, -37], [24, -35], [31, -30], [27, -24], [0, -23], [-27, -24]], true, 6);
  slab(cushion, 0.1, (px, py) => 0.12 + px / 60 + (py + 30) * 0.05, 1.9);
  for (const side of [-1, 1]) {
    slab(box(side < 0 ? -47 : 32, side < 0 ? -32 : 47, -44, 0), Math.PI / 2, (px) => 0.2 + (px - side * 39) * 0.05, 2);
    slab(box(side < 0 ? -44 : 35, side < 0 ? -35 : 44, -36, -5), 0, () => 0.34, 2.6);
    const scroll = put(circle(9, 34, side * 39.5, -49));
    plate.halo(scroll, w);
    plate.contour(scroll, w * 1.2, w * 2.1);
    plate.cut(put(Array.from({ length: 40 }, (_, index) => {
      const t = index / 39;
      return [side * 39.5 + side * Math.cos(t * 11) * 8 * (1 - t * 0.86), -49 + Math.sin(t * 11) * 8 * (1 - t * 0.86)] as Pt;
    })), () => w * 1.2);
  }
  /* three steps */
  for (const [half, top, foot] of [[56, 0, 9], [68, 11, 21], [81, 23, 34]] as const) {
    const tread: Pt[] = [[-half + 4, top - 3.4], [half - 4, top - 3.4], [half, top], [-half, top]];
    slab(box(-half, half, top, foot), 0, (px, py) => 0.18 + 0.4 * smooth(0, 80, px) + 0.05 * (py - top));
    slab(tread, 0, () => -1);
  }
}

function insideOf(shape: readonly Pt[], [x, y]: Pt): boolean {
  let hit = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i, i += 1) {
    const [xi, yi] = shape[i];
    const [xj, yj] = shape[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/** The seat of God: the stars go round, the throne under the Pole stands still. */
export function northBright(w: number): Picture {
  const { back, front } = picture();
  const pole: Pt = [0, -56];
  const random = chance(12);
  /* the ways of the stars */
  for (let ring = 0; ring < 34; ring += 1) {
    const r = 21 + ring * 6.1 * lerp(0.94, 1.06, random());
    const many = Math.max(1, Math.round(r / 34));
    const start = random() * TAU;
    for (let star = 0; star < many; star += 1) {
      const angle = start + ((star + (random() - 0.5) * 0.5) / many) * TAU;
      const span = 0.72;
      const bright = random() < 0.42;
      const trail = Array.from({ length: 26 }, (_, index) => {
        const a = angle - span * (1 - index / 25);
        return [pole[0] + Math.cos(a) * r, pole[1] + Math.sin(a) * r] as Pt;
      });
      (bright ? front : back).cut(trail, (t) => w * lerp(0.35, bright ? 1.7 : 1.15, t), bright ? 'line' : 'shade');
      const [sx, sy] = trail[25];
      if (bright) spark(front, w, sx, sy, lerp(3.4, 6.4, random()), 'line');
      else spot(back, sx, sy, 1.3, 'line');
    }
  }
  /* the Pole star */
  front.cover(circle(15, 30, pole[0], pole[1]));
  rays(front, pole[0], pole[1], 5, 15, 16, w * 1.2, { short: 0.6, taper: 0.8 });
  spark(front, w, pole[0], pole[1], 21);
  cloud(front, w, [[-128, 122, 25], [-98, 136, 24], [128, 120, 25], [100, 136, 24], [-150, 100, 20], [150, 98, 20]], { seed: 4 });
  throne(front, w, 0, 84, 0.98);
  cloud(front, w, [[-74, 138, 20], [-44, 146, 19], [-14, 150, 20], [18, 150, 20], [48, 145, 19], [78, 138, 20]], { seed: 9 });
  return { back, front };
}

/** An icicle that hangs from (x, y). */
function icicle(plate: Plate, w: number, x: number, y: number, long: number, wide: number, lean = 0): void {
  const body = new Body([[x, y], [x + lean * 0.3, y + long * 0.4], [x + lean, y + long]], profile([1, 0.86, 0.52, 0.34, 0.03].map((part) => part * wide)), undefined, 24);
  plate.halo(body.outline(0, 1, 14), w * 0.7);
  plate.cut(body.edge(1, 0, 1, 14), () => w * 0.95);
  plate.cut(body.edge(-1, 0, 1, 14), () => w * 1.5);
  if (wide > 2 * w) plate.cut(body.edge(-0.1, 0.05, 0.72, 10), w * 0.8, 'shade');
}

/** A six-armed flake of snow. */
function flake(plate: Plate, w: number, x: number, y: number, r: number, turn: number): void {
  for (let arm = 0; arm < 3; arm += 1) {
    const angle = turn + (arm / 3) * Math.PI;
    plate.cut([[x - Math.cos(angle) * r, y - Math.sin(angle) * r], [x + Math.cos(angle) * r, y + Math.sin(angle) * r]], () => w * 0.95);
  }
  if (r < 4.6 * w) return;
  for (let arm = 0; arm < 6; arm += 1) {
    const angle = turn + (arm / 6) * TAU;
    const [px, py] = [x + Math.cos(angle) * r * 0.6, y + Math.sin(angle) * r * 0.6];
    for (const side of [-0.8, 0.8]) plate.cut([[px, py], [px + Math.cos(angle + side) * r * 0.36, py + Math.sin(angle + side) * r * 0.36]], () => w * 0.8);
  }
}

/** The cold wind: a face of ice blows out of the black North. */
export function northDark(w: number): Picture {
  const { back, front } = picture();
  night(back, w, { gap: 2.9 });
  const [ox, oy, s] = [52, -36, 1.02];
  const put = (points: readonly Pt[]): Pt[] => place(points, ox, oy, s);
  /* the ice below */
  rock(front, w, [[-172, 116], [-150, 92], [-138, 104], [-120, 76], [-106, 96], [-92, 88], [-76, 110], [-52, 104], [-30, 120], [0, 114], [24, 124], [48, 108], [66, 116], [88, 90], [104, 104], [126, 74], [146, 100], [172, 92], [172, 172], [-172, 172]], [
    [[-120, 76], [-114, 104], [-124, 132], [-112, 160]],
    [[-150, 92], [-146, 120], [-156, 140]],
    [[-92, 88], [-88, 112], [-74, 134]],
    [[126, 74], [118, 104], [130, 132], [122, 160]],
    [[88, 90], [84, 116], [94, 142]],
    [[48, 108], [42, 130], [52, 154]],
    [[-30, 120], [-34, 140], [-22, 160]],
  ], { angle: 1.25, dark: 0.02 });

  /* the hair: long blades of ice that stream back */
  const crown: [number, number][] = [];
  for (let index = 0; index < 13; index += 1) crown.push([lerp(-1.92, 1.02, index / 12), index]);
  for (const layer of [0, 1]) for (const [angle, index] of crown) {
    if ((index + layer) % 2) continue;
    const root: Pt = [ox + (6 + Math.cos(angle) * 33) * s, oy + (-8 + Math.sin(angle) * 45) * s];
    lock(front, w, root, angle * 0.62 - 0.18 + 0.07 * Math.sin(index * 4), lerp(64, 92, Math.abs(Math.sin(index * 1.7))), 8.6, 0.3 * (index % 2 ? 1 : -1), 40 + index);
  }
  /* the face from the side */
  const face = curve([[24, -63], [6, -63], [-11, -56], [-23, -44], [-29, -32], [-36, -25], [-36, -18], [-29, -12], [-34, -2], [-43, 8], [-48, 15], [-44, 20], [-35, 20], [-33, 24], [-40, 27], [-45, 30], [-41, 34], [-44, 38], [-39, 43], [-31, 45], [-31, 52], [-27, 62], [-14, 70], [6, 68], [24, 56], [38, 32], [44, 4], [42, -26], [34, -50]], true, 5);
  const skin = put(face);
  front.halo(skin, w * 2.4);
  /* cold light from the left, night on the cheek's far side: lines that bend round the head */
  for (let row = 0; row < 60; row += 1) {
    const u = row / 59;
    front.broken(48, (t) => {
      const px = lerp(-44, 46, t);
      const py = lerp(-66, 76, u) + 6 * Math.sin(t * Math.PI) * (u - 0.4);
      if (!insideOf(face, [px, py])) return [[0, 0], -1];
      const cheek = Math.hypot(px + 6, (py - 29) * 1.02) / 25;
      const ball = cheek < 1 ? clamp(0.16 + 0.8 * ((px + 6) * 0.5 + (py - 29) * 0.75) / 25) : 0;
      const side = 0.95 * smooth(0, 40, px + 0.25 * (py + 10)) + 0.55 * smooth(44, 70, py);
      const socket = 0.8 * Math.exp(-((px + 18) ** 2 / 130 + (py + 9) ** 2 / 60));
      const rim = cheek > 1 && cheek < 1.3 ? 0.5 * smooth(-0.4, 1, ((px + 6) * 0.5 + (py - 29) * 0.75) / 25) : 0;
      return [[ox + px * s, oy + py * s], (cheek < 1 ? ball : Math.max(side, socket, rim)) - [0.12, 0.52, 0.3, 0.7][row % 4]];
    }, w * 0.95, row % 2 ? 'line' : 'shade');
  }
  front.cut(put(curve([[34, -50], [24, -63], [6, -63], [-11, -56], [-23, -44], [-29, -32], [-36, -25], [-36, -18], [-29, -12], [-34, -2], [-43, 8], [-48, 15], [-44, 20], [-35, 20], [-33, 24], [-40, 27], [-45, 30], [-41, 34], [-44, 38], [-39, 43], [-31, 45], [-31, 52], [-27, 62], [-14, 70], [6, 68], [24, 56]], false, 5)), (t) => w * lerp(1.5, 2.4, smooth(0.3, 0.9, t)));
  /* hair over the temple hides the back of the head: first the locks behind, then those in front */
  for (let index = 0; index < 9; index += 1) {
    const t = index / 8;
    lock(front, w, [ox + lerp(26, 20, t) * s, oy + lerp(-46, 44, t) * s], lerp(-0.62, 0.42, t), lerp(66, 84, Math.abs(Math.sin(index * 2.1))), 12, index % 2 ? 0.26 : -0.26, 90 + index);
  }
  for (const [px, py, angle, long, bow] of [[30, 46, 0.5, 62, 0.3], [26, 26, 0.24, 74, -0.3], [32, 6, 0.08, 78, 0.3], [24, -10, -0.16, 84, -0.28], [28, -28, -0.42, 76, 0.3], [16, -44, -0.7, 74, -0.3], [2, -58, -1.0, 62, 0.34], [14, -56, -0.86, 58, 0.24]] as const) lock(front, w, [ox + px * s, oy + py * s], angle, long, 9.4, bow, 70 + Math.round(long + py));
  /* the puffed cheek */
  front.cut(put(ellipse(-6, 29, 25, 24.5, 0, -2.2, 2.15, 44)), (t) => w * lerp(0.5, 2.1, Math.sin(Math.PI * t)));
  front.cut(put(ellipse(-6, 29, 21, 20, 0, -2.0, -0.9, 14)), w * 0.9, 'shade');
  /* lips and the open mouth */
  front.cut(put(curve([[-41, 34], [-34, 33.4], [-28, 36]])), w * 2);
  front.cut(put(curve([[-36, 25], [-31, 29], [-29, 34]])), w * 1.1);
  front.cut(put(curve([[-37, 43], [-31, 40], [-28, 37]])), w * 1.1);
  for (const k of [0, 1]) front.cut(put(curve([[-28 + k * 3, 27 - k * 3], [-24 + k * 3, 34], [-27 + k * 3, 43 + k * 2]])), w * 0.9, 'shade');
  /* nostril, eye and the brow of ice */
  front.cut(put(curve([[-42, 17], [-37, 14], [-33, 17.5]])), w * 1.6);
  const eye = put(curve([[-31, -10], [-25, -15], [-15, -14.5], [-7, -9], [-16, -6], [-25, -6]], true, 5));
  front.halo(eye, w * 0.8);
  front.contour(eye, w * 1.2, w * 1.9);
  spot(front, ox - 23.5 * s, oy - 10.4 * s, 3.4);
  spot(front, ox - 23.5 * s, oy - 10.4 * s, 1.5, 'gap');
  front.cut(put(curve([[-32, -13], [-24, -18.5], [-13, -18], [-3, -10]])), w * 2);
  front.cut(put(curve([[-26, -1], [-17, 0], [-8, -4]])), w * 1.2);
  front.cut(put(curve([[-24, 3], [-16, 4], [-9, 1]])), w * 0.9, 'shade');
  for (const [px, py, long] of [[-37, -22, 13], [-31, -25, 17], [-25, -27, 15], [-18, -28, 13], [-10, -27, 11], [-2, -25, 9]] as const) icicle(front, w, ox + px * s, oy + py * s, long * s * 0.9, 2.9, -3);
  icicle(front, w, ox - 45 * s, oy + 19 * s, 11, 2.1, -1.5);
  /* the beard of ice */
  for (let index = 0; index < 13; index += 1) {
    const t = ((index * 5) % 13) / 12;
    const px = lerp(-29, 32, t);
    const py = 60 + 11 * Math.sin(Math.PI * t) - 18 * smooth(0.55, 1, t);
    icicle(front, w, ox + px * s, oy + py * s, lerp(30, 62, Math.abs(Math.sin(index * 2.2 + 0.6))) * lerp(1, 0.7, t), 4.6, lerp(-13, -2, t));
  }
  /* the blast */
  const mouth: Pt = [ox - 44 * s, oy + 34 * s];
  const random = chance(21);
  for (let line = 0; line < 38; line += 1) {
    const k = line / 37;
    const angle = lerp(2.42, 3.72, k) + (random() - 0.5) * 0.03;
    const from = lerp(4, 40, random() * (line % 2));
    const long = lerp(100, 172, random());
    const wave = random() * TAU;
    const curl = line % 5 === 2 ? 1 : 0;
    const points: Pt[] = Array.from({ length: 26 }, (_, index) => {
      const far = lerp(from, long, index / 25);
      const off = Math.sin(far * 0.045 + wave) * far * 0.03;
      return [mouth[0] + Math.cos(angle) * far - Math.sin(angle) * off, mouth[1] + Math.sin(angle) * far + Math.cos(angle) * off];
    });
    if (curl) {
      const [ex, ey] = points[25];
      const way = Math.atan2(ey - points[23][1], ex - points[23][0]);
      const turn = k < 0.5 ? 1 : -1;
      const r = lerp(7, 12, random());
      for (let step = 1; step <= 26; step += 1) {
        const t = step / 26;
        const spin = way - (turn * Math.PI) / 2 + turn * t * 5.4;
        const size = r * (1 - 0.72 * t);
        const [cx, cy] = [ex + Math.cos(way + (turn * Math.PI) / 2) * r, ey + Math.sin(way + (turn * Math.PI) / 2) * r];
        points.push([cx + Math.cos(spin) * size, cy + Math.sin(spin) * size]);
      }
    }
    front.cut(points, (t) => w * lerp(2.2, curl ? 0.9 : 0.4, t ** 0.6), line % 3 === 1 && !curl ? 'shade' : 'line');
  }
  for (const [px, py, r, turn] of [[-92, -36, 9, 0.2], [-128, 14, 8, 0.5], [-58, 44, 7, 0.1], [-104, 62, 9, 0.8], [-34, 78, 6.4, 0.4], [-124, -34, 6, 0.9], [-66, -52, 6, 0.3], [-20, 100, 5.6, 0.7], [-140, 48, 6, 0.1], [-46, -8, 5.4, 0.6]] as const) {
    front.cover(circle(r * 0.8, 16, px, py));
    flake(front, w, px, py, r, turn);
  }
  /* the Pole star */
  front.cover(circle(12, 26, -62, -106));
  spark(front, w, -62, -106, 17);
  return { back, front };
}

/* ---------- Sun and Moon ---------- */

/** A long flat cloud of parallel lines. */
function bank(plate: Plate, w: number, x: number, y: number, long: number, high: number, seed: number): void {
  const random = chance(seed);
  const top = Array.from({ length: 25 }, (_, index) => {
    const t = index / 24;
    return [x + (t - 0.5) * long, y - high * Math.sin(Math.PI * t) ** 0.8 * (0.7 + 0.3 * Math.sin(t * 17 + seed))] as Pt;
  });
  const foot = Array.from({ length: 25 }, (_, index) => {
    const t = 1 - index / 24;
    return [x + (t - 0.5) * long, y + high * 0.45 * Math.sin(Math.PI * t) ** 0.7] as Pt;
  });
  const shape = [...top, ...foot];
  plate.halo(shape, w);
  plate.hatch(shape, 0, 2.1 * w, w * 0.85, { tone: (px, py) => 0.35 + ((py - y) / high) * 0.8 + 0.2 * Math.sin(px * 0.09 + seed) + (random() - 0.5) * 0.1 });
  plate.cut(top, w * 1.6);
  plate.cut(foot, w * 1);
}

/** Heaven's pair: the sun comes up over still water while the full moon goes down. */
export function sunMoonBright(w: number): Picture {
  const { back, front } = picture();
  const sea = 34;
  const sun: Pt = [-68, 24];
  const moon: Pt = [82, -20];
  /* the last of the night on the moon's side */
  back.hatch([[-160, -160], [160, -160], [160, sea], [-160, sea]], 0, 3 * w, w * 0.8, { tone: (x, y) => smooth(-30, 150, x + (y + 60) * -0.25) * 0.95 });
  rays(front, sun[0], sun[1], 45, 128, 44, w * 1.8, { short: 0.5, start: Math.PI * 1.02, end: Math.PI * 1.98, taper: 0.7 });
  for (const [x, y, r] of [[36, -112, 6], [88, -98, 7.4], [120, -62, 5.4], [62, -76, 4.6], [10, -134, 4.4], [132, -20, 4.4], [106, -124, 0], [28, -58, 3.8]] as const) if (r) {
    front.cover(circle(r * 0.9, 16, x, y));
    spark(front, w, x, y, r * 1.3, 'line');
  }
  /* the sun */
  const disc = circle(37, 70, sun[0], sun[1]);
  front.halo(disc, w * 2.4);
  front.cut(Array.from({ length: 41 }, (_, index) => [sun[0], sun[1] - 37 + (index / 40) * 74] as Pt), (t) => 74 * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)), 'accent');
  /* bands of haze lie before it, thicker toward the water */
  for (let row = 0; row < 8; row += 1) {
    const y = sun[1] - 22 + row * 4.3;
    front.cut([[sun[0] - 40, y], [sun[0] + 40, y]], () => lerp(0.5, 2.4, row / 7), 'gap');
  }
  /* the pale moon with its seas */
  const orb = circle(30, 64, moon[0], moon[1]);
  front.halo(orb, w * 3);
  const seas = [
    curve([[-14, -16], [-4, -20], [6, -14], [4, -5], [-8, -2], [-17, -7]], true, 6),
    curve([[-20, 2], [-12, 0], [-8, 8], [-14, 14], [-21, 10]], true, 6),
    curve([[6, 0], [16, -4], [21, 4], [14, 12], [4, 10]], true, 6),
    curve([[-4, 16], [6, 15], [10, 21], [0, 24]], true, 6),
  ].map((shape) => place(shape, moon[0], moon[1]));
  front.hatch(orb, 0.2, 2.1 * w, w * 0.8, { ink: 'shade', tone: (x, y) => 0.2 + ((x - moon[0]) * 0.7 + (y - moon[1]) * 0.5) / 34 });
  for (const shape of seas) {
    front.hatch(shape, 0.9, 1.9 * w, w * 0.9, { ink: 'line' });
    front.cut([...shape, shape[0]], () => w * 0.7, 'shade');
  }
  for (const [x, y, r] of [[13, -18, 3.4], [-3, 7, 2.6], [20, 17, 2.4], [-24, -5, 2]] as const) front.contour(circle(r, 16, moon[0] + x, moon[1] + y), w * 0.8, w * 1.4);
  front.contour(orb, w * 1.4, w * 2.6);
  bank(front, w, -34, 4, 84, 7, 4);
  bank(front, w, -112, -14, 70, 6, 2);
  bank(front, w, 116, 12, 74, 7, 7);
  bank(front, w, 40, -14, 46, 5, 5);
  /* far hills */
  const far = curve([[-160, 24], [-138, 16], [-118, 22], [-104, 34]], false, 6);
  front.cover([...far, [-104, sea], [-160, sea]]);
  front.cut(far, w * 1.5);
  const right = curve([[24, 34], [46, 26], [66, 29], [96, 18], [128, 24], [160, 14]], false, 6);
  front.cover([...right, [160, sea], [24, sea]]);
  front.hatch([...right, [160, sea], [24, sea]], 1.2, 2.4 * w, w * 0.7, { tone: () => 0.5 });
  front.cut(right, w * 1.6);
  /* the still water and the two paths of light */
  front.cover([[-170, sea], [170, sea], [170, 170], [-170, 170]]);
  front.cut([[-158, sea], [158, sea]], () => w * 1.5);
  const path = (x: number, y: number, middle: number): boolean => Math.abs(x - middle) < 13 + (y - sea) * 0.2;
  water(front, w, { top: sea + 4, first: 2.6, last: 6.4, swell: 0.45, weight: 0.85, ink: 'shade', full: 0.72, seed: 6, skip: (x, y) => path(x, y, sun[0]) || path(x, y, moon[0]) });
  const random = chance(14);
  for (const [middle, ink] of [[sun[0], 'accent'], [moon[0], 'line']] as const) {
    for (let y = sea + 4; y < 150; y += lerp(2.9, 5.4, (y - sea) / 116) * clamp(w, 0.9, 1.5)) {
      const half = (13 + (y - sea) * 0.17) * lerp(0.35, 1, random());
      const mid = middle + (random() - 0.5) * 10;
      const line: Pt[] = Array.from({ length: 9 }, (_, index) => [mid + lerp(-half, half, index / 8), y + Math.sin(index * 0.9 + y) * 0.9]);
      front.cut(line, w * lerp(1.7, 2.7, (y - sea) / 116), ink);
    }
  }
  /* reeds on the near shore */
  for (const [x, y, h, lean, head] of [[-128, 150, 78, 7, 1], [-118, 152, 60, -4, 1], [-108, 156, 88, 12, 1], [-140, 146, 50, -8, 0], [-98, 158, 52, 14, 0], [-124, 154, 44, 14, 0], [112, 156, 70, -9, 1], [124, 152, 88, -4, 1], [134, 148, 56, 8, 1], [102, 158, 48, -14, 0], [142, 144, 42, 10, 0], [118, 156, 40, 12, 0]] as const) {
    const stalk = new Body([[x, y], [x + lean * 0.2, y - h * 0.5], [x + lean, y - h]], (u) => lerp(1.8, head ? 0.8 : 0.1, u), undefined, 24);
    front.halo(stalk.outline(0, 1, 14), w * 0.8);
    front.cut(stalk.edge(-1, 0, 1, 14), () => w * 1);
    front.cut(stalk.edge(1, 0, 1, 14), () => w * 1.4);
    if (!head) continue;
    const cob = new Body([[x + lean * 0.86, y - h * 0.92], [x + lean, y - h], [x + lean * 1.16, y - h - 13]], profile([1.4, 3.4, 3.6, 3.2, 0.7]), undefined, 24);
    front.halo(cob.outline(0, 1, 14), w * 0.8);
    front.round(cob, 1.7 * w, w * 0.9, { lift: 0.3 });
    front.contour(cob.outline(0, 1, 14), w, w * 1.7);
  }
  return { back, front };
}

/** The black sun over a land of lead. */
export function sunMoonDark(w: number): Picture {
  const { back, front } = picture();
  const land = 62;
  night(back, w, { gap: 2.9, tone: (_, y) => (y < land ? 1 : -1) });
  const sun: Pt = [0, -46];
  const r = 47;
  /* thin rays, long and short, bent a little like hair in water */
  const random = chance(8);
  front.cover(circle(r + 7, 60, sun[0], sun[1]));
  for (let ray = 0; ray < 96; ray += 1) {
    const angle = (ray / 96) * TAU;
    const long = ray % 8 === 0 ? 46 : ray % 4 === 0 ? 30 : lerp(10, 20, random());
    const bend = 0.05 * Math.sin(ray * 1.9);
    const line: Pt[] = Array.from({ length: 7 }, (_, index) => {
      const far = r + 3 + (long * index) / 6;
      const a = angle + bend * (index / 6) ** 2;
      return [sun[0] + Math.cos(a) * far, sun[1] + Math.sin(a) * far];
    });
    front.cut(line, (t) => w * lerp(ray % 4 === 0 ? 2.1 : 1.3, 0.35, t));
  }
  const disc = circle(r, 80, sun[0], sun[1]);
  front.cover(disc);
  front.contour(disc, w * 1.8, w * 2.8);
  front.contour(circle(r - 3.4, 80, sun[0], sun[1]), w * 0.6, w * 0.9, 'shade');
  spark(front, w, sun[0], sun[1], 9);
  /* flat hills, one behind the other */
  for (const [points, dark, angle] of [
    [[[-170, 50], [-120, 40], [-80, 47], [-34, 38], [10, 47], [60, 41], [110, 49], [170, 38]], 0.5, 0.16],
    [[[-170, 64], [-130, 56], [-86, 60], [-40, 66], [0, 69], [44, 66], [88, 57], [130, 60], [170, 54]], 0.2, -0.2],
  ] as const) {
    const crest = curve(points as unknown as Pt[], false, 7);
    const shape = [...crest, [170, 90] as Pt, [-170, 90] as Pt];
    front.cover(shape);
    front.hatch(shape, angle, 2.4 * w, w * 0.8, { tone: (x) => dark + 0.24 * Math.sin(x * 0.05) });
    front.cut(crest, () => w * 1.5);
  }
  /* the leaden lake */
  const lake = curve([[-172, 92], [-110, 82], [-50, 77], [0, 75], [50, 77], [112, 82], [172, 92]], false, 6);
  front.cover([...lake, [172, 172], [-172, 172]]);
  front.cut(lake, () => w * 1.5);
  for (let row = 0; row * 2.5 * w < 86; row += 1) {
    const y = 80 + row * 2.5 * w;
    front.broken(200, (t) => {
      const x = lerp(-156, 156, t);
      const top = 75 + 17 * (Math.abs(x) / 172) ** 1.6;
      if (y < top + 3) return [[x, y], -1];
      /* the black disk lies in the water once more */
      const mirror = Math.hypot(x * 1.02, (y - 120) * 1.5) / 40;
      return [[x, y + 0.7 * Math.sin(x * 0.07 + row)] as Pt, (mirror < 1 ? -0.4 : mirror < 1.16 ? 1 : 0.62) + 0.2 * Math.sin(x * 0.04 + row * 0.8) - [0.1, 0.5, 0.3, 0.66][row % 4]];
    }, w * 1.05, row % 2 ? 'line' : 'shade');
  }
  /* bare trees, and the shore on which they stand */
  const shore = (points: readonly Pt[]): void => {
    const crest = curve(points, false, 6);
    const last = points[points.length - 1];
    front.cover([...crest, [last[0], 172], [points[0][0], 172]]);
    front.hatch([...crest, [last[0], 172], [points[0][0], 172]], 0.5, 2.3 * w, w * 0.8, { tone: (x, y) => 0.5 + 0.25 * Math.sin(x * 0.1 + y * 0.07) });
    front.cut(crest, () => w * 1.7);
  };
  shore([[-172, 98], [-140, 100], [-104, 112], [-80, 134], [-66, 172]]);
  shore([[62, 172], [78, 140], [100, 118], [138, 104], [172, 100]]);
  limb(front, w, [-112, 112], -1.62, { long: 46, wide: 5, depth: 4, seed: 7, open: 0.52, wind: 0.2, pull: { angle: -1.5, by: 0.05 } });
  limb(front, w, [118, 114], -1.5, { long: 40, wide: 4.6, depth: 4, seed: 19, open: 0.54, wind: 0.2, pull: { angle: -1.7, by: 0.05 } });
  limb(front, w, [-84, 130], -1.35, { long: 17, wide: 2.4, depth: 3, seed: 5, open: 0.5 });
  limb(front, w, [90, 130], -1.8, { long: 15, wide: 2.2, depth: 3, seed: 11, open: 0.5 });
  return { back, front };
}
