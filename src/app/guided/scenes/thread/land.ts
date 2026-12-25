/* The land: hills with the road to a far town, the ground on which the people stand, and the cave under it. */

import { Body, Plate, chance, clamp, curve, ellipse, inside, lerp, mixPt, profile, resample, smooth } from './engrave';
import type { Pt } from './engrave';

export interface Room {
  width: number;
  height: number;
  ground: number;
  weight: number;
  narrow: boolean;
}

const over = (room: Room, points: readonly Pt[]): Pt[] => points.map(([x, y]) => [x * room.width, y * room.height] as Pt);

/** A hill: black behind its crest, strokes that run down its sides, closer together on the side in shadow. */
function hill(plate: Plate, crest: readonly Pt[], foot: number, options: { count: number; deep: number; weight: number; seed: number; bare?: readonly (readonly [number, number])[] }): void {
  const { count, deep, weight, seed, bare = [] } = options;
  const line = resample(curve(crest), 90);
  plate.cover([...line, [line[line.length - 1][0], foot], [line[0][0], foot]]);
  const random = chance(seed);
  for (let index = 0; index < count; index += 1) {
    const u = (index + random() * 0.7) / count;
    const spot = u * 89;
    const low = Math.min(88, Math.floor(spot));
    const [x, y] = mixPt(line[low], line[low + 1], spot - low);
    if (bare.some(([from, to]) => x > from && x < to)) continue;
    const a = line[Math.max(0, low - 3)];
    const b = line[Math.min(89, low + 4)];
    const slope = (b[1] - a[1]) / (b[0] - a[0] || 1);
    /* light comes from the left, so slopes that fall to the right are dark */
    const dark = clamp(0.35 + slope * 1.7);
    if (random() > 0.34 + dark) continue;
    const long = deep * (0.35 + 0.65 * random()) * (0.5 + 0.8 * dark);
    const way = clamp(slope * 2.4, -1, 1);
    const start = deep * 0.06 + random() * deep * 0.3 * (1 - dark);
    plate.cut([
      [x + way * start * 0.7, y + start],
      [x + way * (start + long * 0.4) * 0.86, y + start + long * 0.36],
      [x + way * (start + long) * 0.94, Math.min(foot, y + start + long * 0.84)],
    ], weight * lerp(0.5, 0.85, dark), 'shade');
  }
  plate.cut(line, (t) => weight * (1.05 + 0.25 * Math.sin(t * 17)));
}

/** A poplar beside the road. */
function poplar(plate: Plate, x: number, y: number, size: number, weight: number): void {
  const body = new Body([[x, y - size], [x, y - size * 0.5], [x, y - size * 0.1]], profile([0.02, 0.1, 0.15, 0.15, 0.06].map((w) => w * size)), undefined, 20);
  const outline = body.outline(0, 1, 12);
  plate.cover(outline);
  for (let row = 1; row < 7; row += 1) {
    const u = row / 7;
    plate.cut([body.at(u - 0.06, 0.9), body.at(u + 0.04, 0.3), body.at(u + 0.02, -0.2)], weight * 0.7, 'shade');
  }
  plate.contour(outline, weight * 0.6, weight * 1.1);
  plate.cut([[x, y - size * 0.1], [x, y]], () => weight * 1.2);
}

