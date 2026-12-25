/* What lies in the sea and on the shore: the cup, Leviathan, the wave with the child, the island, ropes; and the dragon of the stars. */

import { Body, Plate, TAU, chance, clamp, curve, ellipse, lerp, place, profile, smooth } from './engrave';
import type { Ink, Pt } from './engrave';
import { fin, minnow, scales } from './fish';
import { cloth, infant } from './people';

/** The cup of blessing, with fishes that swim around it under the rim. It stands on y = 0. */
export function cup(h: number, weight: number): Plate {
  const plate = new Plate();
  const radius = profile([0.27, 0.25, 0.12, 0.05, 0.045, 0.1, 0.05, 0.07, 0.2, 0.31, 0.365, 0.385, 0.39, 0.385].map((r) => r * h));
  const side = (way: number): Pt[] => Array.from({ length: 61 }, (_, index) => [way * radius(index / 60), (-h * index) / 60] as Pt);
  const flat = 0.2;
  const foot = ellipse(0, 0, radius(0), radius(0) * flat, 0, 0, Math.PI, 24);
  const outline: Pt[] = [...side(-1), ...side(1).reverse(), ...foot];
  plate.cover(outline);
  plate.cover(ellipse(0, -h, radius(1), radius(1) * flat));
  const rows = Math.round(h / 2.7);
  for (let row = 1; row < rows; row += 1) {
    const t = row / rows;
    const r = radius(t);
    const wait = [0.2, 0.66, 0.4, 0.82][row % 4];
    if (t > 0.7 && t < 0.93) continue;
    plate.broken(16, (k) => {
      const angle = Math.PI * (1 - k);
      const v = Math.cos(angle);
      return [[v * r, -h * t + Math.sin(angle) * r * flat], 0.5 + v * 0.62 - 0.25 * Math.sin(angle) - wait];
    }, weight * 0.62);
  }
  for (const t of [0.7, 0.93]) plate.cut(ellipse(0, -h * t, radius(t), radius(t) * flat, 0, 0, Math.PI, 24), weight);
  /* the fishes go round the cup, so the outer ones are seen from the side of the curve */
  for (const angle of [-0.86, 0, 0.86]) {
    const r = radius(0.82);
    const x = Math.sin(angle) * r;
    const y = -h * 0.815 + Math.cos(angle) * r * flat;
    const long = h * 0.25;
    plate.add(minnow(long, weight * 0.95, 4), x - (long / 2) * Math.cos(angle), y, Math.cos(angle), 1, -angle * 0.16, { line: 'accent' });
  }
  plate.cut(side(-1), (t) => weight * (0.9 + 0.2 * t));
  plate.cut(side(1), () => weight * 1.9);
  plate.cut(foot, () => weight * 1.6);
  const rim = ellipse(0, -h, radius(1), radius(1) * flat).slice(0, -1);
  plate.contour(rim, weight, weight * 1.5);
  plate.hatch(ellipse(0, -h, radius(1) * 0.93, radius(1) * flat * 0.8), 0, 2.2, weight * 0.55, { tone: (x) => 0.35 - x / h });
  return plate;
}

