/* The people and gods of the scene. All are built the same way: one measure, natural proportions, no faces. */

import { Plate, TAU, Tube, add, arc, chance, clamp, cut, fade, form, limbTube, loop, mix, mixPt, pathOf, profile, ring, smooth, stroke, swell } from './engrave';
import type { Pt } from './engrave';

/** Places are given in body heights: x to the right, y upward from the soles as a negative number. */
type Place = (p: Pt) => Pt;
const placeAt = (foot: Pt, h: number, dir: 1 | -1 = 1): Place => (p) => [foot[0] + p[0] * h * dir, foot[1] + p[1] * h];

const even = (): number => 1;

/** Folds that fall from the belt: a strong line for each fold and shorter lines beside it on its shadow side. */
function folds(plate: Plate, cloth: Tube, count: number, from: number, to: number, seed: number): void {
  const { u } = plate;
  plate.lines((p) => {
    for (let k = 0; k < count; k += 1) {
      const v = -0.9 + (1.8 * (k + 0.5)) / count + 0.05 * (chance(seed + k) - 0.5);
      const start = from + (to - from) * 0.3 * chance(seed + k * 3);
      const bend = (f: number): number => clamp(v + 0.05 * Math.sin(f * 4 + k * 2), -0.96, 0.96);
      cloth.along(p, bend, start, to, 1.25 * u, (f) => Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + f * 0.86)), 0.5));
      for (let j = 1; j <= 3; j += 1) {
        const off = (j * 1.8 * 0.2) / count;
        cloth.along(p, (f) => clamp(bend(f) + off, -0.97, 0.97), mix(start, to, 0.12 + 0.16 * j * chance(seed + k + j)), to - 0.05 * j, (0.85 - 0.12 * j) * u);
      }
    }
  });
}

const hemOf = (count: number, depth: number) => (v: number): number => depth * (0.6 + 0.8 * Math.abs(Math.sin(((v + 1) * Math.PI * count) / 2)));

interface HeadLook {
  hair: 'long' | 'short' | 'none' | 'veil';
  beard: boolean;
  /** -1: in profile to the left, 0: from the front, 1: in profile to the right. */
  turn: number;
}

const FRONT = {
  skull: [[0, -0.99], [0.034, -0.972], [0.042, -0.935], [0.034, -0.895], [0.014, -0.868], [-0.014, -0.868], [-0.034, -0.895], [-0.042, -0.935], [-0.034, -0.972]],
  long: [[0, -1.004], [0.044, -0.984], [0.058, -0.935], [0.06, -0.875], [0.074, -0.812], [0.04, -0.792], [0, -0.82], [-0.04, -0.792], [-0.074, -0.812], [-0.06, -0.875], [-0.058, -0.935], [-0.044, -0.984]],
  beard: [[-0.035, -0.905], [-0.017, -0.897], [0, -0.901], [0.017, -0.897], [0.035, -0.905], [0.034, -0.86], [0.018, -0.812], [0, -0.782], [-0.018, -0.812], [-0.034, -0.86]],
} as const;

/** Profile to the right: brow, nose, lips and chin as one line. */
const SIDE = {
  skull: [[0, -0.996], [0.027, -0.983], [0.041, -0.956], [0.042, -0.938], [0.058, -0.913], [0.046, -0.907], [0.049, -0.896], [0.045, -0.889], [0.046, -0.874], [0.034, -0.863], [0.012, -0.87], [0.006, -0.845], [-0.03, -0.845], [-0.036, -0.885], [-0.049, -0.92], [-0.046, -0.96], [-0.026, -0.988]],
  short: [[0.004, -1.004], [0.032, -0.989], [0.041, -0.962], [0.028, -0.964], [0.012, -0.952], [0.004, -0.926], [-0.012, -0.905], [-0.022, -0.872], [-0.042, -0.88], [-0.056, -0.922], [-0.053, -0.965], [-0.03, -0.996]],
  veil: [[0.006, -1.006], [0.036, -0.988], [0.043, -0.958], [0.026, -0.945], [0.014, -0.905], [0.016, -0.86], [0.03, -0.81], [-0.02, -0.785], [-0.1, -0.775], [-0.088, -0.84], [-0.066, -0.9], [-0.055, -0.96], [-0.03, -0.996]],
} as const;

function headForms(at: Place, look: HeadLook): { skull: Pt[]; hair: Pt[]; beard: Pt[] } {
  const side = Math.abs(look.turn) >= 0.5;
  const way = look.turn < 0 ? -1 : 1;
  const place = (points: readonly Pt[]): Pt[] => loop(points.map(([x, y]) => at([side ? x * way : x, y])), 4);
  if (!side) return { skull: place(FRONT.skull), hair: look.hair === 'none' ? [] : place(FRONT.long), beard: look.beard ? place(FRONT.beard) : [] };
  return { skull: place(SIDE.skull), hair: look.hair === 'none' ? [] : place(look.hair === 'veil' ? SIDE.veil : SIDE.short), beard: [] };
}

