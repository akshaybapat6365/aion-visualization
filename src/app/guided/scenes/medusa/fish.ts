/*
 * Fishes. Each one is drawn once, straight, with the head to the right. The
 * scene bends the drawing along a spine, so that scales and fins follow.
 */

import { BLACK, DEG, GRAY, INK, Sketch, clamp, curve, even, mix, reversed, trace } from './ink';
import type { Dot, Ink, Line } from './ink';

export interface FishStyle {
  length: number;
  /** Height of the body as a share of its length. */
  depth: number;
  /** Ink above and below the middle line. */
  back: string;
  belly: string;
  /** Adds a second set of strokes, so that the fish looks dark. */
  dark?: boolean;
  /** A second cut catches light along the gold and silver scales. */
  metallic?: boolean;
  /** Units of the drawing per pixel on the screen: a small picture gets fewer lines. */
  coarse: number;
}

const UPPER: readonly Dot[] = [[0, 0.03], [0.05, 0.3], [0.13, 0.6], [0.25, 0.88], [0.4, 1], [0.56, 0.9], [0.74, 0.56], [0.9, 0.27], [1, 0.23]];
const LOWER: readonly Dot[] = [[0, 0.05], [0.04, 0.3], [0.12, 0.62], [0.26, 0.93], [0.42, 1], [0.58, 0.84], [0.75, 0.48], [0.9, 0.25], [1, 0.22]];

function profile(points: readonly Dot[]): (t: number) => number {
  const line = curve(points, 10);
  return (t) => {
    for (let i = 2; i < line.length; i += 2) {
      if (line[i] >= t) return mix(line[i - 1], line[i + 1], clamp((t - line[i - 2]) / (line[i] - line[i - 2] || 1)));
    }
    return line[line.length - 1];
  };
}
const upper = profile(UPPER);
const lower = profile(LOWER);

/** A fin: rays run from its root on the body to its edge. */
function fin(ink: Ink, root: Line, edge: Line, rays: number, color: string, notch = 0.07): void {
  const a = even(root, rays);
  const b = even(edge, rays);
  const rim: Line = [];
  for (let i = 0; i <= rays; i += 1) {
    rim.push(b[2 * i], b[2 * i + 1]);
    if (i < rays) {
      const mx = (b[2 * i] + b[2 * i + 2]) / 2;
      const my = (b[2 * i + 1] + b[2 * i + 3]) / 2;
      const rx = (a[2 * i] + a[2 * i + 2]) / 2;
      const ry = (a[2 * i + 1] + a[2 * i + 3]) / 2;
      rim.push(mix(mx, rx, notch), mix(my, ry, notch));
    }
  }
  ink.area([...a, ...reversed(rim)], BLACK, 1);
  for (let i = 0; i <= rays; i += 1) {
    const [x0, y0, x1, y1] = [a[2 * i], a[2 * i + 1], b[2 * i], b[2 * i + 1]];
    ink.line([x0, y0, mix(x0, x1, 0.5), mix(y0, y1, 0.46), x1, y1], i === 0 || i === rays ? 1.5 : 0.85, color, 0.95, i === 0 || i === rays ? 'none' : 'out');
  }
  ink.line(rim, 1.05, color, 1, 'none');
}

