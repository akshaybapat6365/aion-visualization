/* From the year 1000 to the year One: preachers, abbots, cathedrals, a press, a door, a desk and a barricade. */

import { fish } from '../aion/fish';
import { Plate as Cloth } from '../crystals/engrave';
import { arm, belt, cloth, foot, head, monk } from '../crystals/people';
import { jupiter, saturn, gear } from '../starClock/clockwork';
import { cardinal, writer } from '../starClock/people';
import { church } from '../undercurrent/church';
import { observatory, workshop } from '../undercurrent/rooms';
import { chapel } from './early';
import type { Draw } from './early';
import { Burin, TAU, arch, box, chance, clamp, curve, ellipse, lerp, pointed, rise } from './tools';
import type { Pt } from './tools';

/** Black under a staff, so that it stands clear of the cloth behind it. */
const clear = (plate: Cloth, [x0, y0]: Pt, [x1, y1]: Pt, half: number): Cloth => plate.cover([[x0 - half, y0], [x1 - half, y1], [x1 + half, y1], [x0 + half, y0]]);

/** Somebody on the way, in a hooded cloak and with a staff; walks to the right. */
export function pilgrim(size: number, w: number, look: { seed?: number; lantern?: boolean; wear?: 'hood' | 'veil' | 'beret' } = {}): Cloth {
  const { seed = 1, lantern = false, wear = 'hood' } = look;
  const plate = new Cloth();
  const hand = { plate, s: size / 7.5, weight: w };
  const at = (x: number, y: number): Pt => [x * hand.s, y * hand.s];
  foot(hand, 0.62, 0, 1);
  foot(hand, -0.74, -0.04, 1);
  /* staff */
  clear(plate, at(1.62, 0.02), at(1.36, -7.2), w * 1.7);
  for (const side of [-0.045, 0.05]) plate.cut([at(1.62 + side, 0.02), at(1.5 + side, -4), at(1.36 + side, -7.2)], () => w * (side > 0 ? 1.3 : 0.8));
  cloth(hand, [[-0.1, -6.3], [-0.72, -5.7], [-0.86, -3.4], [-1.34, -0.4]], [[0.5, -6.25], [0.86, -5.5], [0.72, -3.4], [0.98, -0.34]], { folds: 6, seed, dark: 0.16, hem: 0.1 });
  belt(hand, [-0.8, -3.7], [0.74, -3.75]);
  arm(hand, [[0.36, -5.7], [0.72, -4.6], [1.5, -4.6]], { wide: 1.15, fist: true });
  if (lantern) {
    const [x, y] = [2.1, -4.0];
    plate.cut([at(1.5, -4.6), at(x, y - 0.7), at(x, y - 0.4)], () => w * 1.1);
    plate.form([at(x - 0.3, y + 0.5), at(x - 0.26, y - 0.3), at(x, y - 0.5), at(x + 0.26, y - 0.3), at(x + 0.3, y + 0.5)], w * 0.9, w * 1.5);
    plate.cut(curve([at(x, y + 0.36), at(x - 0.1, y + 0.1), at(x, y - 0.22), at(x + 0.1, y + 0.1), at(x, y + 0.36)]), () => w * 1.4, 'accent');
  }
  head(hand, { x: 0.36, y: -6.16, look: 1, wear, turn: 0.08 });
  return plate;
}

/** A preacher and people who come along the road to hear. */
export const newVoices: Draw = (b) => {
  const { k, w } = b;
  b.bring(pilgrim(76 * k, w * 0.95, { seed: 4 }), -118, 1).bring(pilgrim(84 * k, w * 0.95, { seed: 7, wear: 'veil' }), -86, 3).bring(pilgrim(92 * k, w, { seed: 2, lantern: true }), -50, 5);
  b.bring(monk(108 * k, w), 34, 4);
  b.rubble(12, 60, 7, 3, 6, 8);
};

/** A ring made of a band, from one angle to another. */
function ring(b: Burin, x: number, y: number, r: number, wide: number, from: number, to: number, ink: 'line' | 'accent'): void {
  const arc = (reach: number, a = from, c = to): Pt[] => ellipse(x, y, reach, reach, 0, a, c, Math.max(8, Math.round((Math.abs(c - a) * r) / 3)));
  const shade = ink === 'accent' ? 'accentShade' : 'shade';
  b.plate.cut(b.on(arc(r)), () => (wide + 5) * b.k, 'gap');
  const marks = Math.round((Math.abs(to - from) * r) / 3.2);
  for (let mark = 0; mark <= marks; mark += 1) {
    const angle = lerp(from, to, mark / marks);
    const dark = clamp(0.5 + 0.5 * Math.cos(angle - 0.8));
    if (dark < 0.35) continue;
    b.line([[x + Math.cos(angle) * (r + wide / 2), y + Math.sin(angle) * (r + wide / 2)], [x + Math.cos(angle) * (r + wide / 2 - wide * dark), y + Math.sin(angle) * (r + wide / 2 - wide * dark)]], 0.7, shade);
  }
  b.line(arc(r - wide / 2), 1.1, ink);
  b.line(arc(r + wide / 2), 1.7, ink);
}

