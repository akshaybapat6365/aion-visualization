/* The body of the god: trunk, cloth, legs and globe, the arms with key and staff, and the serpent in six coils. */

import { Body, Plate, TAU, chance, clamp, lerp, mixPt, place, profile, smooth } from './engrave';
import type { Pt } from './engrave';
import { flip, scaled, soft, twofold } from './burin';
import type { Burin } from './burin';
import { HEAD, lion, serpentHead } from './lion';
import { star } from './stars';

/** The globe under his feet. */
const GLOBE = { y: 852, r: 166 };

/* ---------- trunk ---------- */

const TRUNK: readonly Pt[] = [[0, -372], [60, -368], [120, -346], [184, -318], [196, -262], [172, -206], [158, -150], [142, -88], [128, -30], [126, 20], [136, 62], [140, 96], [0, 104]];

function trunk({ plate, k, w }: Burin): void {
  const outline = soft(scaled(twofold(TRUNK), k), true, 7);
  plate.halo(outline, w * 4);
  const form = new Body(scaled([[0, -372], [0, -140], [0, 100]], k), profile([60, 178, 182, 158, 134, 126, 142].map((value) => value * k)), undefined, 40);
  const gap = Math.max(1.9, 2.05 * w);
  /* lines that run round the trunk, closer on the side in shadow and under the chest */
  plate.round(form, gap, w * 0.62, {
    bulge: 0.1,
    from: 0.2,
    tone: (u, v) => {
      const y = lerp(-372, 100, u);
      const x = Math.abs(v);
      const under = 0.36 * smooth(-214, -190, y) * smooth(-150, -186, y) * smooth(0.02, 0.2, x);
      /* the middle of the chest and of the belly lie in the light */
      const light = 0.34 * smooth(0.62, 0.05, x) * (1 - smooth(-20, 60, y));
      return form.shade(u, v) * 1.5 + under + 0.16 * smooth(-60, 40, y) + 0.12 - light;
    },
  });
  const line = (points: readonly Pt[], width: number): void => {
    plate.cut(soft(scaled(points, k)), w * width, 'line');
  };
  for (const side of [-1, 1]) {
    const heavy = side > 0 ? 1.25 : 1;
    line(flip([[16, -196], [44, -184], [92, -186], [134, -208], [160, -244]], side), 1.7 * heavy);
    line(flip([[30, -176], [80, -174], [118, -190]], side), 0.8);
    line(flip([[4, -166], [34, -146], [62, -110], [80, -66]], side), 1.2 * heavy);
    line(flip([[70, -44], [66, -4], [48, 44]], side), 1.1);
    line(flip([[10, -118], [30, -114], [52, -116]], side), 1);
    line(flip([[10, -72], [30, -68], [56, -70]], side), 1);
    for (let rib = 0; rib < 4; rib += 1) line(flip([[134 - rib * 4, -160 + rib * 26], [116 - rib * 3, -150 + rib * 26], [102 - rib * 2, -156 + rib * 26]], side), 0.95);
  }
  line([[0, -252], [1, -206], [0, -160]], 1.1);
  line([[0, -150], [2, -90], [0, -40]], 1.2);
  line([[-6, -26], [0, -20], [6, -26]], 1.6);
  plate.contour(outline, w * 1, w * 2.1);
}

/* ---------- cloth ---------- */

