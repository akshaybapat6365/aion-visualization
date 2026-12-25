/*
 * The clock. Its dial has twelve hours of three hundred years each: 11 B.C.
 * stands at six o'clock, 1789 at twelve. All measures are parts of R, the
 * radius of the dial; every plate has the middle of the dial at its origin.
 */

import { Body, Plate, TAU, chance, clamp, curve, ellipse, lengthOf, lerp, profile, resample, smooth } from './engrave';
import type { Ink, Pt } from './engrave';
import { fish } from './fish';
import type { FishDrawing } from './fish';

export const DEG = Math.PI / 180;

/** Radii of the rings, in parts of R. */
export const HUB = 0.6;
export const SKY = 0.92;
export const RIM = 1.04;
export const DOORS = 1.22;
export const DOOR = 0.17;
export const PANEL = 1.46;

/** Angles run clockwise from the top. */
export const polar = (angle: number, r: number): Pt => [Math.sin(angle) * r, -Math.cos(angle) * r];

/** Years to angles: three hundred years are one hour of the dial. Years before Christ are negative. */
export const angleOf = (year: number): number => ((year - 1789) / 300) * 30 * DEG;
export const yearOf = (angle: number): number => 1789 + (angle / DEG / 30) * 300;

const circle = (r: number, count = 120): Pt[] => ellipse(0, 0, r, r, 0, 0, TAU, count).slice(0, -1);

function arc(plate: Plate, r: number, from: number, to: number, width: number, ink: Ink = 'line'): void {
  const parts = Math.max(2, Math.ceil(((to - from) * r) / 9));
  plate.cut(Array.from({ length: parts + 1 }, (_, index) => polar(lerp(from, to, index / parts), r)), () => width, ink);
}

/** A round moulding: heavy on the lower right, fine toward the light. */
function moulding(plate: Plate, r: number, thin: number, thick: number, ink: Ink = 'line', sunk = false): void {
  const points = circle(r, Math.max(60, Math.round(r * 0.9)));
  plate.contour(sunk ? points.map(([x, y]) => [-x, -y] as Pt) : points, thin, thick, ink);
}

/** A full round dot. */
export function dot(plate: Plate, x: number, y: number, r: number, ink: Ink = 'line'): void {
  plate.cut(Array.from({ length: 13 }, (_, index) => [x + r * (index / 6 - 1), y] as Pt), (t) => 2 * r * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)), ink);
}

export function star(plate: Plate, [x, y]: Pt, size: number, ink: Ink = 'line'): void {
  for (let ray = 0; ray < 3; ray += 1) {
    const angle = Math.PI / 2 + (ray * Math.PI) / 3;
    const dx = Math.cos(angle) * size;
    const dy = Math.sin(angle) * size;
    plate.cut([[x - dx, y - dy], [x - dx * 0.45, y - dy * 0.45], [x, y], [x + dx * 0.45, y + dy * 0.45], [x + dx, y + dy]], (t) => size * 0.62 * (1 - Math.abs(2 * t - 1)) ** 1.4 + 0.25, ink);
  }
}

/* ---------- the ring of years ---------- */

/** Strokes of the Roman letters that a ring of years needs, in a box from 0 to 1. */
const LETTERS: Record<string, { wide: number; strokes: readonly (readonly [number, number, number, number, number])[] }> = {
  I: { wide: 0.42, strokes: [[0.21, 0, 0.21, 1, 1], [0, 0, 0.42, 0, 0.4], [0, 1, 0.42, 1, 0.4]] },
  D: { wide: 0.86, strokes: [[0.16, 0, 0.16, 1, 1], [0, 0, 0.4, 0, 0.4], [0, 1, 0.4, 1, 0.4]] },
  M: { wide: 1.02, strokes: [[0.12, 0, 0.12, 1, 0.45], [0.12, 0, 0.51, 0.86, 1], [0.51, 0.86, 0.9, 0, 0.45], [0.9, 0, 0.9, 1, 1], [0, 1, 0.26, 1, 0.4], [0.74, 1, 1.02, 1, 0.4]] },
};

/** A Roman numeral that stands on the ring with its foot toward the middle. */
function numeral(plate: Plate, text: string, angle: number, r: number, high: number, weight: number): void {
  const gap = 0.16;
  const wide = [...text].reduce((sum, letter) => sum + LETTERS[letter].wide + gap, -gap);
  let left = -wide / 2;
  const put = (x: number, y: number): Pt => {
    const [px, py] = polar(angle + (x * high) / r, r + (0.5 - y) * high);
    return [px, py];
  };
  for (const letter of text) {
    const { wide: own, strokes } = LETTERS[letter];
    for (const [x0, y0, x1, y1, bold] of strokes) plate.cut([put(left + x0, y0), put(left + x1, y1)], () => weight * (0.7 + 1.5 * bold));
    if (letter === 'D') plate.cut(Array.from({ length: 11 }, (_, index) => {
      const a = -Math.PI / 2 + (Math.PI * index) / 10;
      return put(left + 0.36 + 0.46 * Math.cos(a), 0.5 + 0.5 * Math.sin(a));
    }), (t) => weight * (0.7 + 1.5 * Math.sin(Math.PI * t)));
    left += own + gap;
  }
}

