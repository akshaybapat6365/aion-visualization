/*
 * The constellation of light and dark: a pair of scales. In one pan lies a
 * small sun, in the other a dark globe, and the beam stands level.
 */

import { Body, TAU, clamp, curve, ellipse, lerp, place, profile } from '../aion/engrave';
import type { Pt } from '../aion/engrave';
import { dot, scaled } from '../aion/burin';
import type { Burin } from '../aion/burin';

/** Half the length of the beam, and the height of the rims of the pans. */
export const REACH = 186;
export const RIM = 66;

function pan(burin: Burin, x: number): void {
  const { plate, k, w } = burin;
  const wide = 82;
  const bowl = scaled([...ellipse(x, RIM, wide, 50, 0, 0, Math.PI, 30)], k);
  plate.halo(bowl, w);
  plate.round(new Body(scaled([[x - wide, RIM + 2], [x, RIM + 2], [x + wide, RIM + 2]], k), () => 0.01, (u) => 49 * k * Math.sqrt(clamp(1 - (2 * u - 1) ** 2)), 40), 2.2 * w, w * 0.65, { bulge: 0, tone: (u, v) => 0.12 + 0.75 * u * u + 0.3 * v });
  plate.contour(bowl, w * 1.1, w * 2.1);
  for (const depth of [0.62, 0.74]) plate.cut(scaled(ellipse(x, RIM, wide * (1 - depth * 0.13), 50 * depth, 0, 0.1, Math.PI - 0.1, 26), k), w * 0.9);
  plate.form(scaled(ellipse(x, RIM + 53, 9, 7, 0, 0, TAU, 14).slice(0, -1), k), w, w * 1.6);
}

/** The front half of the rim lies over what stands in the pan. */
function lip({ plate, k, w }: Burin, x: number): void {
  const outer = ellipse(x, RIM, 82, 14, 0, 0, Math.PI, 30);
  const inner = ellipse(x, RIM - 2, 76, 10, 0, 0, Math.PI, 30);
  plate.cover(scaled([...outer, ...[...inner].reverse()], k));
  plate.cut(scaled(outer, k), () => w * 1.5);
  plate.cut(scaled(inner, k), () => w * 0.8);
}

function cords({ plate, k, w }: Burin, x: number): void {
  for (const way of [-1, 1]) {
    const to: Pt = [x + way * 80, RIM];
    const from: Pt = [x, -140];
    const line = Array.from({ length: 25 }, (_, index) => {
      const t = index / 24;
      return [lerp(from[0], to[0], t) + way * 5 * Math.sin(Math.PI * t), lerp(from[1], to[1], t)] as Pt;
    });
    plate.cut(scaled(line, k), () => w * 3.4, 'gap');
    plate.cut(scaled(line, k), () => w * 0.9);
    /* twisted cord */
    for (let bead = 1; bead < 24; bead += 1) {
      const [bx, by] = line[bead];
      plate.cut(scaled([[bx - 3, by - 3], [bx + 3, by + 3]], k), w * 0.7, 'shade');
    }
  }
}

/** A turned column on a round foot. */
function column(burin: Burin): void {
  const { plate, k, w } = burin;
  const foot = scaled(curve([[-104, 286], [-100, 262], [-62, 250], [-34, 232], [34, 232], [62, 250], [100, 262], [104, 286], [60, 296], [0, 299], [-60, 296]], true, 6), k);
  plate.halo(foot, w);
  plate.hatch(foot, 0, 2.1 * w, w * 0.65, { bend: 0.04, tone: (x, y) => 0.42 + x / (150 * k) + (y / k - 262) / 110 });
  plate.contour(foot, w, w * 2);
  plate.cut(scaled(curve([[-100, 266], [-50, 276], [0, 279], [50, 276], [100, 266]]), k), w * 1.1);
  plate.cut(scaled(curve([[-60, 251], [-30, 257], [0, 259], [30, 257], [60, 251]]), k), w);
  const shaft = new Body(scaled([[0, -166], [0, 30], [0, 236]], k), profile([9, 8, 10, 13, 10, 9, 12, 17, 21, 22, 19, 14, 11, 13, 18, 25].map((value) => value * k)), undefined, 90);
  const outline = shaft.outline(0, 1, 80);
  plate.halo(outline, w);
  plate.round(shaft, 2.15 * w, w * 0.65, { bulge: 0.32, tone: (u, v) => shaft.shade(u, v) + 0.1 });
  plate.rails(shaft, 0, 1, w * 1, w * 2);
  /* rings that part the pieces of the column */
  for (const [y, half] of [[-118, 17], [-40, 15], [-26, 19], [112, 16], [126, 20]] as const) {
    const ring = scaled(curve([[-half, y - 5], [0, y - 3], [half, y - 5], [half + 3, y], [half, y + 5], [0, y + 8], [-half, y + 5], [-half - 3, y]], true, 4), k);
    plate.form(ring, w * 0.9, w * 1.7);
    plate.hatch(ring, 0, 1.9 * w, w * 0.6, { tone: (x) => 0.35 + x / (26 * k) });
  }
}

