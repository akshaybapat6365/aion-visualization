/* The constellation of the sky and history: the two Fishes, tied together and swimming opposite ways. */

import { curve } from '../aion/engrave';
import type { Pt } from '../aion/engrave';
import { scaled } from '../aion/burin';
import type { Burin } from '../aion/burin';
import { fish } from '../aion/fish';

const LONG = 470;
/** Tip of the nose of the first fish; the second one is the same, turned round the knot. */
const NOSE: Pt = [-312, -122];

/** The cord runs from tail to tail and has its knot in the middle. */
const CORD: readonly Pt[] = [[112, -118], [196, -124], [292, -104], [306, -48], [232, -14], [110, -6], [0, 0], [-110, 6], [-232, 14], [-306, 48], [-292, 104], [-196, 124], [-112, 118]];

export function fishes({ plate, k, w }: Burin): void {
  const spine: readonly Pt[] = [[0, 0.025], [0.28, -0.03], [0.6, 0.012], [0.82, 0.03], [1, -0.03]];
  const one = fish({ length: LONG * k, height: 58 * k, scale: Math.max(4.4, 14 * k), weight: w, fins: 1.08, spine });
  plate.add(one.plate, NOSE[0] * k, NOSE[1] * k);
  plate.add(one.plate, -NOSE[0] * k, -NOSE[1] * k, 1, 1, Math.PI);
  const cord = scaled(curve(CORD, false, 12), k);
  plate.cut(cord, () => w * 5, 'gap');
  /* two strands wound round each other */
  for (const side of [-1, 1]) {
    plate.cut(cord.map(([x, y], index) => {
      const [ax, ay] = cord[Math.max(0, index - 1)];
      const [bx, by] = cord[Math.min(cord.length - 1, index + 1)];
      const span = Math.hypot(bx - ax, by - ay) || 1;
      const swing = side * Math.sin(index * 0.9) * 1.5 * w;
      return [x - ((by - ay) / span) * swing, y + ((bx - ax) / span) * swing] as Pt;
    }), () => w * 1, side < 0 ? 'shade' : 'line');
  }
  /* the knot */
  for (const [dx, dy, turn] of [[-8, 0, 0.6], [8, 0, -0.6]] as const) {
    const loop = Array.from({ length: 19 }, (_, index) => {
      const angle = (index / 18) * Math.PI * 2;
      const x = Math.cos(angle) * 15;
      const y = Math.sin(angle) * 9;
      return [(dx + x * Math.cos(turn) - y * Math.sin(turn)) * k, (dy + x * Math.sin(turn) + y * Math.cos(turn)) * k] as Pt;
    });
    plate.cover(loop);
    plate.cut(loop, () => w * 1.3);
  }
}
