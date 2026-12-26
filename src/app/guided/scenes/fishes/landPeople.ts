/*
 * The people of the land. They are built like the people of the other
 * chapters: the measure is the height of a head, the ground is y = 0, cloth
 * hangs between two edges and bare limbs are round forms with rings of shade.
 * A figure is built small, so that its face stays without features, and set
 * into the land at the size it needs.
 */
import { Body, Plate, TAU, curve, ellipse, place, profile, type Pt } from '../skyAndSea/engrave';
import { arm, cloth, head, type Hand } from '../skyAndSea/people';

/** Pixels for one head while a figure is built. */
export const BUILD = 12.5;

export interface Figure {
  plate: Plate;
  /** Height in heads, from the ground to the top of the head. */
  tall: number;
}

/** The hand that draws a figure which will be set at a scale. */
export function handFor(scale: number, weight: number): Hand {
  return { plate: new Plate(), s: BUILD, weight: weight / Math.sqrt(Math.max(0.4, scale)) };
}

/** Sets a figure with its feet at a point; its height is given in pixels. */
export function setFigure(into: Plate, figure: Figure, x: number, y: number, high: number, way = 1): void {
  const scale = high / (figure.tall * BUILD);
  into.add(figure.plate, x, y, scale * way, scale);
}

export const scaleOf = (figure: { tall: number }, high: number): number => high / (figure.tall * BUILD);

/** A bare limb: a round form along its joints. */
export function limb(hand: Hand, joints: readonly Pt[], widths: readonly number[], lift = 0): Body {
  const { plate, s, weight } = hand;
  const body = new Body(joints.map(([x, y]) => [x * s, y * s] as Pt), profile(widths.map((wide) => wide * s)), undefined, 30);
  const outline = body.outline(0, 1, 22);
  plate.cover(outline);
  plate.round(body, 2.5, weight * 0.55, { bulge: 0.4, lift });
  plate.contour(outline, weight * 0.85, weight * 1.75);
  return body;
}

/** A closed form in heads. */
export function shape(hand: Hand, points: readonly Pt[], density = 5): Pt[] {
  return curve(points.map(([x, y]) => [x * hand.s, y * hand.s] as Pt), true, density);
}

export function stroke(hand: Hand, points: readonly Pt[], wide = 1, ink: 'line' | 'shade' | 'accent' = 'line'): void {
  hand.plate.cut(curve(points.map(([x, y]) => [x * hand.s, y * hand.s] as Pt), false, 6), hand.weight * wide, ink);
}

/**
 * The one who has just scratched the sign into the stone: on both knees,
 * bent forward to the right, one hand on the ground, the other still at the stone.
 */
export function kneeler(scale: number, weight: number): Figure {
  const hand = handFor(scale, weight);
  const { plate, s } = hand;
  /* the far arm props the body */
  arm(hand, [[1.22, -2.86], [1.66, -1.9], [1.62, -0.95], [1.78, -0.24]], { bare: true, turn: 0.5 });
  /* shins and feet lie behind */
  const sole = shape(hand, [[-1.62, -0.36], [-1.98, -0.3], [-2.2, -0.08], [-2.1, 0], [-1.7, -0.02], [-1.5, -0.12]]);
  plate.form(sole, hand.weight * 0.8, hand.weight * 1.4);
  limb(hand, [[0.62, -0.26], [-0.3, -0.2], [-1.1, -0.19], [-1.7, -0.2]], [0.3, 0.36, 0.3, 0.22, 0.17], 0.1);
  /* the tunic from the neck over the back to the knees */
  cloth(
    hand,
    [[0.92, -3.4], [0.2, -3.22], [-0.56, -2.56], [-0.98, -1.66], [-1.06, -0.74]],
    [[1.5, -2.98], [1.5, -2.3], [1.12, -1.7], [0.98, -1.02], [0.94, -0.36]],
    { folds: 6, seed: 13, hem: 0.08, start: [0.12, 0.5], sway: 0.04 },
  );
  /* a cord round the waist */
  stroke(hand, [[-0.52, -2.5], [0.3, -2.02], [1.24, -1.84]], 1.3);
  head(hand, { x: 1.3, y: -3.24, turn: 0.62, look: 1, wear: 'hair', beard: true });
  /* the near arm reaches for the sign */
  arm(hand, [[1.0, -3.02], [1.72, -2.16], [2.32, -1.2], [2.74, -0.36]], { bare: true, fist: true, turn: 0.2 });
  plate.cut([[2.78 * s, -0.34 * s], [3.02 * s, -0.02 * s]], () => hand.weight * 1.5);
  return { plate, tall: 4.4 };
}

