/* Where everything stands in each state of the picture, for a frame of any size. */

import { clamp, lerp } from './forms';
import type { Pt } from './forms';
import { placeIn } from './people';

export interface Frame {
  width: number;
  height: number;
  /** Size of the figures. */
  unit: number;
  /** Width that the figures spread over; a very wide frame leaves room at both sides. */
  span: number;
  narrow: boolean;
  /** Weight of the lines. */
  pen: number;
}

export function frameOf(width: number, height: number): Frame {
  const unit = Math.min(height, width / 1.28);
  return { width, height, unit, span: Math.min(width, unit * 1.75), narrow: width < 560, pen: clamp(0.62 + unit / 1500, 0.78, 1.12) };
}

export const across = (f: Frame, share: number): number => f.width / 2 + (share - 0.5) * f.span;

/** The states of the picture: the first step has two, every other step has one. */
export const STATES = 7;
export const stateOfStep = (step: number): number => step + 1;
export const stepOfState = (state: number): number => Math.max(0, state - 1);

/** Everything that can change from state to state, each as one number. */
export interface Stage {
  sea: number;
  horizon: number;
  front: number;
  far: number;
  ax: number;
  ay: number;
  ah: number;
  adept: number;
  shoulders: number;
  turn: number;
  hold: number;
  open: number;
  facets: number;
  bx: number;
  by: number;
  bl: number;
  boat: number;
  px: number;
  pupil: number;
  sx: number;
  sy: number;
  sl: number;
  ship: number;
  shipNear: number;
  mx: number;
  my: number;
  ms: number;
  mr: number;
  magnet: number;
  cord: number;
  twin: number;
  fx: number;
  fy: number;
  fl: number;
  fr: number;
  fb: number;
  fish: number;
  fishLight: number;
  truthFish: number;
  truthAdept: number;
  sleep: number;
  thread: number;
  rays: number;
  circles: number;
  beam: number;
  salt: number;
  ego: number;
  arrows: number;
  stone: number;
  pullHull: number;
  pullFish: number;
  pullTwin: number;
  pullTeach: number;
  pullHand: number;
  pullIn: number;
  pullRing: number;
  current: number;
  goldPull: number;
}

export const HAND_REACH: Pt = [0.262, 0.783];
/** The adept's chest in the boat, and the places inside him in the front view. */
export const CHEST: Pt = [0.012, 0.735];
export const EGO: Pt = [0, 0.728];
export const DEPTH: Pt = [-0.015, 0.545];
export const STONE: Pt = [0, 0.6];
/** The great cut around the whole figure in the last state, in shares of its height. */
export const GEM = { rx: 0.36, ry: 0.572, up: 0.49 } as const;

export interface Circles {
  left: Pt;
  right: Pt;
  rx: number;
  ry: number;
}

export function circlesOf(f: Frame): Circles {
  const sea = f.height * 0.43;
  const ry = (f.height - sea) * 0.445;
  const rx = Math.min(f.span * 0.292, ry * 1.58);
  const y = sea + (f.height - sea) * 0.535;
  return { left: [f.width / 2 - rx * 0.64, y], right: [f.width / 2 + rx * 0.64, y], rx, ry };
}

/** The crystals lie in the upper half of the place where the rings overlap, and their name stands below them. */
export function saltOf(f: Frame): { x: number; y: number; size: number } {
  const c = circlesOf(f);
  return { x: f.width / 2, y: c.left[1] - c.ry * 0.36, size: Math.max(f.unit * 0.088, 24) };
}

/** The two edges of the beam that runs from the head of the adept to the fish. */
export const beamOf = (s: Stage): [Pt, Pt] => [
  [s.fx + s.fl * 0.46, s.fy - s.fl * 0.075],
  [s.fx - s.fl * 0.34, s.fy - s.fl * 0.01],
];

export interface Rest {
  x: number;
  y: number;
  radius: number;
}

export function ringOf(f: Frame): Rest {
  const radius = Math.min(f.height * 0.462, f.width * 0.42);
  /* on the narrowest phones the ring moves aside a little, so that a name finds room at its left */
  const aside = f.narrow ? clamp(70 - (f.width / 2 - radius), 0, 14) : 0;
  return { x: f.width / 2 + aside, y: f.height * 0.5, radius };
}

/** Way from one point to another, in radians on the screen. */
export const wayTo = (from: Pt, to: Pt): number => Math.atan2(to[1] - from[1], to[0] - from[0]);

