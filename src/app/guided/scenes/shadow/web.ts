/*
 * The lines that tell what goes on between the man, his shadow and the others:
 * a look, an outburst, a projection, the way back, the threads of the cocoon and
 * the roots that they have under the floor.
 */

import { GAP, LEVEL, PLACE, manAt } from './compose';
import type { Frame } from './compose';
import { Body, Plate, chance, clamp, curve, lerp, mixPt, profile, resample } from './engrave';
import type { Pt } from './engrave';
import { NECK, POSES, leaning, palmOf } from './people';

export const HALO = 'rgb(0 0 0 / 0.85)';

export interface Stroke {
  color: string;
  width: number;
  halo?: number;
  dash?: readonly number[];
  /** The part of the line that is drawn, from 0 to 1. */
  from?: number;
  to?: number;
}

/** Draws a part of a line, with a dark edge that keeps it apart from what lies behind. */
export function stroke(ctx: CanvasRenderingContext2D, points: readonly Pt[], look: Stroke): void {
  const { from = 0, to = 1 } = look;
  if (to - from < 0.004 || points.length < 2) return;
  const last = points.length - 1;
  const at = (t: number): Pt => {
    const spot = clamp(t) * last;
    const index = Math.min(last - 1, Math.floor(spot));
    return mixPt(points[index], points[index + 1], spot - index);
  };
  ctx.beginPath();
  ctx.moveTo(...(at(from) as [number, number]));
  for (let index = Math.floor(from * last) + 1; index < to * last; index += 1) ctx.lineTo(points[index][0], points[index][1]);
  ctx.lineTo(...(at(to) as [number, number]));
  ctx.lineCap = look.dash ? 'butt' : 'round';
  ctx.lineJoin = 'round';
  if (look.halo) {
    ctx.setLineDash([]);
    ctx.strokeStyle = HALO;
    ctx.lineWidth = look.width + 2 * look.halo;
    ctx.stroke();
  }
  ctx.setLineDash(look.dash ? [...look.dash] : []);
  ctx.strokeStyle = look.color;
  ctx.lineWidth = look.width;
  ctx.stroke();
  ctx.setLineDash([]);
}

/** An arrow head at the end of a line. */
export function tip(ctx: CanvasRenderingContext2D, points: readonly Pt[], size: number, color: string): void {
  const [x, y] = points[points.length - 1];
  const [px, py] = points[Math.max(0, points.length - 4)];
  const turn = Math.atan2(y - py, x - px);
  ctx.beginPath();
  ctx.moveTo(x, y);
  for (const side of [-0.42, 0.42]) ctx.lineTo(x - Math.cos(turn + side) * size, y - Math.sin(turn + side) * size);
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = HALO;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fill();
}

/** The look from his eye to the shadow. It runs straight against his own palm, is pushed aside there and has to go round the fingers. `up` is the direction in which they point. */
export function lookLine(eye: Pt, palm: Pt, up: number, goal: Pt, head: number): Pt[] {
  const [dx, dy] = [Math.cos(up) * head, Math.sin(up) * head];
  /** A place at the hand: to the right of the middle of the palm, and up along the fingers. */
  const at = (side: number, along: number): Pt => [palm[0] - dy * side + dx * along, palm[1] + dx * side + dy * along];
  const stop = at(0.42, -0.04);
  const bend = curve([stop, at(0.54, 0.26), at(0.4, 0.62), at(0.04, 0.76), at(-0.36, 0.64), at(-0.72, 0.36), at(-1.3, 0.24), mixPt(at(-1.3, 0.24), goal, 0.5), goal], false, 14);
  return resample([eye, mixPt(eye, stop, 0.5), ...bend], 110);
}