/** The sign of the fish as it lies on a stone: two arcs that meet at the nose and cross before the tail. */
export function fishSign(plate: Plate, weight: number, x: number, y: number, long: number, flat = 0.3): void {
  const high = long * 0.24;
  for (const side of [-1, 1]) {
    const arc: Pt[] = [];
    for (let index = 0; index <= 28; index += 1) {
      const t = index / 28;
      /* from the tail tip over the crossing to the nose */
      const along = t * long;
      const bow = Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.2) / 0.8))) * high - (1 - Math.min(1, t / 0.2)) * high * 0.7;
      arc.push([x + along + side * bow * 0.25, y + side * bow * flat * 2.2]);
    }
    plate.cut(arc, () => weight * 2.3, 'accent');
    plate.cut(arc.map(([px, py]) => [px + weight * 1.4, py + weight * 1.9] as Pt), () => weight * 0.9, 'shade');
  }
  /* chips of stone beside the cut */
  for (let chip = 0; chip < 7; chip += 1) {
    const cx = x + long * (0.08 + 0.13 * chip) + Math.sin(chip * 5.1) * long * 0.03;
    const cy = y + (chip % 2 ? 1 : -1) * high * flat * (2.9 + (chip % 3) * 0.5);
    plate.cut([[cx, cy], [cx + weight * 2.4, cy + weight * 0.5]], () => weight * 1.1);
  }
}

/** A soft round cap with a band, set over the hair of a head. */
export function softCap(hand: Hand, look: { x: number; y: number; turn: number; look: number }): void {
  const { plate, s, weight } = hand;
  const put = (points: readonly Pt[]): Pt[] => place(points.map(([x, y]) => [x * s, y * s] as Pt), look.x * s, look.y * s, 1, 1, look.turn);
  const at = (x: number, y: number): Pt => [0.05 * look.look + x, -0.82 + y];
  const cap = put(curve([at(-0.47, -0.14), at(-0.55, -0.42), at(-0.36, -0.74), at(0.02, -0.84), at(0.38, -0.73), at(0.54, -0.44), at(0.47, -0.2), at(0.02, -0.33)], true, 7));
  plate.cover(cap);
  plate.hatch(cap, -0.5, 2.4, weight * 0.6, { bend: 0.1, tone: (x) => 0.25 + (x - look.x * s) / (0.8 * s) });
  plate.cut(put(curve([at(-0.52, -0.3), at(0.02, -0.5), at(0.51, -0.33)])), weight * 0.9);
  plate.contour(cap, weight * 0.9, weight * 1.8);
}

