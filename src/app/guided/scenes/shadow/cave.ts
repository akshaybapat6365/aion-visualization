/*
 * The cave under the house. Worn steps lead down to a ledge; beyond it the rock
 * falls away into a hall that is much deeper than the house is high. One side of
 * the hall is filled by a shadow that belongs to nobody.
 */

import { EDGE, LEVEL } from './compose';
import type { Frame } from './compose';
import { Plate, chance, curve, lerp, smooth } from './engrave';
import type { Pt } from './engrave';
import { boulder, crack, field, icicle, rock } from './rock';

const spots = (frame: Frame, points: readonly Pt[]): Pt[] => points.map(([x, y]) => [x * frame.width, y * frame.height] as Pt);

/** The roof of the cave from left to right, rough where water has worked on it. */
export function vault(frame: Frame): Pt[] {
  const noise = field(5);
  const line = curve(spots(frame, [[-0.1, 1.0], [-0.055, 0.945], [0.02, 0.917], [0.13, 0.905], [0.27, 0.9], [0.4, 0.906], [0.5, 0.901], [0.62, 0.907], [0.74, 0.902], [0.8, 0.909], [0.86, 0.9], [1.12, 0.9]]), false, 14);
  return line.map(([x, y]) => [x, y + (noise((x / frame.height) * 22, 0.5) - 0.5) * 0.017 * frame.height] as Pt);
}

/** The edge of the ledge on which the steps end, from its break on the left to the right side of the house. */
export function ledge(frame: Frame): { top: Pt[]; face: Pt[] } {
  const noise = field(9);
  const rough = (points: Pt[], reach: number): Pt[] => points.map(([x, y]) => [x + (noise(3, (y / frame.height) * 26) - 0.5) * reach * frame.height, y + (noise((x / frame.height) * 24, 7) - 0.5) * reach * 0.6 * frame.height] as Pt);
  const top = rough(curve(spots(frame, [[0.5, 1.088], [0.535, 1.078], [0.62, 1.082], [0.74, 1.078], [0.88, 1.082], [1.12, 1.08]]), false, 10), 0.011);
  const face = rough(curve(spots(frame, [[0.5, 1.088], [0.515, 1.12], [0.548, 1.15], [0.55, 1.2], [0.585, 1.25], [0.592, 1.31]]), false, 9), 0.022);
  return { top, face };
}

/** Where the light in the cave comes from: down the worn steps on the right, and round the great shadow from nowhere. */
function toneOf(frame: Frame): (x: number, y: number) => number {
  const { width: w, height: h, dusk } = frame;
  return (x, y) => {
    const stair = 0.95 * Math.exp(-(((x - 0.84 * w) / (0.24 * w)) ** 2) - ((y - 0.95 * h) / (0.17 * h)) ** 2);
    const round = 0.95 * Math.exp(-(((x - 0.2 * w) / (0.34 * w)) ** 2) - ((y - 1.03 * h) / (0.26 * h)) ** 2);
    return dusk * (0.34 + stair + round);
  };
}

/** Where the free end of the ledge begins, as a share of the width. */
const BRINK = 0.665;

/** The trodden top of the ledge and its edge, in the places that are asked for. */
function rimOf(plate: Plate, frame: Frame, here: (x: number) => boolean): void {
  const { weight, narrow } = frame;
  const { top } = ledge(frame);
  for (let row = 0; row < (narrow ? 2 : 3); row += 1) plate.broken(70, (t) => {
    const [x, y] = top[Math.min(top.length - 1, Math.round(t * (top.length - 1)))];
    return [[x + 2, y - (row + 1) * (narrow ? 2 : 2.7)], here(x) ? 0.55 - 0.16 * row + 0.5 * Math.sin(t * 41 + row * 2) : -1];
  }, weight * 0.8);
  const part = top.map((point, index) => ({ point, t: index / (top.length - 1) })).filter(({ point }) => here(point[0]));
  plate.cut(part.map(({ point }) => point), (t) => weight * (1.5 + 0.5 * Math.sin(part[Math.round(t * (part.length - 1))].t * 50)));
}

/** The free end of the ledge, on which the dim woman stands. It goes when she steps down from it. */
export function brink(frame: Frame): Plate {
  const plate = new Plate();
  rimOf(plate, frame, (x) => x <= BRINK * frame.width + 1);
  plate.cut(ledge(frame).face, (t) => frame.weight * (1.9 - 0.9 * t));
  return plate;
}

