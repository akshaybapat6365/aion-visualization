/*
 * The great ship under full sail, the small boat and the magnet. The ship lies
 * with its bow to the right; the point 0, 0 is the waterline under its main mast.
 */

import { BLACK, GRAY, INK, SOFT, Sketch, between, chance, curve, even, hatch, mix, reversed, trace } from './ink';
import type { Dot, Ink, Line } from './ink';

/** A sail that the wind from the left fills: both sides swing to the right, the foot lifts. */
function sail(ink: Ink, x: number, top: number, foot: number, wideTop: number, wideFoot: number, belly: number, coarse: number): void {
  const high = foot - top;
  const left = even(curve([[x - wideTop, top + 1.5], [x - (wideTop + wideFoot) / 2 + belly * 0.72, top + high * 0.5], [x - wideFoot, foot]], 10), 18);
  const right = even(curve([[x + wideTop, top - 2.5], [x + (wideTop + wideFoot) / 2 + belly, top + high * 0.46], [x + wideFoot + belly * 0.1, foot - 3]], 10), 18);
  const hem = curve([[left[36], left[37]], [x - wideFoot * 0.3 + belly * 0.42, foot - high * 0.13], [x + wideFoot * 0.45 + belly * 0.4, foot - high * 0.14], [right[36], right[37]]], 8);
  const form = [...left, ...hem, ...reversed(right)];
  ink.area(form, BLACK, 1);
  ink.inside(form, () => {
    /* cloths: seams that follow the belly, closer in the shadow near the left edge */
    const seams = Math.max(6, Math.round((wideFoot * 2) / (3 * coarse)));
    for (let i = 1; i < seams; i += 1) {
      const k = Math.pow(i / seams, 1.18);
      ink.line(between(left, right, k), i % 4 === 0 ? 1.05 : 0.65, INK, i % 4 === 0 ? 0.95 : mix(0.85, 0.5, k), 'none');
    }
    for (const [share, from] of [[0.2, 0], [0.32, 0]] as const) {
      const row = trace(14, (k) => {
        const a = between(left, right, k);
        const index = Math.round(share * 18);
        return [a[2 * index], a[2 * index + 1] + Math.sin(k * Math.PI) * 2.5];
      }, from, 1);
      if (share < 0.3 || coarse < 1.5) ink.line(row, 0.8, SOFT, 0.9, 'none');
    }
    /* deep shade at the foot of the belly */
    for (let i = 0; i < (coarse > 1.5 ? 2 : 5); i += 1) {
      ink.line(hem.map((value, index) => (index % 2 ? value - 2.4 * coarse * (i + 1) : value)), 0.7, INK, 0.75 - i * 0.1, 'both');
    }
  });
  ink.line(left, 1, INK, 1, 'none');
  ink.line(hem, 1.2, INK, 1, 'none');
  ink.line(right, 1.9, INK, 1, 'both');
  ink.line(right, 1, INK, 1, 'none');
  /* yard */
  ink.line([x - wideTop - 5, top + 2, x, top - 0.6, x + wideTop + 5, top - 3.2], 3.2, INK, 1, 'both');
}

function mast(ink: Ink, x: number, foot: number, top: number, wide: number): void {
  ink.area([x - wide, foot, x - wide * 0.35, top, x + wide * 0.35, top, x + wide, foot], BLACK, 1);
  ink.line([x - wide, foot, x - wide * 0.35, top], 0.8, INK, 1, 'none');
  ink.line([x + wide, foot, x + wide * 0.35, top], 1.4, INK, 1, 'none');
}

function shrouds(ink: Ink, x: number, top: number, foot: number, from: number, to: number, count: number, coarse: number): void {
  const lines: Line[] = [];
  for (let i = 0; i < count; i += 1) lines.push([x, top, mix(from, to, i / (count - 1)), foot]);
  for (const line of lines) ink.line(line, 0.7, SOFT, 0.95, 'none');
  for (let t = 0.24; t < 1; t += (6.5 * coarse) / (foot - top)) {
    const a = lines[0];
    const b = lines[count - 1];
    ink.line([mix(a[0], a[2], t), mix(a[1], a[3], t), mix(b[0], b[2], t), mix(b[1], b[3], t)], 0.5, SOFT, 0.85, 'none');
  }
}

/** The rudder lies between the stern post and its free edge, both drawn from the foot up. */
const POST: readonly Dot[] = [[-95, 29], [-97, 6], [-103, -13]];
const FREE_EDGE: readonly Dot[] = [[-120, 29], [-117, 6], [-110, -13]];
/** The remora grips the foot of the rudder. */
export const RUDDER_CONTACT: Dot = [-111, 29];