/** The graduated ring: small blocks of twenty-five years, a line for every century, numerals for every five hundred years. */
export function yearRing(R: number, weight: number, small: boolean): Plate {
  const plate = new Plate();
  moulding(plate, RIM * R, weight * 1.1, weight * 2.6);
  moulding(plate, (RIM - 0.018) * R, weight * 0.5, weight * 0.9, 'line', true);
  moulding(plate, SKY * R, weight * 0.8, weight * 1.7, 'line', true);
  const low = (SKY + 0.022) * R;
  moulding(plate, low, weight * 0.45, weight * 0.45, 'shade');
  const pace = small ? 5 : 2.5;
  for (let index = 0; index < 360 / pace; index += 2) arc(plate, ((SKY + 0.011) * R), (index * pace - 178.9) * DEG, ((index + 1) * pace - 178.9) * DEG, 0.013 * R);
  for (let century = 0; century < 36; century += 1) {
    const angle = angleOf(century * 100 || 1);
    const full = century % 5 === 0;
    if (full && !small) continue;
    plate.cut([polar(angle, low), polar(angle, (RIM - (full ? 0.02 : 0.055)) * R)], () => weight * (full ? 1.5 : 0.8));
  }
  if (!small) {
    for (const [text, year] of [['I', 1], ['D', 500], ['M', 1000], ['MD', 1500], ['MM', 2000], ['MMD', 2500], ['MMM', 3000]] as const) numeral(plate, text, angleOf(year), 0.984 * R, 0.052 * R, weight * 0.8);
  }
  return plate;
}

/** Half the distance between the two enlarged dates, in radii of the glass. */
export const GLASS_MARK = 0.435;

/** The hand glass takes in the two marks at twelve. Its handle is turned and fluted. */
export function magnifier(r: number, weight: number): Plate {
  const plate = new Plate();
  const handle = new Plate();
  const grip = new Body([[0.97 * r, 0], [1.94 * r, 0]], profile([0.076, 0.069, 0.052, 0.062, 0.079, 0.093, 0.088, 0.064].map((v) => v * r)));
  handle.form(grip.outline(), weight * 0.8, weight * 1.6);
  handle.round(grip, 2.8, weight * 0.6, { from: 0.18, to: 0.9 });
  for (const v of [-0.58, -0.3, 0.32, 0.69]) handle.cut(grip.edge(v, 0.2, 0.88), weight * (v < 0 ? 0.65 : 1.1));
  for (const [x, high] of [[1.97, 0.065], [1.91, 0.091], [1.87, 0.094], [1.15, 0.084], [1.1, 0.1], [1.04, 0.11]]) {
    handle.form(ellipse(x * r, 0, r * (x > 1.95 ? 0.06 : 0.026), r * high).slice(0, -1), weight * 0.65, weight * 1.35);
  }
  plate.add(handle, 0, 0, 1, 1, -27 * DEG);
  plate.cover(circle(r));
  moulding(plate, r, weight, weight * 2.1);
  moulding(plate, 0.963 * r, weight * 0.45, weight * 0.95, 'shade');
  moulding(plate, 0.9 * r, weight * 0.8, weight * 1.6, 'line', true);
  const cuts = Math.round(r * 1.45);
  for (let i = 0; i < cuts; i += 1) {
    const a = TAU * i / cuts;
    plate.cut([polar(a, 0.912 * r), polar(a + 0.018, 0.953 * r)], () => weight * (i % 4 ? 0.55 : 1.15), 'shade');
  }
  /* The rim seen through the glass, with one division for each year. */
  const at = (x: number, y: number): Pt => [x * r, (y + 0.12 * x * x) * r];
  for (const y of [-0.14, -0.1, 0.045]) {
    const edge = 0.88;
    plate.cut(Array.from({ length: 33 }, (_, i) => at(lerp(-edge, edge, i / 32), y)), () => weight * (y === -0.1 ? 0.6 : 1.2), 'shade');
  }
  for (const i of [-5, -1, 1, 5]) {
    const x = i * GLASS_MARK / 3;
    plate.cut([at(x, -0.1), at(x, 0.045)], () => weight * 1.2, 'shade');
  }
  for (const side of [1, -1]) {
    const x = side * GLASS_MARK;
    const ink = side < 0 ? 'accent' : 'line';
    const bow: Pt[] = side < 0
      ? [[-0.74, -0.49], [-0.65, -0.5], [-0.535, -0.44], [-0.46, -0.315], [x, -0.16]]
      : [[-0.88, -0.15], [-0.55, -0.47], [-0.19, -0.66], [0.16, -0.6], [0.36, -0.38], [x, -0.16]];
    const arc = curve(bow.map(([px, py]) => [px * r, py * r]));
    /* A hair of black separates the crossed arcs. */
    if (side < 0) plate.cover(new Body(arc.slice(2, -2), () => 3 * weight).outline());
    plate.cut(arc, (t) => weight * (1.5 + 0.9 * Math.sin(t * Math.PI)), ink);
    plate.cut([at(x, -0.18), at(x, 0.085)], () => weight * 4.4, ink);
    plate.cut([at(x - 0.065, 0.085), at(x + 0.065, 0.085)], () => weight * 1.5, ink);
    if (r > 90) {
      const y = 0.58 * r;
      plate.cut([[x * r, 0.43 * r], [x * r, y], [side * 37, y]], () => weight, 'shade');
    }
  }
  return plate;
}

