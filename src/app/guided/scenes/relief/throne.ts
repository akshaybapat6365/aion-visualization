/*
 * The enthroned figure, carved three times from the same drawing: Christ in gold, his gray counterpart, and
 * the one God whose two raised hands have different colors. Measures are heads; the foot of the throne is y = 0.
 */

import { Body, Plate, TAU, bumps, clamp, curve, ellipse, lerp, place, profile, smooth } from './engrave';
import type { Bump, Pt } from './engrave';
import { arm, belt, cloth, head } from './people';
import type { Hand } from './people';

/** Height of the figure from the foot of the throne to the top of the halo. */
export const SEATED = 6.9;

const scaled = (points: readonly Pt[], s: number): Pt[] => points.map(([x, y]) => [x * s, y * s] as Pt);
const mirrored = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [-x, y] as Pt);

/** A finger, thumb or toe: a short rounded body. */
function finger(plate: Plate, from: Pt, angle: number, long: number, half: number, weight: number, joints: boolean): void {
  const tip: Pt = [from[0] + Math.sin(angle) * long, from[1] - Math.cos(angle) * long];
  const mid: Pt = [lerp(from[0], tip[0], 0.55) + Math.cos(angle) * half * 0.08, lerp(from[1], tip[1], 0.55)];
  const body = new Body([from, mid, tip], (u) => half * (u > 0.84 ? Math.sqrt(Math.max(0, 1 - ((u - 0.84) / 0.165) ** 2)) : 1 - 0.1 * u), undefined, 24);
  const outline = body.outline(0, 1, 22);
  plate.cover(outline);
  if (half > 2.2) plate.round(body, 2.4, weight * 0.55, { from: 0.05, to: 0.95, bulge: 0.5, lift: -0.06 });
  plate.contour(outline, weight * 0.8, weight * 1.5);
  if (joints) {
    for (const u of [0.36, 0.66]) plate.cut([-0.72, 0, 0.72].map((v) => body.at(u + 0.012 * (1 - v * v), v)), weight * 0.7);
  }
}

/**
 * An open hand seen from the palm, fingers up; its length is `size` and the wrist lies at the given place.
 * With `side` 1 the thumb points to the right. The blessing hand folds its last two fingers.
 */
export function palm(plate: Plate, x: number, y: number, size: number, weight: number, side: 1 | -1, turn = 0, blessing = false): void {
  const w = weight;
  const put = (points: readonly Pt[]): Pt[] => place(points.map(([px, py]) => [px * side, py] as Pt), x, y, size, size, turn);
  const joints = size > 34;
  const digits: readonly [number, number, number, number, number][] = [
    [-0.185, -0.45, -0.17, 0.33, 0.05],
    [0.17, -0.48, 0.1, 0.42, 0.056],
    [-0.066, -0.5, -0.055, 0.44, 0.057],
    [0.053, -0.51, 0.02, 0.48, 0.059],
  ];
  for (const [dx, dy, angle, long, half] of digits) {
    const folded = blessing && dx < 0;
    if (folded) continue;
    const [from] = put([[dx, dy]]);
    finger(plate, from, angle * side + turn, long * size, half * size, w, joints);
  }
  const edge: Pt[] = [[-0.16, 0.06], [-0.175, -0.06], [-0.235, -0.24], [-0.245, -0.42], [-0.225, -0.5], [-0.12, -0.55], [0, -0.56], [0.12, -0.55], [0.215, -0.51], [0.235, -0.4], [0.215, -0.24], [0.17, -0.08], [0.16, 0.06]];
  const shape = put(curve(edge, false, 5));
  plate.cover(shape);
  plate.mold(shape, bumps([[...put([[0.1, -0.2]])[0], 0.15 * size, 0.2 * size, 0.09 * size], [...put([[-0.13, -0.26]])[0], 0.11 * size, 0.24 * size, 0.06 * size]]), { gap: Math.max(2, size * 0.035), width: w * 0.55, lean: turn, steep: 1.2 });
  const outer = put(curve([[-0.16, 0.05], [-0.175, -0.06], [-0.235, -0.24], [-0.245, -0.42], [-0.235, -0.47]], false, 5));
  const inner = put(curve([[0.225, -0.46], [0.232, -0.4], [0.215, -0.24], [0.17, -0.08], [0.16, 0.05]], false, 5));
  plate.cut(outer, () => w * (side > 0 ? 0.9 : 1.5));
  plate.cut(inner, () => w * (side > 0 ? 1.5 : 0.9));
  if (blessing) {
    for (const [dx, dy] of [[-0.18, -0.42], [-0.062, -0.45]]) {
      const [from] = put([[dx, dy - 0.08]]);
      finger(plate, from, Math.PI + 0.12 * side + turn, 0.2 * size, 0.06 * size, w, false);
    }
  }
  const [root] = put([[0.13, -0.13]]);
  finger(plate, root, 0.62 * side + turn, 0.42 * size, 0.068 * size, w, joints);
  /* the ball of the thumb covers its root again */
  const ball = put(curve([[0.06, -0.02], [0.03, -0.18], [0.11, -0.3], [0.19, -0.27], [0.2, -0.17], [0.155, -0.04]], true, 5));
  plate.cover(ball);
  plate.cut(put(curve([[0.05, -0.03], [0.02, -0.17], [0.1, -0.31], [0.2, -0.36]])), w * 0.95);
  plate.cut(put(curve([[0.225, -0.26], [0.19, -0.14], [0.16, 0.02]])), () => w * (side > 0 ? 1.5 : 0.9));
  if (size > 22 && !blessing) {
    plate.cut(put(curve([[0.2, -0.38], [0.05, -0.36], [-0.09, -0.27]])), w * 0.8);
    plate.cut(put(curve([[0.1, -0.47], [-0.04, -0.41], [-0.2, -0.4]])), w * 0.8);
  }
}

