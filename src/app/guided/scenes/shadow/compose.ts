/*
 * The measures of the house, from the attic beam down to the floor of the cave,
 * and the place from which each of the six pictures looks at it. Heights are
 * shares of the height of the frame, places from left to right shares of its
 * width, so that a frame of any size is laid out by the same rules.
 */

import type { Pt } from './engrave';
import { HEADS } from './people';
import type { WallLight } from './wall';

/** Heights in the house, as shares of the height of the frame. */
export const LEVEL = {
  beam: 0.045,
  /** Where wall and floor meet, where people stand, the front edge of the floor, and the underside of its joists. */
  wall: 0.53,
  stand: 0.573,
  front: 0.602,
  under: 0.632,
  /** The store cellar: where its wall ends, where things stand, and the rock on which it is built. */
  back: 0.816,
  store: 0.838,
  rock: 0.862,
} as const;

/** Places from left to right, as shares of the width. */
export const PLACE = {
  shadow: 0.21,
  man: 0.44,
  chair: 0.586,
  table: [0.608, 0.762],
  jug: 0.638,
  lamp: 0.703,
  other: 0.868,
  anima: 0.61,
  animus: 0.722,
} as const;

/** Where the man stands: before the shadow he shrinks back, in the outburst he is flung forward. */
export const manAt = (frame: Frame, step: number): number => (step === 1 ? (frame.narrow ? 0.532 : 0.5) : step === 2 ? 0.455 : PLACE.man) * frame.width;

/** The two dim figures on the ledge, and the gold one that has come forward: height, and the ground under the feet. */
export const LEDGE = { size: 0.152, foot: 1.077 } as const;
export const FORWARD = { x: 0.632, size: 0.262, foot: 1.35 } as const;

/** The gap in the boards through which the shadow falls. */
export const GAP: readonly [number, number] = [0.112, 0.312];

export interface Frame {
  width: number;
  height: number;
  narrow: boolean;
  weight: number;
  /** Height of a grown man and of his shadow, in pixels, and one head of each. */
  man: number;
  shade: number;
  head: number;
  shadeHead: number;
  /** The top of the table, the flame of the lamp and the two sides of the door. */
  table: number;
  flame: Pt;
  door: readonly [number, number];
  light: WallLight;
  /** How bright the house is where the lamp does not reach: 1, and less on a plate, where only the man and his shadow stand in the light. */
  dusk: number;
}

export function frameOf(width: number, height: number, plain = false): Frame {
  const narrow = width < 560;
  const man = 0.33 * height;
  const shade = 0.742 * height;
  const flame: Pt = [PLACE.lamp * width, 0.35 * height];
  return {
    width, height, narrow,
    weight: narrow ? 0.72 : width < 760 ? 0.9 : 1.05,
    man, shade,
    head: man / HEADS,
    shadeHead: shade / HEADS,
    table: (LEVEL.stand - 0.139) * height,
    flame,
    door: [width - 0.15 * height, width - 0.012 * height],
    light: plain
      ? { x: flame[0], y: flame[1], reach: 0.2 * width, low: 0.03, high: 0.4, lift: { x: 0.26 * width, y: 0.3 * height, reach: 0.36 * height, more: 0.8 } }
      : { x: flame[0], y: flame[1], reach: 0.62 * width, low: 0.4, high: 1.15, lift: { x: PLACE.shadow * width, y: LEVEL.store * height - 6.8 * (shade / HEADS), reach: 0.3 * height, more: 0.42 } },
    dusk: plain ? 0.4 : 1,
  };
}

/** How far the drawing of the house reaches beyond the frame of the plain view, as shares. */
export const EDGE = { left: -0.09, right: 1.09, top: -0.05, low: 1.42 } as const;

/** The point of the house in the upper left corner of the picture, as shares, and the enlargement. */
export interface Camera {
  x: number;
  y: number;
  zoom: number;
}

const HOUSE = 0;
const ROOM = 1;
const MEETING = 2;
const DEPTH = 3;
export const VIEW_OF_STEP = [HOUSE, ROOM, ROOM, MEETING, MEETING, DEPTH] as const;

export function cameras(frame: Frame): Camera[] {
  return [
    { x: -0.0745, y: -0.03, zoom: 0.87 },
    frame.narrow ? { x: 0.012, y: 0.008, zoom: 1.2 } : { x: 0.014, y: 0, zoom: 1.12 },
    { x: 0.03, y: 0, zoom: 1.03 },
    { x: -0.068, y: 0.262, zoom: 0.88 },
  ];
}

export const mixCamera = (a: Camera, b: Camera, t: number): Camera => {
  /* the enlargement changes evenly for the eye, and the middle of the view moves evenly */
  const zoom = a.zoom * (b.zoom / a.zoom) ** t;
  const middle = (camera: Camera): Pt => [camera.x + 0.5 / camera.zoom, camera.y + 0.5 / camera.zoom];
  const [p, q] = [middle(a), middle(b)];
  return { x: p[0] + (q[0] - p[0]) * t - 0.5 / zoom, y: p[1] + (q[1] - p[1]) * t - 0.5 / zoom, zoom };
};