/** The dark field of the sky between the ring of years and the middle: hours as thin lines, small stars. */
export function skyRing(R: number, weight: number, small: boolean): Plate {
  const plate = new Plate();
  plate.cover(circle(RIM * R));
  for (let hour = 0; hour < 12; hour += 1) plate.cut([polar(hour * 30 * DEG, HUB * R), polar(hour * 30 * DEG, SKY * R)], () => weight * 0.42, 'shade');
  const random = chance(17);
  for (let index = 0; index < (small ? 70 : 190); index += 1) {
    const at = polar(random() * TAU, lerp(HUB + 0.03, SKY - 0.03, random()) * R);
    const size = lerp(0.5, small ? 0.9 : 1.4, random() ** 3);
    if (size > 1.05) star(plate, at, size * 1.9, 'shade');
    else plate.cut([[at[0] - 0.5, at[1]], [at[0] + 0.5, at[1]]], () => size * 1.4, 'shade');
  }
  return plate;
}

/** The two leaves that close the middle of the dial: a sun pattern of fine rays that is cut in half. */
export function leaves(R: number, weight: number, small: boolean): Plate[] {
  return [-1, 1].map((side) => {
    const plate = new Plate();
    const r = (HUB - 0.012) * R;
    const half = (radius: number): Pt[] => ellipse(0, 0, radius, radius, 0, -Math.PI / 2, side * Math.PI - Math.PI / 2, 48);
    plate.cover(half(r));
    plate.cut(half(r), () => weight * (side > 0 ? 1.7 : 1));
    plate.cut(half(r - 0.03 * R), () => weight * 0.6);
    const rays = small ? 30 : 60;
    for (let ray = 1; ray < rays; ray += 1) {
      const angle = (side * Math.PI * ray) / rays;
      const long = ray % 4 === 0 ? 0.055 : ray % 2 === 0 ? 0.035 : 0.02;
      plate.cut([polar(angle, r - 0.03 * R), polar(angle, r - (0.03 + long) * R)], () => weight * 0.55, 'shade');
    }
    plate.cut([[0, -r], [0, r]], () => weight * 0.5, 'shade');
    return plate;
  });
}

/* ---------- star pictures on the ring ---------- */

const PLACES: readonly (readonly [number, number, number])[] = [
  [0.04, 0.05, 1.2], [0.2, -0.6, 1], [0.3, 0.5, 1.1], [0.42, -0.72, 0.9], [0.52, 0.55, 1], [0.64, -0.15, 1.1], [0.8, 0.3, 0.8], [0.99, 0, 1.3],
];

/** Keep the same eight stars in order. On the open flank the chain follows the narrow strip above the ribs. */
export function constellation(body: Body, size: number, weight: number, open = false) {
  const stars = new Plate();
  const links = new Plate();
  const points = PLACES.map(([u, v]) => {
    const back = smooth(0.04, 0.2, u) * (1 - smooth(0.73, 0.99, u));
    return body.at(u, open ? lerp(u < 0.1 ? -0.57 : v, -0.90 + 0.14 * v, back) : v);
  });
  for (let i = 1; i < points.length; i += 1) {
    const [x, y] = points[i - 1];
    const [endX, endY] = points[i];
    const w = weight * (open ? 1.75 : 1) / Math.hypot(endX - x, endY - y);
    const dx = (y - endY) * w;
    const dy = (endX - x) * w;
    links.cover([[x - dx, y - dy], [x + dx, y + dy], [endX + dx, endY + dy], [endX - dx, endY - dy]]);
  }
  links.cut(points, () => weight * (open ? 1.35 : 0.85));
  points.forEach(([x, y], i) => {
    const r = size * PLACES[i][2];
    if (open) stars.cover(ellipse(x, y, r * 0.82, r * 0.82));
    star(stars, [x, y], r);
  });
  return { stars, links };
}

/** The empty silhouette left by the second fish. Keep its forked tail and the exact bend of its back. */
function vacancy({ body, tailEdge }: FishDrawing, weight: number, small: boolean): Plate {
  const plate = new Plate();
  const edge = [...body.edge(-1), ...curve(tailEdge), ...body.edge(1).reverse()];
  plate.cover(edge);
  const points = resample(edge, Math.round(lengthOf(edge) / (small ? 3.05 : 4.65)));
  for (const [x, y] of points) dot(plate, x, y, weight * 1.15);
  return plate;
}

/** A fish that swims clockwise along the ring from one year to another, with its back to the rim. */
export function ringFish(R: number, from: number, to: number, high: number, weight: number, small: boolean, second = false) {
  const a = angleOf(from);
  const b = angleOf(to);
  const r = 0.755 * R;
  const long = (b - a) * r;
  const spine = Array.from({ length: 13 }, (_, index) => {
    const [x, y] = polar((index / 12 - 0.5) * (b - a), r);
    return [x / long, y / long] as Pt;
  });
  const drawing = fish({ length: long, height: high * R, scale: small ? 4.4 : 7.6, weight: weight * 0.9, spine, fins: 1.05 });
  const plate = new Plate();
  const stars = new Plate();
  /* the fish is drawn with its nose to the left; on the ring it swims the other way */
  plate.add(drawing.plate, 0, 0, -1, 1, (a + b) / 2);
  const own = constellation(drawing.body, small ? 2.5 : 4.4, weight);
  stars.add(own.stars, 0, 0, -1, 1, (a + b) / 2);
  const links = second ? new Plate().add(own.links, 0, 0, -1, 1, (a + b) / 2) : null;
  const empty = second ? new Plate().add(vacancy(drawing, weight, small), 0, 0, -1, 1, (a + b) / 2) : null;
  return { plate, stars, links, empty };
}

