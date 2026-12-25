/*
 * The lighthouse and the rock on which it stands, in units of the scene: the
 * water is cut at y = 0 and the middle of the tower is x = 0. The eye is just
 * above the water, so everything higher up is seen a little from below.
 */

import { Body, Plate, TAU, chance, clamp, curve, dense, ellipse, lerp, profile, smooth } from './engrave';
import type { Pt } from './engrave';
import { course, cutPlanes, unevenness } from './relief';

/** Height of the eye. */
const EYE = -34;
export const PLATEAU = -25;
const GALLERY = -78;
/** The flame. */
export const LAMP: Pt = [0, -91];
/** Where the rope leaves the crane. */
export const CRANE: Pt = [42, -99];
/** The drum on which the keeper winds the rope. */
export const DRUM: Pt = [22.6, -88];
/** Where the keeper stands: the middle of the feet. */
export const KEEPER: Pt = [15.2, GALLERY];
/** Top of the vane. */
const PEAK = -121;

/** How far a level circle opens at a height: above the eye its front lies higher than its sides. */
const open = (y: number): number => (y - EYE) * 0.0031;

export interface Detail {
  /** Pixels for one unit. */
  k: number;
  /** Width of the main lines in pixels. */
  weight: number;
  /** 2 for the near view, 1 for the middle one, 0 for the far one. */
  fine: 0 | 1 | 2;
}

export const detailFor = (k: number): Detail => ({ k, weight: clamp(0.56 + 0.2 * k, 0.66, 1.08), fine: k > 1.05 ? 2 : k > 0.62 ? 1 : 0 });

const scaled = (points: readonly Pt[], k: number): Pt[] => points.map(([x, y]) => [x * k, y * k] as Pt);

/** The front half of a level circle, from the left to the right. */
function front(y: number, r: number, count = 20, from = 0, to = 1): Pt[] {
  return Array.from({ length: count + 1 }, (_, index) => {
    const angle = Math.PI * (1 - lerp(from, to, index / count));
    return [r * Math.cos(angle), y + r * Math.sin(angle) * open(y)] as Pt;
  });
}

const shaft = (y: number): number => {
  const t = clamp((PLATEAU - y) / 49);
  return 15.4 - 5 * t + 2.6 * (1 - t) ** 7;
};

