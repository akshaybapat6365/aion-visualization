/* The words in the picture: for every step the places that each label may take. */

import { GOLD, INK, SOFT, estimateTextWidth } from '../../sceneKit';
import type { Box, LabelLine, Spot } from '../../sceneKit';
import { HEIGHTS, NAMES, PAN_DEEP, SEATS, balanceOf, borderTop, borderX, heightOf, mandalaOf, medalsOf, onBeam, rigOf, scaleOf, skyAt, skyOf, sunAngle, stacked, sunSize, tagAt, twinOf, underBeam, weightOf } from './compose';
import type { Frame, Look } from './compose';
import { POST } from './balance';
import { ORB } from './cast';
import { smooth } from './engrave';
import type { Pt } from './engrave';

export interface LabelSpec {
  key: string;
  lines: LabelLine[];
  spots: Spot[];
  /** A thin line that joins the words to their thing. */
  leader?: (box: Box) => readonly [Pt, Pt];
  opacity?: number;
}

const FINISHED = [99, 99, 99, 99, 99, 99] as const;

const lines = (color: string, ...texts: string[]): LabelLine[] => texts.map((text) => ({ text, color }));
const strong = (color: string, ...texts: string[]): LabelLine[] => texts.map((text) => ({ text, color, weight: 600 }));

