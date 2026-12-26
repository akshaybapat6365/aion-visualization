/* The words in the picture, and the sentences under it. */

import { GOLD, INK, SOFT, estimateTextWidth } from '../../sceneKit';
import type { Anchor, LabelLine } from '../../sceneKit';
import { BLOCK, GOD_FOOT, GOD_SIZE, MARK_STEP, figureAt, heartOf, labelSizeOf, markAt, rowOf } from './compose';
import type { Frame, Look } from './compose';
import { clamp, smooth } from './engrave';
import type { Pt } from './engrave';
import { seasonOf } from './land';
import { SEATED } from './throne';
import { shaftOf } from './bars';

export interface LabelSpec {
  key: string;
  lines: LabelLine[];
  x: number;
  y: number;
  anchor: Anchor;
  /** A thin line that joins the label to its thing. The last point carries a dot. */
  leader?: readonly Pt[];
  /** The words follow the rim of the wheel: radius and direction of their middle. */
  arc?: { r: number; angle: number };
  /** 0 to 1; a label that is less present is fainter. */
  shown?: number;
}

/** A plain thin line between two words or things. */
export interface Tie {
  key: string;
  from: Pt;
  to: Pt;
  color: string;
}

/* ---------- what the marker says ---------- */

/** The gold bar has only one word, and finds more or less of it. */
function firstAnswer(low: number): string {
  if (low < 0.12) return 'good';
  if (low < 0.36) return 'a little less good';
  if (low < 0.66) return 'less good';
  return 'still a little good';
}

/** The second bar has two ends. */
function secondAnswer(low: number): string {
  if (low < 0.42) return 'good';
  return low < 0.58 ? 'neither' : 'evil';
}

/** How solid the gray figure is when the marker stands at this place. */
export const bodyAt = (low: number): number => smooth(0, 0.9, low);

export type Words = readonly [string, string];

export const SENTENCES: readonly Words[] = [
  ['The whole stone.', 'Christ sits in the center. The person carries a cracked copy of him within.'],
  ['The stone breaks.', 'Christ rises without shadow. The same figure hangs below in gray: the Antichrist.'],
  ['One color.', 'The gold runs out and ends as an empty outline. The gray figure loses its body.'],
  ['', ''],
  ['One stone again.', 'Right hand gold, left hand gray: both sides belong to one God.'],
  ['All four sides.', 'The gold half is perfect. Only the whole wheel is complete.'],
];

export function markSentence(low: number): Words {
  const place = { summer: 'Summer meadow.', autumn: 'Bare autumn field.', winter: 'Arctic winter.' }[seasonOf(low)];
  const [a, b] = [firstAnswer(low), secondAnswer(low)];
  if (a === b) return [place, `Both bars say: ${a}.`];
  return [place, `The first bar says: ${a}. The second says: ${b === 'neither' ? 'neither good nor evil' : b}.`];
}

export const SUMMARIES: readonly string[] = [
  'A great round stone relief, the self, stands before the wall of a church. In its center sits Christ in gold on a throne, and around him are the signs of the four gospel writers: angel, eagle, lion and ox. A person of today stands before it and carries a small gold copy of him in the breast, the copy in the soul, damaged by a jagged black crack.',
  'The four signs have faded away. The stone has broken across the middle, and a black gap lies between the halves. In the upper half sits Christ in gold. In the lower half hangs the same enthroned figure, equally large, upside down and gray, the Antichrist.',
  'Beside the broken stone stands a tall bar, the doctrine that evil is only a lack of good. It is solid gold at the top, for God, the highest good, and thins downward to an empty outline. Of the gray figure, evil, only a thin outline is left.',
  'One marker runs through two bars at the same height. The first, the doctrine, is gold and runs out downward. The second, human experience, is gold above and gray below. As the marker comes down, a summer meadow turns into Arctic ice. There the first bar says still a little good, the second says evil, and the gray figure in the stone is solid again.',
  'The stone is whole again, and one God fills it and raises both open hands. His right hand, on the left of the picture, is gold and stands for good and mercy. His left hand is gray and stands for evil and justice. The two bars are now pillars at the edges.',
  'The wheel has four poles: good at the top, evil at the bottom, spiritual on the left, material on the right. The gold Christ sits in the half toward good and spiritual, the gray Antichrist hangs head down in the other. A small person, the ego, hangs where the two axes cross. A gold arc marks the perfection of Christ, and an unbroken ring around the whole wheel marks the completeness of the self.',
];

