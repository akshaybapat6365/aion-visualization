/* The serpent, the lamb and the ram, and the lion. */

import { Body, Plate, TAU, chance, clamp, curve, ellipse, inside, lengthOf, lerp, place, profile, resample, smooth } from '../aion/engrave';
import type { Pt } from '../aion/engrave';
import { lion } from '../aion/lion';

import { snakeHead } from '../crystals/snake';
import { lambShadow } from '../skyAndSea/flock';
import { face, leg, skin } from './folk';
import type { Put } from './folk';
import { borrow, clear, climbing, field, globe, night, picture, rays, rock, spot, tuft, windings } from './kit';
import { circle } from './medal';
import type { Picture } from './medal';

const skinOf = (w: number, size: number): number => Math.max(size, 4.6 * w);

/* ---------- the serpent ---------- */

/** The healing serpent climbs the staff; light stands behind its head. */
export function serpentBright(w: number): Picture {
  const { back, front } = picture();
  const [hx, hy] = [-4, -92];
  rays(back, hx, hy, 34, 330, 120, w * 1.05, { ink: 'shade', short: 0.78, taper: 0.5 });
  rays(front, hx, hy, 33, 58, 44, w * 1.7, { short: 0.6, taper: 0.7 });

  /* the ground with healing herbs */
  const soil = curve([[-160, 122], [-110, 114], [-50, 118], [0, 112], [60, 117], [120, 112], [160, 120], [160, 170], [-160, 170]], true, 8);
  front.cover(soil);
  front.hatch(soil, 0.03, 2.7 * w, w * 0.75, { tone: (x, y) => 0.25 + (y - 112) / 60 + 0.2 * smooth(0, 140, x) + 0.2 * Math.sin(x * 0.08) });
  front.cut(curve([[-160, 122], [-110, 114], [-50, 118], [0, 112], [60, 117], [120, 112], [160, 120]], false, 10), w * 1.4);
  for (const [x, y, h, seed] of [[-96, 117, 13, 2], [-64, 119, 10, 5], [96, 114, 12, 3], [126, 116, 10, 7], [-22, 128, 9, 4], [30, 130, 10, 9]] as const) tuft(front, w, x, y, h, seed);
  herb(front, w, -92, 116, 74, 1);
  herb(front, w, 98, 114, 66, -1);

  const behind = new Plate();
  const before = new Plate();
  const axis = (t: number): Pt => [0, lerp(100, -66, t)];
  const thick = (t: number): number => 10.4 * smooth(-0.35, 0.3, t);
  const way = climbing(behind, before, w, { axis, reach: 25, turns: 2.75, thick, size: skinOf(w, 6), phase: Math.PI * 0.5 });
  front.add(behind);
  /* the staff: a peeled branch with a round head */
  const staff = new Body([[1.5, 134], [-1, 40], [1, -50], [0, -118]], profile([4.6, 4.2, 4, 4.4, 4.2, 4.6]), undefined, 70);
  front.halo(staff.outline(0, 1, 40), w * 1.5);
  for (let index = 1; index < 5; index += 1) {
    const v = -1 + index * 0.4;
    front.broken(60, (t) => [staff.at(t, v), 0.3 + 0.5 * v + 0.35 * Math.sin(t * 40 + index * 2)], w * 0.8, index % 2 ? 'line' : 'shade');
  }
  front.rails(staff, 0, 1, w, w * 2);
  front.halo(circle(7, 30, 0, -122), w);
  front.contour(circle(7, 30, 0, -122), w, w * 2.2);
  front.add(before);
  /* the tail lies on the ground, the neck leaves the staff and carries the head */
  const [tx, ty] = way(0);
  const tail = new Body([[tx - 3, ty - 3], [tx + 2, ty + 9], [tx + 18, ty + 17], [tx + 42, ty + 12], [tx + 62, ty + 20], [tx + 84, ty + 15]], (u) => lerp(4, 0.6, u), undefined, 60);
  windings(front, w, tail, { size: skinOf(w, 5), pieces: 6 });
  const [nx, ny] = way(1);
  const neck = new Body([[hx - 9, hy + 1], [hx + 8, hy + 2], [hx + 24, hy + 8], [nx + 5, ny - 9], [nx, ny + 3]], profile([7.6, 8, 9, 10, 10.4]), undefined, 160);
  windings(front, w, neck, { size: skinOf(w, 6), pieces: 8 });
  const headShape = snakeHead(8.6, w * 1.05, 0, false);
  front.add(borrow(headShape), hx - 2, hy + 1, -1, 1, 0.02);
  return { back, front };
}

/** A healing herb: pairs of leaves along a stalk, and a head of small blossoms. */
function herb(plate: Plate, w: number, x: number, y: number, h: number, way: 1 | -1): void {
  const stalk = new Body([[x, y], [x + way * 0.06 * h, y - 0.45 * h], [x + way * 0.02 * h, y - 0.86 * h]], () => 0.8, undefined, 40);
  plate.cut(stalk.edge(0, 0, 1, 20), () => w * 1.5);
  for (let leaf = 0; leaf < 5; leaf += 1) {
    const u = 0.12 + leaf * 0.17;
    for (const side of [-1, 1]) {
      const [px, py] = stalk.at(u, 0);
      const long = h * lerp(0.36, 0.16, leaf / 4);
      const angle = side > 0 ? -0.42 : Math.PI + 0.42;
      const blade = new Body(place([[0, 0], [long * 0.5, -side * long * 0.14], [long, side * long * 0.05]], px, py, 1, 1, angle), (t) => long * 0.17 * Math.sin(Math.PI * clamp(0.06 + 0.94 * t)) ** 0.8, undefined, 24);
      const shape = blade.outline(0, 1, 16);
      plate.halo(shape, w * 0.7);
      plate.cut(blade.edge(0, 0, 0.95, 10), w * 0.9);
      for (let vein = 1; vein < 6; vein += 1) plate.cut([blade.at(vein / 7, 0), blade.at(vein / 7 + 0.13, side > 0 ? 0.85 : -0.85)], w * 0.6, 'shade');
      plate.contour(shape, w * 0.8, w * 1.5);
    }
  }
  const [cx, cy] = stalk.at(1, 0);
  for (let blossom = 0; blossom < 7; blossom += 1) {
    const angle = -Math.PI / 2 + (blossom - 3) * 0.5;
    const reach = h * 0.13;
    const [bx, by] = [cx + Math.cos(angle) * reach, cy + Math.sin(angle) * reach];
    plate.cut([[cx, cy], [bx, by]], () => w * 0.9);
    plate.halo(circle(2.6, 14, bx, by), w * 0.5);
    plate.contour(circle(2.6, 14, bx, by), w * 0.8, w * 1.4);
  }
}