/** What comes after the Fishes: the jar of the Water Carrier and the stream that runs from it along the ring. */
export function waterCarrier(R: number, weight: number, small: boolean): Plate {
  const plate = new Plate();
  const mid = 0.755 * R;
  const rows = small ? 5 : 9;
  for (let row = 0; row < rows; row += 1) {
    const v = row / (rows - 1) - 0.5;
    const end = lerp(166, 172, Math.sin(row * 2.4) * 0.5 + 0.5);
    const parts = 60;
    plate.cut(Array.from({ length: parts + 1 }, (_, index) => {
      const t = index / parts;
      const spread = lerp(0.045, 0.2, smooth(0, 0.6, t));
      const wave = 0.016 * Math.sin(t * 26 + row * 0.35) * smooth(0, 0.12, t);
      return polar(lerp(77, end, t) * DEG, mid + (v * spread + wave) * R);
    }), (t) => weight * (row % 2 ? 0.55 : 0.95) * Math.min(1, 0.4 + 8 * t) * Math.min(1, 0.05 + 6 * (1 - t)), row % 2 ? 'shade' : 'line');
  }
  /* the jar lies on its side, its mouth to the stream */
  const jar = new Plate();
  const s = 0.27 * R;
  const body = new Body([[-0.62 * s, 0], [0, 0], [0.62 * s, 0]], profile([0.16, 0.2, 0.34, 0.4, 0.37, 0.27, 0.15, 0.12, 0.2].map((w) => w * s)), undefined, 40);
  const outline = body.outline(0, 1, 36);
  for (const side of [-1, 1]) jar.cut(curve([[0.5 * s, side * 0.13 * s], [0.4 * s, side * 0.4 * s], [0.12 * s, side * 0.42 * s], [0.02 * s, side * 0.34 * s]]), () => weight * 1.6);
  jar.cover(outline);
  jar.round(body, small ? 3 : 4, weight * 0.7, { bulge: 0.3, lift: 0.08 });
  for (const u of [0.1, 0.3, 0.66, 0.9]) jar.cut([-1, -0.5, 0, 0.5, 1].map((v) => body.at(u + 0.03 * (1 - v * v), v)), () => weight);
  jar.contour(outline, weight * 0.8, weight * 1.7);
  const [x, y] = polar(64 * DEG, mid);
  plate.add(jar, x, y, 1, 1, 64 * DEG);
  for (const [angle, r] of [[58, 0.73], [66, 0.8], [90, 0.7], [104, 0.8], [122, 0.72], [139, 0.79], [156, 0.74]] as const) star(plate, polar(angle * DEG, r * R), small ? 2.2 : 3.8);
  return plate;
}

/* ---------- doors ---------- */

/** The frame of a small round door, centred on itself. r is the radius of its opening. */
export function doorFrame(r: number, weight: number, small: boolean): Plate {
  const plate = new Plate();
  plate.cover(circle(r * 1.16, 44));
  plate.contour(circle(r * 1.16, 44), weight * 0.8, weight * 1.9);
  plate.contour(circle(r, 44).map(([x, y]) => [-x, -y] as Pt), weight * 0.7, weight * 1.4);
  const beads = small ? 12 : 24;
  for (let bead = 0; bead < beads; bead += 1) {
    const angle = ((bead + 0.5) * TAU) / beads;
    plate.cut([polar(angle, r * 1.05), polar(angle, r * 1.11)], () => weight * 1.1, 'shade');
  }
  return plate;
}

/** The distant clock retains just its original boards and central seam. */
export function distantLeaf(r: number, weight: number, small: boolean): Plate {
  const plate = new Plate();
  const outline = ellipse(r, 0, r, r, 0, Math.PI / 2, Math.PI * 1.5, 30);
  plate.cover(outline);
  const boards = small ? 4 : 7;
  for (let board = 1; board < boards; board += 1) {
    const x = (r * board) / boards;
    const high = Math.sqrt(Math.max(0, r * r - (x - r) ** 2)) * 0.98;
    const free = 0.42 * r * smooth(0.05, 0.6, x / r);
    for (const side of [-1, 1]) if (high > free + 2) plate.cut([[x, side * high], [x, side * free]], (t) => weight * 0.75 * (1 - 0.7 * t), 'shade');
  }
  plate.cut([[r, -r], [r, r]], () => weight * 1.1);
  return plate;
}

