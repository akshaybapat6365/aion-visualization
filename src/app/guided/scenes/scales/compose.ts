/*
 * Where everything stands. One pair of scales, seen six times: a `Look` holds
 * the numbers of a step, and a change of step only moves from one look to the
 * next. `cellsOf` lists every drawing with the steps that need it.
 */

import { DROP, POST, beam, column, hanger, hookAt } from './balance';
import type { Hanger } from './balance';
import { ORB, cat, hooded, king, mask, neighbour, orb, queen } from './cast';
import type { Mood } from './cast';
import { ego } from './ego';
import type { Ego } from './ego';
import { clamp, lerp, smooth } from './engrave';
import type { Plate, Pt } from './engrave';
import { PARTS, mandalaPart, seed } from './mandala';
import { MEDALS, brass, medal, moon, paper, signpost, stars, sun } from './signs';
import { boulder, cave, fissures, pebble, shellHalf } from './stone';
import { fork, house, land, slice, tree } from './world';

export const STEP_COUNT = 6;
export const NIGHT_STEP = 3;

export interface Frame {
  width: number;
  height: number;
  /** One unit of the drawing in pixels. */
  k: number;
  narrow: boolean;
  weight: number;
  /** Size of the words, and the height of a row of them. */
  size: number;
  row: number;
  /** A plate: there are no words for which the picture has to leave room. */
  plain: boolean;
}

export function frameOf(width: number, height: number, plain = false): Frame {
  const narrow = width < 560;
  const size = narrow ? 13 : width < 760 ? 14 : 15;
  return { width, height, k: Math.min(width / 868, height / 645), narrow, weight: narrow ? 0.74 : width < 760 ? 0.9 : 1.05, size, row: size + 3, plain };
}

export interface Look {
  /** Pivot of the great pair of scales, and its size. */
  px: number;
  py: number;
  size: number;
  horizon: number;
  land: number;
  /** How much of each step is there. */
  a0: number;
  a1: number;
  a2: number;
  a3: number;
  a4: number;
  a5: number;
}

export const BIG = 1.25;
export const LOW = 0.82;
/** Lowest point of a pan under its rim, and highest point of the column over the pivot. */
export const PAN_DEEP = 74;
const TOP = 97;
const SIZES = [1, BIG, LOW] as const;

/** The names of the third step stand in two rows where one row has no room. */
export const stacked = ({ width }: Frame): boolean => width < 860;

export function looksOf(frame: Frame): Look[] {
  const { width, height: h, k, narrow, size: letters, row } = frame;
  /* the third step needs room under the column for the stream, its tags and a line of words */
  const below = 38 * k + letters + (narrow ? 7 : 11) + (stacked(frame) ? row + 11 : 9);
  const third = Math.min(1, (h - 5 - below) / ((TOP + POST) * k));
  const look = (step: number, py: number, size: number, horizon: number, ground = 1): Look => {
    const made: Look = { px: width / 2, py: py * h, size, horizon: horizon * h, land: ground, a0: 0, a1: 0, a2: 0, a3: 0, a4: 0, a5: 0 };
    made[`a${step}` as 'a0'] = 1;
    return made;
  };
  return [
    look(0, 0.163, 1, 0.66),
    look(1, 0.163, 1, narrow ? 0.47 : 0.5),
    look(2, (5 + TOP * third * k) / h, third, 0.64),
    look(3, narrow ? 0.64 : 0.66, BIG, 0.84),
    look(4, 1.12, BIG, 1.06, 0),
    look(5, (6 + TOP * LOW * k) / h, LOW, 0.62, 0.8),
  ];
}

export const presence = (look: Look): number[] => [look.a0, look.a1, look.a2, look.a3, look.a4, look.a5];

/** What time has done to a step. */
export interface Moment {
  /** Seconds that each step has been in the picture. */
  story: readonly number[];
  seconds: number;
  /** 0 by day, 1 by night. */
  night: number;
}

/* ---------- step 1: the masks come home ---------- */

const STREAM_SECONDS = 2.1;
export const MOOD_ORDER: readonly Mood[] = ['charm', 'anger', 'mirth', 'grief'];