/** Labels that stay in their places. The fourth step has its own, see `pieceLabels`. */
export function labelsOf(step: number, frame: Frame, look: Look, tagWidths: readonly number[]): LabelSpec[] {
  const { width: w, height: h, k, narrow, size, row } = frame;
  const edge = narrow ? 5 : 14;
  const spot = (x: number, y: number, anchor: Spot['anchor'] = 'middle'): Spot => ({ x, y, anchor });
  const rig = rigOf(frame, look, { story: FINISHED, seconds: 0, night: 0 });
  const { left, right, q } = rig;

  if (step === 0) {
    const line = borderX(rig);
    const head = borderTop(rig, 1) - 8 * k;
    const under = PAN_DEEP * k + size + (narrow ? 1 : 3);
    return [
      { key: 'ego', lines: narrow ? strong(INK, 'ego: the', 'conscious world') : strong(INK, 'ego: the conscious world'), spots: [spot(left.x, left.y + under)] },
      { key: 'self', lines: narrow ? strong(INK, 'self: the whole', 'personality') : strong(INK, 'self: the whole personality'), spots: [spot(right.x + (narrow ? 16 : 10 * k), right.y + under)] },
      { key: 'inflation', lines: strong(INK, 'inflation'), spots: [narrow ? spot(left.x + 96 * k, head - row - 3) : spot(left.x - 59 * k, left.y - 188 * k, 'end')] },
      { key: 'border', lines: lines(GOLD, 'clear border'), spots: [spot(line + (narrow ? 10 : 0), head)] },
      { key: 'projections', lines: lines(INK, 'withdrawn', 'projections'), spots: [spot(look.px + (narrow ? 14 : 34 * k), rig.y + (narrow ? 132 : 161) * k, 'start')] },
      ...(!narrow ? [{ key: 'others', lines: lines(SOFT, 'other people'), spots: [spot(look.px + 125 * k, rig.y + 495 * k + size)] }] : []),
    ];
  }
  if (step === 1) {
    const twin = twinOf(frame, look, -1, 1);
    const foot = twin.rig.y + POST * twin.k;
    const level = balanceOf(frame);
    const top = foot + (narrow ? 19 : 46 * k);
    const brief = w < 700;
    const first = w * (narrow ? 0.2 : 0.18);
    const beside = k >= 0.8;
    const remedy = (way: number, offset: number) => beside
      ? spot(w / 2 + way * 136 * k, twin.rig.right.y - offset * k - row + size * 0.35)
      : spot(w / 2 + way * Math.max(33, w / 2 - twin.rig.right.x), Math.max(size + 3, twin.rig.right.hook[1] - 2 * row - 12));
    return [
      { key: 'lost', lines: brief ? strong(INK, 'the self swallows', 'the ego') : strong(INK, 'the self swallows the ego'), spots: [spot(first, top)] },
      { key: 'attention', lines: lines(GOLD, 'remedy:', 'attention,', 'patience'), spots: [remedy(-1, 80)] },
      { key: 'taken', lines: brief ? strong(INK, 'the ego swallows', 'the self') : strong(INK, 'the ego swallows the self'), spots: [spot(w - first, top)] },
      { key: 'defeat', lines: lines(GOLD, 'remedy:', 'moral', 'defeat'), spots: [remedy(1, 53)] },
      { key: 'balance', lines: strong(GOLD, 'balance'), spots: [spot(level.x, level.y + POST * scaleOf(frame) * k + size + (narrow ? 4 : 15 * k))] },
    ];
  }
  if (step === 2) {
    return [
      ...NAMES.map((name, index): LabelSpec => {
        const { x, y } = tagAt(frame, rig, index, tagWidths[index]);
        return { key: index ? 'god' : 'nature', lines: lines(INK, name), spots: [spot(x + (index ? -1 : 1) * (narrow ? 2 : 4), y + size * 0.35)] };
      }),
      { key: 'conflict', lines: narrow ? strong(INK, 'conflict', 'of duty') : strong(INK, 'conflict of duty'), spots: [spot(left.x + (narrow ? 27 : 62 * q), left.y - 200 * q - (narrow ? row : 0), 'start')] },
      { key: 'decision', lines: narrow ? strong(GOLD, 'the decision', 'arrives') : strong(GOLD, 'the decision arrives'), spots: [spot(left.x - (narrow ? 4 : 0), left.y + PAN_DEEP * q + size + (narrow ? 0 : 2))] },
      { key: 'free', lines: lines(INK, 'how free? nobody can say'), spots: [spot(look.px, stacked(frame) ? h - 7 : tagAt(frame, rig, 0, tagWidths[0]).y + size * 0.35)] },
    ];
  }
  if (step === 4) {
    const ring = mandalaOf(frame);
    const low = narrow ? h - 7 - row : ring.y + ring.r * 1.07 + 18 * k + size;
    const reach = (angle: number, out: number): Pt => [ring.x + Math.sin(angle) * out * ring.r, ring.y - Math.cos(angle) * out * ring.r];
    return [
      { key: 'chaos', lines: lines(INK, 'disorientation'), spots: [spot(edge, narrow ? 16 : 18 * k + size, 'start')] },
      { key: 'shell', lines: strong(SOFT, 'self'), spots: [spot(w * 0.115, ring.y - ring.r * 0.74)], leader: ({ x1, y1 }) => [[x1 - 3, y1 + 2], [ring.x - ring.r * 1.11, ring.y - ring.r * 0.48]] },
      { key: 'mandala', lines: strong(GOLD, 'mandala:', 'symbol of order'), spots: [spot(w - edge, narrow ? 16 : 18 * k + size, 'end')], leader: ({ x0, y1 }) => [[x0 + (narrow ? 14 : 6), y1 + (narrow ? 1 : 3)], reach(narrow ? 0.9 : 0.82, 0.955)] },
      { key: 'point', lines: strong(GOLD, 'first a point'), spots: [narrow ? spot(edge, h - 7, 'start') : spot(edge, h - 16, 'start')] },
      { key: 'god', lines: narrow ? lines(INK, 'cannot be told apart', 'from the God-image') : lines(INK, 'cannot be told apart from the God-image'), spots: [spot(narrow ? w * 0.53 : w / 2, low)] },
    ];
  }
  const medals = medalsOf(frame);
  const texts: readonly (readonly string[])[] = narrow
    ? [['underworld figure:', 'shadow'], ['divine couple:', 'anima, animus'], ['highest unity:', 'self']]
    : [['dark figure of', 'the underworld:', 'shadow'], ['divine couple:', 'anima and', 'animus'], ['highest unity:', 'self']];
  return [
    { key: 'word', lines: strong(INK, 'self'), spots: [spot(left.x - (narrow ? 3 : 4 * q), left.y - 27 * q + size * 0.35)] },
    { key: 'name', lines: lines(INK, 'a mere name'), spots: [spot(left.x, left.y + PAN_DEEP * q + size + (narrow ? 0 : 2))] },
    { key: 'experience', lines: strong(GOLD, 'the experience'), spots: [spot(right.x, right.y + PAN_DEEP * q + size + (narrow ? 0 : 2))] },
    ...medals.map(({ x, y, r }, index): LabelSpec => {
      const last = texts[index].length - 1;
      const all = texts[index].map((text, at): LabelLine => (at >= (index === 1 && !narrow ? 1 : last) ? { text, color: INK, weight: 600 } : { text, color: SOFT }));
      return { key: ['underworld', 'couple', 'unity'][index], lines: all, spots: [narrow ? spot(x, y + r + size + 3) : spot(x + r + 14 * k, y + size * 0.35 - (last * row) / 2, 'start')] };
    }),
  ];
}

const PIECE_LINES = [['ego'], ['shadow'], ['anima or animus'], ['self']] as const;