export function cave(frame: Frame): Plate {
  const plate = new Plate();
  const { width: w, height: h, weight, narrow } = frame;
  const [x0, x1] = [EDGE.left * w, EDGE.right * w];
  const tone = toneOf(frame);
  const roof = vault(frame);
  const gap = narrow ? 2.35 : 2.9;
  plate.cover([[x0, LEVEL.rock * h], [x1, LEVEL.rock * h], [x1, EDGE.low * h], [x0, EDGE.low * h]]);
  /* the back of the hall */
  const rim = giant(frame).flat().filter((_, index) => index % 3 === 0);
  const [rimLeft, rimRight] = [Math.min(...rim.map(([x]) => x)) - 0.2 * h, Math.max(...rim.map(([x]) => x)) + 0.2 * h];
  const beside = (x: number, y: number): number => {
    if (x < rimLeft || x > rimRight) return 0;
    let least = Infinity;
    for (const point of rim) {
      const dx = point[0] - x;
      const dy = point[1] - y;
      const far = dx * dx + dy * dy;
      if (far < least) least = far;
    }
    return Math.exp(-least / (0.08 * h) ** 2);
  };
  rock(plate, [x0, 0.885 * h, x1, 1.33 * h], { gap, weight: weight * 1.5, size: 0.1 * h, seed: 31, lean: 0.1, tone: (x, y) => tone(x, y) * (1 - 0.5 * smooth(1.18, 1.36, y / h)), fill: beside });
  floorOf(plate, frame, tone);
  /* the ledge and the rock under it stand before the hall */
  const { top, face } = ledge(frame);
  const body = [...[...top].reverse(), ...face, [x1, 1.31 * h] as Pt];
  plate.cover(body);
  const left = (y: number): number => face.reduce((best, point) => (Math.abs(point[1] - y) < Math.abs(best[1] - y) ? point : best), face[0])[0];
  rock(plate, [0.49 * w, 1.084 * h, x1, 1.31 * h], { gap: gap * 1.04, weight: weight * 1.45, size: 0.085 * h, stretch: 1.5, seed: 47, lean: -0.05, tone: (x, y) => (x < left(y) + 1.5 ? -1 : 1.0 - 0.62 * smooth(1.09, 1.29, y / h) - 0.16 * smooth(0.62 * w, 1.02 * w, x)) });
  rimOf(plate, frame, (x) => x >= BRINK * w);
  steps(plate, frame);
  /* the rock over the hall, cut through */
  const above = LEVEL.rock * h;
  plate.cover([[x0, above], [x1, above], ...[...roof].reverse()]);
  const layers = narrow ? 5 : 8;
  const random = chance(83);
  for (let layer = 0; layer < layers; layer += 1) {
    const phase = random() * 9;
    plate.broken(200, (t) => {
      const x = lerp(x0, x1, t);
      const low = roof[Math.min(roof.length - 1, Math.max(0, roof.findIndex(([px]) => px >= x)))][1];
      return [[x, lerp(above + 1.5, low - 1, (layer + 0.45) / layers) + 0.5 * Math.sin(t * 50 + phase)], 0.3 + 0.42 * Math.sin(t * 61 + phase) * Math.sin(t * 23 + phase * 2) - [0.02, 0.3, 0.16, 0.36][layer % 4]];
    }, weight * 0.8);
  }
  shaft(plate, frame);
  plate.cut(roof.filter(([x]) => x < 0.83 * w), (t) => weight * (1.5 + 0.6 * Math.sin(t * 37) * Math.sin(t * 11)));
  plate.cut([[x0, above], [x1, above]], () => weight * 1.2);
  for (const [x, long, wide, bend] of [[0.012, 0.055, 0.02, 1], [0.045, 0.03, 0.014, 0], [0.415, 0.045, 0.018, -1], [0.44, 0.07, 0.022, 1], [0.466, 0.03, 0.013, 0], [0.545, 0.035, 0.015, 1], [0.675, 0.03, 0.013, 0], [0.692, 0.048, 0.017, -1]] as const) {
    const under = roof.reduce((best, point) => (Math.abs(point[0] - x * w) < Math.abs(best[0] - x * w) ? point : best), roof[0]);
    icicle(plate, under[0], under[1] - 1, long * h, wide * h, weight, bend);
  }
  crack(plate, spots(frame, [[0.63, 0.9], [0.642, 0.935], [0.634, 0.965], [0.652, 1.0]]), weight * 2.6);
  crack(plate, spots(frame, [[0.02, 0.93], [0.035, 0.97], [0.022, 1.02]]), weight * 2.4);
  return plate;
}

