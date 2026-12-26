/* The words in the picture: for every step the places that each label may take. */

import { GOLD, INK, SOFT, estimateTextWidth } from '../../sceneKit';
import type { LabelLine, Spot } from '../../sceneKit';
import { GLASS_MARK, angleOf, polar } from './clockwork';
import { LAST_STOP, LAST_YEAR, RAY, RIM, cardinalAt, glassAt, greatAt, kingName, on } from './compose';
import type { Art, Frame, Look } from './compose';
import { clamp } from './engrave';

export interface LabelSpec {
  key: string;
  lines: LabelLine[];
  spots: Spot[];
  size?: number;
}

export interface Lead {
  key: string;
  from: readonly [number, number];
  to: readonly [number, number];
  color: string;
}

const lines = (color: string, ...texts: string[]): LabelLine[] => texts.map((text) => ({ text, color }));
const spot = (x: number, y: number, anchor: Spot['anchor'] = 'middle'): Spot => ({ x, y, anchor });

/** A single column under the question, with a line from each name to its crown. */
export function crownColumn({ width, height, narrow }: Frame, look: Look, size: number) {
  const left = narrow ? 17 : Math.max(28, look.x - 1.98 * look.r - estimateTextWidth('a first Antichrist?', size) - 14);
  const names = [
    { key: 'luther', name: 'Luther', year: 1520, y: 0.415 * height },
    { key: 'mohammed', name: 'Mohammed', year: 622, y: (narrow ? 0.825 : 0.81) * height },
    { key: 'nero', name: 'Nero', year: 60, y: height - (narrow ? 12 : 24) },
  ];
  const x = left - (narrow ? 11 : 15);
  const y = names[0].y - size * 0.35;
  const end = names[2].y - size * 0.35;
  const hook = narrow ? 6 : 9;
  const bracket = `M${x + hook} ${y}Q${x} ${y} ${x} ${y + hook}V${end - hook}Q${x} ${end} ${x + hook} ${end}M${x} ${names[1].y - size * 0.35}h${hook}`;
  return { left, names, bracket, wrap: width < 700 };
}

/** The four corners of the panel, between its frame and the ring of doors. */
function corner(frame: Frame, look: Look, size: number, rows: number, side: -1 | 1, low: boolean): Spot {
  const { width: w, height: h, narrow } = frame;
  const edge = narrow ? 6 : 1.38 * look.r;
  const x = narrow ? (side < 0 ? edge : w - edge) : look.x + side * edge;
  const y = low ? Math.min(h - (narrow ? 7 : 12), look.y + 1.4 * look.r) - (rows - 1) * (size + 3) : Math.max(narrow ? 5 : 8, look.y - 1.43 * look.r) + size;
  return spot(x, y, side < 0 ? 'start' : 'end');
}

