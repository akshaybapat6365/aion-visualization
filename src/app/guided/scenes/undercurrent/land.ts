/*
 * The cut through the land: its surface, the crack that runs under the church,
 * the layers of the ground with old things in them, and the roots.
 */

import { Body, Plate, TAU, chance, clamp, curve, dense, ellipse, lerp, mixPt, profile, smooth } from './engrave';
import type { Pt } from './engrave';

export interface Frame {
  width: number;
  height: number;
  narrow: boolean;
  /** Line weight. */
  weight: number;
  /** Size of things: 1 on a picture of 868 x 645. */
  k: number;
}

export function frameOf(width: number, height: number): Frame {
  const narrow = width < 560;
  return { width, height, narrow, weight: narrow ? 0.74 : width < 760 ? 0.9 : 1.05, k: Math.min(width / 868, height / 645) };
}

/** Heights in parts of the picture: the hill, the valley, the middle of the river, and the bottom of the drawn ground. */
export const HILL = 0.47;
export const VALLEY = 0.775;
export const RIVER = 0.872;
export const BOTTOM = 1.32;
/** Where the hill breaks off, and where its foot lies. */
export const EDGE = 0.655;
export const FOOT = 0.742;

export function surfaceAt(frame: Frame, x: number): number {
  const u = x / frame.width;
  const fall = smooth(EDGE, FOOT, u);
  const wave = (0.006 * Math.sin(u * 21) + 0.004 * Math.sin(u * 47 + 1)) * smooth(0.2, 0.05, u) + 0.004 * Math.sin(u * 60) * fall * (1 - fall) * 4;
  return (lerp(HILL, VALLEY, fall) + wave) * frame.height;
}

const JAGS = (() => {
  const random = chance(19);
  return Array.from({ length: 80 }, () => random() * 2 - 1);
})();

/** The line along which the ground will split. */
export function crackAt(frame: Frame, x: number): number {
  const u = x / frame.width;
  const spot = (u + 0.2) * 44;
  const index = Math.floor(spot);
  const jag = lerp(JAGS[((index % 80) + 80) % 80], JAGS[(((index + 1) % 80) + 80) % 80], spot - index);
  return frame.height * (0.604 - 0.03 * u) + jag * 6.5 * frame.k;
}

/** Where the crack comes out on the slope. */
export function mouthOf(frame: Frame): Pt {
  let low = EDGE * frame.width;
  let high = FOOT * frame.width;
  for (let turn = 0; turn < 24; turn += 1) {
    const middle = (low + high) / 2;
    if (surfaceAt(frame, middle) < crackAt(frame, middle)) low = middle;
    else high = middle;
  }
  return [low, surfaceAt(frame, low)];
}

/** The slab turns round this point, a little outside the picture. */
export const hingeOf = (frame: Frame): Pt => [-0.05 * frame.width, 0.606 * frame.height];
export const FULL_TILT = 0.118;

export function tilted(frame: Frame, [x, y]: Pt, turn: number): Pt {
  const [hx, hy] = hingeOf(frame);
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  return [hx + (x - hx) * cos + (y - hy) * sin, hy - (x - hx) * sin + (y - hy) * cos];
}

const across = (from: number, to: number, count: number, at: (x: number) => number): Pt[] =>
  Array.from({ length: count + 1 }, (_, index) => {
    const x = lerp(from, to, index / count);
    return [x, at(x)] as Pt;
  });

const LEFT = -0.09;

/* ---------- the thin upper layer ---------- */

