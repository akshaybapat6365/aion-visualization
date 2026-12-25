/* The Star of the Sea, the magnet and the remora, and the water. */

import { Body, Plate, TAU, chance, clamp, curve, ellipse, lerp, place, profile, smooth } from '../aion/engrave';
import type { Ink, Pt } from '../aion/engrave';
import { fish } from '../aion/fish';
import { deer } from '../paradise/beasts';
import { Plate as OtherPlate } from '../paradise/engrave';
import { arm, cloth, head } from '../paradise/people';
import type { HeadLook } from '../paradise/people';
import { GILT, borrow, clear, drops, night, picture, rock, spark, spot, swells, tuft, water } from './kit';
import { FIELD, circle } from './medal';
import type { Picture } from './medal';

/* ---------- the starfish ---------- */

/** A starfish with five arms, rows of knobs along them and round shading. */
function starfish(plate: Plate, w: number, x: number, y: number, r: number, options: { flat?: number; turn?: number; dark?: number; ink?: Ink; heart?: Ink } = {}): Pt[] {
  const { flat = 1, turn = 0, dark = 0, ink = 'line', heart = 'line' } = options;
  const squash = (points: readonly Pt[]): Pt[] => points.map(([px, py]) => [px, y + (py - y) * flat] as Pt);
  const arms = Array.from({ length: 5 }, (_, index) => {
    const angle = -Math.PI / 2 + turn + (index / 5) * TAU;
    const bow = [0.12, -0.16, 0.1, -0.12, 0.17][index];
    const to = (t: number): Pt => {
      const lean = angle + bow * t * t * 1.6;
      return [x + Math.cos(lean) * r * t, y + Math.sin(lean) * r * t];
    };
    return new Body(squash([to(0), to(0.35), to(0.7), to(1)]), profile([0.36, 0.31, 0.25, 0.19, 0.145, 0.1, 0.035].map((part) => part * r * lerp(1, flat, 0.45))), undefined, 50);
  });
  /* where the edges of two arms meet */
  const valley = 0.3;
  const outline = arms.flatMap((body) => [...body.edge(-1, valley, 1, 26), ...body.edge(1, valley, 1, 26).reverse()]);
  plate.halo(outline, w * 2.2);
  for (const body of arms) {
    plate.round(body, 2.2 * w, w * 0.72, { from: 0.16, lift: 0.06 + dark, bulge: 0.5 });
    /* knobs: a row in the middle and one on each side */
    const count = Math.round(r / Math.max(5.4, 4.6 * w));
    for (let knob = 0; knob < count; knob += 1) {
      const u = lerp(0.12, 0.95, knob / (count - 1));
      for (const v of [0, -0.52, 0.52]) {
        const [px, py] = body.at(u + (v ? 0.03 : 0), v);
        const size = lerp(0.034, 0.014, u) * r * (v ? 0.8 : 1.15);
        plate.cover(circle(size * 1.7, 10, px, py));
        spot(plate, px, py, Math.max(0.9, size), v > 0 && !dark ? 'shade' : ink);
      }
    }
    for (const v of [-0.86, 0.86]) for (let dash = 0; dash < count; dash += 1) {
      const u = lerp(0.3, 0.97, dash / (count - 1));
      plate.cut([body.at(u, v * 0.92), body.at(u + 0.012, v * 1.14)], w * 0.9, ink);
    }
  }
  plate.contour(outline, w * 1.05, w * 2.1, ink);
  /* the middle */
  for (let ring = 2; ring >= 0; ring -= 1) {
    const reach = r * (0.045 + ring * 0.062);
    const many = ring === 0 ? 1 : 5 + ring * 4;
    for (let knob = 0; knob < many; knob += 1) {
      const angle = (knob / many) * TAU + ring;
      const [px, py] = ring === 0 ? [x, y] : [x + Math.cos(angle) * reach, y + Math.sin(angle) * reach * flat];
      plate.cover(circle(r * 0.036, 10, px, py));
      spot(plate, px, py, r * (ring === 0 ? 0.05 : 0.026), ring === 0 ? heart : ink);
    }
  }
  return outline;
}

