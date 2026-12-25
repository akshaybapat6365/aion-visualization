/*
 * Lays the ready drawings into the picture for one moment, from the back to the
 * front, and draws what changes with every moment: the stream, the rays, the
 * tangle and the dotted lines.
 */

import { POST } from './balance';
import { ORB } from './cast';
import { CAVE, DISC, HEIGHTS, LOW, NAMES, PIECES, SEATS, STONE, TWIN, balanceOf, borderTop, borderX, flightAt, flightsOf, giantOf, heightOf, landed, mandalaOf, medalsOf, nearest, neighbourAt, onBeam, openOf, presence, puffOf, rigOf, scaleOf, seedsOf, shellOffset, shellRadius, skyAt, skyOf, streamOf, streamWidth, sunAngle, sunSize, tagAt, twinOf, weightOf } from './compose';
import type { Frame, Look, Moment, Rig } from './compose';
import { TAU, chance, clamp, curve, lerp, resample, smooth } from './engrave';
import type { Pt } from './engrave';
import { PARTS } from './mandala';
import type { Thread } from './mandala';
import { MEDALS } from './signs';


export interface Placing {
  alpha?: number;
  scale?: number;
  turn?: number;
}

export interface Brush {
  ctx: CanvasRenderingContext2D;
  /** Puts a ready drawing into the picture. */
  put(name: string, x: number, y: number, placing?: Placing): void;
}

const GOLD_LINE = 'rgb(218,181,62)';
const GOLD_SOFT = 'rgb(178,147,54)';
const IVORY_LINE = 'rgb(214,208,196)';
const GRAY_LINE = 'rgb(142,137,127)';
const DARK_LINE = 'rgb(104,100,92)';

/** What is only drawn once its own step has nearly taken over. */
const arrived = (share: number): number => smooth(0.42, 0.9, share);

function dots(ctx: CanvasRenderingContext2D, points: readonly Pt[], gap: number, r: number, color: string, shift = 0): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  let rest = gap * (1 - (((shift % 1) + 1) % 1));
  for (let index = 1; index < points.length; index += 1) {
    const [x0, y0] = points[index - 1];
    const [x1, y1] = points[index];
    const long = Math.hypot(x1 - x0, y1 - y0);
    while (rest <= long) {
      const x = lerp(x0, x1, rest / long);
      const y = lerp(y0, y1, rest / long);
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, TAU);
      rest += gap;
    }
    rest -= long;
  }
  ctx.fill();
}

/* ---------- step 3 ---------- */

interface Flow {
  line: Pt[];
  side: Pt[];
  /** The circle in the stone, from which the stream unwinds. */
  source: { x: number; y: number; r: number };
}

/** Part of the stream that still belongs to the circle. */
const SOURCE = 0.1;

function flowOf(frame: Frame, rig: Rig): Flow {
  const line = resample(curve(streamOf(frame, rig), false, 9), 150);
  const side = line.map((_, index) => {
    const [x0, y0] = line[Math.max(0, index - 1)];
    const [x1, y1] = line[Math.min(line.length - 1, index + 1)];
    const long = Math.hypot(x1 - x0, y1 - y0) || 1;
    return [-(y1 - y0) / long, (x1 - x0) / long] as Pt;
  });
  return { line, side, source: { x: rig.right.x, y: rig.right.y - 101 * rig.q, r: 0.555 * STONE * rig.q } };
}