export function labelsOf(step: number, frame: Frame, look: Look, art: Art, size: number): LabelSpec[] {
  const { width: w, height: h, narrow } = frame;
  const short = w < 760;
  const row = size + 3;
  const edge = narrow ? 6 : 16;
  const ring = (year: number, r: number): readonly [number, number] => on(look, polar(angleOf(year), r));

  if (step === 0) {
    return [
      { key: 'turn', lines: narrow ? lines(GOLD, 'the Church', 'splits') : lines(GOLD, '16th century:', 'the Church splits'), spots: [corner(frame, look, size, 2, -1, false)] },
      { key: 'second', lines: narrow ? lines(INK, 'second fish:', 'outward') : lines(INK, 'second fish:', 'movement outward'), spots: [corner(frame, look, size, 2, 1, false)] },
      { key: 'first', lines: narrow ? lines(INK, 'first fish:', 'upward') : lines(INK, 'first fish:', 'striving upward'), spots: [corner(frame, look, size, 2, -1, true)] },
      { key: 'next', lines: narrow ? lines(SOFT, 'the Water', 'Carrier') : lines(SOFT, 'next:', 'the Water Carrier'), spots: [corner(frame, look, size, 2, 1, true)] },
      { key: 'point', lines: narrow ? lines(GOLD, 'spring', 'point') : lines(GOLD, 'spring point'), spots: [spot(look.x - (narrow ? 0.025 : 0.08) * look.r, look.y - 0.38 * look.r, 'start')] },
    ];
  }
  if (step === 1) {
    const head = 0.984 * h - 1.05 * art.writerSize;
    const [x, y] = ring(LAST_YEAR, RIM + 0.03);
    return [
      { key: 'letter', lines: lines(INK, '1558: letter', 'to Henry II'), spots: [spot(edge, head - row - (narrow ? 5 : 12), 'start')] },
      { key: 'date', lines: short ? lines(GOLD, '1792: Church', 'attacked,', 'age renewed') : lines(GOLD, '1792: the Church attacked,', 'the age renewed'), spots: [spot(edge, narrow ? 17 : 0.09 * h, 'start')] },
      { key: 'landing', lines: [{ text: String(LAST_YEAR), color: GOLD, weight: 600 }], size: size + 2, spots: [spot(x + size * 0.65, y - 3, 'start')] },
      { key: 'king', lines: short ? lines(INK, 'second', 'Antichrist') : lines(INK, 'second Antichrist'), spots: [spot(...kingName(frame), narrow ? 'end' : 'middle')] },
    ];
  }
  if (step === 2) {
    const [ax, ay] = ring(1414, RIM + 0.06);
    const [mx, my] = ring(1693, RAY);
    const [cx] = cardinalAt(art);
    const r = art.glass.radius;
    const [x, y] = glassAt(look, r);
    const large = size + (narrow ? 1 : 5);
    const date = (year: number, side: number, color: string): LabelSpec => ({
      key: `year-${year}`, lines: [{ text: String(year), color, weight: 600 }], size: large,
      spots: [spot(x + side * r * GLASS_MARK, y + r * 0.28 + large * 0.35)],
    });
    return [
      { key: 'ailly', lines: lines(GOLD, '1414: d’Ailly'), spots: [spot(ax - (narrow ? 7 : 14), ay - 3, 'end')] },
      { key: 'nostradamus', lines: lines(INK, '1558: Nostradamus'), spots: [spot(ax - (narrow ? 6 : 8), 0.18 * h, 'end')] },
      { key: 'meet', lines: lines(INK, '1693: due to meet'), spots: [spot(mx - (narrow ? 5 : 9), my - 1, 'end')] },
      { key: 'cardinal', lines: lines(INK, 'Cardinal', 'Pierre d’Ailly'), spots: [spot(cx, 0.46 * h - row - (narrow ? 7 : 15))] },
      date(LAST_STOP, -1, GOLD),
      date(LAST_YEAR, 1, INK),
      { key: 'interval', lines: lines(INK, `${LAST_YEAR - LAST_STOP} years`), size: large - 1, spots: [spot(x, y + 0.58 * r + 0.35 * (large - 1))] },
      { key: 'saturn', lines: lines(INK, 'Saturn'), spots: [spot(look.x - (narrow ? 0.42 : 0.36) * look.r, look.y + (narrow ? 0.28 : 0.29) * look.r)] },
      { key: 'jupiter', lines: lines(INK, 'Jupiter'), spots: [spot(look.x + 0.318 * look.r, look.y + (narrow ? 0.445 : 0.225) * look.r)] },
    ];
  }
  if (step === 4) {
    const { light } = art.north;
    const under = light[1] + 0.13 * h + size;
    return [
      { key: 'north', lines: [{ text: 'N', color: GOLD, weight: 600 }], spots: [spot(look.x, look.y - 1.1 * look.r)] },
      { key: 'east', lines: lines(SOFT, 'E'), spots: [spot(look.x + 1.15 * look.r, look.y + size * 0.36)] },
      { key: 'west', lines: lines(SOFT, 'W'), spots: [spot(look.x - 1.15 * look.r, look.y + size * 0.36)] },
      { key: 'devil', lines: lines(INK, 'north wind:', 'the devil'), spots: [spot(0.76 * w, 0.488 * h + size, 'start')] },
      { key: 'vision', lines: narrow ? lines(GOLD, 'Ezekiel’s', 'vision of God') : lines(GOLD, 'Ezekiel’s vision of God'), spots: [spot(w - edge, under, 'end')] },
    ];
  }
  if (step === 5) {
    const { left, names, wrap } = crownColumn(frame, look, size);
    const [fx, fy] = greatAt(frame);
    const long = art.greatLong;
    /* in a very low picture the line to Nero ends where the last words would stand */
    const crowded = narrow && h < 240;
    return [
      { key: 'first', lines: wrap ? lines(SOFT, 'a first', 'Antichrist?') : lines(SOFT, 'a first Antichrist?'), spots: [spot(left, names[0].y - row * (wrap ? 2.6 : 1.8), 'start')] },
      ...names.map(({ key, name, y }) => ({ key, lines: lines(INK, name), spots: [spot(left, y, 'start')] })),
      { key: 'king', lines: short ? lines(INK, 'second', 'Antichrist') : lines(INK, 'second Antichrist'), spots: [spot(...kingName(frame), narrow ? 'end' : 'middle')] },
      { key: 'voice', lines: narrow ? lines(GOLD, 'mouthpiece of his age') : lines(GOLD, 'mouthpiece of the antichristian age'), spots: [...(crowded ? [] : [spot(fx + (narrow ? 0.05 : 0.19) * long, narrow ? h - 9 : fy + 0.19 * 1.62 * long + size)]), spot(w - edge, h - (narrow ? 8 : 14), 'end')] },
    ];
  }
  return [];
}

