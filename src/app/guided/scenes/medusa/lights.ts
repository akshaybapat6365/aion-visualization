/*
 * Everything that burns or shines in this scene. All of it is made of lines:
 * flames are nested tongues, light is a sheaf of straight strokes.
 */

import { BLACK, DEG, GOLD, GRAY, INK, TAU, between, chance, curve, mix, piece, reversed, smooth } from './ink';
import type { Dot, Ink, Line, Pen } from './ink';
import { outlineAt } from './creature';

/**
 * One flame, 1 high, standing on 0, 0 and burning upwards: a body with a swung
 * tip and two smaller tongues. The curves meet at the tips, so that these stay sharp.
 */
const FLAME: readonly (readonly Dot[])[] = [
  [[0, 0], [-0.17, 0.035], [-0.27, 0.16], [-0.265, 0.3], [-0.235, 0.44], [-0.32, 0.63]],
  [[-0.32, 0.63], [-0.2, 0.56], [-0.135, 0.46]],
  [[-0.135, 0.46], [-0.155, 0.62], [-0.09, 0.78], [0.035, 1]],
  [[0.035, 1], [0.025, 0.84], [0.115, 0.7], [0.12, 0.53]],
  [[0.12, 0.53], [0.21, 0.61], [0.235, 0.79]],
  [[0.235, 0.79], [0.31, 0.62], [0.255, 0.46], [0.295, 0.27], [0.215, 0.09], [0.1, 0.012], [0, 0]],
];

interface Fire {
  x: number;
  y: number;
  /** Direction in which the flame burns; 0 is right, 90 degrees is up. */
  angle: number;
  length: number;
  /** Width against the form above. A negative width turns the form over. */
  wide: number;
  phase: number;
  /** How far its spine swings from side to side. */
  swing: number;
}

function drawFire(ink: Ink, fire: Fire, color: string, weight: number, small: boolean, time: number, alpha = 1): void {
  const { x, y, angle, length, wide, phase, swing } = fire;
  const cos = Math.cos(angle);
  const sin = -Math.sin(angle);
  const parts = small ? 4 : 6;
  /* nested contours: each smaller flame stands a little higher in the larger one */
  const nested = (share: number): Line[] =>
    FLAME.map((side) => {
      const line = curve(
        side.map(([a, b]) => {
          const up = 0.09 * (1 - share) + b * mix(0.95, 1, share) * share;
          const lean = swing * up * Math.sin(up * 5.4 - time * 2.1 + phase) + 0.02 * up * Math.sin(time * 3.3 + phase * 2);
          return [(a * share + lean) * wide * length, up * length] as Dot;
        }),
        parts,
      );
      for (let i = 0; i < line.length; i += 2) {
        const [across, up] = [line[i], line[i + 1]];
        line[i] = x + cos * up - sin * across;
        line[i + 1] = y + sin * up + cos * across;
      }
      return line;
    });
  const outer = nested(1);
  ink.area(outer.flat(), BLACK, 0.97);
  for (const share of small ? [0.66, 0.36] : [0.78, 0.55, 0.32]) {
    for (const line of nested(share)) ink.line(line, mix(0.75, 1, share) * weight, color, 0.85 * alpha, 'none');
  }
  outer.forEach((line, index) => ink.line(line, (index > 2 ? 1.9 : 1.2) * weight, color, alpha, 'none'));
}

/** A small calm flame that stands on the point x, y. */
export function drawFlame(ink: Ink, x: number, y: number, height: number, color: string, weight: number, small: boolean, time: number): void {
  drawFire(ink, { x, y, angle: 90 * DEG, length: height, wide: 1.06, phase: 0.6, swing: 0.06 }, color, weight, small, time);
}

/** Short fine rays all around the bell: the creature begins to shine. */
export function drawShine(pen: Pen, x: number, y: number, r: number, amount: number, weight: number, small: boolean): void {
  if (amount <= 0.01) return;
  const count = small ? 60 : 108;
  const next = chance(3);
  for (let i = 0; i < count; i += 1) {
    const chanceOfLength = next();
    const angle = mix(-3, 186, (i + 0.5) / count) * DEG;
    const order = i % 4 === 0 ? 1 : i % 2 === 0 ? 0.62 : 0.4;
    const from = outlineAt(angle) * 1.09;
    const long = 0.44 * order * (0.86 + 0.28 * chanceOfLength);
    const grown = smooth(0, 1, amount * 1.6 - 0.6 * chanceOfLength);
    if (grown <= 0) continue;
    const to = from + long * grown;
    const cos = Math.cos(angle) * r;
    const sin = -Math.sin(angle) * r;
    pen.line([x + cos * from, y + sin * from, x + (cos * (from + to)) / 2, y + (sin * (from + to)) / 2, x + cos * to, y + sin * to], (order === 1 ? 1.5 : 1) * weight, GOLD, 0.98, 'out');
  }
}

