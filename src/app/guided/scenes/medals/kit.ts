/*
 * What the pictures on the medals share: the grounds of the two sides, water,
 * clouds, flames, rays, stones, small people, and a way to take over figures
 * from the chapters. All measures are those of the medal (see medal.ts).
 */

import { Body, Plate, TAU, chance, clamp, curve, ellipse, inside, lerp, place, profile, smooth } from '../aion/engrave';
import type { Ink, Pt } from '../aion/engrave';
import { snakeSkin } from '../aion/lion';
import { FIELD, circle } from './medal';
import type { Picture } from './medal';

export const field = (): Pt[] => circle(FIELD, 96);

export const picture = (): Picture => ({ back: new Plate(), front: new Plate() });

/** Takes over a figure that was cut with the tools of another chapter. */
export function borrow(source: { cuts: readonly { ink: string; data: Float32Array }[] }): Plate {
  const plate = new Plate();
  for (const { ink, data } of source.cuts) plate.cuts.push({ ink: (ink === 'shadow' ? 'shade' : ink) as Ink, data });
  return plate;
}

export const spot = (plate: Plate, x: number, y: number, r: number, ink: Ink = 'line'): void => {
  plate.cut(ellipse(x, y, r * 0.5, r * 0.5, 0, 0, TAU, 14), () => r * 1.02, ink);
};

/** Level lines all over the field: the ground of the dark side. The tone may leave places free. */
export function night(plate: Plate, w: number, options: { gap?: number; angle?: number; weight?: number; tone?: (x: number, y: number) => number; outline?: readonly Pt[]; bend?: number } = {}): void {
  const { gap = 2.7, angle = 0, weight = 0.72, tone = () => 1, outline = field(), bend = 0 } = options;
  plate.hatch(outline, angle, gap * w, weight * w, { tone, bend });
}

/** Rows of water that stand wider apart toward the front. */
export function water(
  plate: Plate,
  w: number,
  options: { top: number; foot?: number; first?: number; last?: number; swell?: number; seed?: number; weight?: number; ink?: Ink; full?: number; skip?: (x: number, y: number) => boolean },
): void {
  const { top, foot = FIELD, first = 3.2, last = 8.5, swell = 1, seed = 3, weight = 1, ink = 'line', full = 0.62, skip } = options;
  const random = chance(seed);
  let row = 0;
  for (let y = top; y < foot; row += 1) {
    const depth = (y - top) / (foot - top || 1);
    const half = Math.sqrt(Math.max(0, FIELD * FIELD - y * y));
    const phase = random() * 9;
    const long = lerp(16, 44, depth);
    const high = lerp(0.4, 2.6, depth) * swell;
    const line = (x: number): number => y + Math.sin(x / long + phase) * high + Math.sin(x / (long * 0.43) + phase * 2.1) * high * 0.42;
    let x = -half - random() * 30;
    while (x < half) {
      const span = lerp(34, 92, random()) * lerp(0.7, 1.2, depth);
      const from = Math.max(-half, x);
      const to = Math.min(half, x + span);
      if (to - from > 5 && random() < full + 0.25 * (row % 2)) {
        const parts = Math.max(5, Math.round((to - from) / 5));
        const all = Array.from({ length: parts + 1 }, (_, part) => {
          const px = lerp(from, to, part / parts);
          return [px, line(px)] as Pt;
        });
        let run: Pt[] = [];
        for (const point of [...all, null]) {
          if (point && !skip?.(point[0], point[1])) run.push(point);
          else {
            if (run.length > 2) plate.cut(run, w * weight * lerp(0.75, 1.25, depth) * lerp(0.7, 1.15, random()), random() < 0.62 ? ink : 'shade');
            run = [];
          }
        }
      }
      x += span + lerp(3, 16, random());
    }
    y += lerp(first, last, depth) * clamp(w, 0.9, 1.5);
  }
}