function drawHead(plate: Plate, at: Place, look: HeadLook, fine: boolean): void {
  const { u } = plate;
  const { skull, hair, beard } = headForms(at, look);
  const side = Math.abs(look.turn) >= 0.5;
  const way = look.turn < 0 ? -1 : 1;
  const q = (x: number, y: number): Pt => at([side ? x * way : x, y]);
  if (!side) {
    if (hair.length) {
      const shape = pathOf((p) => form(p, hair));
      plate.contour(shape, 0.6, 1.1);
      plate.lines((p) => {
        const n = fine ? 5 : 3;
        for (const s of [-1, 1]) {
          for (let i = 0; i < n; i += 1) {
            const f = 0.55 + (0.42 * i) / n;
            stroke(p, [at([s * 0.008, -0.998]), at([s * 0.046 * f + s * 0.004, -0.968]), at([s * 0.06 * f, -0.9]), at([s * 0.05 * f, -0.85]), at([s * 0.07 * f, -0.805])], 0.75 * u, swell, 14);
          }
        }
      }, 1, shape);
    }
    plate.contour(pathOf((p) => form(p, skull)), 0.45, 0.7);
    plate.lines((p) => {
      if (hair.length) stroke(p, [at([-0.041, -0.93]), at([-0.03, -0.962]), at([0, -0.975]), at([0.03, -0.962]), at([0.041, -0.93])], 1.2 * u, even, 12);
      for (const s of [-1, 1]) {
        stroke(p, [at([s * 0.006, -0.939]), at([s * 0.017, -0.944]), at([s * 0.029, -0.937])], 0.95 * u, even, 8);
        stroke(p, [at([s * 0.01, -0.93]), at([s * 0.023, -0.931])], 1.15 * u);
      }
      stroke(p, [at([0.004, -0.937]), at([0.007, -0.915]), at([-0.004, -0.911])], 0.75 * u, even, 8);
      for (let i = 0; i < (fine ? 5 : 3); i += 1) stroke(p, [at([0.038 - i * 0.005, -0.93 + i * 0.009]), at([0.029 - i * 0.005, -0.902 + i * 0.004])], 0.55 * u, swell);
    });
    if (beard.length) {
      const shape = pathOf((p) => form(p, beard));
      plate.contour(shape, 0.5, 0.9);
      plate.lines((p) => {
        const n = fine ? 6 : 4;
        for (let i = 0; i < n; i += 1) {
          const s = -1 + (2 * (i + 0.5)) / n;
          stroke(p, [at([s * 0.032, -0.9]), at([s * 0.026, -0.85]), at([s * 0.008, -0.8])], 0.7 * u, swell, 9);
        }
        stroke(p, [at([-0.013, -0.889]), at([0, -0.892]), at([0.013, -0.889])], 1 * u);
      }, 1, shape);
    }
    return;
  }
  plate.contour(pathOf((p) => form(p, skull)), 0.55, 1);
  plate.lines((p) => {
    stroke(p, [q(0.026, -0.944), q(0.034, -0.948), q(0.041, -0.943)], 1.1 * u, even, 7);
    stroke(p, [q(0.028, -0.934), q(0.035, -0.936), q(0.039, -0.932)], 1 * u, even, 7);
    stroke(p, [q(0.036, -0.897), q(0.048, -0.899)], 0.8 * u);
    stroke(p, [q(0.036, -0.868), q(0.012, -0.874), q(-0.006, -0.898)], 0.8 * u);
    const n = fine ? 7 : 4;
    for (let i = 0; i < n; i += 1) stroke(p, [q(-0.004 + i * 0.006, -0.9 + i * 0.002), q(0.004 + i * 0.006, -0.876)], 0.55 * u, swell);
    if (look.hair === 'none') {
      stroke(p, [q(-0.004, -0.932), q(-0.013, -0.93), q(-0.012, -0.912), q(-0.003, -0.908)], 1 * u, even, 12);
      for (let i = 0; i < 6; i += 1) stroke(p, [q(-0.045 + i * 0.003, -0.94 + i * 0.012), q(-0.03 + i * 0.003, -0.935 + i * 0.012)], 0.55 * u, fade);
    }
  }, 1, pathOf((p) => form(p, skull)));
  if (!hair.length) return;
  const shape = pathOf((p) => form(p, hair));
  plate.contour(shape, 0.55, 1);
  plate.lines((p) => {
    const n = fine ? 8 : 5;
    for (let i = 0; i < n; i += 1) {
      const f = (i + 0.5) / n;
      if (look.hair === 'veil') stroke(p, [q(0.034 - 0.03 * f, -0.992 + 0.004 * f), q(mix(0.022, -0.045, f), -0.93), q(mix(0.012, -0.068, f), -0.86), q(mix(0.018, -0.092, f), -0.785)], 0.8 * u, swell, 14);
      else stroke(p, [q(mix(0.036, -0.004, f), -0.968 - 0.03 * f), q(mix(0.008, -0.03, f), -0.955 - 0.014 * f), q(mix(-0.012, -0.05, f), -0.915), q(mix(-0.022, -0.042, f), -0.88)], 0.8 * u, swell, 12);
    }
  }, 1, shape);
}

/** A hand as a small closed form at the end of an arm. */
function handForm(arm: Tube, h: number): Pt[] {
  const [x, y] = arm.at(1);
  const a = arm.angle(0.98);
  const c = Math.cos(a) * h;
  const s = Math.sin(a) * h;
  const q = (f: number, w: number): Pt => [x + c * f - s * w, y + s * f + c * w];
  return loop([q(-0.01, 0.012), q(0.012, 0.018), q(0.03, 0.03), q(0.038, 0.026), q(0.03, 0.013), q(0.052, 0.012), q(0.074, 0.005), q(0.074, -0.004), q(0.05, -0.014), q(0.02, -0.017), q(-0.01, -0.012)], 3);
}

/** An open hand, with the thumb set apart and the four fingertips splayed. */
function openPalm(plate: Plate, wrist: Pt, height: number, angle: number): void {
  const { u } = plate;
  const c = Math.cos(angle) * height;
  const s = Math.sin(angle) * height;
  const q = (x: number, y: number): Pt => [wrist[0] + c * x + s * y, wrist[1] + s * x - c * y];
  const fingers = [[-0.015, 0.102], [0.002, 0.11], [0.018, 0.102], [0.033, 0.087]];
  const tips = [q(-0.014, -0.006), q(-0.022, 0.024), q(-0.046, 0.06), q(-0.04, 0.066), q(-0.019, 0.047)];
  for (const [x, y] of fingers) {
    tips.push(q(x - 0.005, y - 0.007), q(x, y), q(x + 0.005, y - 0.006), q(0.7 * x + 0.008, 0.059));
  }
  tips.push(q(0.024, 0.03), q(0.014, -0.004));
  plate.contour(pathOf((p) => form(p, loop(tips, 3))), 0.75, 1.1);
  plate.lines((p) => {
    stroke(p, [q(-0.018, 0.044), q(-0.003, 0.032), q(0.001, 0.009)], u);
    stroke(p, [q(-0.01, 0.048), q(0.007, 0.052), q(0.022, 0.047)], 0.8 * u);
  });
}

/* ---------- people in long robes ---------- */

export interface RobedLook extends HeadLook {
  foot: Pt;
  h: number;
  fine: boolean;
  /** Elbow and hand on the left and on the right side of the picture. */
  left: readonly [Pt, Pt];
  right: readonly [Pt, Pt];
  /** Angle from vertical for each open palm. */
  palms?: readonly [number | null, number];
  /** How far the cloak blows to the side; 0 lets it hang, undefined leaves it out. */
  cloak?: number;
  lean?: number;
}