/** The tempter: the serpent winds round a dead branch and bares its teeth. */
export function serpentDark(w: number): Picture {
  const { back, front } = picture();
  night(back, w, { gap: 2.9, angle: -0.5 });
  const behind = new Plate();
  const before = new Plate();
  const from: Pt = [152, -112];
  const to: Pt = [-24, 62];
  const axis = (t: number): Pt => [lerp(from[0], to[0], t), lerp(from[1], to[1], t) + 7 * Math.sin(t * 5)];
  const thick = (t: number): number => 16.5 * smooth(-0.12, 0.62, t);
  const way = climbing(behind, before, w, { axis, reach: 26, turns: 2.5, thick, size: skinOf(w, 7.6), lift: 7, phase: 0 });
  front.add(behind);

  /* the branch: bark with cracks, broken twigs without a leaf */
  const twig = (points: readonly Pt[], wide: number): void => {
    const body = new Body(points, (u) => lerp(wide, wide * 0.22, u), undefined, 30);
    front.halo(body.outline(0, 1, 18), w * 1.4);
    front.round(body, 2.4 * w, w * 0.7, { lift: 0.05, bulge: 0.5 });
    front.contour(body.outline(0, 1, 18), w * 0.9, w * 1.8);
  };
  twig([[62, -20], [58, -60], [72, -92], [66, -122]], 5.4);
  twig([[70, -84], [88, -104], [86, -128]], 3);
  twig([[-50, 80], [-84, 56], [-112, 62], [-134, 48]], 5.6);
  twig([[-104, 61], [-120, 78], [-138, 80]], 2.8);
  twig([[14, 30], [44, 52], [72, 48], [96, 64]], 5);
  twig([[66, 48], [80, 34], [98, 34]], 2.6);
  const bough = new Body([[170, -128], [96, -60], [30, 10], [-40, 74], [-104, 122], [-160, 158]], profile([9, 11.5, 13, 15, 17.5, 20]), undefined, 90);
  front.halo(bough.outline(0, 1, 60), w * 1.6);
  const cracks = Math.max(5, Math.round(26 / (2.6 * w)));
  for (let index = 1; index < cracks; index += 1) {
    const v = -1 + (2 * index) / cracks;
    front.broken(110, (t) => [bough.at(t, v + 0.14 * Math.sin(t * 26 + index * 2.2)), bough.shade(t, v) + 0.24 - [0.2, 0.55, 0.35, 0.72][index % 4] + 0.32 * Math.sin(t * 47 + index * 3)], w * 0.95, index % 2 ? 'line' : 'shade');
  }
  front.round(bough, 3 * w, w * 0.6, { lift: 0, bulge: 0.5 });
  front.rails(bough, 0, 1, w * 1.1, w * 2.2);
  for (const [u, v] of [[0.42, 0.2], [0.74, -0.25]] as const) {
    const [kx, ky] = bough.at(u, v);
    for (const r of [5.6, 3.4, 1.4]) {
      front.cover(ellipse(kx, ky, r * 1.35, r, 2.4).slice(0, -1));
      front.contour(ellipse(kx, ky, r * 1.35, r, 2.4).slice(0, -1), w * 0.8, w * 1.4);
    }
  }
  front.add(before);

  /* the neck swings out from the branch, the head strikes */
  const [nx, ny] = way(1);
  const [hx, hy] = [-60, -52];
  const neck = new Body([[hx + 4, hy + 2], [hx + 34, hy - 14], [hx + 66, hy - 4], [hx + 70, hy + 34], [hx + 38, hy + 60], [hx + 10, hy + 84], [nx - 6, ny + 6], [nx + 6, ny - 6]], profile([13, 14, 15.6, 16.6, 17, 17, 16.6, 16.2]), undefined, 260);
  windings(front, w, neck, { size: skinOf(w, 7.6), pieces: 18 });
  biting(front, w, hx + 6, hy + 2, 14.5, 0.1);
  return { back, front };
}

/** The head of a snake that strikes: wide jaws, two long teeth, a split tongue. It looks to the left. */
function biting(plate: Plate, w: number, x: number, y: number, h: number, turn: number): void {
  const put = (points: readonly Pt[], more = 0): Pt[] => place(place(points, 0.2, 0.1, 1, 1, more), x, y, h, h, turn);
  const [up, down] = [0.3, -0.52];
  /* lower jaw */
  const lower = curve(put([[0.4, 0.9], [-0.8, 1.06], [-2.2, 0.98], [-3.4, 0.72], [-4, 0.42], [-3.8, 0.22], [-2.6, 0.34], [-1.2, 0.2], [0.2, -0.2]], down), true, 7);
  plate.halo(lower, w * 1.5);
  plate.hatch(lower, turn + 0.2, 2.2 * w, w * 0.75, { tone: (_, py) => 0.3 + (py - y) / (3.4 * h) });
  plate.contour(lower, w * 1.1, w * 2.2);
  plate.cut(curve(put([[-3.7, 0.34], [-2.5, 0.48], [-1.1, 0.36], [-0.1, 0.06]], down)), w * 0.9, 'shade');
  /* the open throat between the jaws */
  const throat = [...curve(put([[-1.2, 0.16], [-0.4, 0], [0.4, -0.2]], down)), ...curve(put([[0.3, 0.1], [-0.6, 0.16], [-1.6, 0.12]], up))];
  plate.cover(throat);
  /* the tongue */
  for (const fork of [-0.55, 0.5]) plate.cut(curve(put([[-0.6, 0.2], [-2.2, 0.36], [-3.6, 0.2], [-4.7, 0.3], [-5.6, 0.3 + fork]], -0.12)), (t) => w * lerp(2.8, 1, t), 'line');
  /* upper head */
  const upper = curve(put([[0.6, -1], [-0.4, -1.34], [-1.5, -1.46], [-2.4, -1.2], [-3.4, -0.84], [-4.1, -0.5], [-4.3, -0.14], [-3.9, 0.1], [-2.7, 0.06], [-1.4, 0.14], [-0.2, 0.4], [0.6, 0.72]], up), true, 7);
  plate.halo(upper, w * 1.5);
  plate.hatch(upper, turn + up - 0.4, 2.2 * w, w * 0.75, { tone: (px, py) => {
    const [qx, qy] = place([[px - x, py - y]], 0, 0, 1 / h, 1 / h, -turn - up)[0];
    return 0.08 + 0.6 * smooth(-1.1, 0.3, qy) + 0.32 * smooth(-1.6, 0.4, qx);
  } });
  plate.contour(upper, w * 1.1, w * 2.2);
  /* shields of the crown, the lip and its shields */
  plate.cut(curve(put([[-4, -0.16], [-2.8, -0.24], [-1.4, -0.16], [-0.2, 0.12]], up)), w * 1.1);
  for (let shield = 0; shield < 8; shield += 1) {
    const t = shield / 7;
    plate.cut(put([[lerp(-3.7, -0.6, t), lerp(-0.18, 0, t)], [lerp(-3.66, -0.5, t), lerp(0.06, 0.26, t)]], up), w * 0.8, 'shade');
  }
  plate.cut(curve(put([[-3.3, -0.8], [-2.4, -0.94], [-1.5, -1.16], [-0.6, -1.06]], up)), w * 0.9);
  for (const sx of [-0.2, -0.7, -1.2]) plate.cut(curve(put([[sx, -1.22], [sx + 0.26, -0.9], [sx + 0.1, -0.56]], up)), w * 0.9, 'shade');
  /* teeth */
  for (const [tx, ty, long, lean] of [[-3.55, 0.1, 1.5, 0.3], [-3.1, 0.1, 1.1, 0.26]] as const) {
    const fang = curve(put([[tx - 0.17, ty - 0.06], [tx - 0.12, ty + long * 0.5], [tx + lean, ty + long], [tx + 0.1, ty + long * 0.45], [tx + 0.18, ty - 0.02]], up), true, 5);
    plate.halo(fang, w * 0.9);
    plate.contour(fang, w * 1, w * 1.5);
  }
  for (const tx of [-3.62, -3.3, -2.9]) plate.form(put([[tx - 0.1, 0.32], [tx + 0.06, -0.16], [tx + 0.14, 0.34]], down), w * 0.8, w * 1.2);
  /* the slit eye under a hard brow */
  const [ex, ey] = put([[-2.05, -0.72]], up)[0];
  plate.halo(ellipse(ex, ey, 0.42 * h, 0.34 * h, turn + up).slice(0, -1), w * 0.4);
  spot(plate, ex, ey, 0.32 * h, 'accent');
  plate.cut([[ex, ey - 0.3 * h], [ex, ey + 0.3 * h]], (t) => 0.2 * h * Math.sin(Math.PI * t), 'gap');
  plate.cut(curve(put([[-2.72, -0.86], [-2.2, -1.12], [-1.6, -1.02], [-1.3, -0.72]], up)), w * 2.4);
  plate.cut(curve(put([[-2.5, -0.54], [-2.04, -0.36], [-1.6, -0.5]], up)), w * 1.1);
  const [ox, oy] = put([[-3.72, -0.42]], up)[0];
  spot(plate, ox, oy, 0.1 * h);
}

/* ---------- the lamb and the ram ---------- */