export function makeShip(coarse: number): Sketch {
  const ink = new Sketch();
  const fine = coarse < 1.5;

  /* hull: the run of the deck, the stem, the keel and the stern */
  const deck = curve([[-118, -66], [-96, -60], [-76, -55]], 6);
  const decks: Dot[] = [[-76, -55], [-74, -45], [-38, -38], [-36, -31], [0, -27], [44, -29], [46, -39], [84, -45], [99, -47]];
  const stem = curve([[99, -47], [103, -34], [101, -16], [92, 4], [76, 20], [58, 27]], 6);
  const keel = curve([[58, 27], [0, 29], [-70, 29], [-93, 26]], 6);
  const stern = curve([[-93, 26], [-96, 6], [-102, -10], [-112, -26], [-119, -46], [-118, -66]], 6);
  const hull = [...deck, ...decks.flat(), ...stem, ...keel, ...stern];

  /* bowsprit and beak */
  ink.line([92, -44, 132, -62, 168, -80], 3.4, INK, 1, 'none');
  ink.line([92, -44, 132, -62, 168, -80], 1.4, BLACK, 1, 'none');
  const beak = curve([[100, -44], [116, -44], [131, -50], [126, -40], [112, -31], [101, -24]], 6);
  ink.area(beak, BLACK, 1);
  ink.line(beak, 1.1, INK, 1, 'none');
  for (const y of [-38, -33]) ink.line([101, y, 113, y - 1, 124, y - 6], 0.7, INK, 0.9, 'none');

  /* rigging behind the sails */
  const stay = (points: Line): void => ink.line(points, 0.65, SOFT, 0.9, 'none');
  stay([60, -188, 118, -124, 166, -80]);
  stay([60, -150, 104, -104, 140, -67]);
  stay([0, -214, 32, -120, 56, -46]);
  stay([-64, -152, -34, -92, -8, -32]);
  stay([-64, -152, -92, -108, -116, -66]);
  mast(ink, 60, -40, -190, 3);
  mast(ink, 0, -28, -216, 3.4);
  mast(ink, -64, -48, -154, 2.6);
  shrouds(ink, 60, -132, -38, 32, 50, 4, coarse);
  shrouds(ink, 0, -150, -30, -34, -10, 5, coarse);
  shrouds(ink, -64, -118, -50, -92, -74, 4, coarse);

  /* lateen sail on the last mast */
  const lateen = curve([[-103, -76], [-78, -104], [-40, -140]], 8);
  const leech = curve([[-40, -140], [-36, -98], [-50, -66]], 8);
  const footLine = curve([[-50, -66], [-74, -72], [-103, -76]], 8);
  const lateenForm = [...lateen, ...leech, ...footLine];
  ink.area(lateenForm, BLACK, 1);
  ink.inside(lateenForm, () => {
    const a = even(lateen, 14);
    const b = even(reversed(footLine), 14);
    for (let i = 1; i < 14; i += fine ? 0.5 : 1) {
      const k = Math.min(13, Math.floor(i));
      const rest = i - k;
      const p = [mix(a[2 * k], a[2 * k + 2], rest), mix(a[2 * k + 1], a[2 * k + 3], rest), mix(b[2 * k], b[2 * k + 2], rest), mix(b[2 * k + 1], b[2 * k + 3], rest)];
      ink.line([p[0], p[1], (p[0] + p[2]) / 2 + 5, (p[1] + p[3]) / 2, p[2], p[3]], 0.65, INK, 0.8, 'none');
    }
  });
  ink.line(lateen, 2.6, INK, 1, 'both');
  ink.line(leech, 1.6, INK, 1, 'none');
  ink.line(footLine, 1, INK, 1, 'none');

  /* square sails, from the back to the front */
  sail(ink, 0, -192, -164, 17, 26, 9, coarse);
  sail(ink, 0, -160, -112, 27, 42, 15, coarse);
  sail(ink, 0, -107, -48, 42, 47, 18, coarse);
  sail(ink, 60, -168, -142, 14, 22, 8, coarse);
  sail(ink, 60, -138, -98, 23, 34, 13, coarse);
  sail(ink, 60, -93, -53, 34, 37, 15, coarse);
  sail(ink, 143, -66, -40, 14, 17, 7, coarse);

  /* pennants: the wind blows hard towards the bow */
  for (const [x, y, long] of [[0, -216, 52], [60, -190, 42], [-64, -154, 36]] as const) {
    const upper = trace(14, (t) => [x + long * t, y + Math.sin(t * 7.5) * 3.2 * t - 1 + 2 * t], 0, 1);
    const lower = trace(14, (t) => [x + long * t, y + 7 * (1 - t) + Math.sin(t * 7.5) * 3.2 * t + 2 * t], 0, 1);
    ink.area([...upper, ...reversed(lower)], BLACK, 1);
    ink.line(upper, 1, INK, 1, 'none');
    ink.line(lower, 1, INK, 1, 'none');
    ink.line(between(upper, lower, 0.5), 0.7, INK, 0.8, 'both');
  }

  ink.area(hull, BLACK, 1);
  ink.inside(hull, () => {
    /* planks run with the sweep of the deck; closer together under the wales */
    const top = even(curve([[-120, -52], [-70, -38], [0, -27], [60, -30], [104, -42]], 8), 24);
    const low = even(curve([[-100, 28], [-60, 31], [0, 31], [60, 30], [100, 24]], 8), 24);
    const planks = Math.round(17 / Math.sqrt(coarse));
    for (let i = 0; i <= planks; i += 1) {
      const k = i / planks;
      const under = k > 0.5;
      ink.line(between(top, low, k), i % 5 === 1 ? 1.7 : mix(0.6, 1, k), under ? GRAY : INK, under ? 0.8 : 0.85, 'none');
    }
    /* upright strokes in the shadow of the quarters */
    hatch(ink, [-122, -64, -76, -40], 1.45, 3.4 * coarse, 0.7, INK, 0.75);
    hatch(ink, [46, -46, 100, -32], 1.5, 3.4 * coarse, 0.7, INK, 0.7);
  });
  /* gun ports */
  for (let x = -66; x <= 78; x += 18) {
    const y = mix(-18, -14, Math.sin(((x + 66) / 144) * Math.PI)) - (x > 50 ? 3 : 0) - (x < -50 ? 3 : 0);
    const port = [x - 3.4, y - 3.4, x + 3.4, y - 3.4, x + 3.4, y + 3.4, x - 3.4, y + 3.4, x - 3.4, y - 3.4];
    ink.area(port, BLACK, 1);
    ink.line(port, 1, INK, 1, 'none');
  }
  /* windows and lantern of the stern */
  for (const [x, y] of [[-110, -49], [-100, -46], [-90, -44]] as const) {
    const pane = [x - 3, y - 4, x + 3, y - 3.2, x + 3, y + 3.6, x - 2.6, y + 3, x - 3, y - 4];
    ink.area(pane, BLACK, 1);
    ink.line(pane, 0.9, INK, 1, 'none');
  }
  ink.line([-118, -66, -122, -78], 1.2, INK, 1, 'none');
  ink.area([-126, -79, -118, -79, -119, -88, -125, -88], INK, 0.95);
  ink.line([...deck, ...decks.flat()], 1.3, INK, 1, 'none');
  ink.line(stem, 2.4, INK, 1, 'both');
  ink.line(stem, 1.1, INK, 1, 'none');
  ink.line(keel, 1.6, GRAY, 0.95, 'none');
  ink.line(stern, 1.4, INK, 1, 'none');
  /* rail posts */
  for (let x = -30; x < 42; x += 6 * coarse) ink.line([x, -30, x, -34], 0.7, INK, 0.9, 'none');
  ink.line([-34, -36, 0, -33, 43, -35], 0.9, INK, 1, 'none');
  /* rudder: a broad blade of upright planks under iron straps, brighter than the hull under water */
  const post = even(curve(POST, 6), 12);
  const free = even(curve(FREE_EDGE, 6), 12);
  const rudder = [...post, ...reversed(free)];
  ink.area(rudder, BLACK, 1);
  if (fine) {
    ink.inside(rudder, () => {
      for (const plank of [5, 10, 15, 20]) ink.line(post.map((value, index) => (index % 2 ? value : value - plank)), 0.6, INK, 0.7, 'none');
    });
  }
  for (const i of fine ? [3, 7] : [5]) ink.line([post[2 * i], post[2 * i + 1], free[2 * i], free[2 * i + 1]], fine ? 1.8 : 1.2, INK, 1, 'none');
  ink.line([...rudder, rudder[0], rudder[1]], 1.5, INK, 1, 'none');
  return ink;
}

