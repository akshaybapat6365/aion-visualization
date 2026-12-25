/* The head of the god: a calm lion, seen from the front. Its own zero point lies between the eyes. */

import { Body, chance, clamp, inside, lerp, mixPt, profile, smooth } from './engrave';
import type { Pt } from './engrave';
import { dot, flip, fur, scaled, soft, strands, twofold } from './burin';
import type { Burin } from './burin';

/** Where the eyes of the lion stand on the great plate. */
export const HEAD: Pt = [0, -512];

const FACE: readonly Pt[] = [[0, -96], [34, -95], [66, -80], [88, -46], [95, -4], [90, 42], [80, 82], [64, 116], [38, 142], [0, 152]];

const LOCK = profile([0.5, 0.86, 1, 0.98, 0.9, 0.78, 0.6, 0.36, 0]);

/** One lock of hair: it leaves its root in one direction, falls, waves, and ends in a fine tip that curls. */
function lock({ plate, k, w }: Burin, root: Pt, angle: number, length: number, width: number, bend: number, seed: number): void {
  const random = chance(seed);
  const spine: Pt[] = [[root[0] * k, root[1] * k]];
  const parts = 10;
  const side = Math.sign(bend || 1);
  const wave = side * lerp(0.42, 0.72, random());
  const tip = side * lerp(0.7, 1.5, random()) * (random() < 0.2 ? -0.6 : 1);
  let [x, y] = spine[0];
  for (let part = 0; part < parts; part += 1) {
    const t = (part + 0.5) / parts;
    const way = angle + bend * smooth(0, 0.8, t) + wave * Math.sin(t * 5.6 + 0.5) - tip * smooth(0.66, 1, t);
    x += (Math.cos(way) * length * k) / parts;
    y += (Math.sin(way) * length * k) / parts;
    spine.push([x, y]);
  }
  const body = new Body(spine, (u) => LOCK(u) * width * k, undefined, 30);
  plate.halo(body.outline(0, 1, 20), w * 0.8);
  strands(plate, body, Math.round(clamp((width * k * 2) / (2 * Math.max(0.85, w)), 1, 6)), w * 0.74, { seed, from: 0, to: 0.93, lift: 0.14 });
  for (const v of [-1, 1]) {
    const heavy = lerp(0.8, 1.6, smooth(0.15, 0.8, body.shade(0.4, v)));
    plate.cut(body.edge(v, 0.02, 1, 24), (t) => w * heavy * Math.min(1, 0.3 + 5 * t) * (1 - 0.72 * smooth(0.6, 1, t)), 'line');
  }
}

interface Row {
  rx: number;
  up: number;
  down: number;
  count: number;
  long: number;
  wide: number;
  shift: number;
}

/** Rows of locks round the face, from the outside to the inside, so that each lies over the one behind it. */
const ROWS: readonly Row[] = [
  { rx: 122, up: 96, down: 122, count: 34, long: 122, wide: 11.5, shift: 0 },
  { rx: 106, up: 90, down: 106, count: 32, long: 112, wide: 10.5, shift: 0.5 },
  { rx: 92, up: 90, down: 98, count: 30, long: 92, wide: 9.5, shift: 0.2 },
  { rx: 84, up: 86, down: 90, count: 28, long: 62, wide: 7.6, shift: 0.7 },
];