/** The halo. Only that of Christ has the three arms of a cross; the one God has plain rays. */
function halo(hand: Hand, cx: number, cy: number, r: number, cross: boolean): void {
  const { plate, s, weight } = hand;
  const [x, y, big] = [cx * s, cy * s, r * s];
  plate.form(ellipse(x, y, big, big, 0, 0, TAU, 56).slice(0, -1), weight * 1.1, weight * 1.8);
  plate.cut(ellipse(x, y, big * 0.84, big * 0.84, 0, 0, TAU, 56), () => weight * 0.8);
  const rays = Math.round((TAU * big) / 4.4);
  if (big > 14) {
    for (let ray = 0; ray < rays; ray += 1) {
      const angle = (ray / rays) * TAU;
      plate.cut([[x + Math.cos(angle) * big * 0.88, y + Math.sin(angle) * big * 0.88], [x + Math.cos(angle) * big * 0.97, y + Math.sin(angle) * big * 0.97]], () => weight * 0.6, 'shade');
    }
  }
  if (!cross) {
    const beams = 4 * Math.round((TAU * big) / 40);
    for (let beam = 0; beam < beams; beam += 1) {
      const angle = ((beam + 0.5) / beams) * TAU;
      const on = (d: number): Pt => [x + Math.cos(angle) * d * big, y + Math.sin(angle) * d * big];
      const long = beam % 2 === 0;
      plate.cut([on(long ? 0.4 : 0.58), on(0.7), on(0.83)], (t) => weight * (long ? 1.5 : 0.9) * (0.35 + 0.65 * t), long ? 'line' : 'shade');
    }
    return;
  }
  for (const angle of [-Math.PI / 2, 0, Math.PI]) {
    const at = (d: number, side: number): Pt => [x + Math.cos(angle) * d * big - Math.sin(angle) * side * big, y + Math.sin(angle) * d * big + Math.cos(angle) * side * big];
    const arm_: Pt[] = [at(0.3, -0.11), at(0.84, -0.2), at(0.84, 0.2), at(0.3, 0.11)];
    plate.cover(arm_);
    plate.cut([arm_[0], arm_[1]], () => weight * 0.9);
    plate.cut([arm_[2], arm_[3]], () => weight * 1.2);
    if (big > 20) plate.cut([at(0.5, 0), at(0.78, 0)], () => weight * 0.8, 'shade');
  }
}

