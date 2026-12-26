/*
 * The Farnese Atlas, drawn after the marble in Naples. He half kneels: one
 * knee is down on a stone, the other leg is set forward. The head is bowed
 * under the globe that lies on his neck and shoulders, both hands are raised
 * to it, and a cloak falls from one shoulder to the base.
 *
 * The measure is the height of a head, the ground is y = 0 on top of the
 * round base. The globe shows the sky from outside, so east and west change
 * places: what stands left in the sky above stands right on the globe.
 */
import { Body, Plate, TAU, chance, curve, ellipse, inside, place, profile, type Pt } from '../skyAndSea/engrave';
import { minnow } from '../skyAndSea/fish';
import { cloth, type Hand } from '../skyAndSea/people';
import { equatorLatitude, springPoint } from './skyMath';
import { DEG, FIRST_FISH, KNOT, NORTH_CORD_POINTS, SECOND_FISH, WEST_CORD_POINTS, type Fish } from './chart';
import { lines } from './landKit';
import { shape, stroke } from './landPeople';

/** Centre and radius of the globe, in heads. */
const GLOBE: Pt = [0.1, -6.42];
const RADIUS = 1.28;
/** From the ground to the top of the globe, and from the middle to an elbow. */
export const ATLAS_TALL = 7.72;
export const ATLAS_REACH = 2.78;
/** Height of the round base and of the pedestal below it. */
export const BASE_TALL = 0.42;
export const PEDESTAL_TALL = 0.98;

/** The part of the sky that is turned to us, and how much larger than life the globe shows it. */
const FACING: readonly [number, number] = [11, 4];
const GROW = 1.8;

/** A place of the sky on the globe; the unit is the radius. East is to the right. */
function onGlobe(lon: number, lat: number): Pt {
  const a = (lon - FACING[0]) * GROW * DEG;
  const b = (lat - FACING[1]) * GROW * DEG;
  return [Math.cos(b) * Math.sin(a), -Math.sin(b)];
}

function globe(hand: Hand, rich: boolean): void {
  const { plate, s, weight } = hand;
  const [cx, cy, r] = [GLOBE[0] * s, GLOBE[1] * s, RADIUS * s];
  const at = (lon: number, lat: number): Pt => {
    const [x, y] = onGlobe(lon, lat);
    return [cx + x * r, cy + y * r];
  };
  const rim = ellipse(cx, cy, r, r, 0, 0, TAU, 44);
  plate.cover(rim);
  plate.hatch(rim, 0.95, 2.3, weight * 0.5, { tone: (x, y) => -0.5 + 1.25 * Math.hypot((x - cx) / r + 0.38, (y - cy) / r + 0.42), bend: 0.2 });
  const ring = (lat: (lon: number) => number, wide: number, ink: 'line' | 'shade'): void => {
    const run: Pt[] = [];
    for (let lon = FACING[0] - 48; lon <= FACING[0] + 48; lon += 4) {
      if (Math.abs((lat(lon) - FACING[1]) * GROW) < 86) run.push(at(lon, lat(lon)));
    }
    if (run.length > 2) plate.cut(run, () => weight * wide, ink);
  };
  const pole = springPoint(1).pole;
  /* the circle of the animals and the equator that crosses it */
  ring(() => 0, 0.8, 'line');
  ring((lon) => equatorLatitude(pole, lon), 0.8, 'line');
  if (rich) {
    ring(() => 8, 0.5, 'shade');
    ring(() => -8, 0.5, 'shade');
    ring((lon) => equatorLatitude(pole, lon) + 23.4, 0.55, 'shade');
    ring((lon) => equatorLatitude(pole, lon) - 23.4, 0.55, 'shade');
    /* the circle through the poles and the spring point */
    const spring = springPoint(1);
    const slope = (equatorLatitude(pole, spring.lon + 2) - equatorLatitude(pole, spring.lon - 2)) / 4;
    const run: Pt[] = [];
    for (let t = -44; t <= 44; t += 4) run.push(at(spring.lon - slope * t, spring.lat + t));
    plate.cut(run, () => weight * 0.55, 'shade');
  }
  /* the cords and the knot */
  for (const cord of [NORTH_CORD_POINTS, WEST_CORD_POINTS]) plate.cut(curve(cord.map(([lon, lat]) => at(lon, lat)), false, 5), () => weight * (rich ? 0.75 : 0.6), 'line');
  const knot = at(KNOT[1], KNOT[2]);
  plate.cut(ellipse(knot[0], knot[1], 0.045 * r, 0.045 * r, 0, 0, TAU, 8), () => weight * 0.9, 'line');
  /* the two fishes, in gold, each the mirror of its figure in the sky */
  for (const fish of [FIRST_FISH, SECOND_FISH]) setFish(hand, fish, at, r, rich);
  plate.contour(rim, weight * 0.9, weight * 2.1);
}

