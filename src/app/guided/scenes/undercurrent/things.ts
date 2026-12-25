/* The river, the dark water, the gold band and the three gold shapes that close the gap in the ladder. */

import { Body, Plate, TAU, chance, clamp, curve, dense, ellipse, lerp, mixPt, profile } from './engrave';
import type { Pt } from './engrave';
import { RIVER } from './land';
import type { Frame } from './land';

/* ---------- the gold river ---------- */

export interface River {
  start: number;
  end: number;
  /** Length of the round beginning. */
  pool: number;
  top: (x: number) => number;
  bed: (x: number) => number;
  fall: Body;
}

/** From the pool under the rock to the right edge, seen from the side: the open water above, the bed below. */
export function riverOf(frame: Frame): River {
  const { width: w, height: h, k } = frame;
  const x0 = 0.135 * w;
  const y0 = RIVER * h;
  const half = Math.max(18 * k, 8.8);
  const start = x0 - 86 * k;
  /* the spring: it breaks out of the cleft and falls into the pool */
  const fall = new Body([[x0 + 42 * k, y0 - 31 * k], [x0 + 53 * k, y0 - 27 * k], [x0 + 62 * k, y0 - 14 * k], [x0 + 66 * k, y0 + 2 * k]], (u) => lerp(5, 10, u) * k, undefined, 30);
  return {
    start,
    end: 1.05 * w,
    pool: 44 * k,
    top: (x) => y0 - half + (3 * k * (x - start)) / w,
    bed: (x) => y0 + half + 4 * k + (2.6 * Math.sin(x / (57 * k)) + 1.5 * Math.sin(x / (19 * k) + 1)) * k,
    fall,
  };
}

/** A number between 0 and 1 that belongs to a wave and stays with it. */
const chanceOf = (a: number, b: number): number => Math.abs(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453) % 1;

const trace = (ctx: CanvasRenderingContext2D, points: readonly Pt[]): void => {
  ctx.beginPath();
  points.forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
};

/** Rows of waves that travel with the water. Beyond `turn` the stream may lose its gold. */
export function drawRiver(ctx: CanvasRenderingContext2D, river: River, frame: Frame, time: number, colors: { from: string; deep: string; to: string; bed: string; turn: number }): void {
  const { start, end, pool, top, bed } = river;
  const { weight, narrow, k } = frame;
  const at = (x: number, depth: number): Pt => [x, lerp(top(x), bed(x), depth)];
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  /* the bed: round where the water begins, uneven where it runs */
  const ground: Pt[] = Array.from({ length: 13 }, (_, index) => {
    const angle = (index / 12) * (Math.PI / 2);
    return at(start + pool * (1 - Math.cos(angle)), Math.sin(angle));
  });
  for (let part = 1; part <= 90; part += 1) ground.push(at(lerp(start + pool, end, part / 90), 1));
  ctx.fillStyle = '#000000';
  trace(ctx, [...ground, at(end, 0), at(start, 0)]);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = colors.bed;
  ctx.lineWidth = weight * 1.5;
  trace(ctx, ground);
  ctx.stroke();
  /* the water: every wave has a pointed crest and a round hollow, and leans a little with the stream */
  const rows = narrow ? 5 : 7;
  for (let row = 0; row < rows; row += 1) {
    const depth = (row / rows) * 0.98;
    const long = Math.max(lerp(44, 62, chanceOf(row, 3)) * k, 21);
    const high = Math.max(lerp(5.2, 3.6, depth) * k, 2.1);
    const left = start + pool * (1 - Math.sqrt(1 - depth * depth));
    const gone = time * 0.24 * (1.1 - 0.5 * depth) + chanceOf(row, 7);
    const first = Math.floor(gone);
    for (let spot = -1; start + (gone - first + spot) * long < end; spot += 1) {
      const own = chanceOf(spot - first, row + 11);
      if (row && own < 0.1 + 0.26 * depth) continue;
      const cut = row ? [0.02 + 0.2 * chanceOf(spot - first, row + 31), 0.98 - 0.36 * chanceOf(spot - first, row + 57)] : [0, 1];
      const x0 = start + (gone - first + spot) * long;
      const points: Pt[] = [];
      for (let part = 0; part <= 8; part += 1) {
        const p = lerp(cut[0], cut[1], part / 8);
        const crest = 1 - Math.sin(Math.PI * p);
        const x = x0 + long * (p + 0.13 * crest * crest);
        if (x < left || x > end) continue;
        const [, y] = at(x, depth);
        points.push([x, y - high * lerp(0.7, 1.1, own) * crest]);
      }
      if (points.length < 2) continue;
      ctx.strokeStyle = x0 > colors.turn ? colors.to : depth > 0.45 && own < 0.62 ? colors.deep : colors.from;
      ctx.lineWidth = weight * (row ? lerp(1.45, 1, depth) : 1.9);
      trace(ctx, points);
      ctx.stroke();
    }
  }
  const { fall } = river;
  ctx.fillStyle = '#000000';
  trace(ctx, fall.outline(0, 0.94, 14));
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = colors.from;
  for (let lane = 0; lane < 5; lane += 1) {
    const v = -0.9 + lane * 0.45;
    ctx.lineWidth = weight * (lane % 4 ? 1 : 1.6);
    const long = lane % 4 ? 0.62 : 1;
    const from = lane % 4 ? ((time * 0.5 + lane * 0.37) % 1.4) - 0.5 : 0;
    if (from < 0.96) trace(ctx, fall.edge(v, clamp(from), clamp(from + long), 10));
    ctx.stroke();
  }
  /* rings where it meets the pool */
  const [rx, ry] = fall.at(1, 0);
  for (let ring = 0; ring < 3; ring += 1) {
    const t = (ring / 3 + time * 0.12) % 1;
    ctx.lineWidth = weight * 1.4 * (1 - t);
    trace(ctx, ellipse(rx, ry, lerp(8, 34, t) * frame.k, lerp(2, 8, t) * frame.k, 0, 0, TAU, 24));
    ctx.stroke();
  }
  ctx.restore();
}