/** Abbot Joachim beside the sign of the three ages: three rings that hold one another. The third is gold. */
export const threeRings: Draw = (b) => {
  const { k, w } = b;
  const r = 36;
  const y = -112;
  const xs = [-52, 0, 52];
  const inks = ['line', 'line', 'accent'] as const;
  xs.forEach((x, index) => ring(b, x, y, r, 8, 0, TAU, inks[index]));
  /* where two rings cross, they pass over and under one another in turn */
  const cross = Math.acos(26 / r);
  ring(b, xs[0], y, r, 8, -cross - 0.3, -cross + 0.3, 'line');
  ring(b, xs[1], y, r, 8, -cross - 0.3, -cross + 0.3, 'line');
  /* a low stone on which the rings stand */
  for (const x of [-40, 40]) b.column(x, -8, -70, 5.4, 3);
  b.wall(box(-62, -78, 62, -70), rise(-60, 60, 0, 0.5)).wall(box(-70, -8, 70, 0), rise(-60, 60, 0, 0.6));
  /* the abbot */
  const plate = new Cloth();
  const hand = { plate, s: (118 * k) / 7.5, weight: w };
  const at = (px: number, py: number): Pt => [px * hand.s, py * hand.s];
  foot(hand, 0.4, 0, 1);
  clear(plate, at(-1.5, 0), at(-1.5, -7.5), w * 1.8);
  for (const side of [-0.05, 0.06]) plate.cut([at(-1.5 + side, 0), at(-1.5 + side, -7.5)], () => w * (side > 0 ? 1.4 : 0.8));
  plate.cut(curve(Array.from({ length: 16 }, (_, index) => {
    const t = index / 15;
    const angle = Math.PI + t * 5.2;
    const reach = lerp(0.46, 0.14, t);
    return at(-1.04 + Math.cos(angle) * reach, -7.5 + Math.sin(angle) * reach);
  })), (t) => w * lerp(2.4, 1.2, t));
  cloth(hand, [[-0.44, -6.2], [-0.94, -5.5], [-0.92, -3], [-1.2, -0.3]], [[0.44, -6.2], [0.94, -5.5], [0.92, -3], [1.16, -0.3]], { folds: 7, seed: 12, dark: 0.18, hem: 0.08 });
  arm(hand, [[-0.7, -5.8], [-1.16, -4.8], [-1.5, -5.1]], { wide: 1.2, fist: true });
  arm(hand, [[0.7, -5.8], [1.36, -5.3], [2.05, -5.9]], { wide: 1.2 });
  belt(hand, [-0.92, -3.9], [0.92, -3.9]);
  head(hand, { x: 0.02, y: -6.22, look: 1, wear: 'hood', beard: true });
  b.bring(plate, -118, 4);
};

/** The round fish without bones, in its pool. */
export const roundFish: Draw = (b) => {
  const { k, w } = b;
  b.rubble(-74, -44, 2, 6, 4, 9).rubble(46, 78, 2, 6, 9, 9);
  const pool = curve(b.on([[-62, 4], [-40, -7], [0, -10], [42, -7], [64, 4], [40, 13], [0, 16], [-40, 13]]), true, 10);
  b.plate.form(pool, w, w * 1.7);
  b.water(-50, 50, 0, 11, 6, 3);
  /* it leaps, so that one sees that it is round */
  const [x, y, r] = [0, -52, 21];
  b.wall([[x + r * 0.9, y - 5], [x + r * 1.62, y - 15], [x + r * 1.42, y], [x + r * 1.62, y + 15], [x + r * 0.9, y + 5]], (px) => 0.2 + (px - x - r) / 26, { angle: 0.1, gap: 2.2 });
  b.mass([[x - 8, y - r * 0.9], [x + 2, y - r * 1.36], [x + 14, y - r * 0.8]], () => 0.5, { angle: 1.3, gap: 2.2 });
  const round = ellipse(x, y, r, r, 0, 0, TAU, 60).slice(0, -1);
  b.plate.cover(b.on(round));
  for (let row = -3; row <= 3; row += 1) for (let part = 0; part < 6; part += 1) {
    const [cx, cy] = [x - 5 + part * 5.2 + (row % 2 ? 2.6 : 0), y + row * 5.2];
    if (Math.hypot(cx + 3 - x, cy - y) > r - 3.4 || cx < x - 6) continue;
    b.plate.cut(b.on(ellipse(cx, cy, 2.9, 2.9, 0, -1.4, 1.4, 8)), w * (cx + cy > x + y ? 1.1 : 0.7), 'shade');
  }
  b.plate.contour(b.on(round), w, w * 2);
  b.plate.contour(b.on(ellipse(x - 11, y - 4, 3, 3, 0, 0, TAU, 16).slice(0, -1)), w, w * 1.4);
  b.plate.cover(b.on(ellipse(x - 11, y - 4, 1, 1, 0, 0, TAU, 8)));
  b.stroke([[x - 5, y - 14], [x - 2, y], [x - 6, y + 14]], 1.2).stroke([[x - 20, y + 7], [x - 15, y + 7.6], [x - 12, y + 5]], 1.1);
  /* it shines */
  for (let ray = 0; ray < 18; ray += 1) {
    const angle = Math.PI + (ray / 17) * Math.PI;
    const from = r + 8 + (ray % 2) * 2;
    const to = from + (ray % 2 ? 7 : 13);
    if (Math.cos(angle) > 0.86) continue;
    b.line([[x + Math.cos(angle) * from, y + Math.sin(angle) * from], [x + Math.cos(angle) * to, y + Math.sin(angle) * to]], 1.2, 'accent');
  }
  for (const [dx, dy] of [[-8, 24], [6, 28], [14, 22]] as const) b.stroke([[x + dx, y + dy], [x + dx - 1, y + dy + 5], [x + dx, y + dy + 9]], 1.6);
};