/** A village at the head of the road. The sails turn above the low roofs. */
function town(plate: Plate, x: number, y: number, size: number, weight: number): void {
  const put = (points: Pt[]): Pt[] => points.map(([px, py]) => [x + px * size, y + py * size]);
  const stroke = (points: Pt[], width = 1, shade = false): void => {
    plate.cut(put(points), () => weight * width, shade ? 'shade' : 'line');
  };
  const block = (points: Pt[]): void => {
    plate.form(put(points), weight * 0.98, weight * 1.45);
  };
  const house = (left: number, low: number, span: number): void => {
    const front = left + span * 0.52;
    const right = left + span;
    const peak = left + span * 0.26;
    const eave = low - span * 0.41;
    const ridge = eave - span * 0.27;
    block([[left, low], [left, eave], [peak, ridge], [right - span * 0.26, ridge], [right, eave], [right, low]]);
    stroke([[peak, ridge], [front, eave], [front, low]]);
    stroke([[front, eave], [right, eave]]);
    stroke([[peak, low], [peak, low - span * 0.25]], 1.7);
    for (let i = 1; i <= 2; i += 1) {
      const xx = front + i * span * 0.16;
      stroke([[xx, eave + 0.02], [xx, low - span * 0.17]], 1.38);
    }
    for (let i = 1; i <= 3; i += 1) {
      const xx = peak + i * span * 0.12;
      stroke([[xx, ridge], [xx + span * 0.23, eave]], 0.8, true);
    }
  };
  /* Church, belfry and cross */
  house(0.28, -0.055, 0.33);
  block([[0.36, -0.06], [0.36, -0.44], [0.485, -0.44], [0.485, -0.06]]);
  block([[0.34, -0.44], [0.423, -0.62], [0.505, -0.44]]);
  stroke([[0.423, -0.62], [0.423, -0.72]], 1.4);
  stroke([[0.382, -0.68], [0.464, -0.68]], 1.4);
  stroke([[0.403, -0.307], [0.403, -0.37], [0.42, -0.393], [0.44, -0.37], [0.44, -0.307]]);
  /* Tapered mill, with four cloth sails on the axle */
  block([[0.66, -0.04], [0.718, -0.32], [0.774, -0.398], [0.832, -0.32], [0.89, -0.04]]);
  stroke([[0.713, -0.32], [0.84, -0.32]]);
  stroke([[0.78, -0.13], [0.78, -0.05]], 1.7);
  for (let i = 0; i < 4; i += 1) {
    const turn = -0.62 + i * Math.PI / 2;
    const sail = (r: number, t: number): Pt => [0.774 + r * Math.cos(turn) - t * Math.sin(turn), -0.32 + r * Math.sin(turn) + t * Math.cos(turn)];
    stroke([sail(0, 0), sail(0.257, 0)], 1.4);
    block([sail(0.075, 0), sail(0.257, 0), sail(0.257, 0.047), sail(0.09, 0.029)]);
  }
  house(0, 0.018, 0.27);
  house(0.22, -0.006, 0.23);
  house(0.54, 0.014, 0.21);
  stroke([[0, 0.018], [0.28, 0], [0.56, 0], [0.91, -0.026]], 1.15);
}

/** A bend broad enough to carry the words on the road itself. */
const ROAD: readonly (readonly [number, number, number])[] = [
  [0.232, 0.674, 0.034], [0.196, 0.64, 0.027], [0.112, 0.615, 0.016],
  [0.068, 0.58, 0.013], [0.103, 0.547, 0.011], [0.144, 0.524, 0.008],
  [0.121, 0.499, 0.008], [0.061, 0.49, 0.009], [0.041, 0.466, 0.005],
  [0.073, 0.45, 0.004], [0.094, 0.42, 0.003],
];

/** Hills that reach over the whole picture, behind everybody. */
export function hills(room: Room): Plate {
  const plate = new Plate();
  const { width: w, height: h, ground, weight, narrow } = room;
  const thin = weight * 0.86;
  const some = (count: number): number => Math.round(count * (narrow ? 0.5 : 1));
  hill(plate, over(room, [[-0.03, 0.47], [0.1, 0.448], [0.24, 0.5], [0.38, 0.47], [0.52, 0.515], [0.68, 0.46], [0.82, 0.5], [0.94, 0.45], [1.03, 0.47]]), ground, { count: some(210), deep: 0.05 * h, weight: thin * 0.8, seed: 4 });
  hill(plate, over(room, [[-0.03, 0.52], [0.05, 0.45], [0.115, 0.42], [0.18, 0.445], [0.27, 0.53], [0.4, 0.57], [0.56, 0.548], [0.74, 0.585], [0.9, 0.55], [1.03, 0.57]]), ground, { count: some(240), deep: 0.075 * h, weight: thin, seed: 7, bare: [[0.06 * w, 0.17 * w]] });
  hill(plate, over(room, [[-0.03, 0.61], [0.08, 0.6], [0.2, 0.575], [0.32, 0.615], [0.5, 0.632], [0.66, 0.612], [0.84, 0.634], [1.03, 0.61]]), ground, { count: some(200), deep: 0.05 * h, weight: thin, seed: 11, bare: [[0.03 * w, 0.22 * w]] });
  return plate;
}

