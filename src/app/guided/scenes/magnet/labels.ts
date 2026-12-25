/* The names in the picture: what they say, where they may stand, and which lead points to what. */

import { GOLD, GRAY, INK, LabelField, SOFT } from '../../sceneKit';
import type { Anchor, Box, LabelLine, Spot } from '../../sceneKit';
import type { Pt } from './forms';

export interface PlacedLabel {
  key: string;
  lines: LabelLine[];
  spot: Spot;
  size: number;
  lineHeight: number;
  box: Box;
  /** Thin line from the label to the thing it names. */
  lead: { from: Pt; to: Pt; color: string } | null;
}

export interface Wish {
  key: string;
  /** Wordings from the fullest to the shortest; the first that finds room is used. */
  say: readonly (readonly (string | LabelLine)[])[];
  spots: readonly Spot[];
  color?: string;
  weight?: number;
  leadTo?: Pt;
}

export const at = (x: number, y: number, anchor: Anchor = 'start'): Spot => ({ x, y, anchor });
export const TONE = { ink: INK, soft: SOFT, gray: GRAY, gold: GOLD } as const;

export function labelSize(width: number): number {
  return width < 560 ? 13 : width < 760 ? 14 : 16;
}

/** Places labels one after the other, the most important first. */
export function placeLabels(field: LabelField, wishes: readonly Wish[], size: number): PlacedLabel[] {
  const placed: PlacedLabel[] = [];
  const lineHeight = size + 3;
  for (const wish of wishes) {
    let best: { lines: LabelLine[]; spot: Spot; cost: number } | null = null;
    wish.say.forEach((words, wording) => {
      if (best && best.cost < 1000) return;
      const lines = words.map((word): LabelLine => typeof word === 'string' ? { text: word, color: wish.color, weight: wish.weight } : word);
      wish.spots.forEach((spot, index) => {
        const cost = field.cost(field.boxOf(lines, size, lineHeight, spot)) + index * 0.6 + wording * 0.1;
        if (!best || cost < best.cost) best = { lines, spot, cost };
      });
    });
    const found = best as { lines: LabelLine[]; spot: Spot; cost: number } | null;
    if (!found) continue;
    const spot = field.clamp(field.boxOf(found.lines, size, lineHeight, found.spot), found.spot);
    const box = field.boxOf(found.lines, size, lineHeight, spot);
    field.block({ x0: box.x0 - size * 0.4, y0: box.y0 - 2, x1: box.x1 + size * 0.4, y1: box.y1 + 2 });
    let lead: PlacedLabel['lead'] = null;
    if (wish.leadTo) {
      const [tx, ty] = wish.leadTo;
      const middle = (box.y0 + box.y1) / 2;
      let from: Pt;
      if (tx > box.x1 + 4) from = [box.x1 + 5, middle];
      else if (tx < box.x0 - 4) from = [box.x0 - 5, middle];
      else from = [Math.min(box.x1 - 4, Math.max(box.x0 + 4, tx)), ty > middle ? box.y1 + 4 : box.y0 - 4];
      /* a label that already stands beside the thing needs no lead */
      const beside = tx > box.x0 - 9 && tx < box.x1 + 9 && ty > box.y0 - 9 && ty < box.y1 + 9;
      if (!beside && Math.hypot(tx - from[0], ty - from[1]) > 7) {
        lead = { from, to: [tx, ty], color: wish.color ?? INK };
        field.blockLine(from[0], from[1], tx, ty, 2);
      }
    }
    placed.push({ key: wish.key, lines: found.lines, spot, size, lineHeight, box, lead });
  }
  return placed;
}
