/*
 * What belongs to the mountain and to the great forces: the ledges, the face
 * in its flank, the wave from outside, and the ground on which all mountains
 * stand. Measures are units of the scene.
 */

import { Plate, TAU, chance, clamp, curve, ellipse, lerp, mixPt, place, resample, smooth } from './engrave';
import type { Pt } from './engrave';
import { cutPlanes, unevenness } from './relief';

const scaled = (points: readonly Pt[], k: number): Pt[] => points.map(([x, y]) => [x * k, y * k] as Pt);

/** A shelf of rock. Its flat top lies on y = 0 and reaches from -wide / 2 to wide / 2; the rock is to its left. */
export function ledgePlate(k: number, weight: number, wide: number, seed: number): Plate {
  const plate = new Plate();
  const rough = unevenness(seed);
  const half = wide / 2;
  const top: Pt[] = Array.from({ length: 25 }, (_, index) => {
    const x = lerp(-half, half, index / 24);
    return [x, 0.7 * rough(x / 5, 1)] as Pt;
  });
  const back: Pt[] = top.map(([x, y], index) => [lerp(-half, half - wide * 0.1, index / 24), y - 4.6 * Math.sin(Math.PI * clamp(index / 24 + 0.12) ** 0.8) ** 0.7] as Pt);
  const low: Pt[] = Array.from({ length: 19 }, (_, index) => {
    const t = index / 18;
    return [lerp(half - 1, -half * 0.9, t), 3 + 21 * t ** 0.9 + 3 * rough(t * 7, 5)] as Pt;
  });
  plate.cover(scaled([...back, ...[...top].reverse()], k));
  const front = [...top, ...low];
  plate.cover(scaled(front, k));
  cutPlanes(plate, front, k, weight, {
    seed: seed + 1,
    wide: 10,
    high: 9,
    near: 2.5,
    far: 5,
    tilt: 0.9,
    slope: (x) => [x / half * -0.4, 0.5],
    light: (_, y, dx, dy) => 0.5 + ((dx * 0.5 + dy * 0.6 + 0.3) / Math.sqrt(dx * dx + dy * dy + 1) - 0.4) * 1.5 - y * 0.018,
  });
  for (const t of [0.3, 0.6]) plate.cut(scaled(top.map((point, index) => mixPt(point, back[index], t)).slice(2, 22), k), weight * 0.6, 'shade');
  plate.cut(scaled(back, k), weight * 0.8, 'shade');
  plate.cut(scaled(top, k), () => weight * 1.5);
  plate.cut(scaled(low, k), () => weight * 1.2);
  return plate;
}

/* ---------- the face in the flank ---------- */

/** The profile from the hair to the throat; the face looks to the left. */
const PROFILE: readonly Pt[] = [[13, -9], [4, 0], [0, 11], [-1.6, 22], [-4.4, 31], [0.4, 38], [-5, 47], [-14, 57.6], [-13.4, 62], [-4.6, 64.6], [-7.6, 69], [-9.4, 73], [-3.6, 75.6], [-8, 79], [-7, 83.4], [-1.4, 86.6], [-6.4, 92], [-6, 99], [2, 105], [15, 107.4]];
/** Where the hairline lies on the mountain, the size of the face, and how far the head leans back. */
const FACE = { x: -138, y: 134, size: 1.2, turn: 0.64 };
const onFlank = (points: readonly Pt[]): Pt[] => place(points, FACE.x, FACE.y, FACE.size, FACE.size, FACE.turn);

/** The outline of the face as the edge of the mountain. */
export const FACE_EDGE: readonly Pt[] = onFlank(curve(PROFILE, false, 8));
/** A place in the middle of the face. */
export const FACE_AT: Pt = onFlank([[16, 52]])[0];

