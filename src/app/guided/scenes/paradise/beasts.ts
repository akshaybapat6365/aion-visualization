/*
 * Deer, birds and boats. A beast looks to the right and stands on y = 0; the
 * measure of a deer is the length of its trunk.
 */

import { Body, Plate, clamp, curve, lerp, mixPt, place, profile, smooth } from './engrave';
import type { Pt } from './engrave';

export type DeerKind = 'stag' | 'doe' | 'fawn';

export interface DeerPose {
  /** 0 drinks or grazes, 1 holds the head level and looks ahead, 2 throws the head up. */
  lift: number;
  /** 0 looks ahead, 1 has turned the head and looks back over its shoulder. */
  back: number;
}

const between = (stops: readonly Pt[], place01: number): Pt => {
  const spot = clamp(place01, 0, stops.length - 1);
  const index = Math.min(stops.length - 2, Math.floor(spot));
  return mixPt(stops[index], stops[index + 1], spot - index);
};

export function deer(size: number, weight: number, kind: DeerKind, pose: DeerPose, gaze?: number): Plate {
  const plate = new Plate();
  const s = size;
  const fine = s > 44;
  const drinkingStag = kind === 'stag' && pose.lift === 0;
  const px = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [x * s, y * s] as Pt);
  const wide = (widths: readonly number[]): ((u: number) => number) => profile(widths.map((w) => w * s));
  const limb = (points: readonly Pt[], widths: readonly number[], far: boolean): void => {
    const body = new Body(px(points), wide(widths), undefined, 30);
    plate.cover(body.outline(0, 1, 16));
    if (fine) plate.round(body, 2.6, weight * 0.5, { lift: far ? 0.3 : -0.08 });
    else if (far) plate.cut(body.edge(0, 0.05, 0.9, 10), weight * 0.8, 'shade');
    plate.rails(body, 0, 1, weight * 0.7, weight * (far ? 1 : 1.4), far ? 'shade' : 'line');
    /* the hoof */
    const [x, y] = body.at(1, 0);
    plate.form([[x - 0.04 * s, y - 0.035 * s], [x + 0.04 * s, y - 0.035 * s], [x + 0.062 * s, y + 0.025 * s], [x - 0.045 * s, y + 0.025 * s]], weight * 0.7, weight * 1.1, far ? 'shade' : 'line');
  };
  for (let row = 0; row < 3; row += 1) {
    const y = row * 1.9 + 0.028 * s;
    plate.cut([[(-0.5 + row * 0.12) * s, y], [0.1 * s, y + 0.5], [(0.78 - row * 0.1) * s, y]], weight * 0.65, 'shade');
  }
  /* far legs */
  limb([[0.26, -0.72], [0.24, -0.42], [0.27, -0.04]], [0.09, 0.045, 0.034, 0.028, 0.032], true);
  limb([[-0.28, -0.76], [-0.2, -0.52], [-0.33, -0.33], [-0.29, -0.04]], [0.14, 0.09, 0.05, 0.034, 0.028, 0.032], true);
  /* tail */
  const tail = curve(px([[-0.53, -0.95], [-0.63, -0.9], [-0.64, -0.74], [-0.58, -0.7], [-0.53, -0.8]]), true, 5);
  plate.form(tail, weight * 0.7, weight * 1.3);
  /* neck and head; drawn before the trunk when it turns back, after it when it looks ahead */
  const joint = between([[0.8, -0.44], [0.86, -1.27], [0.6, -1.53]], pose.lift);
  const turned: Pt = [0.4, -1.5];
  const at = mixPt(joint, turned, pose.back);
  const level = gaze ?? lerp(1.05, 0.2, clamp(pose.lift));
  const angle = lerp(lerp(level, 0.08, clamp(pose.lift - 1)), 0.1, pose.back);
  /* the muzzle grows short while the head turns past the viewer */
  const way = Math.cos(Math.PI * pose.back);
  const neckAndHead = (): void => {
    const hanging = 1 - clamp(pose.lift);
    const neck = drinkingStag
      ? new Body(px([[0.3, -0.85], [0.51, -0.84], [0.69, -0.67], at]), wide([0.2, 0.2, 0.16, 0.13, 0.09]), wide([0.21, 0.2, 0.15, 0.1, 0.085]), 40)
      : new Body(px([[0.33, -0.86], mixPt([0.52, -1.02], [0.62, -0.78], hanging), mixPt([(0.47 + at[0]) / 2 + 0.08, (-1.02 + at[1]) / 2], [0.74, -0.62], hanging), at]), wide([0.2, 0.16, 0.115, 0.092, 0.082]), wide([0.2, 0.17, 0.12, 0.092, 0.08]), 40);
    plate.cover(neck.outline(0, 1, 20));
    plate.round(neck, fine ? 2.8 : 3.2, weight * 0.55, { from: 0.12, lift: 0, bulge: 0.4 });
    plate.cut(neck.edge(-1, 0.16, 1, 20), weight * 0.95);
    plate.cut(neck.edge(1, 0.3, 1, 20), weight * 1.5);
    if (drinkingStag) {
      plate.cut(curve(px([[0.49, -1.04], [0.37, -1.052], [0.21, -1.02], [0.09, -1.0]])), weight * 0.95);
      for (const v of [0.35, 0.53, 0.7, 0.85]) plate.cut(neck.edge(v, 0.57 - v * 0.26, 0.97), weight * 0.8, 'shade');
    }
    /* ear behind, antlers, skull, ear in front */
    const long = 0.36 * (0.42 + 0.58 * Math.abs(way));
    const side = way < 0 ? -1 : 1;
    const put = (points: readonly Pt[]): Pt[] => place(px(points), at[0] * s, at[1] * s, side, 1, side * angle);
    const ear = (x: number, y: number, tilt: number, ink: 'line' | 'shade'): void => {
      const leaf: Pt[] = [[0, 0.03], [-0.07, -0.05], [-0.14, -0.17], [-0.03, -0.13], [0.045, 0]].map(([ex, ey]) => {
        const c = Math.cos(tilt);
        const n = Math.sin(tilt);
        return [x + ex * c - ey * n, y + ex * n + ey * c] as Pt;
      });
      plate.form(curve(put(leaf), true, 4), weight * 0.7, weight * 1.2, ink);
    };
    if (drinkingStag) {
      /* Seen over the lowered brow, the two beams spread apart above the water. */
      const rack = (points: readonly Pt[]): Pt[] => place(px(points), at[0] * s, at[1] * s);
      const tine = (points: readonly Pt[], thick: number, ink: 'line' | 'shade'): void => {
        const branch = new Body(rack(points), (t) => weight * lerp(thick, 0.42, t), undefined, 22);
        plate.cover(branch.outline(0, 1, 20));
        plate.cut(branch.edge(0), (t) => weight * lerp(thick * (fine ? 0.9 : 0.72), 0.68, t), ink);
      };
      plate.cover(rack([[-0.05, -0.2], [-0.15, -0.67], [0, -0.82], [0.41, -0.81], [0.62, -0.55], [0.55, -0.24], [0.1, 0]]));
      tine([[0.06, -0.04], [0, -0.2], [-0.02, -0.42], [0.02, -0.59], [0.13, -0.74]], 3.3, 'shade');
      tine([[0, -0.2], [0.08, -0.27], [0.12, -0.4]], 2.4, 'shade');
      tine([[-0.02, -0.42], [-0.1, -0.51], [-0.11, -0.65]], 2.3, 'shade');
      tine([[0.02, -0.59], [-0.02, -0.69], [0, -0.77]], 2.1, 'shade');
      tine([[0.1, 0.02], [0.18, -0.12], [0.21, -0.37], [0.29, -0.57], [0.46, -0.72]], 4.1, 'line');
      tine([[0.18, -0.12], [0.34, -0.18], [0.45, -0.34]], 3, 'line');
      tine([[0.21, -0.37], [0.39, -0.43], [0.54, -0.64]], 2.8, 'line');
      tine([[0.39, -0.43], [0.39, -0.51], [0.37, -0.58]], 2, 'line');
      tine([[0.29, -0.57], [0.25, -0.68], [0.26, -0.79]], 2.5, 'line');
    } else {
      if (kind === 'stag' && gaze !== undefined) {
        /* Leave daylight between the tines even on the smallest stags. */
        const horn = (points: readonly Pt[], width: number, ink: 'line' | 'shade' = 'line'): void => {
          plate.cut(curve(put(points)), (t) => weight * lerp(width, 0.55, t), ink);
        };
        horn([[0.06, -0.06], [0.04, -0.39], [0.23, -0.64]], 1.9, 'shade');
        horn([[0.04, -0.39], [0.01, -0.52], [0.04, -0.67]], 1.4, 'shade');
        horn([[-0.02, -0.05], [-0.23, -0.3], [-0.29, -0.55], [-0.22, -0.79]], 2.35);
        horn([[-0.23, -0.3], [-0.125, -0.4], [-0.09, -0.57]], 1.6);
        horn([[-0.29, -0.55], [-0.42, -0.6], [-0.52, -0.74]], 1.6);
      } else if (kind === 'stag') antlers(plate, put, weight, fine);
      ear(-0.02, -0.06, 0.75, 'shade');
    }
    const skull = new Body(put([[-0.08, -0.01], [long * 0.45, 0.012], [long, 0.045]]), wide([0.07, 0.098, 0.088, 0.066, 0.052, 0.03]), undefined, 24);
    const outline = [...skull.outline(0, 1, 16)];
    plate.cover(outline);
    if (fine) plate.round(skull, 2.6, weight * 0.5, { lift: -0.05 });
    plate.contour(outline, weight * 0.8, weight * 1.45);
    if (drinkingStag) plate.form(curve(put([[-0.04, 0], [-0.13, -0.03], [-0.22, 0.04], [-0.11, 0.055]]), true, 5), weight * 0.7, weight * 1.35);
    else ear(-0.05, -0.055, -0.15, 'line');
    const [ex, ey] = put([[long * 0.34, -0.03]])[0];
    const r = Math.max(0.8, 0.016 * s);
    plate.cut([[ex - r, ey], [ex, ey + r * 0.2], [ex + r, ey]], () => r * 1.7);
    if (fine) {
      plate.cut(put([[long * 0.98, -0.01], [long * 1.02, 0.03]]), weight * 1.6);
      plate.cut(put([[long * 0.96, 0.062], [long * 0.72, 0.072]]), weight * 0.8);
    }
  };
  const trunkOf = (): void => {
    const body = new Body(px([[-0.53, -0.86], [-0.25, -0.865], [0.12, -0.84], [0.42, -0.86], [0.55, -0.88]]), wide([0.03, 0.155, 0.165, 0.145, 0.14, 0.155, 0.17, 0.15, 0.03]), wide([0.03, 0.2, 0.2, 0.165, 0.17, 0.2, 0.225, 0.19, 0.03]), 60);
    const outline = body.outline(0, 1, 44);
    plate.cover(outline);
    if (drinkingStag) {
      for (const v of [0.7, 0.82, 0.91]) plate.cut(body.edge(v, 0.12, v - 0.2), weight * 0.6, 'shade');
    } else plate.round(body, fine ? 2.7 : 3.2, weight * 0.55, { lift: fine ? 0.17 : 0.06, bulge: 0.3, from: 0.02, to: 0.97 });
    if (kind !== 'stag' && s > 20) {
      /* light spots along the back */
      for (const [row, v] of [-0.62, -0.28, 0.04].entries()) {
        const many = kind === 'fawn' ? 6 : 8;
        for (let index = 0; index < many; index += 1) {
          const u = 0.14 + ((index + (row % 2) * 0.5) / many) * 0.72;
          const [x, y] = body.at(u, v);
          const r = Math.max(0.55, 0.014 * s);
          plate.cut([[x - r, y], [x, y - 0.1], [x + r, y]], () => r * 1.6);
        }
      }
    }
    plate.contour(outline, weight * 0.75, weight * 1.6);
  };
  if (pose.back > 0.55) {
    neckAndHead();
    trunkOf();
  } else {
    trunkOf();
    neckAndHead();
  }
  limb([[0.38, -0.78], [0.39, -0.42], [0.36, -0.03]], [0.13, 0.062, 0.04, 0.03, 0.034], false);
  limb([[-0.38, -0.8], [-0.29, -0.52], [-0.45, -0.33], [-0.4, -0.03]], [0.19, 0.125, 0.058, 0.038, 0.03, 0.034], false);
  return plate;
}