/** Straight rays from a middle, long and short in turn. */
export function rays(plate: Plate, x: number, y: number, from: number, to: number, count: number, width: number, options: { ink?: Ink; short?: number; start?: number; end?: number; taper?: number } = {}): void {
  const { ink = 'accent', short = 0.62, start = 0, end = TAU, taper = 0.8 } = options;
  const whole = Math.abs(end - start - TAU) < 1e-6;
  for (let ray = 0; ray < count; ray += 1) {
    const angle = lerp(start, end, ray / (whole ? count : Math.max(1, count - 1)));
    const reach = lerp(from, to, ray % 2 ? short : 1);
    plate.cut([[x + Math.cos(angle) * from, y + Math.sin(angle) * from], [x + Math.cos(angle) * reach, y + Math.sin(angle) * reach]], (t) => width * (1 - taper * t), ink);
  }
}

/** A cloud of round billows; the front ones lie over the others, and lines that follow the round gather below on the right. */
export function cloud(plate: Plate, w: number, puffs: readonly (readonly [x: number, y: number, r: number])[], options: { ink?: Ink; dark?: number; seed?: number } = {}): void {
  const { ink = 'line', dark = 0, seed = 5 } = options;
  const random = chance(seed);
  for (const [x, y, r] of puffs) {
    const phase = random() * TAU;
    const bumps = Math.max(7, Math.round(r / 2.6));
    const edge = (angle: number, k: number): Pt => {
      const swell = 1 + 0.075 * k * Math.abs(Math.sin((angle * bumps) / 2 + phase)) + 0.045 * Math.sin(angle * 2 + phase);
      return [x + Math.cos(angle) * r * 1.08 * k * swell, y + Math.sin(angle) * r * 0.92 * k * swell];
    };
    const outline = Array.from({ length: 72 }, (_, index) => edge((index / 72) * TAU, 1));
    plate.cover(outline);
    const rows = Math.max(3, Math.round(r / (2.5 * w)));
    for (let row = 1; row < rows * 0.72 + dark * 2; row += 1) {
      const k = 1 - row / rows;
      if (k < 0.14) break;
      const wide = lerp(0.5, 1.5, k) * (0.86 + 0.35 * dark) * (row % 2 ? 0.74 : 1);
      plate.cut(Array.from({ length: 19 }, (_, part) => edge(0.95 + (part / 18 - 0.5) * 2 * wide, k)), w * lerp(0.5, 0.95, k), 'shade');
    }
    /* a curl where the billow rolls in */
    const turn = random() < 0.5 ? 1 : -1;
    const [cx, cy] = [x - r * 0.3, y - r * 0.08];
    plate.cut(Array.from({ length: 17 }, (_, part) => {
      const t = part / 16;
      const angle = -2.4 + turn * t * 4.4;
      const reach = r * lerp(0.42, 0.1, t);
      return [cx + Math.cos(angle) * reach, cy + Math.sin(angle) * reach * 0.9] as Pt;
    }), w * 0.85, ink === 'line' ? 'shade' : ink);
    plate.contour(outline, w * 0.8, w * 1.7, ink);
  }
}

