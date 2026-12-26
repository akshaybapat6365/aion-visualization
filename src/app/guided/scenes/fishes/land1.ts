/* Step one: the harbor of Alexandria at night. On the quay somebody kneels and has just scratched the sign of the fish into the stone. */

import { Plate } from '../skyAndSea/engrave';
import { buildHarbor, harborRisers } from './harbor';
import { IVORY, MIDDLE } from './ink';
import type { LandPlan } from './land';
import { fishSign, kneeler, scaleOf, setFigure } from './landPeople';
import { lines, rect } from './landKit';

export const HARBOR_LAND: LandPlan = {
  risers: harborRisers,
  build(frame) {
    const h = buildHarbor(frame, true);
    const { g, u, m } = h;
    const front = new Plate();
    const high = (g.narrow ? 100 : 98) * u * m;
    const ground = g.top + (g.narrow ? 160 : 160) * u;
    const x = g.width * (g.narrow ? 0.2 : 0.235);
    const figure = kneeler(scaleOf({ tall: 4.4 }, high), g.w);
    const scale = scaleOf(figure, high);
    /* the shadow under the kneeling figure, and the sign before the hand */
    lines(front, rect(x - 2.3 * 12.5 * scale, ground - 1, x + 3.3 * 12.5 * scale, ground + 5 * u * m), 0, 2, g.w * 0.6, { tone: () => 0.85 });
    setFigure(front, figure, x, ground, high);
    const signX = x + 3.3 * 12.5 * scale;
    fishSign(front, g.w, signX, ground + 1.5 * u * m, (g.narrow ? 74 : 78) * u * m);
    return {
      print(ctx) {
        h.far.draw(ctx, MIDDLE);
        h.water.draw(ctx, MIDDLE);
        h.lights.draw(ctx, IVORY);
        h.ships.draw(ctx, IVORY);
        h.quay.draw(ctx, IVORY);
        front.draw(ctx, IVORY);
      },
    };
  },
};
