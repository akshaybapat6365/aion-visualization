import './fishes.css';

import { BLACK, GOLD, GRAY, INK, LABEL_FONT, LabelField, Layer, SOFT, SVG_NS, ease, estimateTextWidth, followPointer, holdTouch } from '../../sceneKit';
import type { Anchor, Attributes, Box, LabelLine, Spot } from '../../sceneKit';
import type { GuidedSceneFactory, GuidedSceneNote } from '../../types';
import { engraveFish } from './engraved';
import { FISHES_STARS, PLANET_MEETINGS, PLANET_TRACK, RAM_STARS, WATER_CARRIER_STARS } from './skyData';
import type { StarRow } from './skyData';
import {
  FIRST_YEAR,
  LAST_DAY,
  LAST_YEAR,
  clampYear,
  dateOnDay,
  equatorLatitude,
  formatYear,
  planetsOnDay,
  regionOfSpringPoint,
  springPoint,
  yearAtLongitude,
} from './skyMath';

const DEG = Math.PI / 180;

const STEP_COUNT = 6;
const PLANET_STEP = 2;
const TWEEN_MS = 900;

/** Sky box of a view: east edge, west edge, south edge, north edge, in degrees. */
type View = readonly [east: number, west: number, south: number, north: number];

const WHOLE_SKY: View = [40, -20.5, -13.5, 25];
const PLANET_SKY: View = [30.5, 8.5, -8.2, 5.6];
const LATE_SKY: View = [9.6, -20.4, -11.5, 12.5];

const STEP_VIEWS: readonly View[] = [WHOLE_SKY, WHOLE_SKY, PLANET_SKY, WHOLE_SKY, WHOLE_SKY, LATE_SKY];
const STEP_YEARS: readonly number[] = [1, 1, -6, 1, 1100, 1500];
const FIRST_MEETING_DAY = PLANET_MEETINGS[0].day;

const STEP_SUMMARIES: readonly string[] = [
  'A star chart of the Fishes. The first fish stands upright on the left, the second lies level on the right, and a cord of faint stars ties them together. Under the first fish, on the yearly path of the Sun, lies the spring point of AD 1, the place of the Sun when spring began.',
  'The equator of the sky crosses the path of the Sun at the gold spring point. Ticks on the path mark every 500 years from 500 BC to AD 2500. The spring point moves west as the years pass.',
  'Close view of the cord between the fishes. The tracks of Jupiter, for the king and life, and Saturn, for Israel and death, meet three times in 7 BC: on May 29, October 1 and December 5. That year’s spring point lies nine to fifteen degrees to the east.',
  'The first fish, Christ, stands upright north of the equator of AD 1, at 91 degrees to it. The second fish, the Antichrist, lies level south of it. A gold line and a pale line along the two fishes cross almost at a right angle.',
  'The spring point has moved west along the cord. Ticks mark 529 for St Benedict, the eleventh century, 1202 for Joachim of Flora and 1260 for the new age his followers awaited. A gold band marks 1000 to 1300, midway between the fishes.',
  'Close view of the second fish. Ticks mark its tail about 1500, the Reformation, Jung’s two dates for the Water Carrier, 1997 and 2154, and the border of the constellation in 2595. A ring marks today.',
];

interface Fish {
  lon: number;
  lat: number;
  /** Direction of the head, counted from west towards north, in degrees. */
  angle: number;
  length: number;
  halfWidth: number;
}

const FIRST_FISH: Fish = { lon: 26.2, lat: 16.9, angle: 114.4, length: 14.2, halfWidth: 3.5 };
const SECOND_FISH: Fish = { lon: -4.9, lat: 6.4, angle: 15.9, length: 16.2, halfWidth: 3.7 };

const NORTH_CORD = ['alpha', 'omicron', 'pi', 'eta', 'rho'];
const WEST_CORD = ['alpha', 'xi', 'nu', 'mu', 'zeta', 'epsilon', 'delta'];

/** Points on the outline of a fish (along its length, across its width) that names keep clear of. */
const FISH_RIM: readonly (readonly [number, number])[] = [
  [0.5, 0],
  [0.36, 0.72],
  [0.36, -0.72],
  [0.18, 0.98],
  [0.18, -0.98],
  [0, 0.94],
  [0, -0.94],
  [-0.16, 0.6],
  [-0.16, -0.6],
  [-0.3, 0],
  [-0.4, 0.41],
  [-0.4, -0.41],
  [-0.5, 0.82],
  [-0.5, -0.82],
  [-0.465, 0.41],
  [-0.465, -0.41],
  [-0.43, 0],
];
const CORD_STARS = new Set<string>([...NORTH_CORD, ...WEST_CORD]);
const STAR_BY_ID = new Map<string, StarRow>();
for (const star of FISHES_STARS) {
  if (star[0] && !STAR_BY_ID.has(star[0])) STAR_BY_ID.set(star[0], star);
}

function fishPoint(fish: Fish, along: number, across: number): [number, number] {
  const cos = Math.cos(fish.angle * DEG);
  const sin = Math.sin(fish.angle * DEG);
  return [fish.lon - (along * cos - across * sin), fish.lat + along * sin + across * cos];
}

/** True when a point of the sky lies on the body or the tail of a fish. */
function onFish(lon: number, lat: number, pad = 0.5): boolean {
  for (const fish of [FIRST_FISH, SECOND_FISH]) {
    const cos = Math.cos(fish.angle * DEG);
    const sin = Math.sin(fish.angle * DEG);
    const dLon = fish.lon - lon;
    const dLat = lat - fish.lat;
    const along = dLon * cos + dLat * sin;
    const across = dLat * cos - dLon * sin;
    if (Math.abs(along) <= fish.length / 2 + pad && Math.abs(across) <= fish.halfWidth + pad) return true;
  }
  return false;
}

function cordPoints(ids: readonly string[], fish: Fish): [number, number][] {
  const points: [number, number][] = [];
  for (const id of ids) {
    const star = STAR_BY_ID.get(id);
    if (star) points.push([star[1], star[2]]);
  }
  points.push(fishPoint(fish, -0.43 * fish.length, 0));
  return points;
}

/** Distance along the line of the first fish at which it meets the equator of AD 1. */
function footOfFirstFish(): number {
  const pole = springPoint(1).pole;
  let low = -25;
  let high = 0;
  for (let round = 0; round < 32; round += 1) {
    const middle = (low + high) / 2;
    const point = fishPoint(FIRST_FISH, middle, 0);
    if (point[1] - equatorLatitude(pole, point[0]) > 0) high = middle;
    else low = middle;
  }
  return (low + high) / 2;
}

const FIRST_FISH_FOOT = footOfFirstFish();
const NORTH_CORD_POINTS = cordPoints(NORTH_CORD, FIRST_FISH);
const WEST_CORD_POINTS = cordPoints(WEST_CORD, SECOND_FISH);
const KNOT = STAR_BY_ID.get('alpha') ?? (['alpha', 29.379, -9.061, 4.33, -111] as StarRow);

