/*
 * The things around the lighthouse: what the light reaches, what lies in the
 * deep and what waits in the dark outside. Every drawing is built around its
 * own origin, in pixels, for a given number of pixels per unit.
 */

import { Body, Plate, TAU, clamp, curve, dense, ellipse, lerp, mixPt, place, profile, resample, smooth } from './engrave';
import type { Ink, Pt } from './engrave';
import { unevenness } from './relief';

const scaled = (points: readonly Pt[], k: number): Pt[] => points.map(([x, y]) => [x * k, y * k] as Pt);

/** A thought: a gull on wide wings, its head to the left. About 40 units from tip to tip. */
export function gullPlate(k: number, weight: number, flap = 0): Plate {
  const plate = new Plate();
  const fine = k > 1.6;
  const wing = (lead: readonly Pt[], trail: readonly Pt[], count: number): void => {
    const a = resample(curve(scaled(lead, k)), 41);
    const b = resample(curve(scaled(trail, k)), 41);
    const at = (t: number, v: number): Pt => {
      const spot = clamp(t) * 40;
      const index = Math.min(39, Math.floor(spot));
      return mixPt(mixPt(a[index], a[index + 1], spot - index), mixPt(b[index], b[index + 1], spot - index), v);
    };
    const rim: Pt[] = [];
    for (let feather = 0; feather < count; feather += 1) {
      const [t0, t1] = [feather / count, (feather + 1) / count];
      for (let part = 0; part < 5; part += 1) rim.push(at(lerp(t0, t1, part / 5), 1 + 0.1 * Math.sin((Math.PI * part) / 5) * (0.6 + t0)));
    }
    rim.push(at(1, 1));
    const outline = [...a, ...rim.reverse()];
    plate.form(outline, weight * 0.8, weight * 1.4);
    for (let feather = 1; feather < count; feather += 1) {
      const t = feather / count;
      plate.cut([at(t * 0.96 + 0.03, 0.44), at(t * 0.98 + 0.015, 0.72), at(t, 1.0)], weight * 0.75, feather % 2 ? 'line' : 'shade');
      if (fine) plate.cut([at(t - 0.5 / count, 0.62), at(t - 0.5 / count, 0.96)], weight * 0.5, 'shade');
    }
    if (fine) {
      for (const v of [0.18, 0.32, 0.44]) plate.cut(Array.from({ length: 28 }, (_, index) => at(index / 28, v + 0.045 * Math.abs(Math.sin((index * Math.PI) / 2.4)))), weight * 0.55, 'shade');
    } else plate.cut(Array.from({ length: 14 }, (_, index) => at(index / 14, 0.4)), weight * 0.6, 'shade');
  };
  const up = flap * 7;
  wing([[-2.6, -1.4], [-4.6, -7.4 - up * 0.4], [-9.6, -11.6 - up * 0.8], [-19.6, -13 - up]], [[2.6, -1], [0.6, -5.6 - up * 0.2], [-6.4, -8.2 - up * 0.6], [-19, -12.4 - up]], fine ? 11 : 6);
  const spine = new Body(scaled([[12, 2], [6, 1], [0, 0.1], [-4.6, -0.9], [-8.4, -2]], k), profile([0.9, 1.6, 2.4, 2.4, 2.3, 1.1].map((w) => w * k)), profile([0.8, 1.7, 2.9, 2.9, 2.1, 1.1].map((w) => w * k)), 40);
  /* tail */
  plate.form(scaled(dense([[8, -0.2], [15.4, 0.4], [16.4, 2.6], [15.2, 4.6], [8, 3]], 3), k), weight * 0.8, weight * 1.2);
  for (const y of [0.9, 1.9, 2.9]) plate.cut(scaled([[9, 1.4 + (y - 1.9) * 0.5], [15.6, y + 0.3]], k), weight * 0.6, 'shade');
  plate.form(curve(scaled([[-8.4, -2.6], [-11.2, -1.8], [-11.7, -0.8], [-10.9, -1], [-8.4, -1.1]], k), true, 4), weight * 0.8, weight * 1.1);
  const outline = [...spine.outline(0, 1, 26)];
  plate.cover(outline);
  plate.round(spine, 2.5, weight * 0.5, { bulge: 0.3, from: 0.1, to: 0.8 });
  plate.contour(outline, weight * 0.8, weight * 1.5);
  plate.cut(ellipse(-7.4 * k, -2.5 * k, 0.32 * k, 0.32 * k, 0, 0, TAU, 8), () => weight * 1.1);
  wing([[-3.4, -0.8], [0.6, -8 - up * 0.5], [6.4, -12.4 - up * 0.9], [18.6, -15.4 - up * 1.1]], [[4.8, 0.6], [6.4, -4.4 - up * 0.2], [9.8, -8.6 - up * 0.6], [19, -14.4 - up * 1.1]], fine ? 12 : 7);
  return plate;
}