export function makeFish(style: FishStyle): Sketch {
  const { length: L, back, belly, dark = false, metallic = false, coarse } = style;
  const half = (L * style.depth) / 2;
  const ink = new Sketch();
  const at = (t: number, v: number): Dot => [L * (0.5 - 0.85 * t), v < 0 ? v * half * upper(t) : v * half * lower(t)];
  const strip = (v: number, from: number, to: number, parts = 40): Line => trace(parts, (t) => at(t, v), from, to);

  /* tail, back fin, belly fins: they lie behind the body */
  const tailRoot = [...at(0.965, -1), ...at(0.985, 0), ...at(0.965, 1)];
  const tailEdge = curve([[-0.5 * L, -0.92 * half], [-0.485 * L, -0.62 * half], [-0.452 * L, -0.22 * half], [-0.44 * L, 0], [-0.452 * L, 0.22 * half], [-0.485 * L, 0.62 * half], [-0.5 * L, 0.92 * half]], 8);
  fin(ink, even(tailRoot, 20), tailEdge, Math.round(20 / Math.sqrt(coarse)), belly, 0.04);
  fin(
    ink,
    strip(-0.97, 0.3, 0.76, 30),
    curve([at(0.33, -1.42), at(0.41, -1.62), at(0.52, -1.52), at(0.64, -1.66), at(0.76, -2.05), at(0.83, -2.2)], 8),
    Math.round(24 / Math.sqrt(coarse)),
    back,
  );
  fin(ink, strip(0.95, 0.42, 0.5, 8), curve([at(0.5, 1.38), at(0.56, 1.58), at(0.6, 1.4)], 8), Math.round(9 / Math.sqrt(coarse)), belly);
  fin(ink, strip(0.95, 0.7, 0.82, 8), curve([at(0.78, 1.9), at(0.84, 2.3), at(0.89, 1.95)], 8), Math.round(9 / Math.sqrt(coarse)), belly);

  const outline = [...strip(-1, 0, 1), ...reversed(strip(1, 0, 1))];
  ink.area(outline, BLACK, 1);
  const colorAt = (v: number): string => (v < 0.02 ? back : belly);

  /* scales in rows that keep their number, so that they shrink towards the tail */
  const rows = Math.max(5, Math.round((2 * half) / (12 * Math.pow(coarse, 0.72)) / 2) * 2 + (metallic ? 0 : 1));
  const dv = 1.86 / rows;
  let odd = false;
  for (let t = 0.235; t < 0.985; ) {
    const step = (Math.pow((upper(t) + lower(t)) / 2, 0.75) * 2 * half * dv * 0.64) / (0.85 * L);
    const thin = clamp(((upper(t) + lower(t)) / 2) * 1.25, 0.5, 1);
    for (let row = odd ? 0.5 : 0; row < rows; row += 1) {
      const v = -0.93 + dv * (row + 0.5);
      if (Math.abs(v) > 0.95) continue;
      if (metallic) {
        /* Each crescent ends at the crown of the next. Keep the reflected
         * edge inside the scale, leaving black between the two cuts. */
        const crescent = (reach: number, span: number): Line => trace(10, (a) =>
          at(t + step * (reach - a * a), clamp(v + a * dv * 0.5, -1, 1)), -span, span);
        ink.line(crescent(1, 1), (v < 0 ? 1.65 : 1.95) * thin, colorAt(v), 1, 'none');
        if (thin > 0.72) ink.line(crescent(0.57, 0.63), 1.15, colorAt(v), 0.95, 'both');
        continue;
      }
      const scale = trace(6, (a) => at(t + step * 1.15 * Math.sqrt(1 - a * a), clamp(v + a * dv * 0.98, -1, 1)), -0.98, 0.98);
      const shadow = clamp(0.5 + v * 0.6);
      ink.line(scale, mix(0.7, 1.35, shadow) * thin, colorAt(v), dark ? 0.84 : 0.95, 'none');
      if (coarse < 1.5 && (dark || v > 0.28)) {
        for (const a of dark ? [-0.45, 0, 0.45] : [-0.2, 0.3]) {
          ink.line([...at(t + step * 0.2, v + a * dv), ...at(t + step * (0.98 - 0.3 * Math.abs(a)), v + a * dv * 0.9)], 0.7, colorAt(v), dark ? 0.48 : 0.7, 'none');
        }
      }
    }
    odd = !odd;
    t += step;
  }
  if (dark) {
    for (let t = 0.24; t < 0.96; t += (3.1 * coarse) / L) {
      ink.line(trace(12, (v) => at(t + 0.035 * (1 - v * v), v), -0.98, 0.98), 0.8, back, 0.55, 'both');
    }
  }

  /* head: gill cover, cheek, eye and mouth, shaded from below */
  const cover = trace(16, (v) => at(0.212 + 0.04 * Math.cos(v * 1.45), v), -0.97, 0.97);
  const headForm = [...strip(-1, 0, 0.21, 14), ...cover, ...reversed(strip(1, 0, 0.21, 14))];
  ink.area(headForm, BLACK, 1);
  ink.inside(headForm, () => {
    for (let v = -0.92; v < 0.98; v += (3.4 * coarse) / half) {
      const from = v < 0 ? 0.13 : 0.03;
      ink.line(trace(8, (t) => at(t, v + 0.12 * Math.sin(t * 14)), from, 0.24), mix(0.5, 1, clamp(0.4 + v)), colorAt(v), v < 0 ? 0.55 : 0.8, v < 0 ? 'in' : 'both');
    }
  });
  ink.line(cover, 1.7, belly, 1, 'both');
  ink.line(trace(14, (v) => at(0.15 + 0.035 * Math.cos(v * 1.6), v), -0.5, 0.86), 1.15, belly, 0.95, 'both');
  ink.line(curve([at(0.002, 0.4), at(0.03, 0.34), at(0.058, 0.42)], 5), 1.4, belly, 1, 'out');
  const [ex, ey] = at(0.085, -0.22);
  const eye = half * 0.155;
  const ring = (r: number): Line => trace(20, (a) => [ex + Math.cos(a) * r, ey + Math.sin(a) * r], 0, Math.PI * 2);
  ink.area(ring(eye), BLACK, 1);
  ink.line(ring(eye), dark || metallic ? 1.55 : 1.2, dark ? INK : back, 1, 'none');
  if (coarse < 1.6) ink.line(ring(eye * 0.66), 0.8, back, 0.9, 'none');
  ink.area(ring(eye * 0.4), INK, 1);

  /* breast fin on the flank */
  fin(ink, [...at(0.262, 0.2), ...at(0.275, 0.34), ...at(0.272, 0.48)], curve([at(0.42, 0.3), at(0.455, 0.56), at(0.425, 0.86), at(0.37, 0.96)], 8), Math.round(11 / Math.sqrt(coarse)), belly);

  /* outline: thin along the back, heavy below */
  ink.line(strip(-1, 0, 1), 1.25, back, 1, 'none');
  ink.line(strip(1, 0, 1), 2.1, belly, 1, 'both');
  ink.line(strip(1, 0, 1), 1.1, belly, 1, 'none');
  if (dark) {
    ink.line(strip(-1, 0.02, 0.27), 1.55, INK, 0.95, 'both');
    ink.line(strip(1, 0.12, 0.46), 1.65, INK, 0.95, 'both');
    ink.line(strip(-1, 0.65, 0.94), 1.35, INK, 0.9, 'both');
  }
  if (metallic) {
    ink.line(strip(-1, 0, 1), 2.5, back, 1, 'both');
    ink.line(strip(0, 0.24, 0.96), 1.25, belly, 1, 'both');
    ink.line(strip(0.92, 0.03, 0.88), 2, belly, 1, 'both');
  }
  return ink;
}

