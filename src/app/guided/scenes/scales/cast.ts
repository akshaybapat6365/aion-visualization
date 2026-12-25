/* The other people and their masks, the four pieces on the beam, and the black cat. */

import { Body, Plate, chance, curve, lerp, mixPt, place, profile, turned } from './engrave';
import type { Pt } from './engrave';
import { HEADS, arm, belt, cloth, crown, foot, head, leg } from './people';
import type { Hand } from './people';
import { boulder } from './stone';

const mirrored = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [-x, y] as Pt);

/* ---------- the others ---------- */

/** People of every day who look up at the man. Each stands on y = 0. */
export function neighbour(size: number, weight: number, which: 0 | 1 | 2): Plate {
  const hand: Hand = { plate: new Plate(), s: size / HEADS, weight };
  if (which === 1) {
    leg(hand, [[0.3, -3.2], [0.34, -1.7], [0.36, -0.24]], 1);
    leg(hand, [[-0.3, -3.2], [-0.36, -1.7], [-0.4, -0.22]], -1);
    const side: Pt[] = [[-0.4, -6.35], [-0.94, -6.05], [-0.88, -5.1], [-0.8, -4.2], [-0.92, -3.2], [-1.0, -2.4]];
    cloth(hand, side, mirrored(side), { folds: 4, seed: 12, hem: 0.02, start: [0.45, 0.6], dark: 0.2 });
    arm(hand, [[0.78, -5.86], [1.2, -4.7], [1.05, -3.6]], {});
    arm(hand, [[-0.78, -5.86], [-1.3, -4.9], [-1.0, -3.95]], {});
    head(hand, { x: 0, y: -6.3, look: -1, turn: -0.2, wear: 'beret', beard: true });
    return hand.plate;
  }
  const tall = which === 0 ? 1 : 0.9;
  hand.s *= tall;
  foot(hand, -0.3, 0, -1);
  foot(hand, 0.3, 0, 1);
  const skirt: Pt[] = [[-0.52, -4.4], [-0.86, -3.4], [-1.16, -1.8], [-1.38, -0.2]];
  cloth(hand, skirt, mirrored(skirt), { folds: 7, seed: 14 + which, hem: 0.06, start: [0, 0.3] });
  const blouse: Pt[] = [[-0.36, -6.32], [-0.84, -6.02], [-0.78, -5.2], [-0.54, -4.3]];
  cloth(hand, blouse, mirrored(blouse), { folds: 4, seed: 5 + which, hem: 0, start: [0.2, 0.6] });
  belt(hand, [-0.55, -4.42], [0.55, -4.42]);
  if (which === 0) {
    arm(hand, [[0.72, -5.84], [1.14, -4.8], [0.3, -4.3]], {});
    arm(hand, [[-0.72, -5.84], [-1.14, -4.8], [-0.3, -4.2]], {});
    head(hand, { x: 0, y: -6.3, look: -1, turn: -0.16, wear: 'veil' });
  } else {
    arm(hand, [[0.72, -5.84], [1.1, -4.8], [1.12, -3.7]], {});
    arm(hand, [[-0.72, -5.84], [-1.4, -5.3], [-1.75, -6.2]], {});
    head(hand, { x: 0, y: -6.3, look: -1, turn: -0.22, wear: 'long' });
  }
  return hand.plate;
}

export type Mood = 'anger' | 'charm' | 'grief' | 'mirth';