function antlers(plate: Plate, put: (points: readonly Pt[]) => Pt[], weight: number, fine: boolean): void {
  for (const [shift, ink] of [[0.05, 'shade'], [-0.02, 'line']] as const) {
    const beam: Pt[] = [[shift, -0.07], [shift - 0.14, -0.24], [shift - 0.17, -0.44], [shift - 0.05, -0.62], [shift + 0.05, -0.68]];
    const spine = curve(put(beam), false, 7);
    plate.cut(spine, (t) => weight * lerp(2.5, 1, t), ink);
    const tines: [number, Pt][] = [[0.14, [0.17, -0.14]], [0.42, [0.17, -0.1]], [0.66, [0.15, -0.09]], [0.8, [-0.1, -0.12]]];
    for (const [u, [dx, dy]] of fine ? tines : tines.slice(0, 3)) {
      const [bx, by] = spine[Math.round(u * (spine.length - 1))];
      const [ox, oy] = put([[0, 0]])[0];
      const [tx, ty] = put([[dx, dy]])[0];
      const goal: Pt = [bx + tx - ox, by + ty - oy];
      plate.cut([[bx, by], [lerp(bx, goal[0], 0.6), lerp(by, goal[1], 0.35)], goal], (t) => weight * lerp(1.7, 0.6, t), ink);
    }
  }
}

