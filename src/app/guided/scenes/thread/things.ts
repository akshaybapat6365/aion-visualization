/* The spinner in the cave, the locket with two fathers, the relief with its yoke, and the four faces in the robe. */

import { Body, Plate, TAU, curve, dense, ellipse, lerp, place, profile, resample } from './engrave';
import type { Pt } from './engrave';
import { arm, cloth, foot, head } from './people';
import type { Hand } from './people';

const scaled = (points: readonly Pt[], s: number): Pt[] => points.map(([x, y]) => [x * s, y * s] as Pt);

/** Height of the spinner in heads, from the floor to the tip of the distaff. */
export const SPINNER_HEADS = 5.95;
/** Where the thread runs through her fingers, and where the spindle hangs, in heads from the middle of her seat on the floor. */
export const FINGERS: Pt = [2.66, -3.86];
export const SPINDLE: Pt = [2.68, -2.3];

/** The Spinning Woman: old and calm, seated on a stone, with a tall distaff in the bend of her arm. */
export function spinner(size: number, weight: number): Plate {
  const plate = new Plate();
  const s = size / SPINNER_HEADS;
  const hand: Hand = { plate, s, weight };
  /* the stone on which she sits */
  const stone = curve(scaled([[-1.5, 0.02], [-1.62, -0.7], [-1.3, -1.46], [-0.4, -1.7], [0.5, -1.62], [0.86, -0.9], [0.8, 0.02]], s), false, 8);
  plate.cover(stone);
  plate.hatch(stone, 1.2, 3, weight * 0.6, { tone: (x, y) => 0.36 + (x + y * 0.3) / (3.4 * s) });
  plate.contour(stone, weight * 0.8, weight * 1.5);
  /* the arm behind, which draws the thread */
  arm(hand, [[0.36, -4.02], [1.3, -3.16], [2.32, -3.74]], { turn: -0.16 });
  foot(hand, 1.5, 0, 1);
  /* robe over lap and knees */
  cloth(hand, [[-0.96, -2.5], [-1.1, -1.7], [-0.5, -1.0], [0.0, -0.5], [0.14, -0.06]], [[0.5, -2.6], [1.36, -2.34], [1.9, -1.86], [1.86, -1.0], [2.0, -0.06]], { folds: 8, seed: 15, hem: 0.08, start: [0, 0.3], dark: 0.06 });
  /* back and breast, a little stooped */
  cloth(hand, [[-0.3, -4.62], [-0.86, -4.3], [-1.08, -3.4], [-0.98, -2.2]], [[0.42, -4.5], [0.72, -3.9], [0.66, -3.2], [0.6, -2.3]], { folds: 6, seed: 19, hem: 0.02, start: [0, 0.4], dark: 0.1 });
  /* distaff: a tall pole with the wool bound to its head */
  const pole = new Body(scaled([[-1.7, -0.3], [-1.22, -3.2], [-0.96, -5.5]], s), () => 0.05 * s, undefined, 30);
  plate.form(pole.outline(0, 1, 16), weight * 0.9, weight * 1.5);
  const wool = new Body(scaled([[-1.16, -3.94], [-1.04, -4.9], [-0.92, -5.95]], s), profile([0.12, 0.42, 0.52, 0.46, 0.3, 0.05].map((w) => w * s)), undefined, 40);
  const puff = wool.outline(0, 1, 40).map(([x, y], index) => [x + Math.sin(index * 1.3) * 0.025 * s, y + Math.cos(index * 1.7) * 0.018 * s] as Pt);
  plate.cover(puff);
  for (let strand = 0; strand < 9; strand += 1) {
    const v = lerp(-0.86, 0.86, strand / 8);
    plate.cut(Array.from({ length: 16 }, (_, index) => wool.at(lerp(0.03, 0.97, index / 15), v + 0.05 * Math.sin(index * 0.9 + strand * 2))), weight * (strand % 2 ? 0.95 : 0.6), strand % 2 ? 'line' : 'shade');
  }
  for (const u of [0.3, 0.36, 0.62, 0.68]) plate.cut([-1, -0.5, 0, 0.5, 1].map((v) => wool.at(u + 0.04 * (1 - v * v), v)), () => weight * 1.2);
  plate.contour(puff, weight * 0.8, weight * 1.5);
  /* the arm in front holds the distaff */
  arm(hand, [[-0.34, -4.1], [0.2, -3.06], [-0.96, -3.36]], { fist: true, wide: 1.06 });
  head(hand, { x: 0.18, y: -4.44, turn: 0.24, look: 1, wear: 'hood', size: 0.96 });
  return plate;
}