export interface Flight {
  mood: Mood;
  /** The neighbour it comes from. */
  from: number;
  /** 0 on that face, 1 in the hands of the man. */
  t: number;
}

/** The masks on their way: some have arrived at the end, three are still in the air and one has not left. */
export function flightsOf(story: number): Flight[] {
  const left = 1 - clamp(story / STREAM_SECONDS);
  const back = -0.95 * left * (0.45 + 0.55 * left);
  const rest = [1.79, 1.54, 1.29, 1.04, 0.83, 0.6, 0.15];
  return rest.map((t, index) => ({ mood: MOOD_ORDER[index % 4], from: [1, 0, 1, 0, 1, 0, 1][index], t: t + back })).filter(({ t }) => t > 0 && t < 1.02);
}

/** How far the man is blown up: a quarter more with every mask that reaches him. */
export function puffOf(story: number): number {
  const left = 1 - clamp(story / STREAM_SECONDS);
  const back = -0.95 * left * (0.45 + 0.55 * left);
  return [1.79, 1.54, 1.29, 1.04].reduce((sum, t) => sum + 0.25 * smooth(0.93, 1.03, t + back), 0);
}

/* ---------- step 6: the disc comes down ---------- */

/** 0 in the air, 1 on the pan. */
export const landed = (story: number): number => smooth(1.15, 1.5, story);
/** The pan sinks and swings out. */
export function sinking(story: number): number {
  const t = story - 1.45;
  if (t <= 0) return 0;
  return 1 - Math.exp(-3.4 * t) * Math.cos(6.4 * t);
}

/* ---------- the great pair of scales ---------- */

export interface Pan {
  hook: Pt;
  /** Middle of the rim. */
  x: number;
  y: number;
}

export interface Rig {
  x: number;
  y: number;
  /** One unit of the scales in pixels. */
  q: number;
  tilt: number;
  left: Pan;
  right: Pan;
}

export const NIGHT_TILT = 0.115;

export function rigAt(x: number, y: number, q: number, tilt: number, drop = DROP): Rig {
  const pan = (way: number): Pan => {
    const [hx, hy] = hookAt(way, tilt, q);
    return { hook: [x + hx, y + hy], x: x + hx, y: y + hy + drop * q };
  };
  return { x, y, q, tilt, left: pan(-1), right: pan(1) };
}

export function rigOf(frame: Frame, look: Look, { story, seconds, night }: Moment): Rig {
  const sway = 0.0045 * Math.sin(seconds * 1.15) * (look.a2 + look.a5);
  const tilt = look.a0 * lerp(0.235, 0.085, puffOf(story[0])) + look.a3 * lerp(-NIGHT_TILT, NIGHT_TILT, night) + look.a5 * 0.13 * sinking(story[5]) + sway;
  return rigAt(look.px, look.py, frame.k * look.size, tilt);
}

/** The size of drawing that is nearest to a size of the scales. */
export const nearest = (size: number): number => SIZES.reduce((best, value) => (Math.abs(value - size) < Math.abs(best - size) ? value : best));

/* ---------- step 1: who stands where ---------- */

export const MAN = 146;
export const STONE = 112;
export const NEIGHBOURS: readonly { x: number; y: number; size: number }[] = [
  { x: 72, y: 26, size: 120 },
  { x: 115, y: 0, size: 112 },
  { x: 156, y: 38, size: 122 },
];

/** Place of a neighbour's feet, and the middle of the face. */
export function neighbourAt(frame: Frame, look: Look, index: number): { x: number; y: number; face: Pt } {
  const { x, y, size } = NEIGHBOURS[index];
  const px = look.px + x * frame.k;
  const py = look.py + (POST - 26 + y) * frame.k;
  return { x: px, y: py, face: [px - 0.012 * size * frame.k, py - size * 0.915 * frame.k] };
}

/** The border moves with the edge of the man's ground. */
export const borderX = (rig: Rig): number => rig.left.x + 119 * rig.q;
export const borderTop = (rig: Rig, puff: number): number => rig.left.y - lerp(172, 203, puff) * rig.q;