/** The tower from its foot to the vane, without the light. */
export function towerPlate({ k, weight, fine }: Detail): Plate {
  const plate = new Plate();
  const px = (points: readonly Pt[]): Pt[] => scaled(points, k);
  const line = (points: readonly Pt[], width: number, ink: 'line' | 'shade' | 'dim' = 'line'): void => void plate.cut(px(points), (t) => width * weight * Math.min(1, 0.55 + 4 * Math.min(t, 1 - t)), ink);
  const random = chance(41);
  const top = -73;
  const steps = 26;
  const side = (way: number): Pt[] => Array.from({ length: steps + 1 }, (_, index) => {
    const y = lerp(PLATEAU + 1.5, top, index / steps);
    return [way * shaft(y), y] as Pt;
  });
  plate.cover(px([...side(-1), ...side(1).reverse()]));

  /* courses of stone, with joints that close up toward the edges */
  const rise = fine === 2 ? 4 : fine === 1 ? 6 : 12;
  const courses = Math.round((PLATEAU - top) / rise);
  const banded = (y: number): boolean => (y < -37 && y > -47) || (y < -57 && y > -67);
  for (let index = 0; index < courses; index += 1) {
    const y = lerp(PLATEAU, top, index / courses);
    const above = lerp(PLATEAU, top, (index + 1) / courses);
    if (index > 0) line(front(y, shaft(y)), 0.62, 'shade');
    const blocks = fine === 2 ? 9 : 6;
    for (let block = 0; block < blocks; block += 1) {
      const place = (block + (index % 2 ? 0.5 : 0) + 0.12 * (random() - 0.5)) / blocks;
      const angle = Math.PI * (1 - place);
      const [a, b] = [y, above].map((at) => [shaft(at) * Math.cos(angle), at + shaft(at) * Math.sin(angle) * open(at)] as Pt);
      if (fine > 0 && place > 0.02 && place < 0.98) line([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b], 0.55, 'shade');
    }
    /* the side away from the light, and the two painted bands */
    const rules = Math.max(1, Math.round((rise * k) / 2.5));
    for (let rule = 0; rule < rules; rule += 1) {
      const at = lerp(y, above, (rule + 0.5) / rules);
      const start = banded(at) ? 0.015 : 0.6 + 0.1 * (rule % 2) + 0.05 * random();
      line(front(at, shaft(at) * 0.985, 14, start, 0.99), banded(at) ? 0.95 : 0.5 + 0.2 * (rule % 2), banded(at) ? 'line' : 'shade');
      if (!banded(at) && rule % 2 === 0) line(front(at, shaft(at) * 0.985, 5, 0.01, 0.09 + 0.05 * random()), 0.5, 'dim');
    }
  }
  plate.cut(px(side(-1)), () => 1.05 * weight);
  plate.cut(px(side(1)), () => 1.9 * weight);

  /* door and windows */
  const arch = (cx: number, sill: number, half: number, high: number): Pt[] => [
    [cx - half, sill],
    ...Array.from({ length: 9 }, (_, index) => {
      const angle = Math.PI * (1 - index / 8);
      return [cx + half * Math.cos(angle), sill - high + half - half * Math.sin(angle)] as Pt;
    }),
    [cx + half, sill],
  ];
  const door = arch(-4.6, PLATEAU + 1.6, 3.5, 12.4);
  plate.form(px(dense(arch(-4.6, PLATEAU + 1.6, 4.6, 14), 3)), weight * 0.8, weight * 1.2);
  plate.form(px(dense(door, 3)), weight * 0.9, weight * 1.4);
  if (fine > 0) {
    for (let plank = 1; plank < 4; plank += 1) line([[-8.1 + plank * 1.75, PLATEAU + 1.2], [-8.1 + plank * 1.75, PLATEAU - 9.4 + Math.abs(plank - 2) * 0.8]], 0.6, 'shade');
    line([[-2.4, PLATEAU - 4.2], [-2.4, PLATEAU - 5.4]], 1.2);
  }
  for (const [cx, sill] of [[3.8, -48.6], [-3.4, -67.4]] as const) {
    plate.form(px(dense(arch(cx, sill, 2.5, 6.6), 3)), weight * 0.8, weight * 1.2);
    plate.form(px(dense(arch(cx, sill - 0.3, 1.5, 5), 3)), weight * 0.7, weight * 0.9);
    if (fine === 2) line([[cx, sill - 0.6], [cx, sill - 5]], 0.6, 'shade');
  }

  /* the gallery rests on brackets */
  const floor = 20.6;
  const under: Pt[] = [...front(top + 1.2, shaft(top)), ...front(GALLERY + 1.6, floor - 0.6).reverse()];
  plate.cover(px(under));
  const brackets = fine === 2 ? 13 : fine === 1 ? 9 : 6;
  for (let index = 0; index <= brackets; index += 1) {
    const angle = Math.PI * (1 - index / brackets);
    const at = (r: number, y: number, turn = 0): Pt => [r * Math.cos(angle + turn), y + r * Math.sin(angle + turn) * open(y)];
    const inner = shaft(top);
    for (const turn of fine === 2 ? [-0.03, 0.03] : [0]) line(curve([at(inner, top + 3.4, turn), at(inner + 1.4, top + 0.4, turn), at(lerp(inner, floor, 0.55), top - 1.9, turn), at(floor - 1, GALLERY + 1.7, turn)], false, 5), index / brackets > 0.55 ? 1.1 : 0.8, index / brackets > 0.55 ? 'line' : 'shade');
  }
  line(front(top + 1.4, shaft(top) + 0.7), 1.1);
  const slab: Pt[] = [...front(GALLERY + 2, floor, 26), ...front(GALLERY - 0.2, floor, 26).reverse()];
  plate.cover(px(slab));
  plate.contour(px(dense(slab, 1)), weight * 0.9, weight * 1.5);
  if (fine === 2) line(front(GALLERY + 0.9, floor, 26, 0.45, 1), 0.7, 'shade');

  /* the lamp room: a low wall, panes, and a ribbed dome with ball and vane */
  const [wall, glass, eave] = [GALLERY - 4.6, GALLERY - 21, 9];
  plate.cover(px([...front(GALLERY, eave + 0.6), ...front(glass, eave).reverse()]));
  for (let rule = 0; rule < (fine === 2 ? 4 : 2); rule += 1) line(front(lerp(GALLERY - 0.6, wall, rule / 4), eave + 0.6, 12, 0.5 + 0.1 * (rule % 2), 1), 0.6, 'shade');
  line(front(wall, eave + 0.7), 1.2);
  for (const way of [-1, 1]) line([[way * (eave + 0.6), GALLERY], [way * (eave + 0.4), wall], [way * eave, glass]], way > 0 ? 1.7 : 1.1);
  const bars = fine === 0 ? 3 : 5;
  for (let bar = 1; bar < bars; bar += 1) {
    const x = -Math.cos((Math.PI * bar) / bars) * eave;
    line([[x, wall - 0.6], [x, glass]], 0.8);
  }
  if (fine > 0) line(front((wall + glass) / 2 - 0.4, eave), 0.55, 'shade');
  const dome = (t: number): Pt => [(eave + 2.4) * Math.cos((Math.PI / 2) * t) ** 0.8, glass - 0.4 - 10.6 * Math.sin((Math.PI / 2) * t)];
  const cap: Pt[] = [...Array.from({ length: 13 }, (_, index) => dome(index / 12 * 0.93)).map(([x, y]) => [-x, y] as Pt), ...Array.from({ length: 13 }, (_, index) => dome(0.93 - (index / 12) * 0.93)), ...front(glass - 0.2, eave + 2.4, 16).reverse()];
  plate.cover(px(cap));
  const ribs = fine === 2 ? 9 : fine === 1 ? 6 : 4;
  for (let rib = 1; rib < ribs; rib += 1) {
    const share = -Math.cos((Math.PI * rib) / ribs);
    line(Array.from({ length: 9 }, (_, index) => {
      const [x, y] = dome((index / 8) * 0.93);
      return [x * share, y + x * Math.sqrt(1 - share * share) * open(y) * (1 - index / 9)] as Pt;
    }), share > 0 ? 1.1 : 0.7, share > 0 ? 'line' : 'shade');
  }
  if (fine === 2) {
    for (let rule = 1; rule < 9; rule += 1) {
      const [x, y] = dome((rule / 9) * 0.86);
      line(Array.from({ length: 9 }, (_, index) => [x * lerp(0.25 + 0.1 * (rule % 2), 0.98, index / 8), y - 0.5 * Math.sin((Math.PI * index) / 8)] as Pt), 0.6, 'shade');
    }
  }
  plate.contour(px(cap), weight * 0.9, weight * 1.8);
  line(front(glass - 0.2, eave + 2.4, 16), 1.5);
  const ball = ellipse(0, glass - 12.4, 2.1, 2.1, 0, 0, TAU, 16).slice(0, -1);
  plate.form(px(ball), weight * 0.9, weight * 1.6);
  if (fine === 2) line(ellipse(0, glass - 12.4, 1.3, 1.4, 0, -0.5, 1.4, 8), 0.8, 'shade');
  line([[0, glass - 14.5], [0, PEAK]], 1.2);
  if (fine > 0) {
    plate.form(px([[0.2, PEAK + 1.2], [6.6, PEAK + 0.6], [5.2, PEAK + 2.4], [6.6, PEAK + 4.2], [0.2, PEAK + 3.6]]), weight * 0.8, weight * 1.1);
    line([[0, PEAK + 2.4], [-4, PEAK + 2.4]], 1);
  }
  return plate;
}