/** The spindle with its whorl and the wound thread; it hangs from 0, 0 and turns, so that its marks wander. */
export function spindle(s: number, weight: number, turn: number): Plate {
  const plate = new Plate();
  const stem = new Body(scaled([[0, 0], [0, 1.5]], s), profile([0.03, 0.06, 0.06, 0.03].map((w) => w * s)), undefined, 20);
  plate.form(stem.outline(0, 1, 12), weight * 0.8, weight * 1.4);
  /* wound thread */
  const cop = new Body(scaled([[0, 0.24], [0, 0.66], [0, 1.08]], s), profile([0.05, 0.22, 0.27, 0.22, 0.12].map((w) => w * s)), undefined, 24);
  plate.cover(cop.outline(0, 1, 18));
  const rows = Math.max(6, Math.round((0.84 * s) / 2.3));
  for (let row = 1; row < rows; row += 1) {
    const u = row / rows;
    const lean = 0.05 * Math.sin(turn + row * 0.5);
    plate.cut([-1, -0.5, 0, 0.5, 1].map((v) => cop.at(u + lean * v + 0.05 * (1 - v * v), v)), () => weight * 0.95, 'accent');
  }
  plate.contour(cop.outline(0, 1, 18), weight * 0.8, weight * 1.4, 'accent');
  /* whorl */
  const disk = ellipse(0, 1.14 * s, 0.4 * s, 0.12 * s).slice(0, -1);
  plate.form(disk, weight, weight * 1.8);
  for (let mark = 0; mark < 3; mark += 1) {
    const angle = turn + (mark * TAU) / 3;
    plate.cut([[Math.cos(angle) * 0.12 * s, (1.14 + Math.sin(angle) * 0.036) * s], [Math.cos(angle) * 0.34 * s, (1.14 + Math.sin(angle) * 0.1) * s]], () => weight * 1.1);
  }
  return plate;
}

/** The same spindle on its side, with the loose end trailing over the stone. */
export function restingSpindle(s: number, weight: number): Plate {
  const plate = new Plate();
  const line = (points: Pt[], width: number, ink: 'shade' | 'accent'): void => {
    plate.cut(curve(scaled(points, s)), width * weight, ink);
  };
  line([[-3.6, 0.12], [-2, 0.15], [0.6, 0.1], [2.6, 0.14]], 0.9, 'shade');
  line([[-3.3, 0], [-2.84, -0.14], [-2.12, -0.02], [-1.54, 0],
    [-1.13, -0.16], [-1.48, -0.24], [-1.65, -0.1], [-1.18, -0.04], [-0.65, -0.16], [-0.12, -0.56]], 1.33, 'accent');
  plate.add(spindle(1.42 * s, weight, 0), -0.98 * s, -0.36 * s, 1, 1, -Math.PI / 2 - 0.13);
  return plate;
}