/** Leviathan: a great fish with closed jaws. The nose lies at the origin, the body runs to the right. */
export function leviathan(long: number, weight: number, scale: number): { plate: Plate; body: Body } {
  const plate = new Plate();
  const spine: Pt[] = [[0.17, 0.005], [0.3, -0.03], [0.46, 0.02], [0.63, 0.075], [0.79, 0.02], [0.9, -0.12]].map(([x, y]) => [x * long, y * long] as Pt);
  const body = new Body(spine, profile([0.098, 0.115, 0.118, 0.11, 0.094, 0.074, 0.053, 0.034, 0.02].map((w) => w * long)), profile([0.1, 0.112, 0.11, 0.1, 0.084, 0.066, 0.047, 0.031, 0.02].map((w) => w * long)), 90);
  const root = body.at(1, 0);
  const tip = (x: number, y: number): Pt => [root[0] + x * long, root[1] + y * long];
  fin(plate, [body.at(0.97, -0.9), body.at(1, 0), body.at(0.97, 0.9)], [tip(-0.075, -0.17), tip(0.0, -0.085), tip(0.045, -0.06), tip(0.075, -0.03), tip(0.13, 0.05)], 18, weight);
  /* a spiny comb along the back */
  const spines = 13;
  for (let index = spines - 1; index >= 0; index -= 1) {
    const u = 0.04 + index * 0.066;
    const high = long * 0.052 * Math.sin(Math.PI * clamp(0.18 + index / 15));
    const [x, y] = body.at(u + 0.055, -1);
    const [nx, ny] = body.normal(u + 0.055);
    const spike = curve([body.at(u, -0.95), [(body.at(u, -1)[0] + x) / 2 - nx * high * 0.72, (body.at(u, -1)[1] + y) / 2 - ny * high * 0.72], [x - nx * high * 1.25, y - ny * high * 1.25], [x - nx * high * 0.4, y - ny * high * 0.4], body.at(u + 0.062, -0.95)], false, 5);
    plate.cover(spike);
    plate.cut(spike, weight * 1.1);
    plate.cut([body.at(u + 0.03, -1), [x - nx * high, y - ny * high]], weight * 0.6, 'shade');
  }
  const below = (u: number, back: number, down: number): Pt => {
    const [x, y] = body.at(u, 1);
    return [x + back * long, y + down * long];
  };
  fin(plate, [body.at(0.56, 0.9), body.at(0.66, 0.9)], [below(0.6, 0.02, 0.075), below(0.7, 0.03, 0.045)], 7, weight * 0.9);
  plate.cover(body.outline());
  scales(plate, body, () => 0.03, 0.985, scale, weight * 0.8);
  plate.rails(body, 0, 1, weight, weight * 2.1);
  /* head: the teeth of the upper jaw close over the lower one */
  const h = long * 0.2;
  const put = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [x * h, y * h] as Pt);
  const upperLip: Pt[] = [[-0.03, 0.0], [0.12, 0.09], [0.3, 0.1], [0.5, 0.13], [0.7, 0.24]];
  const lowerLip: Pt[] = [[0.7, 0.24], [0.5, 0.17], [0.3, 0.145], [0.14, 0.14], [0.03, 0.12]];
  const top = [...curve(put([[1.02, -0.5], [0.8, -0.58], [0.6, -0.55], [0.44, -0.44], [0.26, -0.33], [0.06, -0.24], [-0.06, -0.1], [-0.03, 0.0]]), false, 8), ...curve(put(upperLip), false, 8).slice(1)];
  const low = [...curve(put(lowerLip), false, 8), ...curve(put([[0.03, 0.12], [0.06, 0.24], [0.26, 0.38], [0.6, 0.48], [1.02, 0.5]]), false, 8).slice(1)];
  const skull: Pt[] = [...top, ...low.slice(1)];
  plate.cover(skull);
  plate.hatch(skull, -0.5, Math.max(2.3, h * 0.026), weight * 0.6, { bend: 0.07, tone: (x, y) => 0.12 + 0.85 * smooth(0, 0.5, y / h) + 0.35 * smooth(0.65, 1, x / h) - (y < 0 ? 0.1 : 0) });
  plate.cut(top, (t) => weight * lerp(1.1, 1.7, t));
  plate.cut(low, (t) => weight * lerp(1.5, 2.3, t));
  const lip = curve(put(upperLip), false, 8);
  for (let index = 2; index < lip.length - 7; index += 3) {
    const [x, y] = lip[index];
    const [x2, y2] = lip[index + 2];
    const high = h * (index % 2 ? 0.13 : 0.1);
    plate.form([[x, y], [(x + x2) / 2 + 0.01 * h, (y + y2) / 2 + high], [x2, y2]], weight * 0.7, weight * 1.1);
  }
  const gill = curve(put([[1.0, -0.52], [1.12, -0.2], [1.12, 0.14], [1.0, 0.5]]), false, 9);
  plate.cut(gill, weight * 2);
  plate.cut(place(gill, -0.1 * h, 0, 0.98, 0.9), weight);
  const eye: Pt = [0.52 * h, -0.27 * h];
  plate.form(ellipse(eye[0], eye[1], 0.105 * h, 0.095 * h).slice(0, -1), weight, weight * 1.7);
  plate.cut(ellipse(eye[0], eye[1], 0.02 * h, 0.02 * h, 0, 0, TAU, 10), () => 0.05 * h);
  plate.cut(curve(put([[0.36, -0.3], [0.44, -0.4], [0.58, -0.42], [0.7, -0.33]])), weight * 2);
  plate.cut(curve(put([[0.05, -0.14], [0.09, -0.17], [0.14, -0.14], [0.11, -0.1]])), weight * 1.3);
  /* breast fin over the flank */
  const joint = body.at(0.12, 0.45);
  const reach = (x: number, y: number): Pt => [joint[0] + x * long, joint[1] + y * long];
  fin(plate, [reach(0, -0.012), reach(0.004, 0.02)], [reach(0.125, 0.03), reach(0.13, 0.085), reach(0.075, 0.115)], 9, weight);
  return { plate, body };
}