function setFish(hand: Hand, fish: Fish, at: (lon: number, lat: number) => Pt, r: number, rich: boolean): void {
  const { plate, weight } = hand;
  const turn = fish.angle * DEG;
  /* head and tail on the globe */
  const half = fish.length / 2;
  const head = at(fish.lon - half * Math.cos(turn), fish.lat + half * Math.sin(turn));
  const tail = at(fish.lon + half * Math.cos(turn), fish.lat - half * Math.sin(turn));
  const long = Math.max(Math.hypot(tail[0] - head[0], tail[1] - head[1]), 0.36 * r);
  const way = Math.atan2(tail[1] - head[1], tail[0] - head[0]);
  const gold = { line: 'accent', shade: 'accent' } as const;
  if (rich && long > 13) {
    /* the back of a fish in the sky is north of its body; here it is the same, seen in a mirror */
    const flip = Math.cos(way) < 0 ? -1 : 1;
    plate.add(minnow(long, weight * 0.9, fish === FIRST_FISH ? 4 : 9), head[0], head[1], 1, flip, way, gold);
    return;
  }
  const leaf: Pt[] = [[0, 0], [0.3, -0.2], [0.7, -0.12], [0.84, 0], [1, -0.18], [1, 0.18], [0.84, 0], [0.7, 0.12], [0.3, 0.2]];
  const outline = place(curve(leaf.map(([x, y]) => [x * long, y * long] as Pt), true, 3), head[0], head[1], 1, 1, way);
  plate.cover(outline);
  plate.cut([...outline, outline[0]], () => weight * 1.15, 'accent');
}

/** Small locks of hair inside a form. */
function curls(hand: Hand, outline: readonly Pt[], size: number, seed: number): void {
  const { plate, s, weight } = hand;
  const dice = chance(seed);
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of outline) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
  const step = size * s * 1.55;
  let row = 0;
  for (let y = y0 + step * 0.5; y < y1; y += step, row += 1) {
    for (let x = x0 + step * (row % 2 ? 0.9 : 0.4); x < x1; x += step) {
      const [px, py] = [x + (dice() - 0.5) * step * 0.4, y + (dice() - 0.5) * step * 0.4];
      if (!inside(outline, px, py)) continue;
      const from = dice() * TAU;
      plate.cut(ellipse(px, py, size * s, size * s * 0.82, 0, from, from + 4.1, 9), weight * 0.85, row % 2 ? 'line' : 'shade');
    }
  }
}

/** The bowed head: curly hair above, a full beard below, the face in shade and without features. */
function bowedHead(hand: Hand, x: number, y: number, turn: number, k: number): void {
  const { plate, s, weight } = hand;
  const put = (points: readonly Pt[], density = 5): Pt[] => place(curve(points.map(([px, py]) => [px * s * k, py * s * k] as Pt), true, density), x * s, y * s, 1, 1, turn);
  const neck = put([[-0.2, 0.3], [0.5, 0.1], [0.74, 0.5], [0.4, 0.9], [-0.1, 0.8]]);
  plate.cover(neck);
  const face = put([[-0.42, -0.1], [-0.16, 0], [0.14, 0.06], [0.34, 0.2], [0.3, 0.46], [0.02, 0.6], [-0.28, 0.54], [-0.45, 0.28]]);
  plate.cover(face);
  plate.hatch(face, 0.4 + turn, 2.2, weight * 0.5, { tone: (px, py) => 0.55 + ((px - x * s) * 0.5 - (py - y * s) * 0.9) / (0.6 * s * k) });
  plate.contour(face, weight * 0.75, weight * 1.5);
  const beard = put([[-0.47, 0.3], [-0.24, 0.4], [0.04, 0.44], [0.3, 0.36], [0.36, 0.62], [0.2, 0.92], [-0.1, 1.04], [-0.36, 0.86]]);
  plate.cover(beard);
  curls(hand, beard, 0.085 * k, 5);
  plate.contour(beard, weight * 0.8, weight * 1.7);
  const hair = put([[-0.5, -0.06], [-0.46, -0.4], [-0.16, -0.6], [0.2, -0.58], [0.48, -0.34], [0.54, 0.02], [0.42, 0.3], [0.3, 0.12], [0.06, 0.02], [-0.22, -0.04]]);
  plate.cover(hair);
  curls(hand, hair, 0.09 * k, 8);
  plate.contour(hair, weight * 0.85, weight * 1.8);
}

