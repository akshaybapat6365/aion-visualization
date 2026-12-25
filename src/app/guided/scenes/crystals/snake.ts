/* The serpent: coiled round the lowest point, and later as the ring that bites its own tail. */

import { Body, Plate, TAU, clamp, curve, ellipse, lerp, place, profile, smooth } from './engrave';
import type { Pt } from './engrave';

/** Skin of a snake: rows of scales on the back, broad plates on the belly. Belly side is v = 1. */
function skin(plate: Plate, body: Body, size: number, weight: number, from = 0, to = 1, belly = 0.5): void {
  const pace = (size * 0.86) / body.length;
  const columns = Math.floor((to - from) / pace);
  const widest = Math.max(...[0.2, 0.35, 0.5, 0.65, 0.8].map((u) => body.width(u, 1)));
  const rows = Math.max(2, Math.round((widest * 2.1) / size));
  for (let column = 0; column <= columns; column += 1) {
    const u = from + column * pace;
    const wide = body.width(u, 1);
    if (wide < size * 0.32) continue;
    for (let row = 0; row <= rows; row += 1) {
      const v = -1 + ((row + (column % 2 ? 0.5 : 0)) / rows) * (1 + belly);
      if (v > belly) continue;
      const half = (1 + belly) / rows / 2;
      const dark = body.shade(u, v);
      const arc: Pt[] = [];
      for (let part = 0; part <= 4; part += 1) {
        const k = -1 + part / 2;
        arc.push(body.at(u + pace * 1.05 * (1 - k * k), clamp(v + k * half, -0.99, belly)));
      }
      plate.cut(arc, weight * lerp(0.62, 1.25, smooth(0.1, 0.8, dark)));
      if (dark > 0.45 && size > 5) plate.cut([body.at(u + pace * 0.1, clamp(v, -0.96, 1)), body.at(u + pace * 0.75, clamp(v, -0.96, 1))], weight * 0.6, 'shade');
    }
    if (column % 2 === 0) plate.cut([body.at(u, belly), body.at(u + pace * 0.5, (belly + 1) / 2), body.at(u + pace * 0.2, 0.98)], weight * 0.85, 'shade');
  }
  plate.cut(body.edge(belly, from, to, 120), () => weight * 0.7);
}

/**
 * The head from the side, looking to the right, with the neck at the origin.
 * `h` is half the width of the neck; `gape` opens the jaws.
 */
export function snakeHead(h: number, weight: number, gape: number, tongue: boolean): Plate {
  const plate = new Plate();
  const jaw = (points: readonly Pt[], turn: number): Pt[] => place(points.map(([x, y]) => [x * h, y * h] as Pt), 1.5 * h, 0.25 * h, 1, 1, turn);
  const lower = jaw(curve([[-1.9, 0.75], [-0.6, 1.0], [0.8, 0.95], [2.2, 0.66], [3.05, 0.3], [2.9, 0.08], [1.6, 0.2], [0, 0.02], [-1.8, -0.4]], true, 6), gape * 0.55);
  plate.form(lower, weight * 0.9, weight * 1.9);
  plate.hatch(lower, 0.1, Math.max(2, h * 0.2), weight * 0.6, { tone: (_x, y) => 0.15 + y / (1.6 * h) });
  if (tongue) {
    const fork = (way: number): Pt[] => curve(([[1.8, 0.2], [3.6, 0.1], [4.6, 0.16], [5.6, way]] as Pt[]).map(([x, y]) => [x * h, y * h] as Pt));
    plate.cut(fork(-0.5), (t) => weight * (1.7 - t));
    plate.cut(fork(0.7), (t) => weight * (1.7 - t));
  }
  const upper = jaw(curve([[-2.0, -1.24], [-0.9, -1.55], [0.2, -1.66], [1.2, -1.36], [2.4, -0.92], [3.3, -0.5], [3.45, -0.12], [2.9, 0.06], [1.5, -0.02], [0, 0.04], [-1.0, 0.5], [-2.0, 0.6]], true, 6), -gape * 0.45);
  plate.form(upper, weight * 0.9, weight * 1.9);
  /* plates on the crown, the line of the lip, nostril and eye */
  const on = (points: readonly Pt[]): Pt[] => jaw(points, -gape * 0.45);
  plate.hatch(upper, 0.5, Math.max(2, h * 0.2), weight * 0.55, { tone: (x, y) => 0.08 + (y + 0.6 * h) / (1.8 * h) - x / (14 * h) });
  plate.cut(on(curve([[3.2, -0.24], [2.0, -0.32], [0.6, -0.34], [-0.6, 0.0]])), weight * 0.9);
  for (const x of [-1.5, -0.8, -0.1]) plate.cut(on(curve([[x, -1.36], [x + 0.35, -1.05], [x + 0.1, -0.7]])), weight * 0.8, 'shade');
  plate.cut(on(curve([[-0.2, -1.36], [0.6, -1.34], [1.5, -0.98]])), weight * 1.1);
  const [eye] = on([[0.75, -0.84]]);
  const ball = Math.max(1.3, h * 0.27);
  plate.cover(ellipse(eye[0], eye[1], ball * 1.4, ball * 1.4));
  plate.contour(ellipse(eye[0], eye[1], ball * 1.25, ball * 1.15).slice(0, -1), weight * 0.8, weight * 1.3);
  plate.cut([[eye[0], eye[1] - ball * 0.6], [eye[0], eye[1] + ball * 0.6]], () => ball * 0.55);
  const [nose] = on([[2.75, -0.48]]);
  plate.cut(ellipse(nose[0], nose[1], h * 0.05, h * 0.05, 0, 0, TAU, 8), () => Math.max(0.8, h * 0.1));
  return plate;
}

