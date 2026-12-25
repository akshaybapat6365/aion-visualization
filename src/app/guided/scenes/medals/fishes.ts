/* The fish and Leviathan. */

import { Body, Plate, TAU, chance, clamp, curve, ellipse, lerp, place, profile, smooth } from '../aion/engrave';
import type { Ink, Pt } from '../aion/engrave';
import { fin, fish, scales } from '../aion/fish';
import { GILT, borrow, cloud, drops, night, picture, rays, spot, swells, windings } from './kit';
import { arm, cloth, head } from '../paradise/people';
import type { HeadLook } from '../paradise/people';
import { Plate as OtherPlate } from '../paradise/engrave';
import type { Picture } from './medal';

const scaleOf = (w: number, size = 8): number => Math.max(size, 6 * w);

/** Sheets of water that a leaping body throws up on both sides. */
function splash(plate: Plate, w: number, x: number, y: number, size: number): void {
  const random = chance(9);
  for (const side of [-1, 1]) {
    for (let jet = 7; jet >= 0; jet -= 1) {
      const out = lerp(0.16, 1.15, (jet + random() * 0.6) / 7.5) * size;
      const high = size * lerp(0.92, 0.22, jet / 7) * lerp(0.7, 1.25, random());
      const spine: Pt[] = [[x + side * size * 0.1, y + 4], [x + side * out * 0.5, y - high * 0.66], [x + side * out * 0.94, y - high], [x + side * out * 1.3, y - high * 0.62]];
      const body = new Body(spine, (u) => size * 0.03 * Math.sin(Math.PI * clamp(0.14 + u * 0.85)), undefined, 24);
      plate.cover(body.outline(0, 1, 16));
      plate.cut(body.edge(-side, 0, 1, 16), (t) => w * lerp(1.15, 0.6, t));
      plate.cut(body.edge(side, 0, 0.8, 16), (t) => w * lerp(0.8, 0.4, t), 'shade');
      const [ex, ey] = body.at(1, 0);
      spot(plate, ex + side * size * 0.04, ey + size * 0.05, Math.max(1, w) * lerp(0.8, 1.35, random()));
    }
  }
}

/** The sign of Christ: the fish stands upright over the waves. */
export function fishBright(w: number): Picture {
  const { back, front } = picture();
  rays(back, 0, -128, 27, 330, 128, w * 1.05, { ink: 'shade', short: 0.8, taper: 0.5 });
  swells(back, w, { y: 70, amp: 12, long: 52, phase: 0.2, deep: 22, seed: 4, dark: 0.1 });

  const swimmer = fish({ length: 232, height: 41, scale: scaleOf(w), weight: w * 1.12, fins: 1.2, spine: [[0, 0.02], [0.2, -0.045], [0.46, -0.045], [0.68, 0.05], [0.85, 0.12], [0.94, 0.09], [1, 0.02]] });
  swells(front, w, { y: 86, amp: 15, long: 66, phase: 0.62, deep: 22, seed: 7 });
  const shape = place(swimmer.body.outline(0, 1, 40), 4, -106, 1, 1, Math.PI / 2);
  front.cut([...shape, shape[0]], () => w * 5, 'gap');
  front.add(swimmer.plate, 4, -106, 1, 1, Math.PI / 2);
  splash(front, w, -6, 106, 60);
  swells(front, w, { y: 112, amp: 18, long: 84, phase: 0.02, deep: 20, seed: 12 });
  swells(front, w, { y: 134, amp: 15, long: 98, phase: 0.55, deep: 30, seed: 3 });
  drops(front, w, -4, 74, 92, 70, 18, 6);

  /* the small cross */
  const arm = 3.2;
  const [cx, cy] = [0, -128];
  const cross: Pt[] = [[-arm, -17], [arm, -17], [arm, -5 - arm], [12, -5 - arm], [12, -5 + arm], [arm, -5 + arm], [arm, 17], [-arm, 17], [-arm, -5 + arm], [-12, -5 + arm], [-12, -5 - arm], [-arm, -5 - arm]];
  const sign = place(cross, cx, cy);
  front.halo(sign, w * 3);
  front.hatch(sign, 1.1, 1.8 * w, w * 0.8, { ink: 'accent', tone: (x) => 0.55 + (x - cx) / 10 });
  front.contour(sign, w * 1.1, w * 1.8, 'accent');
  return { back, front };
}

