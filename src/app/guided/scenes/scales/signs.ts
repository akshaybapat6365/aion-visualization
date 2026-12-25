/* Sun, moon and stars, the brass weight, the signpost, and the three medals of the last step. */

import { Body, Plate, TAU, chance, clamp, curve, dense, ellipse, lerp, place, profile, turned } from './engrave';
import type { Pt } from './engrave';
import { cloth, crown, head } from './people';
import type { Hand } from './people';

/** The sun: a disc with straight and waving rays by turns. r is the radius of the disc. */
export function sun(r: number, weight: number): Plate {
  const plate = new Plate();
  const rays = 16;
  for (let ray = 0; ray < rays; ray += 1) {
    const angle = (ray / rays) * TAU;
    const at = (out: number, side: number): Pt => [Math.cos(angle) * out * r - Math.sin(angle) * side * r, Math.sin(angle) * out * r + Math.cos(angle) * side * r];
    if (ray % 2) {
      const flame = curve([at(1.12, -0.13), at(1.36, -0.05), at(1.56, -0.12), at(1.86, 0.05), at(1.6, 0.06), at(1.4, 0.12), at(1.12, 0.13)], false, 5);
      plate.form(flame, weight * 0.9, weight * 1.3);
    } else {
      plate.form([at(1.12, -0.14), at(1.72, 0), at(1.12, 0.14)], weight * 0.9, weight * 1.3);
      plate.cut([at(1.16, 0), at(1.56, 0)], weight * 0.8);
    }
  }
  const disc = ellipse(0, 0, r, r, 0, 0, TAU, 44).slice(0, -1);
  plate.form(disc, weight * 1.4, weight * 2.2);
  plate.hatch(disc, 0.5, Math.max(1.9, r * 0.1), weight * 0.8, { bend: 0.1, tone: (x, y) => 0.42 + (x + y) / (2.2 * r) });
  plate.cut(ellipse(0, 0, 0.8 * r, 0.8 * r, 0, 0, TAU, 40), () => weight * 0.7);
  return plate;
}

/** The moon: a crescent whose dark part is only just seen. */
export function moon(r: number, weight: number): Plate {
  const plate = new Plate();
  const disc = ellipse(0, 0, r, r, 0, 0, TAU, 48).slice(0, -1);
  plate.cover(disc);
  const cx = 0.42 * r;
  const inner = 0.86 * r;
  plate.hatch(disc, -0.6, Math.max(1.8, r * 0.085), weight * 0.95, { bend: 0.08, tone: (x, y) => (Math.hypot(x - cx, y + 0.1 * r) > inner ? 1.1 : -1), ink: 'line' });
  plate.cut(Array.from({ length: 40 }, (_, index) => {
    const angle = lerp(1.78, TAU - 1.4, index / 39);
    return [cx + Math.cos(angle) * inner, -0.1 * r + Math.sin(angle) * inner] as Pt;
  }).filter(([x, y]) => Math.hypot(x, y) < r * 1.01), weight * 1.5);
  plate.contour(disc, weight * 0.55, weight * 0.55, 'shade');
  plate.cut(ellipse(0, 0, r, r, 0, 2.0, TAU - 1.15, 34), weight * 2.2);
  return plate;
}

export function star(plate: Plate, x: number, y: number, r: number, weight: number): void {
  const points = Array.from({ length: 12 }, (_, index) => {
    const angle = (index / 12) * TAU - Math.PI / 2;
    const out = index % 2 ? 0.3 : index % 4 ? 0.62 : 1;
    return [x + Math.cos(angle) * r * out, y + Math.sin(angle) * r * out] as Pt;
  });
  plate.cut(points, () => weight * 0.9);
  plate.cut([[x - r * 0.3, y], [x + r * 0.3, y]], () => r * 0.6);
}

/** An old brass weight with a knob. It stands on y = 0. */
export function brass(h: number, weight: number): Plate {
  const plate = new Plate();
  const make = { weight, flat: 0.2, gap: weight > 0.85 ? 2.4 : 2.1 };
  turned(plate, 0, -0.62 * h, 0, profile([0.33, 0.36, 0.37, 0.38, 0.4].map((r) => r * h)), { ...make, lid: true, rings: [0.16, 0.84] });
  turned(plate, 0, -0.76 * h, -0.62 * h, profile([0.1, 0.08, 0.12].map((r) => r * h)), make);
  turned(plate, 0, -1.0 * h, -0.75 * h, profile([0.03, 0.13, 0.17, 0.15, 0.08].map((r) => r * h)), make);
  return plate;
}

