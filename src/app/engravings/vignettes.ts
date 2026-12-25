/*
 * The small engravings of the home page. Each one is drawn in its own measure;
 * `w` is the weight of a plain line in that measure, so that a line keeps its
 * strength when the picture stands smaller on a phone.
 */

import { Body, Plate, TAU, chance, clamp, curve, ellipse, lerp, place, profile, smooth } from '../guided/scenes/aion/engrave';
import type { Pt } from '../guided/scenes/aion/engrave';
import { fish } from '../guided/scenes/aion/fish';
import type { FishDrawing } from '../guided/scenes/aion/fish';
import { snakeSkin } from '../guided/scenes/aion/lion';
import { star } from '../guided/scenes/aion/stars';

export interface Vignette {
  width: number;
  height: number;
  draw(w: number): Plate;
  /** A word that stands in the picture. */
  word?: { text: string; x: number; y: number; size: number };
}

const GILT = { line: 'accent', shade: 'accentShade' } as const;

const spot = (plate: Plate, x: number, y: number, radius: number, ink: 'line' | 'accent' | 'gap' = 'line'): void => {
  plate.cut(ellipse(x, y, radius * 0.5, radius * 0.5, 0, 0, TAU, 14), () => radius * 1.02, ink);
};

/** A printed word seen from afar: upright strokes in the height of small letters, some of them taller. */
function word(plate: Plate, on: (along: number, up: number) => Pt, from: number, to: number, size: number, w: number, seed: () => number): void {
  for (let x = from; x < to; x += size * (0.42 + seed() * 0.2)) {
    const tall = seed();
    const high = tall > 0.84 ? 1.75 : 1;
    const low = tall < 0.1 ? -0.7 : 0;
    plate.cut([on(x, low * size), on(x, high * size)], () => w * 0.95, 'shade');
    if (seed() > 0.45 && x + size * 0.45 < to) plate.cut([on(x, (seed() > 0.5 ? 0.96 : 0.06) * size), on(x + size * 0.48, (seed() > 0.5 ? 0.9 : 0.1) * size)], () => w * 0.7, 'shade');
  }
}

/* ---------- the two Fishes at the ends of the strip ---------- */

/** The end of the cord, wound three times round the root of the tail. */
function knot({ body }: FishDrawing, w: number): Plate {
  const plate = new Plate();
  for (const u of [0.945, 0.965, 0.985]) {
    plate.cut(Array.from({ length: 9 }, (_, index) => {
      const v = -1.15 + index * 0.2875;
      return body.at(u + 0.012 * (1 - v * v), v);
    }), () => w * 1.5, 'accent');
  }
  return plate;
}

/** The first fish of the constellation stands upright. */
export const firstFish: Vignette = {
  width: 170,
  height: 400,
  draw(w) {
    const plate = new Plate();
    const swimmer = fish({ length: 312, height: 49, scale: Math.max(9, 7 * w), weight: w * 1.15, spine: [[0, 0.02], [0.3, -0.03], [0.62, 0.01], [0.84, 0.05], [1, 0.02]] });
    plate.add(swimmer.plate, 80, 32, 1, 1, Math.PI / 2).add(knot(swimmer, w), 80, 32, 1, 1, Math.PI / 2);
    for (const [x, y, size] of [[14, 84, 4.6], [140, 36, 4], [12, 250, 3.4], [146, 300, 5], [22, 352, 3.6]] as const) star(plate, [x, y], size * Math.max(1, w * 0.85));
    return plate;
  },
};

/** The second fish lies level and looks away from the first. */
export const secondFish: Vignette = {
  width: 400,
  height: 200,
  draw(w) {
    const plate = new Plate();
    const swimmer = fish({ length: 322, height: 50, scale: Math.max(9, 7 * w), weight: w * 1.15, spine: [[0, 0.03], [0.3, -0.03], [0.62, 0.01], [0.84, 0.04], [1, 0]] });
    plate.add(swimmer.plate, 366, 104, -1, 1).add(knot(swimmer, w), 366, 104, -1, 1);
    for (const [x, y, size] of [[70, 30, 4], [188, 18, 3.4], [330, 26, 5], [262, 184, 4], [96, 176, 3.4]] as const) star(plate, [x, y], size * Math.max(1, w * 0.85));
    return plate;
  },
};

