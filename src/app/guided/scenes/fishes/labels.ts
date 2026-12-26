/*
 * The words of the picture. They are set as text over the drawing; a board
 * keeps the frame, the room that is taken and the count of the words, so that
 * no name lies over another, over a figure or over a line that matters.
 */

import { BLACK, INK, LabelField, estimateTextWidth } from '../../sceneKit';
import type { Anchor, Attributes, Box, LabelLine, Layer, Spot } from '../../sceneKit';
import { CORD_STARS, FIRST_FISH, FISH_RIM, Frame, KNOT, NORTH_CORD_POINTS, SECOND_FISH, WEST_CORD_POINTS, fishPoint, onFish } from './chart';
import type { SceneState } from './chart';
import { CARRIER_MARKS, STREAM } from './neighbours';
import { FISHES_STARS } from './skyData';

export interface LabelOptions {
  anchor?: Anchor;
  color?: string;
  weight?: number;
  size?: number;
  rotate?: number;
}

/** A line that belongs to the sky and is drawn under the land. */
export interface Stroke {
  points: number[];
  color: string;
  width: number;
  dash?: readonly number[];
  alpha: number;
}

/** The most words the picture carries at one time. */
export const WORD_LIMIT = 7;

export class Board {
  readonly frame = new Frame();
  readonly field = new LabelField();
  readonly strokes: Stroke[] = [];
  /** Opacity of the step that is being drawn. */
  showing = 1;
  /** The place the name of the spring point took last, so that it does not jump. */
  springSpot = -1;
  /** Names set so far in this frame. */
  count = 0;

  constructor(
    readonly state: SceneState,
    readonly plate: boolean,
    readonly currentYear: number,
  ) {}

  /** The measures of the frame as plain values, for the drawing of one step. */
  use() {
    const { px, py, lonAt, latAt, width, height, narrow, scale, horizon } = this.frame;
    return { px, py, lonAt, latAt, width, height, narrow, scale, horizon, field: this.field, state: this.state };
  }

  /** Clears the room and keeps the fishes, their bright stars, the knot and the land free of names. */
  reset(risers: readonly Box[]): void {
    const { px, py, width, height, narrow, horizon } = this.frame;
    const { field } = this;
    field.reset(width, height, narrow ? 4 : 8);
    this.strokes.length = 0;
    this.showing = 1;
    this.count = 0;
    for (const star of FISHES_STARS) {
      if (star[3] <= 5.6) field.avoid(px(star[1]), py(star[2]), CORD_STARS.has(star[0]) ? 2 : 1);
    }
    for (const fish of [FIRST_FISH, SECOND_FISH]) {
      for (const [along, across] of FISH_RIM) {
        const [lon, lat] = fishPoint(fish, along * fish.length, across * fish.halfWidth);
        field.avoid(px(lon), py(lat), 2);
      }
    }
    field.blockCircle(px(KNOT[1]), py(KNOT[2]), this.frame.starRadius(KNOT[3]) + (narrow ? 6 : 9));
    /* the water that the Water Carrier pours is a line of the picture too */
    for (let index = 1; index < STREAM.length; index += 1) {
      const ay = py(STREAM[index - 1][1]);
      const by = py(STREAM[index][1]);
      if (Math.min(ay, by) > horizon) break;
      field.blockLine(px(STREAM[index - 1][0]), ay, px(STREAM[index][0]), by, Math.max(4, this.frame.scale * 0.7));
    }
    for (const [lon, lat] of CARRIER_MARKS) field.avoid(px(lon), py(lat), 6);
    field.block({ x0: 0, y0: horizon - 2, x1: width, y1: height });
    for (const riser of risers) field.block(riser);
  }

  drawText(layer: Layer, key: string, text: string, x: number, y: number, options: LabelOptions = {}): void {
    const size = options.size ?? this.frame.labelSize();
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
  }

  /** The share of a box that lies over one of the two fishes. */
  fishShare(box: Box, grow = 0): number {
    const { lonAt, latAt } = this.frame;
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
  onCord(box: Box): boolean {
    const { px, py } = this.frame;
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
          if (sx > box.x0 - 4 && sx < box.x1 + 4 && sy > box.y0 - 4 && sy < box.y1 + 4) return true;
        }
      }
    }
    return false;
  }

  /** Sets a name at the best of the places offered and returns the place taken, or -1 when an optional name found no room. */
  place(
    layer: Layer,
    key: string,
    lines: readonly LabelLine[],
    spots: readonly Spot[],
    options: { size?: number; optional?: boolean; prefer?: number; penalty?: readonly number[]; limit?: number } = {},
  ): number {
    const { field } = this;
    /* the name of the spring point is set last and always, so an optional name leaves it its place */
    if (options.optional && this.count >= WORD_LIMIT - 1) return -1;
    const size = options.size ?? this.frame.labelSize();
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
    if (options.limit !== undefined && bestCost >= options.limit) return -1;
    let spot = spots[best];
    spot = field.clamp(field.boxOf(lines, size, lineHeight, spot), spot);
    const taken = field.boxOf(lines, size, lineHeight, spot);
    field.block({ x0: taken.x0 - size * 0.5, y0: taken.y0 - 1, x1: taken.x1 + size * 0.5, y1: taken.y1 + 1 });
    this.count += 1;
    lines.forEach((entry, index) => {
      this.drawText(layer, index === 0 ? key : `${key}-${index + 1}`, entry.text, spot.x, spot.y + index * lineHeight, {
        anchor: spot.anchor,
        color: entry.color,
        weight: entry.weight,
        size,
      });
    });
    return best;
  }

  label(layer: Layer, key: string, text: string, x: number, y: number, options: LabelOptions = {}): void {
    if (options.rotate) {
      this.count += 1;
      this.drawText(layer, key, text, x, y, options);
      return;
    }
    this.place(layer, key, [{ text, color: options.color, weight: options.weight }], [{ x, y, anchor: options.anchor ?? 'start' }], {
      size: options.size,
    });
  }

  line(layer: Layer, key: string, x1: number, y1: number, x2: number, y2: number, stroke: string, strokeWidth: number, extra: Attributes = {}): void {
    layer.shape(key, 'line', { x1, y1, x2, y2, stroke, 'stroke-width': strokeWidth, 'stroke-linecap': 'round', ...extra });
  }

  /** A line of the sky, given as pixel pairs; it is drawn under the land. */
  stroke(points: number[], color: string, width: number, dash?: readonly number[]): void {
    this.strokes.push({ points, color, width, dash, alpha: this.showing });
  }

  /** The width of a text at the size of the names. */
  wide(text: string, weight?: number): number {
    return estimateTextWidth(text, this.frame.labelSize(), weight);
  }
}