/** Real life: the road and the town. */
export function road(room: Room): Plate {
  const plate = new Plate();
  const { width: w, height: h, weight, narrow } = room;
  const middle = curve(ROAD.map(([x, y]) => [x * w, y * h] as Pt));
  const wide = profile(ROAD.map(([, , half]) => half * Math.min(w, 1.36 * h)));
  const body = new Body(middle, wide, undefined, 120);
  const outline = body.outline(0, 1, 90);
  plate.cover(outline);
  for (const v of [-1, 1]) plate.cut(body.edge(v, 0, 1, 90), (t) => weight * lerp(1.5, 0.7, t));
  /* ruts */
  for (const v of [-0.34, 0.36]) {
    for (let part = 0; part < 9; part += 1) {
      const from = part / 11;
      plate.cut(body.edge(v, from, from + 0.07, 8), weight * lerp(0.9, 0.5, from), 'shade');
    }
  }
  for (const [x, y, size] of [[0.022, 0.6, 0.1], [0.19, 0.545, 0.07], [0.212, 0.552, 0.052], [0.14, 0.465, 0.04]] as const) {
    if (!narrow || size > 0.06) poplar(plate, x * w, y * h, size * h * 1.1, weight * 0.85);
  }
  town(plate, 0.012 * w, 0.421 * h, 0.147 * w, weight * 1.3);
  return plate;
}

/** Steps cut into a ledge, lit along the lip. The worn stone under the
 * treads merges into the rock at the sides of the cave. */
export function stairs(room: Room, man: number, woman: number): Plate {
  const { width: w, height: h, weight, ground, narrow } = room;
  const plate = new Plate();
  const count = narrow ? 9 : 13;
  const rise = 0.293 * h / count;
  const random = chance(37);
  for (const [foot, side] of [[man, -1], [woman, 1]] as const) {
    const run = (side < 0 ? 0.205 : 0.246) * w / count;
    const start = foot + side * 0.008 * w;
    const at = (step: number, depth = 0, drop = 0): Pt => {
      const width = (0.026 + step / count * 0.024) * w;
      return [start + side * (run * step + depth * width), ground + rise * (step + drop + (1 - depth) * 0.46)];
    };
    const edge: Pt[] = [at(0)];
    const base: Pt[] = [at(0, 0, 1.7)];
    for (let i = 1; i <= count; i += 1) {
      edge.push(at(i, 0, -1), at(i));
      base.push(at(i - 0.75, 0, Math.min(count - i + 1, 1.3 + random() * 0.9)));
    }
    const face = [...edge, ...base.reverse()];
    plate.cover(face);
    plate.hatch(face, -side * 1.05, narrow ? 2.5 : 3.6, weight * 0.82, {
      tone: (x, y) => 0.53 + 0.34 * Math.sin(0.13 * x - 0.1 * y),
      bend: 0.04,
    });
    for (let i = 2; i < count; i += 3) {
      const p = i + random() * 0.45;
      plate.cut([at(p, 0, 0.1), at(p - 0.36, 0, 1.14), at(p, 0, 1.18), at(p - 0.22, 0, 1.53)], weight * 1.02, 'shade');
    }
    plate.cut(base, weight * 0.84, 'shade');
    for (let i = 1; i <= count; i += 1) {
      const lip = at(i, 0, -1);
      const far = at(i, 1, -1);
      /* Top, riser, then the shallow line of shadow under the lip. */
      plate.cover([at(i - 1), at(i - 1, 1), far, at(i, 1), at(i), lip]);
      plate.cut([at(i - 1, 1), far, at(i, 1)], () => weight * 1.08);
      plate.cut([lip, at(i, 0.46, -0.97 + 0.06 * random()), far], () => weight * 1.3);
      plate.cut([at(i, 0.02, -0.8), at(i, 0.43, -0.75), at(i, 0.94, -0.8)], weight * 0.8, 'shade');
      plate.cut([at(i, 0.01), at(i, 0.5), at(i, 1)], weight * 0.89, 'shade');
      for (let mark = 0; mark < (narrow ? 3 : 6); mark += 1) {
        const d = 0.1 + random() * 0.8;
        plate.cut([at(i, d, -0.72), at(i, d - 0.07, -0.07)], () => weight * 0.6, 'shade');
      }
    }
    plate.cut(edge, (t) => weight * (1.34 + 0.27 * Math.sin(t * 26)));
  }
  return plate;
}