/* ---------- places ---------- */

const text = (words: string, color = INK, weight = 500): LabelLine => ({ text: words, color, weight });

function edgePoint(look: Look, angle: number, share = 1): Pt {
  return [look.x + Math.cos(angle) * look.r * share, look.y + Math.sin(angle) * look.r * share];
}

/** A point on the outline of one of the two enthroned figures. */
function onFigure(look: Look, way: 1 | -1, dx: number, dy: number): Pt {
  const { x, y, tall } = figureAt(look, way);
  return [x + dx * tall, y + dy * tall * way];
}

export function labelsOf(step: number, frame: Frame, low: number): LabelSpec[] {
  const { width: w, height: h, narrow, tight } = frame;
  const look = frame.looks[step];
  const size = labelSizeOf(frame);
  const row = rowOf(size);
  const edge = narrow ? 5 : 16;
  const first = edge + size * 0.78;
  const last = h - edge - size * 0.22;
  const wide = (words: string, weight = 500): number => estimateTextWidth(words, size, weight);
  const mid = (y: number): number => y - size * 0.32;
  const { x, y, r } = look;

  if (step === 0) {
    const [hx, hy] = heartOf(frame);
    const s = frame.person.size / 7.5;
    const [ex, ey] = edgePoint(look, narrow ? -2.5 : -2.56);
    const cx = narrow ? hx + 1.5 * s : hx + 1.55 * s;
    const cy = last - row;
    return [
      { key: 'self', lines: [text('the self:', INK, 600), text('the whole person')], x: edge, y: first, anchor: 'start', leader: [[edge + wide('the whole person') + 7, mid(first + row)], [ex, ey]] },
      {
        key: 'christ',
        lines: narrow ? [text('Christ: true', GOLD, 600), text('image of', GOLD), text('God', GOLD)] : [text('Christ: the true', GOLD, 600), text('image of God', GOLD)],
        x: w - edge,
        y: first,
        anchor: 'end',
        leader: narrow ? [[w - edge - wide('image of') - 6, mid(first + row)], [x + 0.2 * r, y - 0.54 * r]] : [[w - edge - wide('Christ: the true', 600) - 8, mid(first + row * 0.4)], [x + 0.17 * r, y - 0.6 * r]],
      },
      { key: 'copy', lines: [text('the copy in the soul:', GOLD), text('damaged', GOLD)], x: cx, y: cy, anchor: 'start', leader: [[cx + (narrow ? 4 : 10), cy - size], [hx + 0.42 * s, hy + 0.66 * s]] },
      {
        key: 'four',
        lines: narrow ? [text('four gospel', SOFT), text('writers', SOFT)] : [text('signs of the four', SOFT), text('gospel writers', SOFT)],
        x: w - edge,
        y: last - row,
        anchor: 'end',
        leader: narrow ? [[w - edge - 26, last - row - size], [x + 0.6 * r, y + 0.36 * r]] : [[w - edge - 46, last - row - size], [x + 0.66 * r, y + 0.37 * r]],
      },
    ];
  }
  if (step === 1) {
    const upper = { ...look, y: y - look.gap / 2 };
    const lower = { ...look, y: y + look.gap / 2 };
    return [
      { key: 'christ', lines: [text('Christ: light', GOLD, 600), text('without shadow', GOLD)], x: edge, y: first, anchor: 'start', leader: [[edge + wide('without shadow') + 6, mid(first + row * 0.6)], onFigure(look, 1, -0.57, -0.52)] },
      { key: 'heaven', lines: [text('kingdom', INK), text('of heaven', INK)], x: w - edge, y: first, anchor: 'end', leader: [[w - edge - wide('of heaven') - 6, mid(first + row * 0.6)], edgePoint(upper, narrow ? -0.93 : -0.85, 0.985)] },
      { key: 'split', lines: [text('split', INK, 600)], x, y: h / 2 + size * 0.34, anchor: 'middle' },
      { key: 'antichrist', lines: [text('Antichrist: the', SOFT, 600), text('shadow of the self', SOFT)], x: edge, y: last - row, anchor: 'start', leader: [[edge + wide('Antichrist: the', 600) + 6, mid(last - row)], onFigure(look, -1, -0.57, -0.52)] },
      { key: 'damned', lines: [text('world of', SOFT), text('the damned', SOFT)], x: w - edge, y: last - row, anchor: 'end', leader: [[w - edge - wide('the damned') - 6, mid(last - row * 0.5)], edgePoint(lower, narrow ? 0.93 : 0.85, 0.985)] },
    ];
  }
  if (step === 2 || step === MARK_STEP) {
    const bar = { x: look.barX, top: look.top, foot: look.foot, half: look.half, weight: 1 };
    const [y0, y1] = shaftOf(bar);
    const body = step === 2 ? 0 : bodyAt(low);
    const state = body < 0.1 ? 'evil: only a lack' : body < 0.9 ? 'evil: takes shape' : 'evil: real';
    const lack: LabelSpec = {
      key: 'gray',
      lines: [text(state, body < 0.9 ? SOFT : INK, 600)],
      x: edge,
      y: last,
      anchor: 'start',
      leader: [[edge + wide(state, 600) + 6, mid(last)], onFigure(look, -1, narrow ? -0.16 : -0.49, narrow ? -0.93 : -0.64)],
    };
    if (step === 2) {
      return [
        { key: 'privatio', lines: [text('privatio boni', INK, 600), text('God: the highest good', GOLD)], x: look.barX, y: look.top - (narrow ? 12 : 16) - row, anchor: 'middle' },
        { key: 'less', lines: [text('less good', GOLD)], x: look.barX + look.half * 1.7 + 6, y: y1 - (y1 - y0) * 0.05, anchor: 'start' },
        lack,
      ];
    }
    const mark = markAt(look, low);
    const side = look.half * 1.36 + (narrow ? 4 : 8);
    const room = look.barX - side - (x + r) - 4;
    const answers = room < wide('little good', 600)
      ? { good: ['good'], 'a little less good': ['less', 'good'], 'less good': ['less', 'good'], 'still a little good': ['still a', 'little', 'good'] }[firstAnswer(low)] ?? []
      : { good: ['good'], 'a little less good': ['a little', 'less good'], 'less good': ['less good'], 'still a little good': ['still a', 'little good'] }[firstAnswer(low)] ?? [];
    const second = secondAnswer(low);
    /* the middle of the second bar in full words, in as many lines as the place beside it asks for */
    const beside = w - edge - look.twinX - side;
    const middle = [['neither good', 'nor evil'], ['neither', 'good', 'nor evil'], ['neither']];
    const seconds = second !== 'neither' ? [second] : middle.find((lines) => lines.every((words) => wide(words, 600) <= beside)) ?? ['neither'];
    const above = look.top - (narrow ? 7 : 14);
    const stacked = (wide('privatio boni', 600) + wide('human experience', 600)) / 2 + 18 > look.twinX - look.barX;
    const inset = stacked ? Math.max(0, ((wide('privatio', 600) + wide('experience', 600)) / 2 + 14 - (look.twinX - look.barX)) / 2) : 0;
    const level = (lines: string[]): number => mark + size * 0.34 - ((lines.length - 1) * row) / 2;
    return [
      { key: 'privatio', lines: stacked ? [text('privatio', INK, 600), text('boni', INK, 600)] : [text('privatio boni', INK, 600)], x: look.barX - inset, y: above - (stacked ? row : 0), anchor: 'middle' },
      { key: 'human', lines: stacked ? [text('human', INK, 600), text('experience', INK, 600)] : [text('human experience', INK, 600)], x: look.twinX + inset, y: above - (stacked ? row : 0), anchor: 'middle' },
      { key: 'good', lines: [text('good', GOLD)], x: look.twinX + side, y: y0 + size, anchor: 'start', shown: second === 'good' ? 0 : 1 },
      { key: 'first', lines: answers.map((words) => text(words, GOLD, 600)), x: look.barX - side, y: level(answers), anchor: 'end' },
      { key: 'second', lines: seconds.map((words) => text(words, second === 'good' ? GOLD : second === 'evil' ? INK : SOFT, 600)), x: look.twinX + side, y: level(seconds), anchor: 'start' },
      { key: 'warm', lines: [text('still warm?', GOLD)], x: frame.window.x + (narrow ? 6 : 12), y: frame.window.y + frame.window.h - (narrow ? 6 : 12), anchor: 'start', shown: seasonOf(low) === 'winter' ? 1 : 0 },
      lack,
    ];
  }
  if (step === 4) {
    const start = look.barX + look.half * 1.75 + (narrow ? 4 : 12);
    const head = (GOD_SIZE * r) / SEATED;
    const [px, py] = [2.62 * head, y + GOD_FOOT * r - 5.0 * head];
    const top = narrow ? 14 : 30;
    const low_ = h - (narrow ? 5 : 17);
    const down = narrow ? 5 : 8;
    const lean = narrow ? 14 : 18;
    return [
      { key: 'good', lines: [text('good', GOLD, 600)], x: start, y: top, anchor: 'start', leader: [[start + lean, top + down], [x - px, py - 0.75 * head]] },
      { key: 'evil', lines: [text('evil', SOFT, 600)], x: w - start, y: top, anchor: 'end', leader: [[w - start - lean, top + down], [x + px, py - 0.75 * head]] },
      { key: 'homilies', lines: [text('Clementine Homilies', INK)], x: w / 2, y: top, anchor: 'middle' },
      { key: 'mercy', lines: [text('mercy', GOLD, 600)], x: start, y: low_, anchor: 'start', leader: [[start + lean, low_ - size - down + 3], [x - px, py + 0.35 * head]] },
      { key: 'justice', lines: [text('justice', SOFT, 600)], x: w - start, y: low_, anchor: 'end', leader: [[w - start - lean, low_ - size - down + 3], [x + px, py + 0.35 * head]] },
      { key: 'rabbinic', lines: [text('rabbinic sayings', INK)], x: w / 2, y: low_, anchor: 'middle' },
      { key: 'one', lines: [text('one God', INK, 600)], x, y: y + ((BLOCK.top + BLOCK.foot) / 2) * r + size * 0.35, anchor: 'middle' },
    ];
  }
  const [near, far] = ringsOf(look, tight);
  const beside = narrow ? 4 : 10;
  const over = tight ? 4 : 7;
  const bottom = y + near + size + (tight ? 2 : 5);
  /* round a small wheel the bent words turn a little farther from the word at the top */
  const bend = ((wide('Christ: perfection', 600) + wide('good', 600)) / 2 + 8) / (far + over);
  return [
    { key: 'top', lines: [text(narrow ? 'good' : 'GOOD', GOLD, 600)], x, y: y - far - (tight ? 6 : 9), anchor: 'middle' },
    { key: 'bottom', lines: [text(narrow ? 'evil' : 'EVIL', SOFT, 600)], x, y: bottom, anchor: 'middle' },
    { key: 'left', lines: [text(narrow ? 'spiritual' : 'SPIRITUAL', GOLD, 600)], x: x - far - beside, y: y + size * 0.34, anchor: 'end' },
    { key: 'right', lines: [text(narrow ? 'material' : 'MATERIAL', SOFT, 600)], x: x + near + beside, y: y + size * 0.34, anchor: 'start' },
    { key: 'perfection', lines: [text('Christ: perfection', GOLD, 600)], x, y, anchor: 'middle', arc: { r: far + over, angle: -Math.max(0.75 * Math.PI, 0.5 * Math.PI + bend) } },
    { key: 'completeness', lines: [text('the self: completeness', INK, 600)], x, y: bottom + row + (tight ? 4 : 8), anchor: 'middle' },
    { key: 'antichrist', lines: [text('Antichrist', SOFT)], x: w - edge, y: bottom, anchor: 'end', leader: [[w - edge - wide('Antichrist') - 6, mid(bottom)], onFigure(look, -1, 0.3, -0.62)] },
    { key: 'ego', lines: [text('ego', INK, 600)], x: x - (narrow ? 0.18 : 0.14) * r, y: y + (narrow ? 0.125 : 0.1) * r, anchor: 'end' },
  ];
}

