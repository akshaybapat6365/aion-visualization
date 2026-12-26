/* The words and marks of steps 3 to 6. The drawn figures of these steps lie on the canvas under them. */

import { BLACK, GOLD, GRAY, INK, SOFT, estimateTextWidth } from '../../sceneKit';
import type { LabelLine, Layer, Spot } from '../../sceneKit';
import { drawCallouts } from './callouts';
import { companyOf, meetingSpots } from './companions';
import { FIRST_FISH, FIRST_FISH_FOOT, SECOND_FISH, STAR_BY_ID, fishPoint } from './chart';
import type { Frame } from './chart';
import type { Board } from './labels';
import { PLANET_MEETINGS, PLANET_TRACK } from './skyData';
import { equatorLatitude, planetsOnDay, springPoint } from './skyMath';
import { drawEquator, drawFishNames } from './words';

const MEETING_NAMES = ['May 29', 'October 1', 'December 5'];
const SHORT_NAMES = ['May 29', 'Oct 1', 'Dec 5'];

/* step 3: the meetings of 7 BC */
export function drawPlanets(b: Board, layer: Layer): void {
  const { px, py, narrow, horizon, field, state } = b.use();
  const size = b.frame.labelSize();
  const jupiter: number[] = [];
  const saturn: number[] = [];
  let top = Number.POSITIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;
  let left = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  for (const row of PLANET_TRACK) {
    jupiter.push(px(row[0]), py(row[1]));
    saturn.push(px(row[2]), py(row[3]));
    left = Math.min(left, px(row[0]), px(row[2]));
    right = Math.max(right, px(row[0]), px(row[2]));
    top = Math.min(top, py(row[1]), py(row[3]));
    bottom = Math.max(bottom, py(row[1]), py(row[3]));
  }
  b.stroke(saturn, SOFT, 1.6);
  b.stroke(jupiter, GOLD, 1.8);
  field.block({ x0: left - 3, y0: top - 3, x1: right + 3, y1: bottom + 3 });
  const meetings = meetingSpots(b.frame);
  const company = companyOf(b.frame);
  for (const meeting of meetings) field.blockCircle(meeting.x, meeting.y, meeting.r + 1);
  /* the king and the old man walk under the paths; the dates stand in one row under their feet */
  field.block({ x0: left - company.reach - company.tall * 0.3, y0: top - 3, x1: right + company.reach + company.tall * 0.3, y1: company.feet + 1 });
  /* one row, in the order of the medals: the middle date under its medal, the others as close to theirs as the row allows */
  const y = company.feet + 2 + size * 0.82;
  const names = narrow ? SHORT_NAMES : MEETING_NAMES;
  const wide = names.map((name) => b.wide(name));
  const room = narrow ? 5 : 8;
  const middle = meetings[1].x;
  const last = Math.max(meetings[2].x - wide[2] / 2, middle + wide[1] / 2 + room);
  const first = Math.min(meetings[0].x + wide[0] / 2, middle - wide[1] / 2 - room);
  b.label(layer, 'meeting-1', names[1], middle, y, { anchor: 'middle' });
  b.label(layer, 'meeting-0', names[0], first, y, { anchor: 'end' });
  b.label(layer, 'meeting-2', names[2], last, y, { anchor: 'start' });
  const now = planetsOnDay(state.day);
  layer.shape('saturn', 'circle', {
    cx: px(now.saturn[0]),
    cy: py(now.saturn[1]),
    r: narrow ? 4 : 5,
    fill: INK,
    stroke: BLACK,
    'stroke-width': 1.5,
  });
  layer.shape('jupiter', 'circle', {
    cx: px(now.jupiter[0]),
    cy: py(now.jupiter[1]),
    r: narrow ? 4.6 : 5.6,
    fill: GOLD,
    stroke: BLACK,
    'stroke-width': 1.5,
  });
  const west = state.view[1];
  const south = state.view[2];
  const north = state.view[3];
  /* the Moon stands over the first meeting, between the two cords, so that its size can be compared */
  const moonLon = 17.4;
  const moonLat = north - (narrow ? 0.8 : 0.7);
  const moonX = px(moonLon);
  const moonY = py(moonLat);
  layer.shape('moon', 'circle', { cx: moonX, cy: moonY, r: 0.26 * b.frame.scale, fill: SOFT });
  field.blockCircle(moonX, moonY, 0.26 * b.frame.scale + 2);
  const edge = Math.min(b.frame.rightEdge(), px(west) - (narrow ? 2 : 6));
  const low = Math.min(horizon - (narrow ? 5 : 7), py(south) - (narrow ? 4 : 8));
  const pair = size + (narrow ? 2 : 5);
  /* the two names stand together: at the foot of the sky on the right, or along its upper edge */
  const homes: Spot[] = [
    { x: edge, y: low - pair, anchor: 'end' },
    { x: edge, y: horizon - 8 - pair, anchor: 'end' },
    { x: edge, y: size + 3, anchor: 'end' },
    { x: narrow ? 6 : 16, y: low - pair, anchor: 'start' },
  ];
  const legend: LabelLine[] = [{ text: 'Jupiter: the king, life', color: GOLD }, { text: 'Saturn: star of Israel, death' }];
  const home = homes.findIndex((spot) => {
    const box = field.boxOf(legend, size, pair, spot);
    return field.cost(box) < 1000 && !b.onCord(box);
  });
  if (home >= 0) {
    const spot = homes[home];
    b.label(layer, 'jupiter-name', legend[0].text, spot.x, spot.y, { anchor: spot.anchor, color: GOLD });
    b.label(layer, 'saturn-name', legend[1].text, spot.x, spot.y + pair, { anchor: spot.anchor });
  }
  b.place(
    layer,
    'moon',
    [{ text: 'full Moon, to scale', color: SOFT }],
    [{ x: moonX - 0.26 * b.frame.scale - 7, y: moonY + size * 0.36, anchor: 'end' }],
    { optional: true },
  );
}

