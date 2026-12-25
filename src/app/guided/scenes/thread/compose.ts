/*
 * Where everything stands in each of the six pictures: the measures of the
 * frame, the people, and the course of the threads. All in the pixels of the
 * picture, so that a scene of any size is laid out by the same rules.
 */

import { chance, clamp, curve, dense, lerp, resample } from './engrave';
import type { Pt } from './engrave';
import type { Room } from './land';
import type { PoseName } from './people';
import { figure, detour, run, shareOf, weave } from './strand';
import type { Line, Strand } from './strand';
import { FINGERS, HALF_LOCKET, SPINDLE, SPINNER_HEADS } from './things';

export interface Frame extends Room {
  /** Height of a grown person, and the size of a head of the large gold figures, of the one laid on a woman and of the nets. */
  person: number;
  gold: number;
  copy: number;
  net: number;
  /** Width of the thread. */
  thread: number;
  /** The spinner: middle of her seat, the floor, one of her heads, her fingers and the top of the spindle. */
  seat: number;
  floor: number;
  spin: number;
  fingers: Pt;
  hang: Pt;
}

export function frameOf(width: number, height: number): Frame {
  const narrow = width < 560;
  const weight = narrow ? 0.72 : width < 760 ? 0.9 : 1.05;
  const spin = (0.25 * height) / SPINNER_HEADS;
  const seat = (narrow ? 0.63 : 0.575) * width;
  const floor = 0.985 * height;
  return {
    width, height, narrow, weight,
    ground: 0.665 * height,
    person: 0.385 * height,
    gold: (0.56 * height) / 7.6,
    copy: (0.47 * height) / 7.6,
    net: (0.505 * height) / 7.6,
    thread: clamp(0.0033 * height, 1.25, 2.3),
    seat, floor, spin,
    /* she looks to the left */
    fingers: [seat - FINGERS[0] * spin, floor + FINGERS[1] * spin],
    hang: [seat - SPINDLE[0] * spin, floor + SPINDLE[1] * spin],
  };
}

/* ---------- the people ---------- */

export type Role = 'son' | 'man' | 'mother' | 'girl' | 'lady' | 'father';
export const ROLES: readonly Role[] = ['father', 'lady', 'girl', 'mother', 'man', 'son'];

export interface Stand {
  x: number;
  /** Share of the full height. */
  size: number;
  /** 0 is gray, 1 is ivory. */
  tone: number;
  shown: 0 | 1;
  pose: PoseName;
  /** How the head is bent; below zero it looks up. */
  turn: number;
}

/** Place of the two people who hold their threads, as a share of the width from each side. */
const HELD = 0.09;

/** Size of the people in the last picture, where the square holds four. */
const SMALL = 0.82;

/** The three women of the second picture, from the nearest to the farthest. */
export const CARRIERS = ['mother', 'girl', 'lady'] as const;
export const CARRIER_PLACES = [0.53, 0.703, 0.88] as const;
/** Leave room on the left for the names in the robe. */
export const innerX = (frame: Frame): number => frame.width * (frame.width >= 700 ? 0.175 : 0.164);

const LOOK_UP = [-0.38, -0.2, -0.02] as const;