export function crust(frame: Frame): Plate {
  const { width: w, weight, k } = frame;
  const plate = new Plate();
  const random = chance(6);
  const [mx, my] = mouthOf(frame);
  const top = across(LEFT * w, mx, 120, (x) => surfaceAt(frame, x));
  const low = across(LEFT * w, mx, 150, (x) => crackAt(frame, x));
  plate.cover([...top, [mx, my], ...low.reverse()]);
  low.reverse();
  /* lines that follow the surface; the layer is light and even */
  const rows = Math.max(6, Math.round((0.12 * frame.height) / (frame.narrow ? 3.4 : 4.4)));
  for (let row = 1; row < rows; row += 1) {
    const t = row / rows;
    const phase = random() * TAU;
    plate.broken(190, (s) => {
      const x = lerp(LEFT * w, mx, s);
      const y = lerp(surfaceAt(frame, x), crackAt(frame, x), t);
      return [[x, y + Math.sin(x / (23 * k) + phase) * 0.8], 0.24 + 0.55 * Math.sin(x / (31 * k) + phase * 3) - 0.3 * Math.sin(x / (9 * k) + row)];
    }, weight * lerp(0.95, 0.65, t), row % 3 === 1 ? 'line' : 'shade');
  }
  for (let stone = 0; stone < (frame.narrow ? 16 : 30); stone += 1) {
    const x = lerp(-0.02 * w, mx - 8 * k, random());
    const t = lerp(0.35, 0.8, random());
    pebble(plate, x, lerp(surfaceAt(frame, x), crackAt(frame, x), t), lerp(3, 6.5, random()) * k, weight, random);
  }
  plate.cut(low, () => weight * 1.5);
  plate.cut(top, () => weight * 2.3);
  grass(plate, frame, LEFT * w, EDGE * w, random, frame.narrow ? 3.4 : 4.6);
  return plate;
}

function pebble(plate: Plate, x: number, y: number, r: number, weight: number, random: () => number): void {
  const wide = r * lerp(1.1, 1.6, random());
  const lean = lerp(-0.4, 0.4, random());
  const shape = curve(Array.from({ length: 6 }, (_, index) => {
    const angle = (index / 6) * TAU;
    const out = lerp(0.84, 1.12, random());
    return [x + Math.cos(angle + lean) * wide * out, y + Math.sin(angle) * r * 0.8 * out] as Pt;
  }), true, 4);
  plate.form(shape, weight * 0.7, weight * 1.4);
  if (r > 3) plate.hatch(shape, 0.5, 2, weight * 0.5, { tone: (px, py) => 0.1 + ((px - x) / wide + (py - y) / r) * 0.6 });
}

function grass(plate: Plate, frame: Frame, from: number, to: number, random: () => number, pace: number): void {
  const { weight, k } = frame;
  for (let x = from; x < to; x += pace * lerp(0.4, 1.7, random())) {
    const tall = lerp(2, 5.4, random() ** 2) * Math.max(k, 0.62);
    const lean = lerp(-1.8, 2.4, random());
    const y = surfaceAt(frame, x);
    plate.cut([[x, y + 1], [x + lean * 0.4, y - tall * 0.6], [x + lean, y - tall]], (t) => weight * (1 - 0.7 * t));
  }
}

/* ---------- the thick ground below ---------- */

/** How the layers bend: one common fold for all, a little less with depth. */
const fold = (frame: Frame, x: number, base: number): number => {
  const u = x / frame.width;
  return (base + 0.016 * Math.sin(u * 5.2 + base * 3) + 0.008 * Math.sin(u * 12.4 + base * 9)) * frame.height;
};

