/**
 * Tools for the ground under the sky: water, stone, hills, trees and boats,
 * cut with the same burin as the figures of the sky. All measures are pixels
 * of the panel; `w` is the weight of a line.
 */
import { Body, Plate, TAU, chance, clamp, curve, ellipse, inside, lerp, mixPt, profile, smooth, waitOf, type Ink, type Pt } from '../skyAndSea/engrave';

export interface Span {
  x0: number;
  x1: number;
  top: number;
  foot: number;
}

export const rect = (x0: number, y0: number, x1: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** Parallel lines over a wide form. The tone decides where a line is cut; zero and less leaves the place free. */
export function lines(
  plate: Plate,
  outline: readonly Pt[],
  angle: number,
  gap: number,
  width: number,
  options: { tone?: (x: number, y: number) => number; ink?: Ink; step?: number; wave?: number } = {},
): void {
  const { ink = 'shade', step = 3.2, wave = 0 } = options;
  const tone = options.tone ?? (() => 1);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  let [a0, a1, b0, b1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const [x, y] of outline) {
    const a = x * cos + y * sin;
    const b = -x * sin + y * cos;
    a0 = Math.min(a0, a);
    a1 = Math.max(a1, a);
    b0 = Math.min(b0, b);
    b1 = Math.max(b1, b);
  }
  const parts = Math.max(4, Math.round((a1 - a0) / step));
  for (let row = Math.ceil(b0 / gap); row <= Math.floor(b1 / gap); row += 1) {
    const wait = waitOf(row);
    const phase = row * 1.7;
    plate.broken(parts, (t) => {
      const a = lerp(a0, a1, t);
      const b = row * gap + wave * Math.sin(a / 23 + phase);
      const x = a * cos - b * sin;
      const y = a * sin + b * cos;
      return [[x, y], inside(outline, x, y) ? tone(x, y) - wait : -1];
    }, width, ink);
  }
}

/** A face of earth or stone: black behind, lines that close up in the dark, and an edge. */
export function face(
  plate: Plate,
  w: number,
  outline: readonly Pt[],
  options: { angle?: number; gap?: number; dark?: number; tone?: (x: number, y: number) => number; ink?: Ink; edge?: boolean; wave?: number } = {},
): void {
  const { angle = 0, gap = 2.6, dark = 0.5, ink = 'line', edge = true, wave = 0 } = options;
  plate.cover(outline);
  lines(plate, outline, angle, gap, w * 0.6, { tone: options.tone ?? (() => dark), wave });
  if (edge) plate.contour(outline, w * 0.8, w * 1.7, ink);
}

/** Rows of water: fine and close toward the horizon, wide and rolling in front. */
export function sea(
  plate: Plate,
  w: number,
  span: Span,
  options: { seed?: number; first?: number; last?: number; swell?: number; full?: number; ink?: Ink; long?: number; skip?: (x: number, y: number) => boolean } = {},
): void {
  const { seed = 3, first = 2.4, last = 9.5, swell = 1, full = 0.52, ink = 'line', long = 1, skip } = options;
  const random = chance(seed);
  let row = 0;
  for (let y = span.top + first * 0.7; y < span.foot; row += 1) {
    const depth = (y - span.top) / (span.foot - span.top || 1);
    const phase = random() * 9;
    const wave = lerp(14, 40, depth) * long;
    const high = lerp(0.2, 2.3, depth) * swell;
    const line = (x: number): number => y + Math.sin(x / wave + phase) * high + Math.sin(x / (wave * 0.43) + phase * 2.1) * high * 0.42;
    /* still water lies in long dark patches between the rows of ripples */
    const still = (x: number): boolean => Math.sin(x * 0.012 + row * 0.83 + seed) + Math.sin(x * 0.031 - row * 0.37 + phase) > 0.75 + 0.5 * (1 - depth);
    let x = span.x0 - random() * 30;
    while (x < span.x1) {
      const length = lerp(16, 58, random()) * lerp(0.6, 1.5, depth) * long;
      const from = Math.max(span.x0, x);
      const to = Math.min(span.x1, x + length);
      const keep = random() < full * (1 - 0.35 * depth) + 0.2 * (row % 2) && !still((from + to) / 2);
      const heavy = lerp(0.7, 1.15, random());
      const tint = random() < 0.45 ? ink : 'shade';
      if (keep && to - from > 4) {
        const parts = Math.max(4, Math.round((to - from) / 5));
        let run: Pt[] = [];
        for (let part = 0; part <= parts + 1; part += 1) {
          const px = lerp(from, to, part / parts);
          if (part <= parts && !skip?.(px, line(px))) run.push([px, line(px)]);
          else {
            if (run.length > 2) plate.cut(run, w * lerp(0.55, 1.25, depth) * heavy, tint);
            run = [];
          }
        }
      }
      x += length + lerp(4, 18, random()) * lerp(0.7, 1.6, depth);
    }
    y += lerp(first, last, depth ** 0.8);
  }
}

/** The height of a line of points above a place, by its x. */
export function heightAt(crest: readonly Pt[], x: number): number {
  for (let index = 1; index < crest.length; index += 1) {
    const [ax, ay] = crest[index - 1];
    const [bx, by] = crest[index];
    if (x <= bx || index === crest.length - 1) return lerp(ay, by, clamp((x - ax) / (bx - ax || 1)));
  }
  return crest[0][1];
}

/** Hills or mountains: a crest that falls to a level foot. The slopes that turn from the light are cut close. */
export function ridge(
  plate: Plate,
  w: number,
  crest: readonly Pt[],
  foot: number,
  options: { dark?: number; gap?: number; ink?: Ink; lean?: number; spurs?: boolean; mist?: number } = {},
): void {
  const { dark = 0.12, gap = 2.6, ink = 'line', lean = 0.95, spurs = true, mist = 0.25 } = options;
  const first = crest[0];
  const last = crest[crest.length - 1];
  const outline: Pt[] = [...crest, [last[0], foot], [first[0], foot]];
  plate.cover(outline);
  const slope = (x: number): number => (heightAt(crest, x + 3) - heightAt(crest, x - 3)) / 6;
  lines(plate, outline, lean, gap, w * 0.58, {
    tone: (x, y) => {
      const top = heightAt(crest, x);
      const down = clamp((y - top) / (foot - top || 1));
      return dark + 0.7 * smooth(-0.15, 0.45, slope(x - (y - top) * 0.55)) + 0.18 * Math.sin(x * 0.13 + y * 0.21) - mist * smooth(0.55, 1, down);
    },
  });
  const many = crest.length - 1;
  plate.cut(crest, (t) => w * lerp(0.75, 1.75, smooth(-0.1, 0.4, slope(lerp(first[0], last[0], t)))) * Math.min(1, 0.2 + 6 * Math.min(t, 1 - t)), ink);
  if (!spurs) return;
  for (let index = 1; index < many; index += 1) {
    const [x, y] = crest[index];
    if (y >= crest[index - 1][1] || y > crest[index + 1][1]) continue;
    const reach = (foot - y) * 0.62;
    const spur: Pt[] = [[x, y], [x + reach * 0.18, y + reach * 0.3], [x + reach * 0.26, y + reach * 0.62], [x + reach * 0.44, y + reach]];
    plate.cut(curve(spur, false, 6), (t) => w * 1.25 * (1 - 0.8 * t), ink);
  }
}

/** A wall of dressed stone: courses, joints that alternate, shade toward the right. */
export function masonry(
  plate: Plate,
  w: number,
  box: readonly [number, number, number, number],
  options: { course?: number; seed?: number; dark?: number; ink?: Ink; frame?: boolean; long?: number } = {},
): void {
  const [x0, y0, x1, y1] = box;
  const { course = 8, seed = 1, dark = 0.18, ink = 'line', frame = true, long = 2.1 } = options;
  const random = chance(seed);
  const outline = rect(x0, y0, x1, y1);
  plate.cover(outline);
  plate.hatch(outline, 0.9, 2.5, w * 0.5, { tone: (x, y) => dark + 0.55 * smooth(0.45, 1, (x - x0) / (x1 - x0 || 1)) + 0.2 * ((y - y0) / (y1 - y0 || 1)) });
  const rows = Math.max(1, Math.round((y1 - y0) / course));
  const high = (y1 - y0) / rows;
  for (let row = 0; row < rows; row += 1) {
    const top = y0 + row * high;
    if (row) {
      let x = x0;
      while (x < x1) {
        const to = Math.min(x1, x + lerp(14, 46, random()));
        plate.cut([[x, top], [to, top]], w * 0.7, random() < 0.5 ? ink : 'shade');
        x = to + lerp(1, 5, random());
      }
    }
    const stone = high * long;
    for (let x = x0 + stone * (row % 2 ? 0.5 : 1) + (random() - 0.5) * 3; x < x1 - 2; x += stone * lerp(0.8, 1.25, random())) {
      if (random() < 0.78) plate.cut([[x, top + 0.6], [x, top + high - 0.6]], w * 0.65, 'shade');
    }
  }
  if (frame) plate.contour(outline, w * 0.8, w * 1.7, ink);
}

/** A cypress: a dark flame of leaves on a short stem. */
export function cypress(plate: Plate, w: number, x: number, base: number, tall: number, wide: number, seed = 1): void {
  const random = chance(seed);
  const lean = (random() - 0.5) * wide * 0.3;
  plate.cut([[x, base], [x, base - tall * 0.16]], () => w * 1.8);
  const body = new Body([[x, base - tall * 0.1], [x + lean * 0.4, base - tall * 0.5], [x + lean, base - tall]], profile([0.22, 0.42, 0.5, 0.46, 0.36, 0.2, 0.02].map((part) => part * wide)), undefined, 40);
  const outline = body.outline(0, 1, 30).map(([px, py], index) => [px + Math.sin(index * 2.4 + seed) * wide * 0.035, py] as Pt);
  plate.cover(outline);
  plate.round(body, 2.3, w * 0.62, { bulge: 0.9, lift: 0.28, tone: (u, v) => 0.45 + 0.4 * v + 0.15 * Math.sin(u * 31) });
  plate.contour(outline, w * 0.8, w * 1.8);
}

/** A stone pine: a bent stem under a flat crown of rounded heaps. */
export function pine(plate: Plate, w: number, x: number, base: number, tall: number, spread: number, seed = 1): void {
  const random = chance(seed);
  const top: Pt = [x + spread * 0.08, base - tall * 0.74];
  const stem = new Body(curve([[x, base], [x - spread * 0.05, base - tall * 0.35], top], false, 6), profile([0.07, 0.05, 0.04, 0.035].map((part) => part * spread)), undefined, 30);
  plate.cover(stem.outline(0, 1, 16));
  plate.round(stem, 2.6, w * 0.55, { lift: 0.1 });
  plate.rails(stem, 0, 1, w * 0.8, w * 1.6);
  for (const way of [-1, 1]) plate.cut(curve([stem.at(0.8, 0), [top[0] + way * spread * 0.18, top[1] - tall * 0.02], [top[0] + way * spread * 0.3, top[1] - tall * 0.08]], false, 5), (t) => w * 1.5 * (1 - 0.6 * t));
  /* the crown: one wide umbrella with a broken upper edge, its masses marked by arcs */
  const [cx, cy, rx, ry] = [top[0], top[1] - tall * 0.08, spread * 0.5, tall * 0.21];
  const crown: Pt[] = [];
  for (let index = 0; index <= 44; index += 1) {
    const t = index / 44;
    const turn = Math.PI + t * Math.PI;
    const bump = 1 + 0.11 * Math.sin(t * Math.PI * 7 + seed) + 0.05 * Math.sin(t * Math.PI * 19 + 1);
    crown.push([cx + Math.cos(turn) * rx, cy + Math.sin(turn) * ry * bump]);
  }
  for (let index = 1; index < 12; index += 1) {
    const t = index / 12;
    crown.push([cx + rx * (1 - 2 * t), cy + ry * 0.2 * (0.6 + 0.9 * Math.abs(Math.sin(t * Math.PI * 4)))]);
  }
  plate.cover(crown);
  plate.hatch(crown, 0.5, 2.2, w * 0.58, { tone: (px, py) => 0.2 + 0.4 * ((px - cx) / rx) + 1.15 * ((py - cy) / ry + 0.6) });
  plate.contour(crown, w * 0.8, w * 1.8);
  for (let mass = 0; mass < 7; mass += 1) {
    const across = lerp(-0.72, 0.72, (mass + random() * 0.6) / 7);
    const mx = cx + across * rx;
    const my = cy - ry * Math.sqrt(1 - across * across) * lerp(0.1, 0.5, random());
    plate.cut(ellipse(mx, my, rx * lerp(0.16, 0.24, random()), ry * 0.24, 0, Math.PI * 1.05, Math.PI * 1.95, 9), w * 1.2);
  }
}

/** A date palm with hanging fronds. */
export function palm(plate: Plate, w: number, x: number, base: number, tall: number, seed = 1): void {
  const random = chance(seed);
  const top: Pt = [x + tall * 0.1, base - tall];
  const stem = new Body(curve([[x, base], [x + tall * 0.02, base - tall * 0.5], top], false, 6), profile([0.05, 0.04, 0.035, 0.03].map((part) => part * tall)), undefined, 30);
  plate.cover(stem.outline(0, 1, 16));
  plate.round(stem, 2.4, w * 0.6, { bulge: -0.5, lift: 0.3 });
  plate.rails(stem, 0, 1, w * 0.7, w * 1.5);
  for (let frond = 0; frond < 9; frond += 1) {
    const turn = -Math.PI * lerp(0.02, 0.98, frond / 8) + (random() - 0.5) * 0.2;
    const reach = tall * lerp(0.38, 0.5, random());
    const end: Pt = [top[0] + Math.cos(turn) * reach, top[1] + Math.sin(turn) * reach * 0.55 + reach * 0.42];
    const rib = curve([top, [top[0] + Math.cos(turn) * reach * 0.55, top[1] + Math.sin(turn) * reach * 0.6], end], false, 7);
    plate.cut(rib, (t) => w * 1.3 * (1 - 0.7 * t));
    for (let leaf = 2; leaf < rib.length - 1; leaf += 1) {
      const [px, py] = rib[leaf];
      const long = reach * 0.16 * (1 - (0.6 * leaf) / rib.length);
      plate.cut([[px, py], [px + Math.cos(turn) * long * 0.3, py + long]], w * 0.6, leaf % 2 ? 'line' : 'shade');
    }
  }
}

/** A boat on y = 0, the water line. With a mast it carries a square sail. */
export function boat(plate: Plate, w: number, x: number, y: number, long: number, options: { way?: number; mast?: number; furled?: boolean } = {}): void {
  const { way = 1, mast = 0, furled = false } = options;
  const at = (px: number, py: number): Pt => [x + px * long * way, y + py * long];
  if (mast) {
    const head = at(0.03, -mast);
    plate.cut([at(0.03, -0.08), head], () => w * 1.5);
    plate.cut([head, at(0.5, -0.2)], w * 0.6, 'shade');
    plate.cut([head, at(-0.5, -0.18)], w * 0.6, 'shade');
    const yard: [Pt, Pt] = [at(-0.3, -mast * 0.9), at(0.36, -mast * 0.92)];
    if (furled) plate.cut(curve([yard[0], at(0.03, -mast * 0.86), yard[1]], false, 5), () => w * 2.2);
    else {
      const low: [Pt, Pt] = [at(-0.27, -0.2), at(0.34, -0.24)];
      const sail = [...curve([yard[0], at(0.03, -mast * 0.93), yard[1]], false, 5), ...curve([yard[1], at(0.42, -mast * 0.55), low[1]], false, 5), ...curve([low[1], at(0.05, -0.16), low[0]], false, 5), ...curve([low[0], at(-0.34, -mast * 0.5), yard[0]], false, 5)];
      plate.cover(sail);
      plate.hatch(sail, Math.PI / 2 + 0.06 * way, 3.4, w * 0.45, { tone: (px) => 0.08 + 0.8 * clamp((px - x) * way / (0.4 * long) + 0.25) ** 1.6, bend: 0.05 });
      plate.contour(sail, w * 0.8, w * 1.6);
      /* the seams of the cloth, bellied with the sail */
      for (const seam of [0.3, 0.52, 0.74]) plate.cut(curve([mixPt(yard[0], yard[1], seam), at(lerp(-0.34, 0.42, seam) * 0.9 + 0.03, -mast * 0.55), mixPt(low[0], low[1], seam)], false, 6), w * 0.7);
      plate.cut([yard[0], yard[1]], () => w * 1.6);
    }
  }
  const hull = curve([at(-0.5, -0.2), at(-0.36, -0.1), at(0, -0.07), at(0.36, -0.11), at(0.52, -0.24), at(0.44, -0.03), at(0.2, 0.05), at(-0.2, 0.05), at(-0.44, -0.02)], true, 6);
  plate.cover(hull);
  plate.hatch(hull, 0, 2.2, w * 0.55, { tone: (px, py) => 0.35 + 0.5 * ((py - y) / (0.1 * long) + 0.6) + 0.25 * way * ((px - x) / (0.5 * long)), bend: -0.04 });
  plate.contour(hull, w * 0.9, w * 1.9);
  plate.cut(curve([at(-0.47, -0.13), at(0, -0.02), at(0.47, -0.15)], false, 6), w * 0.8);
}

/** A flame of a few tongues that stands on its foot. */
export function fire(plate: Plate, w: number, x: number, y: number, high: number, ink: Ink = 'line'): void {
  for (const [dx, tall, bow] of [[-0.22, 0.62, -1], [0.22, 0.7, 1], [0, 1, 0.6]] as const) {
    const spine: Pt[] = [[x + dx * high, y], [x + (dx + bow * 0.14) * high, y - 0.35 * tall * high], [x + (dx - bow * 0.1) * high, y - 0.7 * tall * high], [x + (dx + bow * 0.1) * high, y - tall * high]];
    const body = new Body(curve(spine, false, 6), profile([0.5, 1, 0.8, 0.45, 0.02].map((part) => part * 0.14 * high)), undefined, 24);
    plate.cover(body.outline(0, 1, 16));
    plate.cut(body.edge(-1, 0, 1, 14), (t) => w * (1 - 0.5 * t), ink);
    plate.cut(body.edge(1, 0, 1, 14), (t) => w * 1.5 * (1 - 0.5 * t), ink);
    plate.cut(body.edge(0.1, 0.1, 0.7, 8), w * 0.6, 'shade');
  }
}

/** Paving seen from above at a slant: joints that run to a far point and rows that close up toward the back. */
export function paving(
  plate: Plate,
  w: number,
  outline: readonly Pt[],
  span: Span,
  options: { vanish?: Pt; rows?: number; every?: number; seed?: number; dark?: number } = {},
): void {
  const { rows = 5, every = 46, seed = 2, dark = 0.3 } = options;
  const vanish = options.vanish ?? [(span.x0 + span.x1) / 2, span.top - (span.foot - span.top) * 1.6];
  const random = chance(seed);
  plate.cover(outline);
  lines(plate, outline, 0, 2.5, w * 0.5, { tone: (x, y) => dark * (0.4 + 0.9 * clamp((y - span.top) / (span.foot - span.top))) + 0.22 * Math.sin(x * 0.045 + y * 0.3) });
  const levels: number[] = [];
  for (let row = 0; row <= rows; row += 1) levels.push(lerp(span.top, span.foot, (row / rows) ** 1.7));
  const cutInside = (from: Pt, to: Pt, width: number, ink: Ink): void => {
    const parts = Math.max(3, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / 4));
    plate.broken(parts, (t) => {
      const point: Pt = [lerp(from[0], to[0], t), lerp(from[1], to[1], t)];
      return [point, inside(outline, point[0], point[1]) ? 0.4 : -1];
    }, width, ink);
  };
  for (let row = 1; row < levels.length - 1; row += 1) cutInside([span.x0, levels[row]], [span.x1, levels[row]], w * 1.1, 'line');
  for (let row = 0; row < levels.length - 1; row += 1) {
    const shift = (row % 2) * 0.5 + random() * 0.2;
    const reach = span.x1 - span.x0;
    for (let k = -Math.ceil(reach / every); k < (2 * reach) / every; k += 1) {
      const foot = span.x0 + (k + shift) * every * 1.9;
      const along = (y: number): Pt => [lerp(vanish[0], foot, (y - vanish[1]) / (span.foot - vanish[1])), y];
      cutInside(along(levels[row]), along(levels[row + 1]), w * 0.9, 'line');
    }
  }
}
