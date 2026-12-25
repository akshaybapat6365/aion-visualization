/*
 * The mountain under the lighthouse. All measures are units of the scene: the
 * water is cut at y = 0, the foot stands at y = FOOT, one unit is one pixel of
 * a wide picture when the whole mountain is seen.
 */

import { Plate, chance, clamp, lerp, smooth } from './engrave';
import type { Pt } from './engrave';
import { FACE_EDGE } from './forms';
import { Facets, Relief, course, engrave, faceOf, unevenness } from './relief';
import type { Face } from './relief';

/** Depth of the foot of the mountain. */
export const FOOT = 430;

export interface Peak {
  seed: number;
  foot: number;
  /** Distance of the left and of the right edge from the middle, by depth. */
  left: readonly Pt[];
  right: readonly Pt[];
  /** Places of the great ridges between the left edge (-1) and the right edge (1), the depth at which each begins, and its height. */
  ridges: readonly (readonly [place: number, from: number, high: number])[];
  /** Part of the left edge that follows a drawn line. */
  carved?: readonly Pt[];
}

export const MAIN: Peak = {
  seed: 7,
  foot: FOOT,
  left: [[-40, 30], [0, 58], [36, 72], [70, 92], [104, 114], [126, 142], [170, 176], [220, 214], [256, 222], [310, 262], [362, 316], [400, 362], [430, 402]],
  carved: FACE_EDGE,
  right: [[-40, 28], [0, 56], [40, 70], [80, 96], [120, 124], [170, 148], [214, 190], [250, 204], [300, 250], [344, 300], [390, 346], [430, 398]],
  ridges: [
    [-0.94, 0, 18],
    [-0.74, 70, 26],
    [-0.47, -34, 50],
    [-0.2, 168, 28],
    [0.02, 132, 36],
    [0.24, 186, 28],
    [0.47, -34, 50],
    [0.72, 60, 26],
    [0.94, 0, 18],
  ],
};

export interface Rock {
  peak: Peak;
  face: Face;
  /** Edges of the rock by depth, one entry for each unit from y = -40. */
  lefts: Float32Array;
  rights: Float32Array;
  crests: readonly Crest[];
}

/** The line along the top of a ridge. */
export interface Crest {
  points: Pt[];
  high: number;
  /** 0 for a great ridge, 1 and 2 for those that leave it. */
  level: number;
}

const EDGE_TOP = -40;

/** The left and the right edge of a mountain, one entry for each unit of depth from EDGE_TOP on. */
export function edgesOf(peak: Peak): [Float32Array, Float32Array] {
  const count = Math.ceil(peak.foot - EDGE_TOP) + 40;
  const pair = ([-1, 1] as const).map((side) => {
    const profile = course(side < 0 ? peak.left : peak.right);
    const rough = unevenness(peak.seed * 11 + side);
    return Float32Array.from({ length: count }, (_, index) => {
      const y = EDGE_TOP + index;
      const calm = smooth(-40, 20, y);
      const crag = 6 * rough(y / 23, 3) + 5 * Math.abs(rough(y / 11, 9)) + 1.4 * rough(y / 5, 17);
      return side * (profile(y) + calm * crag);
    });
  }) as [Float32Array, Float32Array];
  if (peak.carved) {
    const drawn = new Map<number, number>();
    let last = peak.carved[0];
    for (const point of peak.carved) {
      const parts = Math.max(1, Math.ceil(Math.abs(point[1] - last[1])));
      for (let part = 0; part <= parts; part += 1) {
        const index = Math.round(lerp(last[1], point[1], part / parts) - EDGE_TOP);
        drawn.set(index, Math.min(drawn.get(index) ?? Infinity, lerp(last[0], point[0], part / parts)));
      }
      last = point;
    }
    const lefts = pair[0];
    const rows = [...drawn.keys()];
    const [top, end] = [Math.min(...rows), Math.max(...rows)];
    /* above and below the drawn line the rock runs into it */
    const reach = 44;
    for (let off = 1; off <= reach; off += 1) {
      const near = smooth(reach, 0, off);
      lefts[top - off] = lerp(lefts[top - off], (drawn.get(top) as number) + off * 0.55, near);
      lefts[end + off] = lerp(lefts[end + off], (drawn.get(end) as number) - off * 0.8, near);
    }
    for (const [index, x] of drawn) lefts[index] = x;
  }
  return pair;
}

/** The edges of a mountain at a depth. */
export function spanAt([lefts, rights]: readonly [Float32Array, Float32Array], y: number): Pt {
  const index = Math.round(clamp(y - EDGE_TOP, 0, lefts.length - 1));
  return [lefts[index], rights[index]];
}

const insideOf = (rock: Rock) => (x: number, y: number): boolean => {
  const index = Math.round(y - EDGE_TOP);
  return index >= 0 && index < rock.lefts.length && x > rock.lefts[index] && x < rock.rights[index];
};