/** One half of a round oak door. The pin of each strap lies on the same upright chord. */
export function doorLeaf(r: number, weight: number, small: boolean): Plate {
  const plate = new Plate();
  const at = (x: number, y: number): Pt => [r * x, r * y];
  const edge = ellipse(r, 0, r, r, 0, Math.PI / 2, Math.PI * 1.5, 30);
  plate.cover(edge);
  plate.cut(edge, () => weight * 0.9, 'shade');
  for (const x of (small ? [0.28, 0.61] : [0.18, 0.41, 0.66])) {
    const high = Math.sqrt(1 - (1 - x) ** 2) * 0.98;
    plate.cut([at(x, -high), at(x, high)], () => weight * 0.84, 'shade');
    if (!small) {
      plate.cut([at(x + 0.043, -high), at(x + 0.043, high)], (t) => weight * (0.6 - 0.4 * t), 'shade');
      plate.cut(curve([at(x + 0.098, -high * 0.85), at(x + 0.11, -0.15), at(x + 0.09, 0.21), at(x + 0.1, high * 0.7)]), weight * 0.44, 'shade');
    }
  }
  for (const y of [-0.53, 0.53]) {
    const strap = (x: number, dy: number): Pt => at(x, y + dy);
    plate.form([strap(0.15, -0.074), strap(0.64, -0.04), strap(0.72, -0.076), strap(0.83, 0),
      strap(0.72, 0.076), strap(0.64, 0.04), strap(0.15, 0.074)], weight * 0.8, weight * 1.2);
    plate.cut([strap(0.15, -0.12), strap(0.15, 0.12)], () => weight * 2.3);
    if (!small) for (const x of [0.3, 0.51, 0.72]) dot(plate, ...strap(x, 0), 0.81 * weight);
  }
  plate.cut([at(0.967, -0.997), at(0.967, 0.997)], () => weight * 1.32);
  plate.form(ellipse(0.802 * r, 0.07 * r, 0.1 * r, 0.127 * r).slice(0, -1), weight, weight * 1.8);
  dot(plate, ...at(0.802, -0.078), Math.max(0.049 * r, weight * 1.3));
  return plate;
}

/* ---------- the works ---------- */

export interface GearLook {
  r: number;
  teeth: number;
  arms: number;
  weight: number;
  /** Curved arms. */
  swept?: boolean;
  small?: boolean;
  /** Turn of the arms against the teeth, in degrees. */
  phase?: number;
}

/** A toothed wheel: teeth, a rim with close radial shading, arms and a hub. */
export function gear({ r, teeth, arms, weight, swept, small, phase = 0 }: GearLook): Plate {
  const plate = new Plate();
  const pitch = TAU / teeth;
  const tall = Math.min(r * 0.15, (r * pitch) / 2.1);
  const outer = r + tall / 2;
  const root = r - tall / 2;
  const rim = root - r * (r > 40 ? 0.13 : 0.18);
  const hub = r * 0.17;
  const outline: Pt[] = [];
  for (let tooth = 0; tooth < teeth; tooth += 1) {
    const a = tooth * pitch;
    outline.push(polar(a - pitch * 0.27, root), polar(a - pitch * 0.17, outer), polar(a + pitch * 0.17, outer), polar(a + pitch * 0.27, root), polar(a + pitch * 0.5, root));
  }
  plate.cover(outline);
  /* the openings between the arms stay black; the wheel behind it would only confuse */
  const armAt = (index: number, t: number): number => (index * TAU) / arms + phase * DEG + (swept ? 0.55 * (1 - t) * (1 - t) : 0);
  for (let index = 0; index < arms; index += 1) {
    const edge = (side: number): Pt[] => Array.from({ length: 11 }, (_, part) => {
      const t = part / 10;
      const radius = lerp(hub * 1.02, rim, t);
      const wide = lerp(0.075, 0.05, Math.sin(Math.PI * t)) * r;
      return polar(armAt(index, t) + (side * wide) / radius, radius);
    });
    const left = edge(-1);
    const right = edge(1);
    plate.cut(left, () => weight * 0.9);
    plate.cut(right, () => weight * 1.5);
    if (!small || r > 45) {
      for (const k of [0.3, 0.62]) plate.cut(left.map((point, spot) => [lerp(right[spot][0], point[0], k), lerp(right[spot][1], point[1], k)] as Pt), () => weight * 0.5, 'shade');
    }
  }
  const lines = Math.round((TAU * rim) / (small ? 3.4 : 4));
  for (let index = 0; index < lines; index += 1) {
    const a = (index * TAU) / lines;
    const dark = 0.5 + 0.5 * Math.cos(a - 2.25);
    const reach = lerp(0.16, 0.92, dark ** 1.3) * (index % 2 ? 0.7 : 1);
    plate.cut([polar(a, rim + (root - rim) * 0.05), polar(a, rim + (root - rim) * reach)], () => weight * 0.5, 'shade');
  }
  plate.contour(outline, weight * 0.8, weight * 1.7);
  plate.contour(circle(rim, 90).map(([x, y]) => [-x, -y] as Pt), weight * 0.7, weight * 1.6);
  plate.form(circle(hub, 30), weight * 0.8, weight * 1.6);
  plate.contour(circle(hub * 0.62, 24), weight * 0.5, weight);
  dot(plate, 0, 0, hub * 0.26);
  return plate;
}

/* ---------- planets, sun and hands ---------- */

export function saturn(r: number, weight: number): Plate {
  const plate = new Plate();
  const tilt = -0.36;
  const ring = (k: number, from: number, to: number): Pt[] => ellipse(0, 0, r * k, r * k * 0.34, tilt, from, to, 26);
  for (const k of [2.05, 1.78, 1.5]) plate.cut(ring(k, Math.PI, TAU), () => weight * (k > 2 ? 1.3 : 0.8), 'accent');
  const ball = circle(r, 40);
  plate.cover(ball);
  plate.hatch(ball, tilt, r > 9 ? 2.4 : 2, weight * 0.8, { bend: 0.1, ink: 'accent', tone: (x, y) => 0.42 + (x * 0.6 + y * 0.7) / (1.3 * r) });
  plate.contour(ball, weight * 1.1, weight * 2, 'accent');
  plate.cover([...ring(2.12, 0, Math.PI), ...ring(1.42, 0, Math.PI).reverse()]);
  for (const k of [2.05, 1.78, 1.5]) plate.cut(ring(k, 0, Math.PI), () => weight * (k > 2 ? 1.5 : 0.9), 'accent');
  return plate;
}