/** Weed that sways upward from the bottom. */
function kelp(plate: Plate, w: number, x: number, y: number, h: number, seed: number): void {
  const random = chance(seed);
  const stem = new Body(Array.from({ length: 7 }, (_, index) => [x + Math.sin(index * 1.25 + seed) * h * 0.06, y - (h * index) / 6] as Pt), () => 0.9, undefined, 60);
  for (let leaf = 13; leaf >= 0; leaf -= 1) {
    const u = 0.06 + (leaf / 14) * 0.92;
    const side = leaf % 2 ? 1 : -1;
    const [px, py] = stem.at(u, 0);
    const long = h * lerp(0.27, 0.13, u) * lerp(0.85, 1.2, random());
    const angle = -Math.PI / 2 + side * lerp(0.85, 0.4, u);
    const blade = new Body(place([[0, 0], [long * 0.45, side * long * 0.1], [long, -side * long * 0.05]], px, py, 1, 1, angle), (t) => long * 0.11 * Math.sin(Math.PI * clamp(0.05 + 0.95 * t)) ** 0.7, undefined, 24);
    const shape = blade.outline(0, 1, 14);
    plate.halo(shape, w * 0.7);
    plate.cut(blade.edge(0, 0, 0.92, 10), w * 0.75, 'shade');
    plate.contour(shape, w * 0.75, w * 1.4);
  }
  plate.cut(stem.edge(0, 0, 0.98, 30), () => w * 1.6);
}

const bubble = (plate: Plate, w: number, x: number, y: number, r: number, ink: Ink = 'line'): void => {
  const shape = circle(r, Math.max(14, Math.round(r * 4)), x, y);
  plate.halo(shape, w * 0.8);
  plate.contour(shape, w * 0.8, w * 1.6, ink);
  if (r > 2.6) plate.cut(ellipse(x, y, r * 0.62, r * 0.62, 0, 3.5, 4.7, 8), w * 1.1, ink);
  if (r > 5) for (const k of [0.78, 0.58]) plate.cut(ellipse(x, y, r * k, r * k, 0, 0.35, 1.5, 9), w * 0.7, 'shade');
};

/** The fire of love: the star lies on the ground of the sea, and its warm rays reach the surface. */
export function starBright(w: number): Picture {
  const { back, front } = picture();
  const [x, y] = [0, 78];
  const surface = -96;
  /* the light between the rays stays black; the water beside them is gray */
  water(back, w, { top: surface + 16, foot: 70, first: 5, last: 9, swell: 0.7, seed: 8, weight: 0.85, full: 0.5, skip: (px, py) => Math.abs(px) < 40 + (y - py) * 0.62 });
  const count = 27;
  for (let ray = 0; ray < count; ray += 1) {
    const angle = lerp(-Math.PI + 0.36, -0.36, ray / (count - 1));
    const sin = -Math.sin(angle);
    const far = Math.min((y - surface - 4) / Math.max(0.05, sin), 230) * (ray % 2 ? 0.74 : 1);
    const from = 46;
    front.cut([[x + Math.cos(angle) * from, y - sin * from], [x + Math.cos(angle) * far, y - sin * far]], (t) => w * (ray % 2 ? 1.2 : 1.9) * lerp(1, 0.55, t), 'accent');
  }
  /* sky and surface */
  swells(front, w, { y: surface, amp: 9, long: 44, phase: 0.3, deep: 9, seed: 5, skirt: 0 });
  /* the ground: sand in ripples, stones, a shell */
  const sand = curve([[-170, 98], [-110, 90], [-50, 98], [0, 104], [60, 97], [112, 88], [170, 96], [170, 180], [-170, 180]], true, 8);
  front.cover(sand);
  for (let row = 0; row < 14; row += 1) {
    const py = 96 + row * 5 * Math.max(0.9, w * 0.72);
    front.broken(90, (t) => {
      const px = lerp(-160, 160, t);
      return [[px, py + 6 * Math.sin(px * 0.018 + 1) * (1 - row / 14) + 1.6 * Math.sin(px * 0.11 + row)] as Pt, 0.45 + 0.4 * Math.sin(px * 0.05 + row * 1.9) - [0.2, 0.5, 0.3, 0.66][row % 4]];
    }, w * 1.1, row % 2 ? 'line' : 'shade');
  }
  front.cut(curve([[-170, 98], [-110, 90], [-50, 98], [0, 104], [60, 97], [112, 88], [170, 96]], false, 10), w * 1.3);
  kelp(front, w, -112, 98, 118, 3);
  kelp(front, w, -132, 102, 76, 6);
  kelp(front, w, 118, 96, 104, 5);
  for (const [sx, sy, r] of [[-62, 116, 8], [-46, 124, 5], [84, 108, 9], [66, 118, 5.5], [100, 118, 6]] as const) {
    const stone = curve([[sx - r * 1.4, sy + r * 0.4], [sx - r, sy - r * 0.5], [sx, sy - r * 0.8], [sx + r * 1.1, sy - r * 0.4], [sx + r * 1.4, sy + r * 0.4], [sx, sy + r * 0.62]], true, 5);
    front.halo(stone, w);
    front.hatch(stone, 0.5, 2.2 * w, w * 0.7, { tone: (px, py) => 0.3 + (px - sx + py - sy) / (2 * r) });
    front.contour(stone, w * 0.9, w * 1.7);
  }
  for (const [fx, fy, long, way, turn] of [[-66, -18, 42, -1, 0.12], [-92, 14, 32, -1, -0.1], [74, -34, 38, 1, 0.1], [92, 6, 30, 1, -0.12]] as const) {
    const small = fish({ length: long, height: long * 0.17, scale: Math.max(3.7, 3.4 * w), weight: w * 0.95 });
    const shape = place(small.body.outline(0, 1, 20), fx, fy, way, 1, turn);
    front.cut([...shape, shape[0]], () => w * 5, 'gap');
    front.add(small.plate, fx, fy, way, 1, turn);
  }
  starfish(front, w, x, y + 8, 72, { flat: 0.74, turn: 0.06, heart: 'accent' });
  return { back, front };
}

