/*
 * Finds the places for the words. Every label may choose among many places;
 * they are weighed against each other until no word lies on another word, on a
 * star or over the edge.
 */

import { MIN_LABEL_SIZE, estimateTextWidth } from '../../sceneKit';
import type { Anchor, Box } from '../../sceneKit';
import { chance, lerp } from '../aion/engrave';
import type { Pt } from '../aion/engrave';

/** One place that a label may take. */
export interface Choice {
  box: Box;
  /** Left edge, middle or right edge of the lines, and the middle of the label in height. */
  x: number;
  y: number;
  anchor: Anchor;
  lines: readonly string[];
  cost: number;
}

/** A price that only a place with a fault has. */
export const FAULT = 1000;

/** The room that two boxes share, in square pixels. */
const shared = (a: Box, b: Box, air = 0): number => {
  const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) + air;
  const h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) + air;
  return w > 0 && h > 0 ? w * h : 0;
};

/** A line as spots at even distances, for quick tests. */
export interface Track {
  xs: Float32Array;
  ys: Float32Array;
  step: number;
  box: Box;
}

export function trackOf(line: readonly Pt[], pace = 5): Track {
  const xs: number[] = [];
  const ys: number[] = [];
  let long = 0;
  for (let index = 1; index < line.length; index += 1) {
    const [ax, ay] = line[index - 1];
    const [bx, by] = line[index];
    const span = Math.hypot(bx - ax, by - ay);
    const parts = Math.max(1, Math.round(span / pace));
    long += span;
    for (let part = 0; part < parts; part += 1) {
      const t = (part + 0.5) / parts;
      xs.push(ax + (bx - ax) * t);
      ys.push(ay + (by - ay) * t);
    }
  }
  return { xs: Float32Array.from(xs), ys: Float32Array.from(ys), step: long / (xs.length || 1), box: { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) } };
}

/** How much of a line runs through a box, in pixels. */
export function crossing(box: Box, { xs, ys, step, box: all }: Track, air = 1): number {
  if (all.x0 > box.x1 + air || all.x1 < box.x0 - air || all.y0 > box.y1 + air || all.y1 < box.y0 - air) return 0;
  let count = 0;
  for (let index = 0; index < xs.length; index += 1) {
    if (xs[index] > box.x0 - air && xs[index] < box.x1 + air && ys[index] > box.y0 - air && ys[index] < box.y1 + air) count += 1;
  }
  return count * step;
}

/** Only the better places take part in the choice. */
const best = (choices: readonly Choice[], count: number): Choice[] => [...choices].sort((a, b) => a.cost - b.cost).slice(0, count);

/** Breaks words into the given number of lines, as even as they can be. */
export function breakLines(text: string, count: number): string[] {
  const words = text.split(' ');
  if (count <= 1 || words.length < 2) return [text];
  let even: string[] = [text];
  let width = Infinity;
  const go = (from: number, left: number, lines: string[]): void => {
    if (left === 1) {
      const all = [...lines, words.slice(from).join(' ')];
      const widest = Math.max(...all.map((line) => estimateTextWidth(line, 10)));
      if (widest < width) {
        width = widest;
        even = all;
      }
      return;
    }
    for (let end = from + 1; end <= words.length - left + 1; end += 1) go(end, left - 1, [...lines, words.slice(from, end).join(' ')]);
  };
  go(0, Math.min(count, words.length), []);
  return even;
}

export const widthOf = (lines: readonly string[], size: number, weight = 500): number => Math.max(...lines.map((line) => estimateTextWidth(line, size, weight)));

export const LEAD = 1.22;

/** The room of a label that is `wide` and `high` pixels large and hangs on x. */
function boxAt(wide: number, high: number, x: number, y: number, anchor: Anchor): Box {
  const x0 = anchor === 'start' ? x : anchor === 'end' ? x - wide : x - wide / 2;
  return { x0, y0: y - high / 2, x1: x0 + wide, y1: y + high / 2 };
}

