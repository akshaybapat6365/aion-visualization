/* The words in the picture: for every step the places that each label may take. */

import { GOLD, INK, SOFT, estimateTextWidth } from '../../sceneKit';
import type { LabelLine, Spot } from '../../sceneKit';
import { CARRIER_PLACES, cast, holding, innerX, locketAt, onSag, relief, sag, square, tangle } from './compose';
import type { Frame, Threads } from './compose';
import type { Pt } from './engrave';
import type { Strand } from './strand';
import { PORTRAITS } from './figures';
import { HALF_LOCKET, VISAGES } from './things';

export interface LabelSpec {
  key: string;
  lines: LabelLine[];
  spots: Spot[];
  /** The place that a thin line joins to the words. */
  lead?: Pt;
}

export const labelSizeOf = (frame: Frame): number => (frame.narrow ? 13 : frame.width < 760 ? 14 : 15);
export const rowOf = (size: number): number => size + 3;

/** The ring before the name of a woman: its radius and the room that it takes. */
export const ringOf = (narrow: boolean): { r: number; room: number } => (narrow ? { r: 3.4, room: 10 } : { r: 5, room: 17 });

/** Height of the switch in the square of the last picture. */
export const SWITCH = 42;

/** The first of the two lines in that square, and the middle of the switch under them: a low picture sets them closer. */
export function inSquare(frame: Frame): { words: number; four: number } {
  const { narrow, ground } = frame;
  const { top } = square(frame);
  const size = labelSizeOf(frame);
  const tall = ground - top;
  const under = rowOf(size) + 0.24 * size;
  const gap = (tall - SWITCH - under - 0.72 * size) / 3;
  const words = top + Math.min((narrow ? 1.75 : 2.6) * size, gap + 0.72 * size);
  return { words, four: Math.max(top + (narrow ? 0.66 : 0.6) * tall, words + under + Math.min(6, gap) + SWITCH / 2) };
}

/** The names of the three women, as the picture and the buttons over them show them. */
export const CARRIER_NAMES = ['mother', 'first love', 'later love'] as const;

const lines = (color: string, ...texts: string[]): LabelLine[] => texts.map((text) => ({ text, color }));
const spot = (x: number, y: number, anchor: Spot['anchor'] = 'middle'): Spot => ({ x, y, anchor });

/** Where a strand first comes to a height, looked for from one share of its length on. */
function crossing(strand: Strand | null, y: number, from = 0): number {
  if (!strand) return 0;
  const count = strand.x.length;
  for (let index = Math.max(1, Math.floor(from * count)); index < count; index += 1) {
    if ((strand.y[index - 1] - y) * (strand.y[index] - y) <= 0) return strand.x[index];
  }
  return strand.x[count - 1];
}