/* ---------- the open book from which a fish leaps ---------- */

export const book: Vignette = {
  width: 560,
  height: 440,
  draw(w) {
    const plate = new Plate();
    const middle = 280;
    const near = 386;
    const deep = 138;
    const wide = 248;
    const swell = profile([1, 25, 37, 37, 32, 25, 17]);
    /** A place on a page: s from the gutter to the outer edge, t from the near to the far edge. */
    const on = (side: number, s: number, t: number): Pt => [middle + side * s * wide * (1 - 0.17 * t), near - t * deep - swell(s) * (1 - 0.12 * t)];
    const along = (side: number, t: number, s0 = 0, s1 = 1, parts = 26): Pt[] => Array.from({ length: parts + 1 }, (_, index) => on(side, lerp(s0, s1, index / parts), t));
    const across = (side: number, s: number, t0 = 0, t1 = 1, parts = 12): Pt[] => Array.from({ length: parts + 1 }, (_, index) => on(side, s, lerp(t0, t1, index / parts)));

    /* the shadow on the table */
    for (let row = 0; row < 7; row += 1) {
      const half = 292 - row * row * 5.5;
      plate.cut([[middle - half + 16, near + 17 + row * 4.4], [middle, near + 17.6 + row * 4.4], [middle + half + 22, near + 17 + row * 4.4]], w * 0.75, 'shade');
    }
    /* the cover under the leaves */
    const board: Pt[] = [
      [middle - wide - 13, near + 12], [middle - 12, near + 12], ...ellipse(middle, near + 12, 12, 5, 0, Math.PI, 0, 8), [middle + 12, near + 12],
      [middle + wide + 13, near + 12], [middle + (wide + 11) * 0.85, near - deep - 21], [middle - (wide + 11) * 0.85, near - deep - 21],
    ];
    plate.form(board, w * 1.1, w * 2);
    plate.cut([[middle - wide - 12, near + 8.4], [middle - 12, near + 8.4]], w * 0.8, 'shade');
    plate.cut([[middle + 12, near + 8.4], [middle + wide + 12, near + 8.4]], w * 0.8, 'shade');

    for (const side of [-1, 1]) {
      const leaf = [...along(side, 0), ...across(side, 1), ...along(side, 1).reverse(), ...across(side, 0).reverse()];
      /* the pack of leaves below the open one */
      const pack = [...along(side, 0), [middle + side * (wide + 7), near + 5] as Pt, [middle + side * 3, near + 9] as Pt];
      plate.cover(pack);
      for (let sheet = 1; sheet <= 6; sheet += 1) {
        const k = sheet / 6;
        plate.cut(along(side, 0, 0, 1, 26).map(([x, y], index) => {
          const s = index / 26;
          return [x + side * k * 7 * s, lerp(y, near + 5 + 4 * (1 - s), k)] as Pt;
        }), sheet === 6 ? w * 1.5 : w * 0.62, sheet === 6 ? 'line' : 'shade');
        plate.cut([on(side, 1, 0), on(side, 1, 1)].map(([x, y]) => [x + side * k * 7, y + k * 4] as Pt), w * 0.6, 'shade');
      }
      plate.form(leaf, w * 0.9, w * 1.5);
      /* the leaf sinks into the gutter: lines run with the fold and close up in the dark */
      const folds = Math.round(15 / Math.max(1, w * 0.8));
      for (let fold = 0; fold < folds; fold += 1) {
        const s = 0.012 + 0.15 * (fold / folds) ** 1.5;
        const reach = 1 - 0.55 * (fold / folds) ** 2;
        plate.cut(across(side, s, 0.02, 0.98 * reach + 0.02 * (fold % 2)), w * lerp(1.05, 0.45, fold / folds), 'shade');
      }
    }

    /* right leaf: lines of words, parted where the fish came up */
    const seed = chance(12);
    const hole: Pt = [0.55, 0.5];
    const lines = (side: number, t: number, s0: number, s1: number): void => {
      let s = s0;
      while (s < s1 - 0.02) {
        const end = Math.min(s1, s + 0.035 + seed() * 0.085);
        const free = side > 0 ? Math.hypot((s + end) / 2 - hole[0], (t - hole[1]) * 0.86) : 1;
        if (free > 0.31) word(plate, (x, up) => on(side, x, t + up), s, end, 0.03, w * (side > 0 ? 1 : 0.95), seed);
        s = end + 0.026;
      }
    };
    for (let row = 0; row < 9; row += 1) lines(1, 0.87 - row * 0.094, 0.2, row === 8 ? 0.62 : 0.93);
    for (let ring = 0; ring < 4; ring += 1) {
      const reach = 0.085 + ring * 0.06;
      const open = 0.35 + ring * 0.32;
      const circle = (from: number, to: number): Pt[] => Array.from({ length: 31 }, (_, index) => {
        const angle = lerp(from, to, index / 30);
        return on(1, hole[0] + Math.cos(angle) * reach, hole[1] + Math.sin(angle) * reach * 1.16);
      });
      plate.cut(circle(Math.PI + open * 0.4, TAU - open * 0.2), w * (1.5 - ring * 0.2));
      plate.cut(circle(0.16 * open, Math.PI - open * 0.5), w * (1.3 - ring * 0.2));
    }

    /* left leaf: a picture of the wheel in its frame, and three lines under it */
    const frame = (inset: number): Pt[] => {
      const [s0, s1, t0, t1] = [0.28 + inset, 0.86 - inset, 0.36 + inset * 1.4, 0.92 - inset * 1.4];
      return [...along(-1, t0, s0, s1, 14), ...across(-1, s1, t0, t1, 6), ...along(-1, t1, s0, s1, 14).reverse(), ...across(-1, s0, t0, t1, 6).reverse()];
    };
    plate.contour(frame(0), w * 1.1, w * 1.5).contour(frame(0.018), w * 0.7, w * 0.8, 'shade');
    const round = (reach: number, from = 0, to = TAU, parts = 48): Pt[] => Array.from({ length: parts + 1 }, (_, index) => {
      const angle = lerp(from, to, index / parts);
      return on(-1, 0.57 - Math.cos(angle) * reach, 0.64 + Math.sin(angle) * reach * 1.2);
    });
    for (const [reach, weight] of [[0.19, 1.3], [0.16, 0.8], [0.06, 1.1]] as const) plate.cut(round(reach), () => w * weight);
    for (let part = 0; part < 36; part += 1) {
      const angle = (part / 36) * TAU;
      const mark = part % 3 ? 0.176 : 0.19;
      if (part % 9) plate.cut([round(0.16, angle, angle, 1)[0], round(mark, angle, angle, 1)[0]], () => w * 0.8, 'shade');
      else plate.cut([round(0.06, angle, angle, 1)[0], round(0.19, angle, angle, 1)[0]], () => w * 1.1);
      if (part % 9 && (part < 9 || (part > 18 && part < 27))) plate.cut([round(0.075, angle, angle, 1)[0], round(0.15, angle, angle, 1)[0]], w * 0.75, 'shade');
    }
    for (let row = 0; row < 3; row += 1) lines(-1, 0.255 - row * 0.094, 0.2, row === 2 ? 0.55 : 0.93);

    /* the golden fish */
    const leap = fish({ length: 372, height: 55, scale: Math.max(9.4, 7.2 * w), weight: w * 1.2, fins: 1.15, spine: [[0, 0.17], [0.2, 0.015], [0.45, -0.055], [0.7, 0.06], [0.86, 0.23], [0.95, 0.4]] });
    plate.add(leap.plate, 96, 122, 1, 1, 0, GILT);
    for (const [x, y, size] of [[392, 262, 2.6], [470, 236, 2], [486, 262, 1.5], [382, 232, 1.6], [503, 214, 1.3]] as const) spot(plate, x, y, size * Math.max(1, w * 0.8), 'accent');
    return plate;
  },
};

