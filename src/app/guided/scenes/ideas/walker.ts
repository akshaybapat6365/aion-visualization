/*
 * The constellation of the inner person: somebody walks through the night with
 * a small light in the raised hand. The light is the part one knows; the long
 * shadow on the ground is the part one does not like to see. The measure is the
 * height of a head; the walker stands on y = 0.
 */

import { Body, Plate, TAU, clamp, curve, ellipse, lerp, place, profile } from '../undercurrent/engrave';
import type { Pt } from '../undercurrent/engrave';
import { arm, cloth, head } from '../undercurrent/people';
import type { Hand } from '../undercurrent/people';

/** Where the lantern hangs, measured in heads. */
export const LAMP: Pt = [3.02, -4.62];

const scaled = (points: readonly Pt[], s: number): Pt[] => points.map(([x, y]) => [x * s, y * s] as Pt);

/** The walker as it lies on the ground, seen flat: long, thin and dark, feet at the feet of the walker. */
function shadow(hand: Hand): void {
  const { plate, s, weight } = hand;
  /* a figure of its own, laid down on the ground: up along the body becomes left, right becomes down */
  const lay = ([x, y]: Pt): Pt => [(-0.7 + y * 0.6 + x * 0.3) * s, (0.2 - y * 0.02 + x * 0.52) * s];
  const outline = curve(([
    [-0.34, 1.3], [-0.3, 0.2], [-0.52, -0.5], [-1.24, -0.72], [-1.16, -1.9], [-1.12, -3], [-1.04, -3.72], [-0.7, -4.08], [-0.27, -4.24], [-0.3, -4.5], [-0.62, -4.86], [-0.6, -5.44], [-0.22, -5.84], [0.22, -5.84],
    [0.6, -5.44], [0.62, -4.86], [0.3, -4.5], [0.27, -4.24], [0.74, -4.06], [1.04, -3.66], [1.08, -2.8], [1.12, -1.8], [1.2, -0.72], [0.62, -0.5], [0.72, 0.4], [0.6, 1.7], [0.24, 1.7], [0.2, 0.4], [0.06, -0.34], [0, 0.2], [-0.06, 1.3],
  ] as Pt[]).map(lay), true, 5);
  plate.cover(outline);
  plate.hatch(outline, 0.02, 2.05, weight * 0.95, { ink: 'shade', bend: 0.01, tone: () => 0.98 });
  plate.contour(outline, weight * 0.5, weight * 0.9, 'shade');
}

/** Earth under the feet: long lines, closer together near the walker. */
function ground(hand: Hand): void {
  const { plate, s, weight } = hand;
  const rows: readonly (readonly [number, number, number])[] = [[0.12, -1.9, 3.7], [0.36, 1.2, 4.1], [0.56, -0.9, 3.0], [0.8, 0.5, 2.4], [1.02, -0.4, 1.3]];
  rows.forEach(([y, from, to], row) => {
    plate.cut(Array.from({ length: 17 }, (_, index) => {
      const x = lerp(from, to, index / 16);
      return [x * s, (y + 0.035 * Math.sin(x * 2.6 + row * 1.7)) * s] as Pt;
    }), weight * (row ? 0.7 : 1), row ? 'shade' : 'line');
  });
  for (const [x, y] of [[2.86, 0.2], [3.3, 0.42], [-2.1, 0.0]] as const) {
    for (let blade = 0; blade < 5; blade += 1) plate.cut(curve(scaled([[x + blade * 0.09, y], [x + blade * 0.1 + (blade - 2) * 0.05, y - 0.24], [x + blade * 0.1 + (blade - 2) * 0.16, y - 0.42 + Math.abs(blade - 2) * 0.07]], s)), weight * 0.7);
  }
}

function lantern(hand: Hand): void {
  const { plate, s, weight } = hand;
  const on = (points: readonly Pt[]): Pt[] => scaled(points.map(([x, y]) => [x + LAMP[0], y + LAMP[1]] as Pt), s);
  /* rays that end in the dark: the lit circle is small */
  for (let ray = 0; ray < 22; ray += 1) {
    const angle = (ray / 22) * TAU + 0.07;
    if (angle > 4.2 && angle < 5.3) continue;
    const from = 1.02;
    const to = ray % 2 ? 1.36 : 1.72;
    plate.cut(on([[Math.cos(angle) * from, Math.sin(angle) * from + 0.05], [Math.cos(angle) * to, Math.sin(angle) * to + 0.05]]), (t) => weight * 1.1 * (1 - 0.75 * t));
  }
  plate.cut(curve(on([[-0.34, -0.62], [-0.3, -0.98], [0, -1.16], [0.3, -0.98], [0.34, -0.62]])), () => weight * 1.1);
  const roof = curve(on([[-0.6, -0.42], [-0.34, -0.7], [-0.13, -0.92], [0.13, -0.92], [0.34, -0.7], [0.6, -0.42]]), false, 5);
  plate.form(roof, weight, weight * 1.6);
  plate.hatch(roof, 1.35, 1.9, weight * 0.65, { tone: (x) => 0.4 + (x / s - LAMP[0]) });
  const box = on([[-0.5, -0.42], [-0.42, 0.54], [0.42, 0.54], [0.5, -0.42]]);
  const sides = box.flatMap((point, index) => Array.from({ length: 4 }, (_, part) => [lerp(point[0], box[(index + 1) % 4][0], part / 4), lerp(point[1], box[(index + 1) % 4][1], part / 4)] as Pt));
  plate.form(sides, weight * 1.1, weight * 1.7);
  for (const side of [-1, 1]) plate.cut(on([[side * 0.19, -0.4], [side * 0.16, 0.52]]), () => weight * 0.7, 'shade');
  const flame = curve(on([[0.04, -0.3], [-0.05, -0.02], [0, 0.2], [0, 0.36]]));
  plate.cut(flame, (t) => s * 0.3 * Math.sin(Math.PI * clamp(t * 0.86 + 0.02)) ** 1.3 + 0.4);
  plate.form(on([[-0.54, 0.54], [0.54, 0.54], [0.46, 0.72], [-0.46, 0.72]]), weight, weight * 1.5);
}

