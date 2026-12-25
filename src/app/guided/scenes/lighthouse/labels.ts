/* The words in the picture: for every step the places that each label may take. */

import { GOLD, INK, SOFT } from '../../sceneKit';
import type { Anchor, Box, LabelLine, Spot } from '../../sceneKit';
import { BOAT, CHOICE, FACE, FIELD, GULL, ISLES, LEDGES, ROCK_Y, VEIN, WATCHER, mainSpan, onScreen } from './compose';
import type { Frame, Look } from './compose';
import type { Pt } from './engrave';
import { edgesOf, spanAt } from './mountain';
import { LAMP } from './tower';

const RIGHT_ISLE = edgesOf(ISLES[1].peak);

export interface LabelSpec {
  key: string;
  lines: LabelLine[];
  spots: Spot[];
  /** A thin line that joins the words to their thing. */
  leader?: (box: Box) => readonly (readonly [Pt, Pt])[];
  /** The words stand on a plaque that is let into the rock, or on a paper tag that hangs from it. */
  frame?: 'plaque' | 'tag';
}

const lines = (color: string, ...texts: string[]): LabelLine[] => texts.map((text) => ({ text, color }));
const strong = (color: string, ...texts: string[]): LabelLine[] => texts.map((text) => ({ text, color, weight: 600 }));
/** The first line names the thing, the others explain it. */
const named = (color: string, name: string, ...texts: string[]): LabelLine[] => [...strong(color, name), ...lines(color === GOLD ? GOLD : INK, ...texts)];

const middleOf = ({ y0, y1 }: Box): number => (y0 + y1) / 2;

