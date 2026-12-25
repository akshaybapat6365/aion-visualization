/* The boulder, the self: closed, opened like a cave, or shrunk to a ball. Its middle lies at 0, 0. */

import { Plate, TAU, chance, clamp, curve, ellipse, inside, lerp } from './engrave';
import type { Pt } from './engrave';
import { hat } from './ego';

/** Radius of the outline in this direction, in parts of the size. */
function rough(angle: number): number {
  return 1 + 0.018 * Math.sin(angle * 3 + 0.8) + 0.013 * Math.sin(angle * 5 + 2.1) + 0.008 * Math.sin(angle * 9 + 0.4) + 0.005 * Math.sin(angle * 17);
}

const rimOf = (r: number, count = 110): Pt[] => Array.from({ length: count }, (_, index) => {
  const angle = (index / count) * TAU;
  const out = r * rough(angle);
  return [Math.cos(angle) * out, Math.sin(angle) * out * 0.965] as Pt;
});

/** Lines that lie round the stone like the grain of old rock, with pits and cracks. */
function grain(plate: Plate, r: number, weight: number, dark: (x: number, y: number) => number, gap: number): void {
  const rim = rimOf(r, 90);
  const rows = Math.round((2 * r) / gap);
  const lean = -0.34;
  const cos = Math.cos(lean);
  const sin = Math.sin(lean);
  for (let row = 1; row < rows; row += 1) {
    const v = -1 + (2 * row) / rows;
    const half = Math.sqrt(1 - v * v);
    const parts = Math.max(8, Math.round((half * r) / 2.6));
    const wait = [0.12, 0.54, 0.3, 0.7][row % 4];
    plate.broken(parts, (t) => {
      const u = -half + 2 * half * t;
      const bow = 0.3 * Math.sqrt(Math.max(0, 1 - u * u - v * v)) * (1 - 0.35 * v);
      const waver = 0.012 * Math.sin(u * 13 + v * 31) + 0.008 * Math.sin(u * 29 - v * 17);
      const a = u * r;
      const b = (v + bow * 0.55 - 0.1 + waver) * r;
      const x = a * cos - b * sin;
      const y = a * sin + b * cos;
      if (!inside(rim, x, y)) return [[x, y], -1];
      return [[x, y], dark(x / r, y / r) - wait];
    }, weight * 0.62);
  }
}

const roundness = (x: number, y: number): number => {
  const near = Math.sqrt(Math.max(0, 1 - x * x - y * y));
  return clamp((0.66 + 0.52 * x + 0.66 * y - 0.5 * near) / 1.3);
};

function pits(plate: Plate, r: number, weight: number, seed: number, count: number, free: (x: number, y: number) => boolean = () => true): void {
  const random = chance(seed);
  for (let index = 0; index < count; index += 1) {
    const angle = random() * TAU;
    const far = Math.sqrt(random()) * 0.86;
    const [x, y] = [Math.cos(angle) * far, Math.sin(angle) * far * 0.95];
    if (!free(x, y)) continue;
    const size = lerp(0.018, 0.05, random() ** 2) * r;
    if (size < 1) continue;
    const squeeze = Math.sqrt(1 - far * far * 0.8);
    plate.cut(ellipse(x * r, y * r, size, size * lerp(0.4, 0.75, random()) * squeeze + 0.3, angle + Math.PI / 2, 0.2, 3.3, 7), weight * lerp(0.7, 1.2, random()));
  }
}

function crack(plate: Plate, r: number, weight: number, points: readonly Pt[]): void {
  const line = curve(points.map(([x, y]) => [x * r, y * r] as Pt), false, 6).map(([x, y], index) => [x + Math.sin(index * 2.4) * r * 0.008, y + Math.cos(index * 1.9) * r * 0.008] as Pt);
  plate.cut(line, (t) => weight * 1.5 * (1 - 0.75 * t));
  plate.cut(line.map(([x, y]) => [x + r * 0.012, y + r * 0.014] as Pt), (t) => weight * 0.6 * (1 - 0.6 * t), 'shade');
}