/** Head of a robber: the jaws stand open. The nose lies on the left, the gills at x = 0; the unit is half the height of the body. */
function maw(plate: Plate, w: number, x: number, y: number, h: number, eye: Ink): Pt[] {
  const put = (points: readonly Pt[]): Pt[] => points.map(([px, py]) => [x + px * h, y + py * h] as Pt);
  const upper = curve(put([[0.32, -0.92], [-0.3, -0.98], [-0.85, -0.93], [-1.4, -0.86], [-1.95, -0.8], [-2.16, -0.68], [-2.06, -0.54], [-1.6, -0.42], [-1.05, -0.24], [-0.62, 0.02]]), false, 9);
  const lower = curve(put([[-0.62, 0.02], [-0.98, 0.34], [-1.42, 0.62], [-1.76, 0.8], [-1.88, 0.94], [-1.7, 1.06], [-1.2, 1.1], [-0.6, 1.08], [0, 1.02], [0.32, 0.92]]), false, 9);
  /* the throat */
  const throat = [...upper.slice(44), ...lower.slice(0, 40)];
  plate.cover(throat);
  for (let row = 0; row < 9; row += 1) {
    const t = row / 8;
    const reach = lerp(0.1, 0.92, t);
    plate.cut(curve(put([[-0.64 - reach * 0.9, -0.1 - reach * 0.26], [-0.52 - reach * 0.34, 0.03 + reach * 0.05], [-0.66 - reach * 0.72, 0.12 + reach * 0.36]]), false, 8), w * lerp(1.05, 0.5, t), 'shade');
  }
  const skull = [...upper, ...lower.slice(1)];
  plate.cover([...upper, ...put([[-0.3, 0.02]]), ...lower.slice(1)]);
  const tone = (px: number, py: number): number => {
    const [a, b] = [(px - x) / h, (py - y) / h];
    return 0.14 + 0.62 * smooth(0.1, 1, b) + 0.34 * smooth(-0.62, -0.3, b) * smooth(-1.9, -0.9, a) + 0.3 * smooth(-0.35, 0.3, a);
  };
  plate.hatch(skull, -0.42, 2.4 * w, w * 0.72, { bend: 0.06, tone });
  plate.cut(upper, (t) => w * lerp(1.1, 1.5, smooth(0.5, 0.8, t)));
  plate.cut(lower, (t) => w * lerp(1.2, 2.2, t));
  /* lips and teeth */
  const teeth = (line: readonly Pt[], from: number, to: number, step: number, long: number, way: number): void => {
    for (let index = from; index < to; index += step) {
      const [ax, ay] = line[index];
      const [bx, by] = line[Math.min(line.length - 1, index + step - 1)];
      const size = long * h * lerp(0.7, 1.15, Math.abs(Math.sin(index * 1.7)));
      const [nx, ny] = [by - ay, ax - bx];
      const span = Math.hypot(nx, ny) || 1;
      const tip: Pt = [(ax + bx) / 2 + (way * nx * size) / span + h * 0.05, (ay + by) / 2 + (way * ny * size) / span];
      plate.form([[ax, ay], tip, [bx, by]], w * 0.8, w * 1.2);
    }
  };
  teeth(upper, 48, 80, 4, 0.3, -1);
  teeth(lower, 6, 34, 4, 0.28, -1);
  /* gill cover, nostril, eye */
  for (const [dx, weight] of [[0.3, 1.9], [0.12, 1], [-0.04, 0.8]] as const) plate.cut(curve(put([[dx - 0.1, -0.9], [dx + 0.16, -0.4], [dx + 0.18, 0.3], [dx - 0.12, 0.96]])), w * weight, weight > 1 ? 'line' : 'shade');
  plate.cut(curve(put([[-1.82, -0.7], [-1.74, -0.76], [-1.66, -0.7]])), w * 1.2);
  const [ex, ey] = put([[-0.92, -0.62]])[0];
  const r = 0.15 * h;
  plate.halo(ellipse(ex, ey, r * 1.25, r * 1.15).slice(0, -1), w * 0.8);
  plate.contour(ellipse(ex, ey, r * 1.25, r * 1.15).slice(0, -1), w * 0.9, w * 1.6);
  spot(plate, ex, ey, r * 0.72, eye);
  spot(plate, ex, ey, r * 0.28, 'gap');
  plate.cut(curve(put([[-1.25, -0.66], [-1.08, -0.82], [-0.84, -0.84], [-0.66, -0.7]])), w * 1.7);
  return throat;
}