/** A wave that curls to the left and carries the child in its hollow. */
export function wave(h: number, weight: number): Plate {
  const plate = new Plate();
  const back: Pt[] = [[1.5, 0.12], [1.05, -0.06], [0.7, -0.36], [0.42, -0.74], [0.08, -0.98], [-0.26, -0.98], [-0.5, -0.8], [-0.55, -0.6]];
  const face: Pt[] = [[-1.6, 0.14], [-1.0, 0.0], [-0.42, -0.08], [-0.02, -0.26], [0.1, -0.5], [0.0, -0.7], [-0.2, -0.79], [-0.42, -0.7]];
  const folds = Math.max(9, Math.round(h / 11));
  cloth({ plate, s: h, weight }, face, back, { folds, seed: 41, hem: 0.02, start: [0, 0.35], sway: 0.012, dark: -0.12, open: true });
  /* foam: the crest breaks into small hooks that lean the way the wave falls */
  const random = chance(17);
  const crest = curve(back.map(([x, y]) => [x * h, y * h] as Pt), false, 14);
  for (let index = 34; index < crest.length - 1; index += 2) {
    const [x, y] = crest[index];
    const [x2, y2] = crest[index + 1];
    const way = Math.atan2(y2 - y, x2 - x);
    const size = h * lerp(0.05, 0.11, random()) * smooth(30, 52, index);
    const hook: Pt[] = [[0, 0], [0.5, 0.34], [1.05, 0.3], [1.3, -0.02], [1.12, -0.26], [0.92, -0.12]];
    const lip: Pt[] = [[0, 0.02], [0.45, 0.02], [0.8, 0.06], [0.95, -0.06], [0.92, -0.12]];
    const put = (points: readonly Pt[]): Pt[] => curve(place(points.map(([px, py]) => [px * size, py * size] as Pt), x, y, 1, 1, way - 0.35 + random() * 0.4), false, 5);
    const outer = put(hook);
    plate.cover([...outer, ...put(lip).reverse()]);
    plate.cut(outer, (t) => weight * lerp(1.5, 0.7, t));
    plate.cut(put(lip), weight * 0.75);
  }
  plate.add(infant(h * 0.72, weight * 1.15, true), -0.13 * h, -0.292 * h, 1, 1, 0.54, { line: 'accent' });
  /* the water in front of the child */
  for (let row = 0; row < 5; row += 1) {
    const y = (-0.06 + row * 0.035) * h;
    const x0 = (-1.05 - row * 0.12) * h;
    const x1 = (0.05 + row * 0.1) * h;
    plate.cut(Array.from({ length: 25 }, (_, index) => {
      const t = index / 24;
      return [lerp(x0, x1, t), y + Math.sin(t * 9 + row * 1.7) * h * 0.012 - Math.sin(Math.PI * t) * h * 0.035] as Pt;
    }), weight * (1 - row * 0.08), row % 2 ? 'shade' : 'line');
  }
  return plate;
}

/** A low island of rock and grass; the people of the story stand on it. The ground lies on y = 0. */
export function island(half: number, depth: number, weight: number): Plate {
  const plate = new Plate();
  const random = chance(77);
  const top: Pt[] = [];
  const foot: Pt[] = [];
  const parts = 44;
  for (let part = 0; part <= parts; part += 1) {
    const t = part / parts;
    const x = lerp(-half, half, t);
    const swell = Math.min(1, 7 * Math.min(t, 1 - t));
    top.push([x, depth * (0.62 - 0.62 * smooth(0, 1, swell)) + (random() - 0.5) * depth * 0.09 - depth * 0.08]);
    foot.push([x * 1.02, depth * (0.62 + 0.38 * smooth(0, 1, swell)) + Math.sin(part * 1.3) * depth * 0.05]);
  }
  const outline = [...curve(top, false, 4), ...curve(foot, false, 4).reverse()];
  plate.cover(outline);
  plate.hatch(outline, 0.04, Math.max(2, depth * 0.085), weight * 0.75, { bend: 0.004, tone: (x, y) => 0.12 + 0.75 * (y / depth) + 0.3 * smooth(0, 1, x / half) + 0.22 * Math.sin(x * 0.07 + y * 0.3) });
  plate.cut(curve(top, false, 4), weight * 1.3);
  for (let row = 0; row < 26; row += 1) {
    const x = lerp(-0.94, 0.94, random()) * half;
    const y = depth * lerp(0.02, 0.6, random());
    for (let blade = 0; blade < 4; blade += 1) {
      const lean = (blade - 1.5) * depth * 0.07;
      plate.cut(curve([[x + blade * 1.4, y], [x + blade * 1.4 + lean * 0.4, y - depth * 0.13], [x + blade * 1.4 + lean, y - depth * (0.17 + 0.08 * random())]]), weight * 0.7);
    }
  }
  for (let stone = 0; stone < 9; stone += 1) {
    const x = lerp(-0.9, 0.9, random()) * half;
    const y = depth * lerp(0.35, 0.85, random());
    const r = depth * lerp(0.07, 0.13, random());
    const shape = ellipse(x, y, r * 1.6, r).slice(0, -1);
    plate.form(shape, weight * 0.7, weight * 1.4);
    plate.hatch(shape, 0.5, 2, weight * 0.5, { tone: (px, py) => 0.4 + (px - x + py - y) / (2 * r) });
  }
  return plate;
}