function mane(burin: Burin, row: Row, seed: number): void {
  const random = chance(seed);
  const places = Array.from({ length: row.count }, (_, index) => ((index + row.shift) / row.count) * 2 * Math.PI - Math.PI);
  /* the lowest locks are laid first, so that hair always falls over hair */
  places.sort((a, b) => Math.abs(b) - Math.abs(a));
  for (const turn of places) {
    const side = turn >= 0 ? 1 : -1;
    const low = (1 - Math.cos(turn)) / 2;
    const root: Pt = [Math.sin(turn) * row.rx * lerp(1, 0.84, low ** 3), 22 - Math.cos(turn) * (Math.abs(turn) < Math.PI / 2 ? row.up : row.down)];
    const out = Math.atan2(-Math.cos(turn), Math.sin(turn));
    const beard = smooth(0.6, 0.98, low);
    const crown = smooth(0.2, 0, low);
    const fall = lerp(lerp(1.42, 1.18, crown), 0.1, beard) * lerp(0.86, 1.14, random());
    const long = row.long * lerp(lerp(1, 0.72, crown), 1.22, beard) * lerp(0.86, 1.14, random());
    lock(burin, root, out - side * 0.22 * (1 - beard) + (random() - 0.5) * 0.2, long, row.wide * lerp(0.86, 1.16, random()), side * fall, seed * 100 + Math.round(turn * 57));
  }
}

function ear(burin: Burin, side: number): void {
  const { plate, k, w } = burin;
  const shape = soft(scaled(flip([[78, -72], [82, -104], [102, -124], [126, -120], [137, -98], [130, -72], [110, -54]], side), k), true, 7);
  plate.halo(shape, w * 1.5);
  const inner = soft(scaled(flip([[92, -78], [98, -100], [112, -110], [124, -102], [124, -84], [110, -68]], side), k), true, 6);
  plate.hatch(shape, side * 0.9, Math.max(1.9, 2.3 * w), w * 0.7, { holes: [inner], tone: () => 0.9 });
  plate.contour(shape, w * 0.9, w * 1.6);
  for (let hair = 0; hair < 4; hair += 1) {
    plate.cut(soft(scaled(flip([[90 + hair * 7, -66 - hair * 2], [98 + hair * 6, -84 - hair * 3], [106 + hair * 5, -98 + hair * 2]], side), k)), w * 0.8, 'line');
  }
}

/** How bright each part of the face is: ridge of the nose, brows, cheekbones and muzzle come forward, the hollows stay black. */
function lightOf(x: number, y: number): number {
  const a = Math.abs(x);
  const hill = (cx: number, cy: number, rx: number, ry: number): number => Math.max(0, 1 - ((a - cx) / rx) ** 2 - ((y - cy) / ry) ** 2);
  const ridge = hill(0, 22, 15, 62);
  const brow = hill(44, -25, 38, 13);
  const fore = 0.72 * hill(38, -60, 40, 40);
  const bone = 0.98 * hill(62, 27, 34, 22);
  const cheek = 0.74 * hill(72, 62, 34, 52);
  const temple = 0.6 * hill(88, -26, 18, 40);
  const slope = 0.42 * hill(33, 50, 16, 30);
  const pad = 1.05 * hill(30, 97, 34, 21);
  const chin = 0.95 * hill(0, 136, 34, 16);
  let value = Math.max(ridge, brow, fore, bone, cheek, temple, slope, pad, chin);
  /* the furrow of the forehead */
  value *= smooth(1, 7, a + Math.max(0, y + 26) * 0.5);
  /* the side in shadow is a little richer in lines */
  return value * (x > 0 ? 1.12 : 0.92);
}

function flowOf(x: number, y: number): Pt {
  const a = Math.abs(x);
  const side = x < 0 ? -1 : 1;
  const nose = smooth(30, 12, a) * smooth(76, 50, y);
  const fore = smooth(2, -26, y);
  const muzzle = smooth(66, 84, y) * smooth(80, 58, a);
  let dx = side * (0.9 + a / 160);
  let dy = 0.34 + (y - 20) / 120;
  dx = lerp(dx, side * (a / 72), fore);
  dy = lerp(dy, -1, fore);
  dx = lerp(dx, side * 0.08, nose);
  dy = lerp(dy, -1, nose);
  dx = lerp(dx, side * 0.85, muzzle);
  dy = lerp(dy, 0.62, muzzle);
  if (y > 124) return [side * 0.2, 1];
  return [dx, dy];
}