/** Light from above and from the left. */
export function lit(dx: number, dy: number): number {
  return (dx * 0.62 + dy * 0.6 + 0.36) / Math.sqrt(dx * dx + dy * dy + 1);
}

function* rockOf(peak: Peak, cell = 2): Generator<void, Rock> {
  const { seed, foot } = peak;
  const random = chance(seed);
  const left = course(peak.left);
  const right = course(peak.right);
  const [lefts, rights] = edgesOf(peak);
  const relief = new Relief(-left(foot) - 30, EDGE_TOP, right(foot) + 30, foot + 24, 4, -70);
  const sway = unevenness(seed + 5);
  const crests: Crest[] = [];
  const path = (place: number, y: number): Pt => {
    const half = place < 0 ? left(y) : right(y);
    return [place * half + (6 + y * 0.03) * sway(y / 46, place * 9 + 4) + 4 * sway(y / 17, place * 9 + 40), y];
  };
  const spur = (start: Pt, angle: number, length: number, high: number, level: number): void => {
    let [x, y] = start;
    let turn = angle;
    const parts = Math.max(3, Math.round(length / 9));
    const points: Pt[] = [start];
    let before = high;
    for (let part = 1; part <= parts; part += 1) {
      turn += (random() - 0.5) * 0.7 + (angle - turn) * 0.3;
      const last: Pt = [x, y];
      x += Math.sin(turn) * (length / parts);
      y += Math.cos(turn) * (length / parts);
      const now = high * (1 - 0.8 * (part / parts));
      relief.ridge(last, [x, y], before, now, 1.05, (Math.max(before, now) + 30) / 1.05);
      points.push([x, y]);
      if (level < 2 && part > 1 && part < parts && random() < 0.55) {
        const side = random() < 0.5 ? -1 : 1;
        spur([x, y], turn + side * lerp(0.6, 1.05, random()), length * lerp(0.35, 0.6, random()), now * 0.85, level + 1);
      }
      before = now;
    }
    crests.push({ points, high, level });
  };
  for (const [place, from, high] of peak.ridges) {
    let last = path(place, from);
    const points: Pt[] = [last];
    let side = random() < 0.5 ? -1 : 1;
    let next = from + 16 + random() * 20;
    const lift = (at: number): number => high * (0.72 + 0.28 * smooth(0, 200, at)) * smooth(from - 40, from + 24, at);
    for (let y = from + 8; y <= foot + 20; y += 8) {
      const here = path(place, y);
      relief.ridge(last, here, lift(y - 8), lift(y), 0.92, 84);
      points.push(here);
      if (y > next) {
        const lean = Math.atan2(here[0] - last[0], 8);
        spur(here, lean + side * lerp(0.55, 1.0, random()), lerp(34, 86, random()) * (0.7 + 0.6 * clamp(y / foot)), lift(y) * 0.92, 1);
        side = -side;
        next = y + 14 + random() * 24;
      }
      last = here;
    }
    crests.push({ points, high, level: 0 });
    yield;
  }
  const rough = unevenness(seed + 21);
  const large = new Facets(seed + 31, 21, 30);
  const small = new Facets(seed + 47, 8, 12);
  const face = yield* faceOf(relief, {
    cell,
    box: [-left(foot) - 20, EDGE_TOP, right(foot) + 20, foot + 14],
    slope: (x, y, dx, dy) => {
      const u = x / Math.max(20, x < 0 ? left(y) : right(y));
      const round = -1.9 * u ** 7;
      const [ax, ay] = large.tilt(large.at(x + 7 * rough(x / 17, y / 17), y + 7 * rough(x / 19, y / 13 + 50)));
      const [bx, by] = small.tilt(small.at(x + 2.4 * rough(x / 5, y / 5), y));
      return [dx + round + 0.8 * ax + 0.42 * bx, dy + 0.72 + 0.85 * ay + 0.5 * by];
    },
    light: (_, y, dx, dy) => clamp((lit(dx, dy) - 0.12) * 1.12) ** 1.15 * (1 - 0.25 * smooth(0, foot, y)),
  });
  return { peak, face, lefts, rights, crests };
}

/** The lines on the crests of the ridges: they break off and begin again. */
function cutCrests(plate: Pick<Plate, 'cut'>, rock: Rock, scale: number, width: number, from: number, to: number, levels: number): void {
  const inside = insideOf(rock);
  const random = chance(rock.peak.seed + 77);
  for (const { points, level } of rock.crests) {
    if (level > levels) continue;
    let run: Pt[] = [];
    const close = (): void => {
      if (run.length > 2) plate.cut(run, width * (level === 0 ? 1.25 : level === 1 ? 1 : 0.8), level === 0 ? 'line' : 'shade');
      run = [];
    };
    points.forEach(([x, y]) => {
      if (y < from || y > to || !inside(x, y) || random() < 0.16) close();
      else run.push([(x + (random() - 0.5) * 2.4) * scale, y * scale]);
    });
    close();
  }
}