/** The places round a star: beside it, above and below it, and at its corners. */
export function around(text: string, at: Pt, radius: number, size: number, options: { weight?: number; far?: boolean } = {}): Choice[] {
  const { weight = 500, far = false } = options;
  const out: Choice[] = [];
  for (const count of text.includes(' ') ? [1, 2] : [1]) {
    const lines = breakLines(text, count);
    const wide = widthOf(lines, size, weight);
    const high = size * LEAD * lines.length;
    const loss = (count - 1) * 6;
    for (const gap of far ? [3, 9, 16] : [3, 8]) {
      const r = radius + gap;
      const add = (x: number, y: number, anchor: Anchor, cost: number): void => {
        out.push({ box: boxAt(wide, high, x, y, anchor), x, y, anchor, lines, cost: cost + loss + (gap - 3) * 1.4 });
      };
      add(at[0] + r, at[1], 'start', 0);
      add(at[0] - r, at[1], 'end', 3);
      add(at[0], at[1] + r * 0.9 + high / 2, 'middle', 5);
      add(at[0], at[1] - r * 0.9 - high / 2, 'middle', 6);
      for (const [dx, anchor, cost] of [[1, 'start', 5], [-1, 'end', 7]] as const) {
        for (const dy of [-1, 1]) {
          add(at[0] + dx * r * 0.72, at[1] + dy * (r * 0.5 + high * 0.36), anchor, cost + (dy < 0 ? 1 : 0));
          add(at[0] + dx * r * 0.2, at[1] + dy * (r * 0.92 + high / 2), anchor, cost + 3);
        }
      }
    }
  }
  return out;
}

/** Chooses one place for every label, so that all together cost least. */
export function settle(labels: readonly (readonly Choice[])[], air = 2, tries = 7): { picks: number[]; cost: number } {
  const count = labels.length;
  const boxes = labels.map((choices) => {
    const flat = new Float32Array(choices.length * 4);
    choices.forEach(({ box }, index) => flat.set([box.x0, box.y0, box.x1 + air, box.y1 + air], index * 4));
    return flat;
  });
  /* which places get in each other's way: a row for every place of the first label, a column for every place of the second */
  const near: { other: number; costs: Float32Array; row: number; column: number }[][] = labels.map(() => []);
  for (let a = 0; a < count; a += 1) {
    const one = boxes[a];
    for (let b = a + 1; b < count; b += 1) {
      const two = boxes[b];
      const rows = labels[a].length;
      const columns = labels[b].length;
      const costs = new Float32Array(rows * columns);
      let any = false;
      for (let i = 0; i < rows; i += 1) {
        const [x0, y0, x1, y1] = [one[i * 4], one[i * 4 + 1], one[i * 4 + 2], one[i * 4 + 3]];
        for (let j = 0, at = 0; j < columns; j += 1, at += 4) {
          const w = Math.min(x1, two[at + 2]) - Math.max(x0, two[at]);
          if (w <= 0) continue;
          const h = Math.min(y1, two[at + 3]) - Math.max(y0, two[at + 1]);
          if (h <= 0) continue;
          costs[i * columns + j] = FAULT + w * h;
          any = true;
        }
      }
      if (!any) continue;
      near[a].push({ other: b, costs, row: columns, column: 1 });
      near[b].push({ other: a, costs, row: 1, column: columns });
    }
  }
  const own = labels.map((choices) => Float32Array.from(choices, ({ cost }) => cost));
  const random = chance(11);
  let chosen: number[] = [];
  let least = Infinity;
  for (let round = 0; round < tries; round += 1) {
    const picks = own.map((costs) => (round ? Math.floor(random() * costs.length) : costs.indexOf(Math.min(...costs))));
    for (let sweep = 0; sweep < 24; sweep += 1) {
      let moved = false;
      for (let step = 0; step < count; step += 1) {
        const label = (step + sweep) % count;
        const sums = Float32Array.from(own[label]);
        for (const { other, costs, row, column } of near[label]) {
          for (let pick = 0, at = picks[other] * column; pick < sums.length; pick += 1, at += row) sums[pick] += costs[at];
        }
        let low = picks[label];
        for (let pick = 0; pick < sums.length; pick += 1) if (sums[pick] < sums[low] - 1e-3) low = pick;
        if (low !== picks[label]) {
          picks[label] = low;
          moved = true;
        }
      }
      if (!moved) break;
    }
    let total = 0;
    for (let label = 0; label < count; label += 1) {
      total += own[label][picks[label]];
      for (const { other, costs, row, column } of near[label]) if (other > label) total += costs[picks[label] * row + picks[other] * column];
    }
    if (total < least) {
      least = total;
      chosen = [...picks];
    }
  }
  return { picks: chosen, cost: least };
}

export interface Spot {
  id: string;
  name: string;
  at: Pt;
  radius: number;
}