/** A mask from the theatre with two loose ribbons. Its middle lies at 0, 0; h is its height. */
export function mask(h: number, weight: number, mood: Mood): Plate {
  const plate = new Plate();
  const on = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [x * h, y * h] as Pt);
  const fine = h > 26;
  /* ribbons stream to the right, away from the way it flies */
  for (const [low, long] of [[0, 1], [0.13, 0.82]] as const) {
    const ribbon = new Body(on([[0.3, -0.1], [0.34 + 0.18 * long, -0.17 + low], [0.34 + 0.4 * long, -0.06 + low], [0.34 + 0.68 * long, -0.15 + low]]), () => 0.02 * h + 0.3, undefined, 24);
    plate.cut(ribbon.edge(-1, 0, 1, 20), weight * 0.9);
    if (fine) plate.cut(ribbon.edge(1, 0, 1, 20), weight * 0.9);
  }
  const wide = mood === 'charm' ? 0.34 : 0.39;
  const half: Pt[] = [[0, -0.5], [wide * 0.62, -0.47], [wide * 0.98, -0.26], [wide, 0], [wide * 0.86, 0.24], [wide * 0.5, 0.44], [0, 0.52]];
  const rim = curve(on([...half, ...mirrored(half).reverse().slice(1, -1)]), true, 6);
  plate.cover(rim);
  plate.hatch(rim, 0.5, fine ? 2.3 : 2.1, weight * 0.55, { bend: 0.1, tone: (x, y) => 0.02 + (x * 0.9 + y * 0.5) / (0.42 * h) });
  plate.contour(rim, weight * 1.05, weight * 1.9);
  /* tilt of brows and eyes: down to the nose in anger, down to the temples in grief */
  const lean = { anger: 0.42, charm: -0.02, grief: -0.4, mirth: -0.16 }[mood];
  for (const way of [-1, 1]) {
    const eye = curve(place(on([[-0.105, 0.01], [0, mood === 'mirth' ? -0.075 : -0.055], [0.105, 0.01], [0, mood === 'mirth' ? -0.01 : 0.05]]), way * 0.17 * h, -0.08 * h, 1, 1, -way * lean), true, 5);
    plate.cover(eye);
    plate.contour(eye, weight * 1.1, weight * 1.5);
    plate.cut(curve(place(on([[-0.14, 0.02], [0, -0.05], [0.14, 0.02]]), way * 0.175 * h, (mood === 'anger' ? -0.17 : -0.22) * h, 1, 1, -way * lean * 1.1)), weight * (mood === 'anger' ? 2.4 : 1.6));
  }
  plate.cut(curve(on([[0.035, -0.14], [0.045, 0.04], [0.075, 0.12], [0, 0.145], [-0.05, 0.12]])), weight * 1.2);
  const mouth: Record<Mood, readonly Pt[]> = {
    anger: [[-0.16, 0.36], [-0.1, 0.25], [0, 0.225], [0.1, 0.25], [0.16, 0.36], [0, 0.3]],
    charm: [[-0.1, 0.27], [-0.03, 0.235], [0, 0.245], [0.03, 0.235], [0.1, 0.27], [0, 0.325]],
    grief: [[-0.14, 0.38], [-0.06, 0.27], [0.06, 0.27], [0.14, 0.38], [0, 0.34]],
    mirth: [[-0.2, 0.2], [-0.08, 0.245], [0.08, 0.245], [0.2, 0.2], [0.1, 0.38], [-0.1, 0.38]],
  };
  const lips = curve(on(mouth[mood]), true, 5);
  plate.cover(lips);
  plate.contour(lips, weight * 1.1, weight * 1.5);
  if (mood === 'grief') plate.cut(curve(on([[-0.2, 0.0], [-0.21, 0.1], [-0.2, 0.17]])), weight * 1.4);
  return plate;
}

/* ---------- the pieces on the beam ---------- */

/** The turned foot that all four pieces share. It takes the lower sixth of the height. */
function pedestal(plate: Plate, h: number, weight: number, wide = 1): void {
  const gap = weight > 0.85 ? 2.6 : 2.2;
  const part = (y0: number, y1: number, radii: readonly number[], lid = false): void => turned(plate, 0, -y0 * h, -y1 * h, profile(radii.map((r) => r * h * wide)), { weight, gap, flat: 0.2, lid });
  part(0.05, 0.0, [0.205, 0.212, 0.212], true);
  part(0.085, 0.048, [0.172, 0.182, 0.178], true);
  part(0.145, 0.08, [0.13, 0.118, 0.128, 0.158]);
  part(0.17, 0.142, [0.142, 0.156, 0.142], true);
}

