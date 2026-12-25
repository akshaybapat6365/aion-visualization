/* Small people on the medals: bright skin with a few dark strokes that make it round, and faces from the side. */

import { Body, Plate, curve, profile, resample } from '../aion/engrave';
import type { Pt } from '../aion/engrave';

/** Lays the points of a figure onto the medal. */
export type Put = (points: readonly Pt[]) => Pt[];

/** A dark stroke along a limb: where it begins, where it ends, and how far it lies from the middle. */
type Muscle = readonly [from: number, to: number, v: number];

/** An arm, a leg or a neck. The widths are parts of the size `s` of the figure. */
export function skin(plate: Plate, w: number, put: Put, s: number, points: readonly Pt[], widths: readonly number[], muscles: readonly Muscle[] = []): void {
  const spine = resample(curve(put(points), false, 8), 22);
  const half = profile(widths);
  plate.cut(spine, (t) => 2 * half(t) * s + 3.2 * w, 'gap');
  plate.cut(spine, (t) => 2 * half(t) * s, 'line');
  const body = new Body(spine, (t) => half(t) * s, undefined, 22);
  for (const [from, to, v] of muscles) plate.cut(body.edge(v, from, to, 9), w * 1.1, 'gap');
}

/** A leg from the hip to the toes. `bend` turns the foot against the shin: 0 for a foot that is stretched. */
export function leg(plate: Plate, w: number, put: Put, s: number, hip: Pt, knee: Pt, ankle: Pt, bend = 0): void {
  const between = (a: Pt, b: Pt, t: number, up: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + up];
  skin(plate, w, put, s, [hip, between(hip, knee, 0.5, 0.015), knee], [0.088, 0.086, 0.074, 0.058], [[0.3, 0.95, 0.4]]);
  skin(plate, w, put, s, [knee, between(knee, ankle, 0.45, 0.02), ankle], [0.056, 0.064, 0.05, 0.028], [[0.1, 0.7, 0.42]]);
  const way = Math.atan2(ankle[1] - knee[1], ankle[0] - knee[0]) + bend;
  const toward = (far: number, up: number): Pt => [ankle[0] + Math.cos(way) * far - Math.sin(way) * up, ankle[1] + Math.sin(way) * far + Math.cos(way) * up];
  skin(plate, w, put, s, [toward(-0.012, 0.012), toward(0.05, -0.004), toward(0.12, -0.03), toward(0.185, -0.036)], [0.03, 0.042, 0.032, 0.03, 0.012]);
}

/** A face from the side that cries out. It looks along x, its middle is 0,0 and it is about 2 high. */
export function face(plate: Plate, w: number, look: Put): void {
  const shape = look(curve([[-0.3, -0.98], [0.3, -0.92], [0.66, -0.62], [0.72, -0.3], [0.68, -0.14], [0.86, 0.06], [1.0, 0.22], [0.76, 0.3], [0.8, 0.42], [0.56, 0.5], [0.72, 0.74], [0.68, 0.98], [0.36, 1.06], [-0.06, 0.78], [-0.36, 0.42], [-0.6, -0.1], [-0.58, -0.66]], true, 4));
  plate.halo(shape, w * 1.6);
  plate.hatch(shape, 0.5, w * 0.8, w * 1.15, { ink: 'line' });
  plate.contour(shape, w * 0.8, w * 1.2);
  plate.cut(look([[0.28, -0.2], [0.44, -0.1], [0.62, -0.16]]), w * 2, 'gap');
  plate.cut(look([[0.2, -0.36], [0.46, -0.42], [0.68, -0.32]]), w * 1.3, 'gap');
  plate.cut(look([[0.26, 0.52], [0.5, 0.5], [0.78, 0.54]]), (t) => (0.8 + 1.5 * t) * w, 'gap');
  plate.cut(look([[0.08, 0.1], [0.16, 0.42], [0.1, 0.74]]), w * 1.1, 'gap');
}