export function labelsOf(step: number, frame: Frame, course: Threads, size: number): LabelSpec[] {
  const { width: w, height: h, narrow, ground, gold, net, spin, seat } = frame;
  const people = cast(frame, step, 0);
  const band = ground + size * 1.36;
  const row = rowOf(size);
  const edge = narrow ? 4 : 10;
  /* the free halves of the cave on both sides of the spinner */
  const left = (0.03 * w + frame.hang[0]) / 2;
  const right = (seat + 1.8 * spin + 0.97 * w) / 2;
  const deep = 0.9 * h;
  const under = (x: number): Spot[] => [spot(x, band), spot(x + 0.02 * w, band), spot(x - 0.02 * w, band)];

  if (step === 0) {
    const x = 0.535 * w;
    const arc = crossing(course.his, 0.2 * h, 0.05);
    return [
      { key: 'son', lines: lines(INK, 'the son'), spots: under(people.son.x) },
      { key: 'mother', lines: lines(INK, 'the real mother'), spots: [spot(people.mother.x, band), spot(w - edge, band, 'end')] },
      { key: 'imago', lines: lines(GOLD, 'mother-imago:', 'his inner picture'), spots: [spot(x + 1.4 * gold, 0.17 * h, 'start'), spot(x + 1.4 * gold, 0.13 * h, 'start')] },
      { key: 'projection', lines: lines(GOLD, 'projection'), spots: [spot(arc + (narrow ? 8 : 13), 0.2 * h + size * 0.9, 'start'), spot(arc + (narrow ? 8 : 13), 0.17 * h + size, 'start')] },
      { key: 'life', lines: lines(SOFT, 'real life'), spots: [spot(0.087 * w, 0.495 * h + size * 0.34)] },
      { key: 'spinner', lines: lines(SOFT, narrow ? 'Spinning Woman:' : 'Spinning Woman (Maya):', 'spins illusion'), spots: [spot(seat + 1.95 * spin, deep - row * 0.5, 'start'), spot(w - edge, deep - row * 0.5, 'end')] },
      { key: 'unconscious', lines: lines(SOFT, 'unconscious'), spots: [spot(left, deep), spot(left, deep + 0.02 * h)] },
    ];
  }
  if (step === 1) {
    const x = innerX(frame);
    const portraits = w < 700 ? [] : PORTRAITS.map(([, y], index): LabelSpec => ({
      key: VISAGES[index], lines: lines(GOLD, VISAGES[index]),
      spots: [spot(x - (1.19 + 0.12 * index) * gold, ground + y * gold + 0.34 * size, 'end')],
    }));
    /* from the right to the left, so that every ring keeps clear of the name before it */
    const ring = ringOf(narrow);
    let limit = w - (narrow ? 3 : edge);
    const names = [...CARRIER_PLACES.keys()].reverse().map((index): LabelSpec => {
      const name = index === 0 && w >= 700 ? 'mother: first carrier' : CARRIER_NAMES[index];
      const wide = estimateTextWidth(name, size);
      const end = Math.min(limit, CARRIER_PLACES[index] * w + (wide + ring.room) / 2);
      limit = end - wide - ring.room - (narrow ? 5 : 12);
      return { key: `carrier-${index}`, lines: lines(INK, name), spots: [spot(end - wide, band, 'start')] };
    });
    return [
      { key: 'anima', lines: lines(GOLD, 'anima: image of', 'woman in a man'), spots: [0.16, 0.18, 0.145, 0.2].map((y) => spot(x + (narrow ? 0.84 : 1.5) * gold, y * h, 'start')) },
      ...portraits,
      ...names,
      { key: 'many', lines: narrow ? lines(GOLD, 'one image,', 'many carriers') : lines(GOLD, 'one image, many carriers'), spots: [spot(right, narrow ? deep - row * 0.5 : deep)] },
      { key: 'unconscious', lines: lines(SOFT, 'unconscious'), spots: [spot(left, deep), spot(left, deep + 0.02 * h)] },
    ];
  }
  if (step === 2) {
    const [kx, ky] = tangle(frame);
    const twoRows = w < 700;
    const names = band + (narrow ? 0 : 3);
    return [
      { key: 'man', lines: lines(INK, 'man'), spots: [spot(people.man.x + 0.041 * w, names)] },
      { key: 'woman', lines: lines(INK, 'woman'), spots: [spot(people.lady.x - 0.052 * w, names)] },
      { key: 'anima', lines: narrow ? lines(GOLD, 'anima', 'Eros') : twoRows ? lines(GOLD, 'anima, Eros:', 'relating') : lines(GOLD, 'anima, Eros: relating'), spots: [spot(0.166 * w, names)] },
      { key: 'animus', lines: narrow ? lines(GOLD, 'animus', 'Logos') : twoRows ? lines(GOLD, 'animus, Logos:', 'knowing') : lines(GOLD, 'animus, Logos: knowing'), spots: [spot((narrow ? 0.822 : 0.798) * w, names)] },
      {
        key: 'father', lines: lines(SOFT, 'father:', 'first carrier'),
        spots: [narrow ? spot(w - edge - 1, 0.208 * h - row, 'end') : spot(people.father.x, ground - frame.person * 0.855 - row)],
        lead: narrow ? [people.father.x, ground - frame.person * 0.82] : undefined,
      },
      { key: 'animosity', lines: lines(GOLD, 'animosity'), spots: [spot(kx, ky + 0.05 * h * 1.55 + size), spot(kx, ky - 0.05 * h * 1.5 - 4)] },
      { key: 'way', lines: twoRows ? lines(INK, 'way to the', 'unconscious') : lines(INK, 'way to the unconscious'), spots: [spot(0.37 * w, twoRows ? 0.891 * h : deep)] },
    ];
  }
  if (step === 3) {
    const { x, y, rx } = locketAt(frame);
    const wide = rx * (HALF_LOCKET + 1) + (narrow ? 4 : 11);
    /* on the smallest phones the two names stand in two lines */
    const small = w < 376;
    const heads = ground - (small ? 7.15 : 7.1) * net;
    /* the words that both point at stand between their hands */
    const hands = ground - (5.6 * frame.person) / 7.5 + size * 0.36;
    return [
      { key: 'right-his', lines: lines(INK, '“I am right”'), spots: under(people.man.x + (narrow ? 10 : 0)) },
      { key: 'right-hers', lines: lines(INK, '“I am right”'), spots: under(people.lady.x - (narrow ? 10 : 0)) },
      { key: 'animus', lines: small ? lines(GOLD, 'her', 'animus') : lines(GOLD, 'her animus'), spots: [0, -0.03, 0.03, 0.07].map((k) => spot(people.man.x + 1.05 * net, heads + k * h, 'start')) },
      { key: 'anima', lines: small ? lines(GOLD, 'his', 'anima') : lines(GOLD, 'his anima'), spots: [0, -0.03, 0.03, -0.075].map((k) => spot(people.lady.x - 1.05 * net, heads + k * h, 'end')) },
      { key: 'cause', lines: narrow ? lines(INK, 'cause seems', 'outside') : lines(INK, 'cause seems outside'), spots: [spot(0.5 * w, hands + (narrow ? 0.094 : 0.053) * h)] },
      { key: 'pictured', lines: lines(GOLD, 'the father', 'he pictures'), spots: [narrow ? spot(edge, y - row * 0.1, 'start') : spot(x - wide, y - row * 0.1, 'end')] },
      { key: 'real', lines: lines(INK, 'the real', 'father'), spots: [spot(x + wide, y, 'start'), spot(x + wide, y + row * 0.3, 'start')] },
    ];
  }
  if (step === 4) {
    const { half, thick } = relief(frame);
    const outer = 0.5 * w - half - thick * 0.75;
    const [hx, hy] = holding(frame, 1);
    const joint = onSag(sag(frame, 1), 0.58);
    const token = narrow ? ground - frame.person * 1.12 - 5 : joint[1] - size * 2.22;
    const low = hy + 1.38 * gold + size;
    return [
      { key: 'mood', lines: lines(GOLD, 'a mood'), spots: [spot(outer - (narrow ? 5 : 12), token, 'end')], lead: joint },
      { key: 'opinion', lines: lines(GOLD, 'an opinion'), spots: [spot(w - outer + (narrow ? 5 : 12), token, 'start')], lead: [w - joint[0], onSag(sag(frame, -1), 0.58)[1]] },
      { key: 'integrated-his', lines: lines(INK, 'integrated'), spots: narrow ? [spot(edge, band, 'start')] : [spot((hx + outer) / 2 - 10, low), spot(edge, band, 'start')] },
      { key: 'integrated-hers', lines: lines(INK, 'integrated'), spots: narrow ? [spot(w - edge, band, 'end')] : [spot(w - (hx + outer) / 2 + 10, low), spot(w - edge, band, 'end')] },
      { key: 'syzygy', lines: lines(GOLD, 'syzygy: divine pair'), spots: [spot(0.5 * w, band)] },
      { key: 'archetypes', lines: lines(GOLD, 'archetypes:', 'act on', 'their own'), spots: (narrow ? [0.445, 0.46, 0.43] : [0.5, 0.47, 0.53]).map((k) => spot(0.5 * w + 0.08 * gold, k * h)) },
      { key: 'examples', lines: lines(SOFT, 'like Hermes and Aphrodite', 'Christ and the Church'), spots: [spot(narrow ? left : right, deep - row * 0.4)] },
    ];
  }
  const { left: x0, right: x1, top, size: head } = square(frame);
  return [
    { key: 'man', lines: lines(INK, 'man'), spots: [spot(people.man.x, band)] },
    { key: 'woman', lines: lines(INK, 'woman'), spots: [spot(people.lady.x, band)] },
    { key: 'world', lines: lines(SOFT, 'in the world'), spots: [spot(0.5 * w, band)] },
    { key: 'beyond', lines: narrow ? lines(SOFT, 'beyond', 'consciousness') : lines(SOFT, 'beyond consciousness'), spots: [spot((x0 + 2.15 * head + x1 - 2.15 * head) / 2, top - size * 0.55 - (narrow ? row : 0))] },
    { key: 'quaternio', lines: lines(GOLD, 'marriage quaternio:', 'a pattern for the self'), spots: [spot(0.5 * w, inSquare(frame).words)] },
  ];
}

/** Names of the two gold figures on the square, for the man and for the woman. */
export function cornersOf(frame: Frame, hers: boolean): LabelSpec[] {
  const { left, right, top, size: head } = square(frame);
  const y = top - 3.1 * head;
  return [
    { key: 'corner-left', lines: hers ? lines(GOLD, 'Chthonic', 'Mother') : lines(GOLD, 'anima'), spots: [spot(left - 1.12 * head, y, 'end')] },
    { key: 'corner-right', lines: hers ? lines(GOLD, 'animus') : frame.narrow ? lines(GOLD, 'Wise', 'Old Man') : lines(GOLD, 'Wise Old Man'), spots: [spot(right + 1.12 * head, y, 'start')] },
  ];
}