export function ground(frame: Frame): Plate {
  const { width: w, height: h, weight, k, narrow } = frame;
  const plate = new Plate();
  const random = chance(15);
  const [mx] = mouthOf(frame);
  /** The top of the lower ground: the crack, then the slope and the valley. */
  const roof = (x: number): number => (x < mx ? crackAt(frame, x) : surfaceAt(frame, x));
  const seams: number[] = [];
  for (let base = 0.632; base < BOTTOM; base += lerp(0.034, 0.066, random())) seams.push(base);
  const pace = narrow ? 7.6 : 11.5;
  seams.forEach((base, index) => {
    const next = seams[index + 1] ?? BOTTOM + 0.02;
    const from = -0.04 * w;
    const to = 1.04 * w;
    const strong = index % 3 === 0;
    plate.broken(150, (t) => {
      const x = lerp(from, to, t);
      const y = fold(frame, x, base);
      return [[x, y], y > roof(x) + 2 ? 0.9 : -1];
    }, weight * (strong ? 1.45 : 1), 'line');
    const kind = index % 6;
    const deep = (next - base) * h;
    const rows = Math.max(1, Math.round(deep / pace));
    for (let row = 0; row < rows; row += 1) {
      const t = (row + 0.5) / rows;
      const at = (x: number): Pt => [x, lerp(fold(frame, x, base), fold(frame, x, next), t)];
      const free = (x: number, y: number): boolean => y > roof(x) + 4;
      if (kind === 5) {
        plate.broken(150, (s) => {
          const point = at(lerp(from, to, s));
          return [point, free(point[0], point[1]) ? 0.25 + 0.6 * Math.sin(point[0] / (26 * k) + row * 2.2 + index) : -1];
        }, weight * 0.85);
        continue;
      }
      for (let x = from + (row % 2) * pace * 0.6; x < to; x += pace * lerp(0.7, 1.4, random())) {
        const [px, py] = at(x + (random() - 0.5) * 3);
        if (!free(px, py)) continue;
        if (kind === 0) plate.cut([[px, py], [px + 1.3, py + 0.2]], () => weight * lerp(1.1, 1.9, random()), 'shade');
        else if (kind === 1) plate.cut([[px, py], [px + pace * 0.55, at(px + pace * 0.55)[1]]], weight, 'shade');
        else if (kind === 2) plate.cut([[px + deep * 0.1, py - (deep / rows) * 0.36], [px - deep * 0.1, py + (deep / rows) * 0.36]], weight * 0.9, 'shade');
        else if (kind === 3) {
          plate.cut([[px, py - (deep / rows) * 0.5], [px, py + (deep / rows) * 0.5]], () => weight * 0.8, 'shade');
          if (row) plate.cut([[px, py - (deep / rows) * 0.5], [px + pace * 0.95, py - (deep / rows) * 0.5]], () => weight * 0.8, 'shade');
        } else if (random() < 0.55) pebble(plate, px, py, lerp(1.6, 3.6, random()) * Math.max(k, 0.6), weight * 0.9, random);
      }
    }
  });
  /* the slope and the valley */
  const slope = across(mx, 1.05 * w, 90, (x) => surfaceAt(frame, x));
  const flank = across(mx, FOOT * w + 6 * k, 40, (x) => surfaceAt(frame, x));
  for (let index = 0; index < flank.length - 1; index += narrow ? 2 : 1) {
    const [x, y] = flank[index];
    const long = lerp(8, 24, random()) * k;
    plate.cut([[x + 1, y], [x - long * 0.25, y + long * 0.6], [x - long * 0.8, y + long]], (t) => weight * (1.1 - 0.8 * t));
  }
  plate.cut(slope, () => weight * 2.3);
  plate.cut(across(-0.04 * w, mx, 170, (x) => crackAt(frame, x)), () => weight * 1.5);
  return plate;
}

/* ---------- what lies in the thick layer ---------- */

const OLD_Y = 1.115;