/** The unclean fish: a robber lies in black water, and small fishes swim into its jaws. */
export function fishDark(w: number): Picture {
  const { back, front } = picture();
  night(back, w, { gap: 2.9 });
  const h = 47;
  const [x, y] = [-30, 4];
  const spine: Pt[] = [[x - 6, y + 1], [x + 40, y - 2], [x + 86, y + 3], [x + 122, y + 11], [x + 143, y + 9]];
  const body = new Body(spine, profile([0.94, 0.99, 0.9, 0.7, 0.46, 0.25, 0.17].map((part) => part * h)), profile([0.98, 1, 0.92, 0.72, 0.47, 0.26, 0.17].map((part) => part * h)), 70);
  const lifted = (u: number, side: number, out: number, behind: number): Pt => {
    const [px, py] = body.at(u, side);
    return [px + behind * h, py + side * out * h];
  };
  const root = body.at(1, 0);
  const tail = (a: number, b: number): Pt => [root[0] + a * h, root[1] + b * h];
  const shape = new Plate();
  fin(shape, [tail(-0.16, -0.14), tail(-0.06, 0), tail(-0.16, 0.14)], [tail(0.72, -1.08), tail(0.46, -0.44), tail(0.36, 0), tail(0.46, 0.46), tail(0.7, 1.06)], 16, w * 1.05);
  fin(shape, Array.from({ length: 6 }, (_, index) => body.at(0.08 + index * 0.13, -0.95)), [0.4, 0.74, 0.7, 0.56, 0.4, 0.2].map((out, index) => lifted(0.14 + index * 0.13, -1, out, 0.16)), 15, w * 1.05);
  fin(shape, [body.at(0.42, 0.94), body.at(0.56, 0.94)], [lifted(0.52, 1, 0.5, 0.18), lifted(0.68, 1, 0.34, 0.2)], 7, w);
  shape.cover(body.outline());
  scales(shape, body, () => 0.02, 0.985, scaleOf(w, 8.4), w * 0.85);
  shape.contour(body.outline(), w * 0.9, w * 2);
  fin(shape, [body.at(0.09, 0.32), body.at(0.1, 0.6)], [body.at(0.4, 0.5), body.at(0.38, 0.86), body.at(0.26, 1.06)], 9, w);
  /* the black water keeps clear of the body */
  const clearing = [...body.outline(0, 1, 40)];
  front.cut([...clearing, clearing[0]], () => w * 5, 'gap');
  front.add(shape);
  maw(front, w, x, y, h, 'accent');
  /* the small ones, already between the teeth or still on their way */
  const prey: readonly [number, number, number, number, number][] = [
    [-62, 6, 40, -0.08, 1], [-98, -8, 44, 0.16, 1], [-112, 28, 42, -0.2, 1], [-138, 4, 32, 0.05, 1], [-92, 74, 36, -0.62, 1], [-104, -66, 34, 0.66, 1],
  ];
  for (const [px, py, long, turn, way] of prey) {
    const small = fish({ length: long, height: long * 0.17, scale: Math.max(3.6, 3.4 * w), weight: w * 0.92 });
    const outline = place(small.body.outline(0, 1, 20), px, py, -way, 1, turn);
    front.cut([...outline, outline[0]], () => w * 3.4, 'gap');
    front.add(small.plate, px, py, -way, 1, turn);
  }
  /* bubbles, and the current that draws into the jaws */
  for (const [bx, by, r] of [[-40, -58, 3.4], [-34, -72, 2.4], [-44, -86, 4], [-36, -100, 2.6], [60, 74, 2.6], [68, 60, 1.8]] as const) {
    front.halo(ellipse(bx, by, r, r, 0, 0, TAU, 16).slice(0, -1), w);
    front.contour(ellipse(bx, by, r, r, 0, 0, TAU, 16).slice(0, -1), w * 0.8, w * 1.2);
  }
  for (const [ay, ty] of [[-34, -15], [44, 22]] as const) {
    front.cut(curve([[-142, ay], [-116, ay * 0.94], [-92, lerp(ay, ty, 0.55)], [-70, ty]]), w * 2.6, 'gap');
    front.cut(curve([[-142, ay], [-116, ay * 0.94], [-92, lerp(ay, ty, 0.55)], [-70, ty]]), w * 0.95);
  }
  return { back, front };
}