/** The flat face of the sucker, in fractions of the length of the fish. */
export const SUCKER = { front: 0.39, back: 0.19, top: -0.135 } as const;

/** The remora: a slim fish with a flat head that carries the sucking plate. */
export function makeRemora(length: number, coarse: number, color: string): Sketch {
  const ink = new Sketch();
  const L = length;
  const body: readonly Dot[] = [[0.5, 0.015], [0.47, -0.045], [0.38, -0.066], [0.2, -0.078], [0, -0.08], [-0.2, -0.05], [-0.38, -0.02], [-0.38, 0.02], [-0.2, 0.052], [0, 0.085], [0.2, 0.09], [0.38, 0.07], [0.48, 0.05]];
  const scale = (points: readonly Dot[]): Dot[] => points.map(([x, y]) => [x * L, y * L]);
  fin(ink, scale([[-0.36, -0.02], [-0.36, 0.02]]).flat(), curve(scale([[-0.5, -0.12], [-0.46, 0], [-0.5, 0.12]]), 6), 6, color, 0);
  fin(ink, scale([[-0.02, -0.078], [-0.3, -0.03]]).flat(), curve(scale([[-0.08, -0.17], [-0.2, -0.1], [-0.33, -0.07]]), 6), 7, color, 0.05);
  fin(ink, scale([[-0.02, 0.083], [-0.3, 0.035]]).flat(), curve(scale([[-0.08, 0.17], [-0.2, 0.11], [-0.33, 0.075]]), 6), 7, color, 0.05);
  const outline = curve(scale(body), 6, true);
  ink.area(outline, BLACK, 1);
  ink.line(outline, 1.5, color, 1, 'none');
  /* the plate with its cross ridges */
  const { front, back, top } = SUCKER;
  const plate = curve(scale([[0.47, -0.045], [0.44, -0.13], [front, top], [back, top], [0.14, -0.125], [0.12, -0.08]]), 6);
  ink.area([...plate, 0.15 * L, -0.05 * L, 0.45 * L, -0.03 * L], BLACK, 1);
  ink.line(plate, 1.4, color, 1, 'none');
  const ridges = coarse > 1.6 ? 5 : 8;
  for (let i = 0; i < ridges; i += 1) {
    const x = mix(0.17, 0.42, i / (ridges - 1)) * L;
    ink.line([x, -0.067 * L, x - 0.013 * L, -0.12 * L], 0.9, color, 1, 'none');
  }
  for (const v of coarse > 1.6 ? [0.02] : [-0.03, 0.01, 0.045]) ink.line(curve(scale([[0.3, v], [0, v], [-0.34, v * 0.3]]), 6), 0.9, color, 0.9, 'both');
  ink.area(trace(10, (a) => [(0.4 + Math.cos(a) * 0.016) * L, (-0.004 + Math.sin(a) * 0.016) * L], 0, 360 * DEG), color, 1);
  fin(ink, scale([[0.24, 0.03], [0.23, 0.06]]).flat(), curve(scale([[0.1, 0.04], [0.09, 0.08], [0.13, 0.11]]), 5), 4, color, 0);
  return ink;
}

