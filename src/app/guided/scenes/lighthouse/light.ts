/*
 * The light of the lamp: a fan of the finest straight lines, from the flame to
 * the edge of the field. Beyond the edge the night with a few stars.
 */

import type { Box } from '../../sceneKit';
import { BEAM_HALF, CHOICE, FIELD, HORIZON, ROCK_Y, domeLine, onScreen, reachOf } from './compose';
import type { Frame, Look } from './compose';
import { TAU, chance, clamp, lerp, palette, smooth } from './engrave';
import type { Pt } from './engrave';

const DEEP = palette(0);
const GRAY = palette(1);
const IVORY = palette(2);
const GOLD = palette(3);

export interface Beam {
  /** Direction of the light when it is gathered, and how much it is gathered. */
  aim: number;
  focus: number;
  /** Place of the lamp, which moves when the tower leans. */
  lamp: Pt;
}

const RAYS = 256;
const random = chance(19);
/** Every ray has a steady place, a length and one or two small breaks near its end. */
const FAN = Array.from({ length: RAYS }, (_, index) => {
  const level = index % 8 === 0 ? 0 : index % 8 === 4 ? 1 : index % 4 === 2 ? 2 : 3;
  return {
    angle: (index / RAYS) * TAU + (random() - 0.5) * 0.006,
    level,
    from: [15, 24, 42, 78][level] * (0.94 + 0.12 * random()),
    to: level === 0 ? 1 : 0.965 + 0.035 * random(),
    break: 0.72 + 0.2 * random(),
    wide: 0.012 + 0.02 * random(),
  };
});

const angleGap = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** The fan inside the field. `radius` is how far the field has opened. */
export function drawLight(ctx: CanvasRenderingContext2D, look: Look, radius: number, { aim, focus, lamp }: Beam): void {
  if (radius < 16) return;
  const { x: ox, y: oy, s } = look;
  const soft = [0, 1, 2, 3].map(() => new Path2D());
  const strong = new Path2D();
  let any = false;
  for (const ray of FAN) {
    /* straight below the lamp stands the tower: no light there */
    if (angleGap(ray.angle, Math.PI / 2) < 0.62) continue;
    const reach = reachOf(ray.angle, radius, lamp);
    const end = reach * ray.to;
    const from = Math.min(ray.from, 15 + (radius / FIELD) * ray.from);
    if (end <= from + 3) continue;
    const near = focus > 0 ? angleGap(ray.angle, aim) : 9;
    const gathered = near < BEAM_HALF;
    const path = gathered ? strong : soft[ray.level];
    if (gathered) any = true;
    const cos = Math.cos(ray.angle);
    const sin = Math.sin(ray.angle);
    const point = (r: number): Pt => [ox + (lamp[0] + cos * r) * s, oy + (lamp[1] + sin * r) * s];
    const start = gathered ? lerp(from, 15 + (ray.level === 3 ? 12 : 0), focus) : from;
    path.moveTo(...point(start));
    if (ray.level > 1 && !gathered) {
      path.lineTo(...point(Math.max(start, end * ray.break)));
      path.moveTo(...point(Math.min(end, Math.max(start, end * (ray.break + ray.wide)))));
    }
    path.lineTo(...point(end));
  }
  ctx.lineCap = 'butt';
  ctx.strokeStyle = IVORY.line;
  soft.forEach((path, level) => {
    /* from afar the fan would close up: the short rays step back */
    const room = level === 3 ? smooth(0.5, 1.7, s) : level === 2 ? smooth(0.24, 0.85, s) : 1;
    ctx.globalAlpha = room * lerp([0.86, 0.8, 0.68, 0.56][level], level === 3 ? 0.08 : 0.24, focus);
    ctx.lineWidth = level < 2 ? 0.8 : 0.68;
    ctx.stroke(path);
  });
  /* close to the flame the fan is densest */
  const crown = new Path2D();
  for (let ray = 0; ray < 72; ray += 1) {
    const angle = ((ray + 0.5) / 72) * TAU;
    if (angleGap(angle, Math.PI / 2) < 0.66) continue;
    const end = Math.min(radius, [27, 21, 24][ray % 3]);
    crown.moveTo(ox + (lamp[0] + Math.cos(angle) * 13) * s, oy + (lamp[1] + Math.sin(angle) * 13) * s);
    crown.lineTo(ox + (lamp[0] + Math.cos(angle) * end) * s, oy + (lamp[1] + Math.sin(angle) * end) * s);
  }
  ctx.globalAlpha = lerp(0.8, 0.45, focus) * smooth(0.5, 1.1, s);
  ctx.lineWidth = 0.8;
  ctx.stroke(crown);
  if (any) {
    /* between the rays of the gathered light run as many again */
    const count = s > 1.15 ? 18 : 8;
    for (let extra = 0; extra < count; extra += 1) {
      const angle = aim + ((extra + 0.5) / count - 0.5) * 2 * BEAM_HALF;
      const end = reachOf(angle, radius, lamp) * (0.95 + 0.05 * ((extra * 7) % 5) / 4);
      const start = [14, 40, 24][extra % 3];
      strong.moveTo(ox + (lamp[0] + Math.cos(angle) * start) * s, oy + (lamp[1] + Math.sin(angle) * start) * s);
      strong.lineTo(ox + (lamp[0] + Math.cos(angle) * end) * s, oy + (lamp[1] + Math.sin(angle) * end) * s);
    }
    ctx.globalAlpha = lerp(0.62, 1, focus);
    ctx.lineWidth = lerp(0.75, s > 1.15 ? 1.2 : 1.05, focus);
    ctx.stroke(strong);
  }
  ctx.globalAlpha = 1;
}