export function facePlate(k: number, weight: number): Plate {
  const plate = new Plate();
  const px = (points: readonly Pt[]): Pt[] => scaled(onFlank(points), k);
  const line = (points: readonly Pt[], width: number, ink: 'line' | 'shade' | 'dim' = 'line'): void => void plate.cut(px(curve(points)), weight * width, ink);
  const profileLine = curve(PROFILE, false, 8);
  const jaw = curve([[15, 107.4], [30, 101], [46, 88], [54, 68], [55, 46]], false, 8);
  const hair = curve([[55, 46], [50, 26], [40, 8], [26, -6], [13, -9]], false, 8);
  plate.cover(px([...profileLine, ...jaw, ...hair]));
  /* the round of cheek, temple and jaw */
  const front = resample(profileLine, 60);
  const back = resample([...hair].reverse().concat([...jaw].reverse()), 60);
  for (let row = 2; row < 58; row += k > 0.75 ? 1 : 2) {
    const a = front[row];
    const b = back[row];
    plate.broken(26, (t) => {
      const [x, y] = mixPt(a, b, t);
      const dip = 7 * Math.sin(Math.PI * t);
      const eye = Math.hypot((x - 15) / 15, (y - 42) / 7);
      const mouth = Math.hypot((x - 2) / 14, (y - 76) / 6);
      const tone = 1.28 * smooth(0.4, 0.9, t) * smooth(1.04, 0.9, t) + 0.16 * smooth(0.12, 0, t) - 0.3 * smooth(1.2, 0.6, eye) - 0.3 * smooth(1.2, 0.6, mouth) + 0.3 * smooth(16, 4, Math.abs(y - 90 + x * 0.3)) * smooth(0.1, 0.4, t);
      return [px([[x, y + dip]])[0], tone - [0.3, 0.62, 0.44, 0.78][row % 4]];
    }, weight * 0.72, 'shade');
  }
  /* closed eye, brow, nostril, lips */
  line([[5.4, 40.4], [12, 44.6], [20, 44.4], [27, 40.6]], 1.7);
  line([[6.6, 37], [13, 34.6], [21, 35.2], [28, 38.6]], 0.8, 'shade');
  for (const t of [0.12, 0.3, 0.48, 0.66, 0.84]) {
    const x = lerp(5.4, 27, t);
    const y = 40.4 + 4.6 * Math.sin(Math.PI * lerp(0.1, 0.94, t));
    line([[x, y], [x - 1 + t * 1.6, y + 2.2], [x - 1.8 + t * 2.6, y + 4]], 0.8);
  }
  line([[-1, 29.4], [8, 25.4], [19, 26], [29, 30.4]], 1.8);
  line([[0, 31.4], [9, 27.8], [20, 28.4]], 0.9, 'shade');
  line([[-3.4, 55.4], [0.8, 58], [0.6, 62.6], [-3, 63.8]], 1.1);
  line([[-9.6, 62], [-7.4, 60.4], [-5, 61.8]], 1.2);
  line([[-3.6, 75.6], [3, 76.8], [10, 75.8]], 1.5);
  line([[1, 68], [6, 70], [10, 73.6]], 0.6, 'shade');
  line([[-2, 86.6], [4, 87], [8, 85.4]], 0.7, 'shade');
  /* ear */
  line([[48, 44], [42.6, 38.6], [39.4, 45], [42, 54], [46, 60]], 1.2);
  line([[47, 46], [43.6, 44], [43.4, 49.6], [46, 53]], 0.8, 'shade');
  /* hair runs back into the rock */
  for (let strand = 0; strand < 9; strand += 1) {
    const t = strand / 8;
    const start = resample([...hair].reverse(), 9)[strand];
    line([start, [start[0] + lerp(6, 10, t), start[1] - lerp(9, 2, t)], [start[0] + lerp(24, 27, t), start[1] - lerp(17, 1, t)], [start[0] + lerp(44, 40, t), start[1] - lerp(15, -9, t)]], strand % 2 ? 0.8 : 1.2, strand % 2 ? 'shade' : 'line');
  }
  plate.cut(px(profileLine), (t) => weight * 2 * Math.min(1, 0.3 + 6 * Math.min(t, 1 - t)));
  plate.cut(px(jaw.slice(0, 26)), (t) => weight * 1.4 * (1 - 0.7 * t));
  return plate;
}

/* ---------- the wave from outside ---------- */