/** A wish: a small boat under sail, its bow to the left. The origin lies on the water. */
export function sailPlate(k: number, weight: number): Plate {
  const plate = new Plate();
  const fine = k > 1.6;
  const px = (points: readonly Pt[]): Pt[] => scaled(points, k);
  const line = (points: readonly Pt[], width: number, ink: Ink = 'line'): void => void plate.cut(px(points), (t) => width * weight * Math.min(1, 0.5 + 4 * Math.min(t, 1 - t)), ink);
  /* foresail, then the great sail in front of the mast */
  const between = (a: readonly Pt[], b: readonly Pt[], v: number): Pt[] => {
    const [p, q] = [resample(curve(a), 15), resample(curve(b), 15)];
    return p.map((point, index) => mixPt(point, q[index], v));
  };
  const jibA: Pt[] = [[-1.4, -31], [-10.6, -19], [-19.4, -6.6]];
  const jibB: Pt[] = [[-1.4, -31], [-4.4, -16], [-5, -6.8]];
  plate.form(px([...between(jibA, jibB, 0), ...[...curve([[-19.4, -6.6], [-12, -5.4], [-5, -6.8]])], ...between(jibA, jibB, 1).reverse()]), weight * 0.9, weight * 1.4);
  for (const v of fine ? [0.25, 0.5, 0.75] : [0.5]) line(between(jibA, jibB, v), 0.55, 'shade');
  line([[-19.6, -6.4], [-12, -5.2]], 1.4);
  const luff: Pt[] = [[0.4, -26], [0.2, -16], [0.4, -7]];
  const leech: Pt[] = [[10, -34.4], [15.4, -20], [15.8, -7.4]];
  const main = [...between(luff, leech, 0).reverse(), ...curve([[0.4, -26], [5, -30.6], [10, -34.4]]), ...between(luff, leech, 1), ...curve([[15.8, -7.4], [8, -5.4], [0.4, -7]])];
  plate.form(px(main), weight * 0.9, weight * 1.6);
  for (const v of fine ? [0.2, 0.4, 0.6, 0.8] : [0.35, 0.7]) line(between(luff, leech, v), 0.6, 'shade');
  if (fine) {
    for (let row = 0; row < 15; row += 1) {
      const t = 0.12 + row * 0.058;
      const from = 0.62 + 0.12 * (row % 2);
      line([0, 0.33, 0.66, 1].map((u) => {
        const v = lerp(from, 0.97, u);
        const a = resample(luff, 2);
        return mixPt([a[0][0], lerp(-26, -7, t)], [lerp(10, 15.8, Math.sqrt(t)), lerp(-34.4, -7.4, t)], v);
      }), 0.5, 'shade');
    }
    for (let tie = 0; tie < 5; tie += 1) line([[2.4 + tie * 3, -12.2 + tie * 0.12], [2.2 + tie * 3, -10.4 + tie * 0.12]], 0.7);
  }
  line([[-0.6, -4], [-0.6, -36.6]], 1.7);
  line([[-0.4, -26.4], [10.6, -35.2]], 1.3);
  line([[-0.6, -6.6], [16.8, -7.2]], 1.4);
  plate.form(px([[-0.6, -36.6], [-6.4, -35.6], [-0.6, -34.4]]), weight * 0.7, weight);
  /* hull with planks */
  const sheer: Pt[] = [[-17, -7], [-8, -4.6], [4, -4.2], [15, -5.8]];
  const keel: Pt[] = [[-15.4, 0.6], [-6, 0.8], [6, 0.8], [13, 0.6]];
  plate.form(px([...between(sheer, keel, 0), ...between(sheer, keel, 1).reverse()]), weight, weight * 1.8);
  for (const v of fine ? [0.3, 0.52, 0.74] : [0.45]) line(between(sheer, keel, v), 0.7, 'shade');
  line(between(sheer, keel, 0.1), 1);
  return plate;
}