/** The yoke that is also the roof of the relief: one beam with an arch over each head. Its middle is at 0, 0; `apart` is the distance of the heads. */
export function yoke(half: number, apart: number, rise: number, thick: number, weight: number): Plate {
  const plate = new Plate();
  const a = apart / 2;
  const reach = Math.min(a * 0.72, (half - a) * 0.9);
  const wave = (x: number): number => -rise * Math.exp(-(((Math.abs(x) - a) / (reach * 0.72)) ** 4));
  const spine: Pt[] = Array.from({ length: 61 }, (_, index) => {
    const x = lerp(-half, half, index / 60);
    return [x, wave(x)] as Pt;
  });
  const swell = (u: number): number => {
    const x = Math.abs(lerp(-half, half, u));
    return thick * (0.36 + 0.22 * Math.exp(-((x / (a * 0.5)) ** 2)) + 0.12 * Math.exp(-(((half - x) / (thick * 1.4)) ** 2)));
  };
  const beam = new Body(spine, swell, undefined, 120);
  const outline = beam.outline(0, 1, 110);
  plate.cover(outline);
  /* grain of the wood */
  for (const v of [-0.62, -0.3, 0.05, 0.36, 0.68]) plate.cut(beam.edge(v, 0.02, 0.98, 90), (t) => weight * (0.55 + 0.3 * Math.sin(t * 31 + v * 9)), 'shade');
  plate.contour(outline, weight * 1.1, weight * 2.2);
  /* carved notches */
  const marks = Math.round((half * 2) / Math.max(7, thick * 0.55));
  for (let mark = 1; mark < marks; mark += 1) {
    const u = mark / marks;
    plate.cut([beam.at(u, 0.46), beam.at(u, 0.92)], () => weight * 0.9);
  }
  for (const side of [-1, 1]) {
    const knob = ellipse(side * half, 0, thick * 0.6, thick * 0.6).slice(0, -1);
    plate.form(knob, weight, weight * 2);
    plate.cut(ellipse(side * half, 0, thick * 0.3, thick * 0.3), () => weight * 0.9);
  }
  /* the ring in the middle by which a yoke is drawn */
  plate.form(ellipse(0, thick * 0.98, thick * 0.52, thick * 0.52).slice(0, -1), weight * 1.1, weight * 1.9);
  plate.form(ellipse(0, thick * 0.98, thick * 0.3, thick * 0.3).slice(0, -1), weight * 0.9, weight * 1.3);
  plate.form(dense(scaled([[-0.26, -0.7], [0.26, -0.7], [0.26, 0.7], [-0.26, 0.7]], thick), 4), weight, weight * 1.8);
  return plate;
}

/** The stone frame of the relief: two pillars on a step. It stands on y = 0. */
export function shrine(half: number, high: number, thick: number, weight: number): Plate {
  const plate = new Plate();
  for (const side of [-1, 1]) {
    const x = side * half;
    const shaft = dense([[x - thick * 0.4, -high], [x + thick * 0.4, -high], [x + thick * 0.44, 0], [x - thick * 0.44, 0]], 24);
    plate.cover(shaft);
    for (let flute = 0; flute < 5; flute += 1) {
      const k = (flute + 0.5) / 5;
      plate.cut([[x + lerp(-0.4, 0.4, k) * thick, -high + thick * 0.8], [x + lerp(-0.44, 0.44, k) * thick, -thick * 0.9]], () => weight * (0.55 + 0.6 * k), flute > 2 ? 'line' : 'shade');
    }
    plate.contour(shaft, weight * 0.8, weight * 1.6);
    for (const [y, wide] of [[-high + thick * 0.24, 0.66], [-thick * 0.44, 0.7]] as const) {
      const slab = dense([[x - thick * wide, y - thick * 0.24], [x + thick * wide, y - thick * 0.24], [x + thick * wide, y + thick * 0.24], [x - thick * wide, y + thick * 0.24]], 6);
      plate.form(slab, weight * 0.9, weight * 1.7);
    }
  }
  /* the step on which the two stand */
  const step = dense([[-half - thick * 0.9, -thick * 0.24], [half + thick * 0.9, -thick * 0.24], [half + thick * 0.9, thick * 0.12], [-half - thick * 0.9, thick * 0.12]], 40);
  plate.form(step, weight * 0.9, weight * 1.8);
  return plate;
}