/** The way of a mask through the air. */
export function flightAt(frame: Frame, look: Look, rig: Rig, { from, t }: Flight): Pt {
  const { k } = frame;
  const [x0, y0] = neighbourAt(frame, look, from).face;
  const x1 = rig.left.x + 74 * k;
  const y1 = rig.left.y - 134 * k;
  const p = clamp(t);
  const lift = Math.sin(Math.PI * p ** 0.85) * 96 * k;
  return [lerp(x0, x1, p ** 1.55), lerp(y0, y1, p) - lift];
}

/* ---------- step 2: the two small pairs ---------- */

export const TWIN = 0.5;
export const TWIN_TILT = 0.28;
export const GIANT = 170;
export const CAVE = 75;
/** Size of the level pair between them. */
export const scaleOf = ({ narrow, width }: Frame): number => (narrow ? 0.27 : width < 700 ? 0.33 : 0.37);

export interface Twin {
  way: -1 | 1;
  rig: Rig;
  k: number;
}

/** The great pair parts into two. grown: 0 still one, 1 in their places. */
export function twinOf(frame: Frame, look: Look, way: -1 | 1, grown: number, breath = 0): Twin {
  const { width, height, k, narrow } = frame;
  const x = lerp(look.px, width / 2 + way * 201 * k, grown);
  const y = lerp(look.py, k < 0.8 ? Math.max(60 + 34 * k, height * 0.24) : height * 0.187, grown);
  const size = lerp(k, TWIN * k, grown);
  return { way, k: size, rig: rigAt(x, y, size, way * (TWIN_TILT * smooth(0.45, 1, grown) + breath)) };
}

/** The level pair in the middle below. */
export function balanceOf(frame: Frame): Rig {
  const { width, height, k, narrow } = frame;
  return rigAt(width / 2, height * (narrow ? 0.61 : 0.655), scaleOf(frame) * k, 0);
}

/* ---------- step 3: the stream ---------- */

export const WALKER = 122;

/** Points of the stream from the stone, under the column and up behind the man. */
export function streamOf(frame: Frame, rig: Rig): Pt[] {
  const k = rig.q;
  const ground = rig.y + POST * k;
  const low = ground + (frame.narrow ? 24 : 20) * k;
  const { x: rx, y: ry } = rig.right;
  const { x: lx, y: ly } = rig.left;
  return [
    [rx - 47 * k, ry - 62 * k],
    [rx - 86 * k, ry - 42 * k],
    [rx - 119 * k, ry - 2 * k],
    [rx - 126 * k, ry + 62 * k],
    [rig.x + 136 * k, low - 22 * k],
    [rig.x + 66 * k, low],
    [rig.x - 66 * k, low],
    [rig.x - 136 * k, low - 22 * k],
    [lx + 148 * k, ly + 66 * k],
    [lx + 119 * k, ly + 14 * k],
    [lx + 71 * k, ly + k],
    [lx + 30 * k, ly - k],
    [lx + 12 * k, ly - 4 * k],
  ];
}

export const streamWidth = (t: number): number => lerp(13, 17, smooth(0, 0.2, t)) - 5 * smooth(0.6, 1, t);

export const NAMES = ['natural forces', 'will of God'] as const;

/** The paper tags on the stream: middle of the paper and its size. */
export function tagAt(frame: Frame, rig: Rig, index: number, textWidth: number): { x: number; y: number; w: number; h: number; peg: Pt } {
  const { height, narrow, size, row } = frame;
  const k = rig.q;
  const way = index ? 1 : -1;
  const w = textWidth + (narrow ? 14 : 24);
  const h = size + (narrow ? 7 : 11);
  const ground = rig.y + POST * k;
  const x = rig.x + way * Math.max((stacked(frame) ? 150 : 178) * k, w / 2 + 6);
  const y = height - (stacked(frame) ? row + 11 : 9) - h / 2;
  return { x, y, w, h, peg: [rig.x + way * 118 * k, ground + 19 * k] };
}

/* ---------- step 4: four pieces on the beam ---------- */

export type Piece = 'king' | 'hooded' | 'queen' | 'orb';
export const PIECES: readonly Piece[] = ['king', 'hooded', 'queen', 'orb'];
/** Places on the beam, in units of the scales. */
export const SEATS = [-212, -76, 76, 212] as const;
export const HEIGHTS = [66, 116, 170, 226] as const;