/** The same three fissures identify the boulder even in outline. */
export function fissures(r: number, weight: number): Plate {
  const plate = new Plate();
  crack(plate, r, weight, [[-0.62, -0.74], [-0.5, -0.5], [-0.54, -0.3], [-0.38, -0.12]]);
  crack(plate, r, weight, [[0.34, -0.9], [0.4, -0.72], [0.56, -0.6], [0.6, -0.42]]);
  crack(plate, r, weight, [[-0.9, 0.3], [-0.72, 0.36], [-0.6, 0.54]]);
  return plate;
}

/** Closed and heavy. Deep in it runs one fine circle. */
export function boulder(r: number, weight: number, detail: 'circle' | 'plain' | 'cracks' = 'circle'): Plate {
  const plate = new Plate();
  const fine = weight > 0.85;
  const rim = rimOf(r);
  plate.cover(rim);
  grain(plate, r, weight, (x, y) => 0.07 + 1.08 * roundness(x, y) + 0.14 * Math.sin(x * 7 + y * 4) * Math.sin(y * 9 - x * 3), fine ? 2.9 : 2.5);
  pits(plate, r, weight, 5, r > 60 ? 74 : r > 30 ? 26 : 8);
  if (detail === 'cracks') {
    /* At this scale a branching fault reads more clearly than the fine inner ring. */
    plate.add(fissures(r, weight * 1.65));
    crack(plate, r, weight * 1.5, [[-0.38, -0.12], [-0.04, 0.04], [0.13, -0.13], [0.47, -0.17]]);
    crack(plate, r, weight * 1.2, [[-0.04, 0.04], [-0.13, 0.27], [0.06, 0.47]]);
  } else if (r > 9) plate.add(fissures(r, weight));
  if (detail === 'circle') plate.cut(ellipse(0, 0, 0.56 * r, 0.545 * r, 0, 0, TAU, 90), () => Math.max(0.5, weight * 0.62), 'line');
  plate.contour(rim, weight * 1.1, weight * 2.4);
  return plate;
}

/** Two matching breaks, each with a narrow face of newly exposed rock. */
export function shellHalf(r: number, weight: number, way: number): Plate {
  const plate = new Plate();
  const rim = Array.from({ length: 65 }, (_, index): Pt => {
    const angle = -Math.PI / 2 + way * Math.PI * index / 64;
    const out = r * rough(angle);
    return [Math.cos(angle) * out, Math.sin(angle) * out * 0.965];
  });
  const split = [rim[0], ...([[0.11, -0.89], [-0.05, -0.72], [0.08, -0.68], [-0.09, -0.46], [0.12, -0.36], [0.04, -0.22], [0.16, -0.06], [-0.07, 0.13], [0.04, 0.28], [-0.13, 0.45], [0.07, 0.6], [-0.09, 0.73], [0.04, 0.78], [-0.08, 0.89]] as Pt[]).map(([x, y]): Pt => [x * r, y * r]), rim[64]];
  const lip = split.map(([x, y], i): Pt => [x + way * Math.sqrt(1 - (y / r) ** 2) * (0.17 + 0.045 * Math.sin(i * 4)) * r, y * 0.97]);
  const shape = [...rim, ...split.slice(1, -1).reverse()];
  const within = (x: number, y: number): boolean => inside(shape, x * r, y * r);
  plate.cover(shape);
  grain(plate, r, weight, (x, y) => within(x, y) ? 0.24 + roundness(x, y) + 0.15 * Math.sin(x * 6 + y * 11) : -1, 2.8);
  pits(plate, r, weight, 5, r > 80 ? 116 : 48, within);
  plate.cover([...split, ...lip.slice().reverse()]);
  for (let i = 1; i < split.length; i += 1) {
    const facet = [split[i - 1], split[i], lip[i], lip[i - 1]];
    plate.hatch(facet, 0.4 + i * 0.13, 2.7, weight * 0.85, { tone: () => i % 2 ? 0.82 : 0.45 });
    plate.cut([split[i], lip[i]], () => weight, 'shade');
  }
  plate.cut(lip, weight * 1.5);
  plate.contour(shape, weight * 1.3, weight * 2.5);
  const fault = (points: Pt[]): void => crack(plate, r, weight, points.map(([x, y]) => [way * x, y]));
  fault([[0.61, -0.74], [0.5, -0.5], [0.54, -0.3], [0.38, -0.12]]);
  fault([[0.9, 0.3], [0.72, 0.36], [0.6, 0.54]]);
  fault([[0.22, 0.63], [0.44, 0.68], [0.51, 0.58], [0.65, 0.63]]);
  return plate;
}