/** The bright half: sheaves of straight rays that fan out from the center over the upper half. */
export function drawGlory(pen: Pen, x: number, y: number, r: number, reach: (angle: number) => number, amount: number, weight: number, small: boolean): void {
  if (amount <= 0.01) return;
  const sheaves = small ? 23 : 31;
  const strands = small ? [-0.66, 0, 0.66] : [-1, -0.5, 0, 0.5, 1];
  for (let i = 0; i < sheaves; i += 1) {
    const middle = mix(5, 175, i / (sheaves - 1));
    const long = i % 2 === 0;
    const far = reach(middle * DEG) * (long ? 1 : 0.76) * amount;
    const spread = (170 / (sheaves - 1)) * 0.46;
    for (const strand of strands) {
      const angle = (middle + strand * spread) * DEG;
      const cos = Math.cos(angle);
      const sin = -Math.sin(angle);
      const edge = outlineAt(angle) * r * 1.05;
      const end = far * (1 - 0.2 * Math.abs(strand) ** 1.4);
      if (strand === 0) {
        const inner = Math.min(end, edge);
        pen.line([x, y, x + cos * inner, y + sin * inner], (long ? 1.2 : 0.8) * weight, GOLD, long ? 0.98 : 0.7, 'none');
      }
      if (end <= edge) continue;
      pen.line([x + cos * edge, y + sin * edge, x + (cos * (edge + end)) / 2, y + (sin * (edge + end)) / 2, x + cos * end, y + sin * end], (strand === 0 ? 1.7 : 1) * weight, GOLD, 1, 'out');
    }
  }
}

/* Paired edges of each sweep of fire, in the side view of the bell. Short
 * forks go down first. The longer tongues cover their roots, leaving a cut
 * of black between the points. Each pair ends in a single sharp tip. */
const TONGUES: readonly (readonly [Dot[], Dot[]])[] = [
  [
    [[-24, 32], [-68, 62], [-137, 63], [-185, 96], [-223, 102]],
    [[-24, 32], [-54, 86], [-124, 93], [-175, 116], [-223, 102]],
  ],
  [
    [[0, 0], [-34, 40], [-98, 70], [-158, 106], [-176, 155], [-199, 174]],
    [[0, 0], [-12, 58], [-48, 99], [-116, 114], [-148, 150], [-199, 174]],
  ],
  [
    [[22, 29], [44, 66], [122, 100], [190, 110], [219, 145]],
    [[22, 29], [76, 58], [154, 69], [204, 94], [219, 145]],
  ],
  [
    [[0, 0], [20, 70], [48, 100], [116, 125], [133, 177], [178, 203]],
    [[0, 0], [43, 43], [117, 74], [165, 124], [159, 170], [178, 203]],
  ],
  [
    [[-2, 42], [-66, 90], [-120, 128], [-115, 172], [-132, 201]],
    [[-2, 42], [-22, 106], [-80, 134], [-93, 174], [-132, 201]],
  ],
  [
    [[0, 0], [-26, 60], [-80, 108], [-94, 151], [-81, 208], [-106, 254]],
    [[0, 0], [15, 66], [-28, 117], [-34, 157], [-57, 225], [-106, 254]],
  ],
  [
    [[13, 46], [26, 94], [55, 126], [102, 196], [142, 224]],
    [[13, 46], [46, 82], [108, 127], [122, 192], [142, 224]],
  ],
  [
    [[0, 0], [-10, 60], [3, 125], [42, 172], [42, 216], [85, 259]],
    [[0, 0], [29, 60], [82, 110], [90, 166], [67, 221], [85, 259]],
  ],
  [
    [[-6, 89], [-44, 134], [-57, 168], [-41, 195], [-42, 224]],
    [[-6, 89], [-13, 134], [-11, 166], [-18, 195], [-42, 224]],
  ],
  [
    [[0, 0], [-14, 71], [-41, 125], [-33, 174], [3, 221], [-18, 273]],
    [[0, 0], [24, 70], [15, 115], [34, 163], [29, 229], [-18, 273]],
  ],
];