const UPPER_LID: readonly Pt[] = [[23, 9], [31, -3], [43, -8.5], [55, -7], [65, -2]];
const LOWER_LID: readonly Pt[] = [[23, 9], [32, 9.5], [44, 10.5], [56, 6.5], [65, -2]];

/** The lids of both eyes as they close (0: open, 1: shut). */
export function lids({ plate, k, w }: Burin, shut: number): void {
  for (const side of [-1, 1]) {
    const upper = soft(scaled(flip(UPPER_LID, side), k));
    const under = soft(scaled(flip(LOWER_LID, side), k));
    const edge = upper.map((point, index) => mixPt(point, under[index], shut));
    plate.cover([...upper, ...[...edge].reverse()]);
    for (const share of [0.3, 0.62]) plate.cut(upper.map((point, index) => mixPt(point, under[index], shut * share)).slice(5, -5), w * 0.7, 'shade');
    plate.cut(edge, (t) => w * (0.9 + 1.7 * Math.sin(Math.PI * Math.min(1, t * 1.1))), 'line');
  }
}

function eye(burin: Burin, side: number): void {
  const { plate, k, w } = burin;
  const on = (points: readonly Pt[]): Pt[] => scaled(flip(points, side), k);
  const lid = soft(on(UPPER_LID));
  const under = soft(on(LOWER_LID));
  const hollow = soft(on([[16, 15], [26, -9], [44, -16], [62, -13], [74, -3], [62, 12], [44, 17], [28, 16]]), true, 6);
  plate.cover(hollow);
  const [cx, cy] = on([[43.5, 0.2]])[0];
  const r = 8.7 * k;
  /* the iris is full of light, the pupil round and black */
  dot(burin, [cx, cy], r, 'accent');
  dot(burin, [cx, cy], r * 0.5, 'gap');
  dot(burin, [cx - r * 0.34, cy - r * 0.4], Math.max(0.55, r * 0.2), 'line');
  /* the heavy lid rests on the iris */
  const cap: Pt[] = [...lid, ...soft(on([[65, -14], [44, -22], [20, -4]]))];
  plate.cover(cap);
  plate.cut(lid, (t) => w * (0.8 + 1.7 * Math.sin(Math.PI * Math.min(1, t * 1.1))), 'line');
  plate.cut(under, (t) => w * (0.7 + 0.5 * Math.sin(Math.PI * t)), 'line');
  plate.cut(soft(on([[21, -4], [33, -13.5], [48, -17], [64, -12.5], [74, -4]])), w * 0.95, 'line');
  /* the dark line that runs from the eye down beside the nose */
  plate.cut(soft(on([[23, 9], [19, 20], [18, 34]])), (t) => w * 1.5 * (1 - t), 'line');
  plate.cut(soft(on([[34, 17], [46, 20], [60, 15]])), w * 0.7, 'line');
}