/** Thin lines that lead from a word to the thing it names. */
export function leadsOf(step: number, frame: Frame, look: Look, size: number, art: Art): Lead[] {
  const { height: h, narrow } = frame;
  const ring = (angle: number, r: number): readonly [number, number] => on(look, polar(angle, r));
  const DEG = Math.PI / 180;
  if (step === 0) {
    const start = narrow ? 1.5 : 1.62;
    return [
      { key: 'point', from: on(look, [narrow ? -0.065 : -0.11, -0.425]), to: ring(angleOf(look.handYear) + 0.107, 0.68), color: GOLD },
      { key: 'first', from: ring(-135 * DEG, start), to: ring(-135 * DEG, 0.84), color: SOFT },
      { key: 'second', from: ring(44 * DEG, start), to: ring(37 * DEG, 0.79), color: SOFT },
      { key: 'next', from: ring(135 * DEG, start), to: ring(135 * DEG, 0.84), color: SOFT },
    ];
  }
  if (step === 2) {
    const [x] = ring(angleOf(1414), RIM + 0.06);
    const start = Math.max(estimateTextWidth('1558: Nostradamus', size) + 10, x);
    return [{ key: 'nostradamus', from: [start, 0.18 * h - size * 0.3], to: ring(angleOf(1558), RIM + 0.035), color: INK }];
  }
  if (step === 4) {
    return [{ key: 'devil', from: [frame.width * 0.75, 0.488 * h + 2], to: art.north.plumes[1].body.at(0.17, 0), color: SOFT }];
  }
  if (step === 5) {
    const { left, names } = crownColumn(frame, look, size);
    return names.map(({ key, name, year, y }) => ({
      key, from: [left + estimateTextWidth(name, size) + 4, y - size * 0.35], to: ring(angleOf(year), 1.09), color: SOFT,
    }));
  }
  return [];
}

/** Near twelve and six there is room beside the rings. Along the left arc use the
 * space above or below them, keeping the whole label inside the ring of years. */
export function saturnLabel(dial: Look, year: number, size: number): Spot {
  const angle = angleOf(year);
  const [x, y] = on(dial, polar(angle, 0.755));
  const r = dial.r;
  const side = y < dial.y ? -1 : 1;
  const height = Math.abs(y - dial.y);
  const width = estimateTextWidth('Saturn', size);
  /* on a very small dial the name comes closer near six, where the ring would push it up to the banner */
  const closer = side < 0 ? 0 : clamp(1.5 * (86 - r), 0, 9) * clamp(1 - Math.abs(x - dial.x) / (0.25 * r));
  const gap = Math.max(0.16 * r, 19) - closer;
  if (height >= 0.45 * r) {
    const right = x + gap + width - dial.x;
    const inside = Math.sqrt(Math.max(0, (0.913 * r) ** 2 - Math.max(0, right) ** 2)) - size * 0.6;
    const center = Math.min(inside, Math.max(0.545 * r, height - (side < 0 ? 0.19 * r : size * 0.68)));
    return spot(x + gap, dial.y + side * center + size * 0.35, 'start');
  }
  const center = height + Math.max(0.16 * r, 17);
  const inside = Math.sqrt(Math.max(0, (0.91 * r) ** 2 - (center + size * 0.58) ** 2));
  return spot(Math.max(x - width * 0.35, dial.x - inside), dial.y + side * center + size * 0.35, 'start');
}
