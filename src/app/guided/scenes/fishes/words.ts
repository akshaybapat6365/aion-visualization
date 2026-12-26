/* The words and marks of the first two steps, and the names and the equator that later steps share. */

import { GOLD, GRAY, INK, SOFT, estimateTextWidth } from '../../sceneKit';
import type { Anchor, Box, LabelLine, Layer, Spot } from '../../sceneKit';
import { DEG, FIRST_FISH, KNOT, SECOND_FISH, STAR_BY_ID, fishPoint, onFish } from './chart';
import type { Board } from './labels';
import { equatorLatitude, formatYear, springPoint } from './skyMath';
import { springLines } from './springPoint';

export function drawFishNames(b: Board, layer: Layer, color: string, optional: boolean): void {
  const { px, py } = b.use();
  const first = fishPoint(FIRST_FISH, 0.12 * FIRST_FISH.length, -1.25 * FIRST_FISH.halfWidth);
  b.place(layer, 'first-fish', [{ text: 'first fish', color }], [{ x: px(first[0]) + 4, y: py(first[1]), anchor: 'start' }], {
    optional,
  });
  const second = fishPoint(SECOND_FISH, 0.02 * SECOND_FISH.length, 1.32 * SECOND_FISH.halfWidth);
  const head = fishPoint(SECOND_FISH, 0.2 * SECOND_FISH.length, 1.3 * SECOND_FISH.halfWidth);
  const under = fishPoint(SECOND_FISH, 0.1 * SECOND_FISH.length, -1.2 * SECOND_FISH.halfWidth);
  /* under the fish the name keeps clear of the line of the Sun's path, or it is left out */
  const belly = py(under[1]) + b.frame.labelSize() * 0.8;
  const underY = Math.max(belly - 2, Math.min(belly + 2, py(0) - 6));
  const onPath = py(0) - underY < 5 && underY - b.frame.labelSize() < py(0);
  b.place(
    layer,
    'second-fish',
    [{ text: 'second fish', color }],
    [
      { x: px(second[0]), y: py(second[1]) - 3, anchor: 'middle' },
      { x: px(head[0]), y: py(head[1]) - 2, anchor: 'start' },
      { x: px(second[0]) - 14, y: py(second[1]) - 3, anchor: 'middle' },
      { x: px(second[0]) - 28, y: py(second[1]) - 3, anchor: 'middle' },
      { x: px(under[0]), y: underY, anchor: 'middle' },
    ],
    { optional, penalty: [0, 0, 0, 0, onPath ? 1000 : 0] },
  );
}

/** The two neighbours are named beside their figures: the Ram over its horn, the Water Carrier over his head. */
export function drawNeighbours(b: Board, layer: Layer, optional = false): void {
  const { px, py, narrow, field } = b.use();
  const size = b.frame.labelSize();
  const left = field.margin + 2;
  b.place(
    layer,
    'ram',
    [{ text: 'the Ram', color: GRAY }],
    [
      { x: Math.max(left, px(41.8)), y: py(narrow ? 13.4 : 12.9), anchor: 'start' },
      { x: left, y: py(-7.2) + size, anchor: 'start' },
    ],
    { optional },
  );
  b.place(
    layer,
    'water-carrier',
    [{ text: 'the Water Carrier', color: GRAY }],
    [
      { x: b.frame.rightEdge(), y: py(17.4), anchor: 'end' },
      { x: b.frame.rightEdge(), y: py(19.4), anchor: 'end' },
      { x: px(-21.5), y: py(14.2), anchor: 'end' },
    ],
    { optional },
  );
}

/* step 1: the figure and its names */
export function drawNames(b: Board, layer: Layer): void {
  const { px, py, narrow } = b.use();
  const size = b.frame.labelSize();
  const clear = narrow ? 16 : 24;
  drawFishNames(b, layer, INK, false);
  b.place(
    layer,
    'knot',
    [{ text: 'the knot' }],
    [
      { x: px(KNOT[1]) + clear, y: py(KNOT[2]) + size * 0.36, anchor: 'start' },
      { x: px(KNOT[1]) - clear, y: py(KNOT[2]) + size * 0.36, anchor: 'end' },
      { x: px(KNOT[1]) + clear, y: py(KNOT[2]) - size * 0.7, anchor: 'start' },
    ],
  );
  const mu = STAR_BY_ID.get('mu');
  if (mu) {
    b.place(
      layer,
      'cord',
      [{ text: 'the cord' }],
      [
        { x: px(mu[1]) + 8, y: py(mu[2]) + size + 7, anchor: 'start' },
        { x: px(mu[1]) + 14, y: py(mu[2]) + 2 * size + 8, anchor: 'start' },
        { x: px(mu[1]) + 30, y: py(mu[2]) + size + 2, anchor: 'start' },
        { x: px(mu[1]) - 4, y: py(mu[2]) - 12, anchor: 'end' },
      ],
      { optional: true },
    );
  }
  drawNeighbours(b, layer);
}