/** A rim of small locks along an outline. */
function fringe(outline: readonly Pt[], size: number): Pt[] {
  const closed = [...outline, outline[0]];
  const count = Math.max(8, Math.round(lengthOf(closed) / size));
  const stations = resample(closed, count + 1);
  let area = 0;
  for (let index = 0; index < count; index += 1) area += stations[index][0] * stations[index + 1][1] - stations[index + 1][0] * stations[index][1];
  const side = area > 0 ? 1 : -1;
  return stations.slice(0, count).flatMap(([ax, ay], index) => {
    const [bx, by] = stations[index + 1];
    return Array.from({ length: 5 }, (_, part) => {
      const t = part / 5;
      const up = 0.36 * Math.sin(Math.PI * t) * side;
      return [lerp(ax, bx, t) + (by - ay) * up, lerp(ay, by, t) - (bx - ax) * up] as Pt;
    });
  });
}

/** Curls of wool inside an outline, tighter and heavier where the form is dark. */
function wool(plate: Plate, w: number, outline: readonly Pt[], size: number, tone: (x: number, y: number) => number, seed: number): void {
  const random = chance(seed);
  const xs = outline.map((point) => point[0]);
  const ys = outline.map((point) => point[1]);
  let row = 0;
  for (let y = Math.min(...ys); y < Math.max(...ys); y += size * 0.8, row += 1) {
    for (let x = Math.min(...xs) + (row % 2) * size * 0.5; x < Math.max(...xs); x += size) {
      const cx = x + (random() - 0.5) * size * 0.3;
      const cy = y + (random() - 0.5) * size * 0.3;
      const start = random() * TAU;
      const turn = random() < 0.5 ? 1 : -1;
      if (!inside(outline, cx, cy)) continue;
      const dark = clamp(tone(cx, cy));
      const parts = Math.round(lerp(8, 14, dark));
      plate.cut(Array.from({ length: parts + 1 }, (_, part) => {
        const t = part / parts;
        const angle = start + turn * lerp(3, 6.8, dark) * t;
        const reach = size * lerp(0.52, 0.16, t);
        return [cx + Math.cos(angle) * reach, cy + Math.sin(angle) * reach] as Pt;
      }), w * lerp(0.7, 1.2, dark), dark > 0.36 ? 'line' : 'shade');
    }
  }
}

/** A lamb that lies with folded legs and looks up to the left. It rests on y = 0; `s` is the measure of its body. */
function restingLamb(w: number, s: number): Plate {
  const plate = new Plate();
  const at = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [x * s, y * s] as Pt);
  const curl = Math.max(0.095 * s, 4.6 * w);
  const limb = (points: readonly Pt[], from: number, to: number): void => {
    const body = new Body(at(points), (u) => s * lerp(from, to, u), undefined, 24);
    plate.halo(body.outline(0, 1, 16), w * 0.6);
    plate.round(body, 2.3 * w, w * 0.65, { from: 0.1, bulge: 0.3, lift: 0.1 });
    plate.rails(body, 0, 1, w, w * 1.7);
    const [x, y] = body.at(1, 0);
    const hoof = place([[-0.055, -0.034], [0.02, -0.04], [0.035, 0.034], [-0.075, 0.034]], x, y, s);
    plate.form(hoof, w * 0.9, w * 1.4);
    plate.hatch(hoof, 1.2, 1.7 * w, w * 0.8);
  };
  limb([[-0.3, -0.13], [-0.62, -0.08], [-0.93, -0.034]], 0.064, 0.03);
  limb([[-0.36, -0.2], [-0.62, -0.18], [-0.76, -0.1], [-0.66, -0.036], [-0.48, -0.034]], 0.066, 0.03);
  const fleece = curve(at([
    [0.68, -0.22], [0.62, -0.42], [0.44, -0.55], [0.16, -0.57], [-0.08, -0.58], [-0.24, -0.68], [-0.33, -0.86], [-0.39, -1.02], [-0.49, -1.11], [-0.6, -1.02],
    [-0.62, -0.82], [-0.63, -0.58], [-0.64, -0.36], [-0.57, -0.18], [-0.4, -0.05], [-0.1, -0.02], [0.3, -0.01], [0.6, -0.05],
  ]), true, 7);
  const tone = (x: number, y: number): number => smooth(-0.42, 0.34, lerp(0.3, 0.74, smooth(-0.2, -0.5, x / s)) + y / s + 0.14 * smooth(0.2, 0.66, x / s));
  const edge = fringe(fleece, curl);
  plate.halo(edge, w * 0.8);
  plate.contour(edge, w * 0.9, w * 1.9);
  wool(plate, w, fleece, curl, tone, 23);
  limb([[0.42, -0.1], [0.2, -0.05], [-0.04, -0.034]], 0.062, 0.03);
  const haunch = curve(at([[0.15, -0.05], [0.13, -0.25], [0.27, -0.42], [0.48, -0.44], [0.64, -0.29], [0.65, -0.1], [0.5, -0.02], [0.32, -0.015]]), true, 7);
  plate.cover(haunch);
  wool(plate, w, haunch, curl, (x, y) => tone(x, y) + 0.14, 31);
  plate.contour(fringe(haunch, curl), w, w * 1.7);
  /* the face looks up */
  const face = curve(at([[-0.44, -1.09], [-0.54, -1.21], [-0.66, -1.26], [-0.77, -1.29], [-0.845, -1.27], [-0.87, -1.2], [-0.82, -1.13], [-0.74, -1.05], [-0.63, -0.95], [-0.5, -0.94]]), true, 7);
  plate.halo(face, w);
  plate.hatch(face, 0.65, 2.1 * w, w * 0.65, { tone: (x, y) => 0.14 + 1.5 * ((y / s + 1.17) - (x / s + 0.7) * 0.55) });
  plate.contour(face, w, w * 1.9);
  const [ex, ey] = at([[-0.62, -1.13]])[0];
  plate.halo(ellipse(ex, ey, 0.04 * s, 0.032 * s, 0.6).slice(0, -1), w * 0.3);
  spot(plate, ex, ey, 0.03 * s);
  plate.cut(curve(at([[-0.68, -1.165], [-0.62, -1.185], [-0.56, -1.12]])), w * 1.5);
  plate.cut(curve(at([[-0.86, -1.215], [-0.815, -1.195], [-0.765, -1.14]])), w * 1.2);
  plate.cut(curve(at([[-0.84, -1.25], [-0.81, -1.235], [-0.8, -1.265]])), w * 1.3);
  const ear = curve(at([[-0.51, -1.06], [-0.4, -1.07], [-0.27, -0.99], [-0.21, -0.9], [-0.31, -0.89], [-0.45, -0.96]]), true, 6);
  plate.halo(ear, w * 0.8);
  plate.hatch(ear, 0.7, 2 * w, w * 0.65, { tone: (_, y) => 0.4 + (y / s + 0.97) * 5 });
  plate.contour(ear, w, w * 1.7);
  for (let index = 0; index < 5; index += 1) {
    const [cx, cy] = at([[-0.42 - index * 0.036, -1.1 - index * 0.022]])[0];
    plate.cover(circle(curl * 0.4, 12, cx, cy));
    plate.cut(ellipse(cx, cy, curl * 0.45, curl * 0.4, 0, 1.8, 7, 12), w * 1.1);
  }
  return plate;
}