/** Old gods and graves, the older the deeper. */
export function relics(frame: Frame): Plate {
  const { width: w, height: h, weight, k } = frame;
  const plate = new Plate();
  const s = Math.max(k * 1.16, Math.min(0.6, w / 660));
  const place = (cx: number, cy: number, draw: (on: (points: readonly Pt[]) => Pt[], u: number) => void, turn = 0): void => {
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    draw((points) => points.map(([x, y]) => [cx * w + (x * cos - y * sin) * s, cy * h + (x * sin + y * cos) * s] as Pt), s);
  };
  const bold = weight * 1.05;
  /* a tomb of great rough stones */
  place(0.115, OLD_Y + 0.045, (on) => {
    const rough = (points: readonly Pt[], tone: (x: number, y: number) => number, lean: number): void => {
      const shape = dense(on(points), 5).map(([x, y], index) => [x + Math.sin(index * 2.3) * 0.7, y + Math.cos(index * 1.7) * 0.7] as Pt);
      plate.form(shape, bold, bold * 2.1);
      plate.hatch(shape, lean, 2.5, weight * 0.65, { tone: (x, y) => tone((x - 0.115 * w) / s, (y - (OLD_Y + 0.045) * h) / s) });
    };
    rough([[-8, 0], [-11, -30], [-6, -56], [9, -57], [13, -26], [10, 0]], () => 0.62, 0.3);
    rough([[-52, 3], [-49, -22], [-52, -46], [-43, -58], [-29, -56], [-25, -30], [-29, 4]], (x) => (x + 44) / 17, 0.14);
    rough([[25, 4], [22, -28], [27, -57], [41, -60], [50, -40], [47, -18], [51, 5]], (x) => (x - 32) / 17, 0.1);
    rough([[-70, -56], [-62, -73], [-34, -79], [-12, -90], [22, -88], [48, -82], [66, -68], [61, -57], [30, -59], [2, -55], [-34, -58]], (x, y) => 0.1 + (y + 76) / 22 + x / 260, 0.05);
  });
  /* a god with antlers */
  place(0.31, OLD_Y + 0.09, (on) => {
    for (const side of [-1, 1]) {
      const beam = new Body(on([[side * 10, -34], [side * 26, -48], [side * 34, -70], [side * 26, -92]]), profile([3.4 * s, 3 * s, 2.4 * s, 0.8 * s]), undefined, 30);
      plate.cover(beam.outline(0, 1, 20));
      plate.contour(beam.outline(0, 1, 20), bold * 0.9, bold * 1.6);
      for (const [u, x, y] of [[0.3, 44, -56], [0.55, 50, -78], [0.78, 42, -98]] as const) {
        const root = beam.at(u, 0);
        const tine = new Body([root, mixPt(root, on([[side * x, y]])[0], 0.5), on([[side * x, y]])[0]], profile([2.4 * s, 1.9 * s, 0.5 * s]), undefined, 14);
        plate.cover(tine.outline(0, 1, 10));
        plate.contour(tine.outline(0, 1, 10), bold * 0.8, bold * 1.5);
      }
    }
    const head = curve(on([[-20, -34], [-22, -14], [-15, 6], [0, 24], [15, 6], [22, -14], [20, -34], [0, -42]]), true, 8);
    plate.form(head, bold, bold * 2);
    plate.hatch(head, 0, 2.5, weight * 0.6, { tone: (px) => 0.1 + (px - 0.31 * w) / (24 * s) });
    for (const side of [-1, 1]) {
      const eye = curve(on([[side * 4, -15], [side * 9, -19], [side * 15, -15], [side * 9, -12]]), true, 5);
      plate.form(eye, bold, bold * 1.3);
    }
    plate.cut(on([[-3, -20], [-4, -4], [0, -2], [4, -4], [3, -20]]), () => bold * 1.1);
    plate.cut(curve(on([[-7, 5], [0, 7], [7, 5]])), () => bold * 1.2);
    for (let hair = -3; hair <= 3; hair += 1) plate.cut(curve(on([[hair * 3, 9 + 2 * Math.abs(hair)], [hair * 2.6, 17], [hair * 1.4, 24 - Math.abs(hair)]])), bold * 0.8);
  });
  /* a sun wheel */
  place(0.485, OLD_Y - 0.005, (on, u) => {
    const [cx, cy] = on([[0, -8]])[0];
    for (const [r, wide] of [[42, 2], [36, 1.1]] as const) plate.form(ellipse(cx, cy, r * u, r * u, 0, 0, TAU, 48).slice(0, -1), bold * wide * 0.7, bold * wide);
    for (let tooth = 0; tooth < 32; tooth += 1) {
      const angle = (tooth / 32) * TAU;
      plate.cut([[cx + Math.cos(angle) * 36.5 * u, cy + Math.sin(angle) * 36.5 * u], [cx + Math.cos(angle) * 41 * u, cy + Math.sin(angle) * 41 * u]], () => weight * 0.8);
    }
    for (let spoke = 0; spoke < 8; spoke += 1) {
      const angle = (spoke / 8) * TAU + 0.14;
      for (const side of [-1, 1]) plate.cut([[cx + Math.cos(angle + side * 0.2) * 9 * u, cy + Math.sin(angle + side * 0.2) * 9 * u], [cx + Math.cos(angle + side * 0.05) * 36 * u, cy + Math.sin(angle + side * 0.05) * 36 * u]], () => bold);
    }
    plate.form(ellipse(cx, cy, 10 * u, 10 * u, 0, 0, TAU, 24).slice(0, -1), bold, bold * 1.7);
    plate.form(ellipse(cx, cy, 4 * u, 4 * u, 0, 0, TAU, 14).slice(0, -1), bold, bold);
  });
  /* a goddess of the islands, with folded arms */
  place(0.665, OLD_Y + 0.105, (on) => {
    const body = curve(on([[0, 4], [-9, 0], [-13, -26], [-15, -42], [-21, -62], [-19, -72], [-7, -76], [-6, -82], [6, -82], [7, -76], [19, -72], [21, -62], [15, -42], [13, -26], [9, 0]]), true, 6);
    plate.form(body, bold, bold * 2);
    plate.hatch(body, 0, 2.5, weight * 0.6, { tone: (px, py) => 0.16 + (px - 0.665 * w + 0.12 * (py - OLD_Y * h)) / (19 * s) });
    const face = curve(on([[0, -80], [-11, -92], [-14, -108], [-8, -118], [8, -118], [14, -108], [11, -92]]), true, 6);
    plate.form(face, bold, bold * 2);
    plate.cut(on([[-2.4, -106], [-3.2, -93], [3.2, -93], [2.4, -106]]), () => bold * 1.2);
    for (const y of [-54, -48, -42]) plate.cut(curve(on([[-15, y - 3], [0, y], [15, y - 3]])), bold * 1.2);
    plate.cut(on([[0, -28], [0, 2]]), () => bold * 1.3);
    plate.cut(on([[-12, -30], [0, -24], [12, -30]]), () => bold);
  }, 0.12);
  /* a painted bull on the wall of a cave */
  place(0.858, OLD_Y + 0.02, (on) => {
    const back = curve(on([[-56, -10], [-42, -34], [-20, -42], [6, -34], [34, -36], [52, -24], [58, 0], [52, 8]]), false, 9);
    const belly = curve(on([[52, 8], [44, 14], [20, 10], [-8, 18], [-30, 12], [-44, 14], [-60, 8], [-64, 0], [-56, -10]]), false, 9);
    const outline = [...back, ...belly.slice(1, -1)];
    plate.form(outline, bold * 1.6, bold * 2.6);
    plate.hatch(outline, 0.9, 3.2, weight * 0.8, { tone: (_, py) => 1.05 + ((py - (OLD_Y + 0.02) * h) / s) / 34 });
    for (const [x, y, a, b] of [[-24, 12, -20, 36], [44, 6, 40, 36], [-36, 10, -40, 35], [52, 2, 56, 34]] as const) {
      const leg = new Body(on([[x, y], [(x + a) / 2 + 2, (y + b) / 2], [a, b]]), profile([8 * s, 4.4 * s, 2.6 * s, 3 * s]), undefined, 16);
      plate.form(leg.outline(0.1, 1, 10), bold * 1.2, bold * 2.2);
    }
    for (const lift of [0, 6]) plate.cut(curve(on([[-54 + lift, -12], [-66 + lift, -22], [-66 + lift * 1.5, -36], [-58 + lift, -42]])), (t) => bold * (2.2 - 1.6 * t));
    plate.cut(curve(on([[58, 0], [66, 12], [64, 30]])), (t) => bold * (1.8 - t));
    plate.cut(ellipse(on([[-50, -4]])[0][0], on([[-50, -4]])[0][1], 1.2 * s, 1.2 * s), () => bold * 1.4);
  });
  return plate;
}