function paintStream(ctx: CanvasRenderingContext2D, frame: Frame, { line, side, source }: Flow, from: number, to: number, shown: number, seconds: number, alpha: number, unit = frame.k): void {
  const last = line.length - 1;
  const first = Math.round(from * last);
  const end = Math.round(Math.min(to, shown) * last);
  if (end - first < 2 || alpha <= 0.01) return;
  const { narrow, weight } = frame;
  const k = unit;
  const at = (index: number, v: number): Pt => {
    const t = index / last;
    const swell = 1 + 0.1 * Math.sin(t * 31 - seconds * 2.2 + v) + 0.06 * Math.sin(t * 67 - seconds * 3.1);
    const wide = streamWidth(t) * swell * (narrow ? 1.25 : 1) * k * (1 - 0.75 * smooth(0.93, 1, t)) * v;
    const x = line[index][0] + side[index][0] * wide;
    const y = line[index][1] + side[index][1] * wide;
    if (t >= SOURCE) return [x, y];
    const u = t / SOURCE;
    const angle = lerp(2.44 + 1.35 * v, 2.44, smooth(0, 1, u));
    const free = smooth(0.25, 1, u);
    return [lerp(source.x + Math.cos(angle) * source.r, x, free), lerp(source.y + Math.sin(angle) * source.r, y, free)];
  };
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.fillStyle = '#000';
  ctx.beginPath();
  /* the source: the strands come out of the stone one by one */
  const begin = Math.max(first, Math.round(SOURCE * 0.8 * last));
  for (let index = begin; index <= end; index += 1) ctx.lineTo(...at(index, 1.25));
  for (let index = end; index >= begin; index -= 1) ctx.lineTo(...at(index, -1.25));
  ctx.fill();
  const strands = narrow ? 5 : 9;
  for (let strand = 0; strand < strands; strand += 1) {
    const v = -1 + (2 * strand) / (strands - 1);
    const outer = strand === 0 || strand === strands - 1;
    ctx.strokeStyle = outer || strand % 2 === 0 ? GOLD_LINE : GOLD_SOFT;
    ctx.lineWidth = weight * (outer ? 1.9 : 1);
    ctx.beginPath();
    let pen = false;
    for (let index = first; index <= end; index += 1) {
      const t = index / last;
      const wave = 0.1 * Math.sin(t * 26 - seconds * 2.6 + strand);
      const shows = t < SOURCE || (outer && Math.sin(t * 43 - seconds * 2 + strand) > -0.9) || Math.sin(t * (30 + strand * 3.1) - seconds * (3.4 + 0.3 * strand) + strand * 2.3) > -0.62;
      if (!shows) {
        pen = false;
        continue;
      }
      const [x, y] = at(index, outer ? v : v + wave);
      if (pen) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
      pen = true;
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** The point stops at the fork, short of the man's shoes. */
function paintTip(ctx: CanvasRenderingContext2D, frame: Frame, { line }: Flow, alpha: number): void {
  if (alpha <= 0.01) return;
  const { k, narrow, weight } = frame;
  const [x1, y1] = line[line.length - 1];
  const [x0, y0] = line[line.length - 6];
  const angle = Math.atan2(y1 - y0, x1 - x0);
  const long = (narrow ? 24 : 21) * k;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x1, y1);
  ctx.rotate(angle);
  ctx.fillStyle = '#000';
  ctx.strokeStyle = GOLD_LINE;
  ctx.lineWidth = weight * 1.9;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(long, 0);
  ctx.quadraticCurveTo(long * 0.2, -long * 0.28, -long * 0.34, -long * 0.61);
  ctx.quadraticCurveTo(-long * 0.05, 0, -long * 0.34, long * 0.61);
  ctx.quadraticCurveTo(long * 0.2, long * 0.28, long, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = weight * 0.9;
  ctx.beginPath();
  for (const v of [-0.34, 0, 0.34]) {
    ctx.moveTo(long * (0.72 - Math.abs(v)), v * long * 0.3);
    ctx.lineTo(-long * 0.02, v * long * 0.9);
  }
  ctx.stroke();
  ctx.restore();
}

/* ---------- step 4 ---------- */

const RAYS = (() => {
  const random = chance(12);
  return Array.from({ length: 76 }, (_, index) => ({ angle: ((index + 0.5 * random()) / 76) * TAU, from: lerp(2.3, 3.3, random()), long: lerp(0.35, 1, random()), gap: random() }));
})();

const KING = [[0, 0.215], [0.06, 0.21], [0.14, 0.14], [0.18, 0.158], [0.42, 0.14], [0.56, 0.205], [0.68, 0.17], [0.765, 0.09], [0.8, 0.055], [0.88, 0.055], [0.91, 0.075]] as const;

function paintSky(brush: Brush, frame: Frame, look: Look, night: number, seconds: number, alpha: number): void {
  const { ctx, put } = brush;
  const sky = skyOf(frame);
  const angle = sunAngle(night);
  const r = sunSize(frame);
  const lift = (1 - alpha) * 0.3 * frame.height;
  const sunPlace = skyAt(sky, angle);
  const moonPlace = skyAt(sky, angle + Math.PI);
  const day = smooth(-0.15, 0.75, Math.sin(angle));
  const dark = smooth(-0.15, 0.75, -Math.sin(angle));
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.beginPath();
  ctx.rect(0, 0, frame.width, look.horizon + 1);
  ctx.clip();
  if (dark > 0.02) put('stars', 0, 0, { alpha: dark });
  if (day > 0.02) {
    const [x, y] = [sunPlace[0], sunPlace[1] + lift];
    ctx.save();
    ctx.globalAlpha *= day;
    ctx.strokeStyle = GRAY_LINE;
    ctx.lineWidth = frame.weight * 0.8;
    ctx.beginPath();
    for (const ray of RAYS) {
      const c = Math.cos(ray.angle);
      const s = Math.sin(ray.angle);
      const far = frame.width * 0.62 * ray.long;
      const middle = lerp(ray.from * r, far, 0.3 + 0.4 * ray.gap);
      /* no ray runs into the word beside the sun */
      const start = c > 0.97 && !frame.plain ? 2.1 * r + 5 + frame.size * 2.6 : ray.from * r;
      for (const [a, b] of [[start, middle - 4], [Math.max(start, middle + 4), far]]) {
        if (b <= a) continue;
        ctx.moveTo(x + c * a, y + s * a);
        ctx.lineTo(x + c * b, y + s * b);
      }
    }
    ctx.stroke();
    ctx.restore();
  }
  /* the way on which the visitor pulls the light down, a trail of dots ahead of it */
  const trail = (start: number, way: number, share: number): void => {
    if (share <= 0.02 || frame.plain) return;
    const begin = start + way * (2.5 * r) / Math.hypot(sky.rx * Math.sin(start), sky.ry * Math.cos(start));
    const points = Array.from({ length: 24 }, (_, index) => skyAt(sky, lerp(begin, way < 0 ? 0 : Math.PI, index / 23)));
    ctx.save();
    ctx.globalAlpha *= share;
    dots(ctx, points, frame.narrow ? 7 : 10, frame.narrow ? 0.9 : 1.25, GOLD_LINE, seconds * 0.9);
    ctx.restore();
  };
  trail(angle, -1, smooth(0.15, 0.6, Math.sin(angle)));
  trail(angle + Math.PI, 1, smooth(0.15, 0.6, -Math.sin(angle)));
  put('sun', sunPlace[0], sunPlace[1] + lift, { turn: 0.06 * Math.sin(seconds * 0.5) });
  put('moon', moonPlace[0], moonPlace[1] + lift);
  ctx.restore();
}

function paintPieces(brush: Brush, frame: Frame, rig: Rig, night: number, seconds: number, share: number): void {
  const { ctx, put } = brush;
  const { k, weight } = frame;
  const alpha = smooth(0.4, 0.7, share);
  if (alpha <= 0.01) return;
  const grown = smooth(0.4, 1, share);
  const dash = (seat: number, points: (h: number) => Pt[], much: number, closed: boolean): void => {
    if (much <= 0.02) return;
    ctx.save();
    ctx.globalAlpha *= alpha * much * 0.95;
    ctx.translate(...onBeam(rig, seat));
    ctx.rotate(rig.tilt);
    /* The drawing stops just above the beam, leaving its top edge intact. */
    ctx.beginPath();
    ctx.rect(-frame.width / 2, -frame.height, frame.width, frame.height - 2 * weight);
    ctx.clip();
    ctx.beginPath();
    for (const [x, y] of points(HEIGHTS[3] * k * grown)) ctx.lineTo(x, y);
    if (closed) {
      ctx.closePath();
      ctx.fillStyle = '#000';
      ctx.fill();
    }
    /* A little clear sky separates the dotted trail from the dashed silhouette. */
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 9 * weight;
    ctx.stroke();
    ctx.strokeStyle = IVORY_LINE;
    ctx.lineWidth = weight * 1.25;
    ctx.setLineDash(frame.narrow ? [3.6, 2.9] : [5.5, 4.6]);
    ctx.stroke();
    ctx.restore();
  };
  /* the place that the stone will fill by night is kept free of rays */
  if (night < 0.3) {
    const [gx, gy] = onBeam(rig, SEATS[3], -ORB.y * HEIGHTS[3] * k * grown);
    ctx.save();
    ctx.globalAlpha *= alpha * (1 - smooth(0, 0.3, night));
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(gx, gy, ORB.r * HEIGHTS[3] * k * grown, 0, TAU);
    ctx.fill();
    put('fissures', gx, gy, { scale: grown, turn: rig.tilt, alpha: 0.83 });
    ctx.restore();
  }
  dash(SEATS[3], (h) => Array.from({ length: 60 }, (_, index) => {
    const angle = Math.PI / 2 + 0.3 + (index / 59) * (TAU - 0.6);
    return [Math.cos(angle) * ORB.r * h, ORB.y * h + Math.sin(angle) * ORB.r * h] as Pt;
  }), 1 - smooth(0, 0.3, night), false);
  dash(SEATS[0], (h) => {
    const right = curve(KING.map(([y, x]) => [x * h, -y * h] as Pt), false, 5);
    const crown = [[0.096, 1], [0.05, 0.96], [0, 1.025], [-0.05, 0.96], [-0.096, 1]];
    return [...right, ...crown.map(([x, y]) => [x * h, -y * h] as Pt), ...right.map(([x, y]) => [-x, y] as Pt).reverse()];
  }, smooth(0.7, 1, night), true);
  PIECES.forEach((piece, index) => {
    const heavy = weightOf(index, night);
    const h = heightOf(heavy) * grown;
    const low = clamp(Math.floor(heavy), 1, 3);
    const rest = heavy - low;
    const [x, y] = onBeam(rig, SEATS[index], -1.5 * k);
    const turn = rig.tilt;
    if (rest < 0.98) put(`${piece} ${low}`, x, y, { alpha, turn, scale: h / HEIGHTS[low - 1] });
    if (rest > 0.02) put(`${piece} ${low + 1}`, x, y, { alpha: alpha * rest, turn, scale: h / HEIGHTS[low] });
    if (piece === 'king' || piece === 'orb') {
      const gold = smooth(3.05, 3.7, heavy);
      if (gold > 0.01) put(`${piece} 4 gold`, x, y, { alpha: alpha * gold, turn, scale: h / HEIGHTS[3] });
    }
  });
  const guests = smooth(0.74, 1, night) * alpha;
  if (guests > 0.01) {
    const [cx, cy] = onBeam(rig, SEATS[3] - 70, -2 * k);
    put('cat', cx, cy, { alpha: guests, turn: rig.tilt, scale: lerp(0.8, 1, guests) * (1 + 0.012 * Math.sin(seconds * 1.6)) });
    const [sx, sy] = onBeam(rig, SEATS[3] + 50, (frame.narrow ? 10 : 9) * k);
    put('pebble', sx, sy, { alpha: guests, turn: rig.tilt });
  }
}

/* ---------- step 5 ---------- */

function paintTangle(ctx: CanvasRenderingContext2D, frame: Frame, threads: readonly Thread[], order: number, seconds: number, alpha: number): void {
  if (alpha <= 0.01) return;
  const { x: cx, y: cy, r } = mandalaOf(frame);
  const wide = 0.16 * r * (1 - order);
  const stir = (frame.narrow ? 1.5 : 2.6) * order;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.lineJoin = 'round';
  for (const group of [0, 1]) {
    ctx.strokeStyle = group ? GRAY_LINE : DARK_LINE;
    ctx.lineWidth = frame.weight * (group ? 0.95 : 0.85);
    ctx.beginPath();
    for (let index = group; index < threads.length; index += 2) {
      const { points, shown, loose, phase } = threads[index];
      let pen = false;
      let px = 0;
      let py = 0;
      for (let part = 0; part < points.length; part += 1) {
        if (!shown[part]) {
          pen = false;
          continue;
        }
        const wild = loose[part];
        const calm = 1 - wild;
        const a = part * 0.21 + phase;
        const x = cx + points[part][0] + wild * stir * Math.sin(seconds * 0.8 + a) + calm * wide * Math.cos(part * 0.45 + phase * 3);
        const y = cy + points[part][1] + wild * stir * Math.cos(seconds * 0.7 + a * 1.2) + calm * wide * Math.sin(part * 0.39 + phase * 5);
        if (pen) ctx.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
        else ctx.moveTo(x, y);
        pen = true;
        px = x;
        py = y;
      }
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** Beside the words 'first a point': the point, a ring round it, a ring with a cross. */
function paintSeeds(ctx: CanvasRenderingContext2D, frame: Frame, story: number, alpha: number): void {
  if (alpha <= 0.01) return;
  const { weight, narrow } = frame;
  ctx.save();
  ctx.fillStyle = GOLD_LINE;
  ctx.strokeStyle = GOLD_LINE;
  seedsOf(frame).forEach(({ x, y, r }, index) => {
    ctx.globalAlpha = alpha * smooth(0.5 + index * 0.25, 0.9 + index * 0.25, story);
    ctx.beginPath();
    ctx.arc(x, y, narrow ? 2 : 2.9, 0, TAU);
    ctx.fill();
    if (!index) return;
    ctx.lineWidth = weight * 1.4;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    if (index > 1) {
      for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
        ctx.moveTo(x + dx * r * 0.3, y + dy * r * 0.3);
        ctx.lineTo(x + dx * r, y + dy * r);
      }
    }
    ctx.stroke();
  });
  ctx.restore();
}

/* ---------- the whole picture ---------- */

export function paintScene(brush: Brush, frame: Frame, look: Look, moment: Moment, threads: readonly Thread[], tagWidths: readonly number[]): void {
  const { ctx, put } = brush;
  const { k, narrow, weight, height } = frame;
  const { story, seconds, night } = moment;
  const [a0, a1, a2, a3, a4, a5] = presence(look);
  const rig = rigOf(frame, look, moment);
  const { q } = rig;
  const size = nearest(look.size);
  const grown = look.size / size;
  const great = (1 - smooth(0.08, 0.4, a1)) * (1 - smooth(0.1, 0.5, a4));

  if (a4 > 0.02 && !frame.plain) paintSeeds(ctx, frame, story[4], arrived(a4));
  if (a4 > 0.02) paintTangle(ctx, frame, threads, openOf(4, story[4]), seconds, arrived(a4));
  if (a3 > 0.02) paintSky(brush, frame, look, night, seconds, smooth(0.3, 0.95, a3));
  if (look.land > 0.02) put('land', 0, look.horizon, { alpha: look.land });

  /* step 1: the border and the people from whom he takes the masks back */
  const crowd = arrived(a0);
  if (crowd > 0.01) {
    for (const index of [1, 0, 2]) {
      const { x: nx, y: ny } = neighbourAt(frame, look, index);
      put(`neighbour ${index}`, nx, ny, { alpha: crowd });
    }
  }

  const flow = a2 > 0.02 ? flowOf(frame, rig) : null;
  const run = smooth(0.35, 1.45, story[2]);
  const wet = arrived(a2);
  if (flow) paintStream(ctx, frame, flow, 0.24, 0.72, run, seconds, wet, q);

  if (great > 0.01) {
    const alpha = great;
    put(`column ${size}`, rig.x, rig.y + POST * q, { alpha, scale: grown });
    put(`beam ${size}`, rig.x, rig.y, { alpha, scale: grown, turn: rig.tilt });
    for (const pan of [rig.left, rig.right]) put(`back ${size}`, ...pan.hook, { alpha, scale: grown });

    /* left: the conscious world */
    const home = alpha * (1 - smooth(0.1, 0.45, a3)) * (1 - smooth(0.2, 0.5, a5));
    const { x: lx, y: ly } = rig.left;
    if (home > 0.01) {
      const there = home * (1 - arrived(a2));
      put('slice', lx, ly, { alpha: home, scale: look.size });
      put('tree', lx + 62 * q, ly - 19 * q, { alpha: there, scale: look.size });
      put('house', lx - 58 * q, ly - 16 * q, { alpha: there, scale: look.size });
      if (flow) {
        put('fork', lx, ly, { alpha: home * wet, scale: look.size });
        put('signpost', lx + 34 * q, ly - 37 * q, { alpha: home * wet, scale: look.size });
        paintStream(ctx, frame, flow, 0.68, 1, run, seconds, wet * home, q);
        paintTip(ctx, frame, flow, wet * home * smooth(0.9, 1, run));
        put('walker', lx - 26 * q, ly - 10 * q, { alpha: home * wet, scale: look.size });
      }
      const man = home * (1 - smooth(0.1, 0.55, a2));
      if (man > 0.01) {
        const puff = puffOf(story[0]);
        ctx.save();
        ctx.globalAlpha *= man * smooth(0.3, 1, puff);
        ctx.strokeStyle = IVORY_LINE;
        ctx.lineWidth = weight * 0.8;
        ctx.beginPath();
        for (let row = -2; row <= 2; row += 1) {
          const half = 30 * q * Math.sqrt(1 - (row / 3) ** 2);
          ctx.moveTo(lx + 4 * q - half, ly - (7 - row * 1.9) * q);
          ctx.lineTo(lx + 4 * q + half, ly - (7 - row * 1.9) * q);
        }
        ctx.stroke();
        ctx.restore();
        const stage = puff * 4;
        const low = Math.min(3, Math.floor(stage));
        const rest = stage - low;
        const jolt = 1 + 0.05 * Math.sin(Math.PI * rest);
        const y = ly - 9 * q;
        /* the chain at the back does not show between his legs */
        ctx.save();
        ctx.globalAlpha *= man;
        ctx.fillStyle = '#000';
        ctx.fillRect(lx - 6 * q, y - 46 * q, 16 * q, 44 * q);
        ctx.restore();
        if (rest < 0.98) put(`man ${low}`, lx + 2 * q, y, { alpha: man, scale: look.size * jolt });
        if (rest > 0.02) put(`man ${low + 1}`, lx + 2 * q, y, { alpha: man * rest, scale: look.size * jolt });
      }
    }

    /* right: the self, closed */
    const closed = alpha * (1 - smooth(0.25, 0.6, a3)) * (1 - smooth(0.2, 0.5, a5));
    if (closed > 0.01) {
      const [ox, oy] = onBeam(rig, SEATS[3], -ORB.y * heightOf(weightOf(3, night)) * k);
      const move = smooth(0, 0.6, a3);
      const r = lerp(look.size, (ORB.r * heightOf(weightOf(3, night))) / STONE, move);
      put('stone', lerp(rig.right.x, ox, move), lerp(rig.right.y - 101 * q, oy, move), { alpha: closed, scale: r });
      if (flow) {
        /* the stream springs from the circle in the stone */
        ctx.save();
        ctx.globalAlpha *= wet * alpha;
        ctx.strokeStyle = GOLD_LINE;
        ctx.lineWidth = weight * 1.5;
        ctx.beginPath();
        ctx.ellipse(rig.right.x, rig.right.y - 101 * q, 0.56 * STONE * q, 0.545 * STONE * q, 0, 0, TAU);
        ctx.stroke();
        ctx.restore();
        paintStream(ctx, frame, flow, 0, 0.26, run, seconds, wet * alpha, q);
      }
    }

    /* step 6: a paper with a word on the left */
    const word = smooth(0.45, 0.85, a5);
    if (word > 0.01) put('tag', lx, tagTop(rig, story[5]), { alpha: word, scale: look.size / LOW, turn: -0.06 + 0.012 * Math.sin(seconds * 1.3) });
  }

  if (a5 > 0.02 || a4 > 0.02) paintWhole(brush, frame, look, moment, rig);

  if (great > 0.01) {
    for (const pan of [rig.left, rig.right]) put(`front ${size}`, ...pan.hook, { alpha: great, scale: grown });
    if (crowd > 0.01) {
      const x = borderX(rig);
      ctx.save();
      ctx.globalAlpha *= crowd;
      dots(ctx, [[x, borderTop(rig, puffOf(story[0]))], [x, rig.left.y - 8 * q]], narrow ? 5 : 8, narrow ? 1.25 : 1.9, '#f4ce52');
      ctx.restore();
      for (const flight of flightsOf(story[0])) {
        const [x, y] = flightAt(frame, look, rig, flight);
        const near = smooth(0, 0.16, flight.t) * (1 - 0.7 * smooth(0.9, 1.02, flight.t));
        put(`mask ${flight.mood}`, x, y + 2.4 * k * Math.sin(seconds * 1.2 + flight.t * 9), { alpha: crowd * smooth(0, 0.05, flight.t) * (1 - smooth(0.96, 1.02, flight.t)), scale: lerp(0.45, 1, near), turn: 0.1 * Math.sin(flight.t * 7 + seconds * 0.7) + 0.12 * (flight.t - 0.5) });
      }
      const { face } = neighbourAt(frame, look, 2);
      put('mask charm', face[0], face[1], { alpha: crowd, scale: narrow ? 0.54 : 0.6 });
    }
  }

  if (a1 > 0.02) paintErrors(brush, frame, look, a1, seconds);
  if (a3 > 0.02) paintPieces(brush, frame, rig, night, seconds, a3);

  /* a plate has no names, so it has no empty papers for them either */
  if (flow && !frame.plain) {
    NAMES.forEach((_, index) => {
      const { x, y, h, peg } = tagAt(frame, rig, index, tagWidths[index]);
      const shown = wet * smooth(0.75, 1.15, story[2] - index * 0.12);
      if (shown <= 0.01) return;
      ctx.save();
      ctx.globalAlpha *= shown;
      ctx.strokeStyle = IVORY_LINE;
      ctx.lineWidth = weight * 1.1;
      ctx.beginPath();
      ctx.moveTo(...peg);
      ctx.quadraticCurveTo(peg[0] + (index ? 5 : -5) * k, (peg[1] + y) / 2, tagHole(x, tagWidths[index] + (narrow ? 14 : 24), h, index), y);
      ctx.stroke();
      ctx.restore();
      put(`name ${index}`, x, y, { alpha: shown });
    });
  }

  if (a5 > 0.02) {
    medalsOf(frame).forEach(({ x, y }, index) => {
      const shown = smooth(0.5 + index * 0.08, 0.84 + index * 0.08, a5);
      put(`medal ${MEDALS[index]}`, x, y + (1 - shown) * 0.05 * height, { alpha: shown });
    });
  }
}

/** Place of the hole in a paper tag. */
function tagHole(x: number, w: number, h: number, index: number): number {
  const way = index ? 1 : -1;
  return x - way * (-w / 2 + Math.min(h * 0.32, 9) * 0.75);
}

/** Height of the middle of the paper that lies on the left pan. */
export const tagTop = (rig: Rig, story: number): number => rig.left.y - 27 * rig.q - (1 - smooth(0.55, 1.0, story)) * 70 * rig.q;

/** The stone opens, the point grows into the mandala, and the mandala becomes the heavy disc. */
function paintWhole(brush: Brush, frame: Frame, look: Look, { story, night }: Moment, rig: Rig): void {
  const { put } = brush;
  const { k } = frame;
  const { a4, a5 } = look;
  const ring = mandalaOf(frame);
  const r = DISC * LOW * k;
  const drop = landed(story[5]);
  const pan: Pt = [rig.right.x, rig.right.y - 0.99 * r * (look.size / LOW) - (1 - drop) * 64 * k];
  if (a4 > 0.001) {
    const move = smooth(0, 0.85, a5);
    const x = lerp(ring.x, pan[0], move);
    const y = lerp(ring.y, pan[1], move);
    const share = lerp(1, r / ring.r, move);
    const alpha = a5 > 0.001 ? 1 - smooth(0.55, 0.85, a5) : smooth(0.25, 0.7, a4);
    /* the two halves of the stone move apart */
    const shell = smooth(0.1, 0.45, a4) * (1 - smooth(0, 0.42, a5));
    if (shell > 0.01) {
      const from = onBeam(rig, SEATS[3], -ORB.y * heightOf(weightOf(3, night)) * k);
      const come = smooth(0, 0.6, a4);
      const wide = lerp(ORB.r * heightOf(weightOf(3, night)) * k / shellRadius(frame, ring), 1, come);
      const apart = smooth(0.35, 1.0, story[4]);
      for (const way of [-1, 1]) {
        put(`shell ${way}`, lerp(from[0], ring.x, come) + way * apart * shellOffset(frame, ring), lerp(from[1], ring.y, come), { alpha: shell, scale: wide, turn: way * apart * 0.1 });
      }
    }
    for (const part of [...PARTS].reverse()) {
      const open = openOf(PARTS.indexOf(part), story[4]);
      if (open > 0.01) put(`mandala ${part}`, x, y, { alpha: alpha * smooth(0, 0.4, open), scale: share * lerp(0.25, 1, open), turn: (1 - open) * -0.7 });
    }
    put('seed', x, y, { alpha, scale: share * (1 + 1.4 * smooth(0.1, 0.4, story[4]) * (1 - smooth(0.4, 0.9, story[4]))) });
  }
  const heavy = smooth(0.5, 0.8, a5);
  if (heavy > 0.01) put('disc', pan[0], pan[1], { alpha: heavy, scale: look.size / LOW });
}

/** Two small pairs side by side, each with one side that has swallowed the other, and a level one between them. */
function paintErrors(brush: Brush, frame: Frame, look: Look, share: number, seconds: number): void {
  const { ctx, put } = brush;
  const { k, narrow, weight } = frame;
  const alpha = smooth(0.06, 0.34, share);
  const inside = smooth(0.45, 0.92, share);
  const grown = lerp(0.6, 1, inside);
  for (const way of [-1, 1] as const) {
    const { rig, k: unit } = twinOf(frame, look, way, clamp(share * 1.02), 0.005 * Math.sin(seconds * 1.1 + way));
    const scale = unit / (TWIN * k);
    const foot = rig.y + POST * unit;
    put('twin column', rig.x, foot, { alpha, scale });
    put('twin beam', rig.x, rig.y, { alpha, scale, turn: rig.tilt });
    const heavy = way < 0 ? rig.left : rig.right;
    const light = way < 0 ? rig.right : rig.left;
    put(way < 0 ? 'twin back' : 'twin bare', ...heavy.hook, { alpha, scale });
    put('twin bare', ...light.hook, { alpha, scale });
    if (way > 0) {
      const { x, y } = heavy;
      const feet = y - 1 * k;
      put('giant', x, feet, { alpha: inside, scale: grown });
      const { belly } = giantOf(frame);
      put('ball', x + belly.x * grown, feet + belly.y * grown, { alpha: inside, scale: grown, turn: 0.05 * Math.sin(seconds * 0.8) });
    } else {
      const { x, y } = heavy;
      put('cave', x, y - 0.9 * CAVE * k * grown, { alpha: inside, scale: grown });
      const { x: ix, y: iy } = light;
      put('empty slice', ix, iy, { alpha: inside });
      put('empty tree', ix + 20 * k, iy - 10 * k, { alpha: inside, scale: grown });
      put('empty house', ix - 14 * k, iy - 7 * k, { alpha: inside, scale: grown });
    }
    for (const pan of [rig.left, rig.right]) put('twin front', ...pan.hook, { alpha, scale });
    /* A fine cord from the eye of the hook to the knob of the brass weight. */
    const base = light.y - (way < 0 ? 69 : 33) * k;
    ctx.save();
    ctx.globalAlpha *= inside;
    ctx.strokeStyle = GOLD_LINE;
    ctx.lineWidth = weight * 1.35;
    ctx.beginPath();
    ctx.moveTo(light.x, light.hook[1] + 5 * k);
    ctx.lineTo(light.x, base - 40 * k);
    ctx.stroke();
    ctx.restore();
    put('weight', light.x, base, { alpha: inside });
  }
  const level = balanceOf(frame);
  const middle = smooth(0.55, 0.98, share);
  put('balance column', level.x, level.y + POST * scaleOf(frame) * k, { alpha: middle });
  put('balance beam', level.x, level.y, { alpha: middle, turn: 0.008 * Math.sin(seconds * 0.9) });
  for (const pan of [level.left, level.right]) put('balance back', ...pan.hook, { alpha: middle });
  put('balance man', level.left.x, level.left.y - 0.5 * k, { alpha: middle });
  put('balance stone', level.right.x, level.right.y - (narrow ? 20 : 25.5) * k, { alpha: middle });
  for (const pan of [level.left, level.right]) put('balance front', ...pan.hook, { alpha: middle });
}