/** The chest. `lid` opens it, from 0 to 1. The origin is the middle of its foot. */
export function chestPlate(k: number, weight: number, lid = 0): Plate {
  const plate = new Plate();
  const fine = k > 1.7;
  const [half, deep, high] = [15, 8.4, 11.6];
  const [cos, sin] = [Math.cos(0.42), Math.sin(0.42)];
  /** x along the front, y up, z away from us. */
  const at = (x: number, y: number, z: number): Pt => {
    const u = x * cos + z * sin;
    const v = -x * sin + z * cos;
    return [u * k, (-y * 0.97 - v * 0.25 + 1.6) * k];
  };
  const quad = (points: readonly (readonly [number, number, number])[], thin = 0.9, thick = 1.6): Pt[] => {
    const outline = dense(points.map(([x, y, z]) => at(x, y, z)), 5);
    plate.form(outline, weight * thin, weight * thick);
    return outline;
  };
  const line = (points: readonly (readonly [number, number, number])[], width: number, ink: Ink = 'line'): void => void plate.cut(points.map(([x, y, z]) => at(x, y, z)), () => weight * width, ink);
  /* the lid turns round the upper back edge */
  const angle = lid * 1.75;
  const turn = (y: number, z: number): [number, number] => {
    const [py, pz] = [y - high, z - deep];
    return [high + py * Math.cos(angle) - pz * Math.sin(angle), deep + py * Math.sin(angle) + pz * Math.cos(angle)];
  };
  const arch = (x: number, share: number, size = 1): [number, number, number] => {
    const a = Math.PI * share;
    const [y, z] = turn(high + 0.3 + deep * 0.86 * Math.sin(a) * size, -deep * Math.cos(a) * size);
    return [x, y, z];
  };
  const drawLid = (): void => {
    const arc = (x: number, from = 0, to = 1): (readonly [number, number, number])[] => Array.from({ length: 13 }, (_, index) => arch(x, lerp(from, to, index / 12)));
    const back = arc(half);
    const near = arc(-half);
    plate.form([...near.map(([x, y, z]) => at(x, y, z)), ...back.map(([x, y, z]) => at(x, y, z)).reverse()], weight * 0.9, weight * 1.6);
    for (const share of fine ? [0.12, 0.24, 0.36, 0.5, 0.64, 0.8] : [0.2, 0.42, 0.66]) line([arch(-half, share), arch(0, share), arch(half, share)], 0.6, 'shade');
    for (const x of [-half * 0.72, half * 0.72, 0]) {
      const band = [arc(x - 1.3), arc(x + 1.3)].map((side) => side.map(([px, y, z]) => at(px, y, z)));
      plate.form([...band[0], ...[...band[1]].reverse()], weight * 0.8, weight * 1.2);
    }
    const end = back.map(([x, y, z]) => at(x, y, z));
    plate.form(dense(end, 1), weight, weight * 1.7);
    plate.hatch(end, 1.2, 2.6, weight * 0.6);
  };
  if (lid > 0.02) drawLid();
  quad([[half, 0, -deep], [half, 0, deep], [half, high, deep], [half, high, -deep]]);
  plate.hatch(dense([at(half, 0, -deep), at(half, 0, deep), at(half, high, deep), at(half, high, -deep)], 4), 1.35, 2.5, weight * 0.6);
  if (lid > 0.02) {
    /* inside: an old toy bear looks over the edge */
    quad([[-half, high, -deep], [half, high, -deep], [half, high, deep], [-half, high, deep]], 0.9, 1.2);
    plate.hatch(dense([at(-half, high, -deep), at(half, high, -deep), at(half, high, deep), at(-half, high, deep)], 4), 0.1, 2.2, weight * 0.5);
    const size = k * 1.12 * lid;
    const bear = (points: readonly Pt[]): Pt[] => place(scaled(points, size), ...at(-0.5, high - 1.5, 0));
    const round = (x: number, y: number, rx: number, ry: number, turn = 0): Pt[] => bear(ellipse(x, y, rx, ry, turn, 0, TAU, 22).slice(0, -1));
    plate.form(round(0, -0.6, 5.2, 6), weight * 0.9, weight * 1.4);
    for (const way of [-1, 1]) {
      plate.form(round(way * 4.2, -13.4, 2, 2), weight * 0.9, weight * 1.4);
      if (fine) plate.cut(round(way * 4.2, -13.2, 0.9, 0.9), () => weight * 0.8);
    }
    plate.form(round(0, -9.4, 5.6, 5), weight, weight * 1.6);
    plate.form(round(0, -7.6, 2.4, 1.8), weight * 0.8, weight * 1.1);
    plate.cut(round(0, -8.4, 0.5, 0.4), () => weight * 1.3);
    for (const way of [-1, 1]) {
      plate.cut(round(way * 2.4, -10.6, 0.28, 0.28), () => weight * 1.4);
      plate.form(round(way * 5.4, -1.6, 1.9, 3.4, way * -0.7), weight * 0.9, weight * 1.4);
    }
  }
  quad([[-half, 0, -deep], [half, 0, -deep], [half, high, -deep], [-half, high, -deep]], 1, 1.7);
  for (const y of fine ? [2.9, 5.8, 8.7] : [4, 8]) line([[-half, y, -deep], [half, y, -deep]], 0.6, 'shade');
  for (const x of [-half * 0.72, half * 0.72]) quad([[x - 1.3, 0, -deep], [x + 1.3, 0, -deep], [x + 1.3, high, -deep], [x - 1.3, high, -deep]], 0.8, 1.2);
  if (lid <= 0.02) drawLid();
  quad([[-2.6, high - 5.6, -deep], [2.6, high - 5.6, -deep], [2.6, high + 0.6, -deep], [-2.6, high + 0.6, -deep]], 1, 1.4);
  line([[0, high - 1.8, -deep], [0, high - 3.8, -deep]], 1.8);
  return plate;
}