/* ---------- the dark water ---------- */

const RIPPLES = (() => {
  const random = chance(33);
  return Array.from({ length: 160 }, () => [random(), random(), random()] as const);
})();

/** Water that has risen: black, with long lines that grow heavier toward the front. */
export function drawWater(ctx: CanvasRenderingContext2D, frame: Frame, level: number, time: number, colors: { line: string; shade: string }): void {
  const { width: w, height: h, weight, narrow } = frame;
  if (level >= h) return;
  const wave = (x: number, row: number): number => (1.4 + row * 0.5) * (Math.sin(x * 0.021 + row * 2.1 + time * 0.6) + 0.5 * Math.sin(x * 0.047 - time * 0.45 + row));
  ctx.save();
  const edge = Array.from({ length: 61 }, (_, index) => [(index / 60) * w, level + wave((index / 60) * w, 0)] as Pt);
  ctx.fillStyle = '#000000';
  trace(ctx, [...edge, [w, h + 2], [0, h + 2]]);
  ctx.fill();
  ctx.strokeStyle = colors.line;
  ctx.lineWidth = weight * 1.7;
  ctx.lineCap = 'round';
  trace(ctx, edge);
  ctx.stroke();
  let y = level;
  let row = 0;
  let pick = 0;
  while (y < h + 4 && row < 40) {
    row += 1;
    y += (narrow ? 2.4 : 3.2) + row * (narrow ? 0.42 : 0.56);
    let x = -30 - RIPPLES[(pick += 1) % 160][0] * 90;
    while (x < w) {
      const [a, b, c] = RIPPLES[(pick += 1) % 160];
      const long = lerp(narrow ? 40 : 80, narrow ? 150 : 330, a);
      const parts = 18;
      ctx.strokeStyle = b > 0.55 ? colors.line : colors.shade;
      ctx.lineWidth = weight * lerp(0.6, 1.25, c) * Math.min(1.35, 0.7 + row * 0.055);
      trace(ctx, Array.from({ length: parts + 1 }, (_, index) => {
        const px = x + (long * index) / parts;
        return [px, y + wave(px, Math.min(6, row))] as Pt;
      }));
      ctx.stroke();
      x += long + lerp(6, narrow ? 22 : 44, c);
    }
  }
  ctx.restore();
}

/* ---------- the gold shapes ---------- */