/* ---------- on the hill ---------- */

/** What is left of a temple from the first centuries. The point 0, 0 is the middle of its floor. */
export function temple(k: number, weight: number): Plate {
  const plate = new Plate();
  const on = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [x * k, y * k] as Pt);
  for (const [half, y] of [[62, 0], [56, -5], [50, -10]] as const) {
    const step = dense(on([[-half, y], [-half, y - 5], [half, y - 5], [half, y]]), 10);
    plate.form(step, weight * 0.8, weight * 1.5);
    plate.hatch(step, 0, 2, weight * 0.5, { tone: (x) => 0.1 + x / (half * k) });
  }
  const column = (x: number, tall: number, broken: boolean): void => {
    const top = -15 - tall;
    const head = broken ? [[x + 5.6, top + 6], [x + 1, top + 2], [x - 2, top + 7], [x - 5.6, top]] as Pt[] : [[x + 5.4, top], [x - 5.4, top]] as Pt[];
    const shape = dense(on([[x - 6.6, -15], ...[...head].reverse(), [x + 6.6, -15]]), 6);
    plate.form(shape, weight * 0.9, weight * 1.7);
    for (let flute = 1; flute < (k > 0.6 ? 5 : 3); flute += 1) {
      const u = -1 + (2 * flute) / (k > 0.6 ? 5 : 3);
      plate.cut(on([[x + u * 6.6, -16], [x + u * 5.6, top + (broken ? 9 : 1)]]), () => weight * lerp(0.5, 1, (u + 1) / 2), 'line');
    }
    if (!broken) {
      plate.form(dense(on([[x - 6, top], [x - 8.6, top - 4], [x + 8.6, top - 4], [x + 6, top]]), 4), weight * 0.8, weight * 1.4);
      plate.form(dense(on([[x - 9.4, top - 4], [x - 9.4, top - 7], [x + 9.4, top - 7], [x + 9.4, top - 4]]), 4), weight * 0.8, weight * 1.5);
    }
  };
  column(-38, 56, false);
  column(-13, 56, false);
  column(12, 38, true);
  column(37, 19, true);
  const beam = dense(on([[-49, -78], [-49, -92], [2, -92], [5, -87], [1, -84], [3, -78]]), 6);
  plate.form(beam, weight * 0.9, weight * 1.8);
  plate.cut(on([[-49, -82], [1, -82]]), () => weight * 0.8);
  for (let x = -45; x < -4; x += 8) for (const dx of [0, 2.4]) plate.cut(on([[x + dx, -83], [x + dx, -91]]), () => weight * 0.7);
  /* a fallen drum */
  const drum = ellipse(70 * k, -6 * k, 5 * k, 6.4 * k, 0.1, 0, TAU, 20).slice(0, -1);
  plate.form(dense(on([[70, -12.4], [84, -11], [84, 0.5], [70, 0.4]]), 4), weight * 0.8, weight * 1.6);
  plate.form(drum, weight * 0.8, weight * 1.3);
  return plate;
}