/** One half of the open locket: an oval frame with a beaded rim. Its middle is at 0, 0. */
function shell(plate: Plate, cx: number, rx: number, ry: number, weight: number): void {
  plate.form(ellipse(cx, 0, rx, ry, 0, 0, TAU, 60).slice(0, -1), weight * 1.2, weight * 2.4);
  plate.contour(ellipse(cx, 0, rx * 0.86, ry * 0.89, 0, 0, TAU, 60).slice(0, -1), weight * 0.8, weight * 1.4);
  const beads = Math.round((rx + ry) / 3.1);
  for (let bead = 0; bead < beads; bead += 1) {
    const angle = (bead / beads) * TAU;
    plate.cut([[cx + Math.cos(angle) * rx * 0.9, Math.sin(angle) * ry * 0.915], [cx + Math.cos(angle) * rx * 0.965, Math.sin(angle) * ry * 0.975]], () => weight * 1.2, 'shade');
  }
}

/** Distance of the middle of each half from the hinge, for a locket whose halves are `rx` wide. */
export const HALF_LOCKET = 1.08;

/** The locket: on the left an empty frame for the father of thread, on the right the real father behind a veil. */
export function locket(rx: number, ry: number, weight: number): Plate {
  const plate = new Plate();
  const off = rx * HALF_LOCKET;
  /* the chain runs from both halves up to the roof */
  for (const side of [-1, 1]) {
    const chain = resample(curve([[side * off, -ry * 1.0], [side * off * 0.92, -ry * 1.3], [side * off * 0.6, -ry * 1.62]]), 9);
    for (let link = 0; link < 8; link += 1) {
      const [ax, ay] = chain[link];
      const [bx, by] = chain[link + 1];
      const long = Math.hypot(bx - ax, by - ay) * 0.66;
      plate.contour(ellipse((ax + bx) / 2, (ay + by) / 2, long, link % 2 ? long * 0.22 : long * 0.52, Math.atan2(by - ay, bx - ax), 0, TAU, 14).slice(0, -1), weight * 0.8, weight * 1.1, 'shade');
    }
  }
  shell(plate, -off, rx, ry, weight);
  shell(plate, off, rx, ry, weight);
  for (const y of [-0.24, 0.24]) plate.form(dense([[-rx * 0.1, (y - 0.1) * ry], [rx * 0.1, (y - 0.1) * ry], [rx * 0.1, (y + 0.1) * ry], [-rx * 0.1, (y + 0.1) * ry]], 4), weight, weight * 1.6);
  /* the real father: head and shoulders */
  const hand: Hand = { plate: new Plate(), s: ry * 0.95, weight: weight * 1.25 };
  cloth(hand, [[-0.3, 0.02], [-0.72, 0.24], [-0.84, 0.6]], [[0.3, 0.02], [0.72, 0.24], [0.84, 0.6]], { folds: 4, seed: 3, hem: 0, start: [0, 0.2], dark: 0.2 });
  head(hand, { x: 0.04, y: 0.06, look: -1, wear: 'hat', beard: 'short', size: 0.92 });
  plate.add(clipped(hand.plate, off, ry * 0.62, rx * 0.85, ry * 0.89), 0, 0, 1, 1, 0, { line: 'shade' });

  /* The gauze slips from a pin over the right temple. Its lower folds
     spill past the rim, leaving the hat and face visible through the centre. */
  const gauze = (points: Pt[], wide: number, shade = false): void => {
    plate.cut(curve(place(points, off, 0, rx, ry)), wide * weight, shade ? 'shade' : 'line');
  };
  gauze([[0.43, -0.92], [-0.18, -0.78], [-0.79, -0.35], [-0.89, 0.19], [-0.71, 0.62], [-0.79, 0.91]], 1.65);
  gauze([[0.43, -0.92], [0.92, -0.46], [0.95, 0.13], [0.83, 0.6], [0.99, 0.94]], 1.6);
  gauze([[0.45, -0.91], [0.58, -0.44], [0.46, 0.04], [0.29, 0.56], [0.46, 1.03]], 1.5);
  gauze([[0.45, -0.85], [0.7, -0.31], [0.56, 0.4], [0.62, 0.92]], 0.9, true);
  gauze([[-0.67, 0.3], [-0.43, 0.62], [-0.37, 0.89], [-0.4, 1.09]], 1.3);
  gauze([[-0.55, -0.52], [-0.76, -0.08], [-0.6, 0.44], [-0.52, 0.8], [-0.61, 1.04]], 1.24);
  gauze([[0.78, -0.5], [0.81, -0.08], [0.68, 0.44], [0.74, 0.92]], 1.05, true);
  gauze([[0.16, 0.29], [-0.01, 0.66], [0.18, 1.13]], 1.12);
  const hem: Pt[] = [[-0.79, 0.91], [-0.65, 1.07], [-0.4, 1.09], [-0.22, 1.01], [0.1, 1.14], [0.35, 1.12], [0.58, 0.95], [0.84, 1.01], [0.99, 0.94]];
  gauze(hem, 1.9);
  gauze(hem.map(([x, y]) => [x, y - 0.065]), 0.9, true);
  plate.form(ellipse(off + 0.43 * rx, -0.92 * ry, rx * 0.1, ry * 0.075).slice(0, -1), weight, weight * 1.4);
  return plate;
}