/** The names of all stars while no star is chosen. */
export function placeNames(spots: readonly Spot[], lines: readonly (readonly [Pt, Pt])[], hub: Pt, reach: number, size: number, keep: readonly { at: Pt; radius: number; hard?: boolean }[] = []): Map<string, Choice> {
  const tracks = lines.map((line) => trackOf(line));
  const labels = spots.map((spot) => best(around(spot.name, spot.at, spot.radius, size).map((choice) => {
    const { box } = choice;
    let { cost } = choice;
    for (const corner of [[box.x0, box.y0], [box.x1, box.y0], [box.x0, box.y1], [box.x1, box.y1]] as const) {
      const over = Math.hypot(corner[0] - hub[0], corner[1] - hub[1]) - reach;
      if (over > 0) cost += FAULT + over * 20;
    }
    for (const other of spots) {
      if (other === spot) continue;
      const r = other.radius * 0.86;
      const area = shared(box, { x0: other.at[0] - r, y0: other.at[1] - r, x1: other.at[0] + r, y1: other.at[1] + r });
      if (area > 0) cost += FAULT + area * 4;
    }
    for (const { at, radius, hard } of keep) {
      const area = shared(box, { x0: at[0] - radius, y0: at[1] - radius, x1: at[0] + radius, y1: at[1] + radius });
      if (area > 0) cost += hard ? FAULT + area : area * 0.12;
    }
    for (const track of tracks) cost += crossing(box, track) * 0.22;
    return { ...choice, cost };
  }), 26));
  const { picks } = settle(labels, 3);
  return new Map(spots.map((spot, index) => [spot.id, labels[index][picks[index]]]));
}

export const nameSize = (radius: number): number => Math.max(MIN_LABEL_SIZE, Math.min(16, 13 + (radius - 340) / 55));

export interface Neighbour extends Spot {
  /** The words that lead from the chosen star to this one. */
  words: string;
  thread: readonly Pt[];
}

interface Sky {
  hub: Pt;
  reach: number;
}

/** What one sees of the sky: all of it, inside the ring, or a window that is smaller than the sky and may show a piece of the ring. */
export type View = Sky | { window: Box; sky?: Sky };

export interface Reading {
  /** The name of the chosen star. */
  name: Choice;
  /** The names of the neighbours; one that lies outside the window has none, its name stands at the end of the words. */
  names: (Choice | null)[];
  words: Choice[];
  cost: number;
}

const disc = ({ at, radius }: Spot, part = 0.92): Box => ({ x0: at[0] - radius * part, y0: at[1] - radius * part, x1: at[0] + radius * part, y1: at[1] + radius * part });

const outside = (box: Box, view: View): number => {
  if ('window' in view) {
    const { x0, y0, x1, y1 } = view.window;
    return Math.max(0, x0 - box.x0) + Math.max(0, box.x1 - x1) + Math.max(0, y0 - box.y0) + Math.max(0, box.y1 - y1);
  }
  let over = 0;
  for (const [x, y] of [[box.x0, box.y0], [box.x1, box.y0], [box.x0, box.y1], [box.x1, box.y1]] as const) over += Math.max(0, Math.hypot(x - view.hub[0], y - view.hub[1]) - view.reach);
  return over;
};

const holds = (view: View, [x, y]: Pt, room: number): boolean => outside({ x0: x - room, y0: y - room, x1: x + room, y1: y + room }, view) <= 0;