/**
 * The old fish of the deep: thick scales, fins on stalks and a tail in three
 * parts. Its head is to the left, its middle at the origin, 84 units long.
 * `bend` curves the body: at 1 the back is arched as in a leap.
 */
export function fishPlate(k: number, weight: number, bend = 0, sway = 0): Plate {
  const plate = new Plate();
  const fine = k > 0.95;
  const spine: Pt[] = Array.from({ length: 9 }, (_, index) => {
    const t = index / 8;
    const x = lerp(-40, 26, t);
    const u = (x + 6) / 34;
    return [x, bend * 9.5 * u * u - bend * 3 + sway * 6 * Math.sin(2.6 * t + 0.4) * t * t] as Pt;
  });
  const body = new Body(scaled(spine, k), profile([2.4, 10, 13.6, 14.4, 13.2, 11, 8.6, 6.4].map((w) => w * k)), profile([3.4, 9.4, 12, 12.8, 12, 10.2, 8, 6.2].map((w) => w * k)), 72);
  const line = (points: readonly Pt[], width: number, ink: Ink = 'line'): void => void plate.cut(points, (t) => weight * width * Math.min(1, 0.4 + 4 * Math.min(t, 1 - t)), ink);
  /** A fin whose rays spread from a base to a rounded edge. */
  const fan = (base: readonly Pt[], tips: readonly Pt[], rays: number): void => {
    const a = resample(curve(base), rays + 1);
    const b = resample(curve(tips), rays + 1);
    const rim = b.flatMap((point, index) => (index < rays ? [point, mixPt(mixPt(point, b[index + 1], 0.5), mixPt(a[index], a[index + 1], 0.5), index % 3 === 1 ? 0.16 : 0.07)] : [point]));
    plate.form([...a, ...rim.reverse()], weight * 0.7, weight * 1.1);
    a.forEach((from, index) => {
      line([from, mixPt(from, b[index], 0.5), b[index]], index % 2 ? 0.65 : 0.9, index % 2 ? 'shade' : 'line');
    });
  };
  const from = (u: number, v: number, away = 0, along = 0): Pt => {
    const [x, y] = body.at(u, v);
    const [nx, ny] = body.normal(u);
    const side = v < 0 ? -1 : 1;
    return [x + side * nx * away * k + ny * along * k, y + side * ny * away * k - nx * along * k];
  };
  const strip = (u0: number, u1: number, v: number, away = 0, along = 0): Pt[] => Array.from({ length: 5 }, (_, index) => from(lerp(u0, u1, index / 4), v, away * (0.75 + 0.35 * Math.sin((Math.PI * (index + 0.6)) / 5)), along * (0.4 + 0.15 * index)));
  /* the tail in three parts */
  const rays = fine ? 13 : 8;
  fan(strip(0.8, 1, -0.9), strip(0.84, 1, -1, 15, 13), rays);
  fan(strip(0.8, 1, 0.9), strip(0.84, 1, 1, 15, 13), rays);
  fan([from(1, -0.8), from(1, 0), from(1, 0.8)], [from(1, -0.9, 0, 11), from(1, 0, 0, 16), from(1, 0.9, 0, 11)], fine ? 6 : 4);
  /* first fin on the back, then the fins on stalks */
  fan(strip(0.34, 0.5, -0.96), strip(0.36, 0.56, -1, 14, 7), fine ? 9 : 6);
  const stalk = (u: number, v: number, reach: number, lean: number, size: number): void => {
    const root = from(u, v * 0.8);
    const end = from(u, v, reach, lean);
    const lobe = new Body([root, mixPt(root, end, 0.5), end], profile([size * 0.5, size * 0.62, size * 0.36].map((w) => w * k)), undefined, 12);
    const angle = Math.atan2(end[1] - root[1], end[0] - root[0]);
    const tip = (turn: number, far: number): Pt => [end[0] + Math.cos(angle + turn) * far * k, end[1] + Math.sin(angle + turn) * far * k];
    fan([lobe.at(0.72, -1), lobe.at(1, -0.4), lobe.at(1, 0.4), lobe.at(0.72, 1)], [tip(-1.35, size * 1.15), tip(-0.5, size * 1.75), tip(0.3, size * 1.75), tip(1.2, size * 1.2)], fine ? 9 : 5);
    const outline = lobe.outline(0, 1, 10);
    plate.form(outline, weight * 0.8, weight * 1.2);
    plate.round(lobe, 2.6, weight * 0.55, { from: 0.2, lift: 0.2 });
  };
  stalk(0.66, -0.9, 6, 6, 7);
  stalk(0.68, 0.9, 5, 6, 7);
  stalk(0.44, 0.9, 5, 6, 6.6);
  /* body with heavy scales */
  const outline = body.outline(0, 1, 60);
  plate.cover(outline);
  const rows = fine ? 9 : 6;
  const cols = fine ? 19 : 12;
  for (let col = 0; col < cols; col += 1) {
    for (let row = 0; row < rows; row += 1) {
      const v0 = -1 + ((row + (col % 2 ? 0.5 : 0)) * 2) / rows;
      const u = lerp(0.29, 0.98, col / cols);
      if (v0 < -1.05 || v0 + 2 / rows > 1.1) continue;
      const dark = clamp(0.5 + v0 * 0.5);
      line(Array.from({ length: 7 }, (_, index) => {
        const s = index / 6;
        return body.at(u + 0.03 * Math.sin(Math.PI * s), clamp(v0 + (s * 2) / rows, -0.99, 0.99));
      }), 0.6 + 0.5 * dark, dark > 0.45 ? 'line' : 'shade');
      if (fine && (row + col) % 3 === 0) line([body.at(u + 0.008, v0 + 0.8 / rows), body.at(u + 0.022, v0 + 1.1 / rows)], 0.6, 'shade');
    }
  }
  /* head: gill cover, jaw, eye */
  const gill = Array.from({ length: 12 }, (_, index) => body.at(0.27 - 0.075 * Math.abs(index / 11 - 0.42) ** 1.4 * 2, lerp(-0.86, 0.99, index / 11)));
  plate.cover([...gill, ...body.outline(0, 0.2, 14)]);
  line(gill, 1.5);
  if (fine) line(gill.map(([x, y]) => [x - 2.6 * k, y] as Pt), 0.7, 'shade');
  plate.contour(outline, weight, weight * 2);
  line(curve([body.at(0.005, 0.42), body.at(0.07, 0.5), body.at(0.13, 0.3), body.at(0.155, 0.36)]), 1.4);
  line(curve([body.at(0.06, 0.92), body.at(0.12, 0.72), body.at(0.17, 0.6)]), 0.8, 'shade');
  const [ex, ey] = body.at(0.11, -0.34);
  plate.form(ellipse(ex, ey, 2.7 * k, 2.7 * k, 0, 0, TAU, 18).slice(0, -1), weight * 1.1, weight * 1.5);
  plate.cut(ellipse(ex - 0.2 * k, ey, 0.9 * k, 0.9 * k, 0, 0, TAU, 10), () => weight * 1.6);
  for (let mark = 0; mark < (fine ? 9 : 4); mark += 1) {
    const u = 0.05 + 0.16 * ((mark * 0.37) % 1);
    line([body.at(u, -0.75 + 0.14 * (mark % 3)), body.at(u + 0.02, -0.72 + 0.14 * (mark % 3))], 0.8, 'shade');
  }
  /* an old hook with a piece of line has stayed in its lip */
  const [lx, ly] = body.at(0.03, 0.6);
  line(curve([[lx, ly], [lx - 2 * k, ly + 3 * k], [lx - 0.4 * k, ly + 6 * k], [lx - 3 * k, ly + 9.4 * k]]), 0.7);
  return plate;
}

