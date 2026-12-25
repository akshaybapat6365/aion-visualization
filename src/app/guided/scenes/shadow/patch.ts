/* The missing piece: the head of the shadow, as one closed line that fits the gap on the wall exactly. */

import { inside, lerp, place } from './engrave';
import type { Pt } from './engrave';
import { headForms } from './people';

/** The middle of the head, in heads from the pit of the neck. */
export const CENTER: Pt = [-0.02, -0.7];

let known: Pt[] | null = null;

/** The outline of the head in heads, seen from the pit of the neck. Hair, nose and neck are those of the man. */
export function headOutline(): readonly Pt[] {
  if (known) return known;
  const unit = 100;
  const forms = headForms(unit * 7.5);
  const parts = 220;
  const [cx, cy] = [CENTER[0] * unit, CENTER[1] * unit];
  known = Array.from({ length: parts }, (_, index) => {
    const turn = (index / parts) * Math.PI * 2;
    const [dx, dy] = [Math.cos(turn), Math.sin(turn)];
    const holds = (r: number): boolean => forms.some((form) => inside(form, cx + dx * r, cy + dy * r));
    /* from far away inward: the first place that belongs to the head */
    let far = unit * 1.3;
    while (far > 4 && !holds(far)) far -= 2.5;
    let [low, high] = [far, far + 2.5];
    for (let turnings = 0; turnings < 5; turnings += 1) {
      const middle = lerp(low, high, 0.5);
      if (holds(middle)) low = middle;
      else high = middle;
    }
    return [(cx + dx * low) / unit, (cy + dy * low) / unit] as Pt;
  });
  return known;
}

/** The head at a place: the pit of the neck, the size of one head in pixels, and its tilt. */
export const headAt = ([x, y]: Pt, size: number, turn = 0): Pt[] => place(headOutline(), x, y, size, size, turn);