/* ---------- Leviathan ---------- */

/** One who sits at the table: head, shoulders, and sometimes an arm that lifts a cup. */
function guest(w: number, s: number, look: Omit<HeadLook, 'x' | 'y'>, seed: number, lift: -1 | 0 | 1 = 0): Plate {
  const plate = new OtherPlate();
  const hand = { plate, s, weight: w * 0.95 };
  cloth(hand, [[-0.28, 0.02], [-0.92, 0.32], [-1.1, 1.1], [-1.12, 2.3]], [[0.28, 0.02], [0.92, 0.32], [1.1, 1.1], [1.12, 2.3]], { folds: 5, seed, dark: 0.04, start: [0, 0.3] });
  head(hand, { x: 0, y: 0, ...look });
  if (lift) {
    arm(hand, [[lift * 0.86, 0.62], [lift * 1.42, 0.86], [lift * 1.3, -0.12]], { wide: 0.86, fist: true });
    const cup = place(curve([[-0.3, -0.78], [0.3, -0.78], [0.2, -0.42], [0.06, -0.3], [0.06, -0.12], [-0.06, -0.12], [-0.06, -0.3], [-0.2, -0.42]], true, 4), lift * 1.3 * s, -0.08 * s, s);
    plate.form(cup, w * 0.9, w * 1.6);
  }
  return borrow(plate);
}