/* step 4: upright and level */
export function drawAxes(b: Board, layer: Layer): void {
  const { px, py, narrow, field } = b.use();
  const size = b.frame.labelSize();
  const nameEquator = drawEquator(b, layer, 1, 'equator of the sky, AD 1', narrow ? 21 : 20, ['equator of the sky,', 'AD 1'], null, narrow);
  const firstA = fishPoint(FIRST_FISH, FIRST_FISH_FOOT, 0);
  const firstB = fishPoint(FIRST_FISH, 0.62 * FIRST_FISH.length, 0);
  b.line(layer, 'axis-first', px(firstA[0]), py(firstA[1]), px(firstB[0]), py(firstB[1]), GOLD, 2);
  field.blockLine(px(firstA[0]), py(firstA[1]), px(firstB[0]), py(firstB[1]), 3);
  const secondA = fishPoint(SECOND_FISH, -0.66 * SECOND_FISH.length, 0);
  const secondB = fishPoint(SECOND_FISH, 0.62 * SECOND_FISH.length, 0);
  b.line(layer, 'axis-second', px(secondA[0]), py(secondA[1]), px(secondB[0]), py(secondB[1]), INK, 2);
  field.blockLine(px(secondA[0]), py(secondA[1]), px(secondB[0]), py(secondB[1]), 3);
  /* the corner where the line of the first fish meets the equator */
  const fx = px(firstA[0]);
  const fy = py(firstA[1]);
  const up = { x: px(firstB[0]) - fx, y: py(firstB[1]) - fy };
  const upLength = Math.hypot(up.x, up.y) || 1;
  const ux = up.x / upLength;
  const uy = up.y / upLength;
  const spring = springPoint(1);
  const alongLon = firstA[0] - 2;
  const ex = px(alongLon) - fx;
  const ey = py(equatorLatitude(spring.pole, alongLon)) - fy;
  const equatorLength = Math.hypot(ex, ey) || 1;
  const vx = ex / equatorLength;
  const vy = ey / equatorLength;
  const side = narrow ? 9 : 12;
  layer.shape('square', 'path', {
    d: `M${(fx + ux * side).toFixed(1)} ${(fy + uy * side).toFixed(1)} L${(fx + ux * side + vx * side).toFixed(1)} ${(
      fy +
      uy * side +
      vy * side
    ).toFixed(1)} L${(fx + vx * side).toFixed(1)} ${(fy + vy * side).toFixed(1)}`,
    fill: 'none',
    stroke: GOLD,
    'stroke-width': 1.5,
  });
  const bisector = Math.hypot(ux + vx, uy + vy) || 1;
  const reach = side * 1.42 + size;
  b.label(layer, 'angle', '91°', fx + ((ux + vx) / bisector) * reach, fy + ((uy + vy) / bisector) * reach + size * 0.36, {
    anchor: 'middle',
    color: GOLD,
    weight: 600,
  });
  const first = fishPoint(FIRST_FISH, 0.2 * FIRST_FISH.length, -1.25 * FIRST_FISH.halfWidth);
  const whole = 'upright: the first fish, Christ';
  /* a narrow chart breaks the name in two rows only where one row would leave the frame */
  const split = narrow && px(first[0]) + 4 + estimateTextWidth(whole, size) > b.frame.rightEdge();
  const upright: LabelLine[] = split
    ? [
        { text: 'upright: the first fish,', color: GOLD },
        { text: 'Christ', color: GOLD },
      ]
    : [{ text: whole, color: GOLD }];
  b.place(layer, 'upright', upright, [{ x: px(first[0]) + 4, y: py(first[1]) - (narrow ? size + 3 : 0), anchor: 'start' }]);
  const level: LabelLine[] = narrow
    ? [{ text: 'level: the second fish,' }, { text: 'Antichrist' }]
    : [{ text: 'level: the second fish, Antichrist' }];
  const head = fishPoint(SECOND_FISH, 0.5 * SECOND_FISH.length, 0);
  const levelX = Math.min(b.frame.rightEdge(), px(head[0]) + 6);
  b.place(layer, 'level', level, [
    { x: levelX, y: py(0) + size + 7, anchor: 'end' },
    { x: levelX, y: py(0) + 2 * size + 12, anchor: 'end' },
    { x: levelX - 40, y: py(0) + size + 7, anchor: 'end' },
  ]);
  if (narrow) nameEquator();
}