/** The fire without light: the star glows in the black sea, and the water round it boils. */
export function starDark(w: number): Picture {
  const { back, front } = picture();
  night(back, w, { gap: 2.9 });
  const [x, y] = [0, 6];
  /* bubbles crowd round the star and break loose above */
  const random = chance(21);
  const balls: [number, number, number][] = [];
  for (let turn = 0; turn < 1500 && balls.length < 150; turn += 1) {
    const angle = random() * TAU;
    const far = lerp(48, 138, random() ** 0.8);
    const r = lerp(2.4, 11.5, random() ** 2) * lerp(1.1, 0.7, (far - 48) / 90);
    const px = x + Math.cos(angle) * far;
    const py = y + Math.sin(angle) * far * 0.98 - (Math.sin(angle) < 0 ? 6 : 0);
    if (Math.hypot(px, py) > FIELD - r - 2) continue;
    if (balls.some(([bx, by, br]) => Math.hypot(bx - px, by - py) < br + r + 0.8 * w)) continue;
    balls.push([px, py, r]);
  }
  for (const [px, py, r] of balls) bubble(front, w, px, py, r, r > 4.4 ? 'line' : 'shade');
  starfish(front, w, x, y, 88, { turn: 0.06, dark: 0.34, heart: 'accent' });
  return { back, front };
}

/* ---------- the magnet and the remora ---------- */

/** An iron ring that floats: seen at a slant, with a round rim. */
function ironRing(plate: Plate, w: number, x: number, y: number, r: number, slant: number, turn: number): void {
  const wide = r * 0.3;
  const tube = (from: number, to: number, count: number): Body => new Body(ellipse(x, y, r, r * slant, turn, from, to, count), () => wide / 2, undefined, 70);
  for (const [from, to] of [[Math.PI, TAU], [0, Math.PI]] as const) {
    const half = tube(from - 0.04, to + 0.04, 26);
    plate.halo(half.outline(0, 1, 40), w * 0.9);
    plate.round(half, 2.2 * w, w * 0.7, { lift: 0.05, bulge: 0.3 });
    plate.rails(half, 0, 1, w * 0.95, w * 1.8);
  }
}