/** The look of the second step: from his eye against his own hand, and round it to the face of the shadow. */
export function lookOf(frame: Frame): Pt[] {
  const { width: w, height: h, head: s, shadeHead } = frame;
  const [x, y] = [manAt(frame, 1), LEVEL.stand * h];
  const [nx, ny] = leaning(POSES.ward)(NECK);
  const [palm, up] = palmOf(POSES.ward);
  const goal: Pt = [PLACE.shadow * w + (NECK[0] + 0.72) * shadeHead, LEVEL.store * h + (NECK[1] - 0.66) * shadeHead];
  return lookLine([x + (nx - 0.34) * s, y + (ny - 0.8) * s], [x + palm[0] * s, y + palm[1] * s], up, goal, s);
}

/** A jagged line from one place to another; the seed keeps its form. */
export function jagged(from: Pt, to: Pt, swing: number, teeth: number, seed: number): Pt[] {
  const random = chance(seed);
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const long = Math.hypot(dx, dy) || 1;
  const points: Pt[] = [from];
  for (let tooth = 1; tooth < teeth; tooth += 1) {
    const t = (tooth + (random() - 0.5) * 0.36) / teeth;
    const off = (tooth % 2 ? 1 : -1) * swing * (0.55 + 0.6 * random());
    points.push([from[0] + dx * t - (dy / long) * off, from[1] + dy * t + (dx / long) * off]);
  }
  points.push(to);
  return points;
}

/** A bolt that is thick where it begins and thin where it ends, drawn up to a share of its length. */
export function bolt(plate: Plate, points: readonly Pt[], wide: number, share: number): void {
  if (share <= 0.01) return;
  const line = resample(points, 60).slice(0, Math.max(2, Math.round(60 * share)));
  /* the corners stay sharp */
  const sharp: Pt[] = [];
  const count = line.length;
  const whole = points.length - 1;
  points.forEach((point, index) => {
    if (index / whole <= share) sharp.push(point);
  });
  if (share < 1) sharp.push(line[count - 1]);
  plate.cut(sharp, (t) => (wide + 4) * (1 - 0.6 * t), 'cover');
  plate.cut(sharp, (t) => wide * (1 - 0.72 * t), 'accent');
}

/** The projection: from the foot of the shadow in the cellar, under the floor, up behind the other and to the edge of the patch. */
export function projectionLine(frame: Frame, shadow: number, edge: Pt): Pt[] {
  const { width: w, height: h, narrow } = frame;
  const under = (LEVEL.under + (narrow ? 0.034 : 0.02)) * h;
  const right = edge[0] + (narrow ? 0.066 : 0.056) * w;
  return resample(curve([
    [shadow + 0.052 * w, 0.8 * h], [shadow + 0.1 * w, 0.735 * h], [0.4 * w, under + 0.012 * h], [0.5 * w, under], [0.7 * w, under], [right - 0.04 * w, under - 0.004 * h],
    [right, 0.58 * h], [right + 0.004 * w, 0.46 * h], [right - 0.004 * w, 0.36 * h], [lerp(right, edge[0], 0.4), edge[1] + 0.022 * h], edge,
  ], false, 14), 130);
}

/** The way back from the other face to the gap on the wall, over the head of the man. */
export function wayBack(from: Pt, to: Pt, frame: Frame): Pt[] {
  const top = Math.min(from[1], to[1]) - 0.052 * frame.height;
  return resample(curve([from, [lerp(from[0], to[0], 0.22), lerp(from[1], top, 0.82)], [lerp(from[0], to[0], 0.55), top], [lerp(from[0], to[0], 0.85), lerp(top, to[1], 0.4)], to], false, 14), 80);
}

/* ---------- the cocoon ---------- */

/** The shell round the man, in pixels from the middle of his feet: a chrysalis that hangs together at both ends. */
export const shell = (head: number): Body => new Body(([[0, 0.24], [0, -4], [0, -8.35]] as const).map(([x, y]) => [x * head, y * head] as Pt), profile([0.16, 0.98, 1.5, 1.74, 1.8, 1.72, 1.5, 1.08, 0.12].map((k) => k * head)), undefined, 80);

const BANDS = 14;