export function cypress(k: number, weight: number, tall: number, seed: number): Plate {
  const plate = new Plate();
  const random = chance(seed);
  const wide = tall * 0.115;
  const shape = curve(([[0, 0], [-0.7, -0.08], [-1, -0.3], [-0.72, -0.62], [-0.2, -0.93], [0, -1.02], [0.24, -0.93], [0.78, -0.62], [1, -0.3], [0.7, -0.08]] as const).map(([x, y]) => [x * wide * k, y * tall * k] as Pt), true, 6);
  plate.cover(shape);
  for (let leaf = 0; leaf < (k > 0.6 ? 70 : 36); leaf += 1) {
    const t = random() ** 0.8;
    const reach = wide * k * Math.sin(Math.PI * clamp(0.12 + 0.86 * (1 - t))) ** 0.7;
    const u = random() * 2 - 1;
    const x = u * reach;
    const y = -lerp(0.04, 0.94, t) * tall * k;
    const long = lerp(5, 11, random()) * k;
    plate.cut(curve([[x, y], [x * 0.94 + 0.6, y - long * 0.6], [x * 0.8, y - long]]), weight * lerp(0.6, 1.4, clamp((u + 1) / 2)));
  }
  plate.contour(shape, weight * 0.4, weight * 1.4);
  return plate;
}

/** A bare old tree: each branch parts into two until the twigs are thin. */
export function oak(k: number, weight: number, tall: number, seed: number): Plate {
  const plate = new Plate();
  const random = chance(seed);
  const grow = (from: Pt, way: number, long: number, thick: number, depth: number): void => {
    const to: Pt = [from[0] + Math.cos(way) * long, from[1] + Math.sin(way) * long];
    const bend = (random() - 0.5) * long * 0.36;
    const line = curve([from, [(from[0] + to[0]) / 2 - Math.sin(way) * bend, (from[1] + to[1]) / 2 + Math.cos(way) * bend], to], false, 6);
    if (thick > 2.4) {
      const body = new Body(line, (t) => lerp(thick, thick * 0.66, t) / 2, undefined, 12);
      const outline = body.outline(0, 1, 10);
      plate.cover(outline);
      plate.round(body, 2.4, weight * 0.55, { lift: 0.1 });
      plate.rails(body, 0, 1, weight * 0.8, weight * 1.6);
    } else plate.cut(line, () => Math.max(weight * 0.6, thick * 0.8));
    if (depth <= 0) return;
    const parts = depth > 3 ? 2 : random() < 0.35 ? 3 : 2;
    for (let part = 0; part < parts; part += 1) grow(to, way + lerp(-0.62, 0.62, (part + random() * 0.6) / (parts - 0.4)), long * lerp(0.66, 0.84, random()), thick * 0.62, depth - 1);
  };
  grow([0, 0], -Math.PI / 2 + 0.05, tall * k * 0.3, tall * k * 0.085, k > 0.6 ? 6 : 5);
  return plate;
}