/**
 * The dashed equator with its name. The line itself belongs to the sky and is
 * drawn there; the name runs along it where it covers nothing, otherwise it
 * stands level at an end of the line, in two rows on a narrow chart.
 */
export function drawEquator(
  b: Board,
  layer: Layer,
  year: number,
  name: string,
  offset: number,
  rows: readonly string[] = [name],
  keepClear: Box | null = null,
  later = false,
): () => void {
  const { px, py, lonAt, latAt, width, horizon, narrow, field } = b.use();
  const spring = springPoint(year);
  const points: [number, number][] = [];
  for (let lon = Math.ceil(lonAt(0)) + 1; lon >= lonAt(width) - 2; lon -= 1) {
    points.push([lon, equatorLatitude(spring.pole, lon)]);
  }
  b.stroke(
    points.flatMap(([lon, lat]) => [px(lon), py(lat)]),
    SOFT,
    1.4,
    [7, 5],
  );
  for (let index = 2; index < points.length; index += 2) {
    const from = points[index - 2];
    const to = points[index];
    if (py(from[1]) > horizon && py(to[1]) > horizon) continue;
    field.blockLine(px(from[0]), py(from[1]), px(to[0]), py(to[1]), later ? 2 : 3);
  }
  const setName = (): void => nameEquator(b, layer, year, name, offset, rows, keepClear, later);
  if (!later) setName();
  return setName;
}

function nameEquator(b: Board, layer: Layer, year: number, name: string, offset: number, rows: readonly string[], keepClear: Box | null, late: boolean): void {
  const { px, py, lonAt, latAt, width, horizon, narrow, field } = b.use();
  const spring = springPoint(year);
  const size = b.frame.labelSize();
  const length = estimateTextWidth(name, size);
  const slope = (lon: number): number => {
    const ax = px(lon);
    const ay = py(equatorLatitude(spring.pole, lon));
    const bx = px(lon - 3);
    const by = py(equatorLatitude(spring.pole, lon - 3));
    return Math.atan2(by - ay, bx - ax);
  };
  let lon = spring.lon - offset;
  let anchor: Anchor = 'start';
  if (px(lon) + length * Math.cos(slope(lon)) > b.frame.rightEdge()) {
    lon = spring.lon + offset;
    anchor = 'end';
  }
  const angle = slope(anchor === 'start' ? lon : lon + 3);
  const x = px(lon);
  const y = py(equatorLatitude(spring.pole, lon)) - 6;
  const reach = anchor === 'start' ? length : -length;
  const middle = size * 0.36;
  /* the name may run along the line only where it covers no fish, no other name, no mark and no land */
  let free = b.count < 6 && !late;
  for (let part = 0; part <= 10 && free; part += 1) {
    const along = (reach * part) / 10;
    for (const lift of [-size * 0.2, middle, size * 0.85]) {
      const sx = x + along * Math.cos(angle) + lift * Math.sin(angle);
      const sy = y + along * Math.sin(angle) - lift * Math.cos(angle);
      if (sx < 3 || sx > width - 3 || sy < 3 || sy > horizon - 6) free = false;
      else if (onFish(lonAt(sx), latAt(sy))) free = false;
      else if (field.collision({ x0: sx - 3, y0: sy - 3, x1: sx + 3, y1: sy + 3 }) > 6) free = false;
    }
  }
  if (free) {
    b.label(layer, 'equator', name, x, y, { anchor, color: SOFT, rotate: angle / DEG });
    field.blockLine(
      x + middle * Math.sin(angle),
      y - middle * Math.cos(angle),
      x + reach * Math.cos(angle) + middle * Math.sin(angle),
      y + reach * Math.sin(angle) - middle * Math.cos(angle),
      size * 0.62,
    );
    return;
  }
  const lines: LabelLine[] = (narrow ? rows : [name]).map((text) => ({ text, color: SOFT }));
  const lineHeight = size + 3;
  const tall = (lines.length - 1) * lineHeight;
  let wide = 0;
  for (const entry of lines) wide = Math.max(wide, estimateTextWidth(entry.text, size));
  const right = b.frame.rightEdge();
  const left = narrow ? 6 : 14;
  const lineAt = (sx: number): number => py(equatorLatitude(spring.pole, lonAt(sx)));
  const spots: Spot[] = [];
  const penalty: number[] = [];
  const offer = (spot: Spot, extra: number): void => {
    const box = field.boxOf(lines, size, lineHeight, spot);
    const fish = b.fishShare(box, 5) > 0 ? 1000 : 0;
    /* a name across the Sun's path would read as a name of that line */
    const path = box.y0 - 3 < py(0) && py(0) < box.y1 + 3 ? 1000 : 0;
    const taken =
      keepClear !== null && box.x0 < keepClear.x1 && keepClear.x0 < box.x1 && box.y0 < keepClear.y1 && keepClear.y0 < box.y1 ? 1000 : 0;
    spots.push(spot);
    penalty.push(extra + fish + path + taken + (b.onCord(box) ? 30 : 0));
  };
  for (let lift = 0; lift <= 5; lift += 1) {
    offer({ x: right, y: lineAt(right) - 9 - tall - lift * 7, anchor: 'end' }, lift);
  }
  /* under the line the right end belongs to the spring point's own label once the point stands there */
  offer({ x: right, y: lineAt(right - wide) + size + 6, anchor: 'end' }, px(spring.lon) > right - wide - 24 ? 1000 : 6);
  for (let lift = 0; lift <= 1; lift += 1) {
    offer({ x: left, y: lineAt(left + wide) - 9 - tall - lift * 7, anchor: 'start' }, 4 + lift);
  }
  offer({ x: left, y: lineAt(left) + size + 6, anchor: 'start' }, 5);
  /* a line that leaves the chart early is named above its run between the left edge and the spring point */
  for (const [share, extra] of [
    [0.55, 7],
    [0.4, 8],
    [0.7, 9],
  ]) {
    const end = left + (px(spring.lon) - left) * share;
    offer({ x: end, y: lineAt(end) - 9 - tall, anchor: 'end' }, extra);
  }
  for (const [share, extra] of [
    [0.3, 10],
    [0.45, 11],
    [0.15, 12],
  ]) {
    const start = left + (px(spring.lon) - left) * share;
    offer({ x: start, y: lineAt(start) + size + 6, anchor: 'start' }, extra);
  }
  b.place(layer, 'equator', lines, spots, { penalty, optional: late });
}

