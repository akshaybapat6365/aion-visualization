/* The words in the picture: for every step the places that each label may take. */

import { GOLD, INK, SOFT } from '../../sceneKit';
import type { LabelLine, Spot } from '../../sceneKit';
import type { Art, Frame, Look } from './compose';
import { rimAt } from './compose';

export interface LabelSpec {
  key: string;
  lines: LabelLine[];
  spots: Spot[];
}

const lines = (color: string, ...texts: string[]): LabelLine[] => texts.map((text) => ({ text, color }));
export const THREAD_CAPTION = 'six thin threads, no old text';

export function labelsOf(step: number, frame: Frame, look: Look, art: Art, size: number): LabelSpec[] {
  const { width: w, height: h, narrow, ground } = frame;
  /** Shorter words wherever two labels share a row. */
  const short = w < 760;
  const u = art.unit;
  const mid = w / 2;
  const row = size + 3;
  const under = ground + size + (narrow ? 1 : 4);
  /** In a flat picture two labels have a second place, where the first is too close to another. */
  const flat = narrow && h < 262;
  const spot = (x: number, y: number, anchor: Spot['anchor'] = 'middle'): Spot => ({ x, y, anchor });

  if (step === 0) {
    const drop = narrow ? 14 : 26;
    const rim = (x: number): number => rimAt(frame, x, look.rise) + drop + size;
    return [
      { key: 'ram-age', lines: lines(INK, narrow ? 'the Ram' : 'Age of the Ram'), spots: [spot(narrow ? 5 : 12, rim(narrow ? 40 : 66), 'start')] },
      { key: 'fish-age', lines: lines(INK, narrow ? 'the Fishes' : 'Age of the Fishes'), spots: [spot(w - (narrow ? 5 : 12), rim(w - (narrow ? 40 : 66)), 'end')] },
      { key: 'overlap', lines: lines(GOLD, short ? 'first century' : 'first century: both ages'), spots: [spot(mid, rim(mid))] },
      { key: 'same', lines: short ? lines(GOLD, 'staff, ram, fish') : lines(GOLD, 'both with staff,', 'ram and fish'), spots: [spot(mid, look.heroY - 0.187 * 1.5 * look.heroSize - (narrow ? 4 : short ? 8 : 10 + row)), ...(flat ? [spot(mid, under)] : [])] },
      { key: 'attis', lines: lines(INK, 'Attis'), spots: [spot(mid - art.stand, under)] },
      { key: 'christ', lines: lines(INK, 'Christ'), spots: [spot(mid + art.stand, under)] },
    ];
  }
  if (step === 1) {
    const top = art.wallFoot - 1.86 * art.shadowSize;
    return [
      { key: 'lamb', lines: lines(GOLD, narrow ? 'the sacrificed lamb' : 'the lamb that is sacrificed'), spots: [spot(art.lambX - 0.02 * u, under), spot(narrow ? 5 : 16, under, 'start')] },
      { key: 'shadow', lines: lines(INK, narrow ? 'the warlike lamb' : 'its shadow: the warlike lamb'), spots: [spot(art.shadowX, under), spot(w - 8, under, 'end')] },
      { key: 'horns', lines: lines(INK, 'seven horns'), spots: [spot(art.shadowX + 0.087 * u, top + (narrow ? 0.151 : 0.095) * h, 'start')] },
    ];
  }
  if (step === 2) {
    const kings = art.kings;
    const low = h - (narrow ? 5 : 12);
    return [
      { key: 'sides', lines: lines(INK, narrow ? 'later: two Messiahs' : 'later tradition: two Messiahs'), spots: [spot(mid - 0.02 * u, 0.36 * h), spot(mid, 0.33 * h)] },
      { key: 'joseph', lines: lines(INK, 'son of Joseph, dies'), spots: narrow ? [spot(5, under, 'start')] : [spot(kings.left - 0.01 * u, under + 6)] },
      { key: 'david', lines: lines(INK, 'son of David, wins'), spots: [spot(kings.right, under + (narrow ? 0 : 6)), spot(w - (narrow ? 5 : 14), under + (narrow ? 0 : 4), 'end')] },
      { key: 'child', lines: lines(GOLD, narrow ? 'older: the hidden child' : 'older legend: the child hidden in the sea'), spots: [spot(mid, low), ...(flat ? [spot(mid, 0.555 * h)] : [])] },
    ];
  }
  if (step === 3) {
    const belly = look.heroY + 0.187 * look.heroSize;
    return [
      { key: 'mother', lines: short ? lines(INK, 'mother:', 'Atargatis') : lines(INK, 'mother: Atargatis'), spots: [spot(mid - (narrow ? 0.35 : 0.352) * u, (short ? 0.152 : 0.166) * h, 'end'), spot(narrow ? 4 : 12, (short ? 0.152 : 0.166) * h, 'start')] },
      { key: 'son', lines: short ? lines(INK, 'son:', 'Ichthys') : lines(INK, 'son: Ichthys'), spots: [spot(mid + 0.36 * u, 0.264 * h, 'start'), spot(w - (narrow ? 5 : 14), 0.262 * h, 'end')] },
      { key: 'once', lines: lines(GOLD, 'once one fish'), spots: [spot(mid + 0.345 * u, 0.112 * h, 'start'), spot(w - (narrow ? 5 : 14), 0.085 * h, 'end')] },
      { key: 'heals', lines: short ? lines(GOLD, 'heals, saves') : lines(GOLD, 'heals blind Tobit,', 'saves Manu'), spots: narrow ? [spot(5, look.heroY - 0.088 * h, 'start')] : [spot(14, look.heroY - row * (short ? 1.4 : 1.9), 'start')] },
      { key: 'greedy', lines: lines(SOFT, 'greedy, lustful'), spots: narrow ? [spot(5, belly + 8, 'start')] : [spot(14, look.heroY + row * 2.1, 'start')] },
    ];
  }
  if (step === 5) {
    const deep = art.deep;
    const low = h - (narrow ? 5 : 11);
    return [
      { key: 'cup', lines: lines(INK, short ? 'cup of blessing' : 'cup of blessing, placed in graves'), spots: [spot(deep.cup[0], low), spot(narrow ? 5 : 14, low, 'start')] },
      { key: 'devout', lines: lines(INK, narrow ? 'the devout' : 'the devout, as a shoal'), spots: [spot(mid - 0.078 * u, low)] },
      { key: 'leviathan', lines: lines(INK, narrow ? 'Leviathan' : 'Leviathan, food of the faithful'), spots: [spot(deep.leviathan[0] + 0.24 * u, low), spot(w - (narrow ? 6 : 14), low, 'end')] },
      { key: 'weight', lines: lines(GOLD, 'weighs more'), spots: [spot(mid + (narrow ? 0.022 * u : 0), look.horizon - (narrow ? 5 : 10))] },
      { key: 'gap', lines: lines(SOFT, THREAD_CAPTION), spots: [spot(mid, (narrow ? 0.287 : 0.281) * h + size * 0.34)] },
    ];
  }
  return [];
}