/** A castle on a rock. */
export const castle: Draw = (b) => {
  const tower = (x: number, foot: number, top: number, half: number, point: number): void => {
    b.wall(box(x - half, top, x + half, foot), rise(x - half * 0.6, x + half, -0.04, 1), { thick: 1.9 });
    b.stones(x - half + 1, top + 10, x + half * 0.2, foot, 8, 12, Math.round(x + 90), 0.4);
    b.wall(box(x - half - 2.5, top - 6, x + half + 2.5, top), undefined, { thick: 1.5 });
    if (point) b.wall([[x - half - 4, top - 6], [x, top - 6 - point], [x + half + 4, top - 6]], rise(x - half * 0.6, x + half, 0.04, 1), { angle: 1.3, gap: 2.3 });
    else for (let tooth = 0; tooth < 4; tooth += 1) b.wall(box(x - half - 2 + tooth * (half * 0.58), top - 12, x - half + 3 + tooth * (half * 0.58), top - 6));
    b.windows(x - half, x + half, top + 22, 1, 2.3, 10, 'round');
  };
  tower(58, -52, -122, 11, 30);
  b.house(-4, -52, 44, 42, 26, 0, { seed: 4, door: false, floors: 2 });
  tower(-24, -52, -152, 15, 0);
  b.line([[-24, -164], [-24, -186]], 1.4).wall([[-24, -186], [-24, -176], [-6, -178], [-10, -182], [-4, -187]], () => 0.4, { gap: 2 });
  tower(-66, -40, -96, 11, 26);
  b.wall([[-56, -34], [-56, -78], [50, -78], [50, -40]], rise(-70, 90, 0, 0.7), { thick: 1.8 });
  b.stones(-54, -76, 48, -40, 8, 14, 21, 0.4);
  for (let tooth = 0; tooth < 10; tooth += 1) b.wall(box(-55 + tooth * 10.8, -84, -49 + tooth * 10.8, -78));
  b.hole(pointed(-6, -40, 8, -54, 9), 1.4);
  const rock: Pt[] = curve([[-132, 4], [-104, -10], [-84, -34], [-54, -44], [0, -42], [48, -50], [76, -44], [98, -18], [126, 4]], false, 8);
  b.plate.cover(b.on([...rock, [126, 14], [-132, 14]]));
  crag(b, rock, 4, 90, 17, 10);
  b.plate.cut(b.on(rock), (t) => b.w * lerp(1, 1.9, t));
  b.tree('round', -112, 4, 40, 6).tree('bush', 104, 4, 17, 14).fir(126, 4, 52, 6);
};

/** Short cuts that run down a slope; they stand closer on the side away from the light. */
export function crag(b: Burin, ridge: readonly Pt[], foot: number, count: number, seed: number, lit: number): void {
  const random = chance(seed);
  const total = Math.round(count * Math.max(0.55, b.k));
  for (let index = 0; index < total; index += 1) {
    const spot = Math.min(ridge.length - 2, Math.max(1, Math.round(((index + random()) / total) * (ridge.length - 1))));
    const [x, top] = ridge[spot];
    const fall = ridge[spot + 1][1] - ridge[spot - 1][1];
    const dark = fall > 0;
    if (!dark && random() < 0.55) continue;
    const from = top + (foot - top) * random() * 0.72;
    const long = Math.min(foot - from, lerp(5, 22, random()) * (dark ? 1.3 : 0.65));
    if (long < 3) continue;
    const lean = (dark ? 1 : -1) * long * 0.42 + lit * 0.05;
    b.plate.cut(curve(b.on([[x, from], [x + lean * 0.4, from + long * 0.5], [x + lean, from + long]])), (t) => b.w * (dark ? 1.25 : 0.75) * (1 - 0.7 * t), dark && index % 3 ? 'line' : 'shade');
  }
}

/** A cathedral, taken from chapter 14. */
export const cathedral: Draw = (b) => {
  b.bring(church(0.84 * b.k, b.w), -150, 0);
};