export function cast(frame: Frame, step: number, choice: number): Record<Role, Stand> {
  const { width: w } = frame;
  const corner = square(frame);
  const he = [0.27, 0.335, 0.37, 0.275, HELD, corner.he / w][step] * w;
  const she = [0.88, 0.88, 0.604, 0.725, 1 - HELD, corner.she / w][step] * w;
  const pose: PoseName = (['reach', 'calm', 'calm', 'point', 'hold', 'hold'] as const)[step];
  const small = step === 5 ? SMALL : 1;
  /* the woman under the gold image is not seen */
  const veiled = (index: number): number => (step === 1 && choice === index ? 0 : 1);
  const tone = step === 3 ? 0 : 1;
  return {
    son: { x: he, size: small, tone, shown: step < 2 ? 1 : 0, pose, turn: step === 1 ? LOOK_UP[choice] : -0.3 },
    man: { x: he, size: small, tone, shown: step < 2 ? 0 : 1, pose, turn: step === 4 ? -0.12 : 0 },
    mother: { x: (step === 0 ? 0.845 : CARRIER_PLACES[0]) * w, size: 1, tone: veiled(0), shown: step < 2 ? 1 : 0, pose: 'calm', turn: 0 },
    girl: { x: CARRIER_PLACES[1] * w, size: 1, tone: veiled(1), shown: step === 1 ? 1 : 0, pose: 'calm', turn: 0 },
    lady: { x: she, size: small, tone: Math.min(tone, veiled(2)), shown: step > 0 ? 1 : 0, pose: step < 2 ? 'calm' : pose, turn: step === 4 ? 0.12 : 0 },
    father: { x: 0.918 * w, size: 0.74, tone: 0.79, shown: step === 2 ? 1 : 0, pose: 'calm', turn: 0 },
  };
}

/* ---------- the threads ---------- */

/** Places in a long strand and in a short one. */
export const LONG = 1800;
export const SHORT = 420;

export interface Threads {
  /** The thread of the man and that of the woman. */
  his: Strand;
  hers: Strand | null;
  /** The thread of the pictured father in the locket. */
  lead: readonly (Strand | null)[];
  /** Share of his thread after which the visitor's choice changes it. */
  fixed: number;
}

/** From the spindle through the hand of the spinner and through the ground to a place on the surface. */
function rise(frame: Frame, x: number, end: Pt = [x, frame.ground + 2]): Line {
  const { height: h, fingers: [fx, fy], hang } = frame;
  const at = (k: number, y: number): Pt => [lerp(fx, x, k), y * h];
  return run(resample(curve([hang, [lerp(hang[0], fx, 0.6), lerp(hang[1], fy, 0.6)], [fx, fy], at(0.3, 0.812), at(0.62, 0.782), at(0.86, 0.738), at(0.97, 0.694), end]), 90));
}

const smoothRun = (points: readonly Pt[], count: number): Line => run(resample(curve(points), count));

/** The way of the thread over a head and down to the crown of the figure on somebody else. */
function over(frame: Frame, from: Pt, x: number, size: number, way: 1 | -1, crown: Pt, count = 110): Line {
  const { ground, height: h } = frame;
  const top = Math.max(0.03 * h, ground - (frame.narrow ? 9.18 : 8.75) * size);
  const start: Pt[] = [from];
  const end: Pt = [x + way * crown[0] * size, ground + crown[1] * size];
  return smoothRun([...start, [lerp(from[0], x, 0.3), Math.min(from[1], lerp(from[1], top, 0.7))], [lerp(from[0], x, 0.66), lerp(from[1], top, 0.98)], [x - way * 0.35 * size, top], [x + way * 0.5 * size, lerp(top, end[1], 0.35)], end], count);
}

const ANIMA_CROWN: Pt = [0.3, -7.9];

/** Zigzag out of a raised hand to the tangle in the middle and back. */
function jagged(from: Pt, to: Pt, r: number, seed: number): Pt[] {
  const random = chance(seed);
  const way = Math.sign(to[0] - from[0]);
  const teeth = (flip: number, count: number): Pt[] => Array.from({ length: count }, (_, index) => {
    const k = (index + 0.7) / count;
    const side = (index % 2 ? 1 : -1) * flip;
    return [lerp(from[0], to[0], k * 0.94), lerp(from[1], to[1], k) + side * r * (0.32 + 0.5 * k) * (0.8 + 0.4 * random())] as Pt;
  });
  /* spikes round the middle, which catch in those of the other thread */
  const star = Array.from({ length: 11 }, (_, index) => {
    const angle = (index * 2.36 + seed) % (Math.PI * 2);
    const far = r * (0.62 + 0.72 * random());
    return [to[0] + way * r * 0.12 + Math.cos(angle) * far * 1.25, to[1] + Math.sin(angle) * far] as Pt;
  });
  return dense([from, ...teeth(1, 7), ...star, ...teeth(-1, 6).reverse(), from], 7).slice(0, -7);
}