/** The night sky as ruled lines that leave the church free, and thin toward the horizon. */
export function sky(frame: Frame): Plate {
  const { width: w, height: h, weight, narrow, k } = frame;
  const plate = new Plate();
  const random = chance(23);
  const rows = narrow ? 34 : 58;
  for (let row = 0; row < rows; row += 1) {
    const t = row / rows;
    const y = (0.004 + 0.72 * t ** 1.12) * h;
    const phase = random() * 0.5;
    plate.broken(120, (s) => {
      const u = lerp(-0.12, 1.02, s);
      const v = y / h;
      /* long clouds: bands in which the lines stop */
      const cloud = 1.1 * Math.sin(u * 4.2 + v * 34 + phase) * Math.sin(u * 2.6 - v * 9 + 1) + 0.5 * Math.sin(u * 9 - v * 47 + 2);
      const church = ((u - 0.41) / 0.27) ** 2 + ((v - 0.34) / 0.36) ** 2;
      return [[u * w, y + Math.sin(u * 9 + row) * 0.7], v > surfaceAt(frame, u * w) / h - 0.006 ? -1 : 0.66 - 0.6 * t - 0.42 * cloud - 0.8 * Math.max(0, 1 - church)];
    }, weight * 0.72, row % 2 ? 'shade' : 'line');
  }
  /* far hills behind the valley */
  for (const [base, tall, wide] of [[0.66, 0.05, 1.3], [0.71, 0.035, 0.9]] as const) {
    const ridge = across(0.6 * w, 1.04 * w, 60, (x) => (base - tall * Math.sin(x / w * 11 * wide + base * 20) - 0.012 * Math.sin(x / w * 43 * wide)) * h);
    plate.cover([...ridge, [1.04 * w, 0.8 * h], [0.6 * w, 0.8 * h]]);
    plate.cut(ridge, () => weight * 1.2);
    for (let index = 0; index < ridge.length; index += 1) {
      const [x, y] = ridge[index];
      const long = lerp(6, 22, random()) * k;
      if (index % 2) plate.cut([[x, y + 1], [x + long * 0.36, y + long * 0.6], [x + long * 0.6, y + long]], weight * 0.8, 'shade');
    }
  }
  return plate;
}

/* ---------- roots ---------- */

export interface Root {
  foot: Pt;
  cut: Pt;
  thick: number;
  hold: number;
  above: Plate;
  below: Plate;
}

/** Four buttresses put down roots. The two inner roots part around the vault. */
const ROOTS: readonly { way: readonly Pt[]; thick: number; hold: number; forks: readonly (readonly [number, ...Pt[]])[] }[] = [
  {
    way: [[0.272, HILL], [0.274, 0.489], [0.294, 0.523], [0.287, 0.555], [0.26, 0.586], [0.224, 0.637], [0.247, 0.706], [0.249, 0.753], [0.267, 0.812], [0.265, 0.86]],
    thick: 14, hold: 11,
    forks: [
      [1, [0.25, 0.512], [0.21, 0.52], [0.188, 0.552], [0.156, 0.565]],
      [3, [0.289, 0.572], [0.276, 0.591]],
      [5, [0.199, 0.647], [0.181, 0.671], [0.153, 0.674]],
      [6, [0.23, 0.721], [0.223, 0.75]],
      [7, [0.272, 0.772], [0.278, 0.815], [0.291, 0.851]],
    ],
  },
  {
    way: [[0.371, HILL], [0.365, 0.505], [0.338, 0.535], [0.33, 0.573], [0.305, 0.624], [0.288, 0.641], [0.29, 0.692], [0.279, 0.74], [0.291, 0.79], [0.286, 0.858]],
    thick: 16, hold: 10,
    forks: [
      [1, [0.344, 0.502], [0.326, 0.518], [0.321, 0.544]],
      [2, [0.356, 0.562], [0.385, 0.569], [0.396, 0.588]],
      [4, [0.325, 0.638], [0.322, 0.66], [0.311, 0.7], [0.312, 0.721]],
      [5, [0.268, 0.66], [0.259, 0.698], [0.246, 0.709]],
      [7, [0.269, 0.766], [0.269, 0.793]],
    ],
  },
  {
    way: [[0.516, HILL], [0.52, 0.5], [0.551, 0.538], [0.562, 0.573], [0.597, 0.624], [0.626, 0.655], [0.645, 0.706], [0.644, 0.756], [0.655, 0.789], [0.648, 0.857]],
    thick: 15, hold: 15,
    forks: [
      [1, [0.503, 0.532], [0.47, 0.547], [0.442, 0.572]],
      [2, [0.563, 0.536], [0.582, 0.557], [0.604, 0.566]],
      [4, [0.591, 0.639], [0.611, 0.669], [0.62, 0.702]],
      [5, [0.647, 0.656], [0.662, 0.681]],
      [7, [0.668, 0.78], [0.678, 0.811], [0.675, 0.858]],
    ],
  },
  {
    way: [[0.597, HILL], [0.596, 0.506], [0.617, 0.539], [0.619, 0.584], [0.642, 0.616], [0.663, 0.632], [0.678, 0.704], [0.7, 0.757], [0.701, 0.804], [0.717, 0.855]],
    thick: 12, hold: 9,
    forks: [
      [1, [0.619, 0.51], [0.633, 0.535], [0.655, 0.56]],
      [4, [0.637, 0.637], [0.64, 0.65]],
      [6, [0.666, 0.735], [0.669, 0.754]],
      [7, [0.724, 0.779], [0.735, 0.827], [0.751, 0.85]],
      [8, [0.695, 0.824], [0.69, 0.851]],
    ],
  },
];

