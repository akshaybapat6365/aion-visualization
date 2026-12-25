/*
 * Where everything stands in each of the six steps. A look is a list of numbers; the way from one step to the
 * next is the way from one list to the other.
 */

import { Plate, clamp, lerp } from './engrave';
import type { Pt } from './engrave';
import { shaftOf } from './bars';
import type { BarLook } from './bars';
import { HEADS, HEART } from './people';
import { glory, seated, whole } from './throne';

export const STEP_COUNT = 6;
/** Step with the marker, counted from 0. */
export const MARK_STEP = 3;
/** An eighth of a turn to the left: the last step turns the gold half toward good and spiritual. */
export const TURN = -Math.PI / 4;

export interface Look {
  /** Middle and radius of the wheel. */
  x: number;
  y: number;
  r: number;
  /** Width of the black gap between the halves. */
  gap: number;
  spin: number;
  /** Direction from the middle to the gold figure; 0 is straight up. */
  lean: number;
  /** How far the crack has run across the stone. */
  crack: number;
  /** 0: one figure in the middle of the wheel. 1: a figure in each half. */
  rise: number;
  /** Distance of the two figures from the middle and half their height, in shares of the radius. */
  far: number;
  tall: number;
  /** Presence of the gold and the gray figure. */
  pair: number;
  /** How solid the gray figure is. */
  body: number;
  god: number;
  signs: number;
  person: number;
  /** The first bar: how much of it has grown, and its place. */
  bar: number;
  barX: number;
  /** The second bar. */
  twin: number;
  twinX: number;
  top: number;
  foot: number;
  half: number;
  view: number;
  mark: number;
  axes: number;
  ego: number;
  floor: number;
}

export interface Frame {
  width: number;
  height: number;
  /** Phones and other narrow pages. */
  narrow: boolean;
  /** Little height or width: shorter words, and rings that lie closer to the stone. */
  tight: boolean;
  big: number;
  small: number;
  /** Weight of the lines on the large and on the small stone. */
  fine: number;
  thin: number;
  looks: readonly Look[];
  /** Height of the person and place of the feet. */
  person: { size: number; x: number; y: number };
  /** The window with the landscape. */
  window: { x: number; y: number; w: number; h: number };
}

/** The whole figure in its pointed oval, as shares of the radius. */
export const WHOLE_TALL = 0.765;
export const HALF_TALL = 0.371;
const HALF_FAR = 0.422;
export const LAST_TALL = 0.32;
/** In the last step the two figures sit beside the upright axis, like the two pictures of one card. */
const LAST_PLACE: Pt = [-0.3, -0.385];
/** Height of the one God, how far his feet lie below the middle, and the block with his name under them. */
export const GOD_SIZE = 1.42;
export const GOD_FOOT = 0.665;
export const BLOCK: { top: number; foot: number; half: number } = { top: 0.705, foot: 0.825, half: 0.3 };
export const EGO_SIZE = 0.37;

export const labelSizeOf = (frame: { narrow: boolean; tight: boolean }): number => (frame.narrow ? 13 : frame.tight ? 14 : 15);
export const rowOf = (size: number): number => Math.round(size * 1.24);

