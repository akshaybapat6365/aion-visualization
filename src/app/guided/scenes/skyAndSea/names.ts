/* The six names of the threads: where each word stands, and the field around it that answers to a finger. */

import { estimateTextWidth } from '../../sceneKit';
import type { Box, Spot } from '../../sceneKit';
import { THREADS } from './compose';
import type { Pt } from './engrave';

/** Height of a field, and its least width. */
const FINGER = 40;
/** The lower row of the key reaches this far over the edge of the picture, so that both rows can stand close. */
const OVER = 12;

export interface NameField {
  name: string;
  spot: Spot;
  /** The room of the word itself. */
  word: Box;
  field: Box;
}

const wordBox = (x0: number, wide: number, y: number, size: number): Box => ({ x0, y0: y - 0.8 * size, x1: x0 + wide, y1: y + 0.26 * size });

/** Two rows of three names on screens too narrow for a label on each thread. */
export function keyFields(width: number, height: number, size: number): NameField[] {
  const inset = (width - Math.min(width - 20, 26 * size)) / 2;
  const middleOfRows = height + OVER - FINGER;
  return [0, 3].flatMap((start) => {
    const names = THREADS.slice(start, start + 3).map(({ name }, i) => `${start + i + 1} ${width < 340 ? name.replace(' and ', ' & ') : name}`);
    const [a, b, c] = names.map((name) => estimateTextWidth(name, size, 600));
    const middle = (width + a - c) / 2;
    const y = start ? height - 10 : middleOfRows - 5;
    const spots: Spot[] = [{ x: inset, y, anchor: 'start' }, { x: middle, y, anchor: 'middle' }, { x: width - inset, y, anchor: 'end' }];
    const words = [wordBox(inset, a, y, size), wordBox(middle - b / 2, b, y, size), wordBox(width - inset - c, c, y, size)];
    return names.map((name, i) => ({
      name,
      spot: spots[i],
      word: words[i],
      field: {
        x0: i ? (words[i - 1].x1 + words[i].x0) / 2 : Math.max(0, words[i].x0 - 20),
        y0: start ? middleOfRows : middleOfRows - FINGER,
        x1: i < 2 ? (words[i].x1 + words[i + 1].x0) / 2 : Math.min(width, words[i].x1 + 20),
        y1: start ? middleOfRows + FINGER : middleOfRows,
      },
    }));
  });
}

/** The names on the threads, in three rows. A field takes its room where no other word stands: the highest row above it, the others below. */
export function tagFields(tags: readonly Pt[], size: number, rowHeight: number): NameField[] {
  const near = Math.min(FINGER, rowHeight) / 2;
  return THREADS.map(({ name }, index) => {
    const [x, middle] = tags[index];
    const wide = estimateTextWidth(name, size, 600);
    const y = middle + 0.35 * size;
    const side = Math.max(8, (FINGER - wide) / 2);
    const top = middle - (index === 2 || index === 3 ? FINGER - near : near);
    return {
      name,
      spot: { x, y, anchor: 'middle' },
      word: wordBox(x - wide / 2, wide, y, size),
      field: { x0: x - wide / 2 - side, y0: top, x1: x + wide / 2 + side, y1: top + FINGER },
    };
  });
}