/** Weight of a piece from 1 to 4: by day the king is the heaviest, by night the stone. */
export const weightOf = (index: number, night: number): number => lerp(4 - index, 1 + index, night);
export function heightOf(weight: number): number {
  const low = clamp(Math.floor(weight), 1, 3);
  return lerp(HEIGHTS[low - 1], HEIGHTS[low], weight - low);
}

const SPINE = [[0, 0], [60, -3.5], [140, -5], [220, -2], [280, 3]] as const;
const THICK = [15, 12.6, 10.4, 9, 8, 7, 6.2, 5.4, 4.6] as const;

/** Upper and lower edge of the beam at a place along it, in units. */
export function beamEdge(at: number): [number, number] {
  const x = Math.min(279.9, Math.abs(at));
  const part = SPINE.findIndex(([edge]) => edge > x) - 1;
  const [x0, y0] = SPINE[part];
  const [x1, y1] = SPINE[part + 1];
  const y = lerp(y0, y1, (x - x0) / (x1 - x0));
  const u = (x / 280) * (THICK.length - 1);
  const thick = lerp(THICK[Math.floor(u)], THICK[Math.min(THICK.length - 1, Math.floor(u) + 1)], u % 1);
  return [y - thick, y + thick];
}

/** A place on the beam, `up` pixels above its upper edge. */
export function onBeam(rig: Rig, at: number, up = 0): Pt {
  const x = at * rig.q;
  const y = beamEdge(at)[0] * rig.q - up;
  const c = Math.cos(rig.tilt);
  const s = Math.sin(rig.tilt);
  return [rig.x + x * c - y * s, rig.y + x * s + y * c];
}

export function underBeam(rig: Rig, at: number): number {
  return rig.y + at * rig.q * Math.sin(rig.tilt) + beamEdge(at)[1] * rig.q;
}

/** The way of sun and moon: half a turn apart on one arch. */
export const HIGH = 1.13;
export interface Sky {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}
export function skyOf({ width, height, narrow }: Frame): Sky {
  return { cx: width / 2, cy: height * 0.84, rx: width * (narrow ? 0.4 : 0.41), ry: height * (narrow ? 0.78 : 0.79) };
}
export const sunAngle = (night: number): number => lerp(HIGH, -HIGH, night);
export function skyAt({ cx, cy, rx, ry }: Sky, angle: number): Pt {
  return [cx + rx * Math.cos(angle), cy - ry * Math.sin(angle)];
}
export const sunSize = ({ k, narrow }: Frame): number => (narrow ? Math.max(11, 27 * k) : 27 * k);

/* ---------- step 5: the mandala ---------- */

export interface Ring {
  x: number;
  y: number;
  r: number;
}
export function mandalaOf({ width, height, narrow }: Frame): Ring {
  return narrow ? { x: width / 2, y: height * 0.442, r: Math.min(height * 0.375, width * 0.33) } : { x: width / 2, y: height * 0.474, r: height * 0.402 };
}
/** Keep a little sky between the rock and the frame on either side. */
export const shellOffset = (frame: Frame, ring: Ring): number => Math.min(0.89 * ring.r, frame.width * 0.27);
export const shellRadius = (frame: Frame, ring: Ring): number => Math.min(0.7 * ring.r, frame.width * 0.48 - shellOffset(frame, ring));
/** The disc on the pan, in units of the scales. */
export const DISC = 106;

/** How it grew: a point, a ring round it, a ring with a cross. They stand over the words 'first a point'. */
export function seedsOf({ height, narrow, size }: Frame): Ring[] {
  const low = height - (narrow ? 7 : 16) - size;
  return narrow ? [{ x: 9, y: low - 12, r: 2 }, { x: 23, y: low - 12, r: 5.2 }, { x: 43, y: low - 12, r: 9 }] : [{ x: 19, y: low - 21, r: 3 }, { x: 41, y: low - 21, r: 8 }, { x: 74, y: low - 21, r: 15 }];
}