function kilt({ plate, k, w }: Burin): void {
  const left = soft(scaled([[-126, 26], [-146, 110], [-164, 220], [-176, 330]], k), false, 10);
  const right = soft(scaled([[126, 26], [146, 110], [164, 220], [176, 330]], k), false, 10);
  const folds = 13;
  const at = (a: number, t: number): Pt => {
    const spot = clamp(t) * (left.length - 1);
    const index = Math.min(left.length - 2, Math.floor(spot));
    const from = mixPt(left[index], left[index + 1], spot - index);
    const to = mixPt(right[index], right[index + 1], spot - index);
    const round = Math.sin((a - 0.5) * Math.PI * 0.86) / Math.sin(Math.PI * 0.43) / 2 + 0.5;
    const sag = (1 - (2 * round - 1) ** 2) * 15 * k * t;
    const hem = Math.abs(Math.sin(Math.PI * a * folds)) * 9 * k * smooth(0.85, 1, t);
    const [x, y] = mixPt(from, to, round);
    return [x, y + sag + hem];
  };
  const hem = Array.from({ length: 92 }, (_, index) => at(index / 91, 1));
  const outline = [...left, ...hem.slice(1), ...[...right].reverse(), ...Array.from({ length: 12 }, (_, index) => at(1 - index / 11, 0)).slice(1, -1)];
  plate.halo(outline, w * 4);
  const random = chance(12);
  for (let fold = 0; fold < folds; fold += 1) {
    const a = (fold + 0.02) / folds;
    const swing = (random() - 0.5) * 0.02;
    const path = (shift: number) => (t: number): Pt => at(clamp(a + shift + swing * Math.sin(t * 5)), t);
    const start = fold === 0 ? 0 : 0.02 + random() * 0.16;
    const ridge = path(0);
    plate.cut(Array.from({ length: 19 }, (_, part) => ridge(lerp(start, 1, part / 18))), (t) => w * lerp(0.7, 1.75, t), 'line');
    /* the valley beside each fold */
    const lines = Math.max(2, Math.round((((352 * k) / folds) * 0.72) / (2.3 * w)));
    const dark = lerp(0.45, 1, a);
    for (let row = 1; row <= lines; row += 1) {
      const share = row / (lines + 1);
      const from = start + share * 0.34 + random() * 0.1;
      const to = 1 - share * lerp(0.62, 0.18, dark) - random() * 0.08;
      if (to - from < 0.12) continue;
      const valley = path((share * 0.82) / folds);
      plate.cut(Array.from({ length: 13 }, (_, part) => valley(lerp(from, to, part / 12))), w * lerp(0.95, 0.6, share), 'shade');
    }
  }
  plate.cut(hem, () => w * 1.5, 'line');
  plate.cut(left, (t) => w * lerp(0.9, 1.3, t), 'line');
  plate.cut(right, (t) => w * lerp(1.4, 2.2, t), 'line');
  /* the rolled edge at the waist */
  const roll = new Body(scaled([[-132, 20], [-70, 40], [0, 47], [70, 40], [132, 20]], k), () => 13 * k, undefined, 40);
  const rolled = roll.outline(0, 1, 30);
  plate.halo(rolled, w);
  const turns = Math.round(roll.length / Math.max(3.4, 10 * k));
  for (let turn = 0; turn < turns; turn += 1) {
    const u = turn / turns;
    plate.cut([roll.at(u, -1), roll.at(u + 0.022, -0.2), roll.at(u + 0.05, 1)], w * (turn % 3 ? 0.65 : 1.2), turn % 3 ? 'shade' : 'line');
  }
  plate.contour(rolled, w * 1.1, w * 1.9);
}

/* ---------- legs and feet ---------- */

function leg({ plate, k, w }: Burin, side: number): void {
  const form = new Body(
    scaled(flip([[64, 290], [66, 350], [70, 440], [64, 540], [60, 620], [62, 664]], side), k),
    profile([52, 47, 45, 50, 52, 47, 38, 29, 25, 27].map((value) => value * k)),
    undefined,
    50,
  );
  const outline = form.outline(0, 1, 40);
  plate.halo(outline, w * 3);
  plate.round(form, Math.max(1.9, 2.1 * w), w * 0.62, { bulge: 0.26, tone: (u, v) => form.shade(u, v) * 1.5 + 0.1 + (u < 0.2 ? 0.2 : 0) });
  const on = (points: readonly Pt[]): Pt[] => soft(scaled(flip(points, side), k));
  /* knee cap, shin and calf */
  plate.cut(on([[40, 344], [44, 368], [62, 380], [82, 370], [88, 346]]), w * 1.3, 'line');
  plate.cut(on([[48, 392], [62, 402], [78, 392]]), w * 0.9, 'line');
  plate.cut(on([[60, 412], [56, 480], [54, 560], [56, 616]]), w * 0.9, 'line');
  plate.cut(on([[104, 420], [98, 480], [84, 540]]), w * 1, 'line');
  plate.rails(form, 0, 1, w * 1.1, w * 2.1);
  /* foot, turned out a little */
  const foot = soft(scaled(flip([[38, 640], [34, 662], [36, 684], [44, 700], [64, 706], [88, 706], [106, 700], [110, 686], [98, 668], [88, 650], [86, 636]], side), k), true, 6);
  plate.halo(foot, w * 2);
  plate.hatch(foot, side * 0.5, Math.max(2.1, 2.5 * w), w * 0.7, { tone: (x, y) => 0.22 + (y / k - 636) / 90 + (x > side * 70 * k ? 0.25 : 0) });
  plate.contour(foot, w * 1.1, w * 2);
  /* toes: open toward the foot, round in front, each with its nail */
  for (let toe = 4; toe >= 0; toe -= 1) {
    const x = side * (45.5 + toe * 13.6 - (toe === 0 ? 2.5 : 0)) * k;
    const r = (toe === 0 ? 9.6 : 7.7 - toe * 0.45) * k;
    const y = (695 - toe * 1.9) * k;
    const round = (from: number, to: number, share: number, drop: number): Pt[] =>
      Array.from({ length: 13 }, (_, index) => {
        const angle = lerp(from, to, index / 12);
        return [x + Math.cos(angle) * r * share, y + drop * r + Math.sin(angle) * r * 1.25 * share] as Pt;
      });
    plate.cover(round(0, TAU, 1, 0));
    plate.cut([[x + r, y - r * 1.3], ...round(0, Math.PI, 1, 0), [x - r, y - r * 1.3]], (t) => w * (0.7 + 1.1 * Math.sin(Math.PI * t)), 'line');
    plate.cut(round(Math.PI, TAU, 0.55, 0.45), w * 0.8, 'line');
  }
  plate.cut(on([[72, 636], [82, 642], [86, 652]]), w, 'line');
}