/** The lines of a plate that lie inside an oval round cx, 0; the plate itself is moved to cx, cy first. */
function clipped(source: Plate, cx: number, cy: number, rx: number, ry: number): Plate {
  const moved = new Plate().add(source, cx, cy);
  const out = new Plate();
  const within = (x: number, y: number): boolean => ((x - cx) / rx) ** 2 + (y / ry) ** 2 <= 1;
  for (const { ink, data } of moved.cuts) {
    if (ink === 'cover') {
      const outline: Pt[] = [];
      for (let index = 0; index < data.length; index += 2) {
        const [dx, dy] = [(data[index] - cx) / rx, data[index + 1] / ry];
        const far = Math.max(1, Math.hypot(dx, dy));
        outline.push([cx + (dx / far) * rx, (dy / far) * ry]);
      }
      out.cover(outline);
      continue;
    }
    let run: Pt[] = [];
    let widths: number[] = [];
    const flush = (): void => {
      if (run.length > 1) {
        const own = widths;
        const last = run.length - 1;
        out.cut(run, (t) => own[Math.round(t * last)] * 2, ink);
      }
      run = [];
      widths = [];
    };
    for (let index = 0; index < data.length; index += 3) {
      if (within(data[index], data[index + 1])) {
        run.push([data[index], data[index + 1]]);
        widths.push(data[index + 2]);
      } else flush();
    }
    flush();
  }
  return out;
}

export type Visage = 'daughter' | 'sister' | 'beloved' | 'goddess';
export const VISAGES: readonly Visage[] = ['goddess', 'beloved', 'sister', 'daughter'];