/** The bench with its cushion, two turned posts and the step for the feet. */
function throne(hand: Hand): void {
  const { plate, s, weight } = hand;
  const on = (points: readonly Pt[]): Pt[] => scaled(points, s);
  for (const side of [-1, 1]) {
    const post = new Body(on([[side * 1.9, -3.4], [side * 1.9, -0.02]]), profile([0.02, 0.2, 0.22, 0.1, 0.16, 0.2, 0.2, 0.2, 0.2, 0.2, 0.17, 0.12, 0.17, 0.2, 0.2, 0.2, 0.2, 0.24].map((w) => w * s)), undefined, 60);
    const outline = post.outline(0, 1, 60);
    plate.cover(outline);
    plate.round(post, 2.6, weight * 0.55, { bulge: 0.35 });
    plate.contour(outline, weight * 0.8, weight * 1.6);
    for (const u of [0.18, 0.24, 0.6, 0.72]) plate.cut([-1, 0, 1].map((v) => post.at(u + 0.008 * (1 - v * v), v)), weight * 0.9);
  }
  /* the front of the bench, with small arches */
  const front = on([[-1.74, -2.5], [1.74, -2.5], [1.74, -0.1], [-1.74, -0.1]]);
  plate.form(front, weight * 0.8, weight * 1.3);
  plate.cut(on([[-1.74, -2.24], [1.74, -2.24]]), () => weight * 0.8);
  for (const x of [-1.5, 1.5]) {
    const niche: Pt[] = [...on([[x - 0.17, -0.34]]), ...ellipse(x * s, -1.72 * s, 0.17 * s, 0.2 * s, 0, Math.PI, TAU, 10), ...on([[x + 0.17, -0.34]])];
    plate.contour(niche, weight * 0.7, weight * 1.1);
    plate.hatch(niche, 0.9, 2.3, weight * 0.6, { tone: (px) => 0.75 - (px / s - x) * 1.6 });
  }
  const roll = new Body(on([[-1.92, -2.72], [0, -2.66], [1.92, -2.72]]), (u) => 0.27 * s * Math.min(1, Math.sqrt(Math.max(0, 1 - Math.abs(2 * u - 1) ** 14))), undefined, 60);
  const shape = roll.outline(0, 1, 60);
  plate.cover(shape);
  plate.round(roll, 2.8, weight * 0.55, { bulge: 0.3, lift: 0.05 });
  plate.contour(shape, weight * 0.9, weight * 1.7);
  for (const u of [0.05, 0.075, 0.925, 0.95]) plate.cut([-1, 0, 1].map((v) => roll.at(u + 0.004 * (1 - v * v), v)), weight * 0.8);
  /* the step */
  const top = on([[-1.3, -0.42], [1.3, -0.42], [1.56, -0.1], [-1.56, -0.1]]);
  plate.form(top, weight * 0.8, weight * 1.2);
  const face = on([[-1.56, -0.1], [1.56, -0.1], [1.56, 0.2], [-1.56, 0.2]]);
  plate.form(face, weight * 1.0, weight * 1.8);
  plate.hatch(face, 1.1, 3, weight * 0.55, { tone: (x) => 0.36 + (0.3 * x) / (1.56 * s) });
}

function shoe(hand: Hand, side: number): void {
  const { plate, s, weight } = hand;
  const shape = curve(scaled([[side * 0.46, -0.52], [side * 0.36, -0.2], [side * 0.42, 0.03], [side * 0.62, 0.08], [side * 0.82, 0.02], [side * 0.84, -0.22], [side * 0.78, -0.52]], s), true, 5);
  plate.form(shape, weight * 0.8, weight * 1.5);
  plate.hatch(shape, 0.2, 2.2, weight * 0.55, { tone: (x, y) => 0.1 + 0.5 * ((x / s) - side * 0.62) + 0.4 * (-y / s) });
  for (const x of [0.5, 0.6, 0.7]) plate.cut(scaled([[side * x, -0.06], [side * (x + 0.005), 0.04]], s), weight * 0.6);
}