/** A signpost with two arms that point apart. It stands on y = 0. */
export function signpost(h: number, weight: number): Plate {
  const plate = new Plate();
  const on = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [x * h, y * h] as Pt);
  const pole = new Body(on([[0, 0], [0.004, -0.5], [0, -1]]), () => 0.024 * h, undefined, 30);
  plate.cover(pole.outline(0, 1, 20));
  plate.round(pole, 3, weight * 0.6, { bulge: 0.4 });
  plate.rails(pole, 0, 1, weight, weight * 1.7);
  plate.form(curve(on([[-0.034, -0.99], [0, -1.05], [0.034, -0.99], [0, -0.975]]), true, 5), weight * 0.9, weight * 1.5);
  for (const [way, y] of [[-1, -0.86], [1, -0.72]] as const) {
    const board = dense(place(on([[-0.05, -0.052], [0.42, -0.052], [0.53, 0], [0.42, 0.052], [-0.05, 0.052]]), 0, y * h, way, 1, way * -0.06), 6);
    plate.form(board, weight * 1.1, weight * 2);
    plate.hatch(board, way * -0.06, Math.max(2.4, 0.026 * h), weight * 0.65, { tone: (x, py) => 0.42 + 0.35 * Math.sin(x * 0.12 + py) });
    for (const dy of [-0.02, 0.02]) plate.cut(ellipse(0, (y + dy) * h, 0.006 * h, 0.006 * h, 0, 0, TAU, 8), () => weight * 1.2);
  }
  return plate;
}

/** The word "self" in one stroke of the pen. The height of the e is 1, and the line on which it stands is 0. */
const SELF: readonly Pt[] = [
  [0, 0], [0.5, -0.55], [0.86, -1.08], [0.98, -0.6], [0.78, -0.06], [0.3, -0.08],
  [0.8, 0.04], [1.4, -0.3], [1.95, -0.78], [1.82, -1.06], [1.48, -0.8], [1.5, -0.2], [1.86, 0.02],
  [2.5, -0.5], [3.12, -1.62], [3.02, -2.1], [2.72, -1.6], [2.62, -0.4], [2.9, 0.03],
  [3.5, -0.5], [4.12, -1.62], [4.02, -2.1], [3.7, -1.5], [3.5, 0], [3.36, 0.86], [3.62, 0.72], [3.72, 0.06], [4.4, -0.36],
];

/**
 * A paper tag with a hole and a piece of string, middle at 0,0. `way` is the
 * side of the hole. The word itself is set as text over it; on a plate, which
 * has no text, "self" is `written` on the paper.
 */
export function paper(w: number, h: number, weight: number, way: number, written = false): Plate {
  const plate = new Plate();
  const cut = Math.min(h * 0.32, 9);
  const half = w / 2;
  const at = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [-way * x, y] as Pt);
  const outline = dense(at([[-half + cut, -h / 2], [half, -h / 2], [half, h / 2], [-half + cut, h / 2], [-half, h / 2 - cut], [-half, -h / 2 + cut]]), 4);
  plate.cover(outline);
  plate.contour(way > 0 ? outline.slice().reverse() : outline, weight * 1, weight * 2);
  const lines = Math.max(2, Math.round(h / 7));
  for (let line = 0; line < lines; line += 1) {
    const x = half - 2.2 - line * 2.1;
    plate.cut(at([[x, h / 2 - 2 - line * 2.4], [x, h / 2 - h * 0.62 + line * 3.4]]), weight * 0.6, 'shade');
  }
  plate.contour(ellipse(-way * (-half + cut * 0.75), 0, 1.9 + weight * 0.4, 1.9 + weight * 0.4, 0, 0, TAU, 12).slice(0, -1), weight * 0.9, weight * 1.1);
  if (written) plate.cut(curve(SELF.map(([x, y]) => [(0.135 * x - 0.34) * w, (0.21 * y + 0.13) * h] as Pt), false, 7), weight * 1.7);
  return plate;
}

/* ---------- medals ---------- */

function coin(plate: Plate, r: number, weight: number): number {
  const rim = ellipse(0, 0, r, r, 0, 0, TAU, 80).slice(0, -1);
  plate.cover(rim);
  plate.contour(rim, weight * 1.2, weight * 2.4);
  const beads = r > 30 ? 48 : 28;
  for (let bead = 0; bead < beads; bead += 1) {
    const angle = (bead / beads) * TAU;
    plate.cut([[Math.cos(angle) * r * 0.9, Math.sin(angle) * r * 0.9], [Math.cos(angle) * r * 0.95, Math.sin(angle) * r * 0.95]], () => weight * 1.2);
  }
  plate.contour(ellipse(0, 0, r * 0.86, r * 0.86, 0, 0, TAU, 72).slice(0, -1), weight * 0.8, weight * 1);
  return r * 0.86;
}