export function lion(burin: Burin): void {
  const { plate, k, w } = burin;
  mane(burin, ROWS[0], 3);
  neck(burin, 0, 0.5);
  mane(burin, ROWS[1], 5);
  ear(burin, -1);
  ear(burin, 1);
  mane(burin, ROWS[2], 9);

  const face = soft(scaled(twofold(FACE), k), true, 7);
  plate.cover(face);
  const gap = Math.max(1.9, 2.35 * w);
  fur(burin, face, { gap, long: Math.max(4.6, 15 * k), flow: flowOf, light: lightOf, seed: 21 });

  /* the ridge of the nose */
  for (const side of [-1, 1]) {
    const on = (points: readonly Pt[]): Pt[] => scaled(flip(points, side), k);
    plate.cut(soft(on([[15, -12], [16, 8], [17, 30], [22, 52], [31, 64]])), (t) => w * lerp(0.7, 1.5, t), 'line');
    plate.cut(soft(on([[6, -34], [8, -48], [6, -66]])), w * 0.9, 'line');
    eye(burin, side);
  }

  /* nose */
  const leather = soft(scaled(twofold([[0, 65], [15, 61], [29, 65], [33, 76], [23, 87], [9, 95], [0, 99]]), k), true, 7);
  plate.halo(leather, w * 1.1);
  plate.hatch(leather, 0, Math.max(1.7, 2 * w), w * 0.75, { bend: 0.03, tone: (_, y) => 1.25 - Math.max(0, y / k - 66) / 16 });
  plate.contour(leather, w * 1.2, w * 1.7);
  for (const side of [-1, 1]) {
    const on = (points: readonly Pt[]): Pt[] => scaled(flip(points, side), k);
    plate.cut(soft(on([[27, 74], [20, 77], [13, 83], [9, 87]])), (t) => 5.6 * k * Math.sin(Math.PI * clamp(0.15 + t * 0.8)), 'gap');
    plate.cut(soft(on([[31, 71], [22, 73.5], [12, 80]])), w * 0.85, 'line');
    /* mouth: a black line with a lit lower lip */
    const mouth = soft(on([[0, 112], [13, 119.5], [32, 121], [50, 114], [63, 102]]));
    plate.cut(mouth, (t) => Math.max(2.2, 6.4 * k) * (1 - 0.6 * t), 'gap');
    plate.cut(mouth, (t) => w * (1.8 - 0.9 * t), 'line');
    /* rows of whiskers */
    for (let row = 0; row < 3; row += 1) {
      for (let spot = 0; spot < 4; spot += 1) {
        const px = 22 + spot * 10 + row * 1.5;
        const py = 89 + row * 8.4 + spot * (row - 1) * 1.3;
        if (k > 0.3) dot(burin, on([[px, py]])[0], Math.max(0.75, 2.1 * k), 'gap');
      }
    }
    for (let hair = 0; hair < 4; hair += 1) {
      const y = 88 + hair * 7;
      plate.cut(soft(on([[52, y], [84, y - 3 + hair * 3], [116 + (hair % 2) * 8, y + 8 + hair * 8]])), (t) => w * 0.8 * (1 - 0.8 * t), 'line');
    }
  }
  plate.cut(scaled([[0, 98], [0, 113]], k), () => w * 1.4, 'line');
  neck(burin, 0.46, 1);
}

/** The serpent comes from behind the mane, over the crown, and down to the brow. */
function neck(burin: Burin, from: number, to: number): void {
  const { plate, k, w } = burin;
  const body = new Body(scaled([[96, -84], [92, -138], [62, -172], [26, -176], [2, -156], [0, -112]], k), (u) => lerp(18, 14, smooth(0.3, 1, u)) * k, undefined, 48);
  const tube = body.outline(from, to, 40);
  if (from > 0) plate.cover(tube);
  else plate.halo(tube, w * 1.6);
  snakeSkin(burin, body, from, to, Math.max(2.9, 8.5 * k));
  plate.rails(body, from, to, w * 1.1, w * 1.9);
}