/** The robe from the shoulders to the feet, with the mantle over the knees. */
function robes(hand: Hand): void {
  const { plate, s, weight } = hand;
  const on = (points: readonly Pt[]): Pt[] => scaled(points, s);
  const fine = s > 22;
  shoe(hand, -1);
  shoe(hand, 1);
  /* the tunic below the mantle: the dark valley between the shins, then one shin on either side */
  cloth(hand, [[-0.62, -2.1], [-0.5, -1.3], [-0.44, -0.42]], [[0.62, -2.1], [0.5, -1.3], [0.44, -0.42]], { folds: fine ? 5 : 3, seed: 31, hem: 0.07, start: [0, 0.2], dark: 0.35 });
  const shin: Pt[] = [[-1.62, -2.2], [-1.56, -1.4], [-1.34, -0.8], [-1.24, -0.34]];
  const inside: Pt[] = [[-0.5, -2.2], [-0.42, -1.4], [-0.36, -0.8], [-0.32, -0.3]];
  cloth(hand, shin, inside, { folds: fine ? 5 : 3, seed: 5, hem: 0.08, start: [0.2, 0.55] });
  cloth(hand, mirrored(inside), mirrored(shin), { folds: fine ? 5 : 3, seed: 8, hem: 0.08, start: [0.2, 0.55] });
  /* breast */
  const side: Pt[] = [[-0.36, -4.86], [-1.0, -4.56], [-0.98, -3.9], [-0.84, -3.3], [-1.0, -2.7]];
  cloth(hand, side, mirrored(side), { folds: fine ? 6 : 4, seed: 12, hem: 0.02, start: [0.05, 0.3] });
  belt(hand, [-0.84, -3.32], [0.84, -3.32]);
  /* the mantle over lap and knees: modelled, so that the lines run round the knees */
  const lap = curve(on([[-0.92, -3.0], [-1.34, -2.9], [-1.66, -2.52], [-1.7, -2.1], [-1.62, -1.6], [-1.5, -1.3], [-1.1, -1.42], [-0.66, -1.62], [-0.1, -1.46], [0.4, -1.14], [0.9, -0.9], [1.42, -0.88], [1.62, -1.4], [1.7, -2.1], [1.66, -2.52], [1.34, -2.9], [0.92, -3.0], [0, -2.86]]), true, 6);
  plate.cover(lap);
  const hills: Bump[] = [[-1.06, -2.2, 0.62, 0.6, 0.62], [1.06, -2.2, 0.62, 0.6, 0.62], [-0.8, -2.66, 0.62, 0.42, 0.42], [0.8, -2.66, 0.62, 0.42, 0.42], [-1.3, -1.6, 0.36, 0.5, 0.26], [1.12, -1.4, 0.5, 0.7, 0.34], [0, -2.2, 0.7, 0.9, 0.1]];
  plate.mold(lap, bumps(hills.map(([x, y, rx, ry, rise]) => [x * s, y * s, rx * s, ry * s, rise * s] as Bump)), { gap: 2.4, width: weight * 0.58, climb: 0.3, dark: 0.04, steep: 1.05, also: (x, y) => 0.42 * Math.exp(-((x / s / 0.34) ** 2)) * smooth(-2.95, -2.2, y / s) });
  /* folds that hang from knee to knee */
  const rows = fine ? 6 : 3;
  for (let row = 0; row < rows; row += 1) {
    const t = row / (rows - 1);
    const y = lerp(-2.78, -1.86, t);
    const sag = lerp(0.16, 0.52, t);
    const reach = lerp(0.72, 0.5, t);
    plate.cut(curve(on([[-reach, y], [-reach * 0.55, y + sag * 0.72], [0.04, y + sag], [reach * 0.6, y + sag * 0.78], [reach * 1.02, y + 0.03]])), weight * (row % 2 ? 0.75 : 1.15), row % 2 ? 'shade' : 'line');
  }
  /* folds round and below each knee */
  for (const way of [-1, 1]) {
    for (let ring = 0; ring < (fine ? 3 : 1); ring += 1) {
      const r = 0.42 + ring * 0.12;
      plate.cut(ellipse(way * 1.06 * s, -2.24 * s, r * s, r * 1.02 * s, 0, way > 0 ? 0.1 : 0.75, way > 0 ? 2.3 : Math.PI - 0.1, 20), weight * (ring ? 0.7 : 1), ring ? 'shade' : 'line');
    }
    /* cloth that drops straight from the knee */
    for (let fold = 0; fold < (fine ? 4 : 2); fold += 1) {
      const x = way * lerp(1.0, 1.6, fold / (fine ? 3 : 1));
      plate.cut(curve(on([[x - way * 0.04, -1.84 + 0.05 * fold], [x, -1.62], [x + way * 0.02, way < 0 ? -1.4 : -1.02]])), weight * (fold % 2 ? 0.7 : 1), fold % 2 ? 'shade' : 'line');
    }
  }
  /* the hem falls from the one knee to the other shin */
  const hem = curve(on([[-1.5, -1.3], [-1.1, -1.42], [-0.66, -1.62], [-0.1, -1.46], [0.4, -1.14], [0.9, -0.9], [1.42, -0.88]]));
  plate.cut(hem.map(([x, y]) => [x + 0.02 * s, y - 0.09 * s] as Pt), weight * 0.7);
  for (let fold = 0; fold < (fine ? 6 : 3); fold += 1) {
    const t = (fold + 0.5) / (fine ? 6 : 3);
    const end = hem[Math.round(t * (hem.length - 1))];
    plate.cut(curve([[lerp(0.55, 1.5, t) * s, lerp(-1.72, -1.9, t) * s], [lerp(0.2, 1.42, t) * s, lerp(-1.55, -1.5, t) * s], end]), weight * 0.85);
  }
  plate.contour(lap, weight * 0.9, weight * 1.9);
}