function robedParts(o: RobedLook, armScale = 1): { at: Place; robe: Tube; sleeves: Tube[]; arms: Tube[]; cloak: Tube | null } {
  const at = placeAt(o.foot, o.h);
  const lean = o.lean ?? 0;
  const robe = Tube.through(
    [at([lean, -0.845]), at([lean * 0.8 + 0.004, -0.62]), at([lean * 0.3 - 0.004, -0.34]), at([0, -0.015])],
    ((width) => (t: number) => width(t) * o.h)(profile([[0, 0.034], [0.035, 0.07], [0.07, 0.112], [0.12, 0.12], [0.22, 0.104], [0.315, 0.084], [0.42, 0.099], [0.7, 0.122], [1, 0.15]])),
    undefined,
    1,
    40,
  );
  const sleeve = (shoulder: Pt, arm: readonly [Pt, Pt]): Tube =>
    limbTube({ points: [shoulder, mixPt(shoulder, arm[0], 0.5), mixPt(shoulder, arm[0], 0.9), mixPt(arm[0], arm[1], 0.1)], widths: [0.036, 0.042, 0.045, 0.048] }, at, o.h * armScale);
  const bare = (shoulder: Pt, arm: readonly [Pt, Pt]): Tube => limbTube({ points: [mixPt(shoulder, arm[0], 0.7), arm[0], mixPt(arm[0], arm[1], 0.5), arm[1]], widths: [0.024, 0.025, 0.022, 0.0145] }, at, o.h * armScale);
  const ls: Pt = [lean - 0.092, -0.802];
  const rs: Pt = [lean + 0.092, -0.802];
  let cloak: Tube | null = null;
  if (o.cloak !== undefined) {
    const k = o.cloak;
    const hang: Pt[] = [[0, -0.82], [0.005, -0.62], [0.0, -0.36], [0.0, -0.07]];
    const blow: Pt[] = [[0.01, -0.81], [0.15, -0.72], [0.31, -0.53], [0.53, -0.5]];
    const width = profile([[0, 0.05], [0.12, 0.13], [0.5, 0.165], [1, 0.2]]);
    const wide = profile([[0, 0.05], [0.14, 0.1], [0.5, 0.17], [0.8, 0.15], [1, 0.13]]);
    cloak = Tube.through(hang.map((q, i) => at(mixPt(q, blow[i], k))), (t) => mix(width(t), wide(t), k) * o.h, undefined, 1, 40);
  }
  return { at, robe, sleeves: [sleeve(ls, o.left), sleeve(rs, o.right)], arms: [bare(ls, o.left), bare(rs, o.right)], cloak };
}

/** Project each part of the silhouette onto the curved flank, from back to belly. */
export function robedShade(o: RobedLook, body: Tube, center: number): Path2D {
  const { at, robe, sleeves, arms } = robedParts(o, o.fine ? 1.28 : 1.52);
  const project = (x: number, y: number): Pt => {
    const up = (o.foot[1] - y) / o.h;
    const v = 1.61 * up - 1.03 + 0.6 * Math.max(0, up - 0.78);
    const along = (x - o.foot[0]) * body.side + 31 * (0.5 - up) + 9 * (1 - v * v);
    return body.at(center + along / body.length, v);
  };
  return pathOf((path) => {
    const p = {
      moveTo: (x: number, y: number) => path.moveTo(...project(x, y)),
      lineTo: (x: number, y: number) => path.lineTo(...project(x, y)),
      closePath: () => path.closePath(),
    };
    robe.body(p, 0, 1);
    for (const tube of [...sleeves, ...arms]) tube.body(p, 0, 1, { start: 1, end: 1 });
    for (const arm of arms) form(p, handForm(arm, o.h * 1.2));
    const head = headForms(at, o);
    form(p, head.hair.length ? head.hair : head.skull);
  });
}

export function drawRobed(plate: Plate, o: RobedLook): void {
  const { u } = plate;
  const { at, robe, sleeves, arms, cloak } = robedParts(o);
  const hem = hemOf(7, 0.02 * o.h);
  if (cloak) {
    plate.contour(pathOf((p) => cloak.body(p, 0, 1, { hem: hemOf(5, 0.035 * o.h) })), 0.55, 1.1);
    folds(plate, cloak, o.fine ? 9 : 6, 0.06, 0.985, 11);
  }
  /* feet */
  plate.contour(pathOf((p) => {
    form(p, loop([at([-0.075, -0.03]), at([-0.03, -0.03]), at([-0.032, 0.006]), at([-0.06, 0.014]), at([-0.09, 0.006])], 4));
    form(p, loop([at([0.03, -0.03]), at([0.075, -0.03]), at([0.09, 0.008]), at([0.06, 0.016]), at([0.032, 0.008])], 4));
  }), 0.5, 0.8);
  plate.contour(
    pathOf((p) => {
      robe.body(p, 0, 1, { hem });
      sleeves.forEach((tube) => tube.body(p, 0, 1, { start: 1 }));
      arms.forEach((tube, i) => {
        tube.body(p, 0, 1);
        if (o.palms?.[i] == null) form(p, handForm(tube, o.h));
      });
    }),
    0.7,
    1.5,
  );
  plate.lines((p) => arms.forEach((tube) => tube.rings(p, { u, gap: 2.4, width: 0.6, reach: 1 })));
  folds(plate, robe, o.fine ? 9 : 6, 0.33, 0.99, 3);
  plate.lines((p) => {
    /* cloth over the chest gathers at the belt */
    const n = o.fine ? 11 : 7;
    for (let i = 0; i < n; i += 1) {
      const s = -0.86 + (1.72 * i) / (n - 1);
      robe.along(p, (f) => s * mix(0.9, 0.55, f) + 0.1 * Math.sin(f * 3) * (s > 0 ? -1 : 1), 0.1 + 0.05 * chance(i), 0.31, (0.7 + 0.35 * smooth(-0.4, 0.8, s)) * u);
    }
    for (const t of [0.312, 0.34]) {
      for (let k = 0; k <= 10; k += 1) {
        const v = 1 - k * 0.2;
        robe.put(t + 0.01 * Math.sqrt(Math.max(0, 1 - v * v)), v);
        add(robe.x, robe.y, 1.15 * u);
      }
      cut(p);
    }
  });
  sleeves.forEach((tube, index) => {
    plate.mask(pathOf((p) => tube.body(p, 0.18, 1, { start: 0.8 })));
    plate.lines((p) => {
      tube.along(p, 1, 0.14, 1, 1.1 * u, (f) => smooth(0, 0.3, f));
      tube.along(p, -1, 0.14, 1, 1.2 * u, (f) => smooth(0, 0.3, f));
      tube.strands(p, { u, count: o.fine ? 6 : 4, width: 0.75, from: 0.12, seed: index * 7 });
      for (let k = 0; k <= 8; k += 1) {
        const v = 1 - k * 0.25;
        tube.put(1, v);
        const a = tube.angle(0.98);
        const out = Math.sqrt(Math.max(0, 1 - v * v)) * 0.018 * o.h;
        add(tube.x + Math.cos(a) * out, tube.y + Math.sin(a) * out, 1.1 * u);
      }
      cut(p);
    });
  });
  plate.contour(pathOf((p) => limbTube({ points: [[(o.lean ?? 0), -0.88], [(o.lean ?? 0), -0.82]], widths: [0.026, 0.03] }, at, o.h, 1, 6).body(p)), 0.4, 0.6);
  drawHead(plate, (q) => at([q[0] + (o.lean ?? 0), q[1]]), o, o.fine);
  /* The nearer forearm crosses in front of the far sleeve in the gesture of worship. */
  if (o.palms && o.palms[0] != null) {
    const near = arms[1];
    plate.contour(pathOf((p) => near.body(p, 0.27, 1, { start: 0.7 })), 0.8, 1.5);
    plate.lines((p) => near.rings(p, { u, gap: 2.4, width: 0.75, from: 0.29, reach: 1.1 }));
  }
  o.palms?.forEach((angle, i) => {
    if (angle != null) openPalm(plate, arms[i].at(1), o.h, angle);
  });
}