/** The rim of the cave, from the left foot of its wall over the roof to the right. */
const caveRim = (room: Room): Pt[] =>
  curve(over(room, [[0.006, 1.03], [0.02, 0.93], [0.05, 0.835], [0.1, 0.775], [0.17, 0.752], [0.26, 0.741], [0.36, 0.745], [0.47, 0.738], [0.6, 0.745], [0.73, 0.739], [0.85, 0.752], [0.92, 0.78], [0.965, 0.85], [0.985, 0.94], [0.996, 1.03]]), false, 10);

/** The ground in section: grass, earth and stones, and the dark hall under it. */
export function earth(room: Room): Plate {
  const plate = new Plate();
  const { width: w, height: h, ground, weight, narrow } = room;
  const random = chance(23);
  const top: Pt[] = Array.from({ length: 61 }, (_, index) => {
    const x = (index / 60) * 1.04 * w - 0.02 * w;
    return [x, ground + 0.0022 * h * Math.sin(index * 0.9) + 0.0016 * h * Math.sin(index * 2.3)] as Pt;
  });
  plate.cover([...top, [1.02 * w, h * 1.03], [-0.02 * w, h * 1.03]]);
  const rim = caveRim(room);
  const solid: Pt[] = [...top, [1.02 * w, h * 1.03], ...[...rim].reverse(), [-0.02 * w, h * 1.03]];
  /* layers of the earth: long broken lines that follow the roof of the cave, closer toward the dark */
  const rows = narrow ? 13 : 24;
  for (let row = 1; row < rows; row += 1) {
    const k = row / rows;
    const y0 = lerp(ground, h * 1.0, k ** 1.15);
    const phase = random() * 9;
    const wait = [0.2, 0.62, 0.38, 0.76][row % 4];
    plate.broken(narrow ? 90 : 150, (t) => {
      const x = lerp(-0.01, 1.01, t) * w;
      const y = y0 + 0.004 * h * Math.sin(t * 21 + phase) + 0.012 * h * Math.sin(t * 3 + 0.6) * k;
      if (!inside(solid, x, y)) return [[x, y], -1];
      const deep = smooth(ground, 0.76 * h, y);
      return [[x, y], 0.2 + 0.36 * deep + 0.5 * Math.sin(t * 34 + phase * 3 + row) * Math.sin(t * 11 + phase) - wait + 0.24];
    }, weight * 0.62, 'shade');
  }
  /* stones in the earth of the two walls */
  for (const [x, y, size] of [[0.022, 0.8, 0.011], [0.055, 0.752, 0.014], [0.962, 0.79, 0.013], [0.982, 0.86, 0.01], [0.93, 0.735, 0.011]] as const) {
    const stone = curve(Array.from({ length: 7 }, (_, index) => {
      const angle = (index / 7) * Math.PI * 2;
      const r = size * w * (0.8 + 0.35 * random());
      return [x * w + Math.cos(angle) * r * 1.3, y * h + Math.sin(angle) * r * 0.8] as Pt;
    }), true, 5);
    plate.form(stone, weight * 0.7, weight * 1.3);
  }
  /* the rock at the rim of the hall: short strokes that stand on it */
  const teeth = resample(rim, narrow ? 120 : 250);
  teeth.forEach(([x, y], index) => {
    const [ax, ay] = teeth[Math.max(0, index - 1)];
    const [bx, by] = teeth[Math.min(teeth.length - 1, index + 1)];
    const span = Math.hypot(bx - ax, by - ay) || 1;
    const out: Pt = [(by - ay) / span, -(bx - ax) / span];
    const long = (0.006 + 0.016 * random() * (index % 3 ? 0.6 : 1.2)) * h;
    plate.cut([[x + out[0], y + out[1]], [x + out[0] * long + 0.004 * h, y + out[1] * long]], weight * (index % 3 ? 0.6 : 0.9), 'shade');
  });
  plate.cut(rim, (t) => weight * (1.25 + 0.5 * Math.sin(t * 41) * Math.sin(t * 13)));
  /* the vault: lines that follow the rim into the dark and break off one after the other */
  const shell = narrow ? 5 : 8;
  for (let row = 1; row <= shell; row += 1) {
    const deep = (0.008 + 0.0105 * row + 0.0011 * row * row) * h;
    const phase = random() * 7;
    const line = teeth.map(([x, y], index) => {
      const [ax, ay] = teeth[Math.max(0, index - 1)];
      const [bx, by] = teeth[Math.min(teeth.length - 1, index + 1)];
      const span = Math.hypot(bx - ax, by - ay) || 1;
      return [x - ((by - ay) / span) * deep * 1.4, y + ((bx - ax) / span) * deep] as Pt;
    });
    plate.broken(line.length - 1, (t) => {
      const point = line[Math.round(t * (line.length - 1))];
      const wall = Math.abs(2 * (point[0] / w) - 1) ** 3;
      return [point, 0.34 + 0.75 * wall - row / (shell * 1.15) + 0.42 * Math.sin(t * 37 + phase) * Math.sin(t * 13 + phase * 2)];
    }, weight * 0.72, 'shade');
  }
  /* roots that come through the roof */
  for (const [x, long, way] of [[0.075, 0.05, -1], [0.56, 0.05, 1], [0.635, 0.034, -1], [0.8, 0.06, 1], [0.905, 0.04, -1]] as const) {
    const y = rim.reduce((best, point) => (Math.abs(point[0] - x * w) < Math.abs(best[0] - x * w) ? point : best), rim[0])[1];
    const l = long * h;
    plate.cut(curve([[x * w, y], [x * w + way * l * 0.1, y + l * 0.4], [x * w - way * l * 0.12, y + l * 0.7], [x * w + way * l * 0.1, y + l]]), (t) => weight * 1.3 * (1 - 0.85 * t));
    plate.cut(curve([[x * w, y + l * 0.3], [x * w + way * l * 0.22, y + l * 0.52], [x * w + way * l * 0.3, y + l * 0.76]]), (t) => weight * 0.9 * (1 - 0.85 * t));
  }
  /* stones that grow from the floor at both walls */
  for (const [x, size, wide] of [[0.052, 0.1, 0.017], [0.088, 0.062, 0.015], [0.947, 0.09, 0.016], [0.916, 0.05, 0.014]] as const) {
    const body = new Body([[x * w, 1.0 * h], [x * w + 0.002 * w, (1 - size * 0.5) * h], [x * w - 0.001 * w, (1 - size) * h]], profile([1, 0.62, 0.42, 0.24, 0.04].map((k) => k * wide * w)), undefined, 30);
    plate.cover(body.outline(0, 1, 20));
    plate.round(body, narrow ? 2.6 : 3.2, weight * 0.62, { bulge: -0.4 });
    plate.contour(body.outline(0, 1, 20), weight * 0.8, weight * 1.5);
  }
  /* floor of the hall */
  for (let row = 0; row < 4; row += 1) {
    const y = lerp(0.95, 0.994, row / 3) * h;
    plate.broken(80, (t) => [[lerp(0.03, 0.97, t) * w, y + 0.004 * h * Math.sin(t * 17 + row)], Math.sin(t * 23 + row * 2.4) * Math.sin(t * 7 + row) + 0.1], weight * 0.8, 'shade');
  }
  /* the surface with its grass */
  plate.cut(top, (t) => weight * (1.3 + 0.3 * Math.sin(t * 60)));
  const tufts = narrow ? 13 : 26;
  for (let tuft = 0; tuft < tufts; tuft += 1) {
    const x = ((tuft + random() * 0.8) / tufts) * w;
    const size = (0.012 + 0.012 * random()) * h;
    const blades = 3 + Math.floor(random() * 3);
    for (let blade = 0; blade < blades; blade += 1) {
      const lean = (blade / (blades - 1) - 0.5) * 1.3 + 0.12;
      plate.cut(curve([[x + blade * 1.2, ground + 1], [x + blade * 1.2 + lean * size * 0.4, ground - size * 0.6], [x + blade * 1.2 + lean * size, ground - size]]), (t) => weight * 0.95 * (1 - 0.8 * t), 'shade');
    }
  }
  return plate;
}