/* ---------- three other ways in ---------- */

/** Ideas: a reading glass over a line of the book. */
export const lens: Vignette = {
  width: 300,
  height: 210,
  word: { text: 'self', x: 130, y: 110, size: 58 },
  draw(w) {
    const plate = new Plate();
    const seed = chance(5);
    const at = (x: number, y: number): Pt => place([[x, y]], 150, 105, 1, 1, -0.07)[0];
    for (let row = 0; row < 9; row += 1) {
      const y = -84 + row * 21;
      let x = -138;
      while (x < 132) {
        const end = Math.min(138, x + 14 + seed() * 34);
        word(plate, (along, up) => at(along, y - up), x, end, 6.4, w * 1.05, seed);
        x = end + 7;
      }
    }
    const [cx, cy, r] = [130, 92, 70];
    const angle = 0.72;
    const grip = (reach: number): Pt => [cx + Math.cos(angle) * reach, cy + Math.sin(angle) * reach];
    const neck = new Body([grip(r + 2), grip(r + 11), grip(r + 22)], () => 5);
    plate.halo(neck.outline(0, 1, 6), w * 2).round(neck, 2.4 * w, w * 0.8, { lift: 0.2 }).rails(neck, 0, 1, w * 1.1, w * 1.8);
    const handle = new Body([grip(r + 20), grip(r + 52), grip(r + 86)], profile([6.4, 7.6, 8.8, 10, 10.6, 10, 5]));
    const shape = handle.outline(0, 1, 26);
    plate.halo(shape, w * 2).round(handle, 2.5 * w, w * 0.85, { lift: 0.1 }).contour(shape, w * 1.1, w * 2.1);
    const outer = ellipse(cx, cy, r + 5, r + 5, 0, 0, TAU, 72).slice(0, -1);
    const inner = ellipse(cx, cy, r - 3, r - 3, 0, 0, TAU, 72).slice(0, -1);
    plate.halo(outer, w * 2.4).contour(outer, w * 1.1, w * 2.2).contour(inner, w * 1.6, w * 0.9);
    for (let mark = 0; mark < 150; mark += 1) {
      const turn = (mark / 150) * TAU;
      const dark = smooth(-0.35, 0.9, Math.cos(turn - 0.9));
      if (dark < 0.2 && mark % 3) continue;
      plate.cut([[cx + Math.cos(turn) * (r - 2.4), cy + Math.sin(turn) * (r - 2.4)], [cx + Math.cos(turn) * (r + 4.4), cy + Math.sin(turn) * (r + 4.4)]], () => w * lerp(0.5, 0.95, dark), 'shade');
    }
    for (const [reach, from, to] of [[r - 11, 3.5, 4.35], [r - 16, 3.62, 4.12]] as const) plate.cut(ellipse(cx, cy, reach, reach, 0, from, to, 16), w * 1.1);
    return plate;
  },
};