/** An astrolabe that hangs from its ring: the rim with its degrees, the net of the stars and the rule to sight along. */
export function astrolabe(hand: Hand, cx: number, cy: number, r: number, tilt: number): void {
  const { plate, s, weight } = hand;
  const ring = (radius: number, x = 0, y = 0, count = 30): Pt[] => ellipse((cx + x) * s, (cy + y) * s, radius * s, radius * s, 0, 0, TAU, count).slice(0, -1);
  plate.form(ring(r * 0.2, 0, -r * 1.16, 12), weight * 0.7, weight * 1.3);
  plate.cover(ring(r));
  plate.hatch(ring(r * 0.8), 0.7, 2.3, weight * 0.5, { tone: (x, y) => 0.15 + ((x - cx * s) * 0.6 + (y - cy * s) * 0.6) / (r * s) });
  for (let tick = 0; tick < 12; tick += 1) {
    const turn = (tick / 12) * TAU;
    plate.cut([[(cx + Math.cos(turn) * r * 0.82) * s, (cy + Math.sin(turn) * r * 0.82) * s], [(cx + Math.cos(turn) * r * 0.98) * s, (cy + Math.sin(turn) * r * 0.98) * s]], () => weight * (tick % 3 ? 0.6 : 1.1));
  }
  plate.contour(ring(r, 0, 0, 36), weight * 0.9, weight * 2);
  plate.contour(ring(r * 0.8).reverse(), weight * 0.6, weight * 1.2);
  /* the net: the circle of the Sun's path, off the middle */
  plate.cut([...ring(r * 0.46, r * 0.08, -r * 0.24, 20), ring(r * 0.46, r * 0.08, -r * 0.24, 20)[0]], () => weight * 0.9);
  /* the rule with its two sights */
  const [dx, dy] = [Math.cos(tilt), Math.sin(tilt)];
  const rule: Pt[] = [[-1.06, -0.07], [1.06, -0.07], [1.06, 0.07], [-1.06, 0.07]].map(([a, b]) => [(cx + (a * dx - b * dy) * r) * s, (cy + (a * dy + b * dx) * r) * s] as Pt);
  plate.form(rule, weight * 0.8, weight * 1.5);
  for (const end of [-0.92, 0.92]) plate.cut([[(cx + end * dx * r) * s, (cy + end * dy * r) * s], [(cx + (end * dx + 0.2 * dy) * r) * s, (cy + (end * dy - 0.2 * dx) * r) * s]], () => weight * 1.6);
  plate.form(ring(r * 0.08, 0, 0, 8), weight * 0.8, weight * 1.2);
}

/**
 * The scholar at his window, from the sill up and turned to the right: gown
 * and soft cap, one hand on the open book, the other holds the astrolabe up
 * by its ring. The sill is y = 0.
 */
export function scholar(scale: number, weight: number): Figure {
  const hand = handFor(scale, weight);
  const { plate, s } = hand;
  cloth(hand, [[-0.44, -1.62], [-1.04, -1.36], [-1.18, -0.7], [-1.22, 0]], [[0.42, -1.62], [0.88, -1.32], [0.92, -0.6], [0.98, 0]], { folds: 6, seed: 17, hem: 0.02, start: [0.22, 0.5], dark: 0.2 });
  /* the wide collar of the gown */
  stroke(hand, [[-0.3, -1.58], [-0.16, -0.9], [-0.06, -0.06]], 1.2);
  stroke(hand, [[0.34, -1.58], [0.24, -0.9], [0.2, -0.06]], 1.2);
  /* the open book on the sill */
  const pages: Pt[][] = [
    [[0.62, -0.06], [0.8, -0.44], [1.52, -0.5], [1.46, -0.1]],
    [[1.46, -0.1], [1.52, -0.5], [2.26, -0.44], [2.4, -0.06]],
  ];
  const block = shape(hand, [[0.6, -0.06], [1.46, -0.1], [2.42, -0.06], [2.42, 0], [1.46, -0.03], [0.6, 0]], 2);
  plate.form(block, hand.weight * 0.7, hand.weight * 1.5);
  pages.forEach((page, index) => {
    const leaf = page.map(([x, y]) => [x * s, y * s] as Pt);
    plate.cover(leaf);
    plate.contour(leaf, hand.weight * 0.7, hand.weight * 1.4);
    for (let row = 1; row < 5; row += 1) {
      const t = row / 5;
      const from: Pt = [(page[0][0] + (page[1][0] - page[0][0]) * t + 0.1) * s, (page[0][1] + (page[1][1] - page[0][1]) * t) * s];
      const to: Pt = [(page[3][0] + (page[2][0] - page[3][0]) * t - 0.1) * s, (page[3][1] + (page[2][1] - page[3][1]) * t) * s];
      plate.cut([from, to], hand.weight * 0.55, index + row === 2 ? 'line' : 'shade');
    }
  });
  arm(hand, [[-0.6, -1.3], [-0.98, -0.6], [-0.2, -0.22], [0.5, -0.32]], { wide: 1.15 });
  head(hand, { x: 0.06, y: -1.5, turn: -0.22, look: 1, wear: 'hair', beard: true });
  softCap(hand, { x: 0.06, y: -1.5, turn: -0.22, look: 1 });
  /* the raised arm holds the astrolabe by its ring, at the height of the eye */
  arm(hand, [[0.5, -1.32], [0.9, -1.78], [1.5, -2.62]], { wide: 1.1, fist: true });
  astrolabe(hand, 1.74, -2.2, 0.42, -0.6);
  return { plate, tall: 3.1 };
}