/* ---------- globe ---------- */

/** The globe with two crossing bands, each set with small stars. */
function globe(burin: Burin): void {
  const { plate, k, w } = burin;
  const { y: cy, r } = GLOBE;
  const ball = Array.from({ length: 72 }, (_, index) => [Math.cos((index / 72) * TAU) * r * k, (cy + Math.sin((index / 72) * TAU) * r) * k] as Pt);
  plate.halo(ball, w * 3);
  /* a point of the globe: way along a great circle that leans to one side, and its distance from it */
  const on = (way: number, off: number, lean: number): readonly [number, number, number] => {
    const x0 = Math.sin(way) * Math.cos(off);
    const y0 = Math.sin(off);
    const z0 = Math.cos(way) * Math.cos(off);
    const y1 = y0 * Math.cos(0.3) + z0 * Math.sin(0.3);
    const z1 = -y0 * Math.sin(0.3) + z0 * Math.cos(0.3);
    return [x0 * Math.cos(lean) - y1 * Math.sin(lean), x0 * Math.sin(lean) + y1 * Math.cos(lean), z1];
  };
  const flat = ([x, y]: readonly [number, number, number]): Pt => [x * r * k, (cy + y * r) * k];
  const half = 0.17;
  const leans = [0.62, -0.62];
  const inBand = (x: number, y: number, z: number, lean: number): boolean => {
    const y1 = -x * Math.sin(lean) + y * Math.cos(lean);
    return Math.abs(Math.asin(clamp(y1 * Math.cos(0.3) - z * Math.sin(0.3), -1, 1))) < half + 0.02;
  };
  /* circles of latitude shade the globe */
  const rows = Math.round((2 * r * k) / Math.max(2.4, 3 * w));
  for (let row = Math.ceil(rows * 0.13); row < rows; row += 1) {
    const lat = -Math.PI / 2 + (Math.PI * row) / rows;
    plate.broken(56, (t) => {
      const way = lerp(-Math.PI / 2, Math.PI / 2, t);
      const y0 = Math.sin(lat);
      const z0 = Math.cos(way) * Math.cos(lat);
      const x = Math.sin(way) * Math.cos(lat);
      const y = y0 * Math.cos(0.3) + z0 * Math.sin(0.3);
      const z = z0 * Math.cos(0.3) - y0 * Math.sin(0.3);
      const at: Pt = [x * r * k, (cy + y * r) * k];
      if (z < 0 || leans.some((lean) => inBand(x, y, z, lean))) return [at, -1];
      const lit = x * -0.55 + y * -0.55 + z * 0.62;
      const tone = clamp((0.86 - lit) / 1.3) + 0.28 * smooth(-0.55, -0.95, y);
      return [at, tone - [0.12, 0.5, 0.28, 0.66][row % 4]];
    }, w * 0.85);
  }
  leans.forEach((lean, order) => {
    const front = (off: number): Pt[] => {
      const out: Pt[] = [];
      for (let index = 0; index <= 90; index += 1) {
        const spot = on(-1.9 + (index / 90) * 3.8, off, lean);
        if (spot[2] > 0) out.push(flat(spot));
      }
      return out;
    };
    const upper = front(-half);
    const lower = front(half);
    plate.cover([...upper, ...[...lower].reverse()]);
    plate.cut(upper, () => w * 1.5, 'line');
    plate.cut(lower, () => w * 1.9, 'line');
    plate.cut(front(-half * 0.74), () => w * 0.7, 'line');
    plate.cut(front(half * 0.74), () => w * 0.7, 'line');
    for (let index = -3; index <= 3; index += 1) {
      const spot = on(index * 0.36 + (order ? 0.18 : 0), 0, lean);
      if (spot[2] > 0.25) star(plate, flat(spot), 7.6 * k * lerp(0.6, 1, spot[2]));
    }
  });
  plate.contour(ball, w * 1.2, w * 2.4);
}