/** The pull toward home: a magnet hangs in the water, and what belongs to it floats near. */
export function magnetBright(w: number): Picture {
  const { back, front } = picture();
  const [x, y] = [0, -62];
  const poles: readonly (readonly [number, number, number])[] = [[x - 28, y + 42, 1], [x + 28, y + 42, -1]];
  const pull = (px: number, py: number): Pt => {
    let [fx, fy] = [0, 0];
    for (const [qx, qy, sign] of poles) {
      const far = Math.hypot(px - qx, py - qy) || 1;
      fx += (sign * (px - qx)) / far ** 3;
      fy += (sign * (py - qy)) / far ** 3;
    }
    const span = Math.hypot(fx, fy) || 1;
    return [fx / span, fy / span];
  };
  /* the field, as dashes that lie along it */
  const random = chance(6);
  const gap = Math.max(8.4, 6.6 * w);
  for (let gy = -FIELD, row = 0; gy < FIELD; gy += gap * 0.8, row += 1) {
    for (let gx = -FIELD + (row % 2) * gap * 0.5; gx < FIELD; gx += gap) {
      const px = gx + (random() - 0.5) * gap * 0.6;
      const py = gy + (random() - 0.5) * gap * 0.6;
      if (Math.hypot(px, py) > FIELD) continue;
      const near = Math.min(...poles.map(([qx, qy]) => Math.hypot(px - qx, py - qy)));
      const [dx, dy] = pull(px, py);
      const long = gap * lerp(0.62, 0.36, clamp(near / 190));
      (near < 78 ? front : back).cut([[px - dx * long, py - dy * long], [px + dx * long, py + dy * long]], w * lerp(1.9, 0.85, clamp(near / 150)), near < 44 ? 'accent' : near < 96 ? 'line' : 'shade');
    }
  }
  /* the line on which it hangs */
  front.cut([[x, -160], [x, y - 40]], () => w * 5, 'gap');
  front.cut([[x - 0.9, -160], [x - 0.9, y - 40]], () => w * 1.1);
  for (let turn = 0; turn < 18; turn += 1) front.cut([[x - 1.6, -156 + turn * 3.2], [x + 1.6, -154.6 + turn * 3.2]], () => w * 0.9);
  const eyelet = circle(6.4, 26, x, y - 42);
  front.halo(eyelet, w);
  front.contour(eyelet, w * 1.2, w * 2, 'accent');
  front.contour(circle(3.4, 20, x, y - 42), w, w, 'accent');
  /* the horseshoe */
  const bow = new Body([[x - 28, y + 42], [x - 28, y + 18], [x - 28, y - 2], [x - 20, y - 22], [x, y - 30], [x + 20, y - 22], [x + 28, y - 2], [x + 28, y + 18], [x + 28, y + 42]], () => 10.5, undefined, 110);
  const shape = bow.outline(0, 1, 90);
  front.halo(shape, w * 2);
  front.round(bow, 2.4 * w, w * 0.85, { ink: 'accentShade', lift: 0.1, bulge: 0.2 });
  for (const v of [-0.45]) front.cut(bow.edge(v, 0.12, 0.88, 60), () => w * 1.1, 'accent');
  front.contour(shape, w * 1.3, w * 2.6, 'accent');
  for (const [from, to] of [[0, 0.115], [0.885, 1]] as const) {
    const end = bow.outline(from, to, 10);
    front.cover(end);
    front.hatch(end, 0, 1.7 * w, w * 1, { ink: 'accent' });
    front.contour(end, w * 1.2, w * 2, 'accent');
  }
  /* iron rings and fishes on their way */
  ironRing(front, w, x - 28, y + 58, 11, 0.94, 0.1);
  ironRing(front, w, x + 29, y + 59, 11, 0.9, -0.15);
  for (const [rx, ry, r, slant, turn] of [[-6, 40, 12, 0.55, -0.4], [-92, -52, 11, 0.5, 0.7], [98, -30, 12, 0.6, -0.6], [62, 116, 12, 0.5, 0.35], [-60, 104, 10.5, 0.72, -0.2]] as const) ironRing(front, w, rx, ry, r, slant, turn);
  for (const [fx, fy, long, way, turn] of [[-52, 24, 62, -1, 0.52], [-74, 66, 50, -1, 0.62], [50, 28, 60, 1, -0.5], [16, 72, 56, 1, -1.28], [96, 74, 44, 1, -0.7], [-112, 10, 36, -1, 0.2], [116, 4, 38, 1, -0.16], [-22, 98, 40, -1, 1.05]] as const) {
    const swimmer = fish({ length: long, height: long * 0.165, scale: Math.max(4.2, 3.6 * w), weight: w, spine: [[0, 0.02], [0.35, -0.03], [0.7, 0.02], [1, 0]] });
    const outline = place(swimmer.body.outline(0, 1, 24), fx, fy, way, 1, way * turn * -1);
    front.cut([...outline, outline[0]], () => w * 5, 'gap');
    front.add(swimmer.plate, fx, fy, way, 1, way * turn * -1);
  }
  return { back, front };
}