/** The lamb of sacrifice on its altar; a ray of light falls on it. */
export function lambBright(w: number): Picture {
  const { back, front } = picture();
  /* the ray: it comes from the upper left and spreads */
  const eye: Pt = [-74, -70];
  const source: Pt = [-128, -170];
  const spread = 20;
  for (let line = 0; line <= spread; line += 1) {
    const k = line / spread - 0.5;
    const from: Pt = [source[0] + k * 30, source[1] - k * 14];
    const to: Pt = [eye[0] + 22 + k * 118, 46 - Math.abs(k) * 8];
    front.cut([from, to], (t) => w * lerp(1.5, 0.75, t) * (line % 2 ? 0.8 : 1.2), line % 3 === 1 ? 'accentShade' : 'accent');
  }
  /* the niche behind the altar */
  const [ax, ay] = [4, -4];
  for (const [r, weight] of [[128, 1.6], [124, 0.8], [106, 1.2]] as const) back.cut(ellipse(ax, ay, r, r, 0, -Math.PI, 0, 80), () => w * weight);
  for (let stone = 0; stone <= 15; stone += 1) {
    const angle = -Math.PI + (stone / 15) * Math.PI;
    back.cut([[ax + Math.cos(angle) * 106, ay + Math.sin(angle) * 106], [ax + Math.cos(angle) * 124, ay + Math.sin(angle) * 124]], () => w);
  }
  back.hatch([...ellipse(ax, ay, 105, 105, 0, -Math.PI, 0, 60), [ax + 105, 60], [ax - 105, 60]], 0, 3 * w, w * 0.72, { tone: (x, y) => 0.12 + 0.95 * smooth(-10, 105, x - ax) + 0.3 * smooth(-60, -110, y) });
  for (const side of [-1, 1]) for (const r of [106, 124, 128]) back.cut([[ax + side * r, ay], [ax + side * r, 60]], () => w * (r === 124 ? 0.8 : 1.3));

  /* the altar */
  const slab: Pt[] = [[-112, 44], [118, 44], [118, 60], [-112, 60]];
  const lid: Pt[] = [[-96, 32], [104, 32], [118, 44], [-112, 44]];
  const block: Pt[] = [[-98, 60], [104, 60], [104, 122], [-98, 122]];
  const base: Pt[] = [[-118, 122], [124, 122], [132, 170], [-126, 170]];
  for (const shape of [base, block, slab, lid]) {
    front.cover(shape);
    front.contour(shape, w, w * 1.8);
  }
  front.hatch(block, 0, 2.7 * w, w * 0.8, { tone: (x, y) => 0.22 + 0.62 * smooth(-60, 110, x) + 0.5 * smooth(74, 60, y) });
  front.hatch(slab, 0, 2.6 * w, w * 0.7, { tone: (x, y) => 0.18 + 0.4 * smooth(-60, 120, x) + (y - 44) / 50 });
  front.hatch(lid, 0.02, 2.8 * w, w * 0.6, { tone: (x) => 0.1 + 0.5 * smooth(-40, 110, x) });
  front.hatch(base, 0, 2.8 * w, w * 0.8, { tone: (x) => 0.3 + 0.5 * smooth(-60, 120, x) });
  front.cut([[-98, 66.5], [104, 66.5]], () => w, 'line');
  /* three sunk panels, the middle one with a cross */
  for (const [x0, x1] of [[-88, -34], [-26, 32], [40, 94]] as const) {
    const panel: Pt[] = [[x0, 76], [x1, 76], [x1, 114], [x0, 114]];
    front.cover(panel);
    front.hatch(panel, Math.PI / 2, 2.5 * w, w * 0.75, { tone: (x, y) => 0.12 + 0.75 * smooth(x1 - 20, x0, x) + 0.6 * smooth(90, 76, y) });
    front.contour([...panel].reverse(), w, w * 1.7);
  }
  const cross = place([[-3, -14], [3, -14], [3, -3], [14, -3], [14, 3], [3, 3], [3, 14], [-3, 14], [-3, 3], [-14, 3], [-14, -3], [-3, -3]], 3, 95);
  front.halo(cross, w * 2);
  front.contour(cross, w, w * 1.7);
  /* a cloth hangs over the edge */
  for (let step = 0; step < 34; step += 1) {
    const x = -108 + step * 6.6;
    front.cut([[x, 60], [x, 60 + 6.5]], () => w * 1.1);
  }
  front.add(restingLamb(w, 106), 14, 41);
  return { back, front };
}

/** The angry lamb of Revelation: seven horns on the height, and the kings of the earth run to the caves. */
export function lambDark(w: number): Picture {
  const { back, front } = picture();
  night(back, w, { gap: 2.9 });
  /* the ram stands on the height */
  const shape = borrow(lambShadow({ size: 82, weight: w * 1.02, curl: Math.max(5.6, 4 * w) }));
  const bright = new Plate().add(shape, 0, 0, 1, 1, 0, { shade: 'line' });
  front.add(bright, 26, 34);
  /* its shadowy legs give way to the night again */
  const gone = field().map(([x, y]) => [x, clamp(y, 3, 80)] as Pt);
  front.cover(gone);
  front.hatch(gone, 0, 2.9 * w, w * 0.72);
  /* the mountain */
  const crest: Pt[] = [[-172, 122], [-140, 98], [-122, 100], [-98, 78], [-80, 74], [-62, 58], [-38, 48], [-8, 45], [30, 44], [70, 45], [98, 49], [112, 64], [128, 70], [144, 92], [172, 122]];
  const mass = [...curve(crest, false, 3), [170, 170] as Pt, [-170, 170] as Pt];
  rock(front, w, mass, [
    curve([[-38, 48], [-50, 70], [-38, 92], [-46, 112]], false, 5),
    curve([[70, 45], [58, 68], [66, 90], [52, 112]], false, 5),
    curve([[-98, 78], [-104, 98], [-96, 118]], false, 5),
    curve([[112, 64], [106, 84], [114, 104]], false, 5),
    curve([[14, 45], [20, 66], [8, 88], [14, 116]], false, 5),
  ], { dark: 0.12, angle: 1.25 });
  /* caves */
  for (const [x, y, wide, high] of [[-70, 128, 28, 48], [78, 130, 28, 50]] as const) {
    const arch = (k: number): Pt[] => curve([[x - wide * k, y + 34], [x - wide * 1.04 * k, y - high * 0.1 * k], [x - wide * 0.72 * k, y - high * 0.66 * k], [x - wide * 0.3 * k, y - high * 0.86 * k], [x + wide * 0.04 * k, y - high * 1.02 * k], [x + wide * 0.5 * k, y - high * 0.8 * k], [x + wide * 0.78 * k, y - high * 0.42 * k], [x + wide * 1.02 * k, y + high * 0.1], [x + wide * k, y + 34]], false, 4);
    front.halo(arch(1), w * 1.6);
    front.cut(arch(1), (t) => w * lerp(2.4, 1.2, t));
    /* the stone turns inward and grows dark */
    for (let step = 1; step < 4; step += 1) front.cut(arch(1 - step * 0.09).slice(2, 20 - step * 3), w * (1.1 - step * 0.2), 'shade');
  }
  /* legs and fleece in ivory; the fleece ends where the great horn lies before it */
  const legs: readonly (readonly [way: readonly Pt[], widths: readonly number[], dark: number])[] = [
    [[[66, 4], [71, 17], [76, 27], [70, 37], [69.5, 46]], [11, 9, 5.4, 3.4, 3, 2.8, 3.6], 0.5],
    [[[39, 5], [40, 18], [38.5, 28], [41, 37], [41, 46]], [8, 6, 4, 4, 3, 2.8, 3.6], 0.5],
    [[[82, 0], [87, 15], [93, 26], [87, 37], [86, 47]], [14, 11, 6.4, 3.8, 3.3, 3, 4], 0.08],
    [[[25, 3], [24, 17], [21.5, 28], [23, 37], [22, 46]], [9, 7, 4.4, 4.5, 3.3, 3, 4], 0.08],
  ];
  for (const [way, widths, dark] of legs) {
    const body = new Body(way, profile(widths), undefined, 40);
    const shape = body.outline(0, 1, 26);
    front.halo(shape, w * 1.4);
    front.round(body, 2.1 * w, w * 0.8, { lift: dark, ink: dark > 0.2 ? 'shade' : 'line' });
    front.contour(shape, w * 1.1, w * 2.1);
    /* the split hoof */
    const [fx, fy] = way[4];
    const hoof: Pt[] = [[fx - 6.6, fy + 2], [fx - 4, fy - 5.5], [fx + 3.8, fy - 5.5], [fx + 5, fy + 2]];
    front.halo(hoof, w * 0.9);
    front.hatch(hoof, 1.5, w * 0.9, w * 0.95, { ink: 'line' });
    front.cut([[fx - 1.6, fy - 3.5], [fx - 2.4, fy + 2]], w * 1.5, 'gap');
  }
  const tail = fringe(ellipse(100, -9, 6, 12, -0.3, 0, TAU, 20).slice(0, -1), Math.max(5.4, 3.6 * w));
  front.halo(tail, w * 1.2);
  front.contour(tail, w * 1.1, w * 2);
  const horn = ellipse(-7, -22, 27, 27, 0, 0.95, -0.62, 10);
  const spine = curve([[14, -38], [32, -42], [58, -43], [80, -38], [94, -26], [97, -8], [88, 7], [64, 13], [38, 14], [16, 9]], false, 7);
  const fleece = fringe([...spine, ...horn], Math.max(6.4, 4.4 * w));
  front.halo(fleece, w * 1.6);
  wool(front, w * 1.05, spine.concat(horn), Math.max(7.2, 5 * w), (x, y) => 0.34 + 0.0075 * (x - 40) + 0.012 * (y + 14), 17);
  front.contour(fleece, w * 1.1, w * 2.2);
  const [ex, ey] = [26 - 0.863 * 82, 34 - 0.907 * 82];
  spot(front, ex, ey, 4.6, 'gap');
  spot(front, ex, ey, 3.2, 'accent');
  /* the kings: one looks out of the cave already, the others run */
  hiding(front, w, -71, 113, 17);
  for (const [x, y, h, way, seed] of [[-108, 98, 36, 1, 3], [112, 97, 36, -1, 4], [-21, 134, 48, -1, 2], [30, 137, 48, 1, 1]] as const) fleeing(front, w, x, y, h, way, seed);
  return { back, front };
}

