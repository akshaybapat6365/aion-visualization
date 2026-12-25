/*
 * The lit wall. Every stone is engraved: fine lines run over it, swell where the
 * light of the lamp falls and grow thin far from it. The shadow is the only thing
 * in the house that is not drawn, so the wall behind it has to be drawn with care.
 */

import { Plate, chance, clamp, lerp } from './engrave';
import type { Pt } from './engrave';

export interface Stone {
  /** Left, top, right and bottom. */
  box: readonly [number, number, number, number];
  outline: readonly Pt[];
  seed: number;
  /** The direction of its lines, where it must not be left to chance. */
  angle?: number;
}

/** One large stone that reaches over several courses: its sides, the height at which it should begin, the height below which it must end, and the direction of its lines. */
export interface LargeStone {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  angle: number;
}

/** Courses of dressed stone between two heights. The joints of one course never lie over those of the next. */
export function stones(x0: number, x1: number, top: number, low: number, rows: number, seed: number, large: readonly LargeStone[] = []): Stone[] {
  const random = chance(seed);
  const out: Stone[] = [];
  /* no two courses are equally high */
  const shares = Array.from({ length: rows }, () => 0.78 + 0.5 * random());
  const whole = shares.reduce((sum, share) => sum + share, 0);
  const mean = (low - top) / rows;
  const levels = [top];
  for (const share of shares) levels.push(levels[levels.length - 1] + ((low - top) * share) / whole);
  /** The joint between two courses that lies nearest to a height. */
  const nearest = (y: number): number => levels.reduce((best, level, index) => (Math.abs(level - y) < Math.abs(levels[best] - y) ? index : best), 0);
  /* the courses over which each large stone reaches, from left to right */
  const blocks = [...large].sort((a, b) => a.x0 - b.x0).map((stone) => {
    const first = nearest(stone.y0);
    return { stone, first, last: Math.max(first + 1, levels.findIndex((level) => level > stone.y1)) };
  });
  let before: number[] = [];
  const lay = (a: number, b: number, c: number, d: number, angle?: number): void => {
    const gap = clamp(mean * 0.036, 0.8, 1.5);
    const nick = (): number => (random() - 0.5) * mean * 0.075;
    const [left, up, right, down] = [a + gap, b + gap, c - gap, d - gap];
    const corner = (): number => mean * (0.05 + 0.09 * random());
    const [ca, cb, cc, cd] = [corner(), corner(), corner(), corner()];
    const side = (from: number, to: number, count: number): number[] => Array.from({ length: count }, (_, index) => lerp(from, to, (index + 0.6 + 0.3 * random()) / (count + 0.5)));
    const many = Math.max(1, Math.round((right - left) / (mean * 0.7)));
    out.push({
      box: [left, up, right, down],
      outline: [
        [left + ca, up], ...side(left + ca, right - cb, many).map((x) => [x, up + nick()] as Pt), [right - cb, up],
        [right, up + cb * 0.8], ...side(up + cb, down - cc, 1).map((y) => [right + nick(), y] as Pt), [right, down - cc * 0.8],
        [right - cc, down], ...side(right - cc, left + cd, many).map((x) => [x, down + nick()] as Pt), [left + cd, down],
        [left, down - cd * 0.8], ...side(down - cd, up + ca, 1).map((y) => [left + nick(), y] as Pt), [left, up + ca * 0.8],
      ],
      seed: Math.floor(random() * 1e6) + 1,
      angle,
    });
  };
  for (let course = 0; course < rows; course += 1) {
    const [y0, y1] = [levels[course], levels[course + 1]];
    const here = blocks.filter(({ first, last }) => course >= first && course < last);
    let x = x0 - random() * mean * 1.4;
    const joints: number[] = [];
    while (x < x1) {
      const block = here.find(({ stone }) => x < stone.x1 - 1);
      if (block && x > block.stone.x0 - 1) {
        const { stone, first, last } = block;
        if (course === first) lay(stone.x0, y0, stone.x1, levels[last], stone.angle);
        joints.push(stone.x0, stone.x1);
        x = stone.x1;
        continue;
      }
      let end = x + mean * (0.95 + 1.75 * random() ** 1.2);
      if (before.some((joint) => Math.abs(joint - end) < mean * 0.24)) end += mean * 0.44;
      if (block && end > block.stone.x0 - mean * 0.6) end = block.stone.x0;
      joints.push(end);
      if (random() < 0.09 && end - x > mean * 1.1) {
        /* here and there two flat stones lie on one another */
        const middle = lerp(y0, y1, 0.42 + 0.16 * random());
        lay(x, y0, end, middle);
        lay(x, middle, end, y1);
      } else lay(x, y0, end, y1);
      x = end;
    }
    before = joints;
  }
  return out;
}

export interface WallLight {
  x: number;
  y: number;
  /** Distance at which the light has fallen to about a third. */
  reach: number;
  /** Light that is everywhere, and light close to the lamp. */
  low: number;
  high: number;
  /** A place at which the stones are cut a little brighter, so that the edge of the shadow stands out there. */
  lift?: { x: number; y: number; reach: number; more: number };
}