/** Timeline: from the two planets of 7 B.C. along the scale of the centuries to the book. */
export const centuries: Vignette = {
  width: 300,
  height: 210,
  draw(w) {
    const plate = new Plate();
    const [cx, cy, r] = [150, 646, 496];
    const spread = 0.272;
    const arc = (reach: number, from = -spread, to = spread, parts = 40): Pt[] => Array.from({ length: parts + 1 }, (_, index) => {
      const angle = lerp(from, to, index / parts);
      return [cx + Math.sin(angle) * reach, cy - Math.cos(angle) * reach] as Pt;
    });
    /* the scale: one dark and one light part for each century */
    for (const [reach, weight] of [[r, 1.5], [r - 4, 0.8], [r - 13, 0.8], [r - 17, 1.7]] as const) plate.cut(arc(reach), () => w * weight);
    const years = 1958;
    for (let century = 0; century * 100 < years; century += 1) {
      const from = lerp(-spread, spread, (century * 100) / years);
      const to = lerp(-spread, spread, Math.min(1, (century * 100 + 100) / years));
      if (century % 2) plate.cut(arc(r - 8.5, from, to, 4), () => 8.4);
      if (century % 5 === 0) plate.cut([arc(r - 17, from, from, 1)[0], arc(r - 28, from, from, 1)[0]], () => w * 1.3);
    }

    /* Jupiter and Saturn, close together over the first year */
    const globe = (x: number, y: number, size: number, turn: number): void => {
      const disc = ellipse(x, y, size, size, 0, 0, TAU, 40).slice(0, -1);
      plate.halo(disc, w * 1.6);
      for (let band = -4; band <= 4; band += 1) {
        const v = band / 4.6;
        const half = Math.sqrt(1 - v * v) * size;
        const line = Array.from({ length: 13 }, (_, index) => {
          const q = -1 + index / 6;
          return [q * half, v * size + 0.16 * size * (1 - q * q)] as Pt;
        });
        plate.cut(place(line, x, y, 1, 1, turn), (t) => w * lerp(0.35, band % 2 ? 1.5 : 0.9, smooth(0.1, 0.9, t)), 'accentShade');
      }
      plate.contour(disc, w * 1.2, w * 2.2, 'accent');
    };
    const rays = (x: number, y: number, size: number): void => {
      for (let ray = 0; ray < 16; ray += 1) {
        const angle = (ray / 16) * TAU + 0.1;
        const [from, to] = [size + 5, size + (ray % 2 ? 10 : 18)];
        plate.cut([[x + Math.cos(angle) * from, y + Math.sin(angle) * from], [x + Math.cos(angle) * to, y + Math.sin(angle) * to]], (t) => w * 1.7 * (1 - 0.8 * t), 'accent');
      }
    };
    rays(50, 90, 21);
    globe(50, 90, 21, -0.2);
    rays(104, 62, 16);
    const ring = (from: number, to: number): void => {
      for (const reach of [24, 21.4, 19]) plate.cut(ellipse(104, 62, reach, reach * 0.28, -0.36, from, to, 24), () => w * (reach === 24 ? 1.4 : 0.8), 'accent');
    };
    ring(Math.PI, TAU);
    globe(104, 62, 13, -0.36);
    ring(0, Math.PI);

    /* the book of 1951 */
    const front: Pt[] = [[222, 74], [274, 83], [274, 164], [222, 155]];
    const back: Pt[] = [[208, 79], [222, 74], [222, 155], [208, 157]];
    plate.halo([...front, [208, 157], [208, 79]], w * 2);
    plate.hatch(back, Math.PI / 2, 2.4 * w, w * 0.9, { tone: () => 0.95 }).contour(back, w * 1.1, w * 1.8);
    plate.contour(front, w * 1.1, w * 2.3);
    plate.hatch(front, 0.17, 3.4 * w, w * 0.6, { tone: (x, y) => 0.2 + (x - 222) / 100 + (y - 74) / 190, holes: [ellipse(248, 116, 17, 18.4)] });
    for (const reach of [15.5, 11.6]) plate.cut(ellipse(248, 116, reach, reach * 1.08), () => w * (reach > 12 ? 1.5 : 1));
    plate.cut([[248, 103.6], [248, 128.4]], () => w * 1.1).cut([[236.5, 114], [259.5, 118]], () => w * 1.1);
    for (const [x, y, size] of [[158, 34, 4], [182, 78, 3], [140, 98, 3], [22, 26, 3], [226, 38, 3.4]] as const) star(plate, [x, y], size * Math.max(1, w * 0.85));
    return plate;
  },
};