/** Timbered houses, a wall and a gate with its tower. */
export const gothicTown: Draw = (b) => {
  b.house(-128, -4, 34, 50, 34, 22, { seed: 3, floors: 3, beams: true, door: false });
  b.house(-20, -6, 36, 62, 38, 24, { seed: 6, floors: 3, beams: true, door: false });
  b.house(66, -4, 38, 48, 34, 28, { seed: 9, floors: 3, beams: true, door: false });
  b.house(-88, 0, 38, 54, 40, 26, { seed: 11, floors: 3, beams: true });
  b.house(112, 0, 34, 42, 30, 24, { seed: 14, floors: 2, beams: true });
  /* gate tower */
  b.wall(box(16, -112, 52, 0), rise(20, 52, -0.04, 0.95), { thick: 2 }).stones(18, -100, 40, -44, 8.4, 14, 5, 0.42);
  b.wall(box(12, -118, 56, -112), undefined, { thick: 1.6 });
  b.wall([[9, -118], [34, -168], [59, -118]], rise(14, 58, 0.04, 1), { angle: 1.28, gap: 2.4, thick: 1.9 });
  b.line([[34, -168], [34, -180]], 1.5);
  b.hole(pointed(34, 0, 10, -22, 13), 1.6);
  for (const x of [28, 34, 40]) b.line([[x, -26], [x, -11]], 0.8, 'shade');
  b.windows(18, 50, -82, 2, 3, 13, 'point');
  b.plate.contour(b.on(ellipse(34, -56, 7.5, 7.5, 0, 0, TAU, 24).slice(0, -1)), b.w, b.w * 1.6);
  b.line([[34, -56], [34, -61.5]], 1.2).line([[34, -56], [38, -54]], 1.2);
  b.tree('bush', 160, 2, 16, 8);
};

/** Cardinal d'Ailly turns the works of the sky; Saturn runs on the large wheel. */
export const reckoner: Draw = (b) => {
  const { k, w } = b;
  const { plate, axle } = cardinal(118 * k, w);
  const [ax, ay] = [axle[0] / k - 96, axle[1] / k];
  const small = k < 0.8;
  const [gx, gy, r] = [ax + 74, ay - 26, 62];
  b.bring(gear({ r: r * k, teeth: 40, arms: 6, weight: w, swept: false, small }), gx, gy);
  /* the stand of the wheel */
  b.wall([[gx - 5, gy + 6], [gx + 5, gy + 6], [gx + 26, 0], [gx + 15, 0], [gx, gy + 26], [gx - 15, 0], [gx - 26, 0]], rise(gx - 20, gx + 24, 0.1, 0.8));
  b.plate.form(b.on(ellipse(gx, gy, 6, 6, 0, 0, TAU, 20).slice(0, -1)), w, w * 1.8);
  b.bring(gear({ r: 17 * k, teeth: 13, arms: 4, weight: w, swept: false, small, phase: 0.12 }), ax, ay);
  b.bring(plate, -96, 0);
  /* Saturn on the rim, Jupiter across from it */
  b.plate.halo(b.on(ellipse(gx + 38, gy - 52, 13, 13, 0, 0, TAU, 24).slice(0, -1)), 2.5 * k);
  b.bring(saturn(11 * k, w), gx + 38, gy - 52, 1, false, { line: 'accent', shade: 'accentShade' });
  b.plate.halo(b.on(ellipse(gx - 54, gy + 34, 9, 9, 0, 0, TAU, 24).slice(0, -1)), 2 * k);
  b.bring(jupiter(8 * k, w), gx - 54, gy + 34);
};

/** A printing press with its screw, and sheets that hang to dry. */
export const press: Draw = (b) => {
  /* frame */
  b.wall(box(-38, -118, -28, 0), rise(-38, -27, 0.1, 1)).wall(box(28, -118, 38, 0), rise(28, 39, 0.1, 1));
  b.wall(box(-44, -128, 44, -114), rise(-44, 60, 0, 0.7)).wall(box(-30, -84, 30, -75), rise(-30, 40, 0, 0.8));
  b.wall(box(-7, -114, 7, -84), undefined);
  for (let turn = 0; turn < 7; turn += 1) b.line([[-7, -110 + turn * 4], [7, -113 + turn * 4]], 1.1);
  b.wall(box(-9, -75, 9, -62), rise(-9, 10, 0.1, 0.9));
  b.line([[4, -69], [62, -78]], 4.2).line([[6, -69.4], [58, -77.4]], 1.6, 'gap').wall(ellipse(66, -79, 6, 4, -0.15, 0, TAU, 12).slice(0, -1), () => 0.4);
  b.wall(box(-22, -62, 22, -56), undefined, { thick: 1.7 });
  /* bed with the type, on rails */
  b.wall(box(-52, -50, 34, -42), (x, y) => 0.4 + 0.3 * Math.sin(x) + y / 400, { angle: Math.PI / 2, gap: 2.4 });
  b.wall(box(-64, -42, 60, -36), undefined, { thick: 1.7 });
  for (const x of [-58, 48]) b.wall(box(x, -36, x + 7, 0), rise(x, x + 7, 0.1, 0.9));
  b.wall(box(-34, -8, 34, 0), rise(-30, 60, 0, 0.6));
  /* a printed sheet on the open cover */
  b.wall([[-52, -50], [-86, -92], [-82, -96], [-47, -52]], () => 0.4, { angle: 1 });
  /* line with sheets */
  b.line([[-102, -121], [-44, -124]], 0.8, 'shade');
  for (const [x, turn] of [[-97, 0.04], [-70, -0.04]] as const) {
    b.wall([[x, -88 + turn * 40], [x, -120.6], [x + 22, -121.4], [x + 22 + turn * 30, -88]], undefined, { thick: 1.4 });
    for (let row = 0; row < 7; row += 1) b.line([[x + 3.4, -115 + row * 3.7], [x + (row % 3 === 2 ? 13 : 18.6), -115.4 + row * 3.7]], 0.7, 'shade');
  }
  b.line([[-102, -123], [-102, 0]], 2);
};