/** Folds that fall from the shoulders of a carved figure on to its foot. */
function gown(hand: Hand, seed: number, folds: number, dark = 0): void {
  const side: Pt[] = [[-0.42, -4.42], [-0.96, -4.12], [-1.02, -3.2], [-0.94, -2.2], [-1.0, -1.1], [-1.12, -0.08]];
  cloth(hand, side, mirrored(side), { folds, seed, hem: 0.05, start: [0.05, 0.5], dark });
}

/** The ego: a king with sceptre. */
export function king(h: number, weight: number): Plate {
  const plate = new Plate();
  pedestal(plate, h, weight);
  const s = (0.79 * h) / 6.1;
  const hand: Hand = { plate: new Plate(), s, weight };
  gown(hand, 21, 6);
  /* an ermine cape round the shoulders */
  const cape: Pt[] = [[-0.36, -4.52], [-1.02, -4.2], [-1.16, -3.5], [-1.1, -2.9]];
  cloth(hand, cape, mirrored(cape), { folds: 6, seed: 25, hem: 0.12, dark: 0.12, start: [0.3, 0.6] });
  /* ermine: small dark tails on the white fur */
  if (weight > 0.85) for (const [x, y] of [[-0.62, -4.0], [-0.24, -3.72], [0.24, -3.72], [0.62, -4.0], [-0.46, -3.34], [0, -3.28], [0.46, -3.34], [-0.72, -3.0], [-0.24, -2.92], [0.24, -2.92], [0.72, -3.0]] as const) {
    hand.plate.cut([[x * s, (y - 0.12) * s], [x * s, (y + 0.1) * s]], (t) => weight * lerp(0.9, 2.6, t));
  }
  const rod = new Body(([[0.98, -0.4], [1.0, -2.4], [1.02, -4.6]] as Pt[]).map(([x, y]) => [x * s, y * s] as Pt), () => 0.07 * s, undefined, 20);
  hand.plate.form(rod.outline(0, 1, 10), weight * 0.8, weight * 1.4);
  /* A flared cross above a pair of collars on the shaft. */
  const finial = (points: Pt[]): Pt[] => points.map(([x, y]) => [(1.02 + x) * s, (y - 5.09) * s]);
  const cross: Pt[] = [[0.12, -0.43], [0.07, -0.09], [0.36, -0.14], [0.36, 0.14], [0.07, 0.09], [0.09, 0.49]];
  hand.plate.form(finial([...cross, ...mirrored(cross).reverse()]), weight * 0.95, weight * 1.55);
  for (const y of [0.47, 0.58]) hand.plate.cut(finial([[-0.18, y], [0, y + 0.02], [0.18, y]]), () => weight * 1.25);
  arm(hand, [[-0.8, -3.9], [-1.14, -2.8], [-0.36, -2.3]], { wide: 1.05, fist: true });
  arm(hand, [[0.8, -3.9], [1.3, -3.0], [1.0, -2.5]], { wide: 1.05, fist: true });
  head(hand, { x: 0, y: -4.44, look: 0, wear: 'hair', beard: true, size: 1.12 });
  crown(hand, (points) => points.map(([x, y]) => [x * s * 1.18, (y - 5.68) * s] as Pt), [0, 0], 1);
  plate.add(hand.plate, 0, -0.155 * h);
  return plate;
}