/** The meal of the faithful: the great fish lies on the table, the guests sit behind it, and a tent hangs over them. */
export function leviathanBright(w: number): Picture {
  const { back, front } = picture();
  const eaves = -62;
  /* the tent: strips of cloth from the ring at the top down to a scalloped edge */
  const strips = 11;
  const peak = (t: number): Pt => [lerp(-20, 20, t), -150];
  const edge = (t: number): Pt => [lerp(-172, 172, t), eaves - 8 * Math.sin(Math.PI * t)];
  const slope = (t: number): Pt[] => {
    const [ax, ay] = peak(t);
    const [bx, by] = edge(t);
    return Array.from({ length: 15 }, (_, index) => {
      const k = index / 14;
      return [lerp(ax, bx, k ** 1.12), lerp(ay, by, k) + 13 * Math.sin(Math.PI * k)] as Pt;
    });
  };
  for (let strip = 0; strip < strips; strip += 1) {
    const [t0, t1] = [strip / strips, (strip + 1) / strips];
    const [a, b] = [slope(t0), slope(t1)];
    const [ax, ay] = a[14];
    const [bx, by] = b[14];
    const lip = Array.from({ length: 9 }, (_, index) => {
      const k = index / 8;
      return [lerp(ax, bx, k), lerp(ay, by, k) + 15 * Math.sqrt(Math.sin(Math.PI * k)) + 3] as Pt;
    });
    const shape = [...a, ...lip, ...[...b].reverse()];
    front.cover(shape);
    const striped = strip % 2 === 0;
    const lines = Math.max(3, Math.round((bx - ax) / (3.1 * w)));
    for (let line = 1; line < lines; line += 1) {
      const t = lerp(t0, t1, line / lines);
      const run = slope(t).slice(line % 2 ? 3 : 0);
      if (striped) front.cut(run, w * lerp(0.6, 1.1, smooth(0.35, 1, t)), 'line');
      else if (t > 0.5 && line % 2) front.cut(run.slice(5), w * 0.6, 'shade');
    }
    front.cut(a, w * 1.1);
    front.cut(lip, () => w * 1.35);
    front.cut(lip.map(([x, y]) => [x, y - 5] as Pt), w * 0.7, 'shade');
  }
  front.cut(slope(1), w * 1.3);
  const knob = ellipse(0, -151, 22, 5, 0, 0, TAU, 24).slice(0, -1);
  front.form(knob, w, w * 1.6);

  /* the guests */
  const seats: readonly [number, Omit<HeadLook, 'x' | 'y'>, -1 | 0 | 1][] = [
    [-128, { wear: 'veil', look: 1 }, 0], [128, { wear: 'hair', look: -1, beard: true }, 0],
    [-86, { wear: 'hair', look: 1, beard: true }, -1], [86, { wear: 'veil', look: -1 }, 1],
    [-44, { wear: 'veil', look: 0.6 }, 0], [44, { wear: 'long', look: -0.6 }, 0],
    [0, { wear: 'long', look: 0, beard: true }, 0],
  ];
  seats.forEach(([x, look, lift], index) => front.add(guest(w, 20.5, look, 3 + index, lift), x, -9 - 3 * Math.cos((x / 130) * 1.4), 1, 1));

  /* the table with its cloth */
  const top: Pt[] = [[-138, 35], [138, 35], [168, 68], [-168, 68]];
  front.form(top, w, w * 1.4);
  front.hatch(top, 0, 3 * w, w * 0.6, { tone: (x, y) => 0.3 + 0.4 * smooth(-60, 150, x) - 0.2 * ((y - 35) / 33) });
  const plateRim = ellipse(0, 52, 122, 13, 0, 0, TAU, 60).slice(0, -1);
  front.halo(plateRim, w * 1.5);
  front.contour(plateRim, w, w * 2.2);
  front.cut(ellipse(0, 51, 112, 9.6, 0, 0.1, Math.PI - 0.1, 40), w * 0.9, 'shade');
  const linen = new OtherPlate();
  cloth({ plate: linen, s: 1, weight: w }, [[-168, 68], [-160, 100], [-150, 160]], [[168, 68], [160, 100], [150, 160]], { folds: 13, seed: 8, hem: 1, start: [0, 0.22], sway: 0.008, dark: 0.02 });
  front.add(borrow(linen));
  front.cut([[-166, 74], [0, 75.4], [166, 74]], () => w * 0.8, 'shade');

  /* the great fish */
  const great = fish({ length: 236, height: 29, scale: scaleOf(w, 7.6), weight: w * 1.12, fins: 0.92, spine: [[0, 0.02], [0.3, -0.012], [0.62, 0.012], [0.84, 0], [1, -0.06]] });
  const shape = place(great.body.outline(0, 1, 40), -116, 32);
  front.cut([...shape, shape[0]], () => w * 5, 'gap');
  front.add(great.plate, -116, 32, 1, 1, 0, GILT);
  return { back, front };
}