/** Symbols: the serpent that bites its tail is the circle; in it the fish and the stone. */
export const emblem: Vignette = {
  width: 300,
  height: 210,
  draw(w) {
    const plate = new Plate();
    const [cx, cy, r] = [150, 109, 83];
    const top = -Math.PI / 2;
    const ringed = (from: number, to: number, parts: number): Pt[] => Array.from({ length: parts + 1 }, (_, index) => {
      const angle = lerp(from, to, index / parts);
      return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r] as Pt;
    });
    const wide = profile([7.4, 8.6, 9.6, 10.4, 10.8, 10.8, 10.4, 9.6, 8.4, 6.8, 4.8, 2.6, 0.7]);
    const body = new Body(ringed(top + 0.2, top + TAU - 0.11, 40), wide, wide, 160);
    const head = (points: readonly Pt[]): Pt[] => place(points, cx + Math.cos(top + 0.2) * r, cy + Math.sin(top + 0.2) * r, 1.04, 1.04, 0.13);
    const jaw = curve(head([[2, 7.4], [-8, 10.4], [-19, 11.6], [-29, 10], [-32.5, 7.6], [-28, 5.8], [-18, 4.4], [-9, 1], [2, -2]]), false, 6);
    plate.form(jaw, w * 1.1, w * 1.9);
    plate.cover(body.outline(0, 1, 150));
    snakeSkin({ plate, k: 1, w: w * 0.95 }, body, 0, 0.93, Math.max(4.6, 3.6 * w));
    for (const side of [-1, 1]) plate.cut(body.edge(side, 0, 1, 150), (t) => lerp(w * 1.1, w * 2, smooth(0.15, 0.85, body.shade(t, side))));
    const skull = curve(head([[5, -7.6], [-4, -10.4], [-13, -11.8], [-21, -10.2], [-30, -5.6], [-37, -1.6], [-38, 1], [-33, 2.4], [-22, 2.2], [-12, 3.6], [-5, 6.8], [5, 7.4]]), false, 6);
    plate.cover(skull);
    plate.hatch(skull, 0.13 + Math.PI / 2, 2 * w, w * 0.65, { tone: (_, y) => 0.42 + (y - (cy - r) - 1) / 16 });
    plate.contour(skull, w * 1.1, w * 2);
    const [eye] = head([[-18.5, -5]]);
    spot(plate, eye[0], eye[1], 3.6, 'gap');
    spot(plate, eye[0], eye[1], 2.4);
    const [nose] = head([[-33.6, -1.6]]);
    spot(plate, nose[0], nose[1], 0.9);

    /* the stone: a block with three faces in light, half shade and shade */
    const block = { top: [[150, 112], [184, 124], [150, 138], [116, 124]] as Pt[], left: [[116, 124], [150, 138], [150, 173], [116, 158]] as Pt[], right: [[150, 138], [184, 124], [184, 158], [150, 173]] as Pt[] };
    plate.halo([[150, 112], [184, 124], [184, 158], [150, 173], [116, 158], [116, 124]], w * 2);
    plate.hatch(block.left, Math.PI / 2, 3.2 * w, w * 0.75, { tone: (x) => 0.36 + (150 - x) / 200 });
    plate.hatch(block.right, Math.PI / 2, 1.9 * w, w * 0.95, { tone: () => 1 });
    plate.hatch(block.top, 0.39, 4.6 * w, w * 0.55, { tone: (x) => (x - 128) / 60 });
    for (const face of [block.top, block.left, block.right]) plate.contour(face, w * 1.1, w * 1.7);

    /* the fish over it */
    const swimmer = fish({ length: 112, height: 18, scale: Math.max(5.4, 4.6 * w), weight: w, spine: [[0, 0.03], [0.35, -0.03], [0.7, 0.02], [1, -0.02]] });
    plate.add(swimmer.plate, 94, 80, 1, 1, 0, GILT);
    return plate;
  },
};

export const clampWeight = (scale: number): number => clamp(1 / scale, 0.7, 2);