/* ---------- arms, key, staff ---------- */

function arm(burin: Burin, side: number, hand: Pt): void {
  const { plate, k, w } = burin;
  const on = (points: readonly Pt[]): Pt[] => scaled(flip(points, side), k);
  const upper = new Body(on([[170, -350], [206, -318], [234, -240], [250, -156], [254, -70]]), profile([2, 46, 63, 70, 70, 66, 59, 54, 54, 53, 48, 42].map((value) => value * k)), undefined, 48);
  const lower = new Body([...on([[254, -72], [222, -92], [184, -114]]), [side * (hand[0] + 30) * k, (hand[1] + 6) * k]], profile([42, 46, 44, 38, 31, 26, 24].map((value) => value * k)), undefined, 40);
  const tone = (body: Body) => (u: number, v: number): number => body.shade(u, v) * 1.55 + 0.1 + 0.12 * Math.sin(u * 9 + v * 2);
  const gap = Math.max(1.9, 2.05 * w);
  const shape = upper.outline(0, 1, 36);
  plate.halo(shape, w * 3);
  plate.round(upper, gap, w * 0.62, { bulge: 0.3, tone: tone(upper) });
  plate.contour(shape, w * 1, w * 2.1);
  const curve = (points: readonly Pt[], width: number): void => {
    plate.cut(soft(on(points)), w * width, 'line');
  };
  /* shoulder cap and biceps */
  curve([[176, -270], [198, -232], [226, -208], [252, -204]], 1.3);
  curve([[270, -284], [268, -240], [252, -204]], 1);
  curve([[214, -196], [207, -150], [214, -106]], 1.2);
  curve([[276, -186], [282, -146], [278, -112]], 1);
  const rest = lower.outline(0, 1, 36);
  const elbow = Array.from({ length: 25 }, (_, index) => [side * 252 * k + Math.cos((index / 24) * TAU) * 41 * k, -72 * k + Math.sin((index / 24) * TAU) * 41 * k] as Pt);
  plate.halo(rest, w * 2.4);
  plate.cover(elbow);
  plate.round(lower, gap, w * 0.62, { bulge: 0.3, tone: (u, v) => lower.shade(u, v) * 1.55 + 0.12 - (u < 0.03 ? 1 : 0) });
  plate.cut(soft(on([[278, -122], [292, -98], [295, -72], [285, -46], [262, -31], [236, -35], [218, -45], [205, -55]])), w * (side > 0 ? 2.1 : 1.5), 'line');
  for (const v of [-1, 1]) plate.cut(lower.edge(v, 0.08, 1, 26), (t) => w * lerp(1.1, 2.1, smooth(0.15, 0.85, lower.shade(t, v))), 'line');
  curve([[232, -118], [210, -116], [184, -128]], 1);
  curve([[240, -58], [208, -76], [180, -98]], 1);
}