/** The chosen star, its neighbours, and on every thread the words that join the two. */
export function placeReading(chosen: Spot, neighbours: readonly Neighbour[], view: View, sizes: { chosen: number; name: number; words: number }): Reading {
  const seen = neighbours.map((one) => !('window' in view) || holds(view, one.at, one.radius + 5));
  const stars = [chosen, ...neighbours.filter((_, index) => seen[index])];
  const tracks = neighbours.map(({ thread }) => trackOf(thread));
  const weigh = (choice: Choice, own: Spot | null, thread: number): Choice => {
    const { box } = choice;
    let { cost } = choice;
    const over = outside(box, view);
    if (over > 0) cost += FAULT + over * 20;
    if ('window' in view && view.sky) {
      /* words may cross the ring, but they rather stay inside */
      const beyond = outside(box, view.sky);
      if (beyond > 0) cost += 16 + Math.min(beyond, 160) * 0.35;
    }
    for (const star of stars) if (star !== own) {
      const area = shared(box, disc(star), 2);
      if (area > 0) cost += FAULT + area * 4;
    }
    tracks.forEach((track, index) => {
      if (index === thread) return;
      const length = crossing(box, track);
      if (length > 0) cost += 44 + length * 1.7;
      else if (thread >= 0) {
        /* words beside a foreign thread would seem to belong to it */
        const beside = crossing(box, track, 8);
        if (beside > 0) cost += 10 + beside * 0.5;
      }
    });
    return { ...choice, cost };
  };
  const labels: Choice[][] = [best(around(chosen.name, chosen.at, chosen.radius, sizes.chosen, { weight: 620, far: true }).map((choice) => weigh(choice, chosen, -1)), 40)];
  neighbours.forEach((one, index) => {
    if (seen[index]) labels.push(best(around(one.name, one.at, one.radius, sizes.name, { weight: 600, far: true }).map((choice) => weigh(choice, one, -1)), 40));
  });
  const size = sizes.words;
  neighbours.forEach((one, index) => {
    const inside = one.thread.filter((point) => holds(view, point, 0));
    const run = inside.length > 6 ? inside : one.thread.slice(0, 14);
    const first = run[0];
    const last = run[run.length - 1];
    const long = Math.hypot(last[0] - first[0], last[1] - first[1]);
    const choices: Choice[] = [];
    const parts = one.words.split(' ').length;
    for (let count = 1; count <= Math.min(5, parts); count += 1) {
      const lines = breakLines(one.words, count);
      /* the name of a star beyond the edge ends the sentence */
      if (!seen[index]) lines.push(...(one.name.length > 14 ? breakLines(one.name, 2) : [one.name]));
      const wide = widthOf(lines, size, seen[index] ? 500 : 600);
      const high = lines.length * size * LEAD;
      for (let step = 0; step <= 16; step += 1) {
        const t = lerp(0.2, 0.86, step / 16);
        const spot = t * (run.length - 1);
        const [ax, ay] = run[Math.floor(spot)];
        const [bx, by] = run[Math.min(run.length - 1, Math.floor(spot) + 1)];
        const [x, y] = [lerp(ax, bx, spot % 1), lerp(ay, by, spot % 1)];
        const [nx, ny] = [-(last[1] - first[1]) / (long || 1), (last[0] - first[0]) / (long || 1)];
        for (const side of [0, -1, 1]) {
          const away = side * ((Math.abs(nx) * wide) / 2 + (Math.abs(ny) * high) / 2 + 5);
          const box = boxAt(wide, high, x + nx * away, y + ny * away, 'middle');
          const covered = crossing(box, tracks[index], 0);
          const share = covered / (long || 1);
          const middle = Math.abs(t - (seen[index] ? 0.5 : 0.62));
          /* beside its thread a label should follow it for a while */
          const hug = side ? Math.min(1, crossing(box, tracks[index], 9) / Math.min(44, wide)) : 1;
          const cost = middle * 40 + (side ? 16 + covered * 0.9 + (1 - hug) * 26 : Math.max(0, share - 0.55) * 90) + wide * 0.03 + high * 0.05 + Math.max(0, lines.length - 3) * 14;
          choices.push(weigh({ box: { x0: box.x0 - 3, y0: box.y0 - 1, x1: box.x1 + 3, y1: box.y1 + 1 }, x: x + nx * away, y: y + ny * away, anchor: 'middle', lines, cost }, null, index));
        }
      }
    }
    labels.push(best(choices, 64));
  });
  const { picks, cost } = settle(labels, 2, 6);
  const picked = labels.map((choices, index) => choices[picks[index]]);
  let next = 1;
  const names = neighbours.map((_, index) => {
    if (!seen[index]) return null;
    next += 1;
    return picked[next - 1];
  });
  return { name: picked[0], names, words: picked.slice(next), cost };
}

/** Where the middle of a small window comes to rest, so that the chosen star and as much as possible of its threads are seen. */
export function lookAt(chosen: Spot, neighbours: readonly Neighbour[], wide: number, high: number, limit: (middle: Pt) => Pt, sizes: { chosen: number; name: number; words: number }, sky?: Sky): { middle: Pt; reading: Reading } {
  let sx = 0;
  let sy = 0;
  for (const { at } of neighbours) {
    const [dx, dy] = [at[0] - chosen.at[0], at[1] - chosen.at[1]];
    const fit = Math.min(1, (wide * 0.5) / (Math.abs(dx) || 1), (high * 0.5) / (Math.abs(dy) || 1));
    sx += (dx * fit) / neighbours.length;
    sy += (dy * fit) / neighbours.length;
  }
  let found: { middle: Pt; reading: Reading } | null = null;
  for (const [a, b] of [[0.6, 0.6], [1, 1], [0, 0], [0.6, 0], [0, 0.6], [1.3, 0.4], [0.4, 1.3], [-0.5, 0.5], [0.5, -0.5]] as const) {
    const middle = limit([chosen.at[0] + sx * a, chosen.at[1] + sy * b]);
    const window: Box = { x0: middle[0] - wide / 2 + 7, y0: middle[1] - high / 2 + 7, x1: middle[0] + wide / 2 - 7, y1: middle[1] + high / 2 - 7 };
    if (!holds({ window }, chosen.at, chosen.radius)) continue;
    const reading = placeReading(chosen, neighbours, { window, sky }, sizes);
    /* a star that is seen is better than a name alone */
    reading.cost -= reading.names.filter(Boolean).length * 7;
    if (!found || reading.cost < found.reading.cost) found = { middle, reading };
    if (found.reading.cost < 60) break;
  }
  return found as { middle: Pt; reading: Reading };
}