/** The empty outline and the displaced light share a lens and the same aperture. */
export function drawChoice(ctx: CanvasRenderingContext2D, look: Look, lamp: Pt, aim: number, chosen: number): void {
  if (chosen <= 0.02) return;
  const [x, y] = onScreen(look, lamp);
  const { s, storm } = look;
  const point = (angle: number, distance: number): Pt => [x + s * Math.cos(angle) * distance, y + s * Math.sin(angle) * distance];
  const end = (angle: number): Pt => point(angle, lerp(16, reachOf(angle, FIELD, lamp), chosen));
  const upper = CHOICE + BEAM_HALF;
  const lower = CHOICE - BEAM_HALF;
  const head = clamp(s * 6, 5, 9);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = storm;
  ctx.strokeStyle = IVORY.line;
  ctx.lineWidth = 1;
  ctx.setLineDash([head * 0.72, head * 0.65]);
  ctx.beginPath();
  for (const side of [upper, lower]) {
    ctx.moveTo(...point(side, 16));
    ctx.lineTo(...end(side));
  }
  ctx.stroke();
  ctx.setLineDash([]);
  const [tx, ty] = end(CHOICE);
  ctx.beginPath();
  ctx.moveTo(...point(CHOICE, 16));
  ctx.lineTo(tx, ty);
  ctx.moveTo(tx + head, ty - head * 0.53);
  ctx.lineTo(tx, ty);
  ctx.lineTo(tx + head, ty + head * 0.53);
  ctx.lineWidth = 1.35;
  ctx.stroke();

  /* A short sweep around the lamp follows the deflection, clear of the vane. */
  const stop = aim - BEAM_HALF - 0.075;
  if (stop > upper + 0.3) {
    const radius = 44;
    const [ax, ay] = point(stop, radius);
    ctx.beginPath();
    ctx.arc(x, y, s * radius, upper + 0.09, stop);
    for (const turn of [-0.5, 0.5]) {
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax + Math.sin(stop + turn) * head, ay - Math.cos(stop + turn) * head);
    }
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = IVORY.line;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.restore();
}