/** The railing in front of the keeper. */
export function railPlate({ k, weight, fine }: Detail): Plate {
  const plate = new Plate();
  const r = 19.8;
  const posts = fine === 2 ? 15 : fine === 1 ? 9 : 6;
  const lift = 8.6;
  for (let post = 0; post <= posts; post += 1) {
    const angle = Math.PI * (1 - post / posts);
    const x = r * Math.cos(angle);
    const y = GALLERY + r * Math.sin(angle) * open(GALLERY);
    plate.cut(scaled([[x, y], [x, y - lift / 2], [x, y - lift]], k), () => weight * (post % 3 ? 0.6 : 1), post % 3 ? 'shade' : 'line');
  }
  for (const [at, wide] of [[lift, 1.35], [lift * 0.52, 0.7]] as const) plate.cut(scaled(front(GALLERY - at, r, 26), k), () => weight * wide, at === lift ? 'line' : 'shade');
  return plate;
}

/** The little crane at the edge of the gallery, with the drum for its rope. */
export function cranePlate({ k, weight, fine }: Detail, folded = false): Plate {
  const plate = new Plate();
  const beam = (a: Pt, b: Pt, half: number): void => {
    const span = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n: Pt = [(-(b[1] - a[1]) / span) * half, ((b[0] - a[0]) / span) * half];
    const outline = dense([[a[0] + n[0], a[1] + n[1]], [b[0] + n[0], b[1] + n[1]], [b[0] - n[0], b[1] - n[1]], [a[0] - n[0], a[1] - n[1]]], 5);
    plate.form(scaled(outline, k), weight * 0.8, weight * 1.3);
  };
  const foot: Pt = [22.6, GALLERY + 2];
  const head: Pt = [22.6, folded ? -91 : -103];
  const tip: Pt = folded ? [15, -55] : CRANE;
  /* a bracket under the gallery holds the post */
  beam([16.4, -73.4], [foot[0], foot[1] - 0.4], 0.7);
  if (folded) {
    beam([17, -75], tip, 0.75);
    beam([12, -58], [15, -59], 0.6);
  } else {
    plate.cut(scaled([head, [(head[0] + CRANE[0]) / 2, (head[1] + CRANE[1]) / 2 - 0.4], [CRANE[0] - 0.6, CRANE[1] - 0.8]], k), () => weight * 0.8);
    beam([foot[0], -91], [CRANE[0], CRANE[1] + 0.4], 0.75);
  }
  beam(foot, head, 0.95);
  const wheel = (x: number, y: number, r: number): void => {
    plate.form(scaled(ellipse(x, y, r, r, 0, 0, TAU, 18).slice(0, -1), k), weight * 0.9, weight * 1.4);
    if (fine > 0) plate.cut(scaled(ellipse(x, y, r * 0.4, r * 0.4, 0, 0, TAU, 10), k), () => weight * 0.7);
  };
  wheel(tip[0], tip[1], 1.7);
  wheel(foot[0], DRUM[1], 2.4);
  return plate;
}