/** Tongues of fire that stand on y = 0 and lean with the wind. `ink` is the colour of the inner tongue. */
export function flame(plate: Plate, w: number, x: number, y: number, h: number, options: { lean?: number; seed?: number; inner?: Ink; ink?: Ink; turn?: number } = {}): void {
  const { lean = 0, seed = 1, inner = 'line', ink = 'line', turn = 0 } = options;
  const random = chance(seed);
  const tongue = (dx: number, tall: number, wide: number, bow: number, color: Ink, black = true): void => {
    const spine: Pt[] = [[dx, 0], [dx + bow * 0.16 * tall, -0.3 * tall], [dx - bow * 0.13 * tall + lean * tall * 0.3, -0.64 * tall], [dx + bow * 0.12 * tall + lean * tall, -tall]];
    const body = new Body(place(spine, x, y, 1, 1, turn), profile([0.55, 0.95, 1, 0.74, 0.42, 0.18, 0.01].map((part) => part * wide)), undefined, 40);
    const outline = body.outline(0, 1, 26);
    if (black) plate.halo(outline, w * 0.9);
    const lines = Math.max(1, Math.round(wide / (1.7 * w)));
    for (let index = 0; index < lines; index += 1) {
      const v = lines === 1 ? 0.35 : lerp(-0.35, 0.72, index / (lines - 1));
      plate.cut(body.edge(v, 0.06, lerp(0.84, 0.56, Math.abs(v)), 14), w * 0.66, color === 'accent' ? 'accentShade' : 'shade');
    }
    plate.cut(body.edge(-1, 0, 1, 24), (t) => w * lerp(1, 0.6, t), color);
    plate.cut(body.edge(1, 0, 1, 24), (t) => w * lerp(1.7, 0.7, t), color);
  };
  tongue(-0.2 * h, 0.66 * h * lerp(0.9, 1.1, random()), 0.11 * h, -1, ink);
  tongue(0.21 * h, 0.72 * h * lerp(0.9, 1.1, random()), 0.11 * h, 1, ink);
  tongue(0, h, 0.17 * h, random() > 0.5 ? 1 : -1, ink);
  tongue(0.01 * h, 0.5 * h, 0.085 * h, -0.8, inner, false);
}

/** A round body in the sky with bands that follow its form. */
export function globe(plate: Plate, w: number, x: number, y: number, r: number, options: { ink?: Ink; shade?: Ink; turn?: number; dark?: number } = {}): void {
  const { ink = 'line', shade = 'shade', turn = -0.3, dark = 0 } = options;
  const disc = circle(r, 44, x, y);
  plate.halo(disc, w * 1.4);
  const rows = Math.max(3, Math.round(r / (1.35 * w)));
  for (let row = -rows + 1; row < rows; row += 1) {
    const v = row / rows;
    const half = Math.sqrt(1 - v * v) * r;
    const line = Array.from({ length: 13 }, (_, index) => {
      const q = -1 + index / 6;
      return [q * half, v * r + 0.14 * r * (1 - q * q)] as Pt;
    });
    const from = lerp(0.62, 0.08, clamp(0.5 + v * 0.7 + dark));
    plate.cut(place(line, x, y, 1, 1, turn).slice(Math.floor(from * 12)), (t) => w * lerp(0.35, 0.95, t), shade);
  }
  plate.contour(disc, w * 0.9, w * 1.9, ink);
}