/** Windings of thread, in bands from the feet upward, so that one can see them being wound. */
export function windings(frame: Frame): Plate[] {
  const { head, weight, narrow } = frame;
  const body = shell(head);
  const random = chance(43);
  const each = narrow ? 4 : 7;
  return Array.from({ length: BANDS }, (_, band) => {
    const plate = new Plate();
    for (let turn = 0; turn < each; turn += 1) {
      const u = (band + (turn + random()) / each) / BANDS;
      const tilt = (random() - 0.5) * 0.085 + (turn % 3 === 0 ? 0.05 : -0.018);
      const sag = 0.028 + 0.02 * random();
      const phase = random() * 9;
      plate.broken(30, (t) => {
        const v = -1 + 2 * t;
        const spot = clamp(u + tilt * v - sag * Math.sqrt(Math.max(0, 1 - v * v)), 0.004, 0.996);
        return [body.at(spot, v * 1.004), 0.42 + 0.34 * v + 0.42 * Math.abs(v) ** 5 + 0.2 * Math.sin(t * 7 + phase)];
      }, weight * (0.8 + 0.55 * random()), 'line');
    }
    return plate;
  });
}

/** A thread that sags on its way from a face to the shell. */
export function sagging(from: Pt, to: Pt, deep: number): Pt[] {
  const low = Math.max(from[1], to[1]) + deep;
  const middle: Pt = [lerp(from[0], to[0], 0.48), low];
  const lower = ([x, y]: Pt): Pt => [x, y + deep * 0.16];
  return resample(curve([from, lower(mixPt(from, middle, 0.55)), middle, lower(mixPt(middle, to, 0.5)), to], false, 12), 60);
}

/* ---------- the roots ---------- */

/**
 * Thin threads that run off the shell, lie on the boards, hang over the edge of the floor and end at the foot of
 * his own shadow, side by side on its shoe. None of them crosses another, and none the black.
 */
export function roots(frame: Frame, man: number, shadow: number): Pt[][] {
  const { width: w, height: h, shadeHead: s, narrow } = frame;
  const on = onShell(frame, man);
  const count = narrow ? 4 : 6;
  const [edge, floor] = [LEVEL.front * h, LEVEL.store * h];
  /* they hang between the hem of the coat and the tail of the rocking horse */
  const middle = (shadow + 1.13 * s + 0.328 * w) / 2;
  const wide = (count - 1) * (narrow ? 2.4 : 3.3);
  const random = chance(61);
  return Array.from({ length: count }, (_, index) => {
    /* no two of them lie quite alike */
    const loose = index % (count - 1) ? (random() - 0.5) * 0.62 : 0;
    const k = index / (count - 1);
    const n = (index + loose) / (count - 1);
    /* they leave the shell below the gold cord, so that nobody takes one for the end of the other */
    const u = lerp(0.225, 0.05, (index + (random() - 0.5) * 0.6) / (count - 1));
    const x = middle + (n - 0.5) * wide;
    const [start, side] = [on(u + 0.02, -0.55), on(u, -0.99)];
    const lie = lerp(0.575, 0.594, n) * h;
    const slack = 0.05 + 0.05 * random();
    /* the uppermost ends at the ankle, the lowest at the tip of the shoe */
    const foot: Pt = [shadow + lerp(0.64, 1.05, n) * s, floor - lerp(0.37, 0.17, n) * s];
    const down = (t: number): number => lerp(edge, foot[1], t);
    const belly = (0.02 + 0.05 * k) * s;
    return resample(curve([
      start, side, [lerp(side[0], x, 0.26), lerp(side[1], lie, 0.5 + slack * 2)], [lerp(side[0], x, 0.6), lie - 0.002 * h], [x + 0.15 * s, lie + 0.006 * h], [x + 0.015 * s, edge + 0.014 * h],
      [x + belly * 0.7, down(0.34)], [x + belly * 0.5, down(0.62)], [lerp(x, foot[0], 0.36), down(0.88 + slack * 0.5)], foot,
    ], false, 12), 120);
  });
}

/** Heights in the shell at which the gold cord comes round to the front, from the top down. */
const COILS = [0.765, 0.64, 0.515, 0.39] as const;