/** The ship stands still: its sails are full, but a tiny fish clings to the rudder. */
export function remoraDark(w: number): Picture {
  const { back, front } = picture();
  const line = 60;
  night(back, w, { gap: 2.9, tone: (_, y) => (y < line ? 1 : -1) });
  /* under the water it is darker still: long waves of lines */
  for (let row = 0; row * 2.6 * w + line < FIELD; row += 1) {
    const y = line + 5 + row * 2.6 * w;
    back.cut(Array.from({ length: 61 }, (_, index) => {
      const x = lerp(-158, 158, index / 60);
      return [x, y + 1.5 * Math.sin(x * 0.07 + row * 0.5)] as Pt;
    }), () => w * 0.85, row % 3 ? 'shade' : 'line');
  }

  /* masts, yards and stays */
  const pole = (points: readonly Pt[], wide: number): void => {
    const body = new Body(points, () => wide, undefined, 40);
    front.halo(body.outline(0, 1, 20), w * 1.2);
    front.cut(body.edge(0.3, 0, 1, 20), () => w * 0.8, 'shade');
    front.rails(body, 0, 1, w, w * 1.8);
  };
  for (const [a, b] of [[[4, -138], [-118, 14]], [[4, -138], [122, 0]], [[4, -138], [86, 20]], [[-92, -44], [-136, 4]]] as const) front.cut([a, b], () => w * 0.95, 'line');
  pole([[2, 30], [4, -146]], 2.6);
  pole([[-84, 30], [-98, -52]], 2);
  /* the sails swell away from the wind */
  const sail = (x0: number, x1: number, y0: number, y1: number, belly: number, strips: number): void => {
    const at = (u: number, v: number): Pt => [lerp(x0, x1, u) - belly * Math.sin(Math.PI * v) ** 0.9 * (1 - 0.35 * u) + (v * v * 6) * (0.5 - u), lerp(y0, y1, v) + 7 * Math.sin(Math.PI * u) * (v - 0.35) * 2];
    const side = (u: number, back2 = false): Pt[] => {
      const run = Array.from({ length: 21 }, (_, index) => at(u, index / 20));
      return back2 ? run.reverse() : run;
    };
    const outline = [...Array.from({ length: 13 }, (_, index) => at(index / 12, 0)), ...side(1), ...Array.from({ length: 13 }, (_, index) => at(1 - index / 12, 1)), ...side(0, true)];
    front.halo(outline, w * 1.8);
    const rows = Math.round(Math.abs(y1 - y0) / (2.5 * w));
    for (let row = 1; row < rows; row += 1) {
      const v = row / rows;
      const wait = [0.22, 0.66, 0.42, 0.84][row % 4];
      front.broken(26, (t) => [at(t, v), 0.08 + 0.9 * smooth(0.3, 1.05, t) + 0.18 * Math.sin(t * strips * TAU) + 0.12 * Math.cos(v * 9) - wait], w * 0.85, 'shade');
    }
    for (let strip = 1; strip < strips; strip += 1) front.cut(side(strip / strips), w * 1.05);
    for (const v of [0.3, 0.62]) front.cut(Array.from({ length: 13 }, (_, index) => at(index / 12, v)), () => w * 0.9, 'line');
    front.contour(outline, w * 1.1, w * 2.3);
  };
  sail(-52, 62, -116, -4, 30, 7);
  sail(-126, -76, -50, 6, 14, 4);
  pole([[-60, -116], [4, -121], [72, -116]], 2.5);
  pole([[-130, -47], [-98, -53], [-70, -52]], 1.9);
  /* a pennant */
  const flag = curve([[4, -146], [-14, -150], [-32, -142], [-50, -146], [-32, -137], [-14, -140], [4, -138]], true, 5);
  front.halo(flag, w);
  front.hatch(flag, 0.1, 2 * w, w * 0.8);
  front.contour(flag, w, w * 1.4);

  /* the hull with its planks, the row of shields and the oars */
  const deck = curve([[-142, 16], [-110, 24], [-50, 29], [20, 29], [80, 22], [112, 6], [128, -20], [122, -38], [108, -40]], false, 9);
  const keel = curve([[-150, 46], [-128, 56], [-96, 70], [-40, 80], [30, 80], [84, 72], [116, 48], [134, 12], [138, -20], [128, -46], [108, -40]], false, 9);
  const hull = [...deck, ...[...keel].reverse()];
  front.halo(hull, w * 2);
  const planks = 8;
  for (let plank = 1; plank < planks; plank += 1) {
    const k = plank / planks;
    const course = Array.from({ length: 41 }, (_, index) => {
      const t = index / 40;
      const a = deck[Math.round(t * (deck.length - 1))];
      const b = keel[Math.round(t * (keel.length - 1))];
      return [lerp(a[0], b[0], k), lerp(a[1], b[1], k)] as Pt;
    });
    front.cut(course, () => w * (plank % 2 ? 1.1 : 0.8), plank % 2 ? 'line' : 'shade');
    if (plank > 3) front.cut(course.map(([px, py]) => [px, py + 2.2] as Pt).slice(4, 34), w * 0.8, 'shade');
  }
  front.contour(hull, w * 1.2, w * 2.6);
  for (let shield = 0; shield < 11; shield += 1) {
    const [sx, sy] = [-94 + shield * 15.6, 29 - 5.5 * smooth(6, 11, shield) ** 2 - 4 * smooth(3, 0, shield)];
    const disc = circle(6.6, 24, sx, sy);
    front.halo(disc, w * 0.8);
    front.hatch(disc, 0.7, 2 * w, w * 0.7, { tone: (px, py) => 0.2 + (px - sx + py - sy) / 13 });
    front.contour(disc, w, w * 1.8);
    spot(front, sx, sy, 1.7);
  }
  for (let oar = 0; oar < 9; oar += 1) {
    const ox = -84 + oar * 18;
    front.cut([[ox, 46], [ox - 9, 78]], () => w * 5, 'gap');
    front.cut([[ox, 46], [ox - 8, 72]], () => w * 1.6);
    const blade = place([[-1.4, 0], [1.4, 0], [2.2, 12], [0, 15], [-2.2, 12]], ox - 8, 72, 1, 1, 0.27);
    front.halo(blade, w * 0.6);
    front.contour(blade, w * 0.9, w * 1.4);
  }
  /* the prow has an eye */
  const [px, py] = [-124, 40];
  front.halo(ellipse(px, py, 6.4, 4.2, 0.2, 0, TAU, 20).slice(0, -1), w * 0.6);
  front.contour(ellipse(px, py, 6.4, 4.2, 0.2, 0, TAU, 20).slice(0, -1), w, w * 1.6);
  spot(front, px, py, 2.4);
  /* the water line, quite calm */
  for (const [y, from, to] of [[line + 1, -158, -132], [line + 1, 124, 158], [line + 8, -150, -108], [line + 9, 104, 150]] as const) front.cut([[from, y], [(from + to) / 2, y + 0.8], [to, y]], w * 1.4);

  /* the rudder and the tiny fish that holds the ship */
  const rudder = new Body([[104, -14], [110, 20], [116, 60], [121, 108]], profile([2, 2.2, 3, 7.5, 9, 7]), undefined, 50);
  front.halo(rudder.outline(0, 1, 30), w * 2);
  front.round(rudder, 2.4 * w, w * 0.75, { lift: 0.05 });
  front.contour(rudder.outline(0, 1, 30), w * 1.1, w * 2.1);
  const small = fish({ length: 40, height: 5.8, scale: Math.max(3.6, 3.2 * w), weight: w * 1.1, spine: [[0, 0], [0.3, -0.02], [0.65, 0.05], [1, 0.14]] });
  front.cover(circle(5, 14, 107, 93));
  const shape = place(small.body.outline(0, 1, 20), 112, 94, -1, 1, 0.1);
  front.halo(shape, w * 3);
  front.add(small.plate, 112, 94, -1, 1, 0.1, GILT);
  return { back, front };
}