/* ---------- the man from the sea ---------- */

const LEG = [0.066, 0.061, 0.052, 0.039, 0.044, 0.036, 0.025, 0.021];
const ARM = [0.034, 0.037, 0.031, 0.025, 0.029, 0.026, 0.019, 0.015];
const MAN = {
  far: { points: [[-0.03, -0.5], [-0.046, -0.285], [-0.112, -0.12], [-0.142, -0.066]], widths: LEG },
  farFoot: { points: [[-0.154, -0.068], [-0.122, -0.03], [-0.082, -0.006]], widths: [0.018, 0.021, 0.012] },
  near: { points: [[0.032, -0.5], [0.078, -0.285], [0.08, -0.13], [0.086, -0.045]], widths: LEG },
  nearFoot: { points: [[0.072, -0.03], [0.12, -0.019], [0.172, -0.007]], widths: [0.024, 0.022, 0.011] },
  farArm: { points: [[-0.092, -0.785], [-0.132, -0.645], [-0.165, -0.575], [-0.198, -0.49]], widths: ARM },
  nearArm: { points: [[0.092, -0.785], [0.128, -0.64], [0.17, -0.59], [0.236, -0.55]], widths: ARM },
} as const;
const MAN_HEAD: HeadLook = { hair: 'short', beard: false, turn: 1 };

function manParts(foot: Pt, h: number): { at: Place; torso: Tube; wrap: Tube; limbs: Record<keyof typeof MAN, Tube> } {
  const at = placeAt(foot, h);
  const torso = Tube.through([at([0, -0.85]), at([0.004, -0.68]), at([0, -0.5])], ((w) => (t: number) => w(t) * h)(profile([[0, 0.03], [0.05, 0.044], [0.1, 0.082], [0.15, 0.11], [0.3, 0.108], [0.45, 0.092], [0.64, 0.074], [0.82, 0.082], [1, 0.088]])), undefined, 1, 40);
  const wrap = Tube.through([at([0, -0.6]), at([0.004, -0.44]), at([-0.018, -0.27])], ((w) => (t: number) => w(t) * h)(profile([[0, 0.077], [0.3, 0.098], [0.65, 0.122], [1, 0.158]])), undefined, 1, 30);
  const limbs = Object.fromEntries(Object.entries(MAN).map(([key, limb]) => [key, limbTube(limb, at, h)])) as Record<keyof typeof MAN, Tube>;
  return { at, torso, wrap, limbs };
}

export function manShade(foot: Pt, h: number): Path2D {
  const { at, torso, wrap, limbs } = manParts(foot, h);
  return pathOf((p) => {
    torso.body(p);
    wrap.body(p, 0, 1, { hem: hemOf(4, 0.015 * h) });
    for (const tube of Object.values(limbs)) tube.body(p, 0, 1, { start: 1, end: 1 });
    form(p, handForm(limbs.nearArm, h));
    form(p, handForm(limbs.farArm, h));
    limbTube({ points: [[-0.012, -0.89], [-0.004, -0.82]], widths: [0.026, 0.034] }, at, h, 1, 6).body(p);
    const head = headForms(at, MAN_HEAD);
    form(p, head.hair);
    form(p, head.skull);
  });
}

export function drawMan(plate: Plate, foot: Pt, h: number, fine: boolean): void {
  const { u } = plate;
  const { at, torso, wrap, limbs } = manParts(foot, h);
  plate.contour(manShade(foot, h), 0.75, 1.7);
  const skin = (tube: Tube, from: number, to = 1): void => {
    plate.lines((p) => tube.rings(p, { u, gap: fine ? 2.7 : 2.9, width: 0.75, from, to, reach: 1.05, bulge: 0.25 }));
  };
  skin(limbs.far, 0.3);
  skin(limbs.farFoot, 0);
  skin(limbs.farArm, 0.1);
  const front = (tube: Tube, start: number): void => {
    plate.mask(pathOf((p) => tube.body(p, start, 1, { start: 0.9, end: 0.5 })));
    plate.lines((p) => {
      tube.along(p, 1, start, 1, 1 * u, (f) => smooth(0, 0.25, f));
      tube.along(p, -1, start, 1, 1.2 * u, (f) => smooth(0, 0.25, f));
    });
    skin(tube, start);
  };
  front(limbs.near, 0.3);
  plate.mask(pathOf((p) => limbs.nearFoot.body(p, 0, 1, { start: 0.6, end: 0.8 })));
  skin(limbs.nearFoot, 0.1);
  plate.lines((p) => {
    torso.rings(p, { u, gap: fine ? 2.8 : 3, width: 0.8, from: 0.1, to: 0.78, reach: 0.85, bulge: 0.16 });
    /* collar bones, breast, shoulder, middle line, ribs, navel */
    stroke(p, [at([-0.074, -0.812]), at([-0.036, -0.808]), at([-0.006, -0.814])], 0.85 * u);
    stroke(p, [at([0.01, -0.814]), at([0.04, -0.808]), at([0.074, -0.812])], 0.95 * u);
    stroke(p, [at([-0.078, -0.745]), at([-0.056, -0.716]), at([-0.022, -0.712]), at([0, -0.728])], 0.95 * u);
    stroke(p, [at([0.008, -0.728]), at([0.032, -0.712]), at([0.062, -0.716]), at([0.084, -0.745])], 1.15 * u);
    stroke(p, [at([0.004, -0.79]), at([0.005, -0.72]), at([0.002, -0.615])], 0.8 * u);
    stroke(p, [at([-0.07, -0.79]), at([-0.078, -0.755]), at([-0.072, -0.72])], 0.8 * u);
    stroke(p, [at([0.07, -0.79]), at([0.079, -0.755]), at([0.074, -0.72])], 0.95 * u);
    for (let i = 0; i < 3; i += 1) {
      stroke(p, [at([-0.074 + i * 0.004, -0.69 + i * 0.022]), at([-0.052 + i * 0.004, -0.682 + i * 0.022])], 0.7 * u);
      stroke(p, [at([0.05 - i * 0.004, -0.682 + i * 0.022]), at([0.076 - i * 0.004, -0.69 + i * 0.022])], 0.8 * u);
    }
    stroke(p, [at([-0.002, -0.622]), at([0.004, -0.617]), at([0.008, -0.623])], 1 * u);
  });
  plate.mask(pathOf((p) => wrap.body(p, 0, 1, { hem: hemOf(4, 0.015 * h) })));
  plate.lines((p) => {
    wrap.along(p, 1, 0, 1, 1.1 * u, even);
    wrap.along(p, -1, 0, 1, 1.4 * u, even);
    for (const t of [0.02, 0.13]) stroke(p, [wrap.at(t, 1), wrap.at(t + 0.05, 0), wrap.at(t, -1)], 1.1 * u, even);
    const n = 26;
    for (let i = 0; i <= n; i += 1) {
      const v = 1 - (2 * i) / n;
      const a = wrap.angle(0.98);
      wrap.put(1, v);
      const out = i === 0 || i === n ? 0 : hemOf(4, 0.015 * h)(v);
      add(wrap.x + Math.cos(a) * out, wrap.y + Math.sin(a) * out, 1.3 * u);
    }
    cut(p);
  });
  folds(plate, wrap, fine ? 8 : 5, 0.12, 0.985, 5);
  plate.lines((p) => {
    for (const leg of [limbs.near, limbs.far]) {
      stroke(p, [leg.at(0.78, 0.35), leg.at(0.86, 0.1), leg.at(0.92, 0.2)], 0.7 * u);
      stroke(p, [leg.at(0.66, -0.2), leg.at(0.74, -0.35), leg.at(0.84, -0.15)], 0.7 * u);
    }
  });
  front(limbs.nearArm, 0.12);
  plate.lines((p) => {
    for (const arm of [limbs.nearArm, limbs.farArm]) {
      const hand = handForm(arm, h);
      stroke(p, hand.filter((_, i) => i % 4 === 0), 0.8 * u, even, 18);
      if (!fine) continue;
      for (const w of [-0.006, 0.002]) {
        const a = arm.angle(0.98);
        const [x, y] = arm.at(1);
        const q = (f: number, k: number): Pt => [x + (Math.cos(a) * f - Math.sin(a) * k) * h, y + (Math.sin(a) * f + Math.cos(a) * k) * h];
        stroke(p, [q(0.036, w), q(0.066, w * 0.8)], 0.7 * u);
      }
    }
  });
  drawHead(plate, at, MAN_HEAD, fine);
}