/** The burning lamp in its lens. Drawn in gold. */
export function flamePlate({ k, weight, fine }: Detail): Plate {
  const plate = new Plate();
  const [x, y] = LAMP;
  const drop = (size: number): Pt[] => curve([[x, y - 5.4 * size], [x + 1.5 * size, y - 1.6 * size], [x + 2.3 * size, y + 1.4 * size], [x, y + 3.8 * size], [x - 2.3 * size, y + 1.4 * size], [x - 1.3 * size, y - 1.8 * size]], true, 6);
  if (fine > 0) {
    /* the rings of the lens above and below the flame */
    for (const ring of fine === 2 ? [-6.8, -5.4, 4.6, 5.8] : [-6.4, 5.4]) plate.cut(scaled(ellipse(x, y + ring, 4.8 - Math.abs(ring) * 0.22, 1, 0, 0, TAU, 20), k), () => weight * 0.7, 'shade');
    for (const way of [-1, 1]) plate.cut(scaled(curve([[x + way * 3, y - 7.4], [x + way * 5.4, y - 3], [x + way * 5.6, y + 1.6], [x + way * 3.6, y + 6.2]], false, 6), k), () => weight * 0.9, 'shade');
  }
  plate.form(scaled(drop(1), k), weight * 1.1, weight * 1.7);
  if (fine > 0) plate.cut(scaled(drop(0.42).map(([px, py]) => [px, py + 1] as Pt), k), () => weight * 1.1);
  return plate;
}

/* ---------- the rock above the water ---------- */

/** Upper edge of the rock: a low shelf for the hut, the flat top for the tower, broken steps on the right. */
const crown = course([[-66, 2], [-60, -4], [-54, -11], [-48, -13.4], [-30, -14], [-26, -18], [-22, -24], [-17, -25.6], [0, PLATEAU], [20, PLATEAU - 0.4], [26, -22], [31, -17.4], [38, -15.6], [43, -9.4], [51, -7.6], [57, -2], [62, 2]]);
const rough = unevenness(63);
const crownAt = (x: number): number => crown(x) + 0.9 * rough(x / 3.4, 2) + 0.45 * rough(x / 1.3, 9);

/** The rock from its upper edge to the water. */
export function isletPlate({ k, weight, fine }: Detail): Plate {
  const plate = new Plate();
  const outline: Pt[] = [];
  for (let x = -62; x <= 60; x += 1) outline.push([x, Math.min(0.4, crownAt(x))]);
  const body: Pt[] = [[-62, 2], ...outline, [60, 2]];
  plate.cover(scaled(body, k));
  cutPlanes(plate, body, k, weight, {
    seed: 21,
    wide: fine === 2 ? 11 : fine === 1 ? 14 : 20,
    high: fine === 2 ? 8 : fine === 1 ? 10 : 14,
    near: fine === 2 ? 2.7 : 2.3,
    far: fine === 2 ? 6 : 4.5,
    tilt: 0.95,
    /* two buttresses carry the tower; between them the rock falls back */
    slope: (x, y) => {
      const axis = 27 + 0.3 * (y + 25);
      const off = Math.abs(x) - axis;
      return [-Math.sign(x) * clamp(off / 9, -1.5, 1.5) * (off < 0 ? 1 : 0.8), 0.8];
    },
    light: (x, y, dx, dy) => 0.42 + (((dx * 0.5 + dy * 0.62 + 0.3) / Math.sqrt(dx * dx + dy * dy + 1)) - 0.5) * 1.75 - 0.3 * smooth(-14, 0, y) * (Math.abs(x) < 13 ? 1 : 0),
  });
  plate.cut(scaled(outline, k), (t) => weight * (1.2 + 0.5 * smooth(0.4, 0.9, t)));
  return plate;
}