/** The heart in the rock with the great vessels. 44 units wide, its middle at the origin. */
export function heartPlate(k: number, weight: number): Plate {
  const plate = new Plate();
  const px = (points: readonly Pt[]): Pt[] => scaled(points, k);
  const tube = (points: readonly Pt[], widths: readonly number[], dark = 0): Body => {
    const body = new Body(px(points), profile(widths.map((w) => w * k)), undefined, 30);
    const outline = body.outline(0, 1, 18);
    plate.cover(outline);
    plate.round(body, 2.5, weight * 0.6, { bulge: 0.5, lift: dark });
    plate.rails(body, 0, 1, weight, weight * 1.6);
    return body;
  };
  tube([[-9, 0], [-11, -12], [-10.4, -27]], [4.2, 3.8, 3.4]);
  tube([[9, 4], [12, -8], [20, -13], [25, -12.6]], [4.4, 4, 3.4, 3]);
  /* the great vessel rises, bends over and leads up to the tower */
  tube([[2, 0], [-1, -12], [3, -21], [10, -24], [12, -31]], [5, 4.8, 4.4, 3.8, 3.4], 0.05);
  const shape = curve([[-14, -6], [-4, -9.4], [7, -8], [17, -3], [20.4, 8], [16, 20], [8, 29.4], [3.4, 30.6], [-7, 24], [-16.4, 14], [-19, 3]], true, 8);
  const outline = px(shape);
  plate.cover(outline);
  /* lines wind round the form toward its tip */
  const left = resample(curve([[-13, -7], [-19, 3], [-15.4, 15], [-6, 25], [4.4, 30.6]]), 40);
  const right = resample(curve([[8, -8], [18.6, -1], [20, 10], [14, 23], [6, 30.6]]), 40);
  for (let row = 2; row < 37; row += k > 0.9 ? 1 : 2) {
    const a = left[row];
    const b = right[row];
    plate.broken(16, (t) => {
      const [x, y] = mixPt(a, b, t);
      const dip = 5.4 * Math.sin(Math.PI * t) * (1 - row / 46);
      return [[x * k, (y + dip) * k], 0.12 + 0.95 * Math.abs(t - 0.36) ** 1.1 - [0.1, 0.34, 0.2, 0.42][row % 4]];
    }, weight * 0.8, 'shade');
  }
  /* the vessels on its face */
  for (const [points, width] of [
    [[[4, -7.6], [7.6, 3], [6.4, 15], [4.6, 28]], 1.5],
    [[[7.4, 2], [12, 6], [14, 13]], 1.1],
    [[[6.8, 11], [10.4, 15], [10.8, 21]], 1],
    [[[6.4, 14], [2.4, 19], [1.6, 25]], 0.9],
    [[[-13, -5], [-9, 3], [-11, 12]], 1.2],
    [[[-10, 1], [-4, 7], [-4.6, 15]], 1],
  ] as const) {
    plate.cut(px(curve(points as readonly Pt[])), (t) => weight * width * (1.5 - t));
  }
  plate.contour(outline, weight * 1.1, weight * 2);
  return plate;
}