/** The edge of the rock against the water. */
function cutEdges(plate: Pick<Plate, 'cut'>, rock: Rock, scale: number, width: number, from: number, to: number): void {
  const random = chance(rock.peak.seed + 5);
  for (const side of [rock.lefts, rock.rights]) {
    let y = from;
    while (y < to) {
      const end = Math.min(to, y + 14 + random() * 44);
      const line: Pt[] = [];
      for (let at = y; at <= end; at += 1.5) line.push([side[Math.round(at - EDGE_TOP)] * scale, at * scale]);
      if (line.length > 3) plate.cut(line, width * (side === rock.rights ? 0.8 : 1.15), side === rock.rights ? 'shade' : 'line');
      y = end + 1 + random() * 5;
    }
  }
}

/** The inner faces of the two supports, exposed only in the view of the two bases. */
export function cleftPlate(k: number, weight: number): Plate {
  const plate = new Plate();
  const rough = unevenness(47);
  const opening = course([[0, 8], [28, 13], [62, 23], [106, 34], [140, 42], [182, 48], [218, 49], [248, 19], [268, 0]]);
  const edge = (side: number): Pt[] => Array.from({ length: 135 }, (_, i) => {
    const y = i * 2;
    const rock = 7 * rough(y / 19, side) + 2.3 * rough(y / 3.2, side);
    return [side * (opening(y) + rock) * k, (y + side * 26 * smooth(140, 230, y)) * k];
  });
  const left = edge(-1);
  const right = edge(1);
  /* Break the foot of the cleft into shadowed spurs of the lower rock. */
  const spurs: Pt[] = [[-21, 219], [-17, 229], [-6, 205], [4, 245], [11, 236], [21, 266]];
  plate.cover([...left.slice(0, 122), ...spurs.map(([x, y]): Pt => [x * k, y * k]), ...right.slice(0, 123).reverse()]);
  for (const rim of [left, right]) {
    const side = rim === left ? -1 : 1;
    const rand = chance(82 + side);
    for (let i = 0; i < 110; i += 9) {
      const fade = 1 - smooth(62, 114, i);
      plate.cut(rim.slice(i, i + 11), weight * 1.65 * fade);
      for (let line = 1; line <= 3; line += 1) {
        const start = i + Math.floor(rand() * 6);
        const run = rim.slice(start, start + 5 + Math.floor(rand() * 12));
        plate.cut(run.map(([x, y], j) => [x + side * k * (line * 3.4 + 0.35 * j + rand()), y]), weight * fade, line === 1 ? 'line' : 'shade');
      }
    }
  }
  return plate;
}

/** The two buttresses that carry the tower: between the dark cleft in the middle and the outer flanks. */
function onLeg(peak: Peak, x: number, y: number): boolean {
  const half = course(x < 0 ? peak.left : peak.right)(y);
  const place = Math.abs(x) / half;
  return y < 236 && place > 0.17 + 0.0002 * y && place < 0.76 - 0.0005 * y;
}

export interface MountainPlates {
  rest: Plate;
  legs: Plate;
}

/** A mountain below the water, in portions, down to its foot or to a given depth. The buttresses lie on a plate of their own. */
export function* mountainPlates(peak: Peak, scale: number, weight: number, split: boolean, deep = peak.foot): Generator<void, MountainPlates> {
  const rest = new Plate();
  const legs = new Plate();
  const rock = yield* rockOf(peak, scale > 0.7 ? 2 : 3);
  const left = course(peak.left)(peak.foot) + 24;
  const right = course(peak.right)(peak.foot) + 24;
  const router: Pick<Plate, 'cut'> = {
    cut(points, width, ink) {
      const [x, y] = points[points.length >> 1];
      return (split && onLeg(peak, x / scale, y / scale) ? legs : rest).cut(points, width, ink);
    },
  };
  const inside = insideOf(rock);
  const fine = scale > 0.7;
  yield* engrave(router, rock.face, { box: [-left, -2, right, deep + 6], scale, inside, near: fine ? 2.15 : 2.3, far: fine ? 8 : 6.5, long: fine ? 46 : 26, width: weight, seed: 3, dark: 0.13 });
  /* the sides in shade: a few fine lines across the slope */
  yield* engrave(router, rock.face, {
    box: [-left, -2, right, deep + 6],
    scale,
    inside,
    tone: (light) => (light < 0.17 ? 0.3 : -1),
    near: 3.4,
    far: fine ? 5.6 : 5,
    long: fine ? 26 : 14,
    width: weight * 0.78,
    seed: 9,
    dark: 0.05,
    turn: 0.62,
    ink: () => 'dim',
  });
  cutCrests(router, rock, scale, weight * 1.05, 0, deep, 0);
  yield;
  cutEdges(router, rock, scale, weight * 1.3, 0, deep);
  return { rest, legs };
}