/* ---------- the water ---------- */

/** One who kneels at the water and drinks from the hand. He looks to the left; the knees rest on y = 0. */
function kneeling(w: number, s: number, look: Omit<HeadLook, 'x' | 'y'>, seed: number, reach: Pt): Plate {
  const plate = new OtherPlate();
  const hand = { plate, s, weight: w * 0.95 };
  /* the legs lie under the cloth */
  cloth(hand, [[-0.1, -2.2], [-0.8, -1.4], [-0.95, -0.4], [-0.9, 0]], [[1.05, -2], [1.7, -1.1], [2.3, -0.5], [2.5, 0]], { folds: 7, seed, hem: 0.05, dark: 0.12, start: [0, 0.4] });
  cloth(hand, [[-0.75, -4.05], [-0.98, -3.3], [-0.5, -2.4], [-0.35, -1.7]], [[0.2, -4.25], [0.95, -3.6], [1.12, -2.6], [1.1, -1.8]], { folds: 5, seed: seed + 3, hem: 0.03, dark: 0.02 });
  head(hand, { x: -0.72, y: -4.05, turn: -0.42, look: -0.9, ...look });
  arm(hand, [[-0.3, -3.6], [-1.1, -2.7], reach], { wide: 0.92 });
  return borrow(plate);
}