/** A small clinker boat. 0, 0 is the waterline in its middle. */
export function makeBoat(coarse: number): Sketch {
  const ink = new Sketch();
  const rail = even(curve([[-56, -20], [-30, -11], [6, -9], [38, -13], [58, -24]], 8), 24);
  const bottom = even(curve([[-50, -4], [-34, 7], [0, 10], [32, 7], [50, -6]], 8), 24);
  const form = [...rail, ...reversed(bottom)];
  ink.area(form, BLACK, 1);
  ink.inside(form, () => {
    for (let i = 1; i < 5; i += 1) ink.line(between(rail, bottom, i / 5), i % 2 ? 1.1 : 0.7, INK, 0.9, 'none');
    hatch(ink, [10, -26, 60, 12], 1.9, 3.6 * coarse, 0.6, INK, 0.6);
  });
  ink.line(rail, 2.2, INK, 1, 'none');
  ink.line(bottom, 1.5, INK, 1, 'none');
  ink.line([-56, -20, -50, -4], 1.5, INK, 1, 'none');
  ink.line([58, -24, 50, -6], 1.5, INK, 1, 'none');
  return ink;
}

/** A horseshoe magnet that hangs from its bow, with its poles down. Size is its height. */
export function makeMagnet(size: number, coarse: number, color: string): Sketch {
  const ink = new Sketch();
  const wide = size * 0.42;
  const thick = size * 0.24;
  const shape = (inset: number): Line => trace(20, (t) => {
    const r = wide - inset;
    if (t < 0.25) return [-r, mix(size, size * 0.42, t / 0.25)];
    if (t > 0.75) return [r, mix(size * 0.42, size, (t - 0.75) / 0.25)];
    const a = Math.PI * (1 - (t - 0.25) / 0.5);
    return [Math.cos(a) * r, size * 0.42 - Math.sin(a) * r];
  });
  const outer = shape(0);
  const inner = shape(thick);
  const form = [...outer, ...reversed(inner)];
  ink.area(form, BLACK, 1);
  ink.inside(form, () => hatch(ink, [-wide, 0, wide, size], 0.6, 2.6 * coarse, 0.8, color, 0.85));
  for (const side of [-1, 1]) {
    const pole = [side * wide, size, side * wide, size * 0.76, side * (wide - thick), size * 0.76, side * (wide - thick), size];
    ink.area(pole, color, 1);
  }
  ink.line([...form, form[0], form[1]], 1.3, color, 1, 'none');
  return ink;
}