/** A pair of fishes under one yoke, small and quiet: the reminder of the step before. */
export function makeEmblemFish(length: number, coarse: number): Sketch {
  return makeFish({ length, depth: 0.3, back: GRAY, belly: GRAY, coarse });
}

/** Bends a straight fish along an arc. A positive amount lifts head and tail above the middle. */
export function bow(length: number, amount: number, wag = 0): (x: number, y: number) => Dot {
  return (x, y) => {
    const s = x / length;
    const angle = 2 * amount * s;
    const tail = clamp(0.12 - s);
    const sway = wag * tail * tail * length;
    const slope = angle - 2 * wag * tail;
    const cx = Math.abs(amount) < 1e-4 ? x : (Math.sin(angle) / (2 * amount)) * length;
    const cy = Math.abs(amount) < 1e-4 ? 0 : (-(1 - Math.cos(angle)) / (2 * amount)) * length;
    return [cx + Math.sin(slope) * y, cy + sway + Math.cos(slope) * y];
  };
}

/** A curve on the flank of a straight fish, from its back to its belly. */
export function girth(style: Pick<FishStyle, 'length' | 'depth'>, t: number, bulge: number, wide = 1): Line {
  const half = (style.length * style.depth) / 2;
  return trace(16, (v) => [style.length * (0.5 - 0.85 * (t + bulge * Math.cos(v * 1.5))), v * wide * half * (v < 0 ? upper(t) : lower(t))], -1, 1);
}

