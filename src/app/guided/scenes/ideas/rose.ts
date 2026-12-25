/*
 * The constellation in the middle of the sky: a flower that has opened. Three
 * rows of eight petals stand round one empty place, where the brightest star is.
 */

import { Body, TAU, curve, ellipse, lerp, smooth } from '../aion/engrave';
import type { Pt } from '../aion/engrave';
import { strands } from '../aion/burin';
import type { Burin } from '../aion/burin';

export const ROSE = 284;

interface Row {
  from: number;
  to: number;
  half: number;
  turn: number;
  lines: number;
}

/** Breadth of a petal along its length: a narrow foot, a full middle, a round tip. */
const bloom = (u: number): number => (u < 0.6 ? lerp(0.3, 1, smooth(-0.12, 0.6, u)) : Math.sqrt(Math.max(0, 1 - ((u - 0.6) / 0.4) ** 2)));

/** The line round a petal, `part` of the way out from its middle line. */
function petalLine(body: Body, part: number): Pt[] {
  const side = (v: number): Pt[] => Array.from({ length: 34 }, (_, index) => {
    const t = index / 33;
    const u = Math.sin((t * Math.PI) / 2) ** 1.1 * lerp(0.86, 1, part);
    return body.at(u, v * part);
  });
  return [...side(-1), ...side(1).reverse().slice(1)];
}

/** A petal opens from a narrow foot to a broad tip whose rim curls back. */
function petal({ plate, k, w }: Burin, angle: number, { from, to, half, lines }: Row, seed: number): void {
  const dir: Pt = [Math.sin(angle), -Math.cos(angle)];
  const at = (r: number): Pt => [dir[0] * r * k, dir[1] * r * k];
  const spine = [at(from), at(lerp(from, to, 0.5)), at(to)];
  const body = new Body(spine, (u) => bloom(u) * half * k, undefined, 64);
  const outline = petalLine(body, 1);
  plate.halo(outline, w * 0.9);
  /* the petal is hollow: dark at its foot, light where it bends outward */
  plate.round(body, Math.max(2, 2.2 * w), w * 0.6, { from: 0.02, to: 0.62, bulge: -0.5, tone: (u, v) => 0.9 - 1.3 * u + 0.3 * body.shade(u, v) });
  strands(plate, body, lines, w * 0.75, { from: 0.04, to: 0.78, seed, lift: 0.22 });
  /* the curled rim: a second line inside the first, and short cuts between them on the side in shadow */
  const rim = petalLine(body, 0.8);
  plate.cut(rim.slice(Math.round(rim.length * 0.2), Math.round(rim.length * 0.8)), w * 1.05);
  const count = Math.round((to - from) * 0.17);
  for (let mark = 0; mark <= count; mark += 1) {
    const spot = Math.round(lerp(0.24, 0.76, mark / count) * (outline.length - 1));
    const [ox, oy] = outline[spot];
    const [ix, iy] = rim[Math.min(rim.length - 1, spot)];
    const long = mark % 2 ? 0.75 : 0.45;
    plate.cut([[ix, iy], [lerp(ix, ox, long), lerp(iy, oy, long)]], w * 0.65, 'shade');
  }
  plate.contour(outline, w * 0.9, w * 1.9);
}

/** The green leaf of the bud that shows between two petals. */
function sepal({ plate, k, w }: Burin, angle: number): void {
  const at = (r: number, side: number): Pt => {
    const turn = angle + side;
    return [Math.sin(turn) * r * k, -Math.cos(turn) * r * k];
  };
  const leaf = curve([at(212, -0.15), at(256, -0.085), at(286, -0.03), at(312, 0.012), at(284, 0.036), at(256, 0.085), at(212, 0.15)], false, 6);
  plate.form(leaf, w * 0.8, w * 1.6);
  plate.cut([at(216, 0), at(260, 0.004), at(303, 0.01)], w * 0.9);
  for (const side of [-1, 1]) for (let vein = 0; vein < 4; vein += 1) plate.cut([at(230 + vein * 15, 0), at(245 + vein * 14, side * (0.075 - vein * 0.015))], w * 0.55, 'shade');
}

export function rose(burin: Burin): void {
  const { plate, k, w } = burin;
  const rows: readonly Row[] = [
    { from: 104, to: ROSE, half: 91, turn: 0, lines: 14 },
    { from: 76, to: 212, half: 65, turn: 0.5, lines: 10 },
    { from: 48, to: 143, half: 43, turn: 0, lines: 7 },
  ];
  for (let index = 0; index < 8; index += 1) sepal(burin, ((index + 0.5) / 8) * TAU);
  rows.forEach((row, place) => {
    for (let index = 0; index < 8; index += 1) petal(burin, ((index + row.turn) / 8) * TAU, row, place * 8 + index + 1);
  });
  /* the seeds, and the free place among them */
  plate.form(ellipse(0, 0, 60 * k, 60 * k, 0, 0, TAU, 40).slice(0, -1), w, w * 1.7);
  for (const [r, count, size] of [[53, 22, 3.6], [45, 18, 2.8]] as const) {
    for (let seed = 0; seed < count; seed += 1) {
      const angle = ((seed + (r > 50 ? 0 : 0.5)) / count) * TAU;
      plate.cut(ellipse(Math.cos(angle) * r * k, Math.sin(angle) * r * k, size * k * 0.5, size * k * 0.5, 0, 0, TAU, 8), () => Math.max(0.8, size * k), r > 50 ? 'line' : 'shade');
    }
  }
}