/** The floor of the hall: slabs of rock with pools of dark between them, wider the nearer they are. */
function floorOf(plate: Plate, frame: Frame, tone: (x: number, y: number) => number): void {
  const { width: w, height: h, weight, narrow } = frame;
  const [x0, x1] = [EDGE.left * w, EDGE.right * w];
  const noise = field(71);
  const fine = field(77);
  const [far, near] = [1.285 * h, EDGE.low * h];
  plate.cover([[x0, far], [x1, far], [x1, near], [x0, near]]);
  const rows = narrow ? 13 : 24;
  for (let row = 0; row <= rows; row += 1) {
    const k = row / rows;
    const y = lerp(far, near, k ** 1.35);
    const deep = 0.35 + k;
    plate.broken(210, (t) => {
      const x = lerp(x0, x1, t);
      const u = (x - 0.5 * w) / (h * deep);
      const slab = noise(u * 5.5 + 40, k * 7);
      const rough = fine(u * 19 + 40, k * 23);
      return [[x, y - slab * 0.013 * h * deep], (0.72 + 0.8 * tone(x, 1.12 * h)) * (slab - 0.3) * 2.3 * (0.6 + 0.8 * rough) - 0.08];
    }, weight * lerp(0.8, 1.35, k));
  }
}

/** The shaft in the rock through which one comes down. */
function shaft(plate: Plate, frame: Frame): void {
  const { weight } = frame;
  const rim = curve(spots(frame, [[0.79, 0.914], [0.822, 0.903], [0.853, 0.884], [0.878, 0.862], [0.89, 0.835]]), false, 8);
  const noise = field(15);
  const rough = rim.map(([x, y]) => [x + (noise(y * 0.2, 3) - 0.5) * 0.012 * frame.height, y + (noise(x * 0.2, 9) - 0.5) * 0.01 * frame.height] as Pt);
  plate.cut(rough, () => weight * 1.7);
}

/** Worn steps, hollow in the middle, that come down from the cellar to the ledge. */
function steps(plate: Plate, frame: Frame): void {
  const { width: w, height: h, weight, narrow } = frame;
  const count = 7;
  const [ax, ay] = [1.0 * w, (LEVEL.store + 0.016) * h];
  const [bx, by] = [0.79 * w, 1.082 * h];
  const tread = (ax - bx) / count;
  const rise = (by - ay) / count;
  /* the hollow of the stair behind the steps */
  plate.cover([[0.795 * w, 0.915 * h], [0.86 * w, 0.88 * h], [0.89 * w, LEVEL.store * h], [EDGE.right * w, LEVEL.store * h], [EDGE.right * w, by], [ax, by], [bx + tread * 0.3, by - rise * 1.2]]);
  plate.hatch([[0.8 * w, 0.915 * h], [0.86 * w, 0.88 * h], [0.89 * w, LEVEL.store * h], [EDGE.right * w, LEVEL.store * h], [EDGE.right * w, by], [ax, by], [bx + tread * 0.3, by - rise * 1.2]], 1.2, narrow ? 2.7 : 3.4, weight * 0.8, { tone: (x, y) => 0.5 - 0.2 * smooth(0.9, 1.05, y / h) });
  rock(plate, [ax - tread, 0.95 * h, EDGE.right * w, by], { gap: narrow ? 2.4 : 3, weight: weight * 1.3, size: 0.07 * h, seed: 53, lean: 0.2, tone: (x, y) => 0.62 - 0.3 * smooth(0.96 * w, 1.09 * w, x) - 0.2 * smooth(1.0, 1.08, y / h) });
  for (let step = 0; step < count; step += 1) {
    const x = ax - step * tread;
    const y = ay + step * rise;
    const deep = rise * 0.42;
    /* the tread is seen a little from above: a front edge that is worn, and a back edge behind it */
    const front = curve([[x - tread * 1.02, y + deep * 0.9], [x - tread * 0.6, y + deep * 1.28], [x - tread * 0.2, y + deep * 1.12], [x + tread * 0.12, y + deep * 0.86]], false, 6);
    const back = curve([[x - tread * 0.9, y], [x - tread * 0.45, y + deep * 0.22], [x + tread * 0.12, y]], false, 8);
    const block: Pt[] = [...front, [x + tread * 0.12, by + 2], [x - tread * 1.02, by + 2]];
    plate.cover([...back, ...[...front].reverse()]);
    plate.cover(block);
    plate.hatch([...back, ...[...front].reverse()], 0.02, narrow ? 1.9 : 2.2, weight * 0.9, { tone: () => 1.05 - 0.09 * step });
    plate.hatch(block, Math.PI / 2 + 0.03, narrow ? 2.4 : 2.9, weight * 0.85, { tone: (px, py) => 0.9 - 0.75 * smooth(y + deep, y + rise * 3.4, py) - 0.05 * step + 0.12 * Math.sin(px * 0.7) });
    plate.cut(back, () => weight * 0.8);
    plate.cut(front, () => weight * 1.7);
    plate.cut([[x - tread * 1.02, y + deep * 0.9], [x - tread * 1.05, y + rise * 0.7], [x - tread * 1.0, y + rise * 1.3]], () => weight * 1.5);
  }
}