/** The shadow: a hooded figure whose face lies in the dark. */
export function hooded(h: number, weight: number): Plate {
  const plate = new Plate();
  pedestal(plate, h, weight);
  const s = (0.79 * h) / 6.1;
  const hand: Hand = { plate: new Plate(), s, weight };
  const side: Pt[] = [[-0.5, -4.7], [-1.06, -4.1], [-1.2, -3.1], [-1.12, -2.0], [-1.12, -1.0], [-1.2, -0.08]];
  cloth(hand, side, mirrored(side), { folds: 8, seed: 41, hem: 0.05, start: [0.05, 0.4], dark: 0.3 });
  /* two edges of the cloak meet in front */
  for (const way of [-1, 1]) hand.plate.cut(curve(([[way * 0.3, -4.2], [way * 0.12, -3.2], [way * 0.1, -1.6], [way * 0.16, -0.05]] as Pt[]).map(([x, y]) => [x * s, y * s] as Pt)), weight * 1.5);
  const on = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [x * s, y * s] as Pt);
  const outer = curve(on([[-0.98, -4.0], [-0.84, -4.9], [-0.66, -5.6], [-0.2, -6.1], [0.12, -6.18], [0.5, -5.8], [0.8, -5.0], [0.98, -4.0], [0.4, -3.72], [0, -3.62], [-0.4, -3.72]]), true, 7);
  const inner = curve(on([[-0.4, -4.24], [-0.48, -4.8], [-0.36, -5.28], [0, -5.58], [0.36, -5.28], [0.48, -4.8], [0.4, -4.24], [0, -4.06]]), true, 7);
  hand.plate.cover(outer);
  const strands = weight > 0.85 ? 8 : 5;
  for (let strand = 1; strand < strands; strand += 1) {
    const t = strand / strands;
    hand.plate.cut(outer.map((point, index) => mixPt(point, inner[Math.floor((index / outer.length) * inner.length)], t)).slice(4, -22), weight * 0.8, strand % 2 ? 'shade' : 'line');
  }
  hand.plate.cover(inner);
  hand.plate.contour(outer, weight * 0.9, weight * 1.8);
  hand.plate.contour(inner, weight * 1.5, weight * 1);
  plate.add(hand.plate, 0, -0.155 * h);
  return plate;
}

/** Anima or animus: a queen whose veil falls over her face. */
export function queen(h: number, weight: number): Plate {
  const plate = new Plate();
  pedestal(plate, h, weight);
  const s = (0.79 * h) / 6.1;
  const hand: Hand = { plate: new Plate(), s, weight };
  gown(hand, 33, 8);
  arm(hand, [[-0.74, -3.9], [-1.04, -2.9], [-0.2, -2.5]], { wide: 0.86 });
  arm(hand, [[0.74, -3.9], [1.04, -2.9], [0.2, -2.42]], { wide: 0.86 });
  head(hand, { x: 0, y: -4.44, look: 0, wear: 'long', size: 1.06 });
  /* the veil: thin threads from the crown down over face and shoulders */
  const threads = weight > 0.85 ? 17 : 10;
  for (let thread = 0; thread <= threads; thread += 1) {
    const v = -1 + (2 * thread) / threads;
    const bow = Math.sqrt(1 - v * v * 0.98);
    const line = curve(([[v * 0.4, -5.66 - 0.08 * bow], [v * 0.62, -5.0 + 0.06 * bow], [v * 0.86, -4.0 + 0.1 * bow], [v * 1.2, -2.86 + 0.34 * bow]] as Pt[]).map(([x, y]) => [x * s, y * s] as Pt), false, 7);
    const edge = thread === 0 || thread === threads;
    hand.plate.cut(line, weight * (edge ? 1.7 : 0.75), edge ? 'line' : 'shade');
  }
  for (const low of [0, 0.14]) hand.plate.cut(curve(([[-1.2, -2.86 - low], [-0.7, -2.6 - low], [0, -2.5 - low], [0.7, -2.6 - low], [1.2, -2.86 - low]] as Pt[]).map(([x, y]) => [x * s, y * s] as Pt)), weight * (low ? 0.8 : 1.4));
  crown(hand, (points) => points.map(([x, y]) => [x * s * 1.04, (y - 5.6) * s * 1] as Pt), [0, 0], 0.96);
  plate.add(hand.plate, 0, -0.155 * h);
  return plate;
}