/** Miniatures cut into the silk. Keep the features simple enough for a small robe. */
export function visage(kind: Visage, size: number, weight: number): Plate {
  const plate = new Plate();
  const child = kind === 'daughter';
  const s = size * (child ? 0.66 : 1);
  const stroke = (points: Pt[], width = 1.2): void => {
    plate.cut(curve(scaled(points, s)), weight * width);
  };
  const shape = (points: Pt[]): void => {
    plate.form(curve(scaled(points, s), true), weight, weight * 1.6);
  };
  /* Cheeks, chin and parted hair. */
  const chin = child ? 0.33 : 0.41;
  shape([[-0.34, -0.16], [-0.23, -0.4], [0.17, -0.43], [0.34, -0.16],
    [0.28, 0.16], [0.06, chin], [-0.17, chin - 0.06], [-0.31, 0.13]]);
  for (const side of [-1, 1]) {
    const line = (points: Pt[], width?: number): void => stroke(points.map(([x, y]) => [side * x, y]), width);
    line([[0, -0.33], [0.17, -0.18], [0.35, -0.11]], 1.4);
    line([[0.06, -0.01], [0.16, -0.045], [0.25, -0.01]], 1.7);
    if (child) {
      shape([[side * 0.29, -0.2], [side * 0.57, -0.38], [side * 0.69, -0.07],
        [side * 0.76, 0.17], [side * 0.48, 0.08]]);
      line([[0.37, -0.19], [0.49, -0.14], [0.58, 0.1]]);
    } else {
      line([[0, -0.47], [0.29, -0.4], [0.42, -0.12], [0.39, 0.12], [0.45, kind === 'sister' ? 0.17 : 0.41]], 1.5);
      if (kind === 'beloved') line([[0.21, -0.41], [0.49, -0.22], [0.51, 0.12], [0.57, 0.29], [0.5, 0.47]]);
    }
  }
  if (!child) stroke([[0.02, -0.02], [0.05, 0.1], [-0.02, 0.13]], 1.05);
  stroke([[-0.09, 0.21], [0, 0.23], [0.09, 0.21]], 1.45);
  if (kind === 'goddess') {
    for (let i = -3; i <= 3; i += 1) {
      const angle = i * 0.39;
      const ray = (d: number): Pt => [Math.sin(angle) * d, -0.03 - Math.cos(angle) * d];
      stroke([ray(0.46), ray(0.6), ray(i % 2 ? 0.73 : 0.82)], 2.1);
    }
  } else if (kind === 'beloved') {
    for (let petal = 0; petal < 5; petal += 1) {
      const turn = (petal * TAU) / 5;
      const bloom = place(ellipse(0.15, 0, 0.135, 0.082, 0, 0, TAU, 16), -0.37 * s, -0.31 * s, s, s, turn);
      plate.form(bloom.slice(0, -1), weight, weight * 1.28);
    }
    plate.form(ellipse(-0.37 * s, -0.31 * s, 0.075 * s, 0.075 * s).slice(0, -1), weight, weight * 1.2);
  } else if (kind === 'sister') {
    for (let i = 0; i < 4; i += 1) {
      const x = 0.4 - 0.03 * i;
      const y = 0.04 + 0.115 * i;
      const side = i % 2 ? -1 : 1;
      shape([[x - side * 0.09, y], [x + side * 0.11, y + 0.05], [x + side * 0.04, y + 0.21], [x - side * 0.08, y + 0.12]]);
    }
    stroke([[0.31, 0.55], [0.26, 0.65], [0.16, 0.71]], 2.4);
  }
  return plate;
}

/** In the larger knots the turns of the thread pass over and under each other. */
export function handKnot(r: number, weight: number): Plate {
  const plate = new Plate();
  const loop = curve(scaled([
    [0, -0.96], [0.53, -0.84], [0.95, -0.33], [0.86, 0.2], [0.45, 0.51],
    [-0.29, 0.59], [-0.86, 0.31], [-0.99, -0.22], [-0.68, -0.59],
    [-0.21, -0.63], [0.28, -0.31], [0.62, 0.36], [0.48, 0.81], [0.06, 1.01],
    [-0.46, 0.9], [-0.7, 0.36], [-0.57, -0.22], [-0.24, -0.84],
  ], r), true, 8);
  plate.cover(ellipse(0, 0, r, r * 0.98).slice(0, -1));
  plate.cut(loop, (t) => weight * (1.7 + 0.46 * Math.cos(6 * TAU * t)));
  /* The return crosses the first loop twice and tucks under at the side. */
  const turn = new Body(scaled([[-0.87, 0.29], [-0.55, 0.04], [-0.1, -0.11], [0.41, -0.46], [0.62, -0.75]], r), () => 0.17 * r);
  plate.cover(turn.outline());
  plate.rails(turn, 0, 1, 1.28 * weight, 1.92 * weight);
  const over = new Body(loop.slice(8 * 10, 8 * 12), () => 1.9 * weight);
  plate.cover(over.outline());
  plate.cut(over.spine, () => 1.66 * weight);
  return plate;
}

/** A knot in the thread: a small ball in which the thread winds over itself. */
export function knot(r: number, weight: number): Plate {
  const plate = new Plate();
  plate.form(ellipse(0, 0, r, r * 0.92, 0.4).slice(0, -1), weight * 1.5, weight * 2.1);
  for (const [bow, turn] of [[0.5, 0.5], [-0.1, 0.5], [0.45, 2.2], [-0.2, 2.2]] as const) {
    plate.cut(place(curve(scaled([[-0.86, bow * 0.5], [0, bow], [0.86, bow * 0.5]], r)), 0, 0, 1, 1, turn), () => weight * 1.2);
  }
  return plate;
}