/* ---------- Egypt ---------- */

/** Osiris, wrapped like a mummy, with the tall crown, the crook and the flail. */
export function drawOsiris(plate: Plate, foot: Pt, h: number, fine: boolean): void {
  const { u } = plate;
  const at = placeAt(foot, h);
  const body = Tube.through([at([0, -0.845]), at([0, -0.5]), at([0, -0.0])], ((w) => (t: number) => w(t) * h)(profile([[0, 0.034], [0.04, 0.075], [0.1, 0.122], [0.2, 0.124], [0.4, 0.094], [0.55, 0.096], [0.78, 0.072], [0.93, 0.056], [1, 0.064]])), undefined, 1, 40);
  const crown = loop([at([-0.036, -0.965]), at([-0.046, -1.02]), at([-0.034, -1.1]), at([-0.013, -1.165]), at([0, -1.21]), at([0.013, -1.165]), at([0.034, -1.1]), at([0.046, -1.02]), at([0.036, -0.965])], 5);
  const plume = (s: 1 | -1): Tube => limbTube({ points: [[s * 0.044, -0.975], [s * 0.072, -1.05], [s * 0.062, -1.15], [s * 0.05, -1.19]], widths: [0.012, 0.026, 0.018, 0.004] }, at, h, 1, 18);
  plate.contour(pathOf((p) => { plume(1).body(p); plume(-1).body(p); }), 0.5, 0.8);
  plate.lines((p) => { for (const s of [1, -1] as const) { plume(s).rings(p, { u, gap: 2.6, width: 0.55, reach: 1.6 }); plume(s).along(p, 0, 0, 1, 0.8 * u); } });
  const shaft = (s: 1 | -1): void => {
    plate.hair(pathOf((p) => { p.moveTo(...at([s * 0.03, -0.68])); p.lineTo(...at([s * 0.15, -0.9])); }), 1.6);
  };
  shaft(1);
  shaft(-1);
  plate.lines((p) => {
    stroke(p, [at([-0.15, -0.9]), at([-0.168, -0.945]), at([-0.145, -0.968]), at([-0.126, -0.945])], 1.8 * u, even, 14);
    for (let i = 0; i < 3; i += 1) stroke(p, [at([0.15, -0.9]), at([0.175 + i * 0.016, -0.885]), at([0.178 + i * 0.024, -0.8 + i * 0.012])], 1.2 * u, even, 10);
  });
  plate.contour(pathOf((p) => { body.body(p, 0, 1, { end: 0.4 }); form(p, loop([at([-0.06, -0.03]), at([0.06, -0.03]), at([0.078, 0.004]), at([0, 0.012]), at([-0.078, 0.004])], 4)); }), 0.7, 1.4);
  plate.lines((p) => {
    /* wrappings, crossed in two directions */
    const rows = fine ? 17 : 10;
    for (let i = 0; i < rows; i += 1) {
      const t = 0.34 + (0.62 * i) / rows;
      for (const way of [1, -1] as const) {
        for (let k = 0; k <= 8; k += 1) {
          const v = way * (1 - k * 0.25);
          body.put(t + k * 0.011 * (fine ? 1 : 1.4), v);
          add(body.x, body.y, 0.65 * u);
        }
        cut(p);
      }
    }
    body.rings(p, { u, gap: 2.6, width: 0.8, from: 0.1, reach: 0.5 });
  });
  const arm = (s: 1 | -1): Tube => limbTube({ points: [[s * 0.106, -0.74], [s * 0.1, -0.655], [s * 0.02, -0.655], [-s * 0.035, -0.7]], widths: [0.026, 0.028, 0.024, 0.017] }, at, h, 1, 22);
  for (const s of [-1, 1] as const) {
    const tube = arm(s);
    plate.contour(pathOf((p) => tube.body(p, 0.16, 1, { start: 0.4, end: 1 })), 0.5, 0.9);
    plate.lines((p) => tube.rings(p, { u, gap: 2.6, width: 0.6, from: 0.2, reach: 0.9 }));
  }
  drawCollar(plate, at, 0.118, fine);
  drawHead(plate, at, { hair: 'none', beard: false, turn: 0 }, fine);
  plate.contour(pathOf((p) => form(p, crown)), 0.6, 1.2);
  plate.lines((p) => {
    for (let i = 0; i < 7; i += 1) stroke(p, [at([0.04 - i * 0.006, -1.0]), at([0.032 - i * 0.006, -1.08]), at([0.012 - i * 0.002, -1.16])], 0.65 * u);
    stroke(p, [at([-0.044, -0.99]), at([0, -0.98]), at([0.044, -0.99])], 1 * u, even);
  }, 1, pathOf((p) => form(p, crown)));
  plate.contour(pathOf((p) => form(p, [at([-0.012, -0.868]), at([0.012, -0.868]), at([0.009, -0.795]), at([-0.009, -0.795])])), 0.5, 0.7);
}