/** Head of the sea monster, seen from the side with open jaws. It looks to the right; the neck is at the origin. */
function dragon(plate: Plate, w: number, x: number, y: number, h: number, turn: number): { mouth: Pt } {
  const put = (points: readonly Pt[]): Pt[] => place(points, x, y, h, h, turn);
  /* fins behind the cheek */
  for (const [a, long] of [[-2.55, 1.25], [-2.95, 1.45], [-3.35, 1.2]] as const) {
    const tip: Pt = [0.1 + Math.cos(a) * long, -0.1 + Math.sin(a) * long];
    const blade = curve(put([[0.1, -0.4], [(0.1 + tip[0]) / 2 - 0.05, (tip[1] - 0.2) / 2 - 0.2], tip, [(0.1 + tip[0]) / 2, (tip[1] + 0.1) / 2 + 0.12], [0.1, 0.1]]), true, 5);
    plate.form(blade, w * 0.9, w * 1.6);
    plate.cut(put([[0.05, -0.15], [tip[0] * 0.8, tip[1] * 0.8]]), w * 0.7, 'shade');
  }
  const lower = curve(put([[-0.2, 0.62], [0.36, 0.86], [0.96, 1.02], [1.56, 1], [1.98, 0.84], [1.9, 0.7], [1.4, 0.66], [0.92, 0.5], [0.6, 0.2], [0, 0.1]]), true, 7);
  plate.halo(lower, w * 1.2);
  plate.hatch(lower, turn + 0.3, 2.2 * w, w * 0.7, { tone: (px, py) => 0.35 + (py - y) / (1.8 * h) - 0.1 * ((px - x) / h) });
  plate.contour(lower, w, w * 1.9);
  /* tongue and throat */
  plate.cut(curve(put([[0.62, 0.22], [1, 0.42], [1.44, 0.42], [1.78, 0.24]])), (t) => w * 3 * (1 - 0.75 * t), 'shade');
  const upper = curve(put([[-0.3, -0.5], [0.1, -0.78], [0.52, -0.84], [0.9, -0.62], [1.4, -0.52], [1.92, -0.56], [2.2, -0.42], [2.18, -0.2], [1.86, -0.1], [1.3, 0], [0.9, 0.1], [0.56, 0.26], [0, 0.4]]), true, 7);
  plate.halo(upper, w * 1.2);
  plate.hatch(upper, turn - 0.5, 2.2 * w, w * 0.7, { tone: (px, py) => {
    const [qx, qy] = place([[px - x, py - y]], 0, 0, 1 / h, 1 / h, -turn)[0];
    return 0.12 + 0.6 * smooth(-0.6, 0.3, qy) + 0.3 * smooth(0.6, -0.2, qx);
  } });
  plate.contour(upper, w, w * 1.9);
  for (const [tx, ty, long, way] of [[2.05, -0.14, 0.34, 1], [1.76, -0.08, 0.26, 1], [1.46, -0.03, 0.24, 1], [1.16, 0.03, 0.2, 1], [1.9, 0.74, 0.3, -1], [1.62, 0.7, 0.22, -1], [1.32, 0.64, 0.2, -1]] as const) {
    plate.form(put([[tx - 0.1, ty], [tx - 0.02, ty + way * long], [tx + 0.09, ty]]), w * 0.8, w * 1.2);
  }
  /* brow, eye, nostril, horn */
  plate.cut(curve(put([[0.28, -0.42], [0.52, -0.62], [0.82, -0.52], [0.98, -0.38]])), w * 1.9);
  const [ex, ey] = put([[0.66, -0.4]])[0];
  plate.halo(ellipse(ex, ey, 0.17 * h, 0.12 * h, turn).slice(0, -1), w * 0.4);
  plate.contour(ellipse(ex, ey, 0.17 * h, 0.12 * h, turn).slice(0, -1), w * 0.9, w * 1.3);
  spot(plate, ex, ey, 0.08 * h);
  plate.cut(curve(put([[1.84, -0.42], [1.96, -0.5], [2.06, -0.4]])), w * 1.3);
  for (const lean of [0, 0.3]) {
    const horn = new Body(put([[0.2 + lean, -0.72], [-0.05 + lean, -1.12], [-0.5 + lean, -1.32]]), (u) => h * lerp(0.11, 0.01, u), undefined, 20);
    plate.halo(horn.outline(0, 1, 12), w);
    for (let ring = 1; ring < 6; ring += 1) plate.cut([-1, 0, 1].map((v) => horn.at(ring / 7 + 0.03 * (1 - v * v), v)), w * 0.7, 'shade');
    plate.contour(horn.outline(0, 1, 12), w * 0.9, w * 1.5);
  }
  return { mouth: put([[1.5, 0.3]])[0] };
}