/** High mountains with snow on the lit side. */
export function peaks(b: Burin, tops: readonly Pt[], foot: number, seed: number): void {
  const random = chance(seed);
  tops.forEach(([x, y]) => {
    const high = foot - y;
    const wide = high * lerp(0.95, 1.25, random());
    const jag = (from: Pt, to: Pt, parts: number): Pt[] => Array.from({ length: parts + 1 }, (_, part) => {
      const t = part / parts;
      const off = part === 0 || part === parts ? 0 : (random() - 0.5) * high * 0.07;
      return [lerp(from[0], to[0], t) + off, lerp(from[1], to[1], t ** 0.86) + off * 0.6] as Pt;
    });
    const left = jag([x, y], [x - wide, foot], 9);
    const right = jag([x, y], [x + wide * 0.95, foot], 9);
    const rib = jag([x, y], [x + wide * 0.16, foot], 7);
    b.plate.cover(b.on([...[...left].reverse(), ...right]));
    /* the side in shadow, cut by lines that run down */
    const dark = b.on([...rib, ...[...right].reverse()]);
    b.plate.hatch(dark, 1.02, 3.2 * Math.max(0.8, b.k), b.w * 0.72, { tone: (_, py) => 0.95 - 0.75 * clamp((py / b.k - y) / high) });
    b.line(rib, 1, 'shade');
    for (let spur = 1; spur < 5; spur += 1) {
      const [sx, sy] = left[spur + 1];
      b.stroke([[lerp(sx, rib[spur][0], 0.62), sy - high * 0.02], [lerp(sx, rib[spur][0], 0.36), sy + high * 0.05], [lerp(sx, rib[spur][0], 0.3), sy + high * 0.15]], 0.9, 'shade');
    }
    b.line(left, 1.2, 'shade').line(right, 1.8, 'shade');
  });
}

/** A hermit's chapel high above a valley. */
export const hermitage: Draw = (b) => {
  peaks(b, [[-96, -120], [92, -148], [8, -176], [150, -104], [-42, -96]], 4, 8);
  const slope: Pt[] = curve([[-150, 4], [-92, -20], [-40, -46], [2, -52], [44, -42], [104, -12], [150, 4]], false, 8);
  b.plate.cover(b.on([...slope, [150, 12], [-150, 12]]));
  crag(b, slope, 4, 46, 9, 6);
  b.plate.cut(b.on(slope), (t) => b.w * lerp(1, 1.8, t));
  b.house(-26, -44, 26, 17, 17, 22, { seed: 2 });
  b.line([[-13, -78], [-13, -90]], 1.4).line([[-17, -86], [-9, -86]], 1.4);
  b.fir(44, -38, 38, 4).fir(62, -30, 46, 7).fir(-62, -34, 40, 2).fir(-84, -22, 48, 11).fir(88, -16, 36, 15);
};