function beam(burin: Burin): void {
  const { plate, k, w } = burin;
  for (const side of [-1, 1]) {
    const arm = new Body(scaled([[0, -176], [side * 52, -196], [side * 112, -178], [side * 160, -160], [side * REACH, -166]], k), profile([13, 12, 11, 9, 7.5, 6, 5, 3.6].map((value) => value * k)), undefined, 60);
    const outline = arm.outline(0, 1, 40);
    plate.halo(outline, w);
    plate.round(arm, 2.15 * w, w * 0.62, { bulge: 0.3, tone: (u, v) => arm.shade(u, v) + 0.12 });
    plate.contour(outline, w, w * 1.9);
    /* the scroll at the end carries the cords */
    plate.cut(scaled(Array.from({ length: 26 }, (_, index) => {
      const turn = (index / 25) * 5.4;
      const r = lerp(17, 4, index / 25);
      return [side * (REACH + 4 - Math.sin(turn) * r * 0.2 + (1 - Math.cos(turn)) * r * 0.62), -152 - Math.cos(turn) * r * 0.86] as Pt;
    }), k), () => w * 1.7);
    plate.cut(scaled(ellipse(side * REACH, -142, 6, 7, 0, 0, TAU, 14), k), () => w * 1.2);
  }
  /* the tongue shows that both sides weigh the same */
  const shears = scaled(curve([[-17, -186], [-20, -226], [-9, -262], [0, -272], [9, -262], [20, -226], [17, -186]], false, 6), k);
  plate.form(shears, w * 0.9, w * 1.7);
  const tongue = scaled([[-4.5, -184], [0, -254], [4.5, -184]], k);
  plate.cover(tongue);
  plate.contour(tongue, w * 0.9, w * 1.5);
  const hub = scaled(ellipse(0, -176, 20, 20, 0, 0, TAU, 30).slice(0, -1), k);
  plate.halo(hub, w * 0.6);
  plate.contour(hub, w, w * 2);
  plate.contour(scaled(ellipse(0, -176, 12, 12, 0, 0, TAU, 22).slice(0, -1), k), w * 0.7, w * 1.2);
}

function sun(burin: Burin, x: number, y: number): void {
  const { plate, k, w } = burin;
  for (let ray = 0; ray < 16; ray += 1) {
    const angle = (ray / 16) * TAU + 0.1;
    const long = ray % 2 ? 62 : 52;
    const spread = ray % 2 ? 0.13 : 0.1;
    const wave = ray % 2 ? 0 : 0.12;
    const at = (r: number, turn: number): Pt => [x + Math.cos(angle + turn) * r, y + Math.sin(angle + turn) * r];
    plate.form(scaled(curve([at(32, -spread * 1.5), at(43, -spread * 0.6 + wave), at(long, 0), at(43, spread * 0.6 + wave), at(32, spread * 1.5)], false, 3), k), w * 0.7, w * 1.2);
  }
  const disc = scaled(ellipse(x, y, 32, 32, 0, 0, TAU, 36).slice(0, -1), k);
  plate.form(disc, w, w * 1.7);
  plate.hatch(disc, 0.7, 2.2 * w, w * 0.55, { bend: 0.12, tone: (px, py) => 0.05 + ((px / k - x) + (py / k - y)) / 60 });
  for (const side of [-1, 1]) {
    plate.cut(scaled(curve([[x + side * 17, y - 5], [x + side * 11, y - 8.5], [x + side * 5, y - 5]]), k), w * 1.1);
    dot(burin, scaled([[x + side * 11, y - 3.4]], k)[0], Math.max(0.7, 2.4 * k));
  }
  plate.cut(scaled(curve([[x - 1, y - 6], [x + 3, y + 5], [x - 2, y + 7]]), k), w * 0.9);
  plate.cut(scaled(curve([[x - 9, y + 13], [x, y + 17], [x + 9, y + 13]]), k), w * 1.1);
}

/** A globe that turns its dark side to us: only the edge has light. */
function darkGlobe({ plate, k, w }: Burin, x: number, y: number): void {
  const r = 40;
  const disc = scaled(ellipse(x, y, r, r, 0, 0, TAU, 40).slice(0, -1), k);
  plate.halo(disc, w);
  const rows = Math.round((2 * r * k) / (1.75 * w));
  for (let row = 1; row < rows; row += 1) {
    const v = -1 + (2 * row) / rows;
    const half = Math.sqrt(1 - v * v) * r;
    const from = -half + 11 + 9 * v * v;
    const line = Array.from({ length: 15 }, (_, index) => {
      const q = lerp(from, half, index / 14);
      return [q, v * r + 5 * (1 - (q / r) ** 2)] as Pt;
    });
    plate.cut(place(line, x, y, 1, 1, -0.5).map(([px, py]) => [px * k, py * k] as Pt), () => w * 1.05, 'shade');
  }
  plate.contour(disc, w, w * 1.9);
}

export function balance(burin: Burin): void {
  column(burin);
  for (const side of [-1, 1]) pan(burin, side * REACH);
  sun(burin, -REACH, 22);
  darkGlobe(burin, REACH, 28);
  for (const side of [-1, 1]) {
    lip(burin, side * REACH);
    cords(burin, side * REACH);
  }
  beam(burin);
}