/** The steps from the water to the door. */
export function stairPlate({ k, weight, fine }: Detail): Plate {
  const plate = new Plate();
  const count = fine === 0 ? 5 : 9;
  const way = new Body([[-6.4, PLATEAU + 1.4], [-10.4, -18.6], [-9, -11.4], [-15, -4], [-15.6, 0.6]], profile([3.6, 3.5, 3.9, 4.4, 5]), undefined, 30);
  plate.cover(scaled(way.outline(0, 1, 20), k));
  for (let step = 0; step <= count; step += 1) {
    const t = step / count;
    const [ax, ay] = way.at(t, -1);
    const [bx, by] = way.at(t, 1);
    const [cx, half] = [(ax + bx) / 2, Math.abs(bx - ax) / 2 + 0.4];
    const y = (ay + by) / 2;
    plate.cut(scaled([[cx - half, y], [cx, y + 0.25], [cx + half, y]], k), () => weight * 1.15);
    if (fine === 2 && step < count) plate.cut(scaled([[cx - half * 0.2, y + 1], [cx + half * 0.94, y + 1]], k), () => weight * 0.6, 'shade');
  }
  for (const v of [-1, 1]) plate.cut(scaled(way.edge(v, 0, 1, 20), k), () => weight * (v > 0 ? 0.8 : 1.2));
  return plate;
}

/** The keeper's hut on the lower shelf. */
export function hutPlate({ k, weight, fine }: Detail): Plate {
  const plate = new Plate();
  const form = (points: readonly Pt[], thin = 0.9, thick = 1.6): void => void plate.form(scaled(dense(points, 4), k), weight * thin, weight * thick);
  const line = (points: readonly Pt[], width: number, ink: 'line' | 'shade' | 'dim' = 'line'): void => void plate.cut(scaled(points, k), () => weight * width, ink);
  const base = -12.4;
  /* chimney, long side, gable and roof */
  form([[-34.6, base - 14], [-34.6, base - 20.6], [-31.4, base - 20.6], [-31.4, base - 14]]);
  line([[-35.2, base - 20.6], [-30.8, base - 20.6]], 1.6);
  const gable: Pt[] = [[-51, base], [-51, base - 8.4], [-46.2, base - 15], [-41.4, base - 8.4], [-41.4, base]];
  const long: Pt[] = [[-41.4, base], [-41.4, base - 8.4], [-27, base - 7.6], [-27, base - 0.4]];
  form(long);
  form(gable);
  const roof: Pt[] = [[-46.6, base - 15.8], [-40.4, base - 7.4], [-25.4, base - 6.6], [-30.8, base - 14.6]];
  form(roof, 1, 1.7);
  const rows = fine === 2 ? 7 : fine === 1 ? 4 : 2;
  for (let row = 1; row < rows; row += 1) {
    const t = row / rows;
    const a: Pt = [lerp(-46.6, -40.4, t), base - lerp(15.8, 7.4, t)];
    const b: Pt = [lerp(-30.8, -25.4, t), base - lerp(14.6, 6.6, t)];
    line([a, b], 0.75, 'shade');
    if (fine === 2) {
      for (let tile = 0; tile < 9; tile += 1) {
        const s = (tile + (row % 2 ? 0.5 : 0)) / 9;
        const at = (u: number, v: number): Pt => [lerp(lerp(-46.6, -30.8, u), lerp(-40.4, -25.4, u), v), base - lerp(lerp(15.8, 14.6, u), lerp(7.4, 6.6, u), v)];
        line([at(s, t - 1 / rows), at(s, t)], 0.5, 'shade');
      }
    }
  }
  line([[-51.8, base - 7.4], [-46.4, base - 15.6]], 1.6);
  form([[-48.4, base], [-48.4, base - 6.4], [-44.6, base - 6.4], [-44.6, base]], 0.8, 1.2);
  form([[-37, base - 2.4], [-37, base - 5.6], [-33, base - 5.4], [-33, base - 2.2]], 0.8, 1.2);
  if (fine > 0) {
    line([[-35, base - 5.5], [-35, base - 2.3]], 0.6);
    line([[-37, base - 4], [-33, base - 3.8]], 0.6);
    for (let rule = 0; rule < 4; rule += 1) line([[-32, base - 1.4 - rule * 1.5], [-27.2, base - 1.4 - rule * 1.5]], 0.5, 'shade');
  }
  return plate;
}