export function rootsOf(frame: Frame): Root[] {
  const { width: w, height: h, weight, k } = frame;
  const random = chance(52);
  const at = ([x, y]: Pt): Pt => [x * w, y * h];
  return ROOTS.map(({ way, thick, hold, forks }) => {
    const points = way.map(at);
    /* Keep the foot on the same pier even when the church is narrower in a wide frame. */
    points[0] = [0.425 * w + (way[0][0] - 0.425) * 868 * k, HILL * h];
    const above = new Plate();
    const below = new Plate();
    const girth = profile([0.95, 0.47, 0.39, 0.3, 0.23, 0.19, 0.12, 0.065, 0.018]);
    const grain = random() * TAU;
    const root = new Body(points, (u) => girth(u) * thick * k * (1 + 0.1 * Math.sin(55 * u + grain)));
    let from = 0;
    let to = 1;
    for (let i = 0; i < 14; i += 1) {
      const u = (from + to) / 2;
      const [x, y] = root.at(u, 0);
      if (y < crackAt(frame, x)) from = u;
      else to = u;
    }
    const cut = root.at(to, 0);

    /* Lateral roots split into finer rootlets, with a white lip along the thicker forks. */
    for (const [joint, ...tips] of forks) {
      const start = points[joint];
      const plate = start[1] < cut[1] ? above : below;
      const wide = thick * k * lerp(0.66, 0.12, joint / way.length);
      const branch = new Body([start, ...tips.map(at)], (u) => 0.5 * wide * (1 - u), undefined, 22);
      plate.cover([...branch.edge(-1.35), ...branch.edge(1.35).reverse()]);
      for (const side of [-1, 1]) plate.cut(branch.edge(side), (t) => weight * lerp(1.85, 0.55, t));
      for (let i = 0; i < tips.length; i += 1) {
        const u = (i + 0.35) / tips.length;
        const side = i % 2 ? 1 : -1;
        const a = branch.at(u, side);
        const b = branch.at(u + 0.14, side * 2.5);
        const length = k * lerp(11, 19, random());
        const tip: Pt = [b[0] + side * length, Math.min(b[1] + length * 0.55, plate === above ? cut[1] : RIVER * h)];
        plate.cut(curve([a, b, tip]), (t) => weight * (1.48 - t * 1.3));
        if (i && tips.length > 2) plate.cut([b, [b[0] + side * length * 0.25, tip[1]]], (t) => weight * (1.1 - t));
      }
    }
    /* Both pieces use the same taper and grain, meeting exactly along the fault. */
    for (const [plate, a, b] of [[above, 0, to], [below, to, 1]] as const) {
      plate.cover([...root.edge(-1.2, a, b), ...root.edge(1.2, a, b).reverse()]);
      for (const side of [-1, 1]) {
        plate.cut(root.edge(side, a, b), (t) => weight * lerp(side === 1 ? 2.2 : 1.5, 0.65, lerp(a, b, t)));
      }
      plate.cut(root.edge(0.5, a, b), (t) => weight * lerp(1.5, 0.18, lerp(a, b, t)), 'shade');
    }
    /* The strands spread as they meet the flat base of the church. */
    for (const side of [-1, 1]) {
      for (const v of [0.22, 0.65]) {
        const end = to * lerp(0.48, 0.92, random());
        above.cut(curve([root.at(0, side * v), root.at(end * 0.4, side * v * 0.52), root.at(end, side * 0.76)]), (t) => weight * (1.2 - t), 'shade');
      }
    }
    return { foot: points[0], cut, thick: 2 * root.width(to, 1), hold: hold * k, above, below };
  });
}