/** The enemy from the deep: he winds and pulls, but the hook holds, and the line goes up into the clouds. */
export function leviathanDark(w: number): Picture {
  const { back, front } = picture();
  night(back, w, { gap: 2.9 });
  cloud(front, w, [
    [-134, -100, 26], [140, -92, 24], [104, -128, 26], [-86, -134, 28], [-20, -152, 24], [52, -148, 28], [-116, -88, 17], [124, -104, 19], [-54, -136, 25], [18, -146, 24],
    [-140, -78, 13], [-94, -104, 20], [92, -108, 21], [138, -76, 12], [-68, -116, 17], [-26, -130, 21], [66, -122, 19], [-46, -118, 12], [10, -126, 18], [42, -124, 15], [106, -92, 12],
  ], { dark: 0.3 });
  /* a heap of coils out of which the neck rises; the tail beats the water */
  const ring = (from: number, to: number, r0: number, r1: number, y0: number, y1: number, count: number): Pt[] => Array.from({ length: count + 1 }, (_, index) => {
    const t = index / count;
    const angle = lerp(from, to, t);
    const r = lerp(r0, r1, t);
    return [6 + Math.cos(angle) * r, lerp(y0, y1, t) + Math.sin(angle) * r * 0.3] as Pt;
  });
  const spine: Pt[] = [
    [-24, -20], [-48, -16], [-60, 2], [-48, 18], [-20, 25], [14, 27], ...ring(1.1, -7.6, 52, 98, 26, 88, 26), [130, 66], [140, 38], [122, 18], [130, -4],
  ];
  const thick = profile([12, 14, 16, 17.5, 18.5, 19, 19.5, 20, 20, 19.5, 19, 18, 16.5, 14.5, 12, 9, 6, 3, 0.6]);
  const body = new Body(spine, thick, undefined, 640);
  windings(front, w, body, { size: Math.max(6.6, 5 * w), pieces: 34, comb: 9, side: 1 });
  const { mouth } = dragon(front, w, -26, -22, 32, -0.66);

  /* the line and its hook: the Cross */
  const from: Pt = [40, -116];
  front.cut([from, mouth], () => w * 5, 'gap');
  front.cut([from, mouth], () => w * 1.7, 'accent');
  const hook = place([[-1.5, -15], [1.5, -15], [1.5, -8], [7, -8], [7, -5], [1.5, -5], [1.5, 9], [-1.5, 9], [-1.5, -5], [-7, -5], [-7, -8], [-1.5, -8]], mouth[0], mouth[1], 1.15, 1.15, 0.52);
  front.halo(hook, w * 1.6);
  front.hatch(hook, 0, 1.4 * w, w * 0.9, { ink: 'accent' });
  front.contour(hook, w, w * 1.4, 'accent');
  /* the water in front */
  swells(front, w, { y: 102, amp: 15, long: 60, phase: 0.3, deep: 20, seed: 6, dark: 0.2 });
  swells(front, w, { y: 126, amp: 17, long: 84, phase: 0.7, deep: 36, seed: 9, dark: 0.2 });
  drops(front, w, -60, 88, 40, 34, 9, 3);
  drops(front, w, 90, 90, 36, 30, 8, 5);
  return { back, front };
}