export function jupiter(r: number, weight: number): Plate {
  const plate = new Plate();
  const ball = circle(r, 40);
  plate.cover(ball);
  for (const [y, wide] of [[-0.56, 0.9], [-0.28, 2.3], [-0.1, 0.8], [0.18, 2.6], [0.42, 0.9], [0.66, 1.4]] as const) {
    const half = Math.sqrt(1 - y * y) * 0.97;
    plate.cut([[-half * r, y * r], [0, (y + 0.05) * r], [half * r, y * r]], () => weight * wide * Math.min(1, r / 11), 'accent');
  }
  plate.contour(ball, weight * 1.1, weight * 2, 'accent');
  return plate;
}

/** A small sun: straight and waved rays take turns. */
export function sun(r: number, weight: number): Plate {
  const plate = new Plate();
  const rays = 16;
  for (let ray = 0; ray < rays; ray += 1) {
    const a = (ray * TAU) / rays;
    const long = ray % 2 ? 1.62 : 2;
    const wave = ray % 2 ? 0.1 : 0;
    const points = Array.from({ length: 9 }, (_, index) => {
      const t = index / 8;
      return polar(a + wave * Math.sin(t * TAU), r * lerp(1.12, long, t));
    });
    plate.cut(points, (t) => r * (ray % 2 ? 0.2 : 0.3) * (1 - t) + 0.4, 'accent');
  }
  plate.cover(circle(r, 36));
  plate.contour(circle(r, 36), weight * 1.2, weight * 2, 'accent');
  dot(plate, 0, 0, r * 0.62, 'accent');
  return plate;
}

/** A pierced hand that points up; its shaft ends at the given length. */
export function hand(long: number, weight: number, small: boolean, counterweight = 1): Plate {
  const plate = new Plate();
  const w = small ? 0.03 : 0.024;
  const half: Pt[] = [[0, long], [w * 0.55, long * 0.9], [w * 0.7, long * 0.72], [w * 1.7, long * 0.6], [w * 0.75, long * 0.48], [w * 1.1, long * 0.2], [w * 1.8, 0.02 * long]].map(([x, y], index) => [index ? x * long * 1.25 : 0, -y] as Pt);
  const right = curve(half);
  const outline = [...right, ...right.map(([x, y]) => [-x, y] as Pt).reverse()];
  plate.form(outline, weight * 1.1, weight * 1.8, 'accent');
  plate.hatch(outline, 1.2, small ? 2.2 : 2.6, weight * 0.8, { ink: 'accent', tone: (x) => 0.35 + x / (0.05 * long) });
  /* the counterweight below the axle */
  const tail = long * counterweight;
  plate.cut([[0, 0], [0, tail * 0.2]], () => weight * 2.4, 'accent');
  plate.cut(ellipse(0, tail * 0.25, tail * 0.05, tail * 0.05, 0, -Math.PI * 0.42, Math.PI * 1.42, 26), (t) => weight * (1 + 2.6 * Math.sin(Math.PI * t)) * Math.sqrt(counterweight), 'accent');
  return plate;
}

/** The axle in the middle of the dial. */
export function boss(r: number, weight: number): Plate {
  const plate = new Plate();
  plate.form(circle(r, 36), weight * 0.9, weight * 2, 'accent');
  plate.contour(circle(r * 0.64, 26), weight * 0.7, weight * 1.2, 'accent');
  dot(plate, 0, 0, r * 0.3, 'accent');
  return plate;
}

/* ---------- the wind rose ---------- */

/** Sixteen points in three orders. Each point is a ridge: one side lies in the light, one in shadow. */
export function windRose(R: number, weight: number, small: boolean): Plate {
  const plate = new Plate();
  const point = (angle: number, long: number, wide: number): void => {
    const tip = polar(angle, long);
    for (const side of [-1, 1]) {
      const joint = polar(angle + side * wide, long * 0.24);
      const half: Pt[] = [tip, joint, [0, 0]];
      plate.cover(half);
      /* the side in shadow closes up with lines that run along the point */
      if (side > 0) {
        const rows = Math.max(3, Math.round((long * 0.24 * Math.sin(wide)) / (small ? 1.9 : 2.7)));
        for (let row = 1; row < rows; row += 1) {
          const k = row / rows;
          plate.cut([[tip[0] * (1 - k * 0.1) + joint[0] * k * 0.1, tip[1] * (1 - k * 0.1) + joint[1] * k * 0.1], [joint[0] * k, joint[1] * k]], (t) => weight * lerp(0.4, 1.05, t));
        }
      }
      plate.cut([tip, joint], () => weight * (side > 0 ? 1.8 : 1));
      plate.cut([joint, [0, 0]], () => weight * 0.8);
    }
    plate.cut([tip, [0, 0]], () => weight * 1.2);
  };
  for (let index = 0; index < 16; index += 2) point((index + 1) * 22.5 * DEG, 0.5 * R, 11.5 * DEG);
  for (let index = 0; index < 4; index += 1) point((index * 90 + 45) * DEG, 0.68 * R, 22 * DEG);
  for (let index = 0; index < 4; index += 1) point(index * 90 * DEG, 0.9 * R, 26 * DEG);
  return plate;
}