function drawCollar(plate: Plate, at: Place, wide: number, fine: boolean): void {
  const { u } = plate;
  const [x, y] = at([0, -0.862]);
  const [x2] = at([wide * 0.86, 0]);
  const r = x2 - x;
  const shape = Array.from({ length: 25 }, (_, i) => {
    const a = Math.PI * (0.06 + (0.88 * i) / 24);
    return [x + Math.cos(a) * r, y + Math.sin(a) * r * 1.02] as Pt;
  });
  plate.contour(pathOf((p) => form(p, [...shape, [x, y + r * 0.1]])), 0.5, 0.9);
  plate.lines((p) => {
    const rows = fine ? 4 : 3;
    for (let i = 1; i <= rows; i += 1) arc(p, x, y, r * (1 - i * 0.17), 0.1 * Math.PI, 0.9 * Math.PI, 0.9 * u, even, 1.02);
    const beads = fine ? 21 : 13;
    for (let i = 0; i < beads; i += 1) {
      const a = Math.PI * (0.1 + (0.8 * i) / (beads - 1));
      const c = Math.cos(a) * r;
      const s = Math.sin(a) * r * 1.02;
      stroke(p, [[x + c * 0.84, y + s * 0.84], [x + c, y + s]], 0.8 * u, even);
    }
  });
}

/** Fingers turn round the outside of the rail. The thumb crosses them from the inside. */
function grip(plate: Plate, rail: Pt, side: number, fine: boolean): void {
  const { u } = plate;
  const q = (x: number, y: number): Pt => [rail[0] + side * x, rail[1] + y];
  const fist = loop([
    q(-15, 0), q(-10, -7), q(-5, -11), q(5, -11), q(10, -9), q(10, -5),
    q(11, -2), q(10, 1), q(10, 5), q(8, 7), q(7, 10), q(1, 12), q(-7, 11), q(-12, 10),
  ], 4);
  plate.contour(pathOf((p) => form(p, fist)), 0.9, 1.5);
  plate.lines((p) => {
    for (const y of [-5, 1, 6]) {
      stroke(p, [q(10, y), q(5, y - 1), q(-2, y), q(-4, y + 2)], 1.25 * u, fade, 11);
      if (fine) stroke(p, [q(7, y + 1), q(5, y + 2), q(5, y + 3)], 0.8 * u, even, 6);
    }
    stroke(p, [q(-10, -7), q(-6, -10), q(1, -9), q(2, -6), q(-4, -3), q(-7, 3)], 1.25 * u, even, 16);
    stroke(p, [q(-10, 0), q(-9, 5), q(-6, 9)], 0.85 * u);
  });
}