/** The door of a church with a sheet nailed to it. */
export const churchDoor: Draw = (b) => {
  const { k, w } = b;
  /* wall with its courses of stone */
  b.wall([[-78, 0], [-78, -196], [0, -232], [78, -196], [78, 0]], rise(-30, 120, 0, 0.55), { thick: 2 });
  b.stones(-76, -190, 76, -2, 11, 20, 31, 0.36);
  b.wall([[-86, 0], [-86, -120], [-74, -134], [-74, 0]], rise(-86, -72, 0, 0.9)).wall([[74, 0], [74, -134], [86, -120], [86, 0]], rise(72, 88, 0.1, 1));
  b.line([[-84, -192], [0, -238], [84, -192]], 2.4);
  /* round window */
  b.plate.form(b.on(ellipse(0, -188, 19, 19, 0, 0, TAU, 44).slice(0, -1)), w, w * 1.9);
  for (let petal = 0; petal < 8; petal += 1) {
    const angle = (petal / 8) * TAU;
    b.plate.contour(b.on(ellipse(Math.cos(angle) * 11, -188 + Math.sin(angle) * 11, 4.2, 4.2, 0, 0, TAU, 14).slice(0, -1)), w * 0.7, w * 1.2);
  }
  b.plate.contour(b.on(ellipse(0, -188, 4.6, 4.6, 0, 0, TAU, 14).slice(0, -1)), w * 0.7, w * 1.2);
  /* the arches step back into the wall */
  for (const [half, high] of [[58, 66], [50, 57], [42, 48]] as const) {
    const shape = pointed(0, -8, half, -96, high, 14);
    b.plate.cover(b.on(shape));
    b.line(shape, half === 58 ? 2 : 1.4);
    if (half > 42) for (const side of [-1, 1]) for (const shift of [2.4, 5]) b.line([[side * (half - shift), -8], [side * (half - shift), -96]], 0.6, 'shade');
  }
  const frame = pointed(0, -8, 42, -96, 48, 14);
  b.plate.hatch(b.on([...frame]), Math.PI / 2, 2.6, w * 0.56, { tone: (x) => 0.24 + 0.3 * Math.abs(Math.sin((x / k) * 0.39)) + (x / k > 0 ? 0.12 : 0) });
  for (const x of [-32, -21, -10.5, 10.5, 21, 32]) b.line([[x, -8], [x, -96 - 46 * (1 - Math.abs(x) / 42) ** 0.62]], 0.9);
  b.line([[0, -8], [0, -143]], 1.8);
  /* iron bands */
  for (const y of [-34, -100]) for (const side of [-1, 1]) {
    b.stroke([[side * 41, y], [side * 22, y], [side * 9, y - 5]], 3).stroke([[side * 24, y], [side * 14, y + 6], [side * 9, y + 5]], 2);
  }
  b.plate.contour(b.on(ellipse(8, -58, 4, 5, 0, 0, TAU, 14).slice(0, -1)), w, w * 1.6);
  /* the sheet */
  const sheet: Pt[] = [[-27, -45], [-26, -88], [-4, -90], [-3, -47], [-8, -42]];
  b.plate.halo(b.on(sheet), 1.5 * k);
  b.wall(sheet, undefined, { ink: 'accent', thin: 1.2, thick: 1.9 });
  for (let row = 0; row < 9; row += 1) b.line([[-23, -83 + row * 4.2], [row % 4 === 3 ? -13 : -7, -83.4 + row * 4.2]], 0.85, 'accentShade');
  for (const x of [-22, -8]) b.plate.cover(b.on(ellipse(x, -87, 1.6, 1.6, 0, 0, TAU, 8)));
  for (const x of [-22, -8]) b.plate.contour(b.on(ellipse(x, -87.4, 1.3, 1.3, 0, 0, TAU, 8).slice(0, -1)), w, w * 1.4, 'accent');
  /* steps, and the hammer that lies on them */
  b.wall(box(-70, -8, 70, -4), undefined, { thick: 1.5 }).wall(box(-80, -4, 80, 1), rise(-60, 120, 0, 0.5), { thick: 1.6 });
  b.line([[-22, -10], [14, -13.4]], 3.4).line([[-20, -10.2], [12, -13.2]], 1.2, 'gap');
  b.wall([[11, -8.4], [12, -20], [19, -20.6], [20, -8.8]], rise(11, 20, 0.1, 0.9));
};

/** Nostradamus at his desk under a window with stars. */
export const seer: Draw = (b) => {
  const { k, w } = b;
  /* the wall of the room, broken off like the edge of a cut */
  const window = pointed(52, -86, 25, -142, 28, 10);
  b.stones(-74, -178, 24, -30, 11, 22, 8, 0.2);
  b.plate.cover(b.on(window));
  b.line([...window, window[0]], 2.2).line(pointed(52, -89, 21, -142, 24, 10), 0.8, 'shade');
  b.line([[52, -86], [52, -168]], 1.6).line([[28, -118], [76, -118]], 1.3);
  b.wall(box(22, -86, 82, -80), undefined, { thick: 1.7 });
  for (const [x, y, r] of [[40, -138, 4.6], [64, -150, 3.6], [62, -130, 2.8], [42, -104, 3], [66, -102, 4.2]] as const) star(b, x, y, r, r > 4 ? 'accent' : 'line');
  /* shelf with books */
  b.wall(box(-84, -128, -22, -123), undefined, { thick: 1.6 });
  const random = chance(6);
  for (let x = -82; x < -30; ) {
    const wide = lerp(4.6, 8.6, random());
    const tall = lerp(18, 28, random());
    b.wall(box(x, -128 - tall, x + wide, -128), rise(x, x + wide, 0.1, 0.8), { thick: 1.1, gap: 2.1 });
    b.line([[x, -128 - tall * 0.76], [x + wide, -128 - tall * 0.76]], 0.8);
    x += wide + (random() < 0.2 ? 4 : 0);
  }
  b.bring(writer(122 * k, w).plate, -18, 0);
};

/** A star of four long and four short points. */
export function star(b: Burin, x: number, y: number, r: number, ink: 'line' | 'accent' = 'line'): void {
  for (let ray = 0; ray < 4; ray += 1) {
    const angle = (ray * Math.PI) / 4;
    const long = ray % 2 ? r * 0.5 : r;
    b.plate.cut(b.on([-1, -0.5, 0, 0.5, 1].map((t) => [x + Math.cos(angle) * long * t, y + Math.sin(angle) * long * t] as Pt)), (t) => b.w * (ray % 2 ? 0.8 : 1.7) * (1 - 0.86 * Math.abs(2 * t - 1)), ink);
  }
}

/** The furnace of the alchemists, from chapter 14. */
export const alchemy: Draw = (b) => {
  b.bring(workshop(0.75 * b.k, b.w, false));
};