/* ---------- the case ---------- */

const line = (plate: Plate, x0: number, y0: number, x1: number, y1: number, width: number, ink: Ink = 'line'): void => {
  plate.cut([[x0, y0], [(x0 + x1) / 2, (y0 + y1) / 2], [x1, y1]], () => width, ink);
};

/** A pointed arch over a base line: the outline from the left foot over the tip to the right foot. */
function lancet(x: number, base: number, wide: number, spring: number): Pt[] {
  const half = wide / 2;
  const reach = wide * 0.98;
  const side = (way: number): Pt[] => Array.from({ length: 9 }, (_, index) => {
    const angle = lerp(0, Math.acos((reach - half) / reach), index / 8);
    return [x + way * (half - reach + reach * Math.cos(angle)), spring - reach * Math.sin(angle)] as Pt;
  });
  return [[x - half, base], ...side(-1), ...side(1).reverse(), [x + half, base]];
}

/** A slender Gothic pinnacle on a foot point: shaft, gable and a spire with crockets. */
function pinnacle(plate: Plate, x: number, foot: number, wide: number, high: number, weight: number): void {
  const half = wide / 2;
  const neck = foot - high * 0.34;
  plate.form([[x - half, foot], [x - half, neck], [x + half, neck], [x + half, foot]], weight * 0.9, weight * 1.7);
  const niche = lancet(x, foot - 0.03 * high, wide * 0.52, neck + 0.12 * high);
  plate.cut(niche, () => weight * 0.9);
  for (let row = 1; row < 5; row += 1) line(plate, x + half * (1 - row * 0.12), foot, x + half * (1 - row * 0.12), neck, weight * 0.5, 'shade');
  const tip: Pt = [x, foot - high];
  plate.form([[x - half * 1.24, neck], tip, [x + half * 1.24, neck]], weight * 0.9, weight * 1.7);
  for (let row = 1; row < 5; row += 1) plate.cut([[x + half * 1.24 * (1 - row * 0.22), neck], [lerp(x, x + half * 1.24 * (1 - row * 0.22), 0.12), lerp(tip[1], neck, 0.12)]], (t) => weight * lerp(0.75, 0.3, t), 'shade');
  for (let bud = 1; bud < 6; bud += 1) {
    const t = bud / 6;
    for (const side of [-1, 1]) {
      const bx = x + side * half * 1.24 * t;
      const by = lerp(tip[1], neck, t);
      const size = wide * 0.13;
      plate.cut(curve([[bx, by], [bx + side * size, by - size * 0.3], [bx + side * size * 1.3, by - size * 1.2], [bx + side * size * 0.7, by - size * 1.3]]), (k) => weight * lerp(1.9, 0.9, k));
    }
  }
  plate.cut([[x, tip[1] + 2], [x, tip[1] - wide * 0.4]], () => weight * 1.3);
  plate.cut([[x - wide * 0.17, tip[1] - wide * 0.17], [x + wide * 0.17, tip[1] - wide * 0.17]], () => weight * 1.5);
}

export interface CaseLook {
  R: number;
  weight: number;
  small: boolean;
  /** Width of the towers in parts of R; 0 leaves them out. */
  tower: number;
}