/** One body with two heads: Set looks to the left, Heru-ur to the right. */
export function drawTwin(plate: Plate, foot: Pt, h: number, railOffset: (y: number) => number, fine: boolean): void {
  const { u } = plate;
  const at = placeAt(foot, h);
  const handY = foot[1] - 0.79 * h;
  const rail = railOffset(handY);
  const reach = (rail - 10) / h;
  const leg = (s: 1 | -1): Tube => limbTube({ points: [[s * 0.048, -0.5], [s * 0.062, -0.28], [s * 0.066, -0.12], [s * 0.066, -0.03]], widths: [0.064, 0.045, 0.036, 0.024] }, at, h);
  const sole = (s: 1 | -1): Pt[] => loop([at([s * 0.043, -0.045]), at([s * 0.09, -0.045]), at([s * 0.112, -0.004]), at([s * 0.09, 0.01]), at([s * 0.05, 0.01]), at([s * 0.038, -0.004])], 4);
  const torso = Tube.through([at([0, -0.845]), at([0, -0.68]), at([0, -0.5])], ((w) => (t: number) => w(t) * h)(profile([[0, 0.05], [0.05, 0.08], [0.12, 0.132], [0.24, 0.124], [0.62, 0.076], [0.82, 0.086], [1, 0.092]])), undefined, 1, 34);
  const wrap = Tube.through([at([0, -0.6]), at([0, -0.45]), at([0, -0.3])], ((w) => (t: number) => w(t) * h)(profile([[0, 0.08], [0.3, 0.1], [1, 0.135]])), undefined, 1, 24);
  const arm = (s: 1 | -1): Tube => limbTube({ points: [[s * 0.11, -0.795], [s * 0.18, -0.721], [s * (reach - 0.032), -0.749], [s * reach, -0.773]], widths: [0.034, 0.03, 0.025, 0.018] }, at, h, 1, 26);
  const neck = (s: 1 | -1): Tube => limbTube({ points: [[s * 0.02, -0.8], [s * 0.042, -0.86], [s * 0.062, -0.91]], widths: [0.044, 0.036, 0.034] }, at, h, 1, 12);
  const shoulders = pathOf((p) => {
    for (const s of [-1, 1] as const) {
      leg(s).body(p, 0, 1);
      form(p, sole(s));
      arm(s).body(p, 0, 1, { start: 1, end: 1.2 });
      neck(s).body(p, 0, 1);
    }
    torso.body(p, 0, 1);
    wrap.body(p, 0, 1);
  });
  plate.contour(shoulders, 0.8, 1.7);
  plate.lines((p) => {
    for (const s of [-1, 1] as const) {
      leg(s).rings(p, { u, gap: 2.8, width: 0.8, from: 0.35, reach: 1.05 });
      arm(s).rings(p, { u, gap: 2.8, width: 0.75, from: 0.06, reach: 1.1 });
    }
    torso.rings(p, { u, gap: 2.9, width: 0.8, from: 0.12, to: 0.72, reach: 0.8, bulge: 0.15 });
    stroke(p, [at([-0.08, -0.725]), at([-0.045, -0.695]), at([-0.008, -0.71])], 1 * u);
    stroke(p, [at([0.008, -0.71]), at([0.045, -0.695]), at([0.08, -0.725])], 1 * u);
    stroke(p, [at([0, -0.71]), at([0, -0.615])], 0.8 * u, even);
  });
  /* Closely spaced cuts in the night half, long ivory highlights in the day half. */
  plate.lines((p) => {
    leg(-1).rings(p, { u, gap: 1.85, width: 0.87, side: -1, reach: 1.85, from: 0.35, bulge: 0.16 });
    arm(-1).rings(p, { u, gap: 1.9, width: 0.95, side: 1, reach: 1.8, bulge: 0.12 });
    torso.rings(p, { u, gap: 1.8, width: 0.9, side: -1, reach: 1, from: 0.13, to: 0.73, bulge: 0.16 });
  }, 2, shoulders);
  plate.lines((p) => {
    leg(1).strands(p, { u, count: fine ? 5 : 3, width: 1.1, from: 0.36, high: 0.12, wave: 0.06 });
    arm(1).strands(p, { u, count: fine ? 6 : 4, width: 1, from: 0.04, low: -0.12 });
    torso.strands(p, { u, count: fine ? 6 : 4, width: 0.95, from: 0.27, to: 0.73, low: 0.05, high: 0.72 });
  });
  for (const s of [-1, 1]) grip(plate, [foot[0] + s * rail, handY], s, fine);
  plate.mask(pathOf((p) => wrap.body(p, 0, 1)));
  plate.lines((p) => {
    for (const v of [1, -1]) wrap.along(p, v, 0, 1, 1.3 * u, even);
    for (const t of [0, 0.1]) stroke(p, [wrap.at(t, 1), wrap.at(t + 0.04, 0), wrap.at(t, -1)], 1.2 * u, even);
    stroke(p, [wrap.at(1, 1), wrap.at(0.97, 0), wrap.at(1, -1)], 1.4 * u, even);
    const pleats = fine ? 26 : 14;
    for (let i = 0; i <= pleats; i += 1) {
      const v = -0.94 + (1.88 * i) / pleats;
      if (Math.abs(v) > 0.2) wrap.along(p, v, 0.13, 0.985, 0.75 * u, even);
    }
    /* the apron in the middle */
    form(p, []);
    for (const v of [0.2, -0.2]) wrap.along(p, (f) => v * (0.7 + 0.5 * f), 0.1, 0.98, 1.1 * u, even);
    for (let i = 0; i < (fine ? 8 : 5); i += 1) {
      const t = 0.24 + i * (fine ? 0.09 : 0.15);
      stroke(p, [wrap.at(t, 0.15), wrap.at(t + 0.03, 0), wrap.at(t, -0.15)], 0.8 * u, even);
    }
  });
  plate.lines((p) => {
    for (let i = 0; i < (fine ? 32 : 15); i += 1) {
      const t = 0.16 + i * (fine ? 0.025 : 0.054);
      stroke(p, [wrap.at(t, -1), wrap.at(t + 0.03, -0.6), wrap.at(t + 0.045, -0.16)], 0.82 * u);
    }
  }, 2);
  drawCollar(plate, at, 0.132, fine);

  /* the two heads are drawn a little larger than life, because they are what the picture is about */
  const grown: Place = ([x, y]) => at([x * 1.3, -0.845 + (y + 0.845) * 1.3]);
  /* wigs hang behind the heads */
  for (const s of [-1, 1] as const) {
    const wig = loop([grown([s * 0.03, -0.985]), grown([s * 0.058, -0.995]), grown([s * 0.05, -0.93]), grown([s * 0.046, -0.86]), grown([s * 0.036, -0.79]), grown([s * 0.004, -0.785]), grown([s * 0.006, -0.87]), grown([s * 0.008, -0.95])], 5);
    plate.contour(pathOf((p) => form(p, wig)), 0.6, 1);
    plate.lines((p) => {
      for (let i = 0; i < (fine ? 6 : 4); i += 1) {
        const f = (i + 0.5) / (fine ? 6 : 4);
        stroke(p, [grown([s * mix(0.02, 0.05, f), -0.985]), grown([s * mix(0.01, 0.048, f), -0.9]), grown([s * mix(0.007, 0.034, f), -0.79])], 0.75 * u, even, 12);
      }
    }, 1, pathOf((p) => form(p, wig)));
  }

  /* Set: long bent snout, two high ears cut square at the top */
  const l = (x: number, y: number): Pt => grown([-x, y]);
  for (const dx of [0, 0.026]) {
    const ear = [l(0.052 + dx, -0.985), l(0.044 + dx * 1.3, -1.055), l(0.034 + dx * 1.6, -1.115), l(0.06 + dx * 1.6, -1.12), l(0.068 + dx * 1.3, -1.055), l(0.07 + dx, -0.985)];
    plate.contour(pathOf((p) => form(p, ear)), 0.65, 1.1);
    plate.lines((p) => { for (let i = 0; i < 3; i += 1) stroke(p, [l(0.056 + dx * 1.3 + i * 0.004, -0.995), l(0.045 + dx * 1.6 + i * 0.005, -1.105)], 0.6 * u); });
  }
  const setHead = loop([l(0.03, -0.965), l(0.058, -0.995), l(0.095, -0.982), l(0.125, -0.955), l(0.155, -0.925), l(0.182, -0.885), l(0.19, -0.855), l(0.174, -0.846), l(0.15, -0.872), l(0.12, -0.892), l(0.085, -0.898), l(0.05, -0.89), l(0.032, -0.92)], 5);
  const muzzle = pathOf((p) => form(p, setHead));
  plate.contour(muzzle, 0.85, 1.5);
  plate.lines((p) => {
    const n = fine ? 32 : 16;
    for (let i = 0; i <= n; i += 1) {
      const x = 0.02 + i * 0.18 / n;
      const y = -0.97 + 0.82 * (x - 0.09);
      stroke(p, [l(x, y - 0.044), l(x + 0.016, y + 0.025), l(x + 0.009, y + 0.108)], 0.94 * u, even, 12);
    }
  }, 3, muzzle);
  plate.mask(pathOf((p) => form(p, ring(...l(0.088, -0.952), 0.024 * h, 0.016 * h, 0, 16))));
  /* Heru-ur: the head of a falcon with a short hooked beak */
  const falcon = loop([grown([0.03, -0.965]), grown([0.055, -0.998]), grown([0.09, -0.998]), grown([0.118, -0.978]), grown([0.142, -0.955]), grown([0.15, -0.925]), grown([0.141, -0.908]), grown([0.13, -0.926]), grown([0.112, -0.922]), grown([0.095, -0.895]), grown([0.06, -0.885]), grown([0.034, -0.915])], 5);
  plate.contour(pathOf((p) => form(p, falcon)), 0.75, 1.4);
  plate.lines((p) => {
    const n = fine ? 8 : 5;
    for (let i = 0; i < n; i += 1) {
      const a = i * 0.006 * (8 / n);
      stroke(p, [grown([0.031 + a, -0.983]), grown([0.04 + a, -0.943]), grown([0.066 + a * 0.45, -0.891])], 1.05 * u, swell, 14);
    }
    stroke(p, [grown([0.043, -0.982]), grown([0.081, -0.993]), grown([0.122, -0.972])], 1.9 * u, swell, 14);
  }, 1, pathOf((p) => form(p, falcon)));
  plate.lines((p) => {
    const eye = (x: number, y: number): void => {
      form(p, ring(...grown([x, y]), 0.011 * h, 0.008 * h, 0, 12));
    };
    eye(-0.088, -0.952);
    eye(0.092, -0.957);
    stroke(p, [l(0.07, -0.965), l(0.09, -0.97), l(0.108, -0.955)], 1.2 * u);
    stroke(p, [l(0.186, -0.866), l(0.16, -0.885), l(0.13, -0.9)], 0.9 * u);
    for (let i = 0; i < 6; i += 1) stroke(p, [l(0.1 + i * 0.013, -0.973 + i * 0.013), l(0.094 + i * 0.013, -0.94 + i * 0.012)], 0.6 * u, fade);
    /* the mark under the eye of the falcon, beak, feathers */
    stroke(p, [grown([0.07, -0.965]), grown([0.092, -0.973]), grown([0.114, -0.96])], 1.2 * u);
    stroke(p, [grown([0.092, -0.947]), grown([0.09, -0.92]), grown([0.078, -0.9])], 1.6 * u);
    stroke(p, [grown([0.116, -0.975]), grown([0.114, -0.95]), grown([0.12, -0.924])], 1 * u);
    stroke(p, [grown([0.118, -0.94]), grown([0.134, -0.938]), grown([0.143, -0.925])], 0.9 * u);
    for (let i = 0; i < 5; i += 1) stroke(p, [grown([0.045 + i * 0.008, -0.93 + i * 0.005]), grown([0.052 + i * 0.008, -0.905 + i * 0.003])], 0.7 * u);
  });
}