/** The crown of a king; its middle is that of the head below it. */
function crowned(plate: Plate, w: number, look: Put): void {
  const crown = look([[-0.74, -0.5], [-0.98, -1.62], [-0.5, -1.12], [-0.1, -1.86], [0.24, -1.16], [0.78, -1.66], [0.76, -0.56]]);
  plate.halo(crown, w * 1.1);
  plate.contour(crown, w * 1.2, w * 1.9);
  plate.cut(look([[-0.78, -0.78], [0, -0.84], [0.76, -0.82]]), () => w * 1.1);
  for (const tip of [[-0.98, -1.66], [-0.1, -1.92], [0.78, -1.7]] as const) spot(plate, ...look([tip])[0], w * 1.2);
}

/** A king who runs for his life, with a flying cloak and one hand on his crown. He runs to the right when way is 1. */
function fleeing(plate: Plate, w: number, x: number, y: number, h: number, way: 1 | -1, seed: number): void {
  const put: Put = (points) => place(points, x, y, h * way, h, 0.05 * way * ((seed % 3) - 1));
  const look: Put = (points) => put(points.map(([ax, ay]) => [0.12 + ax * 0.098, -0.92 + ay * 0.098] as Pt));
  /* the far arm reaches for the cave */
  skin(plate, w, put, h, [[0.06, -0.73], [0.23, -0.66], [0.4, -0.76]], [0.048, 0.042, 0.036, 0.03], []);
  /* the cloak in the wind */
  const lift = 0.05 * Math.sin(seed * 2.3);
  const cloak = curve(put([[0.08, -0.82], [-0.13, -0.8], [-0.32, -0.73 - lift], [-0.49, -0.72 - lift], [-0.65, -0.62 - lift], [-0.55, -0.55 - lift], [-0.58, -0.43], [-0.42, -0.45], [-0.34, -0.33], [-0.18, -0.41], [-0.02, -0.46]]), true, 6);
  plate.halo(cloak, w * 1.3);
  for (let fold = 0; fold < 7; fold += 1) {
    const t = fold / 6;
    plate.cut(curve(put([[0.0, lerp(-0.79, -0.54, t)], [-0.2, lerp(-0.76, -0.45, t)], [-0.35, lerp(-0.72 - lift, -0.4, t)], [lerp(-0.59, -0.34, t), lerp(-0.65 - lift, -0.37, t)]]), false, 6), w * (fold % 2 ? 0.9 : 1.3), fold % 2 ? 'shade' : 'line');
  }
  plate.contour(cloak, w * 1.1, w * 1.8);
  leg(plate, w, put, h, [-0.05, -0.42], [-0.15, -0.24], [-0.4, -0.2], -0.5);
  leg(plate, w, put, h, [0.02, -0.42], [0.22, -0.31], [0.17, -0.07], -1.35);
  /* the gown with its belt */
  const gown = new Body(put([[0.06, -0.84], [0.03, -0.7], [-0.01, -0.54], [-0.03, -0.3]]), profile([0.06, 0.12, 0.112, 0.094, 0.14, 0.19].map((part) => part * h)), undefined, 30);
  const hem = Array.from({ length: 13 }, (_, index) => gown.at(1 - 0.05 * (1 + Math.sin(index * 1.9 + seed)), -1 + index / 6));
  const cloth = [...gown.edge(-1, 0, 0.95, 16), ...hem, ...gown.edge(1, 0, 0.95, 16).reverse()];
  plate.halo(cloth, w * 1.4);
  for (let fold = 1; fold < 8; fold += 1) {
    const v = -1 + fold / 4;
    plate.cut(gown.edge(v, 0.56 + 0.04 * (fold % 2), 0.94, 9), w * (fold % 2 ? 1.4 : 0.9), fold % 2 ? 'line' : 'shade');
    if (fold % 2) plate.cut(gown.edge(v * 0.9, 0.16, 0.46, 7), w, 'line');
  }
  plate.contour(cloth, w * 1.1, w * 1.9);
  plate.cut(Array.from({ length: 6 }, (_, index) => gown.at(0.52, -1 + index / 2.5)), () => w * 1.9);
  /* head, beard and crown */
  skin(plate, w, put, h, [[0.07, -0.8], [0.09, -0.87]], [0.05, 0.05], []);
  face(plate, w, look);
  const beard = look(curve([[-0.42, 0.2], [-0.02, 0.5], [0.34, 0.66], [0.78, 0.7], [0.9, 1.2], [0.72, 1.7], [0.2, 1.4], [-0.24, 0.96]], true, 4));
  plate.halo(beard, w * 0.7);
  for (let hair = 0; hair < 5; hair += 1) plate.cut(look([[-0.3 + hair * 0.24, 0.42 + hair * 0.07], [0.02 + hair * 0.19, 0.96], [0.36 + hair * 0.11, 1.42 + 0.05 * hair]]), w * 1.1);
  crowned(plate, w, look);
  /* the near arm holds the crown */
  skin(plate, w, put, h, [[0.0, -0.74], [-0.17, -0.85], [-0.09, -1.03], [0.03, -1.06]], [0.054, 0.046, 0.04, 0.034, 0.034], [[0.12, 0.42, 0.3]]);
}

/** A king who is safe already: he looks out of the dark. */
function hiding(plate: Plate, w: number, x: number, y: number, size: number): void {
  const look: Put = (points) => place(points, x, y, size * 0.62, size * 0.62, 0.06);
  const head = look(ellipse(0, 0.1, 0.72, 1, 0, 0, TAU, 28).slice(0, -1));
  plate.hatch(head, 0.4, w * 1.5, w * 0.95, { ink: 'shade' });
  plate.contour(head, w * 0.9, w * 1.4, 'shade');
  for (const side of [-0.3, 0.3]) {
    plate.cover(look(ellipse(side, 0, 0.23, 0.17, 0, 0, TAU, 14).slice(0, -1)));
    plate.contour(look(ellipse(side, 0, 0.23, 0.17, 0, 0, TAU, 14).slice(0, -1)), w * 0.8, w * 1.1);
    spot(plate, ...look([[side + 0.06, 0.01]])[0], Math.max(0.9, w * 0.8));
  }
  plate.cut(look([[0, 0.02], [0.06, 0.36], [-0.04, 0.4]]), w * 1.1, 'gap');
  for (let hair = 0; hair < 7; hair += 1) plate.cut(look([[-0.62 + hair * 0.2, 0.5 + 0.12 * Math.sin((hair / 6) * Math.PI)], [-0.42 + hair * 0.14, 1.1], [-0.2 + hair * 0.07, 1.6 + 0.14 * Math.sin((hair / 6) * Math.PI)]]), w * 1.1, hair % 2 ? 'line' : 'shade');
  crowned(plate, w, look);
}