/** The tiny fish in the middle of the great sea. */
export const tinyFish: Draw = (b) => {
  const { k, w } = b;
  const one = fish({ length: 34 * k, height: 5.4 * k, spine: [[0, 0.1], [0.3, -0.06], [0.7, 0.02], [1, 0.16]], scale: 4, weight: w * 0.85 });
  b.water(-34, 60, 3, 16, 12, 3);
  for (const [r, share] of [[26, 1], [38, 0.7]] as const) b.plate.cut(b.on(ellipse(2, 4, r, r * 0.2, 0, 0.2, Math.PI * 1.9, 40)), (t) => w * share * (0.5 + 0.7 * Math.sin(Math.PI * t)));
  b.bring(one.plate, -17, -19, 1, false, { line: 'accent', shade: 'accentShade' }, -0.1);
  for (const [x, y] of [[-9, -4], [5, -3], [13, -7]] as const) b.stroke([[x, y], [x - 0.6, y + 3], [x, y + 6]], 1.4);
};

/** A ship on the great sea; below it a tiny fish. */
export const openSea: Draw = (b) => {
  const hull = (t: number): Pt => [lerp(-44, 40, t), -13 + 10 * (2 * t - 0.86) ** 2 * -1];
  const deck: Pt[] = Array.from({ length: 15 }, (_, index) => hull(index / 14));
  for (const [x, foot, top] of [[-22, -18, -104], [6, -18, -118], [28, -18, -88]] as const) b.line([[x, foot], [x, top]], 2);
  const sail = (x: number, top: number, wide: number, tall: number): void => {
    const shape: Pt[] = curve([[x - wide / 2, top], [x, top + 1], [x + wide / 2, top], [x + wide * 0.66, top + tall * 0.5], [x + wide * 0.54, top + tall], [x + wide * 0.1, top + tall * 0.9], [x - wide * 0.46, top + tall], [x - wide * 0.32, top + tall * 0.5]], true, 6);
    b.plate.cover(b.on(shape));
    b.plate.hatch(b.on(shape), Math.PI / 2 - 0.08, 2.5, b.w * 0.56, { bend: 0.1, tone: (px, py) => 0.06 + 0.7 * clamp((px / b.k - x + wide * 0.1) / wide) + 0.12 * Math.sin(py / 6) });
    b.plate.contour(b.on(shape), b.w * 0.8, b.w * 1.7);
    b.line([[x - wide / 2 - 2, top], [x + wide / 2 + 2, top]], 1.7);
  };
  sail(-23, -98, 26, 28);
  sail(5, -112, 32, 32);
  sail(27, -84, 22, 24);
  sail(-23, -66, 30, 32);
  sail(5, -76, 38, 40);
  b.wall([[28, -56], [52, -34], [28, -28]], (x) => 0.1 + (x - 28) / 40, { angle: 1.2 });
  b.stroke([[-22, -104], [-34, -106], [-42, -101]], 2.4).stroke([[6, -118], [-6, -121], [-15, -115]], 2.6);
  b.wall([[-50, -28], [-46, -4], [-38, 5], [32, 5], [44, -6], [56, -20], [38, -15], [-28, -15], [-30, -28]], (_, y) => 0.1 + (y + 26) / 38, { gap: 2.4, thick: 2 });
  b.line(deck.map(([x, y]) => [x, y + 9] as Pt), 1);
  for (let port = 0; port < 5; port += 1) b.hole(box(-34 + port * 13, -10, -30 + port * 13, -6), 0.8);
  b.water(-150, 160, 5, 19, 6, 4);
};

/** A village church and a house for the stars; the ground between them has split. */
export const twoTowers: Draw = (b) => {
  const left = new Burin(b.k, b.w);
  chapel({ tower: 88, long: 44, round: true, seed: 7 })(left);
  b.bring(left.plate, -128, 0);
  b.bring(observatory(0.82 * b.k, b.w), 92, 0);
  b.tree('round', -168, 0, 52, 15);
  const crack: Pt[] = [[-18, 0], [-10, 7], [-16, 13], [-6, 21], [-11, 28], [-3, 36], [2, 27], [-1, 20], [8, 13], [4, 6], [14, 0]];
  b.plate.cover(b.on(crack));
  b.plate.cut(b.on(crack.slice(0, 6)), () => b.w * 1.4);
  b.plate.cut(b.on(crack.slice(5)), () => b.w * 2);
};

