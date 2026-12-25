/* Where everything stands: the wheel, the god in it, and the words in the corners or below. */

import { estimateTextWidth } from '../../sceneKit';
import { clamp } from './engrave';

export interface Frame {
  width: number;
  height: number;
  /** Hub of the wheel. */
  cx: number;
  cy: number;
  /** Radius of the wheel in pixels. */
  radius: number;
  /** Pixels for one unit; the wheel has a radius of 1000 units. */
  k: number;
  /** Weight of a plain line. */
  w: number;
  /** The words stand in the corners beside the wheel, or below it. */
  corners: boolean;
  /** Left edge and width of the words in the corners. */
  wordsX: number;
  wordsWidth: number;
  /** Upper edge of the words below the wheel, and how many lines the first of them may take. */
  wordsY: number;
  rows: number;
  /** Middle of the two buttons that turn the wheel, measured from the hub. */
  step: { x: number; y: number };
}

/** Room below the wheel for the line of words and the small line under it. */
export const BELOW = 88;
const TOP = 8;
/** The globe reaches a little below the ring. */
const FOOT = 1.024;
const LINE = 23;

export function frameOf(width: number, height: number): Frame {
  const base = (radius: number, cy: number): Omit<Frame, 'corners' | 'wordsX' | 'wordsWidth' | 'wordsY' | 'rows'> => {
    const reach = radius + 25;
    const y = Math.max(cy - reach * Math.cos(0.5), 24);
    const cos = clamp((cy - y) / reach, 0, 1);
    return {
      width, height, cx: width / 2, cy, radius, k: radius / 1000,
      w: clamp(0.62 + radius / 1050, 0.78, 1.15),
      step: { x: reach * Math.sqrt(1 - cos * cos), y: y - cy },
    };
  };
  /* wide: the wheel takes the full height, the words take the corners beside it; if need be the wheel gives way a little */
  const most = Math.min((height - TOP * 3) / (1 + FOOT), (width - 24) / 2);
  const needs = [estimateTextWidth('the two thousand years', 17), estimateTextWidth('the two thousand', 17)];
  for (const share of [1, 0.975, 0.95, 0.925]) {
    const wide = most * share;
    const cy = height / 2 - wide * ((FOOT - 1) / 2);
    const turn = base(wide, cy);
    for (let index = 0; index < needs.length && width > height && wide > 180; index += 1) {
      const up = cy - (20 + (index + 3) * LINE);
      const chord = up < wide ? Math.sqrt(wide * wide - up * up) : 0;
      const left = Math.max(width / 2 + chord + 16, width / 2 + turn.step.x + 42);
      const room = width - left - 18;
      if (room >= needs[index]) return { ...turn, corners: true, wordsX: left, wordsWidth: Math.min(room, 260), wordsY: 18, rows: index + 3 };
    }
  }
  const rows = width < 520 ? 2 : 1;
  const tall = Math.max(90, Math.min(width / 2 - 2, (height - BELOW - TOP) / (1 + FOOT)));
  return { ...base(tall, TOP + tall), corners: false, wordsX: 16, wordsWidth: width - 32, wordsY: TOP + tall * (1 + FOOT) + (rows > 1 ? 7 : 14), rows };
}
