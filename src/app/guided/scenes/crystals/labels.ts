/* The words in the picture: for every view the places that each label may take. */

import { GOLD, INK, SOFT } from '../../sceneKit';
import type { LabelLine, Spot } from '../../sceneKit';
import { AGES, FAMILY, chainOf, rowOf, solidsOf, standOf } from './compose';
import type { Art, Frame, Look } from './compose';
import { clamp } from './engrave';
import type { Pt } from './engrave';

export interface LabelSpec {
  key: string;
  lines: LabelLine[];
  spots: Spot[];
}

/** Views that have words of their own. The fourth step has two: the open chain and the closed ring. */
export const VIEWS = ['family', 'shadow', 'chain', 'open', 'closed', 'ages', 'round'] as const;
export type View = (typeof VIEWS)[number];

/** Step in which a view belongs, counted from 0. */
export const VIEW_STEP: Record<View, number> = { family: 0, shadow: 1, chain: 2, open: 3, closed: 3, ages: 4, round: 5 };

const two = (first: string, second: string, color = INK): LabelLine[] => [{ text: first, color, weight: 600 }, { text: second, color: color === INK ? SOFT : color }];
const one = (text: string, color = INK): LabelLine[] => [{ text, color }];

export function labelsOf(view: View, frame: Frame, look: Look, art: Art, size: number): LabelSpec[] {
  const { width: w, height: h, narrow, brief } = frame;
  const mid = w / 2;
  const edge = narrow ? 5 : 12;
  const spot = (x: number, y: number, anchor: Spot['anchor'] = 'middle'): Spot => ({ x, y, anchor });
  const points = chainOf(look);
  const solids = solidsOf(frame, look, points, [look.yaw, look.yaw, look.yaw, look.yaw]);
  const stands = (index: number): Pt[] => FAMILY.map((_, corner) => standOf(solids[index], corner, look.reach).at);

  if (view === 'family') {
    const at = stands(0);
    const under = (corner: number): number => at[corner][1] + (narrow ? 9 : 17) + size;
    const [, tip] = points;
    const top = points[0][1] - art.god.size * 0.8;
    return [
      { key: 'anthropos', lines: narrow ? one('Anthropos', GOLD) : two('Anthropos,', 'the higher Adam', GOLD), spots: [spot(mid + art.god.size * (narrow ? 0.6 : 0.62), top + (narrow ? size * 0.6 : 0), 'start')] },
      { key: 'moses', lines: one('Moses'), spots: [spot(at[0][0], under(0))] },
      { key: 'zipporah', lines: brief ? one('Zipporah') : two('Zipporah,', 'wife of Moses'), spots: [spot(at[1][0] + size * (narrow ? 1.35 : 1), under(1)), spot(w - edge, under(1), 'end')] },
      { key: 'jethro', lines: brief ? one('Jethro') : two('Jethro,', 'father of Zipporah'), spots: [spot(at[2][0] - look.peopleSize * 0.37, at[2][1] - look.peopleSize * (narrow ? 0.62 : 0.72), 'end')] },
      { key: 'miriam', lines: brief ? one('Miriam') : two('Miriam,', 'sister of Moses'), spots: [spot(at[3][0], under(3)), spot(edge, under(3), 'start')] },
      { key: 'man', lines: narrow ? one('man') : two('man,', 'the lower Adam'), spots: [spot(tip[0] - art.man.size * 0.4, tip[1] + art.man.size * 0.54, 'end')] },
    ];
  }
  if (view === 'shadow') {
    const at = stands(1);
    const tall = look.peopleSize;
    const [, joint, tip] = points;
    const coil = look.coilSize;
    return [
      { key: 'man', lines: narrow ? one('man', GOLD) : one('man, the lower Adam', GOLD), spots: [spot(joint[0] + (narrow ? 13 : 24), joint[1] + (narrow ? size * 0.35 : -8), 'start')] },
      { key: 'moses', lines: narrow ? one('Moses') : one('Moses as her husband'), spots: [spot(at[0][0] + (narrow ? tall * 0.17 : 14 + tall * 0.32), narrow ? h - 7 : at[0][1] + tall * 0.9, 'start')] },
      { key: 'zipporah', lines: narrow ? [{ text: 'Ethiopian', color: INK }, { text: 'woman', color: INK }] : [{ text: 'the Ethiopian', color: INK }, { text: 'woman', color: INK }], spots: narrow ? [spot(w - 3, at[1][1] + tall + size + 1, 'end')] : [spot(at[1][0] + 36, at[1][1] + tall * 0.5, 'start')] },
      { key: 'jethro', lines: narrow ? [{ text: 'the lower', color: INK }, { text: 'Jethro', color: INK }] : two('the lower Jethro,', 'heathen priest'), spots: [narrow ? spot(at[2][0] - 10 - tall * 0.24, at[2][1] + size * 1.25, 'end') : spot(at[2][0] - 40, at[2][1] + tall * 0.2, 'end')] },
      { key: 'miriam', lines: brief ? one('leprous Miriam') : two('the negative Miriam,', 'the leper'), spots: brief ? [narrow ? spot(edge, at[3][1] + tall * 1.12 + size + 3, 'start') : spot(at[3][0] + tall * 0.5, at[3][1] + tall * 1.12 + size + 8, 'end')] : [spot(at[3][0] - 36, at[3][1] + tall * 0.4, 'end')] },
      { key: 'serpent', lines: one('serpent'), spots: [spot(tip[0] - coil * (brief ? 0.62 : 0.8), tip[1] + coil * (brief ? -0.05 : 0.3), 'end')] },
    ];
  }
  if (view === 'chain') {
    const x = mid + (narrow ? clamp(0.027 * w, 8, 12) : 24);
    const low = art.ball.r + (narrow ? 6 : 10);
    const left = narrow ? edge + 4 : Math.max(edge, mid - h * 0.32 - size * 7.3);
    const names = ['Anthropos', 'man', 'serpent', 'stone', 'rotundum'];
    return [
      ...names.map((name, index): LabelSpec => ({
        key: name.toLowerCase(),
        lines: one(name, index === 0 || index === 4 ? GOLD : INK),
        spots: [
          index === 4
            ? spot(mid + (brief ? -low : low), points[4][1] + size * 0.35, brief ? 'end' : 'start')
            : index === 2
              ? spot(mid + look.coilSize * 0.74, points[index][1] + Math.min(size + 2, h / 19), 'start')
              : spot(x, points[index][1] + size * 0.35 - (index === 3 && narrow ? clamp((272 - h) / 4, 2.5, 5.5) : index === 0 ? 2 : 0), 'start'),
        ],
      })),
      { key: 'christ', lines: one('Christ'), spots: [spot(edge, points[2][1] - (narrow ? 8 : 12), 'start')] },
      { key: 'devil', lines: one('devil', SOFT), spots: [spot(w - edge, points[2][1] - (narrow ? 8 : 12), 'end')] },
      { key: 'rivers', lines: one('four rivers', SOFT), spots: [spot(left, Math.max(h * 0.545, points[2][1] + size + 0.5), 'start')] },
      { key: 'elements', lines: one('four elements', SOFT), spots: [spot(left, h * (narrow ? 0.886 : 0.854), 'start')] },
    ];
  }
  if (view === 'open') {
    const [x, y] = frame.peak;
    return [{ key: 'highest', lines: one(narrow ? 'Anthropos, the highest' : 'Anthropos, the highest point'), spots: [spot(x, y - (narrow ? 9 : 15))] }];
  }
  const [cx, cy] = frame.middle;
  const thick = art.ring(look.ringSize).half;
  const out = look.ringSize + thick * 2.1;
  if (view === 'closed' || view === 'round') {
    const letters = view === 'round';
    const side = out + (narrow ? 5 : 14);
    /* beside the middle of the two arrows */
    const arc = [(out + 11) * 0.7 + 14, (out + 11) * 0.72];
    const names = letters ? ['A: Anthropos', 'B: shadow', 'C: serpent', 'D: stone'] : ['Anthropos and rotundum', 'man', 'serpent', 'stone'];
    const stack = (text: string): LabelLine[] => (letters && narrow ? [{ text: text.slice(0, 2), color: INK, weight: 600 }, { text: text.slice(3), color: INK }] : one(text));
    return [
      { key: 'top', lines: one(names[0], GOLD), spots: [spot(cx, cy - out - (narrow ? 9 : 18))] },
      { key: 'right', lines: stack(names[1]), spots: [spot(cx + side, cy + size * 0.35, 'start')] },
      { key: 'bottom', lines: one(names[2]), spots: [spot(cx, cy + out + size + (narrow ? 2 : 8))] },
      { key: 'left', lines: stack(names[3]), spots: [spot(cx - side, cy + size * 0.35, 'end')] },
      ...(letters
        ? []
        : [
            { key: 'descent', lines: narrow ? [{ text: 'descent', color: SOFT }, { text: 'into nature', color: SOFT }] : one('descent into nature', SOFT), spots: [narrow ? spot(w - edge, cy - out * 0.84, 'end') : spot(cx + arc[0], cy - arc[1], 'start')] },
            { key: 'ascent', lines: narrow ? [{ text: 'ascent', color: SOFT }, { text: 'to spirit', color: SOFT }] : one('ascent to spirit', SOFT), spots: [narrow ? spot(edge, cy - out * 0.84, 'start') : spot(cx - arc[0], cy - arc[1], 'end')] },
          ]),
    ];
  }
  /* the ages: one label at each corner of the picture, clockwise from the upper right */
  const low = h - (narrow ? 6 : 14);
  const high = size + (narrow ? 4 : 10);
  const places = [spot(w - edge, high, 'end'), spot(w - edge, low, 'end'), spot(edge, low, 'start'), spot(edge, high, 'start')];
  return AGES.map((age, index) => ({
    key: age.key,
    lines: `${index + 1} ${age.name}`.split(/ (?=early Christians)/).map((text) => ({ text, color: INK })),
    spots: [places[index]],
  }));
}