/* ---------- the lion ---------- */

const LOCK = profile([0.5, 0.86, 1, 0.98, 0.9, 0.78, 0.6, 0.36, 0]);

/** One lock of hair: it leaves its root in one direction, falls, waves, and ends in a fine tip. */
export function lock(plate: Plate, w: number, root: Pt, angle: number, long: number, wide: number, bend: number, seed: number): void {
  const random = chance(seed);
  const side = Math.sign(bend || 1);
  const wave = side * lerp(0.4, 0.7, random());
  const tip = side * lerp(0.7, 1.5, random()) * (random() < 0.2 ? -0.6 : 1);
  const spine: Pt[] = [root];
  let [x, y] = root;
  for (let part = 0; part < 9; part += 1) {
    const t = (part + 0.5) / 9;
    const way = angle + bend * smooth(0, 0.8, t) + wave * Math.sin(t * 5.6 + 0.5) - tip * smooth(0.66, 1, t);
    x += (Math.cos(way) * long) / 9;
    y += (Math.sin(way) * long) / 9;
    spine.push([x, y]);
  }
  const body = new Body(spine, (u) => LOCK(u) * wide, undefined, 28);
  plate.halo(body.outline(0, 1, 18), w * 0.8);
  const strands = Math.round(clamp(wide / (0.95 * w), 1, 6));
  for (let strand = 0; strand < strands; strand += 1) {
    const v = -1 + (2 * (strand + 0.5)) / strands;
    const dark = body.shade(0.5, v);
    plate.cut(body.edge(v, random() * 0.2, 0.94 - random() * 0.3 * (1 - dark), 10), w * lerp(0.5, 0.95, dark), 'shade');
  }
  for (const v of [-1, 1]) {
    const heavy = lerp(0.85, 1.65, smooth(0.15, 0.8, body.shade(0.4, v)));
    plate.cut(body.edge(v, 0.02, 1, 20), (t) => w * heavy * Math.min(1, 0.3 + 5 * t) * (1 - 0.7 * smooth(0.6, 1, t)));
  }
}

/** The enemy: a lion's head looks out of the ring of the seven planets. */
export function lionDark(w: number): Picture {
  const { back, front } = picture();
  /* the ring of the sky */
  night(back, w, { gap: 2.9, tone: (x, y) => (Math.hypot(x, y) < 104 ? 1 : -1) });
  for (let row = 0; row * 2.7 * w < 46; row += 1) back.cut(circle(107 + row * 2.7 * w, 120).concat([[107 + row * 2.7 * w, 0]]), () => w * 0.72, 'shade');
  for (const [r, weight] of [[106, 1.3], [109.5, 0.8]] as const) front.cut([...circle(r, 120), [r, 0]], () => w * weight, 'shade');
  const orbit = 131;
  const place7 = (index: number): Pt => {
    const angle = -Math.PI / 2 + ((index + 0.5) / 7) * TAU;
    return [Math.cos(angle) * orbit, Math.sin(angle) * orbit];
  };
  /* Moon, Mercury, Venus, Sun, Mars, Jupiter, Saturn */
  const sizes = [12.5, 9.5, 12, 15, 11, 15, 12];
  sizes.forEach((r, index) => {
    const [x, y] = place7(index);
    front.cover(circle(r + 7, 30, x, y));
    if (index === 3) rays(front, x, y, r + 1.5, r + 8, 24, w * 1.6, { ink: 'line', short: 0.6 });
    if (index === 6) front.cut(ellipse(x, y, r * 1.75, r * 0.5, -0.36, Math.PI, TAU, 24), () => w * 1.3);
    globe(front, w, x, y, r, { dark: 0.12, turn: -0.3 + index * 0.1 });
    if (index === 0) {
      /* the moon is a sickle */
      const bite = circle(r * 0.86, 40, x + r * 0.42, y - r * 0.12);
      front.cover(bite);
      front.cut(clear([...bite, bite[0]], []).flat().filter(([px, py]) => Math.hypot(px - x, py - y) < r), () => w);
      front.contour(circle(r, 44, x, y), w * 0.7, w * 1.1);
    }
    if (index === 6) front.cut(ellipse(x, y, r * 1.75, r * 0.5, -0.36, 0, Math.PI, 24), () => w * 1.6);
  });
  /* the head: the lion of the first page, without his serpent */
  const k = 0.47;
  const head = new Plate();
  lion({ plate: head, k, w: w * 0.98 });
  front.add(head, 0, -8);
  const crown = new Body([[52, -56], [44, -86], [26, -94], [8, -88], [0, -70], [0, -52]].map(([x, y]) => [x, y] as Pt), () => 10, undefined, 40);
  front.cover(crown.outline(0, 1, 30));
  const random = chance(4);
  for (let row = 0; row < 3; row += 1) {
    const count = 13 - row * 2;
    for (let index = 0; index < count; index += 1) {
      const order = index % 2 ? count - 1 - (index - 1) / 2 : index / 2;
      const t = order / (count - 1);
      const angle = lerp(-2.5, -0.64, t);
      const reach = lerp(52, 40, row / 2);
      const root: Pt = [Math.cos(angle) * reach * 0.95, -2 + Math.sin(angle) * reach];
      const side = t < 0.5 ? -1 : 1;
      lock(front, w * 0.98, root, angle + (random() - 0.5) * 0.24, lerp(58, 34, row / 2) * lerp(0.86, 1.12, random()), 5.2 * lerp(0.86, 1.16, random()), side * lerp(0.35, 1.05, Math.abs(t - 0.5) * 2), 40 + row * 20 + index);
    }
  }
  for (let index = 0; index < 9; index += 1) {
    const t = (index % 2 ? 8 - (index - 1) / 2 : index / 2) / 8;
    const angle = lerp(-1.42, -0.2, t);
    const root: Pt = [Math.cos(angle) * 53, -4 + Math.sin(angle) * 55];
    lock(front, w * 0.98, root, angle - 0.1 + (random() - 0.5) * 0.2, lerp(44, 54, random()), 5.4, lerp(0.4, 0.9, t), 140 + index);
  }
  for (const [angle, long, bow] of [[-1.86, 50, -0.4], [-1.36, 48, 0.4], [-1.66, 54, -0.25], [-1.5, 46, 0.3]] as const) lock(front, w * 0.98, [Math.cos(angle) * 46, -4 + Math.sin(angle) * 46], angle, long, 5.6, bow, 170 + Math.round(long));
  for (const [angle, long, bow] of [[-1.76, 60, 0.16], [-1.4, 60, -0.16], [-1.6, 68, 0.1], [-1.53, 58, -0.12]] as const) lock(front, w * 0.98, [Math.cos(angle) * 44, -4 + Math.sin(angle) * 44], angle, long, 9.4, bow, 210 + Math.round(long + angle * 10));
  /* fire in the eyes */
  for (const side of [-1, 1]) {
    const [ex, ey] = [side * 43.5 * k, -8];
    for (const [dx, long, bow] of [[-3, 13, 1], [3.4, 21, -1], [9.4, 15, 1]] as const) {
      const x = ex + side * dx;
      const tongue = new Body([[x, ey - 5], [x + side * 2.2 * bow, ey - 5 - long * 0.4], [x - side * 1.4 * bow + side * 2, ey - 5 - long * 0.72], [x + side * (4 + bow), ey - 5 - long]], (u) => 1.9 * (1 - u) ** 0.7 + 0.1, undefined, 24);
      front.halo(tongue.outline(0, 1, 14), w * 0.8);
      front.cut(tongue.edge(0, 0, 1, 14), (t) => 3.6 * (1 - t) ** 0.8 + 0.3, 'accent');
    }
  }
  return { back, front };
}

