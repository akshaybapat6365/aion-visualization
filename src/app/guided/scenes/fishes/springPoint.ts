/* The gold point where spring begins: its mark on the Sun's path, its name and the handle the visitor drags. */

import { BLACK, GOLD, estimateTextWidth } from '../../sceneKit';
import type { LabelLine, Layer, Spot } from '../../sceneKit';
import { LATE_STEP, PLANET_STEP, WEST_CORD_POINTS } from './chart';
import type { Board } from './labels';
import { formatYear, springPoint } from './skyMath';

const HAIR = 15;
const HIGH_POLE = 26;

/** The marker takes its room before the step draws; its name is placed after the step, where room is left. */
export function reserveSpringPoint(b: Board): void {
  const { px, py, narrow, field, state } = b.use();
  const spring = springPoint(state.year);
  const x = px(spring.lon);
  const y = py(spring.lat);
  field.blockCircle(x, y, narrow ? 7 : 8);
  field.blockLine(x, y - HAIR, x, y + HAIR, 2);
}

/* on a narrow chart the name keeps off the fishes wherever another place is left */
function fishCost(share: number, narrow: boolean): number {
  if (!narrow) return 60 * share;
  return share > 0.03 ? 500 + 300 * share : 0;
}

export function springLines(b: Board): LabelLine[] {
  return [{ text: 'spring point' }, { text: formatYear(b.state.year), color: GOLD, weight: 600 }];
}

export function drawSpringPoint(b: Board, layer: Layer): void {
  const { px, py, narrow, field, state } = b.use();
  layer.begin();
  const spring = springPoint(state.year);
  const x = px(spring.lon);
  const y = py(spring.lat);
  const planets = state.mix[PLANET_STEP] > 0.5;
  const size = b.frame.labelSize();
  const lineHeight = size + 3;
  const lines = springLines(b);
  const above = y - 9 - lineHeight;
  const below = y + 11 + size * 0.8;
  const poleCentered: Spot = { x, y: y - HAIR - 5 - lineHeight, anchor: 'middle' };
  const upperLeft: Spot = { x: x - 13, y: above, anchor: 'end' };
  const upperRight: Spot = { x: x + 13, y: above, anchor: 'start' };
  const lowerLeft: Spot = { x: x - 13, y: below, anchor: 'end' };
  const lowerRight: Spot = { x: x + 13, y: below, anchor: 'start' };
  const highPole: Spot = { x, y: y - HAIR - 5 - HIGH_POLE - lineHeight, anchor: 'middle' };
  const underPole: Spot = { x, y: y + HAIR + 5 + size * 0.8, anchor: 'middle' };
  const underRight: Spot = { x: x + 4, y: y + HAIR + 5 + size * 0.8, anchor: 'start' };
  const underEdge: Spot = { x: b.frame.rightEdge(), y: y + HAIR + 5 + size * 0.8, anchor: 'end' };
  /* the place against the right edge serves only a spring point that stands close to that edge */
  const atEdge = x + 4 + estimateTextWidth('spring point', size) > b.frame.rightEdge();
  const nudge = narrow ? 13 : 12;
  const beside = (spot: Spot, by: number): Spot => ({ x: spot.x + by, y: spot.y, anchor: 'middle' });
  const high = [highPole, beside(highPole, -nudge), beside(highPole, nudge)];
  const pole = [poleCentered, beside(poleCentered, -nudge), beside(poleCentered, nudge)];
  const farLeft: Spot = { x: x - 30, y: above, anchor: 'end' };
  const farRight: Spot = { x: x + 30, y: above, anchor: 'start' };
  const lowerFarRight: Spot = { x: x + 30, y: below, anchor: 'start' };
  const spots = narrow
    ? [...pole, upperLeft, upperRight, underPole, underRight, ...high, lowerRight, lowerLeft, farLeft, farRight, underEdge]
    : [upperLeft, upperRight, ...pole, farLeft, farRight, lowerLeft, lowerRight, underPole, underRight, ...high, underEdge];
  spots.push(lowerFarRight);
  /* one row higher, over a name that already lies on the Sun's path */
  const raised: Spot[] = [
    { x: x - 13, y: above - lineHeight - 3, anchor: 'end' },
    { x: x + 13, y: above - lineHeight - 3, anchor: 'start' },
    { x: x - 22, y: above - lineHeight - 3, anchor: 'end' },
  ];
  spots.push(...raised);
  /* on a narrow chart with the second fish close, the name may wait in the free corner above the cord */
  let corner: Spot | null = null;
  if (narrow && state.mix[LATE_STEP] > 0.5) {
    let cord = b.frame.horizon;
    for (const [lon, lat] of WEST_CORD_POINTS) if (px(lon) < 110) cord = Math.min(cord, py(lat));
    corner = { x: field.margin + 2, y: Math.min(y - HAIR - 4, cord - 10) - lineHeight, anchor: 'start' };
    spots.push(corner);
  }
  const penalty = (rows: readonly LabelLine[]): number[] =>
    spots.map((spot) => {
      const box = field.boxOf(rows, size, lineHeight, spot);
      const touching = field.collision(box) > 0;
      return (
        (high.includes(spot) ? 3 : 0) +
        (raised.includes(spot) ? (touching ? 2000 : 6) : 0) +
        (spot === underEdge && !atEdge ? 2000 : 0) +
        (spot === corner ? 300 : 0) +
        (touching ? 450 : 0) +
        fishCost(b.fishShare(box), narrow) +
        (b.onCord(box) ? 400 : 0)
      );
    });
  /* a small chart with no clear place for the whole name keeps the year alone beside its point */
  let chosen = b.place(layer, 'spring', lines, spots, { prefer: b.springSpot, penalty: penalty(lines), limit: narrow ? 390 : undefined });
  if (chosen < 0) {
    const year = [lines[1]];
    const near: Spot[] = [
      { x: x - 11, y: y - 8, anchor: 'end' },
      { x: x + 11, y: y - 8, anchor: 'start' },
      { x: x - 11, y: y + 8 + size * 0.8, anchor: 'end' },
      { x: x + 11, y: y + 8 + size * 0.8, anchor: 'start' },
    ];
    spots.push(...near);
    chosen = b.place(layer, 'spring', year, spots, { penalty: [...penalty(year).map((cost, index) => cost + (index < spots.length - near.length ? 2 : 0))] });
  }
  b.springSpot = chosen;
  const tall = high.includes(spots[chosen]);
  b.line(layer, 'hair', x, y - HAIR - (tall ? HIGH_POLE : 0), x, y + HAIR, GOLD, 1.25);
  layer.shape('dot', 'circle', { cx: x, cy: y, r: narrow ? 5.5 : 6.5, fill: GOLD, stroke: BLACK, 'stroke-width': 2 });
  const handle = layer.shape('handle', 'circle', {
    cx: x,
    cy: y,
    r: 24,
    fill: 'rgba(212,175,55,0.001)',
    class: 'fishes__handle',
    'data-handle': 'spring-point',
  });
  handle.setAttribute('pointer-events', planets ? 'none' : 'all');
  layer.end();
}
