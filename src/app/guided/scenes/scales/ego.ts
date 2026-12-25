/*
 * The man on the left pan, the ego: hat, buttoned jacket, trousers. One drawing
 * for every state between thin and blown up, so that he can swell before the
 * eyes of the visitor. The measure is the height of a head; he stands on y = 0.
 */

import { Body, Plate, TAU, clamp, curve, ellipse, lerp, mixPt, place, profile, smooth } from './engrave';
import type { Pt } from './engrave';
import { HEADS } from './people';

export interface EgoLook {
  /** 0 an ordinary man, 1 round as a balloon. */
  swell: number;
  /** Reach for the masks, pause at the fork, or rest his hands on his belly. */
  arms?: 'hang' | 'reach' | 'consider' | 'proud';
  /** Leaves a round window in the belly free, in parts of the belly. */
  window?: number;
}

export interface Ego {
  plate: Plate;
  /** Middle and radius of the belly. */
  belly: { x: number; y: number; r: number };
  /** Height of the crown of the hat, and the lowest point of the shoes. */
  top: number;
  foot: number;
}

const mix = (a: readonly number[], b: readonly number[], t: number): number[] => a.map((value, index) => lerp(value, b[index], t));
const mixAll = (a: readonly Pt[], b: readonly Pt[], t: number): Pt[] => a.map((point, index) => mixPt(point, b[index], t));

/** Half width of the trunk of an ordinary man, from the collar to the hem. */
const THIN = [0.34, 0.82, 0.97, 0.96, 0.9, 0.83, 0.8, 0.83, 0.9, 0.96, 0.98];
/** Half width of the round trunk: a circle with a little more weight below. */
const round = (u: number): number => Math.max(0.5 * (1 - u) ** 6, 2.68 * Math.sqrt(Math.max(0, 1 - (2 * u ** 0.94 - 1) ** 2)));

/** A bowler hat; the point given is the middle of its brim. */
export function hat(plate: Plate, x: number, y: number, s: number, weight: number, turn = 0): void {
  const put = (points: readonly Pt[]): Pt[] => place(points.map(([px, py]) => [px * s, py * s] as Pt), x, y, 1, 1, turn);
  const dome = put(curve([[-0.44, 0.02], [-0.45, -0.26], [-0.27, -0.5], [0, -0.56], [0.27, -0.5], [0.45, -0.26], [0.44, 0.02], [0, 0.1]], true, 6));
  plate.form(dome, weight * 0.9, weight * 1.8);
  plate.hatch(dome, 0.18 + turn, 2.1, weight * 0.62, { bend: 0.1, tone: (px, py) => 0.42 + ((px - x) * 0.7 + (py - y + 0.25 * s) * 0.5) / (0.55 * s) });
  plate.cut(put(curve([[-0.45, -0.1], [0, 0], [0.45, -0.1]])), () => weight * 1.5);
  const brim = put(curve([[-0.74, -0.08], [-0.42, 0.04], [0, 0.09], [0.42, 0.04], [0.74, -0.08], [0.7, 0.02], [0.4, 0.15], [0, 0.2], [-0.4, 0.15], [-0.7, 0.02]], true, 5));
  plate.form(brim, weight * 0.9, weight * 1.7);
}