/**
 * The abbot at his desk, turned to the right: habit and cowl, a sloping desk
 * with a sheet, the pen in his hand. The ground is y = 0.
 */
export function abbot(scale: number, weight: number): Figure {
  const hand = handFor(scale, weight);
  const { plate, s } = hand;
  const wt = hand.weight;
  const box = (x0: number, y0: number, x1: number, y1: number): Pt[] => [[x0 * s, y0 * s], [x1 * s, y0 * s], [x1 * s, y1 * s], [x0 * s, y1 * s]];
  /* the stone seat */
  const seat = box(-1.82, -2.3, -0.6, 0);
  plate.cover(seat);
  plate.hatch(seat, Math.PI / 2, 2.3, wt * 0.5, { tone: (x, y) => 0.55 + 0.4 * (-y / (2.3 * s)) });
  plate.hatch(seat, 0, 2.6, wt * 0.45, { tone: (x) => 0.2 + 0.5 * ((x / s + 1.82) / 1.2) });
  plate.contour(seat, wt * 0.8, wt * 1.6);
  /* the desk: a chest with a sloping top */
  const chest = [[1.86, -2.84], [2.98, -3.22], [2.98, 0], [1.86, 0]].map(([x, y]) => [x * s, y * s] as Pt);
  plate.cover(chest);
  plate.hatch(chest, Math.PI / 2, 2.3, wt * 0.5, { tone: (x) => 0.45 + 0.5 * ((x / s - 1.86) / 1.12) });
  plate.hatch(chest, 0, 2.6, wt * 0.45, { tone: (x, y) => 0.25 + 0.5 * (1 + y / (3 * s)) });
  plate.contour(chest, wt * 0.8, wt * 1.7);
  plate.form([[1.56, -2.78], [3.04, -3.3], [3.08, -3.14], [1.6, -2.62]].map(([x, y]) => [x * s, y * s] as Pt), wt * 0.8, wt * 1.6);
  plate.form([[1.7, -2.92], [2.78, -3.3], [2.8, -3.23], [1.72, -2.85]].map(([x, y]) => [x * s, y * s] as Pt), wt * 0.6, wt * 1.1);
  plate.form(box(2.82, -3.56, 3.02, -3.3), wt * 0.7, wt * 1.3);
  /* the habit: lap and knees, then the body bent over the page */
  cloth(hand, [[-0.95, -2.5], [-1.16, -1.7], [-1.2, -0.8], [-1.28, -0.02]], [[0.72, -2.55], [1.52, -2.12], [1.68, -1.1], [1.62, -0.1]], { folds: 6, seed: 3, hem: 0.05, dark: 0.15 });
  const cowl = shape(hand, [[-0.4, -4.74], [-1.0, -4.6], [-1.3, -4.0], [-1.02, -3.5], [-0.56, -3.8]]);
  plate.cover(cowl);
  plate.hatch(cowl, 0.9, 2.3, wt * 0.5, { tone: () => 0.5 });
  plate.contour(cowl, wt * 0.8, wt * 1.6);
  arm(hand, [[0.4, -4.22], [0.66, -3.3], [1.4, -3.02], [2.02, -3.24]], { wide: 1.1 });
  cloth(hand, [[-0.42, -4.62], [-1.0, -4.3], [-1.1, -3.4], [-1.02, -2.2]], [[0.4, -4.62], [0.78, -4.2], [0.76, -3.2], [0.92, -2.3]], { folds: 5, seed: 9, hem: 0.02, start: [0.2, 0.5], dark: 0.2 });
  arm(hand, [[-0.34, -4.18], [-0.1, -3.2], [0.85, -2.86], [1.66, -3.06]], { wide: 1.15, fist: true });
  /* the pen */
  stroke(hand, [[1.72, -3.02], [1.84, -3.5], [1.9, -3.98]], 1.3);
  stroke(hand, [[1.84, -3.5], [2.0, -3.84], [1.9, -3.98]], 0.8);
  head(hand, { x: 0.02, y: -4.52, turn: 0.2, look: 1, wear: 'bald', beard: true });
  return { plate, tall: 5.6 };
}