/** Living water: a spring breaks from the rock, and beasts and people drink from it side by side. */
export function waterBright(w: number): Picture {
  const { back, front } = picture();
  /* hills far away */
  for (const [points, dark] of [[[[-170, 10], [-128, -26], [-86, -8], [-40, -34], [0, 10]], 0], [[[20, 10], [66, -30], [104, -12], [140, -32], [176, 10]], 0.1]] as const) {
    const ridge = curve(points as readonly Pt[], false, 8);
    back.cut(ridge, w * 1.2);
    for (let index = 3; index < ridge.length; index += Math.max(1, Math.round(1.3 * w))) {
      const [px, py] = ridge[index];
      if (index % 8 < 4) back.cut([[px, py + 1], [px + 7, py + 9 + dark * 20]], w * 0.7, 'shade');
    }
  }
  /* the rock with its cleft */
  const outline = curve([[-104, 60], [-98, 28], [-80, 12], [-84, -22], [-62, -40], [-66, -72], [-42, -88], [-36, -116], [-12, -122], [4, -140], [30, -128], [40, -104], [62, -92], [66, -58], [86, -40], [80, -8], [100, 14], [108, 60]], false, 3);
  rock(front, w, outline, [
    curve([[-36, -116], [-26, -84], [-40, -52], [-30, -18], [-46, 24], [-42, 50]], false, 5),
    curve([[4, -140], [14, -112], [6, -94]], false, 5),
    curve([[40, -104], [34, -72], [50, -40], [40, 0], [56, 48]], false, 5),
    curve([[-62, -40], [-52, -10], [-66, 24], [-60, 50]], false, 5),
    curve([[-80, 12], [-78, 34], [-86, 54]], false, 4),
    curve([[66, -58], [60, -28], [74, 4], [70, 48]], false, 5),
    curve([[80, -8], [84, 18], [92, 44]], false, 4),
  ], { angle: 1.2, dark: 0.04, open: true });
  for (const [tx, ty, seed] of [[-14, -121, 3], [32, -126, 6], [62, -91, 8], [-64, -74, 2], [-82, 10, 4]] as const) tuft(front, w, tx, ty, 11, seed);
  const cleft = curve([[-24, -52], [-16, -70], [-6, -92], [4, -76], [14, -84], [22, -62], [27, -46], [14, -38], [-10, -40]], true, 5);
  front.halo(cleft, w);
  front.cut([...cleft, cleft[0]], (t) => w * lerp(2.2, 1, Math.abs(2 * t - 1)));
  /* the fall: strands of clear water, some of them gold */
  const fall = (k: number, t: number): Pt => [lerp(-13, 17, k) + (k - 0.5) * 30 * t ** 1.5 + 3 * Math.sin(t * 5 + k * 2) * t, lerp(-52, 58, t) + 8 * Math.sin(Math.PI * k) * (1 - 0.6 * t)];
  const sheet = [...Array.from({ length: 21 }, (_, index) => fall(0, index / 20)), ...Array.from({ length: 21 }, (_, index) => fall(1, 1 - index / 20))];
  front.halo(sheet, w * 1.6);
  const strands = Math.max(9, Math.round(44 / (2.4 * w)));
  const random = chance(4);
  for (let strand = 0; strand <= strands; strand += 1) {
    const k = strand / strands;
    const from = strand === 0 || strand === strands ? 0 : random() * 0.24;
    front.cut(Array.from({ length: 21 }, (_, index) => fall(k, lerp(from, 1, index / 20))), w * (strand % 3 === 0 ? 1.7 : 0.95), strand % 4 === 1 ? 'accent' : 'line');
  }
  /* the pool */
  const pool = curve([[-170, 78], [-104, 60], [-48, 56], [4, 55], [58, 57], [110, 61], [170, 80], [170, 170], [-170, 170]], true, 8);
  front.cover(pool);
  for (let ring = 0; ring < 9; ring += 1) {
    const [rx, ry] = [22 + ring * 17, 5.4 + ring * 6.4];
    for (const [from, to] of [[0.15, 1.2], [1.45, 2.95], [3.3, 4.5], [4.9, 6.1]] as const) {
      front.cut(clear(ellipse(4, 66 + ring * 3.4, rx, ry, 0, from + ring * 0.21, to + ring * 0.21, 26), []).flat().filter(([, py]) => py > 59), w * lerp(1.5, 0.9, ring / 9), ring % 3 === 1 ? 'shade' : 'line');
    }
  }
  drops(front, w, 4, 62, 40, 22, 13, 8);
  /* the banks */
  for (const [points, seed] of [[[[-176, 74], [-136, 70], [-92, 76], [-56, 92], [-74, 110], [-122, 122], [-176, 128]], 2], [[[176, 74], [134, 72], [90, 78], [50, 94], [70, 112], [122, 124], [176, 130]], 5]] as const) {
    const bank = curve(points as readonly Pt[], true, 7);
    front.halo(bank, w * 1.4);
    front.hatch(bank, 0.05, 2.6 * w, w * 0.8, { tone: (px, py) => 0.2 + (py - 74) / 60 + 0.24 * Math.sin(px * 0.13 + seed) });
    front.contour(bank, w, w * 1.9);
  }
  for (const [tx, ty, seed] of [[-136, 118, 4], [-84, 112, 2], [124, 122, 5], [146, 90, 7]] as const) tuft(front, w, tx, ty, 11, seed);
  /* a hind, a bird and two people */
  const hind = borrow(deer(60, w * 1.02, 'doe', { lift: 0, back: 0 }));
  front.add(hind, -104, 98);
  front.add(kneeling(w, 16.6, { wear: 'hair', beard: true }, 9, [-1.6, -1.2]), 106, 96);
  front.add(kneeling(w, 16.2, { wear: 'veil' }, 4, [-1.7, -1.1]), 72, 108);
  return { back, front };
}