/** The crest reaches under the gallery while the foot of the wave stays offshore. */
export function wavePlate(k: number, weight: number): Plate {
  const plate = new Plate();
  const px = (points: readonly Pt[]): Pt[] => scaled(points, k);
  const random = chance(29);
  const outer = resample(curve([[330, 4], [262, -14], [204, -48], [160, -92], [118, -126], [70, -141], [18, -131], [-23, -106], [-50, -65]]), 81);
  const inner = resample(curve([[-34, 4], [6, -1], [42, -20], [64, -48], [62, -80], [36, -99], [5, -103], [-32, -92], [-50, -65]]), 81);
  plate.cover(px([...outer, ...[...inner].reverse()]));
  /* the water runs up the back of the wave and over into the crest */
  const bands = k > 0.8 ? 25 : 14;
  for (let band = 1; band < bands; band += 1) {
    const v = band / bands;
    const from = Math.floor(4 + 22 * random() * v);
    const run = outer.map((point, index) => {
      const share = index / 80;
      return mixPt(point, inner[index], v * (0.35 + 0.65 * smooth(0, 0.55, share)) + 0.012 * Math.sin(index * 0.22 + band * 1.7));
    });
    let start = from;
    while (start < 78) {
      const end = Math.min(80, start + 20 + Math.floor(40 * random()));
      const piece = run.slice(start, end);
      const heavy = band % 3 === 0;
      if (piece.length > 3) plate.cut(px(piece), (t) => weight * (heavy ? 1.7 : 0.8) * Math.sin(Math.PI * clamp(0.06 + 0.88 * t)) ** 0.5, heavy ? 'line' : 'shade');
      start = end + 2 + Math.floor(4 * random());
    }
  }
  /* the hollow below the crest */
  for (let rib = 1; rib < 9; rib += 1) {
    const v = rib / 9;
    plate.cut(px(inner.slice(10 + rib * 2, 72 - rib * 3).map(([x, y]) => [lerp(x, 20, 0.36 * v), lerp(y, -54, 0.3 * v)] as Pt)), (t) => weight * 0.8 * (1 - v * 0.6) * Math.sin(Math.PI * clamp(0.05 + 0.9 * t)) ** 0.5, 'shade');
  }
  plate.cut(px(outer), (t) => weight * lerp(0.8, 1.9, t));
  plate.cut(px(inner), (t) => weight * lerp(1, 2, smooth(0.2, 0.8, t)));
  /* foam: the crest breaks into hooked fingers that reach forward */
  const claw = (x: number, y: number, angle: number, size: number, ink: 'line' | 'shade' = 'line'): void => {
    const hook = place(curve([[0.1, 0], [-0.5, -0.34], [-1.05, -0.26], [-1.34, 0.16], [-1.2, 0.56]], false, 5), x, y, size, size, angle);
    plate.cut(px(hook), (t) => weight * 2.3 * (1 - 0.86 * t), ink);
    plate.cut(px(place(curve([[-0.1, 0.24], [-0.56, 0.02], [-0.86, 0.2], [-0.9, 0.5]], false, 4), x, y, size, size, angle)), (t) => weight * 1.2 * (1 - 0.8 * t), ink);
  };
  for (let index = 47; index <= 80; index += 1) {
    const [x, y] = outer[index];
    const [nx, ny] = outer[Math.min(80, index + 1)];
    const [bx, by] = outer[index - 1];
    const share = (index - 47) / 33;
    const along = Math.atan2(ny - by, nx - bx) + Math.PI;
    claw(x, y, along + lerp(0.2, -0.3, share) + 0.5 * (random() - 0.5), lerp(2.2, 11.5, share ** 1.2) * (0.75 + 0.5 * random()), index % 3 === 1 ? 'shade' : 'line');
  }
  for (let index = 56; index < 80; index += 2) {
    const [x, y] = inner[index];
    claw(x, y, -0.2 - 1.1 * random(), 5 + 5 * random(), index % 4 ? 'line' : 'shade');
  }
  /* spray */
  for (let drop = 0; drop < 38; drop += 1) {
    const far = random() ** 0.7;
    const angle = lerp(2, 3.6, random());
    const r = lerp(0.22, 0.5, random() ** 2);
    plate.cut(px(ellipse(-23 + Math.cos(angle) * (10 + 26 * far), -76 + Math.sin(angle) * (8 + 34 * far), r, r, 0, 0, TAU, 9)), () => weight * 0.95);
  }
  return plate;
}

/* ---------- the common ground ---------- */