/** The two places where the hidden truth lies in step 4, and where the magnet waits between them. */
export function truthsOf(f: Frame): { fish: Pt; adept: Pt; rest: Pt; reach: number } {
  const stage = stageOf(4, f);
  const chest = placeIn(stage.ah, CHEST[0], CHEST[1]);
  const fish: Pt = [stage.fx, stage.fy];
  const adept: Pt = [stage.ax + chest[0], stage.ay + chest[1]];
  return { fish, adept, rest: [lerp(fish[0], adept[0], 0.42), lerp(fish[1], adept[1], 0.42)], reach: Math.max(f.unit * 0.13, 38) };
}

export function stageOf(state: number, f: Frame): Stage {
  const { height: H, unit: U, span } = f;
  const X = (share: number): number => across(f, share);
  const sea = H * 0.43;
  const boat = U * 0.47;
  const ah = U * 0.385;
  const bx = X(0.22);
  const ax = bx + boat * 0.24;
  const hand: Pt = [ax + HAND_REACH[0] * ah, sea + U * 0.004 - HAND_REACH[1] * ah];
  const ms = Math.max(U * 0.108, 33);
  const base: Stage = {
    sea,
    horizon: H * 0.262,
    front: 1,
    far: 1,
    ax,
    ay: sea + U * 0.004,
    ah,
    adept: 1,
    /* His shoulders stay open as the chest ring fades and he turns fully forward. */
    shoulders: state >= 4 ? 1 : 0,
    turn: 0,
    hold: 0,
    open: 0,
    facets: 0,
    bx,
    by: sea,
    bl: boat,
    boat: 1,
    px: f.width + U * 0.35,
    pupil: 0,
    sx: X(0.85),
    sy: H * 0.268,
    sl: U * 0.15,
    ship: 0,
    shipNear: 0,
    mx: hand[0] + U * 0.012,
    my: lerp(sea, H, 0.27),
    ms,
    mr: Math.PI / 2,
    magnet: 1,
    cord: 1,
    twin: 0,
    fx: X(0.665),
    fy: lerp(sea, H, 0.6),
    fl: U * 0.37,
    fr: 20,
    fb: 0,
    fish: 1,
    fishLight: 1,
    truthFish: 0,
    truthAdept: 0,
    sleep: 0,
    thread: 0,
    rays: 1,
    circles: 0,
    beam: 0,
    salt: 0,
    ego: 0,
    arrows: 0,
    stone: 0,
    pullHull: 0,
    pullFish: 0,
    pullTwin: 0,
    pullTeach: 0,
    pullHand: 0,
    pullIn: 0,
    pullRing: 0,
    current: 1.3,
    goldPull: 1,
  };
  if (state === 0) {
    const long = U * 0.92;
    const fl = U * 0.25;
    return {
      ...base,
      ax: ax - span * 0.62,
      bx: bx - span * 0.62,
      mx: hand[0] - span * 0.62,
      my: hand[1] + ms,
      magnet: 0,
      cord: 0,
      sx: X(0.47),
      sy: sea,
      sl: long,
      ship: 1,
      shipNear: 1,
      fx: X(0.47) + long * 0.06 + fl * 0.1,
      fy: sea + long * 0.1275 + fl * 0.094,
      fl,
      fr: 0,
      pullHull: 1,
    };
  }
  if (state === 1) {
    const magnet: Pt = [base.mx, base.my];
    return { ...base, ship: 1, mr: wayTo(magnet, [base.fx - base.fl * 0.2, base.fy - base.fl * 0.08]), pullFish: 1 };
  }
  if (state === 2) {
    const fx = f.width / 2 + U * 0.03;
    const fl = U * 0.36;
    /* Leave two lines below the moving tail when there is room between the magnets and the fish. */
    const under = fl * 0.24 + (f.narrow ? 42 : 53);
    const fy = Math.min(lerp(sea, H, 0.63), Math.max(H * 0.735, H - under));
    return { ...base, px: f.width - bx, pupil: 1, twin: 1, fx, fy, fr: 6, fl, my: lerp(sea, H, 0.2), mr: wayTo([base.mx, lerp(sea, H, 0.2)], [fx - U * 0.03, fy]), pullFish: 1, pullTwin: 1, pullTeach: 0.5 };
  }
  if (state === 3) {
    const c = circlesOf(f);
    /* the magnet and the fish hang in the upper half of their rings, and their names stand below them */
    const y = c.left[1] - c.ry * (f.narrow ? 0.3 : 0.22);
    return { ...base, mx: f.width / 2 - c.rx * 0.86, my: y, mr: 0, fx: f.width / 2 + c.rx * 0.95, fy: y, fr: 0, fl: Math.min(U * 0.34, c.rx * 1.12), circles: 1, beam: 1, salt: 1, pullFish: 0.9, goldPull: 0 };
  }
  if (state === 4) {
    const fx = X(0.69);
    const fy = lerp(sea, H, 0.6);
    const chest = placeIn(ah, CHEST[0], CHEST[1]);
    const to: Pt = [ax + chest[0], base.ay + chest[1]];
    const rest: Pt = [lerp(fx, to[0], 0.42), lerp(fy, to[1], 0.42)];
    return { ...base, fx, fy, fr: 12, fl: U * 0.4, mx: rest[0], my: rest[1], mr: wayTo(rest, [fx, fy]), sleep: 1, pullHand: 2.6, goldPull: 0.55 };
  }
  if (state === 5) {
    const big = Math.min(H * 1.52, f.width * 1.12);
    const feet = H * 0.035 + big * 1.022;
    const place = (p: Pt): Pt => {
      const at = placeIn(big, p[0], p[1]);
      return [f.width / 2 + at[0], feet + at[1]];
    };
    const magnet = place([0.096, 0.692]);
    const depth = place(DEPTH);
    return {
      ...base,
      sea: H * 1.03,
      horizon: H * 0.6,
      front: 0,
      ax: f.width / 2,
      ay: feet,
      ah: big,
      turn: 1,
      open: 1,
      bx: X(0.12),
      by: H * 0.625,
      bl: U * 0.17,
      mx: magnet[0],
      my: magnet[1],
      ms: big * 0.092,
      mr: wayTo(magnet, depth),
      cord: 0,
      fx: depth[0],
      fy: depth[1],
      fl: big * 0.158,
      fr: 0,
      fishLight: 0.45,
      truthFish: 1,
      rays: 0,
      ego: 1,
      arrows: 1,
      pullIn: 2.4,
      current: 0.9,
      goldPull: 0,
    };
  }
  const middle = ringOf(f).x;
  const tall = Math.min(H * 0.785, f.width * 0.8);
  const feet = H * 0.5 + tall * GEM.up;
  const at = placeIn(tall, STONE[0], STONE[1]);
  return {
    ...base,
    sea: H * 1.3,
    horizon: H * 1.2,
    front: 0,
    far: 0,
    ax: middle,
    ay: feet,
    ah: tall,
    turn: 1,
    hold: 1,
    facets: 1,
    bx: X(0.05),
    by: H * 0.625,
    bl: U * 0.1,
    boat: 0,
    mx: middle + at[0],
    my: feet + at[1] + tall * 0.003,
    ms: tall * 0.372,
    mr: -Math.PI / 2,
    cord: 0,
    fx: middle,
    fy: feet + at[1],
    fl: tall * 0.05,
    fr: 0,
    fish: 0,
    fishLight: 1,
    stone: 1,
    rays: 0,
    pullRing: 9,
    current: 0,
    goldPull: 1,
  };
}