/** A great breaker that curls to the left. */
function breaker(plate: Plate, w: number, x: number, y: number, h: number, way: 1 | -1, seed: number): void {
  const random = chance(seed);
  const put = (points: readonly Pt[]): Pt[] => points.map(([px, py]) => [x + px * h * way, y + py * h] as Pt);
  const back = curve(put([[1.9, 0.16], [1.3, -0.04], [0.86, -0.34], [0.52, -0.72], [0.14, -0.98], [-0.24, -1.02], [-0.52, -0.84], [-0.6, -0.58]]), false, 10);
  const face = curve(put([[-1.9, 0.18], [-1.1, 0.04], [-0.46, -0.06], [-0.04, -0.26], [0.1, -0.5], [0.02, -0.72], [-0.2, -0.82], [-0.44, -0.72]]), false, 10);
  const outline = [...back, ...[...face].reverse()];
  plate.halo(outline, w * 1.8);
  const stripes = Math.max(9, Math.round(h / (4.2 * w)));
  for (let stripe = 1; stripe < stripes; stripe += 1) {
    const k = stripe / stripes;
    const from = random() * 0.24;
    const run = back.map(([ax, ay], index) => [lerp(ax, face[index][0], k), lerp(ay, face[index][1], k)] as Pt).slice(Math.round(from * back.length));
    plate.cut(run, (t) => w * lerp(0.6, 1.5, k) * Math.min(1, 0.2 + 3 * t), stripe % 2 ? 'line' : 'shade');
  }
  plate.cut(back, () => w * 1.7);
  plate.cut(face, () => w * 1.5);
  /* the crest breaks into claws of foam */
  for (let index = back.length - 34; index < back.length; index += 2) {
    const [ax, ay] = back[index];
    const [bx, by] = back[Math.min(back.length - 1, index + 1)];
    const [px, py] = back[index - 1];
    const lean = Math.atan2(by - py, (bx - px) * way);
    const size = h * lerp(0.07, 0.17, random()) * smooth(back.length - 40, back.length - 12, index);
    if (size < 2.4) continue;
    const claw = (points: readonly Pt[]): Pt[] => curve(place(points, ax, ay, size * way, size, way * (lean - 0.2 + random() * 0.4)), false, 5);
    const outer = claw([[0, 0], [0.55, 0.36], [1.1, 0.3], [1.36, -0.04], [1.14, -0.3], [0.92, -0.12]]);
    plate.cover([...outer, [ax, ay]]);
    plate.cut(outer, (t) => w * lerp(1.7, 0.9, t));
  }
  for (let drop = 0; drop < 16; drop += 1) spot(plate, x + way * h * (-0.55 - random() * 0.6), y - h * (0.5 + random() * 0.62), lerp(0.8, 1.7, random()) * Math.max(1, w * 0.8));
}

/** The dark deep: high waves run over a spark that sinks. */
export function waterDark(w: number): Picture {
  const { back, front } = picture();
  /* rain */
  const random = chance(14);
  night(back, w, { gap: 3.1, angle: 1.92, weight: 0.8, tone: (x, y) => (y < 30 ? 0.62 + 0.4 * Math.sin(x * 0.05 + y * 0.03) : -1) });
  breaker(front, w, 34, -6, 82, 1, 3);
  breaker(front, w, -96, 14, 58, 1, 8);
  /* the deep: level lines that sag where the spark goes down */
  const deep = [...Array.from({ length: 41 }, (_, index) => {
    const x = lerp(-160, 160, index / 40);
    return [x, 16 + 4 * Math.sin(x * 0.05)] as Pt;
  }), [160, 170] as Pt, [-160, 170] as Pt];
  front.cover(deep);
  const [sx, sy] = [6, 92];
  const step = 2.5 * w;
  for (let row = 0; row * step < 146; row += 1) {
    const y = 16 + row * step;
    front.broken(100, (t) => {
      const x = lerp(-158, 158, t);
      const near = Math.exp(-(((x - sx) / 26) ** 2));
      const sag = 13 * near * smooth(150, 40, Math.abs(y - sy) + (y > sy ? 60 : 0));
      const py = y + sag + 2.2 * Math.sin(x * 0.045 + y * 0.03) * (1 - row / 80);
      const far = Math.hypot(x - sx, (py - sy) * 1.1);
      return [[x, py] as Pt, far < 15 ? -1 : 0.34 + 0.5 * smooth(18, 60, far) + 0.16 * Math.sin(x * 0.06 + row * 1.3) - [0.1, 0.5, 0.26, 0.62][row % 4]];
    }, w * 0.9, row % 4 === 0 ? 'line' : 'shade');
  }
  swells(front, w, { y: 22, amp: 15, long: 58, phase: 0.4, deep: 11, seed: 6, skirt: 0 });
  for (let drop = 0; drop < 7; drop += 1) {
    const y = 42 + drop * 5.4;
    spot(front, sx + Math.sin(drop * 1.9) * 2.6, y, lerp(0.7, 1.5, random()) * Math.max(1, w * 0.8), 'shade');
  }
  spark(front, w, sx, sy, 12);
  return { back, front };
}