/** Radius of the ring round the whole wheel, and of the gold one round the half of Christ. */
export const ringsOf = (look: Look, tight: boolean): readonly [number, number] => [look.r + (tight ? 4 : 6), look.r + (tight ? 10 : 15)];

export interface Room {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The places that the words of a step need for themselves on the wall and on the ground. */
export function roomsOf(step: number, frame: Frame, low: number): Room[] {
  const size = labelSizeOf(frame);
  const [aside, over] = frame.narrow ? [7, 2] : [14, 4];
  return labelsOf(step, frame, low).filter(({ arc, shown = 1 }) => !arc && shown > 0.3).map(({ lines, x, y, anchor }) => {
    const wide = Math.max(...lines.map(({ text: words, weight }) => estimateTextWidth(words, size, weight ?? 500)));
    const x0 = anchor === 'end' ? x - wide : anchor === 'middle' ? x - wide / 2 : x;
    return { x: x0 - aside, y: y - size * 0.8 - over, w: wide + 2 * aside, h: rowOf(size) * (lines.length - 1) + size * 1.06 + 2 * over };
  });
}

/** Lines that join two words of a pair, and the line from the soul to the stone. */
export function tiesOf(step: number, frame: Frame): Tie[] {
  const look = frame.looks[step];
  if (step === 0) {
    const [hx, hy] = heartOf(frame);
    const s = frame.person.size / 7.5;
    return [{ key: 'link', from: [hx + 0.62 * s, hy - 0.1 * s], to: [look.x - 0.372 * look.r, look.y - 0.06 * look.r], color: GOLD }];
  }
  if (step !== 4) return [];
  const size = labelSizeOf(frame);
  const start = look.barX + look.half * 1.75 + (frame.narrow ? 4 : 12);
  const gap = frame.narrow ? 6 : 12;
  const row = (y: number, left: string, middle: string, right: string): Tie[] => {
    const half = estimateTextWidth(middle, size, 500) / 2;
    const at = y - size * 0.32;
    const [a, b] = [start + estimateTextWidth(left, size, 600), frame.width - start - estimateTextWidth(right, size, 600)];
    return [
      { key: `${left}-tie`, from: [a + gap, at], to: [frame.width / 2 - half - gap, at], color: GOLD },
      { key: `${right}-tie`, from: [frame.width / 2 + half + gap, at], to: [b - gap, at], color: SOFT },
    ];
  };
  const narrow = frame.narrow;
  return [...row(narrow ? 14 : 30, 'good', 'Clementine Homilies', 'evil'), ...row(frame.height - (narrow ? 5 : 17), 'mercy', 'rabbinic sayings', 'justice')];
}

/** Share of the way down for a place on the picture. */
export function lowAt(look: Look, y: number): number {
  const [a, b] = [markAt(look, 0), markAt(look, 1)];
  return clamp((y - a) / (b - a));
}