/** Opening of the parts from the point outward. */
export function openOf(part: number, story: number): number {
  return smooth(0.5 + part * 0.2, 1.0 + part * 0.2, story);
}

/* ---------- step 6: medals ---------- */

export function medalsOf({ width, height, k, narrow, plain }: Frame): { x: number; y: number; r: number }[] {
  if (narrow && !plain) {
    const r = Math.max(20, 53 * k);
    return [-1, 0, 1].map((column_) => ({ x: width / 2 + column_ * width * 0.333, y: height * 0.772, r }));
  }
  const r = 52 * k;
  /* they stand to the left of their words, on a plate right under the column and the two pans */
  const [apart, aside] = plain ? [0.27 * width, 0] : [0.326 * width, 68 * k];
  return [-1, 0, 1].map((column_) => ({ x: width / 2 + column_ * apart - aside, y: height * 0.872, r }));
}

export const TAG = { w: 104, h: 50 };

/* ---------- every drawing of the chapter ---------- */

export interface Cell {
  make: () => Plate;
  /** 0 gray, 1 ivory, 2 gold. */
  tone: number;
  steps: readonly number[];
}

export function cellsOf(frame: Frame, tagWidths: readonly number[]): Map<string, Cell> {
  const { width, height, k, narrow, weight, plain } = frame;
  const cells = new Map<string, Cell>();
  const add = (name: string, steps: readonly number[], tone: number, make: () => Plate): void => {
    cells.set(name, { make, tone, steps });
  };
  const once = <T,>(make: () => T): (() => T) => {
    let made: T | null = null;
    return () => (made ??= make());
  };
  const fine = weight;

  add('land', [0, 1, 2, 3, 5], 0.03, () => land({ width, height, deep: height * 0.53, k, weight: weight * 0.9 }));
  for (const size of SIZES) {
    const steps = size === 1 ? [0, 2] : size === BIG ? [3] : [5];
    const make = { k: k * size, weight };
    const hang = once((): Hanger => hanger(make));
    add(`column ${size}`, steps, 0.55, () => column(make));
    add(`beam ${size}`, steps, 0.85, () => beam(make));
    add(`back ${size}`, steps, 0.6, () => hang().back);
    add(`front ${size}`, steps, 0.8, () => hang().front);
  }

  /* the man and his world */
  add('slice', [0, 2], 0.9, () => slice(k, weight));
  add('tree', [0, 2], 0.6, () => tree(118 * k, 4, weight * 0.85));
  add('house', [0, 2], 0.7, () => house(76 * k, weight * 0.85));
  for (let stage = 0; stage <= 4; stage += 1) add(`man ${stage}`, [0], 1, () => ego(MAN * k, fine, { swell: stage / 4, arms: 'reach' }).plate);
  add('stone', [0, 2], 0.3, () => boulder(STONE * k, weight));
  for (const index of [0, 1, 2] as const) add(`neighbour ${index}`, [0], 0.4, () => neighbour(NEIGHBOURS[index].size * k, weight * 0.92, index));
  for (const mood of MOOD_ORDER) add(`mask ${mood}`, [0], 1, () => mask((narrow ? 56 : 46) * k, weight, mood));

  /* the two errors */
  const small = { k: TWIN * k, weight: weight * 0.94 };
  const hangSmall = once(() => hanger(small));
  const hangBare = once(() => hanger(small, false));
  add('twin column', [1], 0.5, () => column(small));
  add('twin beam', [1], 0.85, () => beam(small));
  add('twin back', [1], 0.6, () => hangSmall().back);
  add('twin bare', [1], 0.6, () => hangBare().back);
  add('twin front', [1], 0.8, () => hangSmall().front);
  add('giant', [1], 1, () => giantOf(frame).plate);
  add('ball', [1], 0.75, () => boulder(giantOf(frame).belly.r * (narrow ? 0.53 : 0.5), weight * 0.9, narrow ? 'plain' : 'circle'));
  add('cave', [1], 1, () => cave(CAVE * k, weight));
  add('empty slice', [1], 0.75, () => slice(TWIN * k, weight * 0.9));
  add('empty tree', [1], 0.5, () => tree(44 * k, 4, weight * 0.8));
  add('empty house', [1], 0.65, () => house(34 * k, weight * 0.8));
  const tiny = { k: scaleOf(frame) * k, weight: weight * 0.88 };
  const hangTiny = once(() => hanger(tiny));
  add('balance column', [1], 2, () => column(tiny));
  add('balance beam', [1], 2, () => beam(tiny));
  add('balance back', [1], 2, () => hangTiny().back);
  add('balance front', [1], 2, () => hangTiny().front);
  add('balance man', [1], 1, () => ego((narrow ? 48 : 62) * k, weight * 0.8, { swell: 0, arms: 'hang' }).plate);
  add('balance stone', [1], 0.9, () => boulder((narrow ? 22 : 28) * k, weight * 0.8, narrow ? 'plain' : 'circle'));
  add('weight', [1], 2, () => brass(40 * k, weight));

  /* the decision */
  add('walker', [2], 1, () => ego(WALKER * k, fine, { swell: 0, arms: 'consider' }).plate);
  add('signpost', [2], 1, () => signpost(158 * k, weight));
  add('fork', [2], 1, () => fork(k, weight));
  const tagHeight = frame.size + (narrow ? 7 : 11);
  NAMES.forEach((_, index) => add(`name ${index}`, [2], 1, () => paper(tagWidths[index] + (narrow ? 14 : 24), tagHeight, weight, index ? 1 : -1)));

  /* day and night */
  const pieces: Record<Piece, (h: number, weight: number) => Plate> = { king, hooded, queen, orb };
  for (const piece of PIECES) {
    HEIGHTS.forEach((h, index) => {
      const heavy = index ? weight : weight * 0.88;
      add(`${piece} ${index + 1}`, [3], 0.95, () => pieces[piece](h * k, heavy));
      if (index > 1 && (piece === 'king' || piece === 'orb')) add(`${piece} ${index + 1} gold`, [3], 2, () => pieces[piece](h * k, heavy));
    });
  }
  add('cat', [3], 1, () => cat(66 * k, weight));
  add('fissures', [3], 0.1, () => fissures(ORB.r * HEIGHTS[3] * k, weight * 1.3));
  add('pebble', [3], 1, () => pebble((narrow ? 15 : 13) * k, weight));
  add('sun', [3], 2, () => sun(sunSize(frame), weight));
  add('moon', [3], 1, () => moon(sunSize(frame) * 1.08, weight));
  add('stars', [3], 0.9, () => stars(width, height * 0.8, narrow ? 26 : 44, weight * 0.8, (x, y) => y < height * 0.57 && x > 8 && x < width - 8));

  /* wholeness */
  const ring = mandalaOf(frame);
  for (const way of [-1, 1]) add(`shell ${way}`, [4], 0.22, () => shellHalf(shellRadius(frame, ring), weight, way));
  PARTS.forEach((part) => add(`mandala ${part}`, [4], 2, () => mandalaPart(part, ring.r, weight * (narrow ? 0.88 : 0.95))));
  add('seed', [4], 2, () => seed(ring.r * 0.027));
  add('disc', [5], 2, () => {
    const r = DISC * LOW * k;
    const plate = mandalaPart('wall', r, weight * 0.72);
    for (const part of [...PARTS].reverse().slice(1)) plate.add(mandalaPart(part, r, weight * 0.72));
    return plate;
  });

  /* the word and the medals */
  add('tag', [5], 1, () => paper(Math.max(TAG.w * LOW * k, narrow ? 52 : 0), Math.max(TAG.h * LOW * k, narrow ? 22 : 0), weight, 1, plain));
  MEDALS.forEach((kind, index) => add(`medal ${kind}`, [5], 0.9, () => medal(medalsOf(frame)[index].r, weight * (narrow ? 0.92 : 0.95), kind)));
  return cells;
}

let known: { frame: Frame; giant: Ego } | null = null;
/** The enormous man with the round window in his belly. */
export function giantOf(frame: Frame): Ego {
  if (known?.frame !== frame) known = { frame, giant: ego(GIANT * frame.k, frame.weight, { swell: 1, arms: 'proud', window: 0.56 }) };
  return known.giant;
}