const onShell = (frame: Frame, man: number) => {
  const body = shell(frame.head);
  return (u: number, v: number): Pt => {
    const [x, y] = body.at(clamp(u, 0.004, 0.996), v);
    return [man + x, LEVEL.stand * frame.height + y];
  };
};

/**
 * The gold cord, up to a share of its length: first it goes round with the threads, thicker than all of them, then
 * down through the house. Where it turns to the back of the shell it grows thin.
 */
export function goldCord(frame: Frame, man: number, hand: Pt, share: number): Plate {
  const plate = new Plate();
  const on = onShell(frame, man);
  const wide = frame.narrow ? 2.9 : 4.4;
  const lay = (points: readonly Pt[], width: (part: number) => number): void => {
    const last = points.length - 1;
    plate.cut(points, (t) => (wide + (frame.narrow ? 3 : 4)) * width(t * last), 'cover');
    plate.cut(points, (t) => wide * width(t * last), 'accent');
  };
  const parts = 28;
  COILS.forEach((u, index) => {
    const grown = clamp((share / 0.4) * COILS.length - index);
    if (grown <= 0) return;
    lay(Array.from({ length: Math.max(2, Math.round(parts * grown) + 1) }, (_, part): Pt => {
      const v = -1 + (2 * part) / parts;
      return on(u - 0.032 * v - 0.046 * Math.sqrt(Math.max(0, 1 - v * v)), v * 1.02);
    }), (part) => 0.5 + 0.5 * Math.sqrt(Math.max(0, 1 - ((2 * part) / parts - 1) ** 2)));
  });
  const way = goldRoot(frame, man, hand);
  const count = Math.round(clamp((share - 0.4) / 0.6) * way.length);
  if (count > 1) lay(way.slice(0, count), (part) => Math.min(1, 0.5 + part * 0.08));
  return plate;
}

/** Threads of the shell that lie over the gold cord: so one sees that it is wound in with them. */
export function overGold(frame: Frame): Plate {
  const plate = new Plate();
  const { weight, narrow } = frame;
  const body = shell(frame.head);
  const random = chance(19);
  const count = narrow ? 10 : 17;
  for (let index = 0; index < count; index += 1) {
    const u = lerp(0.13, 0.86, (index + random()) / count);
    const tilt = 0.02 + 0.085 * random();
    const sag = 0.026 + 0.022 * random();
    const phase = random() * 9;
    const width = weight * (0.95 + 0.4 * random());
    for (const [ink, more] of [['cover', narrow ? 1.5 : 2.2], ['line', 0]] as const) {
      plate.broken(34, (t) => {
        const v = -1 + 2 * t;
        return [body.at(clamp(u + tilt * v - sag * Math.sqrt(Math.max(0, 1 - v * v)), 0.004, 0.996), v), 0.36 + 0.4 * Math.sin(t * 5 + phase)];
      }, width + more, ink);
    }
  }
  return plate;
}

/** The way of the gold cord from its last coil: straight down through floor, cellar and rock. In the cave it hangs loose, up to the hand of the figure from whom it comes. */
export function goldRoot(frame: Frame, man: number, hand: Pt): Pt[] {
  const { width: w, height: h, head } = frame;
  const on = onShell(frame, man);
  /* between the rocking horse and the shelf */
  const x = man + 0.001 * w;
  return resample(curve([
    on(0.262, -1), on(0.2, -0.62), on(0.13, -0.24), [x - 0.05 * head, 0.568 * h], [x, 0.61 * h], [x, 0.7 * h], [x - 0.001 * w, 0.8 * h], [x + 0.001 * w, 0.89 * h], [x + 0.01 * w, 0.98 * h],
    [lerp(x, hand[0], 0.26), 1.07 * h], [lerp(x, hand[0], 0.6), hand[1] + 0.042 * h], [lerp(x, hand[0], 0.88), hand[1] + 0.028 * h], hand,
  ], false, 14), 170);
}