export function frameOf(width: number, height: number): Frame {
  const narrow = width < 560;
  const tight = narrow || height < 470;
  const big = Math.round(Math.min(0.43 * height, 0.355 * width));
  const small = Math.round(Math.min(0.355 * height, narrow ? 0.248 * width : 0.262 * width));
  const gap = clamp(0.088 * height, 26, 58);
  const slim = clamp(0.074 * height, 20, 48);
  /* the right part of the picture belongs to the bars from the third step on */
  const left = small + (narrow ? 6 : Math.max(14, 0.026 * width));
  const zone = left + small + (narrow ? 8 : 0.04 * width);
  const right = width - (narrow ? 6 : 18);
  const window = { x: zone, y: 0, w: right - zone, h: narrow ? 0.29 * height : 0.3 * height };
  window.y = height - window.h - (narrow ? 5 : 18);
  const half = narrow ? clamp(0.024 * width, 7, 10) : clamp(0.0215 * width, 13, 21);
  const pillar = narrow ? clamp(0.021 * width, 7, 9) : clamp(0.0235 * width, 14, 22);
  const base: Look = {
    x: width / 2, y: height / 2, r: big, gap: 0, spin: 0, lean: 0, crack: 0, rise: 0, far: HALF_FAR, tall: HALF_TALL, pair: 1, body: 1, god: 0, signs: 1,
    person: 0, bar: 0, barX: (zone + right) / 2 + (narrow ? -0.025 : 0.006) * width, twin: 0, twinX: (zone + right) / 2, top: 0.15 * height, foot: height - (narrow ? 26 : 34), half: narrow ? half * 1.6 : half * 1.7, view: 0, mark: 0, axes: 0, ego: 0, floor: 0,
  };
  const first: Look = { ...base, x: Math.min(0.63 * width, width - big - (narrow ? 8 : 26)), y: big + (narrow ? 9 : 0.032 * height), person: 1, floor: 1 };
  const split: Look = { ...base, gap, crack: 1, rise: 1, signs: 0 };
  const one: Look = { ...split, x: left, r: small, gap: slim, body: 0, bar: 1, top: narrow ? 46 : Math.max(54, 0.13 * height) };
  const both: Look = {
    ...one, body: 1, twin: 1, view: 1, mark: 1, half: narrow ? clamp(0.021 * width, 7, 10) : half,
    barX: zone + (narrow ? 0.30 : 0.29) * window.w, twinX: zone + (narrow ? 0.61 : 0.71) * window.w,
    foot: window.y - 1, top: narrow ? 38 : Math.max(54, 0.13 * height),
  };
  const god: Look = { ...base, rise: 1, pair: 0, god: 1, signs: 0, bar: 1, twin: 1, half: pillar, barX: pillar * 1.7 + 2, twinX: width - pillar * 1.7 - 2, top: narrow ? 24 : 0.09 * height, foot: height - (narrow ? 4 : 10) };
  /* Leave a separate line below the four poles for the name of the whole wheel. */
  const middle = height / 2 - (tight ? 10 : 14);
  const last: Look = { ...base, y: middle, r: Math.floor(Math.min(0.965 * big, middle - (tight ? 29 : 38), width / 2 - (narrow ? 69 : 104))), spin: TURN, rise: 1, lean: Math.atan2(LAST_PLACE[0], -LAST_PLACE[1]), far: Math.hypot(...LAST_PLACE), tall: LAST_TALL, signs: 0, axes: 1, ego: 1, half: pillar, barX: god.barX, twinX: god.twinX, top: god.top, foot: god.foot };
  return {
    width, height, narrow, tight, big, small,
    fine: clamp(big / 262, 0.78, 1.08),
    thin: clamp(small / 235, 0.72, 0.96),
    looks: [first, split, one, both, god, last],
    person: { size: narrow ? 0.63 * height : 0.6 * height, x: narrow ? 0.145 * width : 0.17 * width, y: height - (narrow ? 9 : 0.03 * height) },
    window,
  };
}

/** The breast of the person, where the small copy sits. */
export function heartOf(frame: Frame): Pt {
  const { size, x, y } = frame.person;
  return [x + (HEART[0] * size) / HEADS, y + (HEART[1] * size) / HEADS];
}

/** Direction in which the upper half moves away. */
export const upOf = (spin: number): Pt => [Math.sin(spin), -Math.cos(spin)];

/** Middle, half height and turn of the gold figure (way 1) or the gray one (way -1). */
export function figureAt(look: Look, way: 1 | -1): { x: number; y: number; tall: number; turn: number } {
  const [ux, uy] = upOf(look.lean);
  const far = look.rise * (look.far * look.r + look.gap / 2) * way;
  return { x: look.x + ux * far, y: look.y + uy * far, tall: lerp(WHOLE_TALL, look.tall, look.rise) * look.r, turn: way < 0 ? Math.PI : 0 };
}

export const barOf = (look: Look, twin: boolean, weight: number): BarLook => {
  const grown = twin ? look.twin : look.bar;
  return { x: twin ? look.twinX : look.barX, top: lerp(look.foot - look.half * 3, look.top, grown), foot: look.foot, half: look.half, weight };
};

/** Height of the marker on the picture for a way down from 0 to 1. */
export function markAt(look: Look, low: number): number {
  const [y0, y1] = shaftOf(barOf({ ...look, bar: 1 }, false, 1));
  const pad = look.half * 0.9;
  return lerp(y0 + pad, y1 - Math.max(pad, 19), low);
}

/** The enthroned figure in its pointed oval, around (0, 0); `tall` is half the height of the oval. */
export function icon(tall: number, weight: number): Plate {
  const plate = glory(0.49 * tall, tall, 0.065 * tall, weight * 0.95);
  return plate.add(whole(seated(1.477 * tall, weight, false)), 0, 0.784 * tall);
}