/** A rope of twisted strands along a line. */
export function rope(points: readonly Pt[], wide: number, weight: number, ink: Ink = 'accent'): Plate {
  const plate = new Plate();
  const body = new Body(points, () => wide / 2, undefined, 90);
  plate.cover(body.outline(0, 1, 70));
  const turns = Math.max(4, Math.round(body.length / (wide * 0.62)));
  const lean = (0.72 * wide) / body.length;
  for (let turn = 0; turn < turns; turn += 1) {
    const u = (turn + 0.5) / turns;
    plate.cut([-1, -0.6, 0, 0.6, 1].map((v) => body.at(u + lean * (v * 0.75 + 0.25 * v ** 3), v)), weight * 0.95, ink);
    /* each strand is outlined by its own small bulge */
    for (const side of [-1, 1]) {
      const from = u + side * lean;
      const swell = [0, 0.5, 1].map((k) => {
        const [x, y] = body.at(from + k / turns, side);
        const [nx, ny] = body.normal(from + k / turns);
        const up = side * wide * 0.1 * Math.sin(Math.PI * k);
        return [x + nx * up, y + ny * up] as Pt;
      });
      plate.cut(swell, () => weight * (side > 0 ? 1.1 : 0.85), ink);
    }
    plate.cut([body.at(u + lean * 0.75, 0.4), body.at(u + lean * 0.95, 0.85)], weight * 0.6, ink);
  }
  return plate;
}

/** The dragon of Revelation 12, a winding body set with stars. It looks to the left. */
export function dragon(long: number, weight: number): Plate {
  const plate = new Plate();
  const spine: Pt[] = [];
  for (let part = 0; part <= 40; part += 1) {
    const t = part / 40;
    spine.push([(0.12 + 0.88 * t) * long, (0.105 * Math.sin(t * 11.2 + 2.2) * (0.5 + 0.7 * t) - 0.02) * long]);
  }
  const body = new Body(spine, profile([0.042, 0.047, 0.053, 0.055, 0.049, 0.04, 0.029, 0.017, 0.004].map((w) => w * long)), undefined, 110);
  plate.cover(body.outline(0, 1, 90));
  scales(plate, body, () => 0.02, 0.93, Math.max(4.4, long * 0.024), weight * 0.75);
  plate.rails(body, 0, 1, weight * 0.9, weight * 1.7);
  for (let index = 2; index < 26; index += 1) {
    const u = index / 28;
    const [x, y] = body.at(u + 0.012, -1);
    const [nx, ny] = body.normal(u);
    const high = long * 0.022;
    plate.cut([body.at(u, -1), [x - nx * high, y - ny * high], body.at(u + 0.026, -1)], weight * 0.8);
  }
  const [hx, hy] = body.at(0.02, 0);
  const h = long * 0.19;
  const put = (points: readonly Pt[]): Pt[] => place(points.map(([x, y]) => [x * h, y * h] as Pt), hx, hy, 1, 1, 0.12);
  const skull = [
    ...curve(put([[0.12, -0.24], [-0.2, -0.36], [-0.44, -0.26], [-0.78, -0.24], [-0.98, -0.14], [-0.86, -0.02], [-0.5, 0.0], [-0.3, 0.06]]), false, 7),
    ...curve(put([[-0.3, 0.06], [-0.56, 0.16], [-0.84, 0.26], [-0.8, 0.34], [-0.44, 0.34], [0.1, 0.24]]), false, 7).slice(1),
  ];
  plate.form(skull, weight * 0.9, weight * 1.8);
  plate.hatch(skull, 0.4, 2.2, weight * 0.6, { tone: (x, y) => 0.4 + (y - hy) / (0.6 * h) });
  const ball = put([[-0.38, -0.16]])[0];
  plate.cut(ellipse(ball[0], ball[1], 0.02 * h, 0.02 * h, 0, 0, TAU, 8), () => Math.max(1.2, 0.07 * h));
  for (const x of [-0.8, -0.66, -0.52]) plate.cut(put([[x - 0.04, -0.01], [x, 0.11], [x + 0.04, 0]]), weight * 0.9);
  for (const lean of [0, 0.16]) plate.cut(curve(put([[-0.08 + lean, -0.3], [0.12 + lean, -0.52], [0.42 + lean, -0.6]])), (t) => weight * 2.2 * (1 - 0.8 * t));
  plate.cut(curve(put([[-0.6, 0.12], [-0.9, 0.1], [-1.12, 0.02], [-1.2, 0.08]])), weight * 1.1, 'accent');
  return plate;
}