/** The block and its empty socket share a cut corner. Only the block carries the sprig. */
export function stone(wide: number, high: number, weight: number, recessed = false): Plate {
  const plate = new Plate();
  const ink = 'accent';
  const x = wide / 2;
  const y = high / 2;
  const cut = 0.53 * high;
  const face: Pt[] = [[-x, -y + cut], [-x + cut, -y], [x, -y], [x, y], [-x, y]];
  const deep = 0.115 * wide;
  if (recessed) {
    /* Broken mortar outside the footprint, a shaded reveal behind the upper and left edges. */
    const rim: Pt[] = [
      [-x - deep, y + deep * 0.5], [-x - deep * 0.7, y * 0.6], [-x - deep, y * 0.44],
      [-x - deep, -y + cut], [-x + cut * 0.25, -y + cut * 0.4], [-x + cut * 0.23, -y + cut * 0.24],
      [-x + cut, -y - deep * 0.8], [0, -y - deep], [x * 0.3, -y - deep * 0.6], [x * 0.45, -y - deep],
      [x + deep * 0.7, -y - deep], [x + deep * 0.55, -y * 0.3], [x + deep, 0],
      [x + deep * 0.6, y + deep * 0.6], [x * 0.24, y + deep], [x * 0.1, y + deep * 0.5],
    ];
    plate.cover(rim);
    const reveal: Pt[] = [[-x + deep, y - deep], [-x + deep, -y + cut + deep * 0.42], [-x + cut + deep, -y + deep * 0.55], [x - deep, -y + deep * 0.55]];
    plate.hatch([face[4], face[0], face[1], face[2], ...reveal.slice().reverse()], 0.6, 2.2, weight * 0.8, { ink: 'shade' });
    plate.cut(reveal, weight * 0.85, 'shade');
    plate.cut(rim.slice(0, 7), weight * 1.85, 'shade');
    plate.cut(rim.slice(9), weight * 1.85, 'shade');
    for (const i of [2, 5, 8, 12, 14]) {
      const [u, v] = rim[i];
      plate.cut([[u, v], [u * 1.08, v * 1.06], [u * 1.19, v * 1.05 + deep * 0.25]], (t) => weight * (1.6 - 1.4 * t), 'shade');
    }
    face.forEach((a, index) => {
      const b = face[(index + 1) % face.length];
      const count = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / (7 * weight)));
      for (let i = 0; i < count; i += 1) {
        plate.cut([mixPt(a, b, (i + 0.17) / count), mixPt(a, b, (i + 0.83) / count)], () => weight * 1.45);
      }
    });
    return plate;
  }
  const flank: Pt[] = [face[2], [x + deep, -y + deep * 0.55], [x + deep, y - deep * 0.55], face[3]];
  plate.form(dense(flank), weight, weight * 1.6, ink);
  plate.hatch(flank, -0.6, 2.2, weight * 0.7, { ink });
  plate.cover(face);
  plate.contour(dense(face), weight * 1.5, weight * 2.2, ink);
  /* the plant: a stem with leaves, and the sun above it */
  const s = high / 41;
  const sprig = new Plate();
  sprig.cut(curve([[0, 16 * s], [1.2 * s, 4 * s], [0, -8 * s]]), () => weight * 1.4, ink);
  for (const [side, at] of [[-1, 9], [1, 5], [-1, 0], [1, -4]] as const) {
    const root: Pt = [0.6 * s, at * s];
    const tip: Pt = [side * 13 * s, (at - 8) * s];
    sprig.cut(curve([root, [side * 4 * s, (at - 6.5) * s], tip, [side * 8 * s, (at - 0.6) * s], root], false, 5), () => weight * 1.1, ink);
    if (high > 24) sprig.cut([root, [side * 9 * s, (at - 5) * s]], weight * 0.8, ink);
  }
  sprig.cut(ellipse(0, -12 * s, 3.4 * s, 3.4 * s, 0, 0, TAU, 14), () => weight * 1.2, ink);
  sprig.cut(curve([[-10 * s, 16 * s], [0, 14.6 * s], [10 * s, 16 * s]]), () => weight * 1.1, ink);
  return plate.add(sprig, wide * 0.06, 0);
}

/** The whole human being: one circle that holds a dark and a light half, and four quarters. */
export function whole(r: number, weight: number): Plate {
  const plate = new Plate();
  const ring = ellipse(0, 0, r, r, 0, 0, TAU, 40).slice(0, -1);
  plate.form(ring, weight * 1.4, weight * 2, 'accent');
  plate.cut(ellipse(0, 0, r * 0.86, r * 0.86, 0, 0, TAU, 36), () => weight * 0.8, 'accent');
  const dark = ellipse(0, 0, r * 0.82, r * 0.82, 0, Math.PI / 2, Math.PI * 1.5, 24);
  plate.hatch(dark, 0, Math.max(1.7, r * 0.12), weight * 0.8, { ink: 'accent' });
  /* a person in the middle, with open arms */
  const s = r / 24;
  const body = curve(([[0, -9], [2.6, -8.4], [13, -10], [13.4, -8.2], [3.4, -4.4], [3, 2], [6.6, 14.6], [4, 15.2], [0, 5.4], [-4, 15.2], [-6.6, 14.6], [-3, 2], [-3.4, -4.4], [-13.4, -8.2], [-13, -10], [-2.6, -8.4]] as const).map(([x, y]) => [x * s, y * s] as Pt), true, 4);
  plate.form(body, weight, weight * 1.3, 'accent');
  plate.form(ellipse(0, -13 * s, 3.7 * s, 3.9 * s, 0, 0, TAU, 16).slice(0, -1), weight, weight * 1.3, 'accent');
  return plate;
}