/** The head of the serpent, seen from above, resting on the brow of the lion. */
export function serpentHead(burin: Burin): void {
  const { plate, k, w } = burin;
  const on = (points: readonly Pt[]): Pt[] => scaled(points, k);
  const head = soft(on(twofold([[0, -136], [15, -134], [30, -119], [32, -101], [24, -81], [16, -63], [9, -51], [0, -48]])), true, 8);
  plate.halo(head, w * 1.8);
  /* small scales on the back of the head, broad shields toward the snout */
  const size = Math.max(3.2, 8 * k) / k;
  for (let y = -134, row = 0; y < -103; y += size * 0.62, row += 1) {
    for (let x = -34 + (row % 2) * size * 0.5; x < 34; x += size) {
      if (inside(head, x * k, (y + 2) * k) && inside(head, x * k, (y + size * 0.6) * k)) plate.cut(soft(on([[x - size * 0.48, y], [x, y + size * 0.6], [x + size * 0.48, y]])), w * 0.95, 'line');
    }
  }
  plate.hatch(head, Math.PI / 2, Math.max(1.7, 2 * w), w * 0.62, { tone: (x, y) => (y / k > -98 ? 0.62 + Math.abs(x / k) / 60 : -1) });
  const shield = soft(on([[0, -103], [8.5, -98], [8, -83], [0, -73], [-8, -83], [-8.5, -98]]), true, 3);
  plate.cover(shield);
  plate.hatch(shield, Math.PI / 2, Math.max(1.6, 1.8 * w), w * 0.6, { tone: (x) => 0.7 + x / (26 * k) });
  plate.contour(shield, w * 0.9, w * 1.3);
  plate.cut(on([[0, -73], [0, -53]]), w, 'line');
  for (const side of [-1, 1]) {
    plate.cut(soft(on([[side * 8.5, -98], [side * 18, -103], [side * 30, -102]])), w * 1.1, 'line');
    plate.cut(soft(on([[side * 8, -82], [side * 13, -72], [side * 14, -62]])), w * 0.9, 'line');
  }
  plate.contour(head, w * 1.2, w * 2);
  for (const side of [-1, 1]) {
    const [x, y] = on([[side * 20, -86]])[0];
    dot(burin, [x, y], 7.4 * k, 'gap');
    dot(burin, [x, y], 5.4 * k, 'line');
    plate.cut([[x - side * 0.8 * k, y - 4.4 * k], [x, y], [x + side * 0.8 * k, y + 4.4 * k]], () => Math.max(0.8, 2.1 * k), 'gap');
    dot(burin, on([[side * 5, -56]])[0], Math.max(0.6, 1.2 * k), 'line');
  }
}

/** Overlapping scales round a body, with a row of dark diamonds along the back. */
export function snakeSkin({ plate, w }: Burin, body: Body, from: number, to: number, size: number, shift = 0): void {
  const middle = (from + to) / 2;
  const wide = (body.width(middle, -1) + body.width(middle, 1)) / 2;
  const turns = Math.max(3, Math.round((wide * Math.PI * 0.9) / size));
  const step = (Math.PI * 0.9) / turns;
  const pace = (size * 0.84) / body.length;
  const first = Math.ceil((from - shift * pace) / pace) - 1;
  for (let column = first; column * pace + shift * pace < to; column += 1) {
    const u = (column + shift) * pace;
    for (let row = 0; row <= turns; row += 1) {
      const phi = -Math.PI * 0.45 + (row + (((column % 2) + 2) % 2 ? 0.5 : 0)) * step;
      const v = Math.sin(phi);
      if (Math.abs(phi) > Math.PI * 0.47) continue;
      const dark = body.shade(clamp(u), v);
      const arc: Pt[] = [];
      for (let part = 0; part <= 4; part += 1) {
        const q = -1 + part / 2;
        const spot = u + pace * 1.05 * (1 - q * q);
        if (spot < from || spot > to) continue;
        arc.push(body.at(spot, Math.sin(clamp(phi + q * step * 0.5, -Math.PI / 2, Math.PI / 2))));
      }
      if (arc.length < 2) continue;
      plate.cut(arc, () => w * lerp(0.5, 1.15, smooth(0.05, 0.75, dark)), 'line');
      const beat = (((column % 8) + 8) % 8) - 3.5;
      const mark = Math.abs(v) * 4.2 + Math.abs(beat) < 3.3;
      const lines = mark ? 2 : dark > 0.55 ? 1 : 0;
      for (let line = 0; line < lines; line += 1) {
        const lean = phi + step * (lines === 1 ? 0.12 : lerp(-0.22, 0.22, line));
        const a = clamp(u + pace * 0.12, from, to);
        const b = clamp(u + pace * 0.86, from, to);
        if (b - a > pace * 0.3) plate.cut([body.at(a, Math.sin(lean)), body.at(b, Math.sin(lean))], () => w * (mark ? 0.95 : 0.6), mark ? 'line' : 'shade');
      }
    }
  }
}