/** Middle of the tangle between the two gold figures. */
export const tangle = (frame: Frame): Pt => [0.5 * frame.width, 0.115 * frame.height];

/** The locket with the two fathers, on his side of the cave: its middle and the half axes of one half. */
export const locketAt = (frame: Frame): { x: number; y: number; rx: number; ry: number } => {
  const ry = (frame.narrow ? clamp((frame.width - 172) / 3100, 0.055, 0.075) : 0.08) * frame.height;
  const rx = ry * 0.8;
  return { x: frame.narrow ? 72 + rx * (HALF_LOCKET + 1) : 0.262 * frame.width, y: 0.872 * frame.height, rx, ry };
};

/** The relief: half its width, the thickness of the beam, how far the arches rise, and the height of the beam. */
export const relief = (frame: Frame): { half: number; thick: number; rise: number; beam: number } => ({
  half: yoked(frame) / 2 + (frame.narrow ? 2.5 : 2.62) * frame.gold,
  thick: 0.05 * frame.height,
  rise: 0.034 * frame.height,
  beam: 0.064 * frame.height,
});

/** Distance between the two figures under the yoke. */
export const yoked = (frame: Frame): number => Math.max(0.232 * frame.width, (frame.narrow ? 4.7 : 4.4) * frame.gold);

/** Where the hands of the two hold the ends of their threads. */
export const holding = (frame: Frame, way: 1 | -1): Pt => {
  const s = frame.person / 7.5;
  return [(way > 0 ? HELD : 1 - HELD) * frame.width + way * 1.9 * s, frame.ground - 5.14 * s];
};

/** The square of the last picture: its sides, the upper line, one head of the figures on it, and the people who hold its sides. */
export function square(frame: Frame): { left: number; right: number; top: number; size: number; he: number; she: number } {
  const { width: w, height: h, person, narrow } = frame;
  const top = 0.3 * h;
  const half = narrow ? Math.min(0.24 * w, 0.31 * h) : Math.min(0.2 * w, 0.28 * h);
  const reach = (1.9 * SMALL * person) / 7.5;
  const [left, right] = [0.5 * w - half, 0.5 * w + half];
  return { left, right, top, size: (top - 0.016 * h) / 4.42, he: left - reach, she: right + reach };
}

/** One half of the square: along the ground, up the side, round the figure on the corner and to the middle of the upper side. */
function halfSquare(frame: Frame, name: 'animaHalf' | 'sageHalf' | 'motherHalf' | 'animusHalf', way: 1 | -1): Strand {
  const { width: w, ground } = frame;
  const { left, right, top, size } = square(frame);
  const x = way > 0 ? left : right;
  const bust = figure(name, x, top + 3.62 * size, size, { mirror: way < 0 });
  const [first, last] = [bust.points[0], bust.points[bust.points.length - 1]];
  const y = ground + 1;
  /* the two halves reach a little over the middle, so that the thread is closed */
  const straight = (from: Pt, to: Pt, count: number): Line => run(resample([from, to], count), 1.12);
  return weave([
    straight([0.5 * w + way * 5, y], [x + way * 2, y], 110), straight([x, y - 2], [x, top + 1], 130), straight([x - way, top], first, 24),
    bust, straight(last, [x + way * 2, top + 1.2], 20), straight([x + way * 2, top + 1.2], [0.5 * w + way * 5, top], 90),
  ], LONG);
}