export function ego(size: number, weight: number, look: EgoLook): Ego {
  const plate = new Plate();
  const s = size / HEADS;
  const w = clamp(look.swell);
  const arms = look.arms ?? 'hang';
  const up = 0.62 * smooth(0.35, 1, w);
  const on = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [x * s, (y - up) * s] as Pt);
  const gap = Math.max(2, Math.min(2.7, s * 0.15));
  const small = s < 11;

  /* legs in wide trousers, shoes */
  for (const way of [-1, 1]) {
    const thin: Pt[] = [[way * 0.36, -3.5], [way * 0.4, -1.8], [way * 0.44, -0.26]];
    const wide: Pt[] = [[way * 0.95, -2.7], [way * 1.22, -1.2], [way * 1.34, -0.26]];
    const line = mixAll(thin, wide, w);
    /* The waist rises as he fills out. The soles stay on the ground. */
    line[2] = [line[2][0], line[2][1] + up];
    const [ax, ay] = line[2];
    const shoe = place(curve(([[-0.24, -0.3], [0.1, -0.32], [0.34, -0.16], [0.64, -0.07], [0.64, 0.05], [0, 0.07], [-0.26, 0.05]] as Pt[]).map(([x, y]) => [x * way * s, y * s] as Pt), true, 5), ax * s, (ay + 0.18 - up) * s);
    plate.form(shoe, weight * 0.9, weight * 1.6);
    plate.hatch(shoe, 0.2, 2, weight * 0.6, { tone: (x) => 0.5 + (way * (x - ax * s)) / (1.6 * s) });
    const widths = mix([0.46, 0.44, 0.4, 0.37, 0.35, 0.34], [1.0, 0.96, 0.8, 0.62, 0.46, 0.36], w).map((r) => r * s);
    const body = new Body(on(line), profile(widths), undefined, 30);
    const outline = body.outline(0, 1, 22);
    plate.cover(outline);
    plate.round(body, gap * 1.15, weight * 0.55, { bulge: 0.4, lift: -0.04 });
    plate.cut(body.edge(way * 0.12, 0.25, 0.97, 14), weight * 0.8, 'shade');
    plate.contour(outline, weight * 0.85, weight * 1.7);
  }

  /* the trunk: from the collar to the seat */
  const top = lerp(-6.26, -6.62, w);
  const low = lerp(-2.9, -1.7, w);
  const slim = profile(THIN);
  const body = new Body(on([[0, top], [0, lerp(top, low, 0.5)], [0, low]]), (u) => lerp(slim(u), round(u), w) * s, undefined, 60);
  const outline = body.outline(0, 1, 60);
  plate.cover(outline);
  const hem = lerp(1, 0.74, w);
  const sag = 0.1 * w;
  /** A place on the round trunk; lines across it sag like the parallels of a globe seen from above. */
  const spot = (u: number, v: number): Pt => body.at(clamp(u + sag * Math.sqrt(Math.max(0, 1 - v * v)) * Math.sin(Math.PI * clamp(u))), v);
  const belly = { x: 0, y: (lerp(-4.4, -4.05, w) - up) * s, r: lerp(0.8, 2.6, w) * s };
  const free = (x: number, y: number): boolean => !look.window || Math.hypot(x - belly.x, y - belly.y) > belly.r * look.window;
  const rows = Math.max(8, Math.round(body.length / gap));
  for (let row = 1; row < rows; row += 1) {
    const u = row / rows;
    const jacket = u < hem;
    plate.broken(Math.max(10, Math.min(36, Math.round((body.width(u, 1) * 2) / 4))), (t) => {
      const v = -1 + 2 * t;
      const at = spot(u, v);
      const wait = [0.12, 0.56, 0.3, 0.72][row % 4];
      return [at, free(at[0], at[1]) ? body.shade(u, v) + (jacket ? 0.12 : -0.1) + 0.2 * Math.max(0, (u - 0.5) * w) - wait : -1];
    }, weight * 0.62);
  }

  /* shirt, tie and lapels */
  const vee = lerp(0.36, 0.2, w);
  const span = lerp(0.36, 0.3, w);
  const shirt = [spot(0, -0.7), spot(vee * 0.45, -span * 0.72), spot(vee, 0), spot(vee * 0.45, span * 0.72), spot(0, 0.7)];
  plate.cover(shirt);
  plate.cut([spot(0.015, -0.12), spot(vee * 0.5, -0.05), spot(vee, 0)], weight * 1.2);
  plate.cut([spot(0.015, 0.12), spot(vee * 0.5, 0.05), spot(vee, 0)], weight * 1.2);
  for (const way of [-1, 1]) {
    const lapel = [spot(0, way * 0.55), spot(vee * 0.34, way * span * 1.5), spot(vee * 0.62, way * span), spot(vee * 1.02, way * 0.03), spot(vee * 0.46, way * span * 0.62)];
    plate.form(lapel.flatMap((point, index) => Array.from({ length: 4 }, (_, part) => mixPt(point, lapel[(index + 1) % lapel.length], part / 4))), weight * 0.8, weight * 1.4);
  }

  /* the front edge, held together by the buttons */
  const last = hem - lerp(0.12, 0.05, w);
  const count = 4;
  const buttons = Array.from({ length: count }, (_, index) => lerp(vee + 0.05, last, index / (count - 1)));
  const edge = Array.from({ length: 30 }, (_, index) => spot(lerp(vee, hem, index / 29), 0.02));
  const shownEdge = edge.filter(([x, y]) => free(x, y));
  if (!look.window) plate.cut(shownEdge, () => weight * 1.2);
  /* the jacket ends in a round hem over the trousers */
  if (w > 0.02) {
    const seam = Array.from({ length: 33 }, (_, index) => spot(hem, -1 + index / 16));
    plate.cut(seam, () => weight * 1.6);
  }
  if (!look.window) {
    const strain = smooth(0.25, 0.9, w);
    for (let index = 0; index < count; index += 1) {
      const u = buttons[index];
      if (strain > 0.02 && index < count - 1) {
        /* between two buttons the jacket gapes and shows the shirt */
        const next = buttons[index + 1];
        const open = 0.075 * strain;
        const lens = [...Array.from({ length: 9 }, (_, part) => spot(lerp(u, next, part / 8), 0.02 - open * Math.sin((Math.PI * part) / 8))), ...Array.from({ length: 9 }, (_, part) => spot(lerp(next, u, part / 8), 0.02 + open * Math.sin((Math.PI * part) / 8)))];
        plate.form(lens, weight * 0.9, weight * 1.4);
      }
      const folds = small ? 2 : 3;
      for (const way of [-1, 1]) for (let fold = 0; fold < folds; fold += 1) {
        const lean = (fold - (folds - 1) / 2) * 0.055;
        const long = (0.2 + 0.24 * ((index + fold) % 2)) * strain;
        if (long > 0.03) plate.cut(curve([spot(u + lean * 0.2, 0.02 + way * 0.06), spot(u + lean * 0.75, 0.02 + way * (0.06 + long * 0.5)), spot(u + lean * 0.9, 0.02 + way * (0.06 + long))], false, 5), weight * 1.05);
      }
    }
    for (const u of buttons) {
      const [x, y] = spot(u, 0.02);
      const r = Math.max(1.3, 0.115 * s);
      plate.form(ellipse(x, y, r, r, 0, 0, TAU, 12).slice(0, -1), weight * 1, weight * 1.6);
      if (!small) plate.cut(ellipse(x, y, r * 0.25, r * 0.25, 0, 0, TAU, 6), () => weight * 0.7);
    }
    if (w < 0.5) for (const way of [-1, 1]) plate.cut([spot(0.66, way * 0.36), spot(0.665, way * 0.72)], weight * 1.1);
  }
  plate.contour(outline, weight * 0.95, weight * 2);

  /* sleeves puffed up like balloons, small hands */
  for (const way of [-1, 1]) {
    const reach = arms === 'reach' && way > 0;
    const thin: Pt[] = reach
      ? [[0.8, -5.86], [1.5, -5.5], [2.1, -6.3]]
      : arms === 'consider' && way > 0
        ? [[0.8, -5.86], [1.35, -4.5], [0.44, -6.05]]
        : [[way * 0.84, -5.8], [way * 1.2, -4.7], [way * 1.12, -3.55]];
    const wide: Pt[] = reach
      ? [[1.75, -5.75], [2.62, -6.2], [3.25, -6.95]]
      : arms === 'proud'
        ? [[way * 1.95, -5.5], [way * 2.95, -4.7], [way * 2.5, -3.75]]
        : [[way * 1.9, -5.6], [way * 2.78, -5.3], [way * 3.5, -4.86]];
    const line = mixAll(thin, wide, w);
    const [hx, hy] = line[2];
    const [ex, ey] = line[1];
    const angle = Math.atan2(hy - ey, hx - ex);
    const palm = curve(([[-0.3, -0.12], [0.06, -0.16], [0.3, -0.12], [0.44, 0], [0.3, 0.12], [0.16, 0.12], [0.16, 0.24], [0.04, 0.2], [-0.3, 0.12]] as Pt[]).map(([x, y]) => [x * s, y * way * s] as Pt), true, 5);
    plate.form(place(palm, hx * s, (hy - up) * s, 1, 1, angle), weight * 0.85, weight * 1.4);
    const widths = mix([0.24, 0.34, 0.31, 0.28, 0.25, 0.25], [0.5, 0.74, 0.76, 0.66, 0.5, 0.3], w).map((r) => r * s);
    const sleeve = new Body(on(line), profile(widths), undefined, 30);
    const shape = sleeve.outline(0, 0.93, 22);
    plate.cover(shape);
    plate.round(sleeve, gap, weight * 0.58, { from: 0.04, to: 0.92, bulge: 0.5, lift: 0.1 });
    plate.rails(sleeve, 0.02, 0.93, weight * 0.9, weight * 1.8);
    plate.cut([-1, 0, 1].map((v) => sleeve.at(0.93, v)), () => weight * 1.5);
  }

  /* the head: cheeks and chin fill, the neck goes */
  const hs = s * lerp(1, 1.3, w);
  const chin = (lerp(-6.42, -6.82, w) - up) * s;
  const cy = chin - 0.44 * hs;
  const turn = arms === 'consider' ? -0.32 : -0.16 * w;
  const at = (x: number, y: number): Pt => [(x * Math.cos(turn) - y * Math.sin(turn)) * hs, cy + (x * Math.sin(turn) + y * Math.cos(turn)) * hs];
  if (w < 0.8) {
    const neck = [[-0.2, chin - 0.1 * s], [-0.22, (top - up + 0.06) * s], [0.22, (top - up + 0.06) * s], [0.2, chin - 0.1 * s]].map(([x, y], index) => [index % 3 === 0 ? x * s : x * s, y] as Pt);
    plate.cover(neck);
    for (const index of [0, 3]) plate.cut([neck[index], neck[index === 0 ? 1 : 2]], () => weight * (index ? 1.4 : 0.8));
  }
  const puff = smooth(0.1, 1, w);
  const face = curve([at(0, -0.5), at(0.27, -0.42), at(lerp(0.36, 0.42, puff), -0.14), at(lerp(0.34, 0.64, puff), lerp(0.14, 0.16, puff)), at(lerp(0.2, 0.42, puff), lerp(0.4, 0.44, puff)), at(0, lerp(0.5, 0.53, puff)), at(-lerp(0.2, 0.42, puff), lerp(0.4, 0.44, puff)), at(-lerp(0.34, 0.64, puff), lerp(0.14, 0.16, puff)), at(-lerp(0.36, 0.42, puff), -0.14), at(-0.27, -0.42)], true, 6);
  plate.cover(face);
  plate.hatch(face, 0.3, 2.2, weight * 0.5, { tone: (x, y) => 0.02 + (x * 0.85 + (y - cy) * 0.5) / (0.62 * hs) });
  plate.contour(face, weight * 0.9, weight * 1.7);
  if (arms === 'consider') {
    /* In profile, the eye and lifted nose point up towards the boards. */
    plate.form([at(0.29, -0.16), at(0.54, 0.05), at(0.31, 0.09)], weight * 0.8, weight * 1.2);
    plate.cut([at(0.06, -0.05), at(0.24, -0.09)], () => weight * 1.2);
    plate.cut([at(0.18, 0.23), at(0.31, 0.21)], () => weight);
  } else if (hs > 9) {
    for (const way of [-1, 1]) {
      /* closed, contented eyes; round cheeks */
      const x = way * lerp(0.16, 0.18, puff);
      plate.cut(curve([at(x - 0.08, -0.05), at(x, lerp(-0.02, -0.09, puff)), at(x + 0.08, -0.05)]), weight * 1.1);
      if (hs > 13) plate.cut(curve([at(x - 0.09, -0.17), at(x, -0.21), at(x + 0.09, -0.17)]), weight * 0.8);
      if (puff > 0.3) plate.cut(ellipse(...at(way * 0.38, 0.17), 0.17 * hs, 0.16 * hs, turn, way > 0 ? -0.6 : 0.4, way > 0 ? 2.4 : 3.6, 9), weight * puff);
    }
    plate.cut(curve([at(0.0, -0.06), at(0.055, 0.08), at(-0.03, 0.1)]), weight * 0.9);
    plate.cut(curve([at(-0.1, 0.25), at(0, lerp(0.27, 0.31, puff)), at(0.1, 0.25)]), weight * 1.1);
    if (!small) for (const way of [-1, 1]) plate.cut(curve([at(0, 0.165), at(way * 0.1, 0.17), at(way * 0.18, 0.21)]), weight * 1.5);
  }
  const [bx, brim] = at(0, -lerp(0.3, 0.4, w));
  hat(plate, bx, brim, hs, weight, turn);
  return { plate, belly, top: brim - 0.58 * hs, foot: -0.01 * s };
}