/** A hand laid flat against the globe. */
function grip(hand: Hand, wrist: Pt, toward: Pt, long: number): void {
  const { plate, s, weight } = hand;
  const turn = Math.atan2(toward[1] - wrist[1], toward[0] - wrist[0]);
  const k = long * s;
  const outline = place(curve([[-0.1, -0.2], [0.36, -0.27], [0.86, -0.2], [1, 0], [0.86, 0.2], [0.36, 0.27], [-0.1, 0.2]].map(([px, py]) => [px * k, py * k] as Pt), true, 4), wrist[0] * s, wrist[1] * s, 1, 1, turn);
  plate.cover(outline);
  for (const v of [-0.1, 0, 0.1]) plate.cut(place([[0.42 * k, v * k], [0.92 * k, v * 0.8 * k]], wrist[0] * s, wrist[1] * s, 1, 1, turn), weight * 0.6, 'shade');
  plate.contour(outline, weight * 0.75, weight * 1.5);
}

/** A limb as one round form. Where the list of widths ends small, that end is round. */
function muscle(hand: Hand, joints: readonly Pt[], widths: readonly number[], lift = 0): Body {
  const { plate, s, weight } = hand;
  const body = new Body(joints.map(([x, y]) => [x * s, y * s] as Pt), profile(widths.map((wide) => wide * s)), undefined, 44);
  const outline = body.outline(0, 1, 32);
  plate.cover(outline);
  plate.round(body, 2.3, weight * 0.5, { from: 0.05, to: 0.95, bulge: 0.42, lift: lift + 0.26 });
  plate.contour(outline, weight * 0.85, weight * 1.8);
  return body;
}

/** The statue on the top of its base; nothing below y = 0. */
export function atlas(q: number, weight: number, rich: boolean): Plate {
  const plate = new Plate();
  const hand: Hand = { plate, s: q, weight };
  /* the cloak falls behind him to the base */
  cloth(hand, [[0.9, -4.8], [1.42, -3.6], [1.95, -1.9], [2.2, -0.02]], [[1.72, -5.0], [2.46, -3.5], [2.86, -1.7], [2.98, -0.02]], { folds: rich ? 4 : 3, seed: 7, hem: 0.08, start: [0.04, 0.4], dark: 0.3, sway: 0.06 });
  /* the leg that kneels: its shin and foot lie behind, the knee rests on a stone */
  muscle(hand, [[-1.36, -0.8], [-0.86, -0.54], [-0.38, -0.32]], [0.3, 0.31, 0.27, 0.2, 0.15, 0.13], 0.2);
  plate.form(shape(hand, [[-0.54, -0.42], [-0.22, -0.36], [0.02, -0.12], [0, 0], [-0.42, -0.02], [-0.58, -0.2]]), weight * 0.8, weight * 1.5);
  const stone = shape(hand, [[-2.06, 0], [-2.0, -0.5], [-1.64, -0.74], [-1.08, -0.7], [-0.86, -0.36], [-0.8, 0]], 3);
  plate.cover(stone);
  plate.hatch(stone, 0.9, 2.4, weight * 0.5, { tone: (x) => 0.2 + 0.7 * (x / q + 2) / 1.2 });
  plate.contour(stone, weight * 0.8, weight * 1.7);
  /* the leg that is set forward: shin and foot, then both thighs with their round knees */
  muscle(hand, [[1.76, -2.36], [1.73, -1.4], [1.58, -0.36]], [0.28, 0.35, 0.38, 0.34, 0.25, 0.18, 0.15], 0.05);
  plate.form(shape(hand, [[1.38, -0.38], [1.74, -0.42], [2.1, -0.17], [2.36, -0.07], [2.32, 0], [1.3, 0], [1.3, -0.2]]), weight * 0.8, weight * 1.6);
  muscle(hand, [[-0.4, -2.74], [-0.9, -1.8], [-1.4, -0.88]], [0.4, 0.5, 0.51, 0.47, 0.41, 0.36, 0.34, 0.17], 0.05);
  muscle(hand, [[0.4, -2.62], [1.12, -2.66], [1.82, -2.44]], [0.42, 0.5, 0.5, 0.46, 0.41, 0.37, 0.2], 0.08);
  globe(hand, rich);
  /* the body, bent forward under the load; the belly closes over the thighs */
  const torso = new Body([[-0.1, -4.9], [-0.05, -4.2], [0.04, -3.3], [0.1, -2.3]].map(([x, y]) => [x * q, y * q] as Pt), profile([0.8, 1.12, 1.08, 0.94, 0.82, 0.84, 0.8, 0.4].map((wide) => wide * q)), undefined, 44);
  const chest = torso.outline(0, 1, 34);
  plate.cover(chest);
  plate.round(torso, 2.4, weight * 0.5, { from: 0.04, to: 0.96, bulge: 0.3, lift: 0.34 });
  plate.contour(chest, weight * 0.85, weight * 1.8);
  stroke(hand, [[-0.94, -4.0], [-0.5, -3.76], [-0.05, -3.92]], 1);
  stroke(hand, [[0.03, -3.92], [0.5, -3.74], [0.98, -4.02]], 1.15);
  stroke(hand, [[-0.02, -3.86], [0.02, -3.4], [0.07, -2.86]], 0.7, 'shade');
  stroke(hand, [[-0.62, -3.42], [-0.3, -3.62], [-0.02, -3.7]], 0.7, 'shade');
  stroke(hand, [[0.02, -3.7], [0.34, -3.6], [0.68, -3.4]], 0.7, 'shade');
  if (rich) {
    stroke(hand, [[-0.44, -3.26], [0.03, -3.18], [0.52, -3.28]], 0.7, 'shade');
    stroke(hand, [[-0.4, -2.92], [0.05, -2.84], [0.5, -2.94]], 0.7, 'shade');
  }
  /* both arms are raised to the globe, the elbows far out */
  for (const [joints, to] of [
    [[[-0.8, -4.58], [-1.6, -4.9], [-2.28, -5.22], [-1.92, -6.0], [-1.44, -6.62]], [-0.9, -7.14]],
    [[[0.9, -4.64], [1.74, -4.98], [2.44, -5.32], [2.1, -6.06], [1.62, -6.64]], [1.08, -7.16]],
  ] as [Pt[], Pt][]) {
    muscle(hand, joints, [0.2, 0.37, 0.37, 0.32, 0.26, 0.29, 0.26, 0.2, 0.16], 0.06);
    grip(hand, joints[4], to, 0.62);
  }
  bowedHead(hand, -0.34, -5.14, -0.2, 0.8);
  return plate;
}