/** The course of all threads in one picture. */
export function threads(frame: Frame, step: number, choice: number, hersSquare: boolean): Threads {
  const { width: w, height: h, ground, gold, copy, person } = frame;
  const s = person / 7.5;
  const none = [null, null] as const;
  if (step === 0) {
    const x = 0.535 * w;
    const up = rise(frame, 0.175 * w);
    const crown: Pt = [x + ANIMA_CROWN[0] * gold, ground + ANIMA_CROWN[1] * gold];
    const arc = smoothRun([[0.175 * w, ground + 2], [0.166 * w, 0.52 * h], [0.176 * w, 0.32 * h], [0.232 * w, 0.165 * h], [0.34 * w, 0.082 * h], [0.45 * w, 0.045 * h], [x + 0.1 * gold, 0.036 * h], [x + 0.62 * gold, 0.06 * h], crown], 150);
    return { his: weave([up, arc, figure('anima', x, ground, gold, { mirror: true, back: true })], LONG), hers: null, lead: none, fixed: 0 };
  }
  if (step === 1) {
    const x = innerX(frame);
    const body = figure('animaFaces', x, ground, gold);
    const parts = [rise(frame, body.points[0][0], body.points[0]), body];
    const place = CARRIER_PLACES[choice] * w;
    const from = body.points[body.points.length - 1];
    const lift = smoothRun([from, [from[0] + 0.1 * gold, from[1] - 0.24 * gold], [from[0] + 0.7 * gold, from[1] - 0.42 * gold]], 14);
    const laid = [
      lift, over(frame, lift.points[13], place, copy, 1, ANIMA_CROWN),
      figure(frame.narrow ? 'animaCarried' : 'anima', place, ground, copy, { mirror: true, back: true }),
    ];
    const all = [...parts, ...laid];
    const strand = weave(all, LONG, 1);
    const fixed = shareOf(all, 2);
    strand.behind = fixed;
    return { his: strand, hers: null, lead: none, fixed };
  }
  if (step === 2) {
    const ax = 0.165 * w;
    const bx = (frame.narrow ? 0.768 : 0.781) * w;
    const [kx, ky] = tangle(frame);
    const r = 0.05 * h;
    const anima = figure('animaRaised', ax, ground, gold, { lean: 0.5 });
    const animus = figure('animusRaised', bx, ground, gold, { mirror: true, lean: 0.5 });
    const handA: Pt = [ax + 2.5 * gold, ground - 6.9 * gold];
    const handB: Pt = [bx - 2.28 * gold, ground - 6.44 * gold];
    /* Take the gold round the outside of the names and behind the rock. */
    const under = (end: Pt, side: 1 | -1): Line => {
      const at = (u: number, v: number): Pt => [(side === 1 ? u : 1 - u) * w, v * h];
      const [fx, fy] = frame.fingers;
      const [sx, sy] = frame.hang;
      return smoothRun([frame.hang, [lerp(sx, fx, 0.72), lerp(sy, fy, 0.72)],
        frame.fingers, [fx - side * 0.076 * w, fy - 0.006 * h], at(0.215, 0.813),
        at(0.097, 0.794), at(0.039, 0.748), at(0.036, 0.704),
        ...(side === -1 ? [at(0.102, 0.681)] : []), end], 130);
    };
    const his = weave([under(anima.points[0], 1), detour(anima, handA, jagged(nearest(anima, handA), [kx, ky], r, 3))], LONG);
    const hers = weave([under(animus.points[0], -1), detour(animus, handB, jagged(nearest(animus, handB), [kx, ky], r, 8))], LONG);
    return { his, hers, lead: none, fixed: 0 };
  }
  if (step === 3) {
    const { net } = frame;
    const [ax, bx] = [0.275 * w, 0.725 * w];
    /* out of the ground behind one person, over the head and across to the other; the two ways cross in the middle */
    const across = (way: 1 | -1, goal: number, end: readonly Pt[]): Line => {
      const x = 0.5 * w - way * (0.225 * w + 1.9 * s + 0.018 * w);
      return smoothRun([[x, ground + 2], [x - way * 0.012 * w, 0.5 * h], [x - way * 0.004 * w, 0.26 * h], [x + way * 0.04 * w, 0.115 * h], [x + way * 0.12 * w, 0.045 * h], [x + way * 0.2 * w, 0.034 * h], [0.5 * w, 0.068 * h],
        ...end.map(([px, py]) => [goal + way * px * net, ground + py * net] as Pt)], 180);
    };
    const upA = across(1, bx, [[-0.9, -8.6], [0.1, -8.5], [0.62, -8.24], [0.3, -7.9]]);
    const upB = across(-1, ax, [[-1.3, -8.4], [-0.3, -7.96], [0.66, -7.5], [0.56, -6.7]]);
    const his = weave([rise(frame, upA.points[0][0]), upA, figure('animaNet', bx, ground, net, { mirror: true, back: true })], LONG, 0);
    const hers = weave([rise(frame, upB.points[0][0]), upB, figure('animusNet', ax, ground, net, { back: true })], LONG, 0);
    /* in the cave both run behind the spinner */
    his.behind = shareOf([rise(frame, ax), upA, figure('animaNet', 0, 0, 1)], 1);
    hers.behind = shareOf([rise(frame, ax), upB, figure('animusNet', 0, 0, 1)], 1);
    const { x, y, rx, ry } = locketAt(frame);
    const portrait = figure('pictured', x - rx * HALF_LOCKET, y + 0.09 * ry, ry * 0.78, { back: true });
    const start = portrait.points[0];
    const low = y + ry + 0.016 * h;
    const toLocket = smoothRun([frame.hang, [frame.hang[0] - 0.012 * w, 0.93 * h], [frame.hang[0] - 0.05 * w, low], [x + rx, low + 0.004 * h], [x, low], [start[0] + 0.12 * rx, low - 0.012 * h], start], 60);
    const inside = weave([toLocket, portrait], SHORT);
    inside.behind = 0;
    return { his, hers, lead: [inside, null], fixed: 0 };
  }
  if (step === 4) {
    const off = yoked(frame) / 2;
    const [ax, bx] = [0.5 * w - off, 0.5 * w + off];
    const pair = (name: 'anima' | 'animus', x: number, way: 1 | -1): Strand => {
      const body = figure(name, x, ground, gold, { mirror: way < 0 });
      const parts = [rise(frame, body.points[0][0], body.points[0]), body, sag(frame, way)];
      const strand = weave(parts, LONG);
      strand.behind = shareOf(parts, 1);
      return strand;
    };
    return { his: pair('anima', ax, 1), hers: pair('animus', bx, -1), lead: none, fixed: 0 };
  }
  return { his: halfSquare(frame, hersSquare ? 'motherHalf' : 'animaHalf', 1), hers: halfSquare(frame, hersSquare ? 'animusHalf' : 'sageHalf', -1), lead: none, fixed: 0 };
}