interface LabelOptions {
  anchor?: Anchor;
  color?: string;
  weight?: number;
  size?: number;
  rotate?: number;
}

/** The room one line of a name takes: its anchor point, its turn, and its box measured from that point. */
interface NameRoom {
  x: number;
  y: number;
  cos: number;
  sin: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
  show: number;
}

interface SceneState {
  view: [number, number, number, number];
  year: number;
  day: number;
  mix: number[];
}

export const notes: readonly GuidedSceneNote[] = [
  {
    label: 'Stars',
    text: 'Positions for the year 2000 from the published star lists of the Fishes, the Ram and the Water Carrier, set out along the yearly path of the Sun. North is up and east is left, as the sky looks from the northern half of the Earth.',
  },
  {
    label: 'Spring point',
    text: 'Reckoned for every year from the precession model of Vondrák, Capitaine and Wallace (2011). About the year 2595 the spring point reaches the border between the Fishes and the Water Carrier that astronomers fixed in 1928.',
  },
  {
    label: 'Jupiter and Saturn',
    text: 'Positions for 7 BC from the planetary theory VSOP87. The dates follow the Julian calendar.',
  },
  {
    label: 'Fish outlines',
    text: 'Each outline surrounds the stars of one fish and points along their longest line. Old globes and atlases draw the fishes in their own ways.',
  },
];