/** The part of the way in which a value changes, where it is not the whole way. */
const PARTS: Partial<Record<keyof Stage, readonly [number, number]>> = {
  front: [0, 0.45],
  magnet: [0.35, 0.9],
  cord: [0.3, 0.8],
  twin: [0.35, 0.95],
  circles: [0.35, 1],
  beam: [0.45, 1],
  salt: [0.4, 1],
  sleep: [0.5, 1],
  rays: [0.6, 1],
  truthFish: [0.5, 1],
  pupil: [0.1, 0.7],
  ego: [0.55, 1],
  arrows: [0.55, 1],
  stone: [0.35, 0.95],
  facets: [0.45, 1],
  fish: [0.1, 0.75],
  open: [0.1, 0.6],
  pullFish: [0.25, 1],
  pullHull: [0, 0.4],
};

/** Things that leave are gone early, so that they do not linger over what comes. */
const LEAVE_EARLY: ReadonlySet<keyof Stage> = new Set<keyof Stage>([
  'ship', 'boat', 'magnet', 'cord', 'twin', 'pupil', 'circles', 'beam', 'salt', 'sleep', 'thread', 'rays', 'truthFish', 'truthAdept', 'ego', 'arrows', 'stone', 'facets',
]);
const BOAT: ReadonlySet<keyof Stage> = new Set<keyof Stage>(['bx', 'by', 'bl']);

/** When, on the way from one state to another, a value changes: from 0, the start, to 1, the arrival. */
export function partOf(key: keyof Stage, from: Stage, to: Stage): readonly [number, number] {
  if (to[key] < from[key] && LEAVE_EARLY.has(key)) return [0, 0.36];
  /* the boat drifts away before the adept has grown, and comes back when he is small again */
  if (BOAT.has(key) && from.turn !== to.turn) return to.turn > from.turn ? [0, 0.6] : [0.4, 1];
  return PARTS[key] ?? [0, 1];
}