/** Layers of rock that run on without an end. `top` gives the upper edge of the ground for every place. */
export function groundPlate(k: number, weight: number, half: number, deep: number, top: (x: number) => number): Plate {
  const plate = new Plate();
  const rough = unevenness(91);
  const random = chance(17);
  const layer = (x: number, v: number): number => {
    const y0 = top(x);
    const fold = 13 * Math.sin(x / 96 + v * 1.6) + 6 * Math.sin(x / 41 - v * 3) + 3 * rough(x / 22, v * 6);
    return lerp(y0, deep, v) + fold * smooth(0, 0.4, v) * (1 - 0.3 * v);
  };
  const outline: Pt[] = [];
  for (let x = -half; x <= half; x += 4) outline.push([x, layer(x, 0)]);
  plate.cover(scaled([[-half, deep + 40], ...outline, [half, deep + 40]], k));
  const seams = Math.max(7, Math.round(((deep - 430) * k) / 21));
  for (let seam = 0; seam < seams; seam += 1) {
    const v0 = (seam / seams) ** 1.05;
    const v1 = ((seam + 1) / seams) ** 1.05;
    /* the border of a layer, and within it one way of hatching: rules, slanting strokes or stones */
    let x = -half;
    while (x < half) {
      const end = Math.min(half, x + 120 + 260 * random());
      const line: Pt[] = [];
      for (let at = x; at <= end; at += 5) line.push([at, layer(at, v0)]);
      plate.cut(scaled(line, k), () => weight * (seam === 0 ? 2.2 : lerp(1.45, 0.95, v0)), v0 > 0.72 ? 'shade' : 'line');
      x = end + (seam === 0 ? 0 : 4 + 9 * random());
    }
    const kind = seam % 3;
    if (kind === 0) {
      for (const share of [0.28, 0.52, 0.76]) {
        let at = -half + 30 * random();
        while (at < half) {
          const end = at + 40 + 120 * random();
          const line: Pt[] = [];
          for (let px = at; px <= Math.min(half, end); px += 6) line.push([px, layer(px, lerp(v0, v1, share))]);
          if (line.length > 2) plate.cut(scaled(line, k), weight * 0.8, v0 > 0.6 ? 'dim' : 'shade');
          at = end + 6 + 16 * random();
        }
      }
    } else if (kind === 1) {
      for (let at = -half; at < half; at += 5.4 / k) {
        if (random() < 0.12) continue;
        const a: Pt = [at + 4, layer(at + 4, lerp(v0, v1, 0.14))];
        const b: Pt = [at - 4, layer(at - 4, lerp(v0, v1, 0.86))];
        plate.cut(scaled([a, mixPt(a, b, 0.5), b], k), weight * 0.8, v0 > 0.6 ? 'dim' : 'shade');
      }
    } else {
      for (let at = -half + 8 * random(); at < half; at += (13 + 11 * random()) / k) {
        const v = lerp(v0, v1, 0.3 + 0.42 * random());
        const r = (2 + 2.2 * random()) / k;
        plate.cut(scaled(ellipse(at, layer(at, v), r * 1.7, r, 0.2 * (random() - 0.5), 0, TAU, 12), k), (t) => weight * (0.7 + 0.5 * Math.sin(Math.PI * t)), 'shade');
      }
    }
  }
  return plate;
}

/** The mouth of a cave at the foot of the mountain. Its floor is y = 0. */
export function cavePlate(k: number, weight: number): Plate {
  const plate = new Plate();
  const arch = curve([[-34, 2], [-33, -14], [-24, -30], [-6, -39], [14, -36], [29, -24], [35, -8], [35, 2]], false, 8);
  const rock = curve([[-48, 4], [-47, -20], [-35, -41], [-10, -53], [18, -49], [40, -33], [49, -10], [49, 4]], false, 8);
  const ring = [...rock, ...[...arch].reverse()];
  plate.cover(scaled([...rock], k));
  cutPlanes(plate, ring, k, weight, {
    seed: 57,
    wide: 13,
    high: 11,
    near: 2.7,
    far: 6,
    tilt: 0.8,
    slope: (x) => [-x / 40, 0.6],
    light: (x, _, dx, dy) => 0.55 + ((dx * 0.5 + dy * 0.6 + 0.3) / Math.sqrt(dx * dx + dy * dy + 1) - 0.4) * 1.5 - 0.1 * Math.sign(x),
  });
  plate.cut(scaled(arch, k), (t) => weight * (1.1 + 0.8 * t));
  plate.cut(scaled(curve([[-43, 1], [-19, 2], [2, 1], [21, 3], [43, 1]]), k), weight * 1.55);
  plate.cut(scaled(curve([[-30, 5], [-6, 4], [24, 6]]), k), weight, 'shade');
  return plate;
}