export type Medal = 'underworld' | 'couple' | 'unity';
export const MEDALS: readonly Medal[] = ['underworld', 'couple', 'unity'];

export function medal(r: number, weight: number, kind: Medal): Plate {
  const plate = new Plate();
  const field = coin(plate, r, weight);
  const disc = ellipse(0, 0, field, field, 0, 0, TAU, 60).slice(0, -1);
  const fine = r > 30;
  const on = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [x * field, y * field] as Pt);
  /** What reaches over the rim is cut off. */
  const clip = (other: Plate): void => {
    for (const cut of other.cuts) {
      const size = cut.ink === 'cover' ? 2 : 3;
      for (let index = 0; index < cut.data.length; index += size) {
        const out = Math.hypot(cut.data[index], cut.data[index + 1]);
        if (out > field * 0.985) {
          cut.data[index] *= (field * 0.985) / out;
          cut.data[index + 1] *= (field * 0.985) / out;
          if (size === 3) cut.data[index + 2] = 0;
        }
      }
      plate.cuts.push(cut);
    }
  };
  if (kind === 'underworld') {
    /* the ruler sits before a lit cave: he himself stays black */
    const art = new Plate();
    const gap = fine ? 2.6 : 2.2;
    const rows = Math.round((2 * field) / gap);
    for (let row = 1; row < rows; row += 1) {
      const y = -field + row * gap;
      const half = Math.sqrt(Math.max(0, field * field - y * y)) * 0.985;
      art.cut([[-half, y], [0, y], [half, y]], () => weight * (row % 2 ? 0.95 : 0.65), 'shade');
    }
    const body = curve(on([[-0.98, 1.1], [-0.86, 0.56], [-0.56, 0.3], [-0.24, 0.2], [0.24, 0.2], [0.56, 0.3], [0.86, 0.56], [0.98, 1.1]]), false, 7);
    art.form(body, weight * 1.2, weight * 1.9);
    for (const x of [-0.62, -0.4, -0.16, 0.12, 0.36, 0.6]) art.cut(curve(on([[x * 0.6, 0.34], [x * 0.9, 0.62], [x * 1.1, 0.96]])), weight * 0.9, 'shade');
    const skull = curve(on([[0, -0.46], [0.24, -0.38], [0.31, -0.12], [0.25, 0.14], [0.14, 0.42], [0, 0.56], [-0.14, 0.42], [-0.25, 0.14], [-0.31, -0.12], [-0.24, -0.38]]), true, 7);
    art.form(skull, weight * 1.2, weight * 1.9);
    for (const way of [-1, 1]) {
      art.cut(curve(on([[way * 0.05, -0.1], [way * 0.13, -0.15], [way * 0.21, -0.11]])), weight * 1.9);
      art.cut(on([[way * 0.09, -0.055], [way * 0.17, -0.06]]), () => weight * 1.5);
    }
    art.cut(curve(on([[0, -0.1], [0.03, 0.06], [-0.03, 0.08]])), weight * 1.1);
    for (let strand = -3; strand <= 3; strand += 1) art.cut(curve(on([[strand * 0.055, 0.17 + 0.012 * strand * strand], [strand * 0.05, 0.34], [strand * 0.02, 0.52 - 0.02 * strand * strand]])), weight * 0.8, 'shade');
    /* a crown of black spikes, and the fork with two prongs */
    const spikes: Pt[] = [[-0.31, -0.3]];
    for (const [x, high] of [[-0.27, 0.66], [-0.14, 0.78], [0, 0.88], [0.14, 0.78], [0.27, 0.66]] as const) spikes.push([x * 1.25, -high], [x + 0.065, -0.44]);
    spikes.pop();
    spikes.push([0.31, -0.3], [0, -0.38]);
    art.form(dense(on(spikes), 3), weight * 1.1, weight * 1.8);
    const shaft = new Body(on([[0.64, 1.0], [0.62, 0], [0.61, -0.42]]), () => 0.026 * field, undefined, 20);
    art.form(shaft.outline(0, 1, 10), weight * 1, weight * 1.5);
    const fork = curve(on([[0.46, -0.86], [0.44, -0.56], [0.53, -0.42], [0.69, -0.42], [0.78, -0.56], [0.76, -0.86], [0.71, -0.6], [0.61, -0.5], [0.51, -0.6]]), true, 4);
    art.form(fork, weight * 1, weight * 1.6);
    clip(art);
  } else if (kind === 'couple') {
    const art = new Plate();
    plate.hatch(disc, 0.9, fine ? 4.2 : 3.4, weight * 0.55, { tone: (x, y) => 0.62 - (x * x + y * y) / (field * field) });
    for (const way of [1, -1]) {
      const hand: Hand = { plate: art, s: 0.72 * field, weight: weight * (fine ? 1 : 0.95) };
      const x = way * 0.44;
      cloth({ ...hand, s: field }, [[x - 0.2, 0.3], [x - 0.52, 0.46], [x - 0.66, 1.05]], [[x + 0.2, 0.3], [x + 0.52, 0.46], [x + 0.66, 1.05]], { folds: fine ? 5 : 3, seed: way + 5, hem: 0, start: [0, 0.3], dark: way > 0 ? 0 : 0.15 });
      head(hand, { x: x / 0.72, y: 0.36 / 0.72, look: -way, turn: -way * 0.1, wear: way > 0 ? 'long' : 'hair', beard: way < 0 });
      if (way < 0) crown(hand, (points) => place(points.map(([px, py]) => [px * hand.s, (py - 1.22) * hand.s] as Pt), x * field, 0.36 * field, 1, 1, 0.1), [0, 0], 0.9);
      else {
        /* the goddess wears the crescent of the moon */
        const horns = place(on([[-0.3, -0.98], [-0.22, -0.8], [0, -0.7], [0.22, -0.8], [0.3, -0.98], [0.14, -0.86], [0, -0.82], [-0.14, -0.86]]), x * field - 0.02 * field, 0.34 * field - 0.0 * field, 1, 1, -0.1);
        art.form(curve(horns, true, 4), weight * 1, weight * 1.6);
      }
    }
    star(art, 0, -0.62 * field, 0.15 * field, weight * 1.2);
    clip(art);
  } else {
    /* one crowned figure on the top of the world, in rays; small people below look up */
    const art = new Plate();
    for (let ray = 0; ray < (fine ? 44 : 26); ray += 1) {
      const angle = (ray / (fine ? 44 : 26)) * TAU;
      const [cx, cy] = [0, -0.22 * field];
      const from = 0.5 * field;
      const long = (ray % 2 ? 0.86 : 1.4) * field;
      art.cut([[cx + Math.cos(angle) * from, cy + Math.sin(angle) * from], [cx + Math.cos(angle) * long, cy + Math.sin(angle) * long]], (t) => weight * lerp(1.1, 0.6, t));
    }
    const hill = curve(on([[-1.1, 1.0], [-0.72, 0.62], [-0.3, 0.42], [0, 0.38], [0.3, 0.42], [0.72, 0.62], [1.1, 1.0]]), false, 6);
    art.form(hill, weight * 1, weight * 1.4);
    const s = 0.4 * field;
    const hand: Hand = { plate: art, s, weight };
    cloth(hand, [[-0.34, -0.9], [-0.86, -0.5], [-1.0, 0.4], [-1.36, 1.3]], [[0.34, -0.9], [0.86, -0.5], [1.0, 0.4], [1.36, 1.3]], { folds: fine ? 6 : 4, seed: 4, hem: 0.05, start: [0, 0.3] });
    head(hand, { x: 0, y: -0.84, look: 0, wear: 'hair', beard: true, size: 1.12 });
    crown(hand, (points) => points.map(([x, y]) => [x * s * 1.2, (y - 2.06) * s] as Pt), [0, 0], 1.05);
    for (const [x, y] of [[-0.66, 0.84], [-0.4, 0.74], [-0.13, 0.82], [0.13, 0.76], [0.4, 0.82], [0.66, 0.82]] as const) {
      art.form(curve(on([[x - 0.13, y + 0.3], [x - 0.1, y + 0.12], [x, y + 0.08], [x + 0.1, y + 0.12], [x + 0.13, y + 0.3]]), false, 4), weight * 0.8, weight * 1.2);
      art.form(ellipse(x * field, y * field, 0.066 * field, 0.078 * field, 0, 0, TAU, 12).slice(0, -1), weight * 0.9, weight * 1.3);
    }
    clip(art);
  }
  return plate;
}

/** A sky with a few stars, away from the places given. */
export function stars(width: number, height: number, count: number, weight: number, free: (x: number, y: number) => boolean): Plate {
  const plate = new Plate();
  const random = chance(64);
  const set: Pt[] = [];
  for (let tries = 0; tries < 900 && set.length < count; tries += 1) {
    const x = random() * width;
    const y = random() ** 1.2 * height;
    if (!free(x, y) || set.some(([ox, oy]) => Math.hypot(ox - x, oy - y) < width * 0.055)) continue;
    set.push([x, y]);
    star(plate, x, y, lerp(1.7, 5, random() ** 3) * clamp(width / 700, 0.75, 1.1), weight);
  }
  return plate;
}