/** The lion of Judah: crowned and upright before the rising sun. */
export function lionBright(w: number): Picture {
  const { back, front } = picture();
  const [sx, sy, sr] = [10, 98, 92];
  rays(back, sx, sy, sr + 10, 320, 96, w * 1.15, { ink: 'shade', short: 0.7, start: -Math.PI, end: 0, taper: 0.4 });
  rays(front, sx, sy, sr + 6, sr + 40, 48, w * 2, { start: -Math.PI, end: 0, short: 0.55, taper: 0.75 });
  front.cut(ellipse(sx, sy, sr, sr, 0, -Math.PI, 0, 70), () => w * 1.9, 'accent');
  front.cut(ellipse(sx, sy, sr - 5, sr - 5, 0, -Math.PI, 0, 70), () => w * 0.9, 'accent');
  for (let row = 1; row * 5.4 * Math.max(0.8, w * 0.8) < sr; row += 1) {
    const y = sy - row * 5.4 * Math.max(0.8, w * 0.8);
    const half = Math.sqrt(Math.max(0, (sr - 5) ** 2 - (sy - y) ** 2));
    front.cut([[sx - half, y], [sx + half, y]], () => w * lerp(1.15, 0.5, row / 18), 'accentShade');
  }
  /* the hill */
  const hill = curve([[-170, 112], [-110, 100], [-40, 106], [30, 100], [100, 106], [170, 100], [170, 180], [-170, 180]], true, 8);
  front.cover(hill);
  front.hatch(hill, 0.04, 2.7 * w, w * 0.8, { tone: (x, y) => 0.24 + (y - 100) / 70 + 0.2 * Math.sin(x * 0.06 + y * 0.1) });
  front.cut(curve([[-170, 112], [-110, 100], [-40, 106], [30, 100], [100, 106], [170, 100]], false, 10), w * 1.5);
  for (const [x, y, h, seed] of [[-104, 106, 12, 2], [-66, 116, 10, 5], [92, 110, 12, 3], [66, 124, 10, 7], [-20, 134, 10, 4], [118, 124, 9, 8]] as const) tuft(front, w, x, y, h, seed);
  front.add(rampant(w), -2, -2);
  return { back, front };
}

/** A paw with four toes and claws; it points along `angle`. */
function paw(plate: Plate, w: number, x: number, y: number, size: number, angle: number, spread = 0.42): void {
  const pad = curve(place([[-0.9, -0.62], [-0.1, -0.78], [0.5, -0.5], [0.62, 0.1], [0.4, 0.62], [-0.3, 0.72], [-0.9, 0.56]], x, y, size, size, angle), true, 5);
  for (let toe = 3; toe >= 0; toe -= 1) {
    const lean = angle + (toe - 1.5) * spread;
    const [tx, ty] = [x + Math.cos(lean) * size * 0.82, y + Math.sin(lean) * size * 0.82];
    const claw = place([[0.18, -0.18], [0.62, -0.02], [0.92, 0.28], [0.5, 0.2], [0.16, 0.18]], tx, ty, size, size, lean);
    plate.form(claw, w * 0.8, w * 1.2);
    const shape = ellipse(tx, ty, size * 0.46, size * 0.31, lean, 0, TAU, 18).slice(0, -1);
    plate.form(shape, w * 0.9, w * 1.6);
  }
  plate.cover(pad);
  plate.hatch(pad, angle + 1.2, 2.1 * w, w * 0.65, { tone: (px, py) => 0.2 + ((px - x) * 0.5 + (py - y) * 0.7) / size });
}

/** A short coat: rows of hairs that lie along a body, closer and brighter in its shadow. With -1 they lie toward its start. */
function coat(plate: Plate, w: number, body: Body, way: 1 | -1, seed: number, from = 0.05, to = 0.95): void {
  const random = chance(seed);
  const gap = 4.3 * Math.max(0.85, w * 0.86);
  const rows = Math.round((body.length * (to - from)) / (gap * 1.2));
  for (let row = 0; row < rows; row += 1) {
    const u = lerp(from, to, (row + 0.5) / rows);
    const many = Math.max(2, Math.round((body.width(u, -1) + body.width(u, 1)) / gap));
    for (let hair = 0; hair < many; hair += 1) {
      const v = clamp(-1 + (2 * (hair + (row % 2 ? 0.75 : 0.25) + (random() - 0.5) * 0.5)) / many, -0.92, 0.92);
      const dark = body.shade(u, v);
      const reach = (way * lerp(6, 11, random()) * Math.max(0.9, w * 0.8)) / body.length;
      const drift = 0.08 * Math.sin(row * 0.7) + 0.1 * v;
      const tip = body.at(clamp(u + reach), clamp(v + drift, -0.95, 0.95));
      plate.cut(curve([body.at(u, v), body.at(clamp(u + reach * 0.55), clamp(v + drift * 0.2, -0.95, 0.95)), tip], false, 4), w * lerp(0.8, 1.5, dark), dark > 0.42 ? 'line' : 'shade');
    }
  }
}

/** A lion that stands on its hind legs and looks to the left. */
function rampant(w: number): Plate {
  const plate = new Plate();
  const random = chance(12);
  const limb = (points: readonly Pt[], widths: readonly number[], far: boolean): Body => {
    const body = new Body(points, profile(widths), undefined, 44);
    plate.halo(body.outline(0, 1, 30), w * 1.4);
    plate.round(body, 2.3 * w, w * 0.72, { bulge: 0.4, lift: far ? 0.34 : 0.04 });
    plate.rails(body, 0, 1, w * 1.05, w * 2.1);
    return body;
  };
  /* tail with its tuft */
  const tail = limb([[50, 62], [74, 74], [96, 60], [94, 30], [78, 6], [84, -22], [104, -34]], [6, 5, 4.4, 4, 3.7, 3.4, 3], false);
  const [ux, uy] = tail.at(1, 0);
  for (const [lean, long, bend] of [[-1.5, 26, 0.7], [0.5, 24, -0.6], [-1.1, 32, 0.4], [0, 32, -0.4], [-0.6, 38, 0.2]] as const) lock(plate, w, [ux - 3, uy + 2], lean, long, 5.4, bend, 70 + Math.round(long));

  /* the far legs */
  const farPaw = limb([[-14, -42], [-46, -46], [-66, -70], [-76, -92]], [13, 10, 7.4, 6.6, 6.4], true).at(1, 0);
  paw(plate, w, farPaw[0] - 2, farPaw[1] - 5, 9.5, -2.05);
  const farLeg = limb([[34, 52], [-2, 62], [-14, 82], [4, 98], [-6, 108]], [20, 17, 11, 7.5, 6.4, 6.4], true);
  coat(plate, w, farLeg, 1, 32, 0.2, 0.93);
  const farFoot = farLeg.at(1, 0);
  paw(plate, w, farFoot[0] - 8, farFoot[1] + 1, 9.5, 2.95, 0.26);

  /* the trunk: rump, small waist, deep chest */
  const trunk = new Body([[46, 74], [42, 44], [22, 10], [2, -18], [-14, -44], [-24, -66]], profile([12, 24, 21, 24, 29, 25, 20]), profile([12, 20, 21, 19, 20, 22, 20]), 70);
  const hide = trunk.outline(0, 1, 46);
  plate.halo(hide, w * 1.6);
  plate.round(trunk, 2.3 * w, w * 0.7, { bulge: 0.5, lift: -0.14 });
  coat(plate, w, trunk, -1, 31, 0.1, 0.97);
  for (let rib = 0; rib < 4; rib += 1) plate.cut(curve([trunk.at(0.42 + rib * 0.055, 0.5), trunk.at(0.45 + rib * 0.055, 0), trunk.at(0.47 + rib * 0.05, -0.6)]), w * 0.9, 'shade');
  plate.contour(hide, w * 1.1, w * 2.2);
  /* short hair along the belly */
  for (let hair = 0; hair < 22; hair += 1) {
    const [x, y] = trunk.at(lerp(0.2, 0.66, hair / 21), -0.98);
    plate.cut(curve([[x, y], [x - 3.4, y + 4], [x - 4 - random() * 2, y + 8.5]], false, 4), w * 1.05);
  }

  /* the near hind leg with its thigh */
  const near = limb([[40, 50], [20, 74], [6, 88], [28, 106], [20, 120]], [25, 22, 14, 9, 7.6, 7.4], false);
  coat(plate, w, near, 1, 33, 0.02, 0.93);
  const [fx, fy] = near.at(1, 0);
  paw(plate, w, fx - 9, fy + 1, 10.5, 3.0, 0.26);
  plate.cut(curve([[56, 34], [66, 52], [62, 76], [44, 88]]), w * 1.6);

  /* the mane: rows of locks round the head, the outer ones first */
  const [cx, cy] = [-32, -84];
  const rows: readonly (readonly [r: number, count: number, long: number, wide: number])[] = [[30, 17, 46, 6.4], [24, 15, 42, 5.8], [18, 13, 32, 5], [13, 10, 22, 4.2]];
  rows.forEach(([r, count, long, wide], row) => {
    for (let index = 0; index < count; index += 1) {
      /* from the crown over the nape and down to the breast */
      const t = (index % 2 ? count - 1 - (index - 1) / 2 : index / 2) / (count - 1);
      const angle = lerp(-2.0, 2.45, t);
      const root: Pt = [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r];
      const fall = angle < 1.57 ? lerp(1.15, 0.2, smooth(-1.6, 1.4, angle)) : -0.35;
      lock(plate, w, root, angle + (random() - 0.5) * 0.2, long * lerp(0.86, 1.14, random()) * (angle > 0.5 ? 1.12 : 1) * lerp(0.5, 1, smooth(-2.1, -1, angle)), wide * lerp(0.9, 1.15, random()), fall, 100 + row * 30 + index);
    }
  });

  /* the near fore leg grows out of the mane */
  const arm = limb([[-10, -30], [-34, -12], [-58, -20], [-76, -40]], [15, 12.5, 8.6, 7.4, 7], false);
  coat(plate, w, arm, 1, 34, 0.08, 0.92);
  const [ax, ay] = arm.at(1, 0);
  paw(plate, w, ax - 4, ay - 4, 11, -2.3);
  for (const [x, y, lean, bend] of [[-2, -46, 1.9, -0.5], [-14, -50, 2.2, -0.4], [-26, -54, 2.0, -0.3], [8, -48, 1.6, -0.4]] as const) lock(plate, w, [x, y], lean, 30, 5.4, bend, 200 + x);

  headOf(plate, w, cx - 7, cy + 2, 23.5);
  return plate;
}