/** The mouth of the cave, in parts of the radius. */
const MOUTH: readonly Pt[] = [[-0.66, 0.5], [-0.74, 0.26], [-0.6, 0.1], [-0.66, -0.16], [-0.46, -0.24], [-0.42, -0.48], [-0.16, -0.46], [0, -0.66], [0.2, -0.5], [0.42, -0.56], [0.48, -0.3], [0.66, -0.18], [0.6, 0.06], [0.74, 0.26], [0.62, 0.52], [0.36, 0.6], [0.1, 0.7], [-0.2, 0.62], [-0.44, 0.68]];

/** The stone has opened: only the hat and one hand of the man are still to be seen. */
export function cave(r: number, weight: number): Plate {
  const plate = new Plate();
  const fine = weight > 0.85;
  const rim = rimOf(r);
  const jag = (scale: number, dx: number, dy: number): Pt[] => {
    const points = MOUTH.map(([x, y]) => [(x * scale + dx) * r, (y * scale + dy) * r] as Pt);
    /* broken rock: straight edges with small splinters */
    return points.flatMap((point, index) => {
      const next = points[(index + 1) % points.length];
      return Array.from({ length: 5 }, (_, part) => {
        const t = part / 5;
        const chip = part ? Math.sin(index * 3.1 + part * 2.3) * 0.022 * r : 0;
        const span = Math.hypot(next[0] - point[0], next[1] - point[1]) || 1;
        return [lerp(point[0], next[0], t) - ((next[1] - point[1]) / span) * chip, lerp(point[1], next[1], t) + ((next[0] - point[0]) / span) * chip] as Pt;
      });
    });
  };
  const outer = jag(1.12, -0.015, -0.02);
  const mouth = jag(0.97, 0.03, 0.035);
  plate.cover(rim);
  grain(plate, r, weight, (x, y) => (inside(outer, x * r, y * r) ? -1 : 0.1 + roundness(x, y) + 0.14 * Math.sin(x * 8 + y * 5)), fine ? 2.8 : 2.4);
  pits(plate, r, weight, 9, r > 60 ? 60 : 16, (x, y) => !inside(outer, x * r, y * r));
  /* the thickness of the broken shell: short cuts across it, close together where it turns from the light */
  const spokes = fine ? 88 : 40;
  for (let index = 0; index < spokes; index += 1) {
    const spot = Math.floor((index / spokes) * outer.length);
    const from = outer[spot];
    const to = mouth[spot];
    const shade = clamp(0.5 - (from[0] * 0.6 + from[1] * 0.8) / (1.6 * r));
    if (index % 2 && shade < 0.45) continue;
    plate.cut([from, to], weight * lerp(0.7, 1.2, shade), 'shade');
  }
  /* walls that sink into the dark, seen where light still reaches them: below and to the right */
  for (let ring = 1; ring <= (fine ? 6 : 4); ring += 1) {
    const share = 0.97 - ring * (fine ? 0.06 : 0.085);
    const wall = jag(share, 0.03 - ring * 0.006, 0.035 - ring * 0.004);
    plate.broken(wall.length * 2, (t) => {
      const point = wall[Math.min(wall.length - 1, Math.floor(t * wall.length))];
      const [x, y] = [point[0] / r, point[1] / r];
      return [point, x * 0.62 + y * 0.5 - 0.1 - ring * 0.055 + 0.16 * Math.sin(t * 61 + ring * 2)];
    }, weight * lerp(1, 0.6, ring / 6));
  }
  plate.contour(outer, weight * 0.9, weight * 1.5);
  plate.contour(mouth, weight * 1.9, weight * 1.1);
  for (const points of [[[-0.42, -0.5], [-0.56, -0.62], [-0.54, -0.78]], [[0.5, -0.58], [0.56, -0.7], [0.66, -0.7]], [[-0.78, 0.26], [-0.88, 0.3], [-0.9, 0.42]], [[0.04, -0.74], [0.1, -0.86], [0.06, -0.96]]] as const) crack(plate, r, weight * 0.9, points);
  plate.contour(rim, weight * 1.1, weight * 2.4);
  /* the hat floats in the dark, one hand reaches over the edge */
  const s = 0.4 * r;
  hat(plate, -0.13 * r, 0.02 * r, s, weight * 1.1, -0.3);
  const put = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [0.29 * r + x * s, 0.6 * r + y * s] as Pt);
  const sleeve = curve(put([[-0.34, 0.16], [-0.3, -0.42], [-0.26, -0.62], [0.18, -0.68], [0.24, -0.46], [0.3, 0.1]]), false, 6);
  plate.form(sleeve, weight * 1, weight * 1.7);
  plate.hatch(sleeve, 0.1, 2.2, weight * 0.6, { tone: (x) => 0.3 + (x - 0.29 * r) / (0.6 * s) });
  plate.cut(put([[-0.27, -0.58], [0.19, -0.63]]), () => weight * 1.5);
  /* five fingers, spread */
  const palm = curve(put([[-0.2, -0.62], [-0.24, -0.84], [-0.18, -1.0], [0.16, -1.02], [0.2, -0.84], [0.14, -0.66]]), true, 5);
  for (const [x0, y0, x1, y1, wide] of [[-0.2, -0.86, -0.5, -1.0, 0.075], [-0.14, -0.98, -0.28, -1.42, 0.066], [-0.03, -1, -0.05, -1.52, 0.068], [0.07, -1, 0.16, -1.46, 0.066], [0.15, -0.94, 0.36, -1.28, 0.058]] as const) {
    const [ax, ay] = put([[x0, y0]])[0];
    const [bx, by] = put([[x1, y1]])[0];
    const turn = Math.atan2(by - ay, bx - ax);
    const finger = ellipse((ax + bx) / 2, (ay + by) / 2, Math.hypot(bx - ax, by - ay) / 2 + wide * s, wide * s, turn, 0, TAU, 14).slice(0, -1);
    plate.form(finger, weight * 0.9, weight * 1.4);
  }
  plate.form(palm, weight * 0.9, weight * 1.4);
  plate.hatch(palm, 0.5, 2, weight * 0.5, { tone: (x) => 0.25 + (x - 0.29 * r) / (0.5 * s) });
  /* the lip of the cave in front of the arm */
  const lip = mouth.filter(([x, y]) => y > 0.45 * r && x > 0.02 * r && x < 0.58 * r).sort((a, b) => a[0] - b[0]);
  if (lip.length > 3) {
    const under = [...lip, [0.56 * r, 0.74 * r], [0.3 * r, 0.8 * r], [0.05 * r, 0.8 * r]] as Pt[];
    plate.cover(under);
    plate.hatch(under, 1.2, fine ? 2.9 : 2.4, weight * 0.75, { tone: () => 0.8 });
    plate.cut(lip, () => weight * 1.8);
  }
  return plate;
}

/** The plain stone of the dream: small, rough, worth nothing. */
export function pebble(r: number, weight: number): Plate {
  const plate = new Plate();
  const shape = curve(([[-1, 0.2], [-0.82, -0.36], [-0.3, -0.62], [0.36, -0.54], [0.86, -0.2], [1.02, 0.24], [0.6, 0.46], [-0.5, 0.48]] as Pt[]).map(([x, y]) => [x * r, y * r] as Pt), true, 6);
  plate.form(shape, weight * 1, weight * 2);
  plate.hatch(shape, 0.35, 2.2, weight * 0.65, { tone: (x, y) => 0.25 + (x * 0.5 + y) / (1.1 * r) });
  plate.cut(curve([[-0.4 * r, -0.56 * r], [-0.2 * r, -0.2 * r], [-0.42 * r, 0.1 * r]]), weight);
  plate.cut(curve([[0.3 * r, -0.5 * r], [0.46 * r, -0.16 * r], [0.9 * r, -0.05 * r]]), weight);
  return plate;
}