/** The round base and, where there is room, the pedestal below it. Its top is y = 0. */
export function plinth(q: number, weight: number, pedestal: boolean): Plate {
  const plate = new Plate();
  const [rx, ry, deep] = [3.3 * q, 0.3 * q, BASE_TALL * q];
  if (pedestal) {
    const [x0, x1, top, foot] = [-3.72 * q, 3.72 * q, deep, deep + PEDESTAL_TALL * q];
    const block: Pt[] = [[x0, top + 0.16 * q], [x1, top + 0.16 * q], [x1, foot], [x0, foot]];
    plate.cover(block);
    lines(plate, block, Math.PI / 2, 2.6, weight * 0.5, { tone: (x) => 0.02 + 0.75 * Math.max(0, x / x1) ** 1.6 });
    plate.contour(block, weight * 0.9, weight * 1.9);
    plate.cut([[x0 + 0.28 * q, top + 0.34 * q], [x1 - 0.28 * q, top + 0.34 * q], [x1 - 0.28 * q, foot + 2]], weight * 0.75);
    plate.cut([[x0 + 0.28 * q, top + 0.34 * q], [x0 + 0.28 * q, foot + 2]], weight * 0.75);
    const slab: Pt[] = [[x0 - 0.16 * q, top - 0.04 * q], [x1 + 0.16 * q, top - 0.04 * q], [x1 + 0.16 * q, top + 0.16 * q], [x0 - 0.16 * q, top + 0.16 * q]];
    plate.cover(slab);
    lines(plate, slab, 0, 2.1, weight * 0.5, { tone: (_x, y) => (y > top + 0.08 * q ? 0.8 : 0.1) });
    plate.contour(slab, weight * 0.9, weight * 1.9);
  }
  const drum: Pt[] = [...ellipse(0, 0, rx, ry, 0, Math.PI, TAU, 24), ...ellipse(0, deep, rx, ry, 0, 0, Math.PI, 24)];
  plate.cover(drum);
  lines(plate, [...ellipse(0, 0, rx, ry, 0, Math.PI, 0, 24), ...ellipse(0, deep, rx, ry, 0, 0, Math.PI, 24)], Math.PI / 2, 2.4, weight * 0.5, { tone: (x) => 0.06 + 0.9 * Math.max(0, x / rx) ** 1.4 });
  plate.cut(ellipse(0, 0, rx, ry, 0, 0, TAU, 40), () => weight * 0.9);
  plate.cut(ellipse(0, deep, rx, ry, 0, 0, Math.PI, 24), (t) => weight * (1.1 + 0.9 * (1 - t)));
  plate.cut([[-rx, 0], [-rx, deep]], () => weight * 0.9);
  plate.cut([[rx, 0], [rx, deep]], () => weight * 1.8);
  /* a little shade where the figure stands */
  lines(plate, ellipse(0.3 * q, 0.02 * q, rx * 0.72, ry * 0.7, 0, 0, TAU, 24), 0, 2.2, weight * 0.45, { tone: (x) => 0.25 + 0.5 * (x / rx) });
  return plate;
}