/** A bird the size of a dove. With flap between -1 and 1 it flies and the wings are down or up; without it stands. */
export function bird(size: number, weight: number, flap?: number, inClearing = false): Plate {
  const plate = new Plate();
  const s = size;
  const flying = flap !== undefined;
  const px = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [x * s, y * s] as Pt);
  const lift = flying ? 0 : -0.24;
  const wing = (near: boolean): void => {
    const up = flap ?? 0;
    const root: Pt = [near ? 0.02 : 0.1, lift - 0.06];
    const tip: Pt = [root[0] - 0.42 + (near ? 0 : 0.2), root[1] - up * 0.78 - 0.08];
    const mid: Pt = [root[0] + 0.02, (root[1] * 0.45 + tip[1] * 0.55) - 0.06];
    const front = curve(px([root, mid, tip]), false, 9);
    const rear = curve(px([[root[0] - 0.38, root[1] + 0.03], [mid[0] - 0.4, mid[1] * 0.75 + root[1] * 0.25], tip]), false, 9);
    plate.cover([...front, ...[...rear].reverse()]);
    const quills = s > 26 ? 8 : 5;
    for (let index = 1; index <= quills; index += 1) {
      const t = index / (quills + 0.3);
      const a = front[Math.round(t * (front.length - 1))];
      const b = rear[Math.round(t * (rear.length - 1))];
      plate.cut([a, mixPt(a, b, 0.55), b], weight * (near ? 0.95 : 0.7), near ? 'line' : 'shade');
    }
    plate.cut(front, weight * 1.35, near ? 'line' : 'shade');
    plate.cut(rear, weight * 0.8, near ? 'line' : 'shade');
  };
  if (flying) wing(false);
  else {
    for (const x of [-0.02, 0.07]) plate.cut(px([[x, lift + 0.12], [x + 0.02, -0.02], [x + 0.09, 0]]), weight * 0.9);
  }
  const upright = inClearing && !flying;
  const body = upright
    ? new Body(px([[-0.76, lift - 0.04], [-0.42, lift + 0.025], [-0.04, lift], [0.18, lift - 0.12], [0.26, lift - 0.33], [0.43, lift - 0.36]]), profile([0.09, 0.055, 0.115, 0.185, 0.205, 0.158, 0.105, 0.13, 0.06].map((w) => w * s)), undefined, 40)
    : new Body(px([[-0.78, lift + (flying ? 0.02 : 0.12)], [-0.4, lift + 0.02], [0, lift], [0.28, lift - 0.13], [0.46, lift - 0.17]]), profile([0.05, 0.05, 0.12, 0.17, 0.16, 0.11, 0.1, 0.02].map((w) => w * s)), undefined, 40);
  const outline = body.outline(0, 1, 28);
  plate.cover(outline);
  if (s > 18) plate.round(body, 2.6, weight * 0.55, { from: 0.25, lift: 0.02 });
  for (const v of [-0.4, 0.3]) plate.cut(body.edge(v, 0.02, 0.24, 6), weight * 0.7, 'shade');
  plate.contour(outline, weight * 0.75, weight * 1.4);
  const [bx, by] = body.at(0.985, 0);
  plate.cut([[bx - 0.02 * s, by], [bx + (upright ? 0.21 : 0.13) * s, by + 0.035 * s]], (t) => weight * lerp(2.2, 0.5, t));
  const [ex, ey] = body.at(0.9, -0.2);
  if (s > 16) plate.cut([[ex - 0.6, ey], [ex, ey], [ex + 0.6, ey]], () => 1.3);
  if (flying) wing(true);
  else {
    const fold = curve(px([[0.13, lift - 0.03], [-0.1, lift + 0.08], [-0.52, lift + 0.08], [-0.28, lift - 0.08], [0, lift - 0.1]]), true, 6);
    plate.form(fold, weight * 0.7, weight * 1.2);
    for (const k of [0.3, 0.62]) plate.cut(px([[0.06 - k * 0.1, lift + 0.03 * k], [-0.2, lift + 0.02 + 0.05 * k], [-0.46, lift + 0.07]]), weight * 0.7, 'shade');
  }
  return plate;
}