export function labelsOf(step: number, frame: Frame, look: Look, raised = false): LabelSpec[] {
  const { width: w, height: h, narrow, size, row, boost, chest } = frame;
  const { s } = look;
  const edge = narrow ? 5 : 16;
  const cut = look.y;
  const at = (x: number, y: number): Pt => onScreen(look, [x, y]);
  const spot = (x: number, y: number, anchor: Anchor = 'middle'): Spot => ({ x, y, anchor });
  const [lampX, lampY] = at(...(LAMP as [number, number]));
  /** Left of the lamp room, with a short line to it. */
  const byLamp = (key: string, words: LabelLine[]): LabelSpec => {
    /* two lines reach down to the gallery */
    const room = (words.length > 1 ? 21 : 11.6) * s;
    const far = narrow ? 9 : 16;
    return {
      key,
      lines: words,
      spots: [spot(lampX - room - far, lampY - (words.length - 1) * row * 0.5 + size * 0.1, 'end')],
      leader: (box) => [[[box.x1 + 3, lampY - size * 0.2], [lampX - room + 1, lampY - size * 0.2]]],
    };
  };

  if (step === 0) {
    const [gx, gy] = at(...(GULL as [number, number]));
    const [bx, by] = at(...(BOAT as [number, number]));
    const [cx, cy] = at(...(LEDGES[0] as [number, number]));
    const top = cut + (ROCK_Y - FIELD) * s;
    return [
      byLamp('ego', strong(GOLD, 'ego')),
      { key: 'field', lines: strong(INK, 'field of consciousness'), spots: [spot(lampX, top + size + (narrow ? 9 : 24))] },
      { key: 'thought', lines: lines(INK, 'a thought'), spots: [spot(gx + 4, gy + 5 * boost * s + size + (narrow ? 1 : 5))] },
      { key: 'wish', lines: lines(INK, 'a wish'), spots: narrow ? [spot(bx - 9 * boost * s, by - 33 * boost * s, 'end'), spot(bx, by - 40 * boost * s)] : [spot(bx - 17 * boost * s, by - 24 * boost * s, 'end')] },
      { key: 'threshold', lines: lines(SOFT, 'threshold of consciousness'), spots: [spot(edge, cut + size + (narrow ? 7 : 12), 'start')] },
      {
        key: 'chest',
        lines: lines(SOFT, 'not conscious'),
        spots: narrow ? [spot(cx - 21 * chest * s, cy - 4, 'end')] : [spot(cx + 21 * chest * s, cy - 7 * s, 'start'), spot(cx - 21 * chest * s, cy - 7 * s, 'end')],
      },
    ];
  }

  if (step === 1) {
    const far = FIELD + (narrow ? 60 : 44);
    const tip = at(Math.cos(-0.94) * far, ROCK_Y + Math.sin(-0.94) * far);
    const deep = narrow ? 118 : 128;
    const [fx, fy] = at(mainSpan(deep)[1] - 4, deep);
    return [
      byLamp('ego', strong(GOLD, 'ego')),
      { key: 'widen', lines: narrow ? strong(GOLD, 'could widen', 'without end') : strong(GOLD, 'could widen without end'), spots: narrow ? [spot(w - edge, size + 5, 'end')] : [spot(tip[0] + 8, tip[1] + 4, 'start')] },
      { key: 'outside', lines: named(INK, 'unknown outside:', 'the world'), spots: [spot(edge, cut + (-34 - 47) * s - row - (narrow ? 8 : 14), 'start')] },
      {
        key: 'inside',
        lines: named(INK, 'unknown inside:', 'the unconscious'),
        spots: narrow ? [spot(w - edge, fy - row * 0.2, 'end')] : [spot(fx + 58, fy - row * 0.2, 'start')],
        /* on the phone the line runs up to the words, whatever width the type has */
        leader: (box) => {
          const y = narrow ? box.y0 + size * 0.56 : middleOf(box);
          return [[[narrow ? box.x0 + 16 : box.x0 - 4, y], [fx, y]]];
        },
      },
    ];
  }

  if (step === 2) {
    const column = narrow ? w - edge : at(LEDGES[1][0] + 31, 0)[0];
    const anchor: Anchor = narrow ? 'end' : 'start';
    const height = (index: number, lift: number): number => at(0, LEDGES[index][1])[1] + lift;
    const [vx, vy] = at(...(VEIN[Math.round(VEIN.length * 0.42)] as [number, number]));
    const flank = at(mainSpan(110)[0], 110)[0];
    const mind = cut + size + (narrow ? 5 : 12);
    /* The space between the ledge and the surface opens as the chest rises. */
    const byChest = raised
      ? spot(at(175, 0)[0], cut + 35 * s + 3, 'end')
      : spot(at(LEDGES[0][0] + 17 * frame.prize, 0)[0] + 63, height(0, 2), 'start');
    return [
      {
        key: 'body',
        lines: named(INK, 'body:', 'inner signals'),
        spots: narrow ? [spot(edge, vy + size * 0.32 - row, 'start')] : [spot(flank - 26, vy - row * 0.3, 'end')],
        leader: (box) => [[[narrow ? box.x1 - 14 : box.x1 + 5, vy], [vx - 6, vy]]],
      },
      { key: 'mind', lines: strong(INK, 'mind: contents'), spots: [spot(column, mind, anchor)] },
      {
        key: 'recall',
        lines: lines(INK, '1  recalled at will'),
        spots: [s >= 0.8 && !narrow ? byChest : spot(column, Math.max(mind + row + 1, height(0, narrow ? 5 : 2)), anchor)],
      },
      /* the rope runs down to the cave: on the phone the words stand to its right and to its left */
      {
        key: 'uninvited',
        lines: w < 700 ? lines(INK, '2  breaks in', 'uninvited') : lines(INK, '2  breaks in uninvited'),
        spots: [narrow ? spot(w - edge, height(1, 11), 'end') : spot(at(LEDGES[1][0] + 62, 0)[0], height(1, w < 700 ? -5 : 6), 'start')],
      },
      {
        key: 'never',
        lines: lines(SOFT, '3  never conscious', '(inferred)'),
        spots: [narrow ? spot(at(LEDGES[2][0] - 42, 0)[0] - 30, height(2, -12), 'end') : spot(at(LEDGES[2][0] + 32, 0)[0], at(0, 292)[1] - row - 6, 'start')],
      },
    ];
  }

  if (step === 3) {
    const r = FIELD + 13;
    const touch = at(Math.cos(-0.62) * r, ROCK_Y + Math.sin(-0.62) * r);
    const [bx, by] = at(...(WATCHER as [number, number]));
    const [, fy] = at(...(FACE as [number, number]));
    return [
      byLamp('ego', narrow ? [...strong(INK, 'ego:'), ...lines(INK, 'a part')] : strong(INK, 'ego: a part')),
      {
        key: 'self',
        lines: named(GOLD, 'the self:', 'the whole person'),
        spots: narrow ? [spot(w - edge, size + 12, 'end')] : [spot(touch[0] + 58, touch[1] - row * 0.5, 'start')],
        leader: (box) => [[narrow ? [box.x0 + 14, box.y1 - size * 0.5] : [box.x0 - 5, middleOf(box)], [touch[0] + 3, touch[1]]]],
      },
      {
        key: 'others',
        lines: lines(INK, 'seen only', 'by others'),
        spots: narrow ? [spot(edge, by + 32, 'start')] : [spot(bx + 26, (by + fy) / 2 - row * 0.4, 'end')],
      },
    ];
  }

  if (step === 4) {
    const arrow = at(LAMP[0] + Math.cos(CHOICE) * 76, LAMP[1] + Math.sin(CHOICE) * 76);
    const low = (h - cut) * 0.62;
    const side = lampX + (narrow ? 0 : 94 * s);
    return [
      /* below the beam that first follows the arrow */
      { key: 'choice', lines: lines(INK, 'free choice'), spots: [spot(arrow[0], arrow[1] + 22 * s + size + 5)] },
      {
        key: 'self',
        lines: narrow ? strong(GOLD, 'the self acts', 'on the ego') : strong(GOLD, 'the self acts on the ego'),
        spots: narrow ? [spot(w - edge, h - row - 14, 'end')] : [spot(side, cut + low, 'start')],
      },
      {
        key: 'events',
        lines: narrow ? strong(INK, 'events in the', 'outer world') : strong(INK, 'events in the outer world'),
        spots: narrow ? [spot(w - edge, size + 5, 'end')] : [spot(at(150, 0)[0], cut - 158 * s, 'start')],
      },
    ];
  }

  const isleEdge = (depth: number): number => ISLES[1].x + spanAt(RIGHT_ISLE, depth)[0];
  const gap = (mainSpan(105)[1] + isleEdge(105)) / 2;
  const [px] = at(gap, 0);
  const ground = narrow ? h * 0.76 : h * 0.79;
  const tops = cut + (ROCK_Y - 128) * s;
  return [
    { key: 'ego', lines: strong(INK, 'ego'), spots: [spot(lampX, cut + (ROCK_Y - FIELD) * s - (narrow ? 4 : 8))] },
    { key: 'people', lines: lines(SOFT, 'other people'), spots: [spot(Math.max(at(ISLES[0].x, 0)[0], edge + 40), tops - (narrow ? 4 : 8))] },
    {
      key: 'personal',
      lines: narrow ? [...strong(INK, 'personal', 'unconscious:'), ...lines(INK, 'this one life')] : named(INK, 'personal unconscious:', 'this one life'),
      spots: [spot(px, narrow ? cut + size + 4 : cut + 58)],
      leader: narrow
        ? undefined
        : (box) => {
            const y = box.y1 - size * 0.55;
            const depth = (y - cut) / s;
            const sides: readonly (readonly [Pt, Pt])[] = [[[px - 52, y], [at(mainSpan(depth)[1] - 3, 0)[0], y]], [[px + 52, y], [at(isleEdge(depth) + 3, 0)[0], y]]];
            /* where the mountains stand close to the words no line is needed */
            return sides.filter(([from, to]) => Math.abs(from[0] - to[0]) > 16);
          },
    },
    { key: 'collective', lines: named(GOLD, 'collective unconscious:', 'the same in everyone'), spots: [spot(w / 2, ground)], frame: 'plaque' },
    { key: 'hypothesis', lines: lines(SOFT, 'hypothesis'), spots: [narrow ? spot(w / 2, ground + row * 2 + 20) : spot(w / 2 + 158, ground + row * 0.5, 'start')], frame: 'tag' },
  ];
}