export interface Ring {
  radius: number;
  /** Half the thickness of the body. */
  half: number;
  body: Plate;
  head: Plate;
  /** Angle of the neck, clockwise from the top. */
  neck: number;
}

/** Angle clockwise from the top. */
export const onRing = (angle: number, r: number): Pt => [Math.sin(angle) * r, -Math.cos(angle) * r];

/** The snake that lies in a circle round the origin: tail at the top, then down on the right and up on the left. */
export function uroboros(radius: number, half: number, weight: number, scale: number): Ring {
  const reach = (half * 3.3) / radius;
  const neck = TAU - reach;
  const from = (half * 0.5) / radius;
  const stations = 300;
  const course = Array.from({ length: 121 }, (_, index) => onRing(lerp(from, neck, index / 120), radius));
  const thick = profile([0.16, 0.42, 0.62, 0.78, 0.9, 0.98, 1, 1, 1, 1, 1, 1, 0.98, 0.95, 0.9, 0.84, 0.86]);
  const body = new Body(course, (u) => thick(u) * half, undefined, stations);
  const plate = new Plate();
  const outline = body.outline(0, 1, 240);
  plate.cover(outline);
  skin(plate, body, scale, weight * 0.8);
  plate.cut(body.edge(-1, 0, 1, 260), () => weight * 1.2);
  plate.cut(body.edge(1, 0, 1, 260), () => weight * 1.7);
  return { radius, half, body: plate, head: snakeHead(half * 0.92, weight, 0.34, false), neck };
}

/**
 * The serpent wound round the point where two crystals meet. The parts behind
 * the point and those in front of it lie on separate plates.
 */
export function coiled(size: number, weight: number, scale: number): { back: Plate; front: Plate } {
  const back = new Plate();
  const front = new Plate();
  const half = size * 0.074;
  const part = (plate: Plate, points: readonly Pt[], widths: readonly number[], open = false): Body => {
    const body = new Body(points.map(([x, y]) => [x * size, y * size] as Pt), profile(widths.map((w) => w * half)), undefined, 60);
    plate.cover(body.outline(0, 1, 40));
    skin(plate, body, scale, weight * 0.85);
    plate.cut(body.edge(-1, 0, 1, 44), () => weight * 1.1);
    plate.cut(body.edge(1, 0, 1, 44), () => weight * 1.8);
    if (open) plate.cut([body.at(0, -1), body.at(0, 1)], () => weight);
    return body;
  };
  part(back, [[0.5, 0.18], [0.43, 0.07], [0.2, 0.02], [-0.16, 0.02], [-0.42, 0.06], [-0.5, 0.13]], [1, 1, 1]);
  part(back, [[0.46, -0.02], [0.38, -0.12], [0.16, -0.16], [-0.16, -0.16], [-0.36, -0.11], [-0.43, -0.03]], [1, 1, 1]);
  part(front, [[-0.74, 0.5], [-0.62, 0.36], [-0.42, 0.32], [-0.14, 0.38], [0.2, 0.35], [0.44, 0.27], [0.5, 0.16]], [0.06, 0.32, 0.58, 0.82, 0.97, 1, 1]);
  part(front, [[-0.5, 0.11], [-0.42, 0.18], [-0.16, 0.22], [0.16, 0.2], [0.4, 0.12], [0.46, -0.0]], [1, 1, 1]);
  const neck = part(front, [[-0.43, -0.05], [-0.32, 0.04], [-0.04, 0.06], [0.28, 0.02], [0.46, -0.12], [0.4, -0.31], [0.18, -0.4], [0.02, -0.5], [0.03, -0.66]], [1, 1, 1, 1, 0.98, 0.92, 0.84, 0.78, 0.8]);
  const [x, y] = neck.at(1, 0);
  const head = snakeHead(half * 0.92, weight, 0.05, true);
  front.add(head, x + half * 0.3, y - half * 0.1, -1, 1, 0.5);
  return { back, front };
}