/** Middle and radius of the round stone on its foot, in parts of the height. */
export const ORB = { y: -0.565, r: 0.415 };

/** The self: the boulder once more, now a round stone on the same foot. */
export function orb(h: number, weight: number): Plate {
  const plate = new Plate();
  pedestal(plate, h, weight, 0.98);
  plate.add(boulder(ORB.r * h, weight, h < 82 ? 'cracks' : 'circle'), 0, ORB.y * h);
  return plate;
}

/** A black cat that sits and looks at the visitor. It sits on y = 0; h is the height of its ears. */
export function cat(h: number, weight: number): Plate {
  const plate = new Plate();
  const on = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [x * h, y * h] as Pt);
  const tail = new Body(on([[0.2, -0.06], [0.38, 0.0], [0.56, -0.05], [0.62, -0.22], [0.54, -0.38], [0.45, -0.36]]), profile([0.05, 0.052, 0.05, 0.046, 0.04, 0.012].map((r) => r * h)), undefined, 40);
  plate.cover(tail.outline(0, 1, 30));
  plate.rails(tail, 0, 1, weight * 1, weight * 1.5);
  const trunk = curve(on([[-0.24, 0.02], [-0.27, -0.03], [-0.2, -0.08], [-0.19, -0.3], [-0.23, -0.5], [-0.12, -0.62], [0.06, -0.58], [0.2, -0.42], [0.31, -0.2], [0.31, -0.05], [0.2, 0.02], [0, 0.03]]), true, 7);
  plate.cover(trunk);
  const random = chance(8);
  for (let hair = 0; hair < (h > 40 ? 26 : 10); hair += 1) {
    const t = random();
    const [x, y] = mixPt([0.1, -0.52], [0.28, -0.06], t);
    plate.cut(on([[x - 0.02, y], [x - 0.02 + 0.03 * random(), y + 0.05], [x + 0.01, y + 0.09]]), weight * 0.7, 'shade');
  }
  plate.contour(trunk, weight * 1.2, weight * 1.8);
  plate.cut(curve(on([[-0.05, -0.3], [-0.07, -0.14], [-0.06, 0.0]])), weight * 1.2);
  plate.cut(curve(on([[0.04, -0.02], [0.05, -0.16], [0.18, -0.24], [0.27, -0.17]])), weight * 1.1);
  for (const x of [-0.17, -0.02]) plate.cut(curve(on([[x - 0.05, 0.02], [x - 0.04, -0.035], [x + 0.03, -0.035], [x + 0.04, 0.02]])), weight * 1);
  const skull = curve(on([[-0.31, -0.67], [-0.33, -0.78], [-0.33, -0.87], [-0.34, -1.02], [-0.24, -0.92], [-0.13, -0.93], [-0.03, -1.03], [-0.02, -0.88], [-0.015, -0.78], [-0.04, -0.67], [-0.12, -0.6], [-0.23, -0.6]]), true, 5);
  plate.cover(skull);
  plate.contour(skull, weight * 1.2, weight * 1.8);
  for (const x of [-0.255, -0.095]) {
    const eye = curve(on([[x - 0.05, -0.775], [x, -0.81], [x + 0.05, -0.775], [x, -0.745]]), true, 5);
    plate.cut([...eye, eye[0]], () => weight * 1.3, 'accent');
    plate.cut(on([[x, -0.8], [x, -0.755]]), () => Math.max(1, 0.024 * h), 'accent');
  }
  plate.cut(on([[-0.195, -0.71], [-0.175, -0.695], [-0.155, -0.71]]), () => weight * 1.4);
  if (h > 30) for (const way of [-1, 1]) for (const lift of [-0.02, 0.015]) plate.cut(on([[-0.175 + way * 0.07, -0.69], [-0.175 + way * 0.24, -0.69 + lift * 2]]), weight * 0.7);
  return plate;
}