/* ---------- the band ---------- */

/** A glass flask on a low foot. The lip catches the end of the band. */
export function vessel(height: number, weight: number): Plate {
  const plate = new Plate();
  const k = height / 100;
  const on = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [x * k, y * k]);
  const rim = (y: number, r: number, depth: number): Pt[] => ellipse(0, y * k, r * k, depth * k, 0, 0, TAU, 36).slice(0, -1);
  /* The foot and its shadow on the earth. */
  plate.cut(curve(on([[-47, 0], [-16, 0], [8, 0], [28, 0], [52, 0]])), weight * 1.5, 'shade');
  plate.cut(curve(on([[-24, 3], [0, 3.8], [23, 3.2], [38, 3]])), weight * 0.75, 'shade');
  plate.form(dense(on([[-15, -10], [-22, -2], [22, -2], [15, -10]])), weight * 0.9, weight * 1.35);
  /* A long neck swelling into a round belly. */
  const flask = curve(on([[-10, -96], [-10, -73], [-13, -64], [-28, -51], [-32, -36], [-27, -19], [-14, -8], [0, -6], [14, -8], [27, -19], [32, -36], [28, -51], [13, -64], [10, -73], [10, -96]]), false, 8);
  plate.form(flask, weight * 1.15, weight * 2);
  plate.hatch(flask, 0, Math.max(1.8, k * 3.8), weight * 0.7, { bend: 0.1, tone: (x, y) => x / (y < -64 * k ? 10 * k : 31 * k) - 0.34 });
  plate.cut(curve(on([[-6, -88], [-6, -73], [-9, -63], [-19, -54]])), weight * 1.1);
  plate.cut(curve(on([[-21, -53], [-25, -46], [-26, -39]])), weight * 1.9);
  for (const inset of [0, 4, 8]) {
    plate.cut(curve(on([[6, -88 + inset * 3], [5, -72 + inset], [10, -61 + inset], [24 - inset, -48], [28 - inset, -36]])), weight * 0.85, 'shade');
  }
  plate.form(rim(-35, 28, 4), weight * 0.9, weight * 1.55, 'accent');
  for (let depth = 8; depth < 25; depth += height < 54 ? 6 : 4) {
    const reach = Math.sqrt(28 ** 2 - depth ** 2);
    plate.cut(curve(on([[-reach, depth - 35], [0, depth - 31], [reach, depth - 35]])), weight * 1.1, 'accent');
  }
  plate.form(dense(on([[-14, -97], [-13, -90], [13, -90], [14, -97]])), weight, weight * 1.6);
  plate.form(rim(-97, 14, 3), weight, weight * 1.6);
  return plate;
}

/** A flat ribbon narrows where it turns through a hole, then opens out again. */
export function strip(points: readonly Pt[], half: number, loose = false): Body {
  const widths = loose ? [0.35, 1.08, 1.3, 0.4, 1.16, 1, 0.35] : [0.32, 0.88, 1, 0.95, 0.32];
  return new Body(points, profile(widths.map((v) => v * half)), undefined, loose ? 72 : 24);
}

/** Long threads follow the edges. Short picks of weft alternate on either side of the centre. */
export function drawStrip(ctx: CanvasRenderingContext2D, body: Body, share: number, weight: number, gold: string, dim: string): void {
  if (share <= 0) return;
  const count = body.spine.length - 1;
  trace(ctx, body.outline(0, share, count));
  ctx.closePath();
  ctx.fillStyle = '#000000';
  ctx.fill();
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = weight * 2.6;
  ctx.stroke();
  ctx.save();
  ctx.fillStyle = dim;
  ctx.globalAlpha *= 0.6;
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = gold;
  for (const [v, wide] of [[-1, 1.2], [1, 1.45], [-0.58, 0.72], [0.58, 0.72]] as const) {
    ctx.lineWidth = weight * wide;
    trace(ctx, body.edge(v, 0, share, count));
    ctx.stroke();
  }
  const pace = 3.2 * weight / body.length;
  ctx.lineWidth = weight * 0.95;
  ctx.beginPath();
  for (let i = 1; i * pace < share; i += 1) {
    const u = i * pace;
    if (body.width(u, 1) < weight * 3) continue;
    const side = i % 2 ? 1 : -1;
    ctx.moveTo(...body.at(u - pace * 0.8, 0.47 * side));
    ctx.lineTo(...body.at(u, -0.12 * side));
  }
  ctx.stroke();
}