/** The part of the Sun's path that the spring point has crossed since AD 1, in gold. */
function drawCrossedPath(b: Board, layer: Layer): void {
  const { px, py, state } = b.use();
  const from = px(springPoint(1).lon);
  const to = px(springPoint(Math.max(1, state.year)).lon);
  b.line(layer, 'crossed', from, py(0), to, py(0), GOLD, 3.5);
}

/* step 5: the turn midway */
export function drawMidway(b: Board, layer: Layer): void {
  const { px, py, narrow, field, state } = b.use();
  drawCrossedPath(b, layer);
  const left = px(springPoint(1000).lon);
  const right = px(springPoint(1300).lon);
  const base = py(0);
  const top = base - (narrow ? 44 : 66);
  layer.shape('band', 'rect', { x: left, y: top, width: right - left, height: base - top, fill: 'rgba(212,175,55,0.2)' });
  b.line(layer, 'band-left', left, top, left, base, GOLD, 1);
  b.line(layer, 'band-right', right, top, right, base, GOLD, 1);
  field.block({ x0: left, y0: top, x1: right, y1: base });
  b.label(layer, 'midway', 'midway', (left + right) / 2, top - 7, { anchor: 'middle', color: GOLD, weight: 600 });
  drawCallouts(
    b,
    layer,
    [
      { key: 'benedict', year: 529, text: '529: St Benedict', color: GOLD },
      { key: 'gulf', year: 1050, text: '11th century: the gulf opens', short: 'after 1000: the gulf opens', color: GOLD },
      { key: 'joachim', year: 1202, text: '1202: Joachim of Flora', color: GOLD },
      {
        key: 'gospel',
        year: 1260,
        text: '1260: the new age his followers awaited',
        short: '1260: new age awaited',
        color: GOLD,
        spare: true,
      },
    ],
    'right',
    state.year,
  );
  drawFishNames(b, layer, SOFT, true);
}

/* step 6: the second fish and the Water Carrier */
export function drawLate(b: Board, layer: Layer): void {
  const { px, py, narrow, field, state } = b.use();
  const size = b.frame.labelSize();
  drawCrossedPath(b, layer);
  drawCallouts(
    b,
    layer,
    [
      {
        key: 'tail',
        year: 1500,
        text: 'about 1500: tail of the second fish, Reformation',
        short: 'about 1500: tail, Reformation',
        color: GOLD,
      },
      { key: 'jung-1997', year: 1997, text: 'AD 1997: Jung’s first date for the Water Carrier', short: 'AD 1997: Jung’s first date', color: GOLD },
      { key: 'today', year: b.currentYear, text: 'today', color: SOFT, hollow: true, spare: true },
      { key: 'jung-2154', year: 2154, text: 'AD 2154: Jung’s second date', color: GOLD },
      { key: 'border', year: 2595, text: 'AD 2595: border of the Water Carrier', short: 'AD 2595: border', color: GRAY },
    ],
    'left',
    state.year,
  );
  const second = fishPoint(SECOND_FISH, 0.02 * SECOND_FISH.length, 1.32 * SECOND_FISH.halfWidth);
  b.label(layer, 'second-fish', 'second fish', px(second[0]), py(second[1]) - 3, { anchor: 'middle' });
  const delta = STAR_BY_ID.get('delta');
  const tail = fishPoint(SECOND_FISH, -0.43 * SECOND_FISH.length, 0);
  if (delta && !narrow) {
    const t = (delta[1] - 6.6) / (delta[1] - tail[0]);
    const lat = delta[2] + (tail[1] - delta[2]) * t;
    b.place(
      layer,
      'cord',
      [{ text: 'the cord', color: SOFT }],
      [
        { x: px(6.6), y: py(lat) - 12, anchor: 'middle' },
        { x: px(6.6), y: py(lat) + size + 9, anchor: 'middle' },
      ],
      { optional: true },
    );
  }
  b.place(
    layer,
    'water-carrier',
    [{ text: 'the Water Carrier', color: GRAY }],
    [
      { x: px(-24.2), y: py(14.6), anchor: 'end' },
      { x: b.frame.rightEdge(), y: field.margin + size, anchor: 'end' },
      { x: b.frame.rightEdge(), y: py(-10.4), anchor: 'end' },
    ],
    { optional: true },
  );
}