/** Stones that lie before the great shadow, so that one sees how far away and how large it is. */
export function rubble(frame: Frame): Plate {
  const plate = new Plate();
  const { height: h, weight, narrow } = frame;
  const look = { gap: narrow ? 2.2 : 2.6, weight: weight * 0.9, size: 0.05 * h, seed: 3, tone: () => 0.95, thin: weight * 0.9, thick: weight * 1.7 };
  for (const [x, y, wide, high, seed] of [[-0.03, 1.4, 0.12, 0.1, 5], [0.07, 1.4, 0.085, 0.055, 8], [0.44, 1.385, 0.09, 0.05, 11], [0.5, 1.405, 0.07, 0.04, 14]] as const) {
    const random = chance(seed);
    const points = Array.from({ length: 9 }, (_, index) => {
      const turn = Math.PI + (Math.PI * index) / 8;
      const r = 0.84 + 0.3 * random();
      return [(x + Math.cos(turn) * wide * 0.5 * r) * frame.width, (y + Math.sin(turn) * high * r) * h] as Pt;
    });
    boulder(plate, [...points, [(x + wide * 0.5) * frame.width, (y + 0.03) * h], [(x - wide * 0.5) * frame.width, (y + 0.03) * h]], look);
  }
  return plate;
}

/**
 * The second shadow. Nobody has drawn it, and it has no face and no weapon. It
 * stands quite still, and it is so tall that its head touches the roof of the cave.
 */
export function giant(frame: Frame): Pt[][] {
  const { width: w, height: h } = frame;
  const [cx, top] = [0.186 * w, 0.897 * h];
  const s = 0.172 * h;
  /** One side of it: the head and the body, and the arm that hangs beside the body. The two sides are not quite alike. */
  const side = (way: 1 | -1, wide: number, lift: number): [Pt[], Pt[]] => {
    const put = (points: readonly Pt[]): Pt[] => curve(points, false, 9).map(([x, y]) => [cx + way * x * s, top + y * s] as Pt);
    return [
      put([[0.02, 0], [0.2, 0.03], [0.33, 0.17], [0.375, 0.4], [0.35, 0.63], [0.3, 0.8], [0.3, 0.94], [0.5, 1.06 - lift], [1.0 * wide, 1.2 - lift], [1.12 * wide, 1.6], [0.98 * wide, 2.0], [0.93, 2.6], [0.97, 3.4]]),
      put([[0.6, 1.1 - lift], [1.12 * wide, 1.22 - lift], [1.42 * wide, 1.42 - lift], [1.6 * wide, 1.85], [1.66 * wide, 2.5], [1.6 * wide, 3.4], [1.2 * wide, 3.4], [1.22 * wide, 2.6], [1.09 * wide, 1.98], [0.8, 1.7]]),
    ];
  };
  const [body, arm] = side(1, 1, 0);
  const [bodyLeft, armLeft] = side(-1, 1.06, 0.07);
  /* all three run the same way round, so that nothing is left out where they overlap */
  return [[...body, ...bodyLeft.reverse()], arm, armLeft.reverse()];
}