/** The carved case: a square panel round the doors, a cornice with a row of leaves, two towers with blind arches. */
export function clockCase({ R, weight, small, tower }: CaseLook): Plate {
  const plate = new Plate();
  const p = PANEL * R;
  const top = -1.5 * R;
  const foot = 1.86 * R;
  const wall = tower > 0 ? tower * R : 0.1 * R;
  for (const side of [-1, 1]) {
    const at = (x: number): number => side * (p + x * wall);
    const strip = (a: number, b: number, y0: number, y1: number): Pt[] => [[at(a), y0], [at(b), y0], [at(b), y1], [at(a), y1]];
    plate.cover(strip(0, 1, top - 0.1 * R, foot));
    for (const [x, bold] of (tower > 0 ? [[0, 1.5], [0.09, 0.6], [0.16, 0.9], [0.84, 0.9], [0.91, 0.6], [1, 1.9]] : [[0, 1.4], [0.35, 0.6], [1, 1.2]]) as [number, number][]) line(plate, at(x), top, at(x), foot, weight * bold);
    if (tower > 0) {
      /* three storeys of blind tracery */
      const inner = 0.68 * wall;
      const mid = at(0.5);
      const storeys: readonly (readonly [number, number])[] = [[-1.42, -0.5], [-0.42, 0.5], [0.58, 1.5]];
      for (const [y0, y1] of storeys) {
        const base = y1 * R;
        const high = y0 * R;
        const arch = lancet(mid, base, inner * 0.9, high + inner * 0.98);
        plate.cut(arch, () => weight * 1.4);
        plate.cut(lancet(mid, base, inner * 0.72, high + inner * 0.98), () => weight * 0.7);
        for (const half of [-1, 1]) {
          const x = mid + half * inner * 0.18;
          plate.cut(lancet(x, base, inner * 0.33, high + inner * 1.24), () => weight * 0.85);
          /* the hollow of the arch lies in shadow */
          for (let row = 0; row < 3; row += 1) {
            const sx = x + inner * (0.135 - row * 0.045);
            line(plate, sx, base - 2, sx, high + inner * (1.12 - row * 0.05), weight * 0.5, 'shade');
          }
        }
        plate.cut(ellipse(mid, high + inner * 0.62, inner * 0.13, inner * 0.13), () => weight * 0.85);
        for (let leaf = 0; leaf < 4; leaf += 1) plate.cut(ellipse(mid + Math.cos(leaf * Math.PI * 0.5) * inner * 0.06, high + inner * 0.62 + Math.sin(leaf * Math.PI * 0.5) * inner * 0.06, inner * 0.05, inner * 0.05, 0, 0, TAU, 10), () => weight * 0.5, 'shade');
        for (const y of [base + 0.02 * R, base + 0.045 * R]) line(plate, at(0), y, at(1), y, weight * (y > base + 0.03 * R ? 1.5 : 0.8));
      }
      /* the outer edge is round and turns away from the light */
      const rows = Math.round((foot - top) / (small ? 4 : 5));
      for (let row = 0; row < rows; row += 1) {
        const y = lerp(top, foot, row / rows);
        const long = (side > 0 ? 0.09 : 0.055) * (row % 2 ? 0.7 : 1);
        line(plate, at(side > 0 ? 1 : 0), y, at(side > 0 ? 1 - long : long), y, weight * 0.5, 'shade');
      }
    }
  }
  /* the frame of the panel */
  for (const [k, bold] of [[1, 1.3], [0.985, 0.55]] as const) {
    line(plate, -p * k, -p * k, p * k, -p * k, weight * bold);
    line(plate, -p * k, p * k, p * k, p * k, weight * bold);
  }
  /* cornice */
  const wide = p + wall;
  const c0 = top - 0.1 * R;
  plate.cover([[-wide * 1.03, c0], [wide * 1.03, c0], [wide * 1.03, top], [-wide * 1.03, top]]);
  for (const [y, k, bold] of [[c0, 1.035, 1.7], [c0 + 0.025 * R, 1.03, 0.7], [top - 0.018 * R, 1.012, 0.7], [top, 1.005, 1.6]] as const) line(plate, -wide * k, y, wide * k, y, weight * bold);
  const teeth = Math.round((2 * wide) / (small ? 6 : 9));
  for (let tooth = 0; tooth < teeth; tooth += 1) {
    const x = lerp(-wide, wide, (tooth + 0.5) / teeth);
    line(plate, x, c0 + 0.032 * R, x, top - 0.026 * R, (wide / teeth) * 0.8, 'shade');
  }
  /* a row of leaves on the cornice, a pinnacle over each tower */
  const buds = small ? 14 : 26;
  for (let bud = 0; bud < buds; bud += 1) {
    const x = lerp(-p * 0.96, p * 0.96, (bud + 0.5) / buds);
    const s = (0.92 * p) / buds;
    plate.form(curve([[x - s * 0.5, c0], [x - s * 0.72, c0 - s * 0.9], [x - s * 0.2, c0 - s * 0.95], [x, c0 - s * 1.7], [x + s * 0.2, c0 - s * 0.95], [x + s * 0.72, c0 - s * 0.9], [x + s * 0.5, c0]], false, 4), weight * 0.7, weight * 1.2);
  }
  for (const side of [-1, 1]) pinnacle(plate, side * (p + (tower > 0 ? 0.5 * wall : 0)), c0, tower > 0 ? 0.24 * R : 0.17 * R, tower > 0 ? 0.8 * R : 0.66 * R, weight);
  /* foot of the case */
  for (const [y, bold] of [[1.6, 0.8], [1.64, 1.6], [1.8, 0.8]] as const) line(plate, -p, y * R, p, y * R, weight * bold);
  for (let panel = 0; panel < 6; panel += 1) {
    const x = lerp(-p, p, (panel + 0.5) / 6);
    plate.cut(ellipse(x, 1.72 * R, 0.055 * R, 0.055 * R), () => weight * 0.9);
  }
  return plate;
}

/** Fine level lines of a dark wall round a middle, with a gap for a word. */
export function duskLines(wide: number, high: number, gap: number, weight: number, free: readonly [number, number, number, number]): Plate {
  const plate = new Plate();
  const random = chance(41);
  const rows = Math.round(high / gap);
  for (let row = 0; row <= rows; row += 1) {
    const y = -high + (row / rows) * high;
    const k = clamp((row / rows) * 1.02 + 0.02);
    const half = wide * Math.sqrt(Math.max(0, 1 - (1 - k) ** 2)) * lerp(0.82, 1.02, random());
    const shift = (random() - 0.5) * wide * 0.1;
    const inGap = y > free[1] && y < free[3];
    const runs: (readonly [number, number])[] = inGap ? [[-half + shift, Math.min(free[0], half + shift)], [free[2], half + shift]] : [[-half + shift, half + shift]];
    for (const [from, to] of runs) {
      if (to - from < 6) continue;
      plate.cut(Array.from({ length: 25 }, (_, index) => [lerp(from, to, index / 24), y + 0.5 * Math.sin((index / 24) * 9 + row)] as Pt), (t) => {
        const x = lerp(from, to, t) - shift;
        return weight * (row % 2 ? 0.75 : 1.1) * clamp(2.2 * (1 - Math.abs(x) / half)) * Math.min(1, 0.2 + 8 * Math.min(t, 1 - t));
      });
    }
  }
  return plate;
}