export const brightness = ({ x, y, reach, low, high, lift }: WallLight, px: number, py: number): number =>
  low + (high - low) * Math.exp(-(((px - x) / reach) ** 2) - ((py - y) / (reach * 0.86)) ** 2) + (lift ? lift.more * Math.exp(-(((px - lift.x) / lift.reach) ** 2) - ((py - lift.y) / lift.reach) ** 2) : 0);

/** The part of a straight line that lies inside a stone, as two distances from the given point. */
function chord(outline: readonly Pt[], x: number, y: number, dx: number, dy: number): [number, number] | null {
  let from = Infinity;
  let to = -Infinity;
  for (let index = 0; index < outline.length; index += 1) {
    const [ax, ay] = outline[index];
    const [bx, by] = outline[(index + 1) % outline.length];
    const a = (ax - x) * dy - (ay - y) * dx;
    const b = (bx - x) * dy - (by - y) * dx;
    if (a > 0 === b > 0) continue;
    const k = a / (a - b);
    const at = (lerp(ax, bx, k) - x) * dx + (lerp(ay, by, k) - y) * dy;
    from = Math.min(from, at);
    to = Math.max(to, at);
  }
  return to - from > 2 ? [from, to] : null;
}

/** One stone under the light: fine lines in a direction of its own, rough where the surface is rough, and a bright edge toward the lamp. */
export function engraveStone(plate: Plate, stone: Stone, light: WallLight, gap: number, weight: number): void {
  const { box: [x0, y0, x1, y1], outline } = stone;
  const random = chance(stone.seed);
  const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2];
  const chosen = stone.angle !== undefined;
  const own = chosen ? 1.06 : 0.74 + 0.38 * random();
  /* most stones are cut level, some slantwise */
  const angle = stone.angle ?? (random() < 0.42 ? (random() - 0.5) * 0.16 : (random() - 0.5) * 1.1);
  const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
  const step = gap * (0.92 + 0.2 * random());
  const reach = Math.hypot(x1 - x0, y1 - y0) / 2;
  const rows = Math.ceil(reach / step);
  const phase = random() * 9;
  const bow = (random() - 0.5) * 0.05;
  for (let row = -rows; row <= rows; row += 1) {
    const off = (row + 0.5) * step;
    const [cx, cy] = [mx - dy * off, my + dx * off];
    const ends = chord(outline, cx, cy, dx, dy);
    if (!ends) continue;
    /* the surface is rough: a line stops for a moment and goes on */
    const stops: number[] = [ends[0] + 0.4];
    while (stops[stops.length - 1] < ends[1]) stops.push(stops[stops.length - 1] + 9 + 62 * random() ** 1.4);
    stops[stops.length - 1] = ends[1] - 0.4;
    for (let part = 1; part < stops.length; part += 1) {
      const from = stops[part - 1] + (part > 1 ? 0.7 + 1.6 * random() : 0);
      const to = stops[part];
      if (to - from < 2) continue;
      const count = Math.max(2, Math.round((to - from) / 9));
      const line: Pt[] = [];
      const widths: number[] = [];
      for (let index = 0; index <= count; index += 1) {
        const along = lerp(from, to, index / count);
        const lift = bow * (1 - (along / reach) ** 2) * reach + 0.22 * Math.sin(along * 0.21 + row * 1.9 + phase);
        const [px, py] = [cx + dx * along - dy * lift, cy + dy * along + dx * lift];
        const cloud = 1 + 0.2 * Math.sin(px * 0.09 + phase) * Math.sin(py * 0.17 + phase * 2) + 0.12 * Math.sin(px * 0.23 - py * 0.19);
        line.push([px, py]);
        widths.push(gap * 0.6 * clamp(brightness(light, px, py) * own * cloud, 0.1, 1.1));
      }
      plate.cut(line, (t) => widths[Math.round(t * count)] * Math.min(1, 0.45 + 7 * Math.min(t, 1 - t)));
    }
  }
  /* the rim that catches the light, the dark one on the other side, and here and there a crack */
  const lit = brightness(light, mx, my) * own;
  const rim = (keep: (nx: number, ny: number) => boolean): Pt[][] => {
    const runs: Pt[][] = [];
    let run: Pt[] = [];
    for (let index = 0; index < outline.length; index += 1) {
      const [a, b] = [outline[index], outline[(index + 1) % outline.length]];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      if (keep((b[1] - a[1]) / long, -(b[0] - a[0]) / long)) run.push(...(run.length ? [b] : [a, b]));
      else if (run.length) {
        runs.push(run);
        run = [];
      }
    }
    if (run.length) runs.push(run);
    return runs;
  };
  const far = Math.hypot(light.x - mx, light.y - my) || 1;
  const [tx, ty] = [(light.x - mx) / far, (light.y - my) / far - 0.35];
  for (const line of rim((nx, ny) => nx * tx + ny * ty > 0.25)) plate.cut(line, weight * 0.95 * clamp(0.25 + lit, 0, 1.1));
  if (!chosen && random() < 0.2) {
    const x = lerp(x0, x1, 0.2 + 0.6 * random());
    const long = (y1 - y0) * (0.4 + 0.5 * random());
    const crack: Pt[] = Array.from({ length: 5 }, (_, index) => [x + (index * 0.2 - 0.3 + 0.5 * random()) * long * 0.45, y0 + (long * index) / 4]);
    plate.cut(crack, (t) => 1.9 * weight * (1 - 0.85 * t), 'cover');
  }
}