const createFishesScene: GuidedSceneFactory = (host, options) => {
  const currentYear = options.currentYear ?? new Date().getFullYear();
  let reducedMotion = options.reducedMotion;
  let step = Math.min(STEP_COUNT - 1, Math.max(0, options.initialStep ?? 0));
  let width = 640;
  let height = 400;
  let narrow = false;
  let scale = 10;
  let originX = 0;
  let originY = 0;
  let frame = 0;
  let playing = false;
  let lastFrameTime = 0;
  let disposed = false;
  let springSpot = -1;
  const field = new LabelField();
  /** The stars of this frame and the room its names take, so that no star shines through a name. */
  const starMarks: { node: SVGElement; x: number; y: number; radius: number }[] = [];
  const names: NameRoom[] = [];
  let showing = 1;

  const state: SceneState = {
    view: [...STEP_VIEWS[step]] as [number, number, number, number],
    year: STEP_YEARS[step],
    day: FIRST_MEETING_DAY,
    mix: Array.from({ length: STEP_COUNT }, (_, index) => (index === step ? 1 : 0)),
  };
  let tween: { from: SceneState; to: SceneState; start: number } | null = null;

  /* ---------- structure ---------- */

  const root = document.createElement('div');
  root.className = 'fishes';

  const chart = document.createElement('div');
  chart.className = 'fishes__chart';
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('xmlns', SVG_NS);
  svg.setAttribute('role', 'img');
  svg.setAttribute('class', 'fishes__svg');
  svg.setAttribute('font-family', LABEL_FONT);
  chart.appendChild(svg);

  const backdrop = document.createElementNS(SVG_NS, 'rect');
  backdrop.setAttribute('fill', BLACK);
  svg.appendChild(backdrop);

  const skyLayer = new Layer(svg, 'stars');
  const figureLayer = new Layer(svg, 'figure');
  if (options.plate) svg.append(skyLayer.group);
  const stepLayers = Array.from({ length: STEP_COUNT }, (_, index) => new Layer(svg, `step-${index + 1}`));
  const markerLayer = new Layer(svg, 'spring-point');

  const controls = document.createElement('div');
  controls.className = 'fishes__controls';

  const readout = document.createElement('p');
  readout.className = 'fishes__readout';
  const readoutValue = document.createElement('strong');
  const readoutText = document.createElement('span');
  readout.append(readoutValue, readoutText);

  const row = document.createElement('div');
  row.className = 'fishes__row';

  const playButton = document.createElement('button');
  playButton.type = 'button';
  playButton.className = 'fishes__play';

  const sliderId = `fishes-control-${Math.random().toString(36).slice(2, 8)}`;
  const sliderLabel = document.createElement('label');
  sliderLabel.className = 'fishes__slider-label';
  sliderLabel.htmlFor = sliderId;
  const slider = document.createElement('input');
  slider.type = 'range';
  slider.id = sliderId;
  slider.className = 'fishes__slider';

  row.append(playButton, sliderLabel, slider);
  controls.append(readout, row);
  root.append(chart, controls);
  host.appendChild(root);

  /* ---------- projection ---------- */

  function layout(): void {
    width = chart.clientWidth || 640;
    height = chart.clientHeight || 400;
    narrow = width < 560;
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.setAttribute('width', String(width));
    svg.setAttribute('height', String(height));
    backdrop.setAttribute('width', String(width));
    backdrop.setAttribute('height', String(height));
  }

  function fit(): void {
    const [east, west, south, north] = state.view;
    const padX = narrow ? 8 : 16;
    const padY = narrow ? 8 : 14;
    scale = Math.min((width - 2 * padX) / (east - west), (height - 2 * padY) / (north - south));
    originX = width / 2 + ((east + west) / 2) * scale;
    originY = height / 2 + ((north + south) / 2) * scale;
  }

  const px = (lon: number): number => originX - lon * scale;
  const py = (lat: number): number => originY - lat * scale;
  const lonAt = (x: number): number => (originX - x) / scale;
  const latAt = (y: number): number => (originY - y) / scale;

  function labelSize(): number {
    return narrow ? 13 : width < 760 ? 14 : 16;
  }

  function rightEdge(): number {
    return width - (narrow ? 6 : 14);
  }

  function drawText(layer: Layer, key: string, text: string, x: number, y: number, options: LabelOptions = {}): void {
    const size = options.size ?? labelSize();
    const attributes: Attributes = {
      x,
      y,
      fill: options.color ?? INK,
      'font-size': size,
      'font-weight': options.weight ?? 500,
      'text-anchor': options.anchor ?? 'start',
      stroke: BLACK,
      'stroke-width': 4,
      'stroke-linejoin': 'round',
      'paint-order': 'stroke',
      'data-label': key,
    };
    if (options.rotate) {
      attributes.transform = `rotate(${Math.round(options.rotate * 10) / 10} ${Math.round(x)} ${Math.round(y)})`;
    }
    const node = layer.shape(`label-${key}`, 'text', attributes);
    if (options.rotate) node.setAttribute('data-rotated', 'true');
    else {
      node.removeAttribute('transform');
      node.removeAttribute('data-rotated');
    }
    if (node.textContent !== text) node.textContent = text;
    const anchor = options.anchor ?? 'start';
    const long = estimateTextWidth(text, size, options.weight);
    const left = anchor === 'start' ? 0 : anchor === 'end' ? -long : -long / 2;
    const turn = (options.rotate ?? 0) * DEG;
    names.push({
      x,
      y,
      cos: Math.cos(turn),
      sin: Math.sin(turn),
      left,
      right: left + long,
      top: -size * 0.8,
      bottom: size * 0.26,
      show: showing,
    });
  }

  /** Dims each star that lies under a name, as far as that name shows. */
  function clearNames(): void {
    for (const star of starMarks) {
      let covered = 0;
      const pad = Math.min(3, star.radius * 0.6);
      for (const name of names) {
        if (name.show <= covered) continue;
        const dx = star.x - name.x;
        const dy = star.y - name.y;
        const along = dx * name.cos + dy * name.sin;
        const across = dy * name.cos - dx * name.sin;
        if (along > name.left - pad && along < name.right + pad && across > name.top - pad && across < name.bottom + pad) {
          covered = name.show;
        }
      }
      if (covered > 0.01) star.node.setAttribute('opacity', String(Math.round((1 - covered) * 100) / 100));
      else star.node.removeAttribute('opacity');
    }
  }

  /**
   * Draws a label of one or more lines at the best of the given places and
   * returns the index of that place, or -1 when an optional label has no room.
   */
  /** The share of a label box, from 0 to 1, that lies on the body or the tail of a fish. The box can be grown first. */
  function fishShare(box: Box, grow = 0): number {
    let hits = 0;
    for (let column = 0; column <= 6; column += 1) {
      for (let row = 0; row <= 3; row += 1) {
        const sx = box.x0 - grow + ((box.x1 - box.x0 + 2 * grow) * column) / 6;
        const sy = box.y0 - grow + ((box.y1 - box.y0 + 2 * grow) * row) / 3;
        if (onFish(lonAt(sx), latAt(sy))) hits += 1;
      }
    }
    return hits / 28;
  }

  /** Whether a label box lies across the cord that ties the fishes to the knot. */
  function onCord(box: Box): boolean {
    for (const cord of [NORTH_CORD_POINTS, WEST_CORD_POINTS]) {
      for (let index = 1; index < cord.length; index += 1) {
        const ax = px(cord[index - 1][0]);
        const ay = py(cord[index - 1][1]);
        const bx = px(cord[index][0]);
        const by = py(cord[index][1]);
        const parts = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 5));
        for (let part = 0; part <= parts; part += 1) {
          const sx = ax + ((bx - ax) * part) / parts;
          const sy = ay + ((by - ay) * part) / parts;
          if (sx > box.x0 - 2 && sx < box.x1 + 2 && sy > box.y0 - 2 && sy < box.y1 + 2) return true;
        }
      }
    }
    return false;
  }

  function place(
    layer: Layer,
    key: string,
    lines: readonly LabelLine[],
    spots: readonly Spot[],
    options: { size?: number; optional?: boolean; prefer?: number; penalty?: readonly number[] } = {},
  ): number {
    const size = options.size ?? labelSize();
    const lineHeight = size + 3;
    let best = 0;
    let bestCost = Number.POSITIVE_INFINITY;
    spots.forEach((spot, index) => {
      const cost =
        field.cost(field.boxOf(lines, size, lineHeight, spot)) +
        index * 0.01 +
        (options.penalty?.[index] ?? 0) -
        (index === options.prefer ? 0.6 : 0);
      if (cost < bestCost) {
        best = index;
        bestCost = cost;
      }
    });
    if (options.optional && bestCost >= 1000) return -1;
    let spot = spots[best];
    spot = field.clamp(field.boxOf(lines, size, lineHeight, spot), spot);
    const taken = field.boxOf(lines, size, lineHeight, spot);
    field.block({ x0: taken.x0 - size * 0.5, y0: taken.y0 - 1, x1: taken.x1 + size * 0.5, y1: taken.y1 + 1 });
    lines.forEach((entry, index) => {
      drawText(layer, index === 0 ? key : `${key}-${index + 1}`, entry.text, spot.x, spot.y + index * lineHeight, {
        anchor: spot.anchor,
        color: entry.color,
        weight: entry.weight,
        size,
      });
    });
    return best;
  }

  function label(layer: Layer, key: string, text: string, x: number, y: number, options: LabelOptions = {}): void {
    if (options.rotate) {
      drawText(layer, key, text, x, y, options);
      return;
    }
    place(layer, key, [{ text, color: options.color, weight: options.weight }], [{ x, y, anchor: options.anchor ?? 'start' }], {
      size: options.size,
    });
  }

  function line(
    layer: Layer,
    key: string,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    stroke: string,
    strokeWidth: number,
    extra: Attributes = {},
  ): void {
    layer.shape(key, 'line', { x1, y1, x2, y2, stroke, 'stroke-width': strokeWidth, 'stroke-linecap': 'round', ...extra });
  }

  function pathOf(points: readonly (readonly [number, number])[]): string {
    return points
      .map((point, index) => `${index === 0 ? 'M' : 'L'}${px(point[0]).toFixed(1)} ${py(point[1]).toFixed(1)}`)
      .join(' ');
  }

  function fishPath(fish: Fish): string {
    const L = fish.length;
    const w = fish.halfWidth;
    const at = (along: number, across: number): string => {
      const [lon, lat] = fishPoint(fish, along * L, across * w);
      return `${px(lon).toFixed(1)} ${py(lat).toFixed(1)}`;
    };
    return [
      `M${at(0.5, 0)}`,
      `C${at(0.3, 1.2)} ${at(-0.1, 1.02)} ${at(-0.3, 0)}`,
      `L${at(-0.5, 0.82)}`,
      `L${at(-0.43, 0)}`,
      `L${at(-0.5, -0.82)}`,
      `L${at(-0.3, 0)}`,
      `C${at(-0.1, -1.02)} ${at(0.3, -1.2)} ${at(0.5, 0)}`,
      'Z',
    ].join(' ');
  }

  /* ---------- drawing ---------- */

  function starRadius(magnitude: number): number {
    const zoom = Math.min(1.7, Math.max(0.95, 0.72 + scale / 26));
    return Math.max(1.05, (6.7 - magnitude) * 0.78) * zoom;
  }

  function drawSky(): void {
    skyLayer.begin();
    starMarks.length = 0;
    const inView = (star: StarRow): boolean => {
      const x = px(star[1]);
      const y = py(star[2]);
      return x > -12 && x < width + 12 && y > -12 && y < height + 12;
    };
    const groups: readonly [string, readonly StarRow[], string, number][] = [
      ['ram', RAM_STARS, GRAY, 0.86],
      ['water', WATER_CARRIER_STARS, GRAY, 0.86],
      ['fishes', FISHES_STARS, INK, 1],
    ];
    for (const [name, stars, fill, factor] of groups) {
      stars.forEach((star, index) => {
        if (!inView(star)) return;
        const x = px(star[1]);
        const y = py(star[2]);
        const radius = starRadius(star[3]) * factor;
        const node = skyLayer.shape(`${name}-${index}`, 'circle', { cx: x, cy: y, r: radius, fill });
        starMarks.push({ node, x, y, radius });
        if (name === 'fishes' && star[3] <= 5.6) field.avoid(x, y, CORD_STARS.has(star[0]) ? 2 : 1);
      });
    }
    skyLayer.end();
  }

  function drawFigure(): void {
    const layer = figureLayer;
    layer.begin();
    const [east, west] = state.view;
    const axes = state.mix[3];
    layer.shape('sun-path', 'line', {
      x1: 0,
      y1: py(0),
      x2: width,
      y2: py(0),
      stroke: GRAY,
      'stroke-width': 1.25,
    });
    layer.shape('cord-north', 'path', {
      d: pathOf(NORTH_CORD_POINTS),
      fill: 'none',
      stroke: SOFT,
      'stroke-width': 1.25,
      'stroke-linejoin': 'round',
      'stroke-dasharray': '1 5',
      'stroke-linecap': 'round',
    });
    layer.shape('cord-west', 'path', {
      d: pathOf(WEST_CORD_POINTS),
      fill: 'none',
      stroke: SOFT,
      'stroke-width': 1.25,
      'stroke-linejoin': 'round',
      'stroke-dasharray': '1 5',
      'stroke-linecap': 'round',
    });
    for (const [name, fish, ink, fill] of [
      ['first', FIRST_FISH, axes > 0.5 ? GOLD : INK, axes > 0.5 ? 'rgba(212,175,55,0.10)' : 'rgba(244,240,232,0.06)'],
      ['second', SECOND_FISH, INK, 'rgba(244,240,232,0.06)'],
    ] as const) {
      const at = (along: number, across: number): readonly [number, number] => {
        const [lon, lat] = fishPoint(fish, along * fish.length, across * fish.halfWidth);
        return [px(lon), py(lat)];
      };
      for (const [along, across] of FISH_RIM) field.avoid(...at(along, across), 2);
      if (options.plate) {
        engraveFish(layer, name, at(0.5, 0), at(-0.5, 0), fish.halfWidth * scale);
        continue;
      }
      const [cx, cy] = at(0.37, 0.3);
      layer.shape(`fish-${name}`, 'path', { d: fishPath(fish), fill, stroke: ink, 'stroke-width': 1.5, 'stroke-linejoin': 'round' });
      layer.shape(`eye-${name}`, 'circle', { cx, cy, r: narrow ? 1.4 : 1.9, fill: INK });
    }
    layer.shape('knot', 'circle', {
      cx: px(KNOT[1]),
      cy: py(KNOT[2]),
      r: starRadius(KNOT[3]) + 3.2,
      fill: 'none',
      stroke: SOFT,
      'stroke-width': 1.1,
    });
    field.blockCircle(px(KNOT[1]), py(KNOT[2]), starRadius(KNOT[3]) + 4.5);
    layer.end();
  }

  const HAIR = 15;
  const HIGH_POLE = 26;

  /** The marker takes its room before the step draws; its name is placed after the step, where room is left. */
  function reserveSpringPoint(): void {
    const spring = springPoint(state.year);
    const x = px(spring.lon);
    const y = py(spring.lat);
    field.blockCircle(x, y, narrow ? 7 : 8);
    field.blockLine(x, y - HAIR, x, y + HAIR, 2);
  }

  function springLines(): LabelLine[] {
    return [{ text: 'spring point' }, { text: formatYear(state.year), color: GOLD, weight: 600 }];
  }

  function drawSpringPoint(): void {
    const layer = markerLayer;
    layer.begin();
    const spring = springPoint(state.year);
    const x = px(spring.lon);
    const y = py(spring.lat);
    const planets = state.mix[PLANET_STEP] > 0.5;
    const size = labelSize();
    const lineHeight = size + 3;
    const lines = springLines();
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
    const underEdge: Spot = { x: rightEdge(), y: y + HAIR + 5 + size * 0.8, anchor: 'end' };
    /* the place against the right edge serves only a spring point that stands close to that edge */
    const atEdge = x + 4 + estimateTextWidth('spring point', size) > rightEdge();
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
    const chosen = place(layer, 'spring', lines, spots, {
      prefer: springSpot,
      penalty: spots.map(
        (spot) =>
          (high.includes(spot) ? 3 : 0) +
          (spot === underEdge && !atEdge ? 2000 : 0) +
          60 * fishShare(field.boxOf(lines, size, lineHeight, spot)),
      ),
    });
    springSpot = chosen;
    const tall = high.includes(spots[chosen]);
    line(layer, 'hair', x, y - HAIR - (tall ? HIGH_POLE : 0), x, y + HAIR, GOLD, 1.25);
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

  function drawFishNames(layer: Layer, color: string, optional: boolean): void {
    const first = fishPoint(FIRST_FISH, 0.12 * FIRST_FISH.length, -1.25 * FIRST_FISH.halfWidth);
    place(layer, 'first-fish', [{ text: 'first fish', color }], [{ x: px(first[0]) + 4, y: py(first[1]), anchor: 'start' }], {
      optional,
    });
    const second = fishPoint(SECOND_FISH, 0.02 * SECOND_FISH.length, 1.32 * SECOND_FISH.halfWidth);
    const head = fishPoint(SECOND_FISH, 0.2 * SECOND_FISH.length, 1.3 * SECOND_FISH.halfWidth);
    const under = fishPoint(SECOND_FISH, 0.1 * SECOND_FISH.length, -1.2 * SECOND_FISH.halfWidth);
    /* under the fish the name keeps clear of the line of the Sun's path, or it is left out */
    const belly = py(under[1]) + labelSize() * 0.8;
    const underY = Math.max(belly - 2, Math.min(belly + 2, py(0) - 6));
    const onPath = py(0) - underY < 5 && underY - labelSize() < py(0);
    place(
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

  function drawNeighbours(layer: Layer, waterLatitude: number): void {
    label(layer, 'ram', 'the Ram', px(36.4), py(12.6), { anchor: 'middle', color: GRAY });
    label(layer, 'water-carrier', 'the Water Carrier', rightEdge(), py(waterLatitude), { anchor: 'end', color: GRAY });
  }

  /* step 1: the figure and its names */
  function drawNames(layer: Layer): void {
    const size = labelSize();
    drawFishNames(layer, INK, false);
    label(layer, 'knot', 'the knot', px(KNOT[1]) + 10, py(KNOT[2]) + size * 0.36, { anchor: 'start' });
    const mu = STAR_BY_ID.get('mu');
    if (mu) label(layer, 'cord', 'the cord', px(mu[1]) + 6, py(mu[2]) + size + 5, { anchor: 'start' });
    label(layer, 'sun-path', "the Sun’s yearly path", rightEdge(), py(0) + size + 5, { anchor: 'end', color: SOFT });
    drawNeighbours(layer, -8.6);
  }

  /**
   * The dashed equator with its name. The name runs along the line where it covers nothing;
   * otherwise it stands level at an end of the line, in two rows on a narrow chart.
   */
  function drawEquator(
    layer: Layer,
    year: number,
    name: string,
    offset: number,
    rows: readonly string[] = [name],
    keepClear: Box | null = null,
  ): void {
    const spring = springPoint(year);
    const points: [number, number][] = [];
    for (let lon = Math.ceil(lonAt(0)) + 1; lon >= lonAt(width) - 2; lon -= 1) {
      points.push([lon, equatorLatitude(spring.pole, lon)]);
    }
    layer.shape('equator', 'path', {
      d: pathOf(points),
      fill: 'none',
      stroke: SOFT,
      'stroke-width': 1.4,
      'stroke-dasharray': '7 5',
    });
    const size = labelSize();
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
    if (px(lon) + length * Math.cos(slope(lon)) > rightEdge()) {
      lon = spring.lon + offset;
      anchor = 'end';
    }
    const angle = slope(anchor === 'start' ? lon : lon + 3);
    const x = px(lon);
    const y = py(equatorLatitude(spring.pole, lon)) - 6;
    const reach = anchor === 'start' ? length : -length;
    const middle = size * 0.36;
    /* the name may run along the line only where it covers no fish, no other name and no mark */
    let free = true;
    for (let part = 0; part <= 10 && free; part += 1) {
      const along = (reach * part) / 10;
      for (const lift of [-size * 0.2, middle, size * 0.85]) {
        const sx = x + along * Math.cos(angle) + lift * Math.sin(angle);
        const sy = y + along * Math.sin(angle) - lift * Math.cos(angle);
        if (sx < 3 || sx > width - 3 || sy < 3 || sy > height - 3) free = false;
        else if (onFish(lonAt(sx), latAt(sy))) free = false;
        else if (field.collision({ x0: sx - 3, y0: sy - 3, x1: sx + 3, y1: sy + 3 }) > 6) free = false;
      }
    }
    for (let index = 2; index < points.length; index += 2) {
      const from = points[index - 2];
      const to = points[index];
      field.blockLine(px(from[0]), py(from[1]), px(to[0]), py(to[1]), 3);
    }
    if (free) {
      label(layer, 'equator', name, x, y, { anchor, color: SOFT, rotate: angle / DEG });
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
    const right = rightEdge();
    const left = narrow ? 6 : 14;
    const lineAt = (sx: number): number => py(equatorLatitude(spring.pole, lonAt(sx)));
    const spots: Spot[] = [];
    const penalty: number[] = [];
    const offer = (spot: Spot, extra: number): void => {
      const box = field.boxOf(lines, size, lineHeight, spot);
      const fish = fishShare(box, 5) > 0 ? 1000 : 0;
      /* a name across the Sun's path would read as a name of that line */
      const path = box.y0 - 3 < py(0) && py(0) < box.y1 + 3 ? 1000 : 0;
      const taken =
        keepClear !== null &&
        box.x0 < keepClear.x1 &&
        keepClear.x0 < box.x1 &&
        box.y0 < keepClear.y1 &&
        keepClear.y0 < box.y1
          ? 1000
          : 0;
      spots.push(spot);
      penalty.push(extra + fish + path + taken + (onCord(box) ? 30 : 0));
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
    place(layer, 'equator', lines, spots, { penalty });
  }

  /* step 2: the moving spring point */
  function drawDrift(layer: Layer): void {
    const size = labelSize();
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
    const tickGap = Math.abs(px(springPoint(500).lon) - px(springPoint(1).lon));
    const widest = Math.max(...ticks.map(([year]) => estimateTextWidth(formatYear(year), size)));
    const everyTick = !narrow && tickGap >= widest + size;
    /* under the second fish the spring point's label needs the room below the line */
    const spring = springPoint(state.year);
    const reading = springLines();
    const upper = (shift: number): Box =>
      field.boxOf(reading, size, size + 3, {
        x: px(spring.lon) - shift,
        y: py(spring.lat) - 9 - (size + 3),
        anchor: 'end',
      });
    const crowded = fishShare(upper(13)) > 0 && fishShare(upper(30)) > 0;
    /* where every tick has a name, the names beside the spring point give way to its label */
    const room =
      crowded && everyTick
        ? field.boxOf(reading, size, size + 3, {
            x: px(spring.lon) + 13,
            y: py(spring.lat) + 11 + size * 0.8,
            anchor: 'start',
          })
        : null;
    for (const [year, major] of ticks) {
      const x = px(springPoint(year).lon);
      line(layer, `tick-${year}`, x, y, x, y + 8, GOLD, 1.5);
      const reach = estimateTextWidth(formatYear(year), size) / 2 + size * 0.6;
      const givesWay = room !== null && x + reach > room.x0 && x - reach < room.x1;
      if ((everyTick || major) && !givesWay) {
        label(layer, `tick-${year}`, formatYear(year), x, y + 11 + size, { anchor: 'middle', color: GOLD });
      }
    }
    drawNeighbours(layer, narrow ? -13 : -8.6);
    drawEquator(layer, state.year, 'equator of the sky', narrow ? 9 : 8, ['equator', 'of the sky'], room);
    drawFishNames(layer, SOFT, true);
    if (crowded) return;
    const path: LabelLine[] = [{ text: "the Sun’s yearly path", color: SOFT }];
    place(
      layer,
      'sun-path',
      path,
      [
        { x: rightEdge(), y: y + 11 + 2 * size + 5, anchor: 'end' },
        { x: rightEdge(), y: y - 8, anchor: 'end' },
      ],
      { optional: true },
    );
  }

  /* step 3: Jupiter and Saturn in 7 BC */
  function drawPlanets(layer: Layer): void {
    const size = labelSize();
    const jupiterTrack: [number, number][] = [];
    const saturnTrack: [number, number][] = [];
    for (const row of PLANET_TRACK) {
      jupiterTrack.push([row[0], row[1]]);
      saturnTrack.push([row[2], row[3]]);
    }
    layer.shape('track-saturn', 'path', {
      d: pathOf(saturnTrack),
      fill: 'none',
      stroke: SOFT,
      'stroke-width': 1.6,
      'stroke-linejoin': 'round',
    });
    layer.shape('track-jupiter', 'path', {
      d: pathOf(jupiterTrack),
      fill: 'none',
      stroke: GOLD,
      'stroke-width': 1.8,
      'stroke-linejoin': 'round',
    });
    const trackLons = [...jupiterTrack, ...saturnTrack].map((point) => point[0]);
    const trackLats = [...jupiterTrack, ...saturnTrack].map((point) => point[1]);
    field.block({
      x0: px(Math.max(...trackLons)) - 3,
      y0: py(Math.max(...trackLats)) - 3,
      x1: px(Math.min(...trackLons)) + 3,
      y1: py(Math.min(...trackLats)) + 3,
    });
    const meetingNames = ['May 29', 'October 1', 'December 5'];
    PLANET_MEETINGS.forEach((meeting, index) => {
      const x = px(meeting.lon);
      const y = py((meeting.jupiterLat + meeting.saturnLat) / 2);
      const radius = Math.max(12, scale * 0.95);
      layer.shape(`meeting-${index}`, 'circle', { cx: x, cy: y, r: radius, fill: 'none', stroke: INK, 'stroke-width': 1.2 });
      field.blockCircle(x, y, radius);
      const below = index !== 1;
      label(layer, `meeting-${index}`, meetingNames[index], x, below ? y + radius + size + 2 : y - radius - 6, {
        anchor: 'middle',
      });
    });
    const now = planetsOnDay(state.day);
    layer.shape('saturn', 'circle', {
      cx: px(now.saturn[0]),
      cy: py(now.saturn[1]),
      r: narrow ? 4.5 : 5.5,
      fill: INK,
      stroke: BLACK,
      'stroke-width': 1.5,
    });
    layer.shape('jupiter', 'circle', {
      cx: px(now.jupiter[0]),
      cy: py(now.jupiter[1]),
      r: narrow ? 5.5 : 6.5,
      fill: GOLD,
      stroke: BLACK,
      'stroke-width': 1.5,
    });
    const west = state.view[1];
    const south = state.view[2];
    const north = state.view[3];
    const moonLon = west + (narrow ? 1.6 : 1.4);
    const moonLat = north - (narrow ? 1.5 : 1.3);
    layer.shape('moon', 'circle', { cx: px(moonLon), cy: py(moonLat), r: 0.26 * scale, fill: SOFT });
    label(layer, 'moon', 'full Moon, to scale', px(moonLon) - 0.26 * scale - 7, py(moonLat) + size * 0.36, {
      anchor: 'end',
      color: SOFT,
    });
    const legendX = Math.min(rightEdge(), px(west) - (narrow ? 2 : 6));
    const legendY = Math.min(height - field.margin - 4, py(south) - (narrow ? 4 : 8));
    label(layer, 'saturn-name', 'Saturn: star of Israel, death', legendX, legendY, { anchor: 'end' });
    label(layer, 'jupiter-name', 'Jupiter: the king, life', legendX, legendY - size - 5, { anchor: 'end', color: GOLD });
    const mu = STAR_BY_ID.get('mu');
    const nu = STAR_BY_ID.get('nu');
    if (mu && nu) {
      place(
        layer,
        'cord',
        [{ text: 'the cord', color: SOFT }],
        [
          { x: px(mu[1]), y: py(mu[2]) + size + 8, anchor: 'middle' },
          { x: px(nu[1]) + 10, y: py(nu[2]) + size * 0.36, anchor: 'start' },
        ],
        { optional: true },
      );
    }
  }

  /* step 4: upright and level */
  function drawAxes(layer: Layer): void {
    const size = labelSize();
    drawEquator(layer, 1, 'equator of the sky, AD 1', narrow ? 21 : 20);
    const firstA = fishPoint(FIRST_FISH, FIRST_FISH_FOOT, 0);
    const firstB = fishPoint(FIRST_FISH, 0.62 * FIRST_FISH.length, 0);
    line(layer, 'axis-first', px(firstA[0]), py(firstA[1]), px(firstB[0]), py(firstB[1]), GOLD, 2);
    field.blockLine(px(firstA[0]), py(firstA[1]), px(firstB[0]), py(firstB[1]), 3);
    const secondA = fishPoint(SECOND_FISH, -0.66 * SECOND_FISH.length, 0);
    const secondB = fishPoint(SECOND_FISH, 0.62 * SECOND_FISH.length, 0);
    line(layer, 'axis-second', px(secondA[0]), py(secondA[1]), px(secondB[0]), py(secondB[1]), INK, 2);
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
    label(layer, 'angle', '91°', fx + ((ux + vx) / bisector) * reach, fy + ((uy + vy) / bisector) * reach + size * 0.36, {
      anchor: 'middle',
      color: GOLD,
      weight: 600,
    });
    const first = fishPoint(FIRST_FISH, 0.2 * FIRST_FISH.length, -1.25 * FIRST_FISH.halfWidth);
    const upright: LabelLine[] = narrow
      ? [
          { text: 'upright: the first fish,', color: GOLD },
          { text: 'Christ', color: GOLD },
        ]
      : [{ text: 'upright: the first fish, Christ', color: GOLD }];
    place(layer, 'upright', upright, [{ x: px(first[0]) + 4, y: py(first[1]) - (narrow ? size + 3 : 0), anchor: 'start' }]);
    const level: LabelLine[] = narrow
      ? [{ text: 'level: the second fish,' }, { text: 'Antichrist' }]
      : [{ text: 'level: the second fish, Antichrist' }];
    const head = fishPoint(SECOND_FISH, 0.5 * SECOND_FISH.length, 0);
    place(layer, 'level', level, [{ x: Math.min(rightEdge(), px(head[0]) + 6), y: py(0) + size + 7, anchor: 'end' }]);
  }

  interface Callout {
    key: string;
    year: number;
    text: string;
    short?: string;
    color: string;
    hollow?: boolean;
    /** Left out first when the frame is too short for every note. */
    spare?: boolean;
  }

  /**
   * Dated notes under the Sun's path. Every note stands to the right of its
   * tick, and the tick furthest to the right takes the row nearest the path,
   * so that no leader line crosses a note.
   */
  function drawCallouts(layer: Layer, callouts: readonly Callout[]): void {
    if (options.plate) return;
    const size = labelSize();
    const base = py(0);
    const room = height - field.margin - base - size * 0.3;
    let rowHeight = size + (narrow ? 4 : 7);
    let drop = 16;
    if (drop + size + (callouts.length - 1) * rowHeight > room) {
      rowHeight = size + 2;
      drop = 10;
    }
    let shown = [...callouts].sort((a, b) => b.year - a.year);
    while (shown.length > 1 && drop + size + (shown.length - 1) * rowHeight > room) {
      const spare = shown.findIndex((callout) => callout.spare);
      shown = shown.filter((_, index) => index !== (spare < 0 ? shown.length - 1 : spare));
    }
    for (const callout of callouts) {
      if (shown.includes(callout)) continue;
      const x = px(springPoint(callout.year).lon);
      line(layer, `mark-${callout.key}`, x, base, x, base + 7, callout.color, 1.3);
    }
    shown.forEach((callout, row) => {
      const x = px(springPoint(callout.year).lon);
      const rowY = base + drop + size + row * rowHeight;
      const elbowY = rowY - size * 0.34;
      const textX = x + 13;
      const textRoom = width - field.margin - textX;
      const text = callout.short && estimateTextWidth(callout.text, size) > textRoom ? callout.short : callout.text;
      layer.shape(`lead-${callout.key}`, 'path', {
        d: `M${x.toFixed(1)} ${base.toFixed(1)} L${x.toFixed(1)} ${elbowY.toFixed(1)} L${(x + 9).toFixed(1)} ${elbowY.toFixed(1)}`,
        fill: 'none',
        stroke: callout.color,
        'stroke-width': 1.3,
      });
      layer.shape(`dot-${callout.key}`, 'circle', {
        cx: x,
        cy: base,
        r: narrow ? 2.6 : 3.2,
        fill: callout.hollow ? BLACK : callout.color,
        stroke: callout.color,
        'stroke-width': 1.3,
      });
      field.blockLine(x, base, x, elbowY, 2);
      field.blockLine(x, elbowY, x + 9, elbowY, 2);
      label(layer, callout.key, text, textX, rowY, { color: callout.color });
    });
  }

  function drawCrossedPath(layer: Layer): void {
    const from = px(springPoint(1).lon);
    const to = px(springPoint(Math.max(1, state.year)).lon);
    line(layer, 'crossed', from, py(0), to, py(0), GOLD, 3.5);
  }

  /* step 5: the turn midway */
  function drawMidway(layer: Layer): void {
    drawCrossedPath(layer);
    const left = px(springPoint(1000).lon);
    const right = px(springPoint(1300).lon);
    const base = py(0);
    const top = base - (narrow ? 44 : 66);
    layer.shape('band', 'rect', { x: left, y: top, width: right - left, height: base - top, fill: 'rgba(212,175,55,0.2)' });
    line(layer, 'band-left', left, top, left, base, GOLD, 1);
    line(layer, 'band-right', right, top, right, base, GOLD, 1);
    field.block({ x0: left, y0: top, x1: right, y1: base });
    label(layer, 'midway', 'midway', (left + right) / 2, top - 7, { anchor: 'middle', color: GOLD, weight: 600 });
    drawCallouts(layer, [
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
    ]);
    drawFishNames(layer, SOFT, true);
  }

  /* step 6: the second fish and the Water Carrier */
  function drawLate(layer: Layer): void {
    const size = labelSize();
    drawCrossedPath(layer);
    drawCallouts(layer, [
      {
        key: 'tail',
        year: 1500,
        text: 'about 1500: tail of the second fish, Reformation',
        short: 'about 1500: tail, Reformation',
        color: GOLD,
      },
      { key: 'jung-1997', year: 1997, text: "AD 1997: Jung’s first date for the Water Carrier", short: "AD 1997: Jung’s first date", color: GOLD },
      { key: 'today', year: currentYear, text: 'today', color: SOFT, hollow: true, spare: true },
      { key: 'jung-2154', year: 2154, text: "AD 2154: Jung’s second date", color: GOLD },
      { key: 'border', year: 2595, text: 'AD 2595: border of the Water Carrier', short: 'AD 2595: border', color: GRAY },
    ]);
    const second = fishPoint(SECOND_FISH, 0.02 * SECOND_FISH.length, 1.32 * SECOND_FISH.halfWidth);
    label(layer, 'second-fish', 'second fish', px(second[0]), py(second[1]) - 3, { anchor: 'middle' });
    const delta = STAR_BY_ID.get('delta');
    const tail = fishPoint(SECOND_FISH, -0.43 * SECOND_FISH.length, 0);
    if (delta && !narrow) {
      const t = (delta[1] - 6.6) / (delta[1] - tail[0]);
      const lat = delta[2] + (tail[1] - delta[2]) * t;
      place(
        layer,
        'cord',
        [{ text: 'the cord', color: SOFT }],
        [
          { x: px(6.6), y: py(lat) + size + 6, anchor: 'middle' },
          { x: px(6.6), y: py(lat) - 9, anchor: 'middle' },
        ],
        { optional: true },
      );
    }
    place(
      layer,
      'water-carrier',
      [{ text: 'the Water Carrier', color: GRAY }],
      [
        { x: rightEdge(), y: py(0) - 9, anchor: 'end' },
        { x: rightEdge(), y: py(-10.4), anchor: 'end' },
        { x: rightEdge(), y: field.margin + size, anchor: 'end' },
      ],
      { optional: true },
    );
  }

  const STEP_DRAWINGS = [drawNames, drawDrift, drawPlanets, drawAxes, drawMidway, drawLate];

  function render(): void {
    fit();
    field.reset(width, height, narrow ? 4 : 8);
    names.length = 0;
    showing = 1;
    drawSky();
    drawFigure();
    reserveSpringPoint();
    stepLayers.forEach((layer, index) => {
      const opacity = state.mix[index];
      layer.show(opacity);
      if (opacity <= 0.01) return;
      showing = Math.min(1, opacity);
      layer.begin();
      STEP_DRAWINGS[index](layer);
      layer.end();
    });
    showing = 1;
    drawSpringPoint();
    clearNames();
    updateReadout();
  }

  /* ---------- controls ---------- */

  function planetMode(): boolean {
    return step === PLANET_STEP;
  }

  function syncControls(): void {
    const planets = planetMode();
    slider.min = String(planets ? 0 : FIRST_YEAR);
    slider.max = String(planets ? LAST_DAY : LAST_YEAR);
    slider.step = planets ? '1' : '10';
    sliderLabel.textContent = planets ? 'Months of 7 BC' : 'Year';
    slider.setAttribute('aria-label', planets ? 'Day in the year 7 BC' : 'Year of the spring point');
    playButton.hidden = reducedMotion;
    svg.setAttribute('aria-label', STEP_SUMMARIES[step]);
    root.setAttribute('data-step', String(step + 1));
  }

  function updateReadout(): void {
    if (planetMode()) {
      const date = dateOnDay(state.day);
      const meeting = PLANET_MEETINGS.find((entry) => Math.abs(entry.day - state.day) <= 2.5);
      const apart = (meeting ? meeting.separation : planetsOnDay(state.day).separation).toFixed(2);
      readoutValue.textContent = date;
      readoutText.textContent = meeting
        ? `Jupiter passes Saturn, ${apart}° apart.`
        : `Jupiter and Saturn stand ${apart}° apart.`;
      slider.value = String(Math.round(state.day));
      slider.setAttribute('aria-valuetext', `${date}, Jupiter and Saturn ${apart} degrees apart`);
    } else {
      const year = Math.round(state.year);
      const region = regionOfSpringPoint(year);
      readoutValue.textContent = formatYear(year);
      readoutText.textContent = `The spring point stands in ${region}.`;
      slider.value = String(year);
      slider.setAttribute('aria-valuetext', `${formatYear(year)}, spring point in ${region}`);
    }
    playButton.textContent = playing ? 'Pause' : 'Play';
    playButton.setAttribute('aria-pressed', playing ? 'true' : 'false');
  }

  function setValue(value: number): void {
    tween = null;
    if (planetMode()) {
      state.day = Math.min(LAST_DAY, Math.max(0, value));
    } else {
      state.year = clampYear(value);
    }
    settle();
    render();
  }

  /** Jump every tweened quantity of the current step to its end value, except the value the visitor controls. */
  function settle(): void {
    state.view = [...STEP_VIEWS[step]] as [number, number, number, number];
    state.mix = state.mix.map((_, index) => (index === step ? 1 : 0));
  }

  function stopPlaying(): void {
    playing = false;
  }

  function requestFrame(): void {
    if (frame || disposed) return;
    if (typeof requestAnimationFrame !== 'function') return;
    frame = requestAnimationFrame(onFrame);
  }

  function onFrame(now: number): void {
    frame = 0;
    if (disposed) return;
    let active = false;
    if (tween) {
      if (tween.start < 0) tween.start = now;
      const t = Math.min(1, Math.max(0, (now - tween.start) / TWEEN_MS));
      const k = ease(t);
      for (let index = 0; index < 4; index += 1) {
        state.view[index] = tween.from.view[index] + (tween.to.view[index] - tween.from.view[index]) * k;
      }
      state.year = tween.from.year + (tween.to.year - tween.from.year) * k;
      state.day = tween.from.day + (tween.to.day - tween.from.day) * k;
      for (let index = 0; index < STEP_COUNT; index += 1) {
        const from = tween.from.mix[index];
        const to = tween.to.mix[index];
        if (to > from) state.mix[index] = from + (to - from) * Math.min(1, Math.max(0, (t - 0.5) / 0.5));
        else state.mix[index] = from + (to - from) * Math.min(1, t / 0.45);
      }
      if (t >= 1) tween = null;
      else active = true;
    } else if (playing) {
      const elapsed = lastFrameTime ? Math.min(64, now - lastFrameTime) : 16;
      if (planetMode()) {
        state.day += (elapsed / 1000) * 32;
        if (state.day >= LAST_DAY) {
          state.day = LAST_DAY;
          stopPlaying();
        }
      } else {
        state.year += (elapsed / 1000) * 230;
        if (state.year >= LAST_YEAR) {
          state.year = LAST_YEAR;
          stopPlaying();
        }
      }
      active = playing;
    }
    lastFrameTime = now;
    render();
    if (active) requestFrame();
    else lastFrameTime = 0;
  }

  function goToStep(index: number, animate: boolean): void {
    hand.drop();
    step = Math.min(STEP_COUNT - 1, Math.max(0, index));
    stopPlaying();
    const target: SceneState = {
      view: [...STEP_VIEWS[step]] as [number, number, number, number],
      year: STEP_YEARS[step],
      day: FIRST_MEETING_DAY,
      mix: Array.from({ length: STEP_COUNT }, (_, layerIndex) => (layerIndex === step ? 1 : 0)),
    };
    syncControls();
    if (animate && !reducedMotion && typeof requestAnimationFrame === 'function') {
      tween = {
        from: { view: [...state.view] as [number, number, number, number], year: state.year, day: state.day, mix: [...state.mix] },
        to: target,
        start: -1,
      };
      if (step === PLANET_STEP) state.day = target.day;
      updateReadout();
      requestFrame();
    } else {
      tween = null;
      state.view = target.view;
      state.year = target.year;
      state.day = target.day;
      state.mix = target.mix;
      render();
    }
  }

  /* ---------- events ---------- */

  function onSliderInput(): void {
    stopPlaying();
    setValue(Number(slider.value));
  }

  function onSliderKey(event: KeyboardEvent): void {
    const planets = planetMode();
    const value = planets ? state.day : state.year;
    let next: number | null = null;
    if (event.key === 'PageUp') next = value + (planets ? 30 : 100);
    else if (event.key === 'PageDown') next = value - (planets ? 30 : 100);
    else if (event.shiftKey && (event.key === 'ArrowRight' || event.key === 'ArrowUp')) next = value + 1;
    else if (event.shiftKey && (event.key === 'ArrowLeft' || event.key === 'ArrowDown')) next = value - 1;
    if (next === null) return;
    event.preventDefault();
    stopPlaying();
    setValue(next);
  }

  function onPlay(): void {
    if (reducedMotion) return;
    if (playing) {
      stopPlaying();
      render();
      return;
    }
    tween = null;
    settle();
    if (planetMode()) {
      if (state.day >= LAST_DAY - 1) state.day = 0;
    } else if (state.year >= LAST_YEAR - 1) {
      state.year = FIRST_YEAR;
    }
    playing = true;
    lastFrameTime = 0;
    render();
    requestFrame();
  }

  function yearFromPointer(event: PointerEvent): number {
    const box = svg.getBoundingClientRect();
    const x = ((event.clientX - box.left) / (box.width || width)) * width;
    return yearAtLongitude(lonAt(x));
  }

  const hand = followPointer(svg, {
    press(event) {
      if (!(event.target instanceof Element) || event.target.getAttribute('data-handle') !== 'spring-point' || planetMode()) return null;
      stopPlaying();
      root.classList.add('is-dragging');
      event.preventDefault();
      return true;
    },
    move(event) {
      setValue(yearFromPointer(event));
    },
    release() {
      root.classList.remove('is-dragging');
    },
  });

  slider.addEventListener('input', onSliderInput);
  slider.addEventListener('keydown', onSliderKey);
  playButton.addEventListener('click', onPlay);
  const releaseTouch = holdTouch(svg, '.fishes__handle');

  function onResize(): void {
    if (disposed) return;
    layout();
    render();
  }

  let observer: ResizeObserver | null = null;
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(onResize);
    observer.observe(chart);
  } else if (typeof window !== 'undefined') {
    window.addEventListener('resize', onResize);
  }

  layout();
  syncControls();
  render();

  return {
    setStep(index: number): void {
      if (disposed || index === step) return;
      goToStep(index, true);
    },
    setReducedMotion(flag: boolean): void {
      if (disposed) return;
      reducedMotion = flag;
      if (flag) {
        hand.drop();
        stopPlaying();
        tween = null;
        settle();
        state.year = planetMode() ? STEP_YEARS[step] : state.year;
      }
      syncControls();
      render();
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      playing = false;
      tween = null;
      if (frame && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame);
      frame = 0;
      if (observer) observer.disconnect();
      else if (typeof window !== 'undefined') window.removeEventListener('resize', onResize);
      slider.removeEventListener('input', onSliderInput);
      slider.removeEventListener('keydown', onSliderKey);
      playButton.removeEventListener('click', onPlay);
      hand.dispose();
      releaseTouch();
      root.remove();
    },
  };
};

export default createFishesScene;