/** A plow, seen from the side, that is drawn to the right. 0, 0 is the point where its share enters the water. */
export function makePlow(coarse: number, color: string): Sketch {
  const ink = new Sketch();
  const next = chance(9);
  const timber = (spine: readonly Dot[], wide: number, from = 1, to = 1): void => {
    const line = even(curve(spine, 8), 18);
    const a: Line = [];
    const b: Line = [];
    for (let i = 0; i <= 18; i += 1) {
      const p = Math.max(0, i - 1);
      const n = Math.min(18, i + 1);
      const dx = line[2 * n] - line[2 * p];
      const dy = line[2 * n + 1] - line[2 * p + 1];
      const size = Math.hypot(dx, dy) || 1;
      const half = (wide / 2) * mix(from, to, i / 18);
      a.push(line[2 * i] + (dy / size) * half, line[2 * i + 1] - (dx / size) * half);
      b.push(line[2 * i] - (dy / size) * half, line[2 * i + 1] + (dx / size) * half);
    }
    const form = [...a, ...reversed(b)];
    ink.area(form, BLACK, 1);
    for (let k = 0.24; k < 1; k += (3 * coarse) / wide) {
      const start = next() * 0.3;
      ink.line(between(a, b, k).slice(2 * Math.round(start * 18)), 0.65, color, 0.8, 'both');
    }
    ink.line(a, 1.1, color, 1, 'none');
    ink.line(b, 1.9, color, 1, 'none');
    ink.line([a[0], a[1], b[0], b[1]], 1.1, color, 1, 'none');
    ink.line([a[36], a[37], b[36], b[37]], 1.1, color, 1, 'none');
  };
  timber([[-58, -4], [-92, -46], [-132, -74]], 7, 1.1, 0.8);
  timber([[-46, -28], [-10, -43], [44, -50], [106, -58]], 10, 1.1, 0.8);
  timber([[-16, -44], [-22, -18], [-26, 0]], 9);
  timber([[-48, 0], [-86, -36], [-120, -56]], 7.5, 1.1, 0.8);
  timber([[-62, 2], [-30, 3], [0, 4]], 9, 1, 0.9);
  /* the board that turns the furrow, and the share */
  const board = curve([[2, 6], [-24, -16], [-58, -26], [-74, -14], [-62, 6]], 8);
  const form = [...board, 2, 6];
  ink.area(form, BLACK, 1);
  ink.inside(form, () => {
    for (let i = 0; i < 26 / coarse; i += 1) {
      const x = 4 - i * 3.2 * coarse;
      ink.line(curve([[x, 10], [x - 10, -10], [x - 26, -30]], 5), mix(0.7, 1.3, i / (26 / coarse)), color, 0.9, 'none');
    }
  });
  ink.line(form, 1.6, color, 1, 'none');
  const share = [-6, -8, 26, 9, -10, 9];
  ink.area(share, BLACK, 1);
  ink.inside(share, () => hatch(ink, [-10, -8, 26, 10], 0.35, 2.4 * coarse, 0.8, color, 0.95));
  ink.line([...share, -6, -8], 1.5, color, 1, 'none');
  ink.line([22, -44, 18, 5], 2.6, color, 1, 'none');
  return ink;
}