/** The words of the fourth step move with the beam, the sun and the moon. */
export function pieceLabels(frame: Frame, look: Look, night: number): LabelSpec[] {
  const { width: w, height: h, k, narrow, size, row } = frame;
  const rig = rigOf(frame, { ...look, a0: 0, a2: 0, a3: 1, a5: 0 }, { story: FINISHED, seconds: 0, night });
  const specs: LabelSpec[] = [];
  const gap = (narrow ? 5 : 9 * k) + size;
  const brief = w < 800;
  const last = h - 8 - (brief ? row : 0);
  let floor = 0;
  let animaRight = 0;
  PIECE_LINES.forEach((words, index) => {
    const gold = (index === 0 && weightOf(0, night) > 3.3) || (index === 3 && weightOf(3, night) > 3.3);
    const texts = index === 2 ? ['anima or', 'animus'] : [...words];
    /* the two in the middle stand under the scrolls that carry the beam */
    const inner = index === 1 || index === 2;
    const free = inner ? rig.y + SEATS[index] * rig.q * Math.sin(rig.tilt) + 43 * rig.q + size : underBeam(rig, SEATS[index]) + gap;
    /* in a low picture these two lines move up a little, away from the two at the foot */
    const y = narrow && index === 2 ? Math.max(free - 13, Math.min(free, last - row - 14)) : free;
    /* and clear of the head of the column, the last one also of the words before it */
    const wide = Math.max(...texts.map((text) => estimateTextWidth(text, size, 600))) / 2;
    const seat = rig.x + Math.sign(SEATS[index]) * Math.max(Math.abs(SEATS[index]) * rig.q, inner ? 42 * rig.q + 3 + wide : 0);
    const x = narrow && index === 3 ? Math.max(seat, animaRight + 9 + wide) : seat;
    if (index === 2) {
      floor = y + row;
      animaRight = x + wide;
    }
    specs.push({ key: ['ego', 'shadow', 'anima', 'self'][index], lines: strong(gold ? GOLD : INK, ...texts), spots: [{ x, y, anchor: 'middle' }] });
  });
  const sky = skyOf(frame);
  const r = sunSize(frame);
  const angle = sunAngle(night);
  for (const [key, at] of [['day', angle], ['night', angle + Math.PI]] as const) {
    const [x, y] = skyAt(sky, at);
    const shown = smooth(0.42, 0.62, Math.sin(at));
    specs.push({ key, lines: strong(INK, key), spots: [{ x: x + (key === 'day' ? 2.05 * r + 5 : 1.3 * r + (narrow ? 14 : 13)), y: y + size * 0.35, anchor: 'start' }], opacity: shown });
  }
  const tall = HEIGHTS[3] * k;
  const [ox, oy] = onBeam(rig, SEATS[3], -ORB.y * tall);
  const small = heightOf(weightOf(3, night)) * k;
  specs.push({ key: 'by-night', lines: narrow ? lines(INK, 'the self', 'by night') : lines(INK, 'the self by night'), spots: [{ x: ox, y: narrow ? oy - 6 : (oy - ORB.r * tall + (oy - ORB.y * tall - small)) / 2 + size * 0.35, anchor: 'middle' }], opacity: 1 - smooth(0, 0.12, night) });
  const [kx, ky] = onBeam(rig, SEATS[0], tall);
  specs.push({ key: 'by-day', lines: narrow ? lines(INK, 'the ego', 'by day') : lines(INK, 'the ego by day'), spots: [{ x: kx + tall * 0.13 + 2, y: ky + (narrow ? size * 0.3 : tall * 0.06 + size * 0.5), anchor: 'start' }], opacity: smooth(0.88, 1, night) });
  const [cx, cy] = onBeam(rig, SEATS[3] - 70, 0);
  const [sx, sy] = onBeam(rig, SEATS[3] + 50, 0);
  const low = Math.max(underBeam(rig, SEATS[3]) + gap + (narrow ? row * 1.4 : 38 * k), floor + row + (narrow ? 1 : 5 * k));
  /* the line to the cat keeps clear of the words beside it */
  const catLine = Math.max(cx + (narrow ? 6 : 0), animaRight + 4);
  /* Leave the chain descending from the right hook clear on small screens. */
  const middle = (cx + sx) / 2 - (narrow ? 29 : 26 * k);
  specs.push({
    key: 'lowly',
    lines: brief ? lines(INK, 'the highest in', 'a lowly form') : lines(INK, 'the highest in a lowly form'),
    spots: [{ x: middle, y: Math.min(low, last), anchor: 'middle' }],
    leader: ({ x0, y0 }) => [[Math.max(x0 + 6, catLine), y0], [catLine, cy + 3 * k]],
    opacity: smooth(0.86, 1, night),
  });
  specs.push({ key: 'lowly-stone', lines: [], spots: [{ x: middle, y: low, anchor: 'middle' }], leader: () => [[Math.min(sx, middle + (brief ? 40 : 86)), Math.min(low, last) - size], [sx, sy + 3 * k]], opacity: smooth(0.86, 1, night) });
  return specs;
}