/** The broader oval in each half leaves room for the full height of the seated figure. */
export function halfIcon(tall: number, weight: number): { plate: Plate; person: Plate } {
  const figure = seated(1.715 * tall, weight, false);
  const plate = glory(0.71 * tall, tall, 0.065 * tall, weight * 0.95);
  const foot = 0.86 * tall;
  plate.add(figure.back, 0, foot);
  const person = new Plate().add(figure.body, 0, foot).add(figure.right, 0, foot).add(figure.left, 0, foot);
  return { plate: plate.add(person), person };
}

/** The block under the feet of the one God. It stands out over the rim and carries his name. */
export function nameBlock(r: number, weight: number): Plate {
  const plate = new Plate();
  const { top, foot, half } = BLOCK;
  const face: Pt[] = [[-half * r, top * r], [half * r, top * r], [half * 0.93 * r, foot * r], [-half * 0.93 * r, foot * r]];
  const deep = r * 0.02;
  plate.shadow(new Plate().cover(face), deep, deep * 1.2, -0.86, 2.6, weight * 0.7);
  plate.form(face, weight * 1.0, weight * 2);
  if (r < 190) return plate;
  const inset = r * 0.016;
  plate.contour([[-half * r + inset * 1.4, top * r + inset], [half * r - inset * 1.4, top * r + inset], [half * 0.93 * r - inset * 1.2, foot * r - inset], [-half * 0.93 * r + inset * 1.2, foot * r - inset]], weight * 0.6, weight * 0.8, 'shade');
  return plate;
}

/** Paving before the stone, in quiet lines that run toward one point. It hides the foot of the wall. */
export function paving(frame: Frame, look: Look, weight: number): Plate {
  const plate = new Plate();
  const { width, height, narrow } = frame;
  const top = look.y + look.r * 0.985;
  const rows = 4;
  const eye: Pt = [look.x, look.y];
  plate.cover([[0, top], [width, top], [width, height + 6], [0, height + 6]]);
  for (let row = 0; row <= rows; row += 1) {
    const y = lerp(top, height + 4, (row / rows) ** 1.5);
    plate.cut([[0, y], [width * 0.5, y + 0.4], [width, y]], () => weight * (row ? 0.8 : 1.1), row ? 'shadow' : 'shade');
    if (row === rows) break;
    const next = lerp(top, height + 4, ((row + 1) / rows) ** 1.5);
    const step = width * 0.19;
    for (let stone = -8; stone <= 8; stone += 1) {
      const x = eye[0] + (stone + (row % 2 ? 0.5 : 0)) * step;
      const k0 = (y - eye[1]) / (height - eye[1]);
      const k1 = (next - eye[1]) / (height - eye[1]);
      plate.cut([[lerp(eye[0], x, k0), y], [lerp(eye[0], x, k1), next]], () => weight * 0.7, 'shadow');
    }
  }
  /* what the stone and the person throw on the ground: lines that lie flat */
  const lying = (x: number, y: number, long: number, deep: number): void => {
    const count = Math.max(3, Math.round(deep / 2.2));
    for (let row = 0; row < count; row += 1) {
      const t = row / (count - 1);
      const reach = long * Math.sin(Math.PI * (0.18 + 0.72 * t)) ** 0.7;
      plate.cut([[x - reach * 0.32, y + deep * t], [x + reach * 0.3, y + deep * t], [x + reach, y + deep * t]], weight * lerp(1.15, 0.8, t), 'shade');
    }
  };
  lying(look.x + look.r * 0.03, top + 2, look.r * 0.5, narrow ? 9 : 17);
  lying(frame.person.x, frame.person.y - (narrow ? 3 : 7), frame.person.size * 0.24, narrow ? 6 : 13);
  return plate;
}

/** The frame round the window: a sill, a lintel and two posts of stone. */
export function casing(w: number, h: number, weight: number): Plate {
  const plate = new Plate();
  const b = clamp(h * 0.045, 3.4, 8);
  plate.cover([[-b, -b], [w + b, -b], [w + b, h + b], [-b, h + b]]);
  plate.contour([[-b, -b], [w + b, -b], [w + b, h + b], [-b, h + b]], weight, weight * 1.8);
  plate.contour([[-b * 0.35, -b * 0.35], [w + b * 0.35, -b * 0.35], [w + b * 0.35, h + b * 0.35], [-b * 0.35, h + b * 0.35]], weight * 0.6, weight * 0.8);
  return plate;
}