/** A closed fist round an upright rod; the fingers come from the outer side. */
function fist({ plate, k, w }: Burin, side: number, [hx, hy]: Pt): void {
  const on = (points: readonly Pt[]): Pt[] => scaled(points.map(([x, y]) => [side * (hx + x), hy + y] as Pt), k);
  const back = soft(on([[40, -28], [22, -36], [6, -34], [2, 0], [4, 34], [20, 36], [40, 26], [44, 0]]), true, 6);
  plate.halo(back, w * 1.6);
  plate.hatch(back, side * 0.35, Math.max(2, 2.4 * w), w * 0.7, { tone: (_, y) => 0.42 + (y / k - hy) / 90 });
  plate.contour(back, w, w * 1.8);
  /* thumb, laid up along the rod */
  const thumb = new Body(on([[20, -26], [2, -40], [-20, -44]]), profile([10, 10.5, 9.5, 8.5, 3].map((value) => value * k)), undefined, 20);
  const thumbShape = thumb.outline(0, 1, 16);
  plate.halo(thumbShape, w);
  plate.contour(thumbShape, w, w * 1.7);
  plate.round(thumb, 2.4, w * 0.6, { bulge: 0.4 });
  for (let finger = 0; finger < 4; finger += 1) {
    const y = -23 + finger * 16.4;
    const reach = [-31, -34, -32, -26][finger];
    const form = new Body(on([[24, y - 1], [6, y - 3], [-14, y - 1], [reach, y + 3]]), profile([8.6, 9.4, 8.9, 8.6, 7.6, 3].map((value) => value * k)), undefined, 24);
    const shape = form.outline(0, 1, 20);
    plate.halo(shape, w * 0.8);
    plate.round(form, Math.max(2, 2.3 * w), w * 0.62, { bulge: 0.4, from: 0.1, to: 0.95 });
    plate.contour(shape, w * 0.9, w * 1.8);
    plate.cut(on([[8, y - 8], [6, y], [8, y + 6]]), w * 0.8, 'line');
  }
}

export const LEFT_HAND: Pt = [122, -138];
export const RIGHT_HAND: Pt = [136, -142];