/** A person of our time with a rucksack, standing, the head laid back and one hand at the brow to look up to the right. */
export function onlooker(scale: number, weight: number): Figure {
  const hand = handFor(scale, weight * 0.78);
  const { plate } = hand;
  const wt = hand.weight;
  const form = (points: readonly Pt[], tone = 0, angle = 1): void => {
    const outline = shape(hand, points);
    plate.cover(outline);
    if (tone) plate.hatch(outline, angle, 2.3, wt * 0.5, { tone: (x) => tone + 0.5 * (x / hand.s) });
    plate.contour(outline, wt * 0.8, wt * 1.7);
  };
  /* rucksack */
  form([[-0.56, -5.9], [-1.02, -5.74], [-1.2, -5.0], [-1.1, -4.3], [-0.6, -4.22]], 0.9);
  /* trousers and shoes */
  for (const [hip, knee, ankle] of [[-0.24, -0.34, -0.44], [0.2, 0.3, 0.3]]) {
    form([[hip - 0.36, -3.7], [knee - 0.3, -1.9], [ankle - 0.22, -0.24], [ankle + 0.24, -0.24], [knee + 0.3, -1.9], [hip + 0.36, -3.7]], 0.25, 1.5);
    stroke(hand, [[hip + 0.04, -3.3], [knee + 0.06, -1.9], [ankle + 0.04, -0.4]], 0.6, 'shade');
    form([[ankle - 0.24, -0.26], [ankle + 0.26, -0.28], [ankle + 0.7, -0.08], [ankle + 0.68, 0], [ankle - 0.24, 0]]);
  }
  /* jacket, the far arm hanging, the near arm raised to the brow */
  limb(hand, [[-0.42, -5.86], [-0.66, -4.95], [-0.42, -4.1]], [0.23, 0.25, 0.22, 0.2, 0.19], 0.2);
  cloth(hand, [[-0.58, -6.04], [-0.78, -5.2], [-0.74, -4.2], [-0.8, -3.3]], [[0.5, -6.06], [0.7, -5.3], [0.64, -4.2], [0.72, -3.34]], { folds: 3, seed: 5, hem: 0.03, dark: 0.1 });
  stroke(hand, [[0.04, -5.96], [0.08, -4.8], [0.06, -3.38]], 0.8);
  stroke(hand, [[-0.6, -5.9], [-0.5, -5.1], [-0.56, -4.4]], 0.8, 'shade');
  head(hand, { x: -0.06, y: -6.08, turn: -0.4, look: 1, wear: 'hair' });
  limb(hand, [[0.36, -5.86], [1.02, -5.7], [0.74, -6.62], [0.4, -7.02]], [0.25, 0.24, 0.21, 0.19, 0.17, 0.15], 0.05);
  return { plate, tall: 7.4 };
}