function nearest(line: Line, spot: Pt): Pt {
  return line.points.reduce((best, point) => (Math.hypot(point[0] - spot[0], point[1] - spot[1]) < Math.hypot(best[0] - spot[0], best[1] - spot[1]) ? point : best), line.points[0]);
}

/** The thread that hangs from the head of a figure under the yoke down to the hand of its person. */
export function sag(frame: Frame, way: 1 | -1): Line {
  const { width: w, ground, gold } = frame;
  const x = 0.5 * w - (way * yoked(frame)) / 2;
  const from: Pt = way > 0 ? [x - 0.3 * gold, ground - 7.9 * gold] : [x + 0.56 * gold, ground - 6.7 * gold];
  const to = holding(frame, way);
  const at = (k: number, drop: number): Pt => [lerp(from[0], to[0], k), lerp(from[1], to[1], k) + drop * gold];
  return smoothRun([from, at(0.12, -0.12), at(0.36, 0.55), at(0.64, 1.15), at(0.87, 0.8), to, [to[0] - way * 0.07 * gold, to[1] + 0.35 * gold], [to[0] - way * 0.1 * gold, to[1] + 0.78 * gold]], 130);
}

/** The knot follows the thread to the short drop below the fingers. */
export function onSag(line: Line, t: number): Pt {
  const spot = clamp(t) * (line.points.length - 1);
  const low = Math.min(line.points.length - 2, Math.floor(spot));
  const k = spot - low;
  return [lerp(line.points[low][0], line.points[low + 1][0], k), lerp(line.points[low][1], line.points[low + 1][1], k)];
}