/** Points along a line at equal distances, as small round dots. */
export function dots(path: Path2D, points: readonly Pt[], gap: number, r: number, from = 0, to = 1): void {
  let total = 0;
  for (let index = 1; index < points.length; index += 1) total += Math.hypot(points[index][0] - points[index - 1][0], points[index][1] - points[index - 1][1]);
  const count = Math.max(1, Math.round(total / gap));
  const pitch = total / count;
  let along = 0;
  let next = from * total;
  next = Math.ceil(next / pitch - 1e-6) * pitch;
  for (let index = 1; index < points.length; index += 1) {
    const [ax, ay] = points[index - 1];
    const [bx, by] = points[index];
    const span = Math.hypot(bx - ax, by - ay);
    while (next <= along + span + 1e-6 && next <= to * total + 1e-6) {
      const t = span ? (next - along) / span : 0;
      const [x, y] = [lerp(ax, bx, t), lerp(ay, by, t)];
      path.moveTo(x + r, y);
      path.arc(x, y, r, 0, TAU);
      next += pitch;
    }
    along += span;
  }
}

/** The edge of the field as a dotted gold line, and its breath outward. */
export function drawEdge(ctx: CanvasRenderingContext2D, look: Look, narrow: boolean, story: number, seconds: number): void {
  const { edge, widen, x, y, s } = look;
  if (edge <= 0.01) return;
  const screen = (points: readonly Pt[]): Pt[] => points.map(([px, py]) => [x + px * s, y + py * s] as Pt);
  const ring = (radius: number, gap: number, r: number, alpha: number): void => {
    const path = new Path2D();
    dots(path, screen(domeLine(radius)), gap, r);
    ctx.globalAlpha = alpha;
    ctx.fill(path);
  };
  ctx.fillStyle = GOLD.line;
  const grown = smooth(0.2, 1.3, story);
  ring(FIELD + 2, narrow ? 5 : 6.4, narrow ? 1.1 : 1.45, edge);
  if (widen > 0.01) {
    const breath = 1.6 * Math.sin(seconds * 1.1);
    const wide = narrow ? 1.5 : 1;
    ring(FIELD + 2 + (15 * wide + breath) * grown, narrow ? 6 : 8.6, narrow ? 0.9 : 1.1, edge * widen * 0.72 * grown);
    ring(FIELD + 2 + (32 * wide + breath * 1.7) * grown, narrow ? 7.5 : 11, narrow ? 0.75 : 0.9, edge * widen * 0.46 * grown);
    /* small arrows lead outward */
    ctx.strokeStyle = GOLD.line;
    ctx.lineWidth = narrow ? 1.1 : 1.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = edge * widen * grown;
    ctx.beginPath();
    for (const angle of [-2.72, -2.2, -0.94, -0.42]) {
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const at = (r: number): Pt => [x + cos * r * s, y + (ROCK_Y + sin * r) * s];
      const [ax, ay] = at(FIELD + 8);
      const [bx, by] = at(FIELD + 8 + (34 * wide + breath * 1.7) * grown);
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      for (const turn of [2.6, -2.6]) {
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(angle + turn) * (narrow ? 5 : 7), by + Math.sin(angle + turn) * (narrow ? 5 : 7));
      }
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/* ---------- the night ---------- */

const sky = chance(6);
const STARS = Array.from({ length: 120 }, () => ({ x: sky(), y: sky() ** 1.25, r: 0.5 + 0.75 * sky() ** 3, cross: sky() > 0.82 }));
const RULES = Array.from({ length: 40 }, (_, index) => ({ row: index, cuts: Array.from({ length: 7 }, () => [sky(), 0.05 + 0.16 * sky()] as const) }));

/** Stars and the fine rules of the night, only where the lamp does not reach. No star stands beside a word like a comma. */
export function drawNight(ctx: CanvasRenderingContext2D, frame: Frame, look: Look, radius: number, words: readonly Box[]): void {
  const { width } = frame;
  const { x, y, s, stars } = look;
  const floor = y + HORIZON * s;
  if (stars <= 0.01 || floor < 4) return;
  const middle = y + ROCK_Y * s;
  const free = (px: number, py: number, pad: number): boolean => Math.hypot(px - x, py - middle) > radius * s + pad;
  /* the rules lie close together high above and lose themselves toward the horizon */
  const rules = new Path2D();
  const gap = frame.narrow ? 5 : 6.5;
  const rows = Math.min(RULES.length, Math.floor((floor * 0.62) / gap));
  for (const { row, cuts } of RULES.slice(0, rows)) {
    const py = 3 + row * gap;
    const share = 1 - row / rows;
    for (const [at, long] of cuts) {
      const from = at * width * 1.15 - width * 0.1;
      const to = from + long * width * (0.35 + 0.9 * share);
      let open = false;
      for (let px = from; px <= to; px += 9) {
        const here = free(px, py, 16);
        const wave = py + 0.7 * Math.sin(px / 60 + row);
        if (!here) open = false;
        else if (open) rules.lineTo(px, wave);
        else {
          rules.moveTo(px, wave);
          open = true;
        }
      }
    }
  }
  ctx.strokeStyle = DEEP.dim;
  ctx.lineWidth = 0.8;
  ctx.lineCap = 'round';
  ctx.globalAlpha = stars * 0.9;
  ctx.stroke(rules);
  const small = new Path2D();
  for (const star of STARS) {
    const px = star.x * width;
    const py = star.y * (floor - 8);
    if (!free(px, py, 12) || words.some(({ x0, y0, x1, y1 }) => px > x0 - 9 && px < x1 + 9 && py > y0 - 6 && py < y1 + 6)) continue;
    if (star.cross && star.r > 0.5) {
      const r = star.r * 2.6;
      small.moveTo(px - r, py);
      small.lineTo(px, py - 0.5);
      small.lineTo(px + r, py);
      small.lineTo(px, py + 0.5);
      small.closePath();
      small.moveTo(px, py - r);
      small.lineTo(px + 0.5, py);
      small.lineTo(px, py + r);
      small.lineTo(px - 0.5, py);
      small.closePath();
    } else {
      small.moveTo(px + star.r, py);
      small.arc(px, py, star.r, 0, TAU);
    }
  }
  ctx.globalAlpha = stars;
  ctx.fillStyle = GRAY.line;
  ctx.fill(small);
  ctx.globalAlpha = 1;
}

/** A fine line that ties a thing in the light to the lamp; it is drawn from the lamp outward. */
export function drawTie(ctx: CanvasRenderingContext2D, from: Pt, to: Pt, shown: number, alpha: number, width: number, bend?: Pt): void {
  if (shown <= 0.01 || alpha <= 0.01) return;
  const sag = 0.05 * Math.hypot(to[0] - from[0], to[1] - from[1]);
  const middle: Pt = bend ?? [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + sag];
  const at = (t: number): Pt => [(1 - t) ** 2 * from[0] + 2 * t * (1 - t) * middle[0] + t * t * to[0], (1 - t) ** 2 * from[1] + 2 * t * (1 - t) * middle[1] + t * t * to[1]];
  const draw = (): void => {
    ctx.beginPath();
    ctx.moveTo(...from);
    for (let part = 1; part <= 24; part += 1) ctx.lineTo(...at((part / 24) * clamp(shown)));
    ctx.stroke();
  };
  ctx.lineCap = 'round';
  ctx.globalAlpha = alpha;
  /* a narrow black border lifts the line off the light behind it */
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = width + 3.2;
  draw();
  ctx.strokeStyle = GOLD.line;
  ctx.lineWidth = width;
  draw();
  if (shown >= 0.99) {
    ctx.fillStyle = GOLD.line;
    ctx.beginPath();
    ctx.arc(to[0], to[1], width * 1.7, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