/** The key, in gold: ring, shaft and a bit with teeth. It stands upright; its own zero point is where the hand holds it. */
function key(burin: Burin): void {
  const { plate, k, w } = burin;
  const turn = -0.12;
  const [hx, hy]: Pt = [-LEFT_HAND[0] - 1, LEFT_HAND[1]];
  const on = (points: readonly Pt[]): Pt[] => place(points, hx * k, hy * k, k, k, turn);
  const bar = (x0: number, y0: number, x1: number, y1: number): Pt[] => on([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
  const piece = (outline: readonly Pt[], gap = 2.2): void => {
    plate.halo(outline, w * 1.4);
    plate.hatch(outline, turn, Math.max(1.6, gap * w * 0.86), w * 0.72, { ink: 'accentShade', tone: (x) => 0.92 + (x - hx * k) / (110 * k) });
    plate.contour(outline, w * 1.5, w * 2.3, 'accent');
  };
  /* bit: a plate with a cross cut out and three teeth */
  piece(on([[4, -196], [-74, -196], [-74, -168], [-58, -168], [-58, -158], [-74, -158], [-74, -138], [-58, -138], [-58, -128], [-74, -128], [-74, -102], [4, -102]]));
  const hole = on([[-34, -172], [-26, -172], [-26, -154], [-12, -154], [-12, -146], [-26, -146], [-26, -126], [-34, -126], [-34, -146], [-48, -146], [-48, -154], [-34, -154]]);
  plate.cover(hole);
  plate.contour(hole, w * 1, w * 1.4, 'accent');
  piece(bar(-9, -212, 9, 92));
  plate.cut(on([[-3, -204], [-3, 84]]), () => w * 0.9, 'accent');
  for (const [y, half, high] of [[-216, 14, 9], [-92, 14, 8], [76, 15, 9], [90, 12, 7]] as const) piece(bar(-half, y - high / 2, half, y + high / 2));
  /* ring */
  const ring = (r: number): Pt[] => on(Array.from({ length: 40 }, (_, index) => [Math.cos((index / 40) * TAU) * r * 1.08, 124 + Math.sin((index / 40) * TAU) * r] as Pt));
  plate.halo(ring(35), w * 1.6);
  const hoop = new Body([...ring(29), ring(29)[0]], () => 6.4 * k, undefined, 60);
  for (let index = 0; index < 40; index += 1) {
    if (k < 0.3 && index % 2) continue;
    plate.cut([hoop.at(index / 40, -1), hoop.at(index / 40, 1)], w * 0.7, 'accentShade');
  }
  plate.contour(ring(35.5), w * 1.5, w * 2.3, 'accent');
  plate.contour(ring(22), w * 1.3, w * 1.8, 'accent');
}

function staff(burin: Burin): void {
  const { plate, k, w } = burin;
  const top: Pt = [204, -606];
  const foot: Pt = [44, 652];
  const dx = RIGHT_HAND[0] - lerp(top[0], foot[0], (RIGHT_HAND[1] - top[1]) / (foot[1] - top[1]));
  const line = (from: number, to: number): Pt[] => [mixPt(top, foot, from), mixPt(top, foot, (from + to) / 2), mixPt(top, foot, to)].map(([x, y]) => [(x + dx) * k, y * k] as Pt);
  const rod = new Body(line(0.03, 1), () => 7.6 * k, undefined, 40);
  const shape = rod.outline(0, 1, 6);
  plate.halo(shape, w * 1.8);
  for (const [v, width] of [[-1, 1.2], [0.35, 0.7], [0.68, 0.8], [1, 2.1]] as const) plate.cut(rod.edge(v, 0, 1, 8), () => w * width, v === 1 || v === -1 ? 'line' : 'shade');
  /* knob, collars and shoe */
  const [tx, ty] = line(0, 0)[0];
  const knob = soft([[-9, 34], [-15, 20], [-15, 4], [-8, -12], [0, -24], [8, -12], [15, 4], [15, 20], [9, 34]].map(([x, y]) => [tx + x * k, ty + y * k] as Pt), true, 6);
  plate.halo(knob, w * 1.4);
  plate.hatch(knob, 1.4, Math.max(1.9, 2.2 * w), w * 0.7, { tone: (x) => 0.5 + (x - tx) / (30 * k) });
  plate.contour(knob, w * 1.1, w * 2);
  for (const u of [0.035, 0.05, 0.985]) {
    const [x, y] = mixPt(line(0, 0)[0], line(1, 1)[0], u);
    const collar = scaled([[-12, -5], [12, -5], [12, 5], [-12, 5]], k).map(([px, py]) => [px + x, py + y] as Pt);
    plate.form(collar, w * 1, w * 1.6);
  }
}

/* ---------- serpent ---------- */

export const COILS = 6;

interface Coil {
  left: number;
  right: number;
  /** Half the thickness at the left and at the right end. */
  from: number;
  to: number;
}

const COIL: readonly Coil[] = [
  { left: 652, right: 556, from: 4, to: 20 },
  { left: 554, right: 452, from: 23, to: 27 },
  { left: 448, right: 340, from: 29, to: 32 },
  { left: 336, right: 224, from: 34, to: 36 },
  { left: 220, right: 104, from: 37, to: 39 },
  { left: 100, right: -18, from: 40, to: 41 },
];

const HALF = profile([128, 132, 158, 172, 180, 128, 124, 116, 98, 92]);
/** Half the width of what the serpent winds round at this height. */
const waist = (y: number): number => HALF((y + 40) / 700);

export interface Breath {
  /** Course of the breath from 0 to 1; it starts again at 1. */
  phase: number;
  /** 0: the serpent lies still. */
  depth: number;
}

/**
 * The front half of one coil as a round tube. The way t runs from the bend on
 * the left (0) to the bend on the right (1), the turn from the upper edge of
 * the tube (-1) over the side that faces us (0) to the lower edge (1).
 */
interface Tube {
  at(t: number, turn: number): Pt;
  dark(t: number, turn: number): number;
  thick(t: number): number;
  long: number;
}

function tubeOf(index: number, k: number, breath: Breath): Tube {
  const { left, right, from, to } = COIL[index];
  const wave = (t: number, late: number): number => breath.depth * Math.sin(TAU * (breath.phase - (index + t * 0.5) * 0.21 - late));
  const thick = (t: number): number => (index === 0 ? to * smooth(-0.05, 0.75, t) : lerp(from, to, t)) * (1 + 0.06 * wave(t, 0));
  /* it climbs evenly from side to side, and its bends lie flat, so that they end round */
  const height = (t: number): number => lerp(left, right, (1 - Math.cos(Math.PI * t)) / 2) + 11 * (1 - Math.cos(TAU * t)) - 2.4 * wave(t, 0.1);
  return {
    thick,
    long: (Math.PI * waist((left + right) / 2) + 40) * k,
    at: (t, turn) => {
      const y = height(t);
      const r = thick(t);
      const lean = (turn * Math.PI) / 2;
      return [-(waist(y) + r * 0.18 + r * Math.cos(lean)) * Math.cos(Math.PI * t) * k, (y + r * Math.sin(lean)) * k];
    },
    dark: (t, turn) => {
      const lean = (turn * Math.PI) / 2;
      const lit = -Math.cos(lean) * Math.cos(Math.PI * t) * -0.56 + Math.sin(lean) * -0.6 + Math.cos(lean) * Math.sin(Math.PI * t) * 0.57;
      return clamp((0.62 - lit) / 1.2);
    },
  };
}

function skin({ plate, k, w }: Burin, tube: Tube, size: number, shift: number): void {
  const pace = (size * 0.8) / tube.long;
  const turns = Math.max(3, Math.round((tube.thick(0.6) * k * Math.PI * 0.94) / size));
  const step = 2 / turns;
  const beats = Math.max(8, 2 * Math.round((88 * k) / (size * 1.6)));
  for (let column = 0; column * pace <= 1.02; column += 1) {
    const t = (column + shift) * pace;
    for (let row = 0; row <= turns; row += 1) {
      const turn = -1 + (row + (column % 2 ? 0.5 : 0)) * step;
      if (turn > 1) continue;
      /* a row of black diamonds runs along the back, each with one light scale in its middle */
      const beat = Math.abs(((column + 400) % beats) - beats / 2) / (beats / 2);
      const spot = Math.abs(turn + 0.04) / 0.62 + beat;
      if (spot < 0.62 && spot > 0.16) continue;
      const dark = tube.dark(clamp(t), turn);
      const arc: Pt[] = [];
      for (let part = 0; part <= 4; part += 1) {
        const q = -1 + part / 2;
        const way = t + pace * 1.1 * (1 - q * q);
        if (way < 0 || way > 1) continue;
        arc.push(tube.at(way, clamp(turn + q * step * 0.5, -1, 1)));
      }
      if (arc.length > 1) plate.cut(arc, () => w * lerp(0.5, 1.2, smooth(0.08, 0.72, dark)), 'line');
      const lines = dark > 0.62 ? 2 : dark > 0.4 ? 1 : 0;
      const a = clamp(t + pace * 0.1);
      const b = clamp(t + pace * 0.92);
      if (b - a < pace * 0.3) continue;
      for (let line = 0; line < lines; line += 1) {
        const lean = clamp(turn + step * (lines === 1 ? 0.1 : lerp(-0.2, 0.2, line)), -1, 1);
        plate.cut([tube.at(a, lean), tube.at(b, lean)], () => w * 0.6, 'shade');
      }
    }
  }
}

export function coils(burin: Burin, breath: Breath): void {
  const { plate, k, w } = burin;
  const parts = 46;
  for (let index = 0; index < COILS; index += 1) {
    const tube = tubeOf(index, k, breath);
    const edge = (turn: number): Pt[] => Array.from({ length: parts + 1 }, (_, part) => tube.at(part / parts, turn));
    const bend = (t: number): Pt[] => Array.from({ length: 13 }, (_, part) => tube.at(t, lerp(1, -1, part / 12)));
    const upper = edge(-1);
    const lower = edge(1);
    const outline = [...upper, ...bend(1).reverse(), ...[...lower].reverse(), ...bend(0)];
    plate.halo(outline, w * 2.6);
    skin(burin, tube, Math.max(3.5, 12 * k), 0.3 * breath.depth * Math.sin(TAU * (breath.phase - index * 0.2)));
    const tail = (t: number): number => (index === 0 ? smooth(-0.1, 0.4, t) : 1);
    plate.cut(upper, (t) => w * 1.25 * tail(t), 'line');
    plate.cut([...bend(0), ...bend(0).slice(-1)], () => w * 1.5 * tail(0), 'line');
    plate.cut([...lower, ...bend(1).slice(0, 12)], (t) => w * lerp(1.7, 2.6, t) * tail(t), 'line');
  }
}

/* ---------- the parts that stand still ---------- */

export function bodyOf(plate: Plate, k: number, w: number): void {
  const burin: Burin = { plate, k, w };
  globe(burin);
  leg(burin, -1);
  leg(burin, 1);
  trunk(burin);
  kilt(burin);
}

export function frontOf(plate: Plate, k: number, w: number): void {
  const burin: Burin = { plate, k, w };
  arm(burin, -1, LEFT_HAND);
  arm(burin, 1, RIGHT_HAND);
  key(burin);
  fist(burin, -1, LEFT_HAND);
  const head = new Plate();
  lion({ plate: head, k, w });
  serpentHead({ plate: head, k, w });
  plate.add(head, HEAD[0] * k, HEAD[1] * k);
  staff(burin);
  fist(burin, 1, RIGHT_HAND);
}