/** A far coast with mountains. The origin is the middle of its waterline; 230 units wide. */
export function coastPlate(k: number, weight: number, seed = 5): Plate {
  const plate = new Plate();
  const rough = unevenness(seed);
  const range = (from: number, to: number, high: number, shift: number, ink: Ink, tight: number): void => {
    const top = (x: number): number => {
      const t = (x - from) / (to - from);
      const crest = Math.max(0, 1 - Math.abs(((x * 0.021 + shift) % 1) * 2 - 1)) * 0.75 + 0.42 * Math.max(0, 1 - Math.abs(((x * 0.047 + shift * 2.3) % 1) * 2 - 1));
      return -high * Math.sin(Math.PI * clamp(t)) ** 0.55 * (0.28 + 0.68 * crest + 0.1 * rough(x / 5, shift * 9));
    };
    const line: Pt[] = [];
    for (let x = from; x <= to; x += 1) line.push([x, top(x)]);
    plate.cover(scaled([[from, 0], ...line, [to, 0]], k));
    /* lines run down from the crest on the side away from the light */
    for (let x = from + 2; x < to - 2; x += tight / k) {
      const rise = top(x + 1.5) - top(x - 1.5);
      const y = top(x);
      const long = Math.min(-y, (rise > 0 ? 0.72 : 0.2) * -y * (0.6 + 0.4 * Math.abs(rough(x / 2, 7))));
      if (long * k < 2) continue;
      const lean = rise > 0 ? 0.55 : -0.3;
      plate.cut(scaled([[x, y + 0.6], [x + lean * long * 0.5, y + long * 0.5], [x + lean * long * 0.8, y + long]], k), (t) => weight * 0.75 * (1 - 0.7 * t), rise > 0 ? ink : 'dim');
    }
    plate.cut(scaled(line, k), () => weight * 1.15, ink);
  };
  range(-112, 74, 54, 0.12, 'dim', 3.6);
  range(-40, 116, 38, 0.63, 'shade', 3);
  return plate;
}