/** A barricade of paving stones, barrels, planks and a cart; a flag with the number of the new year stands on it. */
export const barricade: Draw = (b) => {
  const { k, w } = b;
  /* street behind */
  b.house(98, 0, 42, 74, 28, 20, { seed: 19, floors: 4 });
  /* pikes */
  for (const [x0, y0, x1, y1] of [[-52, -30, -76, -118], [54, -30, 82, -112], [70, -20, 104, -98]] as const) {
    b.line([[x0, y0], [x1, y1]], 1.9);
    const angle = Math.atan2(y1 - y0, x1 - x0);
    b.wall([[x1 - Math.sin(angle) * 3, y1 + Math.cos(angle) * 3], [x1 + Math.cos(angle) * 15, y1 + Math.sin(angle) * 15], [x1 + Math.sin(angle) * 3, y1 - Math.cos(angle) * 3]]);
  }
  /* flag */
  b.line([[-4, -40], [0, -186]], 2.6).line([[-3.4, -44], [0.4, -180]], 0.9, 'gap');
  const wave = (t: number, low: number): Pt => [1 + 78 * t, -178 + low * 48 + 6 * Math.sin(t * 6.4 + low * 0.5) * (0.3 + t) + 3 * t];
  const cloth0 = Array.from({ length: 25 }, (_, index) => wave(index / 24, 0));
  const cloth1 = Array.from({ length: 25 }, (_, index) => wave(index / 24, 1));
  const flag = b.on([...cloth0, ...[...cloth1].reverse()]);
  b.plate.cover(flag);
  for (let row = 1; row < 60; row += 1) {
    const t = row / 60;
    if (t > 0.3 && t < 0.7) continue;
    const dark = 0.5 + 0.5 * Math.cos(t * 6.4 + 0.3);
    b.plate.cut(b.on([wave(t, 0.02), wave(t, 0.5), wave(t, lerp(0.5, 0.98, dark))]), () => w * lerp(0.4, 0.95, dark), 'shade');
  }
  for (const t of [0.32, 0.68]) b.line([wave(t, 0), wave(t, 0.5), wave(t, 1)], 1);
  b.plate.contour(flag, w * 0.9, w * 1.8);
  /* the I of the Year One */
  const one: Pt[] = [[0.43, 0.18], [0.57, 0.18], [0.57, 0.27], [0.53, 0.27], [0.53, 0.73], [0.57, 0.73], [0.57, 0.82], [0.43, 0.82], [0.43, 0.73], [0.47, 0.73], [0.47, 0.27], [0.43, 0.27]];
  b.plate.contour(b.on(one.map(([t, low]) => wave(t, low))), w * 1.8, w * 2.2, 'accent');
  /* the cap on the pole */
  b.mass([[-9, -183], [-10, -192], [-4, -203], [7, -206], [14, -199], [12, -193], [7, -196], [8, -183]], (x) => 0.2 + (x + 8) / 26, { ink: 'accent', thin: 1.1, thick: 1.9 });
  /* cart on its side */
  b.wall([[34, -14], [44, -62], [52, -60], [44, -12]], () => 0.5, { angle: 1.4 });
  const wheel = (x: number, y: number, r: number, squeeze: number, turn: number): void => {
    const rim = (reach: number): Pt[] => ellipse(x, y, reach * squeeze, reach, turn, 0, TAU, 40).slice(0, -1);
    b.plate.cover(b.on(rim(r)));
    for (let spoke = 0; spoke < 10; spoke += 1) {
      const angle = (spoke / 10) * TAU;
      const [px, py] = ellipse(x, y, r * 0.84 * squeeze, r * 0.84, turn, angle, angle + 0.01, 1)[0];
      b.line([[x, y], [px, py]], 1.7);
    }
    b.plate.contour(b.on(rim(r)), w, w * 1.8);
    b.plate.contour(b.on(rim(r * 0.83)), w * 0.8, w * 1.4);
    b.plate.form(b.on(rim(r * 0.2)), w, w * 1.6);
  };
  wheel(50, -44, 29, 0.86, 0.2);
  /* barrels */
  const barrel = (x: number, y: number, tall: number, half: number): void => {
    const side = (way: number): Pt[] => Array.from({ length: 11 }, (_, index) => {
      const t = index / 10;
      return [x + way * half * (0.82 + 0.18 * Math.sin(Math.PI * t)), y - tall * t] as Pt;
    });
    const shape = [...side(-1), ...side(1).reverse()];
    b.plate.cover(b.on(shape));
    for (const v of [-0.6, -0.2, 0.2, 0.55, 0.8]) b.line(Array.from({ length: 9 }, (_, index) => [x + v * half * (0.82 + 0.18 * Math.sin((Math.PI * index) / 8)), y - (tall * index) / 8] as Pt), v > 0.3 ? 1.1 : 0.7, 'shade');
    b.plate.contour(b.on(shape), w, w * 1.9);
    for (const t of [0.14, 0.3, 0.7, 0.86]) b.line(ellipse(x, y - tall * t, half * (0.82 + 0.18 * Math.sin(Math.PI * t)), half * 0.2, 0, 0, Math.PI, 12), 1.4);
    b.plate.form(b.on(ellipse(x, y - tall, half * 0.82, half * 0.2, 0, 0, TAU, 24).slice(0, -1)), w, w * 1.4);
  };
  barrel(-44, -20, 42, 16);
  barrel(-12, -24, 42, 17);
  barrel(20, -20, 40, 16);
  barrel(-70, 0, 38, 15);
  /* planks thrown across */
  for (const [x0, y0, x1, y1] of [[-86, -6, -20, -50], [4, -30, 84, -12], [-58, -36, 24, -20]] as const) {
    const angle = Math.atan2(y1 - y0, x1 - x0);
    const [nx, ny] = [-Math.sin(angle) * 3.4, Math.cos(angle) * 3.4];
    b.wall([[x0 - nx, y0 - ny], [x1 - nx, y1 - ny], [x1 + nx, y1 + ny], [x0 + nx, y0 + ny]], (x) => 0.3 + 0.2 * Math.sin(x / 6), { angle, gap: 2.1, thick: 1.8 });
  }
  b.rubble(-104, 104, 2, 20, 23, 12);
};