/* step 2: the moving spring point */
export function drawDrift(b: Board, layer: Layer): void {
  const { px, py, state } = b.use();
  const size = b.frame.labelSize();
  const y = py(0);
  const ticks: readonly [number, boolean][] = [
    [-499, false],
    [1, true],
    [500, false],
    [1000, true],
    [1500, false],
    [2000, true],
    [2500, false],
  ];
  /* under the second fish the spring point's label needs the room below the line */
  const spring = springPoint(state.year);
  const reading = springLines(b);
  const upper = (shift: number): Box =>
    b.field.boxOf(reading, size, size + 3, { x: px(spring.lon) - shift, y: py(spring.lat) - 9 - (size + 3), anchor: 'end' });
  const crowded = b.fishShare(upper(13)) > 0 && b.fishShare(upper(30)) > 0;
  /* where the cord runs over the point, its name goes below the line, and the year beside it there keeps silent */
  const right = b.field.boxOf(reading, size, size + 3, { x: px(spring.lon) + 13, y: py(spring.lat) - 9 - (size + 3), anchor: 'start' });
  const corded = b.onCord(upper(13)) && (b.onCord(right) || b.fishShare(right) > 0);
  const reach = estimateTextWidth('spring point', size) + 21;
  for (const [year, major] of ticks) {
    const x = px(springPoint(year).lon);
    b.line(layer, `tick-${year}`, x, y, x, y + (major ? 9 : 6), GOLD, 1.5);
    /* the point carries its own year, so the tick it stands on keeps silent */
    const next = px(springPoint(year + 1000).lon);
    const tight = year === 1000 && Math.abs(next - x) < estimateTextWidth(formatYear(2000), size) + 8;
    const gap = x - px(spring.lon);
    const under = corded && gap > 0 && gap < reach + estimateTextWidth(formatYear(year), size) / 2;
    if (!major || tight || under || Math.abs(gap) <= size * 2.4) continue;
    /* a year steps aside where the cord runs under its tick, and keeps silent where the cord is on both sides */
    const name = [{ text: formatYear(year), color: GOLD }];
    const sides = [
      { x, y: y + 12 + size, anchor: 'middle' },
      { x: x + 7, y: y + 12 + size, anchor: 'start' },
      { x: x - 7, y: y + 12 + size, anchor: 'end' },
    ] as const;
    const free = sides.find((spot) => !b.onCord(b.field.boxOf(name, size, size + 3, spot)));
    if (free) b.label(layer, `tick-${year}`, name[0].text, free.x, free.y, { anchor: free.anchor, color: GOLD });
  }
  drawEquator(b, layer, state.year, 'equator of the sky', b.frame.narrow ? 9 : 8, ['equator', 'of the sky']);
  if (crowded) return;
  b.place(
    layer,
    'sun-path',
    [{ text: 'the Sun’s yearly path', color: SOFT }],
    [
      { x: b.frame.rightEdge(), y: y - 9, anchor: 'end' },
      { x: b.field.margin + 2, y: y - 9, anchor: 'start' },
    ],
    { optional: true },
  );
}