/** A great ship without lights: all its windows are dark. 168 units long; the origin is the middle of its waterline, its bow to the left. */
export function linerPlate(k: number, weight: number): Plate {
  const plate = new Plate();
  const px = (points: readonly Pt[]): Pt[] => scaled(points, k);
  const line = (points: readonly Pt[], width: number, ink: Ink = 'line'): void => void plate.cut(px(points), () => weight * width, ink);
  const box = (x0: number, y0: number, x1: number, y1: number, lean = 0): Pt[] => [[x0 + lean, y0], [x1 + lean, y0], [x1, y1], [x0, y1]];
  const form = (points: readonly Pt[], ink: Ink = 'line'): void => void plate.form(px(dense(points, 6)), weight * 0.8, weight * 1.4, ink);
  /* masts and stays */
  for (const x of [-52, 56]) line([[x, -20], [x + 1.6, -58]], 1.2);
  line([[-50.4, -57], [-14, -51]], 0.5, 'shade');
  line([[57.6, -57], [28, -50]], 0.5, 'shade');
  line([[-50.6, -56], [-80, -20]], 0.5, 'shade');
  line([[57.6, -56], [79, -18]], 0.5, 'shade');
  /* funnels lean back */
  for (const x of [-20, 2, 24]) {
    form(box(x - 4.6, -51, x + 4.6, -32, 2.4));
    line([[x - 2.6, -45.6], [x + 6.6, -45.6]], 0.9, 'shade');
    for (let rule = 0; rule < 4; rule += 1) line([[x + 1 + rule * 1.4 + 2, -44], [x + 0.2 + rule * 1.4, -33]], 0.55, 'shade');
  }
  form(box(-42, -32, 44, -26));
  form(box(-46, -26, 50, -18.6));
  const ports = (y: number, from: number, to: number, gap: number, r: number): void => {
    for (let x = from; x <= to; x += gap) plate.cut(ellipse(x * k, y * k, r * k, r * k, 0, 0, TAU, 9), () => weight * 0.7, 'shade');
  };
  ports(-29, -39, 41, 4.4, 1.1);
  ports(-22.4, -42, 46, 4.4, 1.1);
  const sheer = curve([[-86, -22.6], [-60, -19], [0, -17], [56, -18], [82, -20.6]]);
  const hull = [...sheer, ...curve([[82, -20.6], [83.6, -13], [78, 0.6]]), [-78.6, 0.6] as Pt, [-83, -10] as Pt];
  plate.form(px(hull), weight * 1, weight * 1.7);
  line(sheer.map(([x, y]) => [x, y + 2.4] as Pt).slice(2, -1), 0.6, 'shade');
  ports(-10.6, -70, 72, 5.4, 1.25);
  /* the dark flank of the hull */
  for (let rule = 0; rule < 6; rule += 1) line([[-79 + rule * 0.9, -6.6 + rule * 1.2], [80 - rule, -6.6 + rule * 1.2]], 0.55, 'dim');
  line([[-79, -4], [-74, -9]], 0.8, 'shade');
  return plate;
}