/** A single downward fire. The hatching follows the folds all the way out. */
export function drawHell(pen: Pen, x: number, y: number, r: number, amount: number, weight: number, small: boolean, time: number): void {
  if (amount <= 0.01) return;
  const scale = (r / 136) * amount;
  const edge = (points: Dot[]): Line => curve(points.map(([u, v]) => {
    const curl = 9 * (v / 270) ** 1.5 * Math.sin(0.044 * v - time * 1.9 + u * 0.026);
    return [x + scale * (u + curl), y + scale * v] as Dot;
  }), small ? 5 : 9);
  for (const [left, right] of TONGUES) {
    const a = edge(left);
    const b = edge(right);
    const main = left[0][1] === 0;
    pen.area([...a, ...reversed(b)], BLACK);
    const count = (small ? 6 : 12) * (main ? 1 : 0.5);
    for (let i = 1; i < count; i += 1) {
      const t = i / count;
      const inset = 0.2 * Math.sin(t * Math.PI);
      const line = between(a, b, t < 0.5 ? t * 0.72 : t * 1.28 - 0.28);
      pen.line(piece(line, inset, 1 - inset), (i === 1 ? 1.3 : 0.9) * weight, GRAY, 0.86, 'both');
    }
    pen.line(a, (main ? 1.65 : 1.2) * weight, INK, main ? 0.94 : 0.75, 'none');
    pen.line(b, 1.25 * weight, GRAY, 1, 'none');
    if (main) {
      /* A split flame inside the fold. Each point turns back sharply on
       * itself before the next lick goes farther down. */
      const at = (t: number, across: number): Dot => {
        const i = 2 * Math.round(t * (a.length / 2 - 1));
        return [mix(a[i], b[i], across), mix(a[i + 1], b[i + 1], across)];
      };
      const fork = [
        curve([at(0.25, 0.49), at(0.45, 0.2), at(0.6, 0.28), at(0.73, 0.15)], 5),
        curve([at(0.73, 0.15), at(0.66, 0.37), at(0.55, 0.42)], 5),
        curve([at(0.55, 0.42), at(0.68, 0.54), at(0.8, 0.46), at(0.91, 0.6)], 5),
        curve([at(0.91, 0.6), at(0.8, 0.64), at(0.62, 0.81), at(0.47, 0.64), at(0.25, 0.49)], 5),
      ].flat();
      pen.area(fork, BLACK, 0.96);
      pen.line(fork, 1.05 * weight, INK, 0.81, 'none');
    }
  }
}

/** Half a sun on the horizon, ruled with level lines. */
export function drawSun(pen: Pen, x: number, horizon: number, r: number, height: number, rays: number, color: string, weight: number, small: boolean): void {
  const middle = horizon + r * (1 - height);
  const half: Line = [];
  const top = Math.asin(Math.min(1, (middle - horizon) / r));
  for (let i = 0; i <= 36; i += 1) {
    const angle = mix(top, Math.PI - top, i / 36);
    half.push(x + Math.cos(angle) * r, middle - Math.sin(angle) * r);
  }
  pen.area(half, BLACK, 1);
  pen.inside(half, () => {
    for (let y = horizon; y > middle - r; y -= small ? 2.6 : 3.4) pen.line([x - r, y, x + r, y], 0.85 * weight, color, 0.85, 'none');
  });
  pen.line(half, 1.6 * weight, color, 1, 'none');
  if (rays <= 0) return;
  const count = small ? 22 : 34;
  for (let i = 0; i < count; i += 1) {
    const angle = ((i + 0.5) / count) * Math.PI;
    const long = (i % 2 ? 0.55 : 1) * rays;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const y0 = middle - sin * r * 1.16;
    if (y0 > horizon - 1) continue;
    pen.line([x + cos * r * 1.16, y0, x + cos * r * (1.16 + long / 2), middle - sin * r * (1.16 + long / 2), x + cos * r * (1.16 + long), middle - sin * r * (1.16 + long)], 1.4 * weight, color, 1, 'out');
  }
}

/** A star of eight points, the four long ones divided into a bright and a dark half like on a sea chart. */
export function drawStar(ink: Ink, x: number, y: number, r: number, color: string, weight: number): void {
  for (const [offset, long] of [
    [Math.PI / 4, 0.76],
    [0, 1],
  ] as const) {
    for (let i = 0; i < 4; i += 1) {
      const angle = offset + (i * TAU) / 4;
      const tip = [x + Math.cos(angle) * r * long, y + Math.sin(angle) * r * long];
      const flank = (side: number): Line => [x + Math.cos(angle + side * Math.PI / 4) * r * 0.32, y + Math.sin(angle + side * Math.PI / 4) * r * 0.32];
      ink.line([...flank(-1), ...tip, ...flank(1)], 4 * weight, BLACK, 1, 'none');
      for (const side of [-1, 1]) {
        const edge = flank(side);
        const half = [x, y, tip[0], tip[1], edge[0], edge[1]];
        ink.area(half, side > 0 ? color : BLACK);
        ink.line([...half, x, y], 0.8 * weight, color === BLACK ? INK : color, 1, 'none');
      }
    }
  }
}