/** A small ship under one sail; the bow points to the right. */
export function boat(size: number, weight: number, inward = false): Plate {
  const plate = new Plate();
  const s = size;
  const px = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [x * s, y * s] as Pt);
  for (let row = 0; row < 3; row += 1) plate.cut(px([[-0.62 + 0.1 * row, 0.03 + row * 0.045], [0, 0.045 + row * 0.045], [0.66 - 0.1 * row, 0.03 + row * 0.045]]), weight * 0.8, 'shade');
  /* mast and sail */
  plate.cut(px([[-0.02, -0.12], [-0.02, -0.98]]), () => weight * 1.8);
  plate.cut(px([[-0.02, -0.96], [0.55, -0.25]]), weight * 0.6, 'shade');
  plate.cut(px([[-0.02, -0.96], [-0.5, -0.28]]), weight * 0.6, 'shade');
  const left = curve(px([[-0.24, -0.86], [-0.13, -0.6], [-0.22, -0.31]]), false, 8);
  const right = curve(px([[0.24, -0.88], [0.39, -0.58], [0.3, -0.3]]), false, 8);
  const sail = [...left, ...curve(px([[-0.22, -0.31], [0.05, -0.27], [0.3, -0.3]]), false, 6), ...[...right].reverse()];
  plate.cover(sail);
  const seams = s > 40 ? 6 : 4;
  for (let seam = 1; seam < seams; seam += 1) {
    const k = seam / seams;
    plate.cut(left.map((point, index) => mixPt(point, right[index], k)), weight * 0.7, 'shade');
  }
  if (s > 40) plate.hatch(sail, 0.15, 2.6, weight * 0.5, { tone: (x) => x / (0.5 * s) });
  plate.contour(sail, weight * 0.8, weight * 1.5);
  plate.cut(px([[-0.29, -0.87], [0.29, -0.89]]), () => weight * 1.7);
  if (inward) {
    plate.form(px([[-0.02, -0.99], [-0.02, -1.14], [0.46, -1.06], [0.19, -1.04]]), weight * 0.8, weight * 1.35);
    plate.cut(curve(px([[0.35, -0.14], [0.59, -0.32], [0.66, -0.45], [0.75, -0.48]])), (t) => weight * lerp(2.4, 0.9, t));
  } else plate.form(curve(px([[-0.02, -1.0], [0.1, -1.06], [0.22, -1.0], [0.1, -0.98]]), true, 4), weight * 0.6, weight * 1);
  /* hull */
  const rim = curve(px([[-0.58, -0.27], [-0.3, -0.14], [0.1, -0.12], [0.42, -0.19], [0.66, -0.36]]), false, 9);
  const keel = curve(px([[-0.58, -0.27], [-0.5, -0.05], [-0.2, 0.045], [0.25, 0.04], [0.5, -0.08], [0.66, -0.36]]), false, 8);
  plate.cover([...rim, ...[...keel].reverse()]);
  const planks = s > 40 ? 4 : 3;
  const low = keel.length - 1;
  for (let plank = 1; plank <= planks; plank += 1) {
    const k = plank / (planks + 1);
    plate.cut(Array.from({ length: 24 }, (_, index) => {
      const t = index / 23;
      return mixPt(rim[Math.round(t * (rim.length - 1))], keel[Math.round(t * low)], k);
    }), weight * (plank % 2 ? 1 : 0.75), plank % 2 ? 'line' : 'shade');
  }
  plate.cut(rim, weight * 1.5);
  plate.cut(keel, weight * 1.8);
  return plate;
}
/** Turns the way from the rest to the full alarm (0 to 2) into a pose of the deer. */
export function poseAt(alarm: number, behind: boolean, rest: number): DeerPose {
  const up = smooth(0, 1, alarm);
  return { lift: lerp(rest, 2, up), back: behind ? smooth(0.7, 2, alarm) : 0 };
}