/** The head of the lion from the side, looking to the left, with an open mouth and a crown. */
function headOf(plate: Plate, w: number, x: number, y: number, h: number): void {
  const put = (points: readonly Pt[]): Pt[] => place(points, x, y, h, h, 0.06);
  /* ear */
  const ear = curve(put([[0.12, -0.62], [0.2, -0.98], [0.46, -1.06], [0.6, -0.8], [0.46, -0.5]]), true, 6);
  plate.halo(ear, w);
  plate.hatch(ear, 0.9, 2 * w, w * 0.7);
  plate.contour(ear, w, w * 1.7);
  /* lower jaw and tongue */
  const jaw = curve(put([[0.05, 0.34], [-0.5, 0.52], [-0.98, 0.56], [-1.12, 0.7], [-1.02, 0.94], [-0.6, 1.06], [-0.12, 0.98], [0.3, 0.72]]), true, 6);
  plate.halo(jaw, w);
  plate.hatch(jaw, 0.2, 2.1 * w, w * 0.7, { tone: (_, py) => 0.2 + (py - y - 0.5 * h) / (0.6 * h) });
  plate.contour(jaw, w, w * 1.9);
  for (let hair = 0; hair < 5; hair += 1) plate.cut(curve(put([[-0.98 + hair * 0.17, 0.96 + hair * 0.02], [-1 + hair * 0.17, 1.14], [-0.9 + hair * 0.17, 1.32]]), false, 4), w * 1.1);
  plate.cut(curve(put([[-0.3, 0.42], [-0.72, 0.42], [-1.1, 0.5], [-1.24, 0.66]])), (t) => w * 3.4 * (1 - 0.5 * t), 'shade');
  /* skull and muzzle */
  const skull = curve(put([[0.46, -0.62], [0.1, -0.78], [-0.26, -0.74], [-0.52, -0.54], [-0.86, -0.42], [-1.22, -0.36], [-1.42, -0.24], [-1.42, -0.04], [-1.3, 0.12], [-1.24, 0.32], [-0.94, 0.38], [-0.6, 0.28], [-0.3, 0.36], [0.02, 0.5], [0.42, 0.42], [0.66, 0]]), true, 7);
  plate.halo(skull, w * 1.2);
  plate.hatch(skull, 0.5, 2.2 * w, w * 0.65, { bend: 0.05, tone: (px, py) => 0.1 + 0.5 * smooth(-0.3, 0.5, (py - y) / h) + 0.42 * smooth(-0.3, 0.6, (px - x) / h) });
  plate.contour(skull, w * 1.1, w * 2);
  const nose = curve(put([[-1.42, -0.26], [-1.24, -0.32], [-1.12, -0.18], [-1.22, -0.02], [-1.4, -0.02]]), true, 5);
  plate.cover(nose);
  plate.hatch(nose, 0, 1.5 * w, w * 0.9);
  plate.contour(nose, w * 0.9, w * 1.4);
  plate.cut(curve(put([[-1.28, 0.02], [-1.14, 0.16], [-0.86, 0.16], [-0.6, 0.02]])), w * 1.2);
  for (let row = 0; row < 3; row += 1) plate.cut(curve(put([[-0.98, 0.04 + row * 0.09], [-0.66, 0.1 + row * 0.13], [-0.3, 0.06 + row * 0.2]])), (t) => w * (1 - 0.75 * t));
  for (const [tx, ty, long, way] of [[-1.16, 0.34, 0.24, 1], [-0.66, 0.3, 0.16, 1], [-1, 0.58, 0.2, -1]] as const) plate.form(put([[tx - 0.07, ty], [tx, ty + way * long], [tx + 0.08, ty]]), w * 0.8, w * 1.2);
  /* eye under the brow */
  const [ex, ey] = put([[-0.42, -0.24]])[0];
  plate.halo(ellipse(ex, ey, 0.16 * h, 0.1 * h, 0.25).slice(0, -1), w * 0.4);
  plate.contour(ellipse(ex, ey, 0.16 * h, 0.1 * h, 0.25).slice(0, -1), w * 0.8, w * 1.2);
  spot(plate, ex - 0.02 * h, ey, 0.09 * h);
  plate.cut(curve(put([[-0.7, -0.3], [-0.5, -0.46], [-0.2, -0.38], [-0.02, -0.18]])), w * 2);
  plate.cut(curve(put([[-0.62, -0.1], [-0.72, 0], [-0.7, 0.12]])), w);

  /* the crown */
  const top = put([[0.66, -0.7], [0.92, -1.5], [0.5, -1.14], [0.28, -1.84], [-0.04, -1.2], [-0.42, -1.78], [-0.46, -1.08], [-0.9, -1.34], [-0.6, -0.58]]);
  plate.halo(top, w * 1.4);
  plate.hatch(top, Math.PI / 2, 2 * w, w * 0.8, { ink: 'accentShade', tone: (px) => 0.3 + (px - x) / (1.4 * h) });
  plate.contour(top, w * 1.5, w * 2.5, 'accent');
  plate.cut(curve(put([[-0.66, -0.78], [0, -0.96], [0.7, -0.9]])), () => w * 1.3, 'accent');
  for (const [tx, ty] of [[0.93, -1.58], [0.28, -1.93], [-0.43, -1.87], [-0.93, -1.42]] as const) {
    const [px, py] = put([[tx, ty]])[0];
    spot(plate, px, py, 0.075 * h, 'accent');
  }
}