/** The rowing boat, 88 units long, its bow to the right. The origin lies on the water below the bench. */
export function dinghyPlate(k: number, weight: number): Plate {
  const plate = new Plate();
  const px = (points: readonly Pt[]): Pt[] => scaled(points, k);
  const sheer: Pt[] = [[-41, -11.6], [-20, -7.6], [8, -7.4], [30, -9.8], [47, -15.6]];
  const keel: Pt[] = [[-36, 3], [-18, 6.4], [6, 6.8], [26, 4.8], [43, -2]];
  const [a, b] = [resample(curve(sheer), 31), resample(curve(keel), 31)];
  plate.form(px([...a, ...[...b].reverse()]), weight, weight * 1.9);
  for (const v of [0.22, 0.44, 0.66]) plate.cut(px(a.map((point, index) => mixPt(point, b[index], v))), weight * 0.85, 'line');
  for (let rule = 1; rule < 14; rule += 1) {
    const v = rule / 14;
    plate.cut(px(a.slice(3 + (rule % 3), 27).map((point, index) => mixPt(point, b[index + 3 + (rule % 3)], v))), weight * 0.45, 'shade');
  }
  plate.cut(px(a.map(([x, y]) => [x, y - 1.4] as Pt)), () => weight * 1.5);
  plate.cut(px([a[0], b[0]]), () => weight * 1.4);
  /* an oar lies over the side */
  plate.cut(px([[-12, -9.4], [-52, 1.6]]), () => weight * 1.5);
  plate.form(px(curve([[-49, 0], [-60, 2.2], [-65, 5.2], [-62, 6.2], [-51, 3.2]], true, 5)), weight * 0.8, weight * 1.2);
  return plate;
}

/** The underwater pane and eyepiece are measured from the same bench as the woman. */
export const PANE: Pt = [45, 4];
const EYE: Pt = [32, -28];
export const TUBE_ANGLE = Math.atan2(EYE[0] - PANE[0], PANE[1] - EYE[1]);

export function glassPlate(k: number, weight: number): Plate {
  const plate = new Plate();
  const length = Math.hypot(PANE[0] - EYE[0], PANE[1] - EYE[1]);
  const px = (points: readonly Pt[]): Pt[] => place(points, PANE[0] * k, PANE[1] * k, k, k, TUBE_ANGLE);
  plate.form(px(dense([[-3.6, 0], [-2, -length], [2, -length], [3.6, 0]])), weight, weight * 1.55);
  plate.cut(px([[1.7, -3], [1.4, -18], [1, -length + 2]]), weight * 0.85, 'shade');
  for (const [y, r] of [[-length, 2.7], [-length + 3, 2.3], [-3, 3.8], [0, 4.1]]) {
    plate.form(px(ellipse(0, y, r, r * 0.3, 0, 0, TAU, 20).slice(0, -1)), weight, weight * 1.5);
  }
  /* Fingers curled round the barrel just below the eyepiece. */
  plate.form(px(curve([[-4, -24], [-1, -26], [2, -25.7], [2.3, -22], [0, -21], [-4, -21.5]], true)), weight, weight * 1.2);
  for (const y of [-24.5, -23]) plate.cut(px([[-1.3, y], [1, y + 0.3], [2, y]]), weight);
  return plate;
}

/** The hook at the end of the rope; the origin is the eye that holds the rope. */
export function hookPlate(k: number, weight: number): Plate {
  const plate = new Plate();
  const spine = new Body(scaled([[0, 1.6], [0, 5], [2.6, 8.6], [0.4, 11.6], [-3, 9.8], [-3.4, 7.4]], k), (t) => lerp(0.9, 0.35, smooth(0.5, 1, t)) * k, undefined, 24);
  plate.form(spine.outline(0, 1, 16), weight, weight * 1.4);
  plate.cut(ellipse(0, 0, 1.6 * k, 1.6 * k, 0, 0, TAU, 14), () => weight * 1.3);
  return plate;
}