/** A bare calf and a shoe under the hem, bent at the knee. */
function stride(hand: Hand, joints: readonly Pt[], lift: number): void {
  const { plate, s, weight } = hand;
  const end = joints[joints.length - 1];
  const before = joints[joints.length - 2];
  const turn = Math.atan2(end[0] - before[0], end[1] - before[1]);
  const shin = new Body(scaled(joints, s), profile([0.36, 0.34, 0.3, 0.32, 0.27, 0.17, 0.15].map((value) => value * s)), undefined, 30);
  const shape = curve(place(scaled([[-0.24, -0.24], [0.02, -0.3], [0.26, -0.14], [0.62, 0.02], [0.72, 0.16], [0.62, 0.22], [0.1, 0.22], [-0.24, 0.2], [-0.31, 0]], s), end[0] * s, end[1] * s, 1, 1, lift), true, 6);
  const outline = shin.outline(0, 1, 26);
  plate.cover(outline);
  plate.round(shin, 2.5, weight * 0.6, { bulge: 0.35, lift: 0.06 });
  plate.rails(shin, 0, 1, weight * 0.9, weight * 1.7);
  plate.form(shape, weight, weight * 1.8);
  plate.hatch(shape, 0.3 + lift - turn * 0.2, 2.1, weight * 0.65, { tone: (x, y) => 0.45 + (x / s - end[0]) * 0.5 + (y / s - end[1]) * 0.8 });
}

export function walker(size: number, weight: number): Plate {
  const plate = new Plate();
  const hand: Hand = { plate, s: size / 7.6, weight };
  const { s } = hand;
  shadow(hand);
  ground(hand);
  /* the cloak blows back from the shoulders */
  cloth(hand, [[-0.1, -6.35], [-0.95, -5.5], [-1.9, -4.2], [-2.55, -2.9], [-3.2, -2.05]], [[0.5, -6.3], [0.2, -5], [-0.2, -3.4], [-0.75, -1.9], [-1.3, -0.95]], { folds: 7, seed: 31, hem: 0.16, dark: 0.2, start: [0.02, 0.3], sway: 0.07 });
  /* the leg behind pushes off, the leg before reaches out */
  stride(hand, [[-0.1, -3.3], [-0.5, -1.9], [-1.32, -0.48]], 0.72);
  stride(hand, [[0.36, -3.3], [0.98, -1.9], [1.38, -0.24]], -0.06);
  /* the far arm holds the light up */
  arm(hand, [[0.7, -5.78], [1.62, -5.02], [2.72, -5.92]], { fist: true, wide: 1.02 });
  cloth(hand, [[-0.12, -6.3], [-0.62, -5.86], [-0.66, -4.9], [-0.56, -4.1], [-0.92, -2.9], [-1.24, -1.72]], [[0.66, -6.3], [1.04, -5.9], [1.02, -4.9], [0.88, -4.1], [1.3, -2.9], [1.62, -1.6]], { folds: 7, seed: 12, hem: 0.1, start: [0.34, 0.55], sway: 0.06 });
  const waist = curve(scaled([[-0.6, -4.24], [0.16, -4.06], [0.92, -4.2]], s));
  plate.cover([...waist, ...waist.map(([x, y]) => [x, y + 0.2 * s] as Pt).reverse()]);
  plate.cut(waist, weight * 1.1);
  plate.cut(waist.map(([x, y]) => [x, y + 0.2 * s] as Pt), weight * 1.4);
  plate.cut(curve(scaled([[0.5, -4.08], [0.62, -3.5], [0.56, -2.9]], s)), weight * 1.2);
  plate.cut(curve(scaled([[0.44, -4.08], [0.44, -3.6], [0.32, -3.16]], s)), weight * 1);
  /* the staff in the near hand */
  const staff = new Body(scaled([[0.28, -5.7], [0.62, -3.6], [0.94, -1.6], [1.2, 0.36]], s), profile([0.085, 0.075, 0.07, 0.06].map((value) => value * s)), undefined, 40);
  const pole = staff.outline(0, 1, 40);
  plate.cover(ellipse(0.26 * s, -5.74 * s, 0.16 * s, 0.16 * s));
  plate.form(pole, weight * 0.9, weight * 1.5);
  plate.round(staff, 3.2, weight * 0.55, { bulge: 0.6, lift: 0.1 });
  plate.form(ellipse(0.26 * s, -5.76 * s, 0.14 * s, 0.14 * s, 0, 0, TAU, 14).slice(0, -1), weight * 0.9, weight * 1.4);
  arm(hand, [[-0.36, -5.8], [-0.78, -4.6], [0.46, -4.42]], { fist: true, wide: 1.12 });
  /* a short cape over the shoulders, and the hood */
  cloth(hand, [[0.02, -6.55], [-0.62, -6.1], [-0.94, -5.42], [-0.98, -5.02]], [[0.6, -6.55], [1.06, -6.16], [1.22, -5.66], [1.2, -5.3]], { folds: 6, seed: 5, hem: 0.09, start: [0.05, 0.4], dark: 0.05 });
  head(hand, { x: 0.36, y: -6.28, look: 1, wear: 'hood', turn: 0.12 });
  lantern(hand);
  return plate;
}