/** A mummy on a bier with the legs, the head and the tail of a lion. `at` is the middle of the lying surface. */
export function drawBier(plate: Plate, at: Pt, scale: number, fine: boolean): void {
  const { u } = plate;
  const q = (x: number, y: number): Pt => [at[0] + x * scale, at[1] + y * scale];
  const leg = (x: number, back: boolean): Tube =>
    limbTube({ points: [[x, 0], [x + (back ? 5 : -4), 16], [x + (back ? -3 : 3), 30], [x, 43], [x + 7, 46]], widths: [10, 8, 4.6, 4.4, 4.4] }, (p) => q(p[0], p[1]), scale, 1, 22);
  const tail = limbTube({ points: [[-134, 2], [-156, -6], [-160, -34], [-148, -52], [-140, -46]], widths: [5, 4, 3, 3, 4] }, (p) => q(p[0], p[1]), scale, 1, 26);
  const bed = [q(-140, -3), q(140, -3), q(140, 9), q(-140, 9)];
  const lionNeck = limbTube({ points: [[128, 4], [142, -14], [144, -36]], widths: [11, 13, 13] }, (p) => q(p[0], p[1]), scale, 1, 16);
  const lion = loop([q(132, -52), q(144, -60), q(158, -55), q(170, -44), q(171, -36), q(160, -32), q(146, -28), q(133, -34)], 5);
  plate.contour(pathOf((p) => { for (const x of [-116, 112]) leg(x + 16, x < 0).body(p, 0, 1, { end: 1 }); }), 0.5, 0.7, 2);
  plate.contour(
    pathOf((p) => {
      form(p, bed);
      for (const x of [-124, 118]) leg(x, x < 0).body(p, 0, 1, { end: 1 });
      tail.body(p, 0, 1, { end: 1 });
      lionNeck.body(p, 0, 1);
      form(p, lion);
      form(p, ring(...q(139, -59), 5 * scale, 5.5 * scale, 0, 12));
    }),
    0.7,
    1.4,
  );
  plate.lines((p) => {
    for (const x of [-124, 118]) leg(x, x < 0).rings(p, { u, gap: 2.8, width: 0.7, reach: 1.1 });
    lionNeck.rings(p, { u, gap: 3, width: 0.8, reach: 1.5 });
    stroke(p, [q(-138, 3), q(136, 3)], 0.8 * u, even);
    for (let i = 0; i < (fine ? 34 : 16); i += 1) {
      const x = -132 + (i * 262) / (fine ? 33 : 15);
      stroke(p, [q(x, 3.4), q(x, 8.4)], 0.7 * u, even);
    }
    stroke(p, [q(153, -49), q(159, -47)], 1.6 * u);
    stroke(p, [q(170, -39), q(162, -38), q(156, -40)], 0.9 * u);
  });
  /* the wrapped body, head to the right */
  const body = Tube.through([q(-112, -14), q(-40, -17), q(40, -20), q(84, -20)], ((w) => (t: number) => w(t) * scale)(profile([[0, 12], [0.06, 15], [0.13, 10], [0.4, 14], [0.7, 18], [0.86, 19], [0.96, 12], [1, 9]])), ((w) => (t: number) => w(t) * scale)(profile([[0, 11], [0.3, 11], [0.8, 15], [1, 9]])), 1, 40);
  const head = loop([q(80, -31), q(92, -39), q(108, -37), q(118, -26), q(116, -12), q(104, -5), q(86, -5), q(76, -10)], 5);
  plate.contour(pathOf((p) => { body.body(p, 0, 1, { start: 0.5 }); form(p, head); }), 0.7, 1.4);
  plate.lines((p) => {
    const n = fine ? 26 : 13;
    for (let i = 0; i < n; i += 1) {
      const t = 0.05 + (0.86 * i) / n;
      for (const way of [1, -1] as const) {
        for (let k = 0; k <= 6; k += 1) {
          body.put(t + k * 0.012, way * (1 - k / 3));
          add(body.x, body.y, 0.75 * u);
        }
        cut(p);
      }
    }
    /* the mask: wig and face, turned up */
    stroke(p, [q(92, -38), q(90, -24), q(80, -9)], 1.1 * u, even);
    for (let i = 0; i < 4; i += 1) stroke(p, [q(84 - i * 1.2, -32 + i * 5), q(79 - i * 0.5, -10 - i * 0.5)], 0.7 * u);
    stroke(p, [q(99, -36), q(102, -33), q(106, -35)], 0.8 * u);
  });
}

/** Rays of light around the head of a god, as a ring of fine lines around (x, y). */
export function drawGlory(plate: Plate, x: number, y: number, from: number, to: number, count: number): void {
  plate.lines((p) => {
    for (let i = 0; i < count; i += 1) {
      const a = (TAU * (i + 0.5)) / count - Math.PI / 2;
      const long = i % 2 ? 1 : 0.72;
      const b = mix(from, to, long * (0.9 + 0.16 * chance(i * 7)));
      stroke(p, [[x + Math.cos(a) * from, y + Math.sin(a) * from], [x + Math.cos(a) * b, y + Math.sin(a) * b]], 0.85 * plate.u, fade);
    }
  });
}