/** A mass of rock: facets between a jagged crest and the foot, each hatched along its own slope. */
export function rock(plate: Plate, w: number, outline: readonly Pt[], ridges: readonly (readonly Pt[])[] = [], options: { angle?: number; dark?: number; gap?: number; ink?: Ink; open?: boolean } = {}): void {
  const { angle = 1.1, dark = 0, gap = 2.5, ink = 'line', open = false } = options;
  const xs = outline.map((point) => point[0]);
  const ys = outline.map((point) => point[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  plate.cover(outline);
  plate.hatch(outline, angle, gap * w, w * 0.7, {
    bend: 0.03,
    tone: (x, y) => dark + 0.05 + 0.75 * smooth(0.25, 1, (x - x0) / (x1 - x0 || 1)) + 0.28 * ((y - y0) / (y1 - y0 || 1)) + 0.22 * Math.sin(x * 0.21 + y * 0.13),
  });
  for (const ridge of ridges) {
    plate.cut(ridge, w * 1.15, ink);
    /* short cuts fall from the ridge into the shade */
    const [a, b] = [ridge[0], ridge[ridge.length - 1]];
    const span = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const count = Math.floor(span / (3.2 * w));
    for (let index = 1; index < count; index += 1) {
      const t = index / count;
      const at = Math.min(ridge.length - 2, Math.floor(t * (ridge.length - 1)));
      const k = t * (ridge.length - 1) - at;
      const p: Pt = [lerp(ridge[at][0], ridge[at + 1][0], k), lerp(ridge[at][1], ridge[at + 1][1], k)];
      const long = 5 + 7 * Math.abs(Math.sin(index * 2.3));
      plate.cut([p, [p[0] + long * 0.85, p[1] + long * 0.7]], w * 0.7, 'shade');
    }
  }
  if (open) plate.cut(outline, (t) => w * lerp(1, 2.1, smooth(0.35, 0.8, t)), ink);
  else plate.contour(outline, w * 0.9, w * 1.9, ink);
}

/** A tuft of grass. */
export function tuft(plate: Plate, w: number, x: number, y: number, h: number, seed = 1, ink: Ink = 'line'): void {
  const random = chance(seed);
  for (let blade = 0; blade < 5; blade += 1) {
    const lean = (blade - 2) * 0.24 + (random() - 0.5) * 0.2;
    const tall = h * lerp(0.65, 1.1, random());
    plate.cut(curve([[x + blade * h * 0.1, y], [x + blade * h * 0.1 + lean * tall * 0.4, y - tall * 0.6], [x + blade * h * 0.1 + lean * tall, y - tall]], false, 5), (t) => w * 1.1 * (1 - 0.75 * t), ink);
  }
}

/** A star with four long points and four short ones. */
export function spark(plate: Plate, w: number, x: number, y: number, r: number, ink: Ink = 'accent'): void {
  for (let ray = 0; ray < 8; ray += 1) {
    const angle = (ray / 8) * TAU - Math.PI / 2;
    const reach = ray % 2 ? r * 0.42 : r;
    plate.cut([[x, y], [x + Math.cos(angle) * reach, y + Math.sin(angle) * reach]], (t) => Math.max(w * 0.9, r * 0.24) * (1 - t) + 0.15, ink);
  }
}

/** Splits a line at the places where it is hidden. */
export function clear(points: readonly Pt[], hidden: readonly (readonly Pt[])[]): Pt[][] {
  const runs: Pt[][] = [];
  let run: Pt[] = [];
  for (const point of points) {
    if (hidden.some((shape) => inside(shape, point[0], point[1]))) {
      if (run.length > 1) runs.push(run);
      run = [];
    } else run.push(point);
  }
  if (run.length > 1) runs.push(run);
  return runs;
}

/** The same figure one step back: its lines turn gray. */
export const HUSHED = { line: 'shade' } as const;
/** The same figure in gold. */
export const GILT = { line: 'accent', shade: 'accentShade' } as const;

/** One row of waves with pointed crests that lean over and curl. It hides what lies behind it; its lines follow the crest. */
export function swells(
  plate: Plate,
  w: number,
  options: { y: number; amp: number; long: number; phase?: number; deep: number; seed?: number; ink?: Ink; dark?: number; foam?: boolean; lean?: number; from?: number; to?: number; skirt?: number },
): void {
  const { y, amp, long, phase = 0, deep, seed = 1, ink = 'line', dark = 0, foam = true, lean = 0.5, from = -FIELD, to = FIELD, skirt = 30 } = options;
  const random = chance(seed);
  const tall = (index: number): number => 0.8 + 0.32 * Math.sin(index * 2.7 + seed);
  /** A place on the water: k = 0 is the crest line, k = 1 the foot of the row. */
  const at = (x: number, k: number): Pt => {
    const turn = x / long + phase;
    const near = Math.round(turn);
    const away = (turn - near) * 2;
    const high = (1 - Math.abs(away)) ** 2.1 * tall(near);
    const fade = 1 - k;
    return [x - lean * amp * high * high * 1.5 * fade, y - amp * high * (1 - 0.8 * k) + deep * k + amp * 0.12 * Math.sin(x / (long * 0.31) + seed + k * 3)];
  };
  const parts = Math.round((to - from) / 2.2);
  const lineAt = (k: number): Pt[] => Array.from({ length: parts + 1 }, (_, part) => at(lerp(from, to, part / parts), k));
  const top = lineAt(0);
  plate.cover([...top, [to, y + deep + skirt], [from, y + deep + skirt]]);
  const rows = Math.max(4, Math.round(deep / (2.15 * Math.max(0.9, w))));
  for (let row = 1; row <= rows; row += 1) {
    const k = (row / rows) ** 1.15;
    const wait = [0.2, 0.62, 0.38, 0.8][row % 4];
    const phaseOf = random() * 9;
    plate.broken(parts, (t) => {
      const x = lerp(from, to, t);
      const turn = x / long + phase;
      const away = turn - Math.round(turn);
      /* the side that falls away from the light is dark, the back of the wave stays open */
      const side = smooth(-0.1, 0.3, away) * smooth(0.52, 0.34, away);
      return [at(x, k), 0.32 + dark + 0.62 * side + 0.26 * Math.sin(x / (long * 0.4) + phaseOf) - wait + 0.1 * k];
    }, w * 0.95, row % 3 === 1 ? ink : 'shade');
  }
  plate.cut(top, () => w * 1.3, ink);
  if (!foam) return;
  for (let index = Math.ceil(from / long + phase); index <= to / long + phase; index += 1) {
    const x = (index - phase) * long;
    if (x < from + 2 || x > to - 2) continue;
    const [cx, cy] = at(x, 0);
    const size = amp * tall(index);
    /* the crest breaks into a fringe of hooks */
    for (let hook = 5; hook >= 0; hook -= 1) {
      const t = hook / 5;
      const r = size * lerp(0.26, 0.11, t) * lerp(0.85, 1.15, random());
      const hx = cx + (t * 0.72 - 0.06) * size * 0.95;
      const hy = cy + (t ** 1.5 * 0.62 + 0.04) * size;
      const curl = Array.from({ length: 12 }, (_, part) => {
        const u = part / 11;
        const angle = -0.5 - u * 4.6;
        const reach = r * lerp(1, 0.3, u);
        return [hx + Math.cos(angle) * reach * 1.1, hy + Math.sin(angle) * reach] as Pt;
      });
      plate.cover(curl);
      plate.cut(curl, w * 1.05, ink);
    }
  }
}

/** A piece of a scaled body between two places. Its skin runs a little under the next piece, so that no seam shows. */
function piece(plate: Plate, w: number, body: Body, a: number, b: number, size: number, options: { ink?: Ink; border?: number; thick?: number }): void {
  const { ink = 'line', border = 1.5, thick = 2 } = options;
  const pace = (size * 0.84) / body.length;
  const end = Math.min(1, b + pace * 0.5);
  const count = Math.max(10, Math.round(((b - a) * body.length) / 2));
  for (const v of [-1, 1]) plate.cut(body.edge(v, a, b, count), () => w * border * 2, 'gap');
  plate.cover(body.outline(a, end, count));
  snakeSkin({ plate, k: 1, w: w * 0.92 }, body, a, Math.min(1, end + pace * 1.2), size);
  for (const v of [-1, 1]) plate.cut(body.edge(v, a, Math.min(1, b + 0.004), count), () => 0, ink);
  for (const v of [-1, 1]) {
    const heavy = (t: number): number => w * lerp(1, thick, smooth(0.15, 0.85, body.shade(lerp(a, b, t), v)));
    plate.cut(body.edge(v, a, end, count), heavy, ink);
  }
}

/** A long body that winds over itself. It is laid down piece by piece from the tail to the head, so that later parts lie on top. */
export function windings(plate: Plate, w: number, body: Body, options: { size: number; pieces?: number; comb?: number; side?: -1 | 1; from?: number; to?: number; ink?: Ink; border?: number; thick?: number }): void {
  const { size, pieces = 24, comb = 0, side = 1, from = 0, to = 1, ink = 'line' } = options;
  for (let index = pieces - 1; index >= 0; index -= 1) {
    const a = lerp(from, to, index / pieces);
    const b = lerp(from, to, (index + 1) / pieces);
    if (comb) {
      const spikes = Math.max(1, Math.round(((b - a) * body.length) / (comb * 0.78)));
      for (let spike = 0; spike < spikes; spike += 1) {
        const u = lerp(a, b, (spike + 0.5) / spikes);
        const half = (comb * 0.44) / body.length;
        const [nx, ny] = body.normal(u);
        const [x, y] = body.at(u + half * 2.4, side);
        const high = comb * Math.min(1, body.width(u, side) / 9);
        const tip: Pt = [x + side * nx * high, y + side * ny * high];
        const root = body.at(u, side);
        plate.form([body.at(u - half, side * 0.9), tip, body.at(u + half, side * 0.9)], w * 0.8, w * 1.4, ink);
        plate.cut([root, [lerp(root[0], tip[0], 0.7), lerp(root[1], tip[1], 0.7)]], w * 0.6, 'shade');
      }
    }
    piece(plate, w, body, a, b, size, options);
  }
}

export interface Climb {
  /** The pole, from 0 at the tail to 1 at the head. */
  axis: (t: number) => Pt;
  /** How far the loops reach from the middle of the pole. */
  reach: number;
  turns: number;
  /** Half the thickness of the body along the way. */
  thick: (t: number) => number;
  size: number;
  /** Rise of a loop between its two sides. */
  lift?: number;
  phase?: number;
}

/** A serpent round a pole: the loops behind it go on one plate and those before it on the other. Gives the way of the body. */
export function climbing(behind: Plate, before: Plate, w: number, climb: Climb): (t: number) => Pt {
  const { axis, reach, turns, thick, size, lift = 0, phase = 0 } = climb;
  const whole = turns * TAU;
  const at = (t: number): Pt => {
    const [x, y] = axis(t);
    const [ax, ay] = axis(t - 0.01);
    const [bx, by] = axis(t + 0.01);
    const span = Math.hypot(bx - ax, by - ay) || 1;
    const along: Pt = [(bx - ax) / span, (by - ay) / span];
    const angle = phase + t * whole;
    const out = Math.sin(angle) * reach;
    const up = Math.cos(angle) * lift;
    return [x - along[1] * out + along[0] * up, y + along[0] * out + along[1] * up];
  };
  const first = Math.floor((phase + Math.PI / 2) / Math.PI);
  const last = Math.floor((phase + whole + Math.PI / 2 - 1e-6) / Math.PI);
  const halves: { from: number; to: number; front: boolean }[] = [];
  for (let half = first; half <= last; half += 1) {
    const from = clamp((half * Math.PI - Math.PI / 2 - phase - 0.14) / whole);
    const to = clamp((half * Math.PI + Math.PI / 2 - phase + 0.14) / whole);
    if (to - from > 0.002) halves.push({ from, to, front: ((half % 2) + 2) % 2 === 0 });
  }
  for (const { from, to, front } of halves) {
    const body = new Body(Array.from({ length: 25 }, (_, index) => at(lerp(from, to, index / 24))), (u) => thick(lerp(from, to, u)), undefined, 160);
    piece(front ? before : behind, w, body, 0, 1, size, { thick: 2 });
    if (!front) behind.round(body, 2.3 * w, w * 0.6, { lift: 0.12 });
  }
  return at;
}

/** Drops thrown up from a place in the water. */
export function drops(plate: Plate, w: number, x: number, y: number, wide: number, high: number, count: number, seed = 1, ink: Ink = 'line'): void {
  const random = chance(seed);
  for (let drop = 0; drop < count; drop += 1) {
    const angle = -Math.PI / 2 + (random() - 0.5) * 2.1;
    const reach = lerp(0.35, 1, Math.sqrt(random()));
    const px = x + Math.cos(angle) * wide * reach;
    const py = y + Math.sin(angle) * high * reach;
    const r = lerp(0.7, 1.9, random()) * Math.max(0.9, w * 0.8);
    plate.cut([[px - Math.cos(angle) * r * 1.7, py - Math.sin(angle) * r * 1.7], [px, py], [px + Math.cos(angle) * r, py + Math.sin(angle) * r]], (t) => r * 1.7 * Math.sin(Math.PI * clamp(0.1 + 0.75 * t)), ink);
  }
}