/** The part of the mantle that crosses the breast from the left shoulder to the other hip. */
function sash(hand: Hand): void {
  cloth(hand, [[0.12, -4.84], [0.0, -4.3], [-0.5, -3.7], [-1.14, -3.16], [-1.3, -2.86]], [[0.98, -4.62], [1.1, -4.1], [0.72, -3.5], [0.1, -3.02], [-0.6, -2.72]], { folds: hand.s > 22 ? 6 : 4, seed: 23, hem: 0.02, start: [0, 0.2], dark: 0.04 });
}

export interface Seated {
  /** The throne and halo stay hollow when the figure takes on a body. */
  back: Plate;
  /** Robe and head. */
  body: Plate;
  /** His right arm and hand, on the left of the picture. */
  right: Plate;
  /** His left arm and hand. */
  left: Plate;
}

/** The figure at the given height. `open` raises both hands; otherwise the one blesses and the other holds the book. */
export function seated(size: number, weight: number, open: boolean): Seated {
  const s = size / SEATED;
  const body: Hand = { plate: new Plate(), s, weight };
  const right: Hand = { plate: new Plate(), s, weight };
  const left: Hand = { plate: new Plate(), s, weight };
  const back: Hand = { plate: new Plate(), s, weight };
  throne(back);
  halo(back, 0, -5.68, 1.14, !open);
  robes(body);
  if (open) {
    for (const [hand, way] of [[right, -1], [left, 1]] as const) {
      const [hx, hy] = PALMS;
      palm(hand.plate, way * hx * s, hy * s, PALM * s, weight, way < 0 ? 1 : -1, way * 0.1);
      /* the wide sleeve hangs from the forearm */
      cloth(hand, way < 0 ? [[-2.5, -3.9], [-2.44, -3.2], [-2.3, -2.42]] : [[1.3, -3.3], [1.44, -2.86], [1.66, -2.36]], way < 0 ? [[-1.3, -3.3], [-1.44, -2.86], [-1.66, -2.36]] : [[2.5, -3.9], [2.44, -3.2], [2.3, -2.42]], { folds: 4, seed: way > 0 ? 41 : 44, hem: 0.05, start: [0, 0.3], dark: 0.12 });
      arm(hand, [[way * 0.8, -4.4], [way * 1.16, -3.78], [way * 1.56, -3.24], [way * 1.94, -3.22], [way * 2.24, -3.66], [way * hx, hy + 0.02]], { wide: 1.12, none: true });
    }
    sash(body);
  } else {
    /* the hand that blesses */
    palm(right.plate, -1.66 * s, -4.42 * s, 1.18 * s, weight, 1, -0.06, true);
    arm(right, [[-0.8, -4.36], [-1.1, -3.72], [-1.42, -3.22], [-1.72, -3.24], [-1.78, -3.76], [-1.68, -4.42]], { wide: 1.02, none: true });
    sash(body);
    /* the book on the knee */
    const page = (points: readonly Pt[]): Pt[] => place(scaled(points, s), 1.34 * s, -2.98 * s, 1, 1, 0.13);
    left.plate.form(page([[-0.44, -0.66], [0.46, -0.66], [0.46, 0.62], [-0.44, 0.62]]), weight, weight * 1.8);
    left.plate.contour(page([[-0.34, -0.55], [0.36, -0.55], [0.36, 0.51], [-0.34, 0.51]]), weight * 0.7, weight * 0.9);
    left.plate.contour(page([[0.01, -0.36], [0.24, -0.02], [0.01, 0.32], [-0.22, -0.02]]), weight * 0.8, weight * 1.2);
    if (s > 20) for (const [x, y] of [[-0.24, -0.44], [0.26, -0.44], [0.26, 0.4], [-0.24, 0.4]] as const) left.plate.contour(page(ellipse(x, y, 0.06, 0.06, 0, 0, TAU, 9).slice(0, -1)), weight * 0.7, weight * 0.9);
    arm(left, [[0.8, -4.36], [1.3, -3.78], [1.66, -3.2], [1.6, -2.86], [1.28, -2.78]], { wide: 1.02, fist: true });
  }
  head(body, { x: 0, y: -4.84, look: 0, wear: 'long', beard: true });
  return { back: back.plate, body: body.plate, right: right.plate, left: left.plate };
}

