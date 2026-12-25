/* The constellation of the figures of four: a double pyramid with four corners between two tips, inside the ring that closes. */

import { clamp, lerp } from '../aion/engrave';
import type { Pt } from '../aion/engrave';
import { scaled } from '../aion/burin';
import type { Burin } from '../aion/burin';
import { ring } from './serpent';

/** The corners: two tips, and four that stand in a square seen from a little above. */
export const TIPS = { top: [0, -216], foot: [0, 216], left: [-172, -14], right: [168, 20], front: [-44, 58], back: [40, -52] } as const satisfies Record<string, Pt>;

export const RING = 254;
/** The angle at which the ring bites its tail, counted from the top. */
export const BITE = 0.72;

/** A line of the outline, set with a ruler. */
const edge = ({ plate, k, w }: Burin, a: Pt, b: Pt, width: number, ink: 'line' | 'shade' = 'line'): void => {
  plate.cut(scaled([a, [lerp(a[0], b[0], 0.33), lerp(a[1], b[1], 0.33)], [lerp(a[0], b[0], 0.67), lerp(a[1], b[1], 0.67)], b], k), () => w * width, ink);
};

/** Lines that run from the base of a facet toward its tip, or along the base; the darker, the closer. */
function facet({ plate, k, w }: Burin, tip: Pt, a: Pt, b: Pt, dark: number, along: boolean): void {
  const at = (s: number, t: number): Pt => [lerp(lerp(a[0], b[0], s), tip[0], t), lerp(lerp(a[1], b[1], s), tip[1], t)];
  const gap = lerp(5.2, 2.05, dark) * w;
  if (along) {
    const tall = Math.hypot((a[0] + b[0]) / 2 - tip[0], (a[1] + b[1]) / 2 - tip[1]) * k;
    const rows = Math.round(tall / gap);
    for (let row = 1; row < rows; row += 1) {
      const t = row / rows;
      const free = clamp(0.02 + (row % 3) * 0.05 * (1 - dark));
      plate.cut(scaled([at(free, t), at(0.5, t), at(1 - free * 2.2, t)], k), w * lerp(0.6, 0.95, dark), 'shade');
    }
    return;
  }
  const wide = Math.hypot(a[0] - b[0], a[1] - b[1]) * k;
  const rows = Math.round(wide / gap);
  for (let row = 1; row < rows; row += 1) {
    const reach = row % 8 === 0 ? 0.97 : row % 4 === 0 ? 0.88 : row % 2 === 0 ? 0.7 : 0.46;
    const s = row / rows;
    plate.cut(scaled([at(s, 0.01), at(s, reach * 0.5), at(s, reach)], k), (t) => w * lerp(0.75, 1.15, dark) * (1 - 0.7 * t), 'shade');
  }
}

export function crystal(burin: Burin): void {
  const { plate, k, w } = burin;
  const { top, foot, left, right, front, back } = TIPS;
  plate.cover(scaled([top, right, foot, left], k));
  /* what one sees through the stone: the edges behind */
  for (const to of [top, foot, left, right]) {
    const parts = Math.round((Math.hypot(back[0] - to[0], back[1] - to[1]) * k) / 5);
    for (let part = 0; part < parts; part += 1) {
      if (part % 2) continue;
      const [s, t] = [part / parts, (part + 0.9) / parts];
      plate.cut(scaled([[lerp(back[0], to[0], s), lerp(back[1], to[1], s)], [lerp(back[0], to[0], t), lerp(back[1], to[1], t)]], k), () => w * 0.75, 'shade');
    }
  }
  facet(burin, top, left, front, 0.12, false);
  facet(burin, top, front, right, 0.62, false);
  facet(burin, foot, left, front, 0.5, true);
  facet(burin, foot, front, right, 1, true);
  for (const tip of [top, foot]) {
    edge(burin, left, tip, tip === top ? 1.1 : 1.6);
    edge(burin, right, tip, 2.1);
    edge(burin, front, tip, 1.3);
  }
  edge(burin, left, front, 1.3);
  edge(burin, front, right, 1.7);
  /* the light on the edge nearest to us */
  plate.cut(scaled([[front[0] + 5, front[1] - 14], [front[0] + 14, front[1] - 72], [front[0] + 22, front[1] - 120]], k), w * 0.8);
  ring(burin, RING, BITE);
}

