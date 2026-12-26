/* The two fishes of the sky with their cord and its knot, engraved around their own stars. */

import { Plate, curve, ellipse } from '../skyAndSea/engrave';
import type { Pt } from '../skyAndSea/engrave';
import { fish } from '../skyAndSea/fish';
import { rope } from '../skyAndSea/things';
import { DEG, FIRST_FISH, KNOT, NORTH_CORD_POINTS, SECOND_FISH, WEST_CORD_POINTS } from './chart';
import type { Fish, Frame } from './chart';

export interface SkyFigures {
  first: Plate;
  second: Plate;
  cords: Plate;
  /** Radius of the knot in pixels. */
  knot: number;
}

interface Drawn {
  plate: Plate;
  /** Root of the tail on the panel, where the cord is tied. */
  root: Pt;
}

/**
 * One fish on its place in the sky. The engraver's fish swims to the left with
 * its back up; here its backbone is laid along the line of the constellation,
 * and a fish that looks west is drawn the other way round and turned over.
 */
function engraved(frame: Frame, shape: Fish, heavy: boolean): Drawn {
  const turn = shape.angle * DEG;
  const long = shape.length * frame.scale;
  const mirror = Math.cos(turn) > 0;
  const dx = mirror ? Math.cos(turn) : -Math.cos(turn);
  const dy = Math.sin(turn);
  const sway = heavy ? [0, -0.022, 0.02, -0.03] : [0, 0.024, -0.02, 0.036];
  const spine: Pt[] = [0, 0.3, 0.62, 1].map((t, index) => [t * dx - sway[index] * dy, t * dy + sway[index] * dx]);
  const small = frame.scale < 7.5;
  const drawing = fish({
    length: long,
    height: shape.halfWidth * frame.scale * (heavy ? 0.84 : 0.76),
    spine,
    scale: heavy ? (small ? 4.3 : 6.2) : small ? 5 : 8.4,
    weight: frame.weight * (heavy ? 1.34 : 0.74),
    fins: heavy ? 1.05 : 1.25,
  });
  if (heavy) {
    /* the second fish stands in its own shadow: close lines over the whole body */
    const { body } = drawing;
    drawing.plate.round(body, small ? 2.1 : 2.5, frame.weight * 0.66, {
      from: 0.28,
      to: 0.97,
      bulge: 0.3,
      tone: (u, v) => body.shade(u, v) + 0.46,
    });
    drawing.plate.contour(body.outline(), frame.weight * 1.25, frame.weight * 2.7);
  }
  const x = frame.px(shape.lon) + (long / 2) * Math.cos(turn);
  const y = frame.py(shape.lat) - (long / 2) * Math.sin(turn);
  const plate = new Plate().add(drawing.plate, x, y, mirror ? -1 : 1, 1);
  return { plate, root: [x + (mirror ? -1 : 1) * drawing.root[0], y + drawing.root[1]] };
}

/** A cord laid through its stars, over the tail fin, and tied round the root of the tail. */
function cord(frame: Frame, stars: readonly (readonly [number, number])[], end: Pt, wide: number): Plate {
  const path: Pt[] = stars.slice(0, -1).map(([lon, lat]) => [frame.px(lon), frame.py(lat)]);
  path.push(end);
  const line = curve(path, false, 10);
  const plate = new Plate();
  const weight = frame.weight * 0.85;
  const piece = 28;
  for (let from = 0; from < line.length - 1; from += piece) {
    const part = line.slice(from, Math.min(line.length, from + piece + 1));
    if (part.length > 2) plate.add(rope(part, wide, weight, 'line'));
  }
  /* two turns round the tail */
  const before = line[line.length - 4] ?? line[0];
  const span = Math.hypot(end[0] - before[0], end[1] - before[1]) || 1;
  const ux = (end[0] - before[0]) / span;
  const uy = (end[1] - before[1]) / span;
  const reach = Math.max(wide * 1.7, 0.42 * frame.scale);
  for (const step of [-0.1, 0.75]) {
    const x = end[0] + ux * wide * step;
    const y = end[1] + uy * wide * step;
    const bow = wide * 0.35;
    plate.add(rope([[x + uy * reach, y - ux * reach], [x + ux * bow, y + uy * bow], [x - uy * reach, y + ux * reach]], wide * 0.85, weight, 'line'));
  }
  return plate;
}

/** The knot: a turn of the cord round its star, a strand through it and two loose ends. */
function knot(frame: Frame, radius: number, wide: number): Plate {
  const plate = new Plate();
  const x = frame.px(KNOT[1]);
  const y = frame.py(KNOT[2]);
  const weight = frame.weight * 0.85;
  const at = (points: readonly Pt[]): Pt[] => points.map(([a, b]) => [x + a * radius, y + b * radius] as Pt);
  for (const end of [
    [[-0.62, 0.72], [-1.05, 1.2], [-1.0, 1.85]],
    [[0.5, 0.8], [0.95, 1.25], [0.8, 1.9]],
  ] as Pt[][]) {
    const tail = curve(at(end), false, 8);
    plate.add(rope(tail, wide * 0.9, weight, 'line'));
    const [ex, ey] = tail[tail.length - 1];
    const [bx, by] = tail[tail.length - 3];
    const far = Math.hypot(ex - bx, ey - by) || 1;
    for (const lean of [-0.55, 0, 0.55]) {
      plate.cut([[ex, ey], [ex + ((ex - bx) / far - (lean * (ey - by)) / far) * wide * 1.2, ey + ((ey - by) / far + (lean * (ex - bx)) / far) * wide * 1.2]], weight * 0.8);
    }
  }
  plate.add(rope(ellipse(x, y, radius, radius * 0.84, 0.35, 0, Math.PI * 2, 44), wide, weight, 'line'));
  plate.add(rope(curve(at([[-1.45, -0.5], [-0.9, 0.05], [-0.25, 0.86], [0.5, 0.92], [1.0, 0.3], [1.4, -0.55]]), false, 8), wide, weight, 'line'));
  return plate;
}

/** Builds the figures for the frame as it is laid out now. */
export function skyFigures(frame: Frame): SkyFigures {
  const wide = Math.max(2.6, Math.min(5.4, 0.4 * frame.scale));
  const radius = Math.max(7.5, Math.min(15, 1.08 * frame.scale));
  const first = engraved(frame, FIRST_FISH, false);
  const second = engraved(frame, SECOND_FISH, true);
  const cords = new Plate();
  cords.add(cord(frame, NORTH_CORD_POINTS, first.root, wide));
  cords.add(cord(frame, WEST_CORD_POINTS, second.root, wide));
  cords.add(knot(frame, radius, wide));
  return { first: first.plate, second: second.plate, cords, knot: radius };
}