/** Where the wrists of the raised hands lie, and how long the hands are. */
const PALMS: Pt = [2.36, -4.36];
const PALM = 1.5;

/** All parts of the figure on one plate. */
export function whole(figure: Seated): Plate {
  return new Plate().add(figure.back).add(figure.body).add(figure.right).add(figure.left);
}

/** The outline of a pointed oval; its long axis is upright. */
function almond(cx: number, cy: number, half: number, tall: number, count = 40): Pt[] {
  const r = (half * half + tall * tall) / (2 * half);
  const reach = Math.asin(clamp(tall / r));
  const side = (way: number): Pt[] => Array.from({ length: count + 1 }, (_, index) => {
    const angle = lerp(-reach, reach, index / count);
    return [cx + way * (Math.cos(angle) * r - (r - half)), cy + Math.sin(angle) * r] as Pt;
  });
  return [...side(1), ...side(-1).reverse().slice(1, -1)];
}

/** The pointed oval in which the figure sits: a hollow with a carved band round it. */
export function glory(half: number, tall: number, band: number, weight: number): Plate {
  const plate = new Plate();
  const outer = almond(0, 0, half, tall);
  const inner = almond(0, 0, half - band, tall - band * 1.5);
  plate.form(outer, weight * 1.1, weight * 1.9);
  /* leaves along the band, all pointing up */
  const n = outer.length;
  const count = Math.max(18, Math.round((4 * tall) / (band * 1.5)));
  for (let leaf = 0; leaf < count; leaf += 1) {
    const spot = (index: number, k: number): Pt => {
      const place_ = ((index % 1) + 1) % 1;
      const i = place_ * n;
      const a = Math.floor(i) % n;
      const b = (a + 1) % n;
      const t = i - Math.floor(i);
      const p: Pt = [lerp(outer[a][0], outer[b][0], t), lerp(outer[a][1], outer[b][1], t)];
      const q: Pt = [lerp(inner[a][0], inner[b][0], t), lerp(inner[a][1], inner[b][1], t)];
      return [lerp(p[0], q[0], k), lerp(p[1], q[1], k)];
    };
    const t = (leaf + 0.5) / count;
    const up = spot(t, 0.5)[0] > 0 ? -1 : 1;
    const step = up / count;
    plate.cut([spot(t - step * 0.42, 0.14), spot(t, 0.18), spot(t + step * 0.42, 0.5), spot(t, 0.82), spot(t - step * 0.42, 0.86)], weight * 0.95);
    plate.cut([spot(t - step * 0.4, 0.5), spot(t + step * 0.2, 0.5)], weight * 0.6, 'shade');
  }
  plate.form(inner, weight * 1.0, weight * 1.5);
  return plate;
}
