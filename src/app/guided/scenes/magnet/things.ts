/* The fish, the boats, the magnet, the salt and the stone. */

import { Sheet, belly, clamp, curve, even, hatch, inside, lengthOf, lerp, mix, pathOf, pathsOf, scatter, smooth, swell } from './forms';
import type { Mark, Pt } from './forms';

/** A value read from a row of (place, value) pairs, with smooth passages. */
function profile(row: readonly Pt[], t: number): number {
  for (let index = 1; index < row.length; index += 1) {
    if (t <= row[index][0]) {
      const part = (t - row[index - 1][0]) / (row[index][0] - row[index - 1][0]);
      return lerp(row[index - 1][1], row[index][1], part * part * (3 - 2 * part) * 0.5 + part * 0.5);
    }
  }
  return row[row.length - 1][1];
}

/* ---------- the remora ---------- */

const BACK: readonly Pt[] = [[0, 0.006], [0.02, 0.03], [0.08, 0.052], [0.18, 0.066], [0.32, 0.077], [0.46, 0.071], [0.6, 0.055], [0.75, 0.034], [0.86, 0.02], [0.9, 0.021]];
const BELLY: readonly Pt[] = [[0, 0.014], [0.02, 0.034], [0.07, 0.056], [0.17, 0.078], [0.3, 0.092], [0.45, 0.085], [0.6, 0.062], [0.75, 0.036], [0.86, 0.02], [0.9, 0.021]];
const HEART = 0.31;

export interface Fish {
  marks: Mark[];
  /** Top of the sucking disc and the mouth, in pixels from the heart. */
  disc: Pt;
  mouth: Pt;
}

/**
 * The Echeneis, with its heart at zero and its head to the left. `bend` curves
 * the body: a positive value lifts the head and the tail.
 */
export function remora(length: number, bend: number, pen: number): Fish {
  const parts = 60;
  const spine: Pt[] = [];
  const up: Pt[] = [];
  const way = (t: number): number => -bend * 1.5 * (t - HEART) + 0.13 * Math.sin((t - HEART) * 6.2) * (1 - Math.abs(bend) * 0.4);
  const walk = (from: number, to: number): Pt => {
    let x = 0;
    let y = 0;
    const steps = 24;
    for (let step = 0; step < steps; step += 1) {
      const angle = way(lerp(from, to, (step + 0.5) / steps));
      x += (Math.cos(angle) * (to - from) * length) / steps;
      y += (Math.sin(angle) * (to - from) * length) / steps;
    }
    return [x, y];
  };
  for (let index = 0; index <= parts; index += 1) {
    const t = index / parts;
    spine.push(walk(HEART, t));
    const angle = way(t);
    up.push([Math.sin(angle), -Math.cos(angle)]);
  }
  /** A point beside the spine; `off` counts upward in shares of the length. */
  const S = (t: number, off: number): Pt => {
    const place = clamp(t) * parts;
    const index = Math.min(parts - 1, Math.floor(place));
    const part = place - index;
    const p = mix(spine[index], spine[index + 1], part);
    const n = mix(up[index], up[index + 1], part);
    return [p[0] + n[0] * off * length, p[1] + n[1] * off * length];
  };
  const run = (from: number, to: number, count: number, off: (t: number) => number): Pt[] =>
    Array.from({ length: count + 1 }, (_, index) => {
      const t = lerp(from, to, index / count);
      return S(t, off(t));
    });
  const small = length < 150;
  const gap = clamp(length / 72, 1.9, 3.2);
  const back = run(0, 0.9, 54, (t) => profile(BACK, t));
  const under = run(0, 0.9, 54, (t) => -profile(BELLY, t));
  const body = new Sheet(back, under);

  const fin = (shape: readonly Pt[], root: readonly [Pt, Pt], rays: number, name: string, tipCurve: readonly Pt[]): Mark[] => {
    const edge = curve(shape, 7);
    const lines: Pt[][] = [];
    const tips = even(curve(tipCurve, 6), rays + 1);
    for (let ray = 1; ray <= rays; ray += 1) {
      const start = mix(root[0], root[1], ray / (rays + 1));
      lines.push([start, mix(start, tips[ray], 0.93)]);
    }
    return [
      { key: `${name}`, d: pathOf(edge, true), style: 'cover' },
      { key: `${name}-rays`, d: pathsOf(lines), style: 'hatch' },
      { key: `${name}-edge`, d: swell(edge, belly(0.5 * pen, 1.25 * pen)), style: 'edge' },
    ];
  };
  const top = (t: number, more = 0): Pt => S(t, profile(BACK, t) - 0.006 + more);
  const low = (t: number, more = 0): Pt => S(t, -profile(BELLY, t) + 0.006 - more);
  const rays = Math.round(clamp((length * 0.34) / (gap * 1.35), 6, 26));
  const marks: Mark[] = [
    ...fin([top(0.5), top(0.545, 0.052), top(0.6, 0.066), top(0.7, 0.045), top(0.79, 0.032), top(0.875, 0.03), top(0.855)], [top(0.5), top(0.855)], rays, 'dorsal', [top(0.545, 0.052), top(0.6, 0.066), top(0.7, 0.045), top(0.79, 0.032), top(0.875, 0.03)]),
    ...fin([low(0.5), low(0.55, 0.052), low(0.61, 0.064), low(0.7, 0.043), low(0.79, 0.031), low(0.875, 0.03), low(0.855)], [low(0.5), low(0.855)], rays, 'anal', [low(0.55, 0.052), low(0.61, 0.064), low(0.7, 0.043), low(0.79, 0.031), low(0.875, 0.03)]),
    ...fin(
      [S(0.875, 0.02), S(0.93, 0.055), S(1, 0.115), S(0.975, 0.055), S(0.958, 0), S(0.975, -0.055), S(1, -0.115), S(0.93, -0.055), S(0.875, -0.02)],
      [S(0.88, 0.02), S(0.88, -0.02)],
      Math.round(clamp((length * 0.2) / gap / 1.3, 5, 14)),
      'tail',
      [S(1, 0.115), S(0.975, 0.055), S(0.958, 0), S(0.975, -0.055), S(1, -0.115)],
    ),
  ];

  /* the ridged disc on the head */
  const lift = (t: number): number => profile(BACK, t) + 0.026 * Math.sqrt(Math.max(0, Math.sin(clamp((t - 0.012) / 0.235) * Math.PI)));
  const crest = run(0.012, 0.247, 20, lift);
  const seat = run(0.012, 0.247, 20, (t) => profile(BACK, t) - 0.012);
  const disc = new Sheet(crest, seat);
  const ridges: Pt[][] = [];
  const ridgeCount = Math.round(clamp((length * 0.235) / (gap * 1.15), 7, 20));
  for (let ridge = 1; ridge < ridgeCount; ridge += 1) {
    const t = ridge / ridgeCount;
    ridges.push([disc.at(0.04, t), disc.at(0.9, t + 0.045)]);
  }

  /* flank: a dark band from the eye to the tail, scales above it, ribs of shade below it */
  const shade: Pt[][] = [];
  const ribs = Math.round((length * 0.68) / gap);
  for (let rib = 0; rib < ribs; rib += 1) {
    const t = lerp(0.245, 0.97, rib / ribs);
    const deep = 0.93 - (0.2 + 0.09 * scatter(rib, 21)) * smooth(0.97, 0.7, t);
    shade.push(body.across(t, 0.985, deep, -0.012, 4));
  }
  for (let line = 0; line < (small ? 2 : 4); line += 1) {
    const u = 0.64 + line * (small ? 0.09 : 0.06);
    shade.push(body.along(u, 0.29 + 0.03 * scatter(line, 22), 0.94 - 0.08 * scatter(line, 23), 20));
  }
  const scales: Pt[][] = [];
  if (!small) {
    const step = clamp(length / 40, 5, 8);
    const rows = Math.max(2, Math.round((length * 0.062) / step));
    for (let row = 0; row < rows; row += 1) {
      const u = lerp(0.1, 0.36, (row + 0.5) / rows);
      const half = (0.26 / rows) * 0.62;
      const count = Math.floor((length * 0.6) / step);
      for (let index = 0; index < count; index += 1) {
        const t = lerp(0.29, 0.93, (index + (row % 2 ? 0.5 : 0)) / count);
        if (scatter(index * 7 + row, 24) < smooth(0.35, 1, t) * 0.55) continue;
        scales.push(body.across(t, u - half, u + half, 0.011, 4));
      }
    }
  } else {
    for (let line = 0; line < 2; line += 1) scales.push(body.along(0.17 + line * 0.13, 0.3 + 0.05 * line, 0.9 - 0.1 * line, 16));
  }
  const band = [0.42, 0.57].map((u) => swell(body.along((t) => lerp(u, 0.5, smooth(0.75, 1, t)), 0.13, 0.985, 24), belly(0.35 * pen, 0.9 * pen, 0.4)));
  const eye = S(0.098, 0.012);
  const round = (at: Pt, r: number): Pt[] => curve([[at[0] + r, at[1]], [at[0], at[1] + r], [at[0] - r, at[1]], [at[0], at[1] - r]], 6, true);
  const eyeSize = Math.max(1.5, length * 0.0125);
  marks.push(
    { key: 'body', d: pathOf(body.outline(), true), style: 'cover' },
    { key: 'shade', d: pathsOf(shade), style: 'hatch', inner: true },
    { key: 'scales', d: pathsOf(scales), style: 'hatch', inner: true },
    { key: 'band', d: band.join(''), style: 'edge', inner: true },
    { key: 'gill', d: swell(body.across(0.232, 0.24, 0.88, 0.022, 10), belly(0.4 * pen, 1.3 * pen)) + (small ? '' : swell(body.across(0.205, 0.34, 0.8, 0.016, 8), belly(0.25 * pen, 0.7 * pen))), style: 'edge' },
    { key: 'mouth', d: swell(curve([S(0.002, -0.006), S(0.03, -0.016), S(0.062, -0.013)], 5), belly(0.5 * pen, 1 * pen)), style: 'edge' },
    { key: 'body-edge', d: swell(back, belly(0.7 * pen, 1.2 * pen, 0.4)) + swell(under, belly(0.9 * pen, 2.2 * pen, 0.4)), style: 'edge' },
    { key: 'disc', d: pathOf(disc.outline(), true), style: 'cover' },
    { key: 'disc-ridges', d: pathsOf(ridges), style: 'fine' },
    { key: 'disc-edge', d: swell([...disc.outline(), disc.a[0]], () => 1.15 * pen), style: 'edge' },
    { key: 'eye', d: pathOf(round(eye, eyeSize), true), style: 'solid' },
    { key: 'pupil', d: small ? '' : pathOf(round([eye[0] - eyeSize * 0.15, eye[1]], eyeSize * 0.5), true), style: 'cover' },
  );
  const palm: Pt[] = [S(0.258, -0.022), S(0.3, -0.03), S(0.375, -0.066), S(0.425, -0.115), S(0.365, -0.108), S(0.295, -0.08), S(0.262, -0.05)];
  marks.push(...fin(palm, [palm[0], palm[6]], small ? 3 : 7, 'pectoral', [palm[2], palm[3], palm[4]]));
  return { marks, disc: S(0.13, lift(0.13)), mouth: S(0, 0) };
}

/* ---------- boats ---------- */

export interface Hull {
  back: Mark[];
  front: Mark[];
}

/** A rowing boat for one person. Zero is the middle of the waterline; the bow points to the right. */
export function skiff(length: number, pen: number, mirror = false): Hull {
  const side = mirror ? -1 : 1;
  const P = (x: number, y: number): Pt => [x * length * side, -y * length];
  const gap = clamp(length / 90, 2, 3);
  const rim = even(curve([P(-0.5, 0.13), P(-0.3, 0.082), P(0, 0.058), P(0.28, 0.084), P(0.53, 0.175)], 10), 40);
  const keel = even(curve([P(-0.43, -0.04), P(-0.26, -0.088), P(0.05, -0.1), P(0.32, -0.06), P(0.46, 0.03), P(0.53, 0.175)], 10), 40);
  const behind = curve([P(-0.5, 0.13), P(-0.32, 0.118), P(0, 0.1), P(0.3, 0.13), P(0.53, 0.175)], 10);
  const hull = new Sheet(rim, keel);
  const seams = [0.3, 0.56, 0.8].map((u) => swell(hull.along(u, 0.01, 0.97, 26), belly(0.5 * pen, 1 * pen)));
  const grain: Pt[][] = [];
  for (let plank = 0; plank < 4; plank += 1) {
    const from = [0.07, 0.3, 0.56, 0.8][plank];
    const to = [0.3, 0.56, 0.8, 1][plank];
    const lines = Math.max(1, Math.floor(((to - from) * length * 0.15) / gap));
    for (let line = 0; line < lines; line += 1) {
      const u = lerp(from, to, (line + 0.8) / (lines + 0.8));
      for (let piece = 0; piece < 4; piece += 1) {
        const t0 = 0.03 + piece * 0.24 + 0.08 * scatter(plank * 31 + line * 7 + piece, 31);
        grain.push(hull.along(u, t0, Math.min(0.96, t0 + 0.09 + 0.13 * scatter(plank * 13 + line * 5 + piece, 32)), 6));
      }
    }
  }
  const ribs: Pt[][] = [];
  const inner = new Sheet(even(behind, 40), rim);
  for (let rib = 1; rib < 13; rib += 1) ribs.push(inner.across(rib / 13, 0.1, 0.95, 0.004, 3));
  return {
    back: [
      { key: 'inside', d: pathOf(inner.outline(), true), style: 'cover' },
      { key: 'ribs', d: pathsOf(ribs), style: 'fine' },
      { key: 'behind', d: swell(behind, belly(0.7 * pen, 1.1 * pen)), style: 'edge' },
    ],
    front: [
      { key: 'hull', d: pathOf(hull.outline(), true), style: 'cover' },
      { key: 'grain', d: pathsOf(grain), style: 'hatch' },
      { key: 'seams', d: seams.join(''), style: 'edge' },
      { key: 'rim', d: swell(rim, belly(1 * pen, 1.9 * pen)) + swell(hull.along(0.075, 0, 0.98, 26), belly(0.5 * pen, 0.9 * pen)), style: 'edge' },
      { key: 'keel', d: swell([rim[0], ...keel], belly(1.1 * pen, 2.2 * pen, 0.45)), style: 'edge' },
    ],
  };
}

/** A trading ship of the Middle Ages with one square sail. Zero is the middle of the waterline. */
export function cog(length: number, pen: number): Mark[] {
  const P = (x: number, y: number): Pt => [x * length, -y * length];
  const small = length < 130;
  const gap = clamp(length / 170, 2, 3.4);
  const rim = even(curve([P(-0.49, 0.215), P(-0.36, 0.165), P(-0.16, 0.118), P(0.06, 0.108), P(0.27, 0.135), P(0.47, 0.215)], 10), 60);
  const keel = even(curve([P(-0.435, -0.06), P(-0.3, -0.112), P(-0.05, -0.128), P(0.18, -0.118), P(0.33, -0.07), P(0.42, 0.04), P(0.47, 0.215)], 10), 60);
  const hull = new Sheet(rim, keel);
  const marks: Mark[] = [];
  const mastX = -0.02;
  /* rigging */
  const ropes: Pt[][] = [[P(mastX, 0.86), P(0.47, 0.22)], [P(mastX, 0.86), P(-0.47, 0.29)]];
  if (!small) for (let rope = 0; rope < 4; rope += 1) ropes.push([P(mastX - 0.006, 0.84), P(-0.09 - rope * 0.036, 0.125 + rope * 0.008)]);
  marks.push({ key: 'ropes', d: pathsOf(ropes), style: 'fine' });
  marks.push({ key: 'mast', d: pathOf([P(mastX - 0.011, 0.1), P(mastX - 0.006, 0.87), P(mastX + 0.006, 0.87), P(mastX + 0.011, 0.1)], true), style: 'cover' });
  marks.push({ key: 'mast-edge', d: swell([P(mastX - 0.011, 0.1), P(mastX - 0.006, 0.87)], () => 1.5 * pen) + swell([P(mastX + 0.011, 0.1), P(mastX + 0.006, 0.87)], () => 0.8 * pen), style: 'edge' });
  const flag = new Sheet(curve([P(mastX, 0.868), P(0.05, 0.878), P(0.1, 0.862), P(0.17, 0.872)], 6), curve([P(mastX, 0.828), P(0.05, 0.842), P(0.1, 0.838), P(0.17, 0.87)], 6));
  marks.push({ key: 'flag', d: pathOf(flag.outline(), true), style: 'cover' }, { key: 'flag-edge', d: swell([...flag.outline(), flag.a[0]], () => 0.9 * pen), style: 'edge' });
  /* the sail, full of wind */
  const left = even(curve([P(-0.27, 0.75), P(-0.255, 0.62), P(-0.215, 0.46), P(-0.225, 0.27)], 10), 30);
  const right = even(curve([P(0.24, 0.75), P(0.335, 0.62), P(0.375, 0.45), P(0.31, 0.265)], 10), 30);
  const sail = new Sheet(left, right);
  const foot = sail.across(1, 0, 1, -0.055, 16);
  const cloth: Pt[] = [...sail.a.slice(0, -1), ...foot, ...sail.b.slice(0, -1).reverse()];
  const lift = (u: number, t: number): number => t - 0.22 * u * (1 - u) * smooth(0.5, 1, t);
  const seams = [0.2, 0.4, 0.6, 0.8].map((u) => swell(Array.from({ length: 17 }, (_, index) => sail.at(u + 0.05 * Math.sin((index / 16) * Math.PI), lift(u, index / 16))), belly(0.5 * pen, 0.95 * pen)));
  const tones: Pt[][] = [];
  const count = Math.round((length * 0.17) / gap);
  for (let line = 0; line < count; line += 1) {
    const u = 0.015 + (0.34 * line) / count;
    tones.push(Array.from({ length: 13 }, (_, index) => {
      const t = lerp(0.02 + 0.08 * scatter(line, 33), 0.96 - 0.55 * (line / count) - 0.1 * scatter(line, 34), index / 12);
      return sail.at(u + 0.05 * Math.sin(t * Math.PI) * (u * 3), lift(u, t));
    }));
  }
  marks.push(
    { key: 'sail', d: pathOf(cloth, true), style: 'cover' },
    { key: 'sail-tones', d: pathsOf(tones), style: 'hatch' },
    { key: 'sail-seams', d: seams.join(''), style: 'edge' },
    { key: 'sail-edge', d: swell(left, belly(1 * pen, 2.1 * pen)) + swell(right, belly(0.7 * pen, 1.2 * pen)) + swell(foot, belly(0.8 * pen, 1.6 * pen)), style: 'edge' },
    { key: 'yard', d: swell([P(-0.3, 0.752), P(-0.02, 0.762), P(0.28, 0.752)], belly(1.4 * pen, Math.max(2.2 * pen, length * 0.013))), style: 'edge' },
  );
  /* hull and castles */
  const castle = (from: number, to: number, base: number, name: string): void => {
    const deck = 0.052;
    const box: Pt[] = [P(from, base), P(from - 0.008, base + deck), P(to + 0.008, base + deck), P(to, base)];
    const teeth: Pt[] = [];
    const count2 = Math.round((to - from) / 0.034);
    for (let tooth = 0; tooth < count2; tooth += 1) {
      const x0 = lerp(from - 0.008, to + 0.008, tooth / count2);
      const x1 = lerp(from - 0.008, to + 0.008, (tooth + 0.55) / count2);
      teeth.push(P(x0, base + deck), P(x0, base + deck + 0.024), P(x1, base + deck + 0.024), P(x1, base + deck));
    }
    teeth.push(P(to + 0.008, base + deck));
    marks.push(
      { key: name, d: pathOf([...teeth, P(to, base - 0.03), P(from, base - 0.03)], true), style: 'cover' },
      { key: `${name}-tone`, d: small ? '' : hatch(box, 90, gap * 1.4, { loose: 0.1 }), style: 'hatch' },
      { key: `${name}-edge`, d: pathOf(teeth) + pathOf([box[1], box[0], box[3], box[2]]) + pathOf([box[1], box[2]]) + (small ? '' : [0.2, 0.55, 0.9].map((share) => {
        const head = mix(box[0], box[3], share);
        const deck = rim.find((p) => p[0] >= head[0]);
        return deck && deck[1] > head[1] ? pathOf([head, [head[0], deck[1]]]) : '';
      }).join('')), style: 'line' },
    );
  };
  castle(-0.5, -0.31, 0.2, 'stern-castle');
  castle(0.33, 0.485, 0.2, 'bow-castle');
  const planks = small ? [0.35, 0.68] : [0.13, 0.26, 0.39, 0.52, 0.65, 0.78, 0.9];
  const grain: Pt[][] = [];
  if (!small) {
    planks.forEach((u, plank) => {
      const lines = Math.max(1, Math.floor((0.13 * length * 0.23) / gap) - 1);
      for (let line = 1; line <= lines; line += 1) {
        for (let piece = 0; piece < 7; piece += 1) {
          const t0 = 0.01 + piece * 0.14 + 0.06 * scatter(plank * 17 + line * 5 + piece, 35);
          const dark = 0.05 + 0.1 * scatter(plank * 11 + line * 3 + piece, 36) + 0.03 * u;
          grain.push(hull.along(u - (0.13 * line) / (lines + 1), t0, Math.min(0.985, t0 + dark), 6));
        }
      }
    });
  }
  marks.push(
    { key: 'hull', d: pathOf(hull.outline(), true), style: 'cover' },
    { key: 'hull-grain', d: pathsOf(grain), style: 'hatch' },
    { key: 'hull-planks', d: planks.map((u) => swell(hull.along(u, 0.004, 0.98, 30), belly(0.5 * pen, 1.05 * pen))).join(''), style: 'edge' },
    { key: 'rudder', d: pathOf([P(-0.474, 0.13), P(-0.482, -0.085), P(-0.43, -0.09), P(-0.452, 0.12)], true), style: 'cover' },
    { key: 'rudder-edge', d: swell([P(-0.474, 0.13), P(-0.482, -0.085), P(-0.43, -0.09)], () => 1.2 * pen), style: 'edge' },
    { key: 'hull-edge', d: swell(rim, belly(1.2 * pen, 2 * pen)) + swell([rim[0], ...keel], belly(1.2 * pen, 2.6 * pen, 0.45)), style: 'edge' },
  );
  return marks;
}

/* ---------- the magnet ---------- */

export interface Magnet {
  marks: Mark[];
  /** Where the cord is tied, and the open end between the poles. */
  eye: Pt;
  mouth: Pt;
}

/** A horseshoe magnet around zero. `angle` is the way its open end points, in radians on the screen. */
export function horseshoe(size: number, angle: number, pen: number, setting = 0): Magnet {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const P = (x: number, y: number): Pt => [(x * cos - y * sin) * size, (x * sin + y * cos) * size];
  const tip = lerp(0.5, 0.305, setting);
  const bore = lerp(0.2, 0.30, setting);
  const arch = (radius: number): Pt[] => {
    const out: Pt[] = [P(tip, -radius), P(0.2, -radius)];
    for (let part = 0; part <= 20; part += 1) {
      const turn = -Math.PI / 2 - (Math.PI * part) / 20;
      out.push(P(-0.06 + Math.cos(turn) * radius, Math.sin(turn) * radius));
    }
    out.push(P(0.2, radius), P(tip, radius));
    return even(out, 48);
  };
  const outer = arch(0.44);
  const inner = arch(bore);
  const shoe = new Sheet(outer, inner);
  const depth: Pt = [-size * lerp(0.055, 0.016, setting), size * lerp(0.075, 0.034, setting)];
  const moved = outer.map((p): Pt => [p[0] + depth[0], p[1] + depth[1]]);
  const movedInner = inner.map((p): Pt => [p[0] + depth[0], p[1] + depth[1]]);
  const sides = Math.round(clamp(lengthOf(outer) / clamp(size / 26, 1.8, 3), 10, 70));
  const wall: Pt[][] = [];
  const tone: Pt[][] = [];
  for (let line = 0; line <= sides; line += 1) {
    const t = line / sides;
    const p = shoe.at(0, t);
    wall.push([p, [p[0] + depth[0], p[1] + depth[1]]]);
    if (t > 0.17 && t < 0.83) tone.push(shoe.across(t, 0.04, 0.3 + 0.22 * scatter(line, 41), 0, 2));
  }
  const tips = [0.14, 0.86].map((t) => {
    const side = t < 0.5 ? -1 : 1;
    if (setting > 0) {
      /* Short strokes pick out the shoulders of the two square pole pieces. */
      const lines = Math.round((0.055 * size) / 2);
      for (let i = 1; i <= lines; i += 1) {
        const y = side * (0.44 - (i * 0.055 * setting) / lines);
        tone.push([P(tip - 0.128 * setting, y), P(tip - (0.012 + 0.078 * i / lines) * setting, y)]);
      }
    }
    const line = shoe.across(t, 0, 1, 0, 3).map((p, i) =>
      mix(p, P(tip - (0.44 - bore), side * lerp(0.44, bore, i / 3)), setting));
    return swell(line, () => 1.1 * pen);
  });
  const glints = setting ? [
    swell(arch(0.375).slice(4, 20), belly(0.22, 1.6 * pen * setting)),
    swell(arch(0.354).slice(17, 31), belly(0.22, 1.25 * pen * setting)),
    swell(arch(0.375).slice(33, 45), belly(0.22, 1.6 * pen * setting)),
  ] : [];
  return {
    eye: P(-0.53, 0),
    mouth: P(tip, 0),
    marks: [
      { key: 'depth', d: pathOf([...moved, ...[...movedInner].reverse()], true), style: 'cover' },
      { key: 'depth-inner', d: swell(movedInner, () => 0.7 * pen), style: 'edge' },
      { key: 'wall', d: pathsOf(wall), style: 'hatch' },
      { key: 'depth-edge', d: swell(moved, () => 1.3 * pen), style: 'edge' },
      { key: 'shoe', d: pathOf(shoe.outline(), true), style: 'cover' },
      { key: 'tone', d: pathsOf(tone), style: 'hatch' },
      { key: 'inner-lip', d: setting ? swell(arch(bore + 0.025 * setting).slice(5, -5), () => pen * setting) : '', style: 'edge' },
      { key: 'silver', d: glints.join(''), style: 'edge' },
      { key: 'tips', d: tips.join(''), style: 'edge' },
      { key: 'shoe-edge', d: swell([...shoe.outline(), outer[0]], () => 1.35 * pen), style: 'edge' },
      { key: 'eye', d: setting > 0.5 ? '' : pathOf(curve([P(-0.5, 0), P(-0.55, 0.05), P(-0.6, 0), P(-0.55, -0.05)], 5, true), true), style: 'line' },
    ],
  };
}

/* ---------- salt and stone ---------- */

/** Three crystals of salt: a large cube and two small ones. */
export function salt(size: number, pen: number): Mark[] {
  const marks: Mark[] = [];
  const cube = (x: number, y: number, edge: number, turn: number, name: string): void => {
    const c = Math.cos(turn) * edge;
    const s = Math.sin(turn) * edge;
    const o: Pt = [x, y];
    const r: Pt = [x + c, y - s * 0.55];
    const l: Pt = [x - s * 1.05, y - c * 0.5];
    const rise = edge * 0.86;
    const upper = (p: Pt): Pt => [p[0], p[1] - rise];
    const b: Pt = [r[0] + l[0] - o[0], r[1] + l[1] - o[1]];
    const faces: [Pt[], number, number][] = [
      [[o, r, upper(r), upper(o)], 90, 3.6],
      [[o, l, upper(l), upper(o)], 90, 1.9],
    ];
    marks.push(
      { key: name, d: pathOf([o, r, upper(r), upper(b), upper(l), l], true), style: 'cover' },
      { key: `${name}-tone`, d: faces.map(([face, way, gap]) => hatch(face, way, gap * clamp(size / 40, 0.9, 1.3), { loose: 0.08 })).join(''), style: 'hatch' },
      { key: `${name}-edge`, d: [[o, r], [o, l], [r, upper(r)], [l, upper(l)], [o, upper(o)], [upper(o), upper(r)], [upper(o), upper(l)], [upper(r), upper(b)], [upper(l), upper(b)]].map((line) => swell(line as Pt[], () => 1.15 * pen)).join(''), style: 'edge' },
    );
  };
  cube(size * 0.36, size * 0.2, size * 0.3, 0.42, 'cube-behind');
  cube(-size * 0.12, size * 0.3, size * 0.56, 0.62, 'cube-large');
  cube(size * 0.44, size * 0.46, size * 0.24, 0.95, 'cube-small');
  return marks;
}

export interface Cut {
  rim: Pt[];
  table: Pt[];
  /** Facets between rim and table, with the way and the density of their shading. */
  facets: { shape: Pt[]; way: number; dark: number }[];
}

/** The cut of the stone: eight sides, a flat table and sixteen facets between them. */
export function cut(rx: number, ry: number, x = 0, y = 0, turn = 0): Cut {
  const corner = (index: number, share: number, shift: number): Pt => {
    const angle = ((index + shift) * Math.PI) / 4 + turn;
    return [x + Math.cos(angle) * rx * share, y + Math.sin(angle) * ry * share];
  };
  const rim = Array.from({ length: 8 }, (_, index) => corner(index, 1, 0.5));
  const table = Array.from({ length: 8 }, (_, index) => corner(index, 0.58, 0));
  const facets: Cut['facets'] = [];
  const add = (shape: Pt[], index: number): void => {
    const cx = (shape[0][0] + shape[1][0] + shape[2][0]) / 3 - x;
    const cy = (shape[0][1] + shape[1][1] + shape[2][1]) / 3 - y;
    const length = Math.hypot(cx / rx, cy / ry) || 1;
    const light = ((cx / rx) * 0.7 - (cy / ry) * 0.72) / length;
    facets.push({ shape, way: (Math.atan2(cy * rx, cx * ry) * 180) / Math.PI + (index % 2 ? 62 : 22), dark: clamp(0.5 - light * 0.45 + (index % 2 ? 0.14 : -0.1)) });
  };
  for (let index = 0; index < 8; index += 1) {
    add([rim[index], rim[(index + 1) % 8], table[(index + 1) % 8]], index * 2);
    add([table[index], table[(index + 1) % 8], rim[index]], index * 2 + 1);
  }
  facets.push({ shape: table, way: 90, dark: 0.12 });
  return { rim, table, facets };
}

/** Draws the cut stone. With `figure`, the shading stays inside that figure. */
export function facetMarks(form: Cut, pen: number, gap: number, figure?: readonly (readonly Pt[])[]): Mark[] {
  const tones = form.facets.map((facet, index) => {
    /* A few diagonal cuts catch the light across one corner of the polished table. */
    if (!figure && facet.shape === form.table) {
      const t = form.table;
      return hatch([t[4], t[5], t[6], t[7], mix(t[7], t[0], 0.3), mix(t[4], t[3], 0.4)], -42, gap * 1.3, { loose: 0.22 });
    }
    if (!figure && facet.dark < 0.28) return '';
    return hatch(facet.shape, facet.way, gap * lerp(2.3, 0.85, facet.dark), { inside: figure, loose: figure ? 0.03 : 0.05, salt: index });
  });
  const inner: Pt[][] = [];
  for (let index = 0; index < 8; index += 1) {
    inner.push([form.table[index], form.table[(index + 1) % 8]], [form.rim[index], form.table[index]], [form.rim[index], form.table[(index + 1) % 8]]);
  }
  return [
    { key: 'facet-tones', d: tones.join(''), style: 'hatch' },
    { key: 'facet-lines', d: inner.map((line) => swell(line, () => 0.95 * pen)).join(''), style: 'edge' },
    { key: 'facet-rim', d: swell([...form.rim, form.rim[0], form.rim[1]], () => (figure ? 1.7 : 2.65) * pen), style: 'edge' },
  ];
}

/** The foot of the robe, in thousandths of the standing figure's height. */
export function ore(height: number, pen: number): Mark[] {
  const scale = height / 1000;
  const points = (line: Pt[]): Pt[] => line.map(([x, up]) => [x * scale, -up * scale]);
  const ridge = points([
    [-132, 246], [-111, 224], [-113, 210], [-89, 186], [-55, 202], [-48, 193],
    [-21, 241], [-7, 246], [2, 278], [23, 235], [22, 221], [43, 180],
    [77, 204], [83, 193], [109, 229], [131, 217],
  ]);
  const foot = points([
    [139, 195], [148, 192], [141, 161], [162, 141], [160, 126], [184, 108],
    [174, 81], [181, 76], [174, 53], [195, 31], [190, 8], [152, -2],
    [120, 2], [96, -9], [47, -6], [28, -16], [-19, -11], [-36, -15],
    [-83, 1], [-134, -5], [-187, 9], [-199, 27], [-175, 51], [-181, 73],
    [-164, 107], [-168, 127], [-145, 142], [-151, 175], [-134, 198],
  ]);
  /* Chip the long edges between planes, keeping the points where they meet. */
  const broken = (line: Pt[], seed: number): Pt[] => {
    const out = [line[0]];
    for (let i = 1; i < line.length; i += 1) {
      const a = line[i - 1];
      const b = line[i];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 23 * scale) {
        const chip = (t: number, offset: number): Pt => {
          const p = mix(a, b, t);
          return [p[0] + offset * (a[1] - b[1]), p[1] + offset * (b[0] - a[0])];
        };
        const t = 0.26 + 0.36 * scatter(i, seed);
        out.push(chip(t, 0.12 * scatter(i, seed + 1)), chip(t + 0.14, -0.1 * scatter(i, seed + 2)));
      }
      out.push(b);
    }
    return out;
  };
  const outline = broken([...ridge, ...foot, ridge[0]], 81);
  const gap = clamp(height / 190, 1.55, 2.65);
  const plane = (shape: Pt[], angle: number, density = 1) =>
    hatch(points(shape), angle, gap * density, { loose: 0.29, salt: angle });
  const hatching = [
    plane([[-132, 246], [-121, 184], [-138, 139], [-151, 175], [-134, 198]], -61),
    plane([[-111, 206], [-89, 186], [-96, 165], [-74, 140], [-94, 117], [-113, 138]], 64, 1.3),
    plane([[-89, 186], [-55, 202], [-48, 193], [-66, 169], [-73, 145]], -48, 0.8),
    plane([[-52, 176], [-21, 241], [2, 269], [-8, 204], [-31, 172], [-42, 129]], -64),
    plane([[2, 278], [23, 235], [22, 221], [43, 180], [21, 157], [2, 193], [10, 221]], 66, 1.55),
    plane([[43, 180], [77, 204], [83, 193], [109, 229], [79, 158], [41, 128], [12, 107]], -35, 0.82),
    plane([[109, 229], [131, 217], [139, 195], [148, 192], [141, 161], [121, 118], [98, 157]], 64, 1.28),
    plane([[-168, 127], [-125, 105], [-130, 86], [-99, 68], [-136, 47], [-181, 73], [-164, 107]], 53, 0.9),
    plane([[-175, 51], [-138, 37], [-126, 3], [-187, 9], [-199, 27]], -19),
    plane([[-94, 117], [-74, 140], [-59, 125], [-42, 129], [-52, 92], [-112, 45]], -49, 1.36),
    plane([[-112, 45], [-52, 92], [-33, 48], [-83, 1], [-100, 13]], 62, 0.84),
    plane([[-6, 143], [19, 105], [3, 72], [15, 49], [-28, 26], [-52, 92]], 72, 1.42),
    plane([[19, 105], [62, 126], [49, 87], [61, 66], [13, 11], [3, 72]], -55, 0.9),
    plane([[98, 157], [121, 118], [112, 79], [71, 61], [49, 87], [62, 126]], -68, 1.27),
    plane([[162, 141], [160, 126], [184, 108], [174, 81], [132, 43], [112, 79]], -35, 0.79),
    plane([[174, 53], [195, 31], [190, 8], [152, -2], [120, 2], [83, 29]], 61),
    plane([[-83, 1], [-28, 26], [15, 49], [61, 66], [83, 29], [96, -9], [47, -6], [28, -16], [-19, -11], [-36, -15]], -26),
  ];
  const breaks: Pt[][] = [
    [[-131, 237], [-121, 184], [-138, 139], [-168, 127], [-125, 105], [-130, 86], [-99, 68]],
    [[-89, 186], [-96, 165], [-74, 140], [-94, 117], [-125, 105]],
    [[-74, 140], [-59, 125], [-42, 129], [-31, 172], [-8, 204], [2, 278]],
    [[2, 278], [10, 221], [2, 193], [21, 157], [-6, 143], [-14, 120], [-52, 92], [-112, 45], [-126, 3]],
    [[43, 180], [21, 157], [19, 105], [3, 72], [15, 49], [-28, 26], [-83, 1]],
    [[109, 229], [79, 158], [41, 128], [19, 105], [62, 126], [98, 157], [107, 181]],
    [[141, 161], [121, 118], [112, 79], [71, 61], [49, 87], [62, 126]],
    [[174, 81], [132, 43], [112, 79]], [[174, 53], [83, 29], [61, 66], [13, 11], [28, -16]],
    [[-181, 73], [-136, 47], [-112, 45]], [[-52, 92], [-33, 48], [-28, 26]],
  ];
  const grains: Pt[] = [[-123, 163], [-97, 89], [-81, 85], [-76, 97], [-24, 164], [35, 84], [46, 97], [102, 122], [120, 142], [133, 27]];
  const flecks = grains.map(([x, y], i) => {
    const r = Math.max(2.8 + 4.6 * scatter(i, 91), 0.85 / scale);
    const slope = scatter(i, 92);
    return pathOf(points([[x - r, y - r * slope], [x - 0.7 * r, y + 0.35 * r], [x + 0.45 * r, y + r], [x + r, y + 0.1 * r], [x + 0.2 * r, y - 0.7 * r]]), true);
  });
  return [
    { key: 'rock', d: pathOf(outline, true), style: 'cover' },
    { key: 'strata', d: hatching.join(''), style: 'hatch' },
    { key: 'fractures', d: breaks.map((line, i) => swell(broken(points(line), 100 + i), belly(0.4 * pen, 1.25 * pen))).join(''), style: 'edge' },
    { key: 'rough-edge', d: swell(outline, (t) => pen * (1.5 + 0.5 * Math.sin(t * 37))), style: 'edge' },
    { key: 'grains', d: flecks.join(''), style: 'solid' },
  ];
}

export const insideAny = (shapes: readonly (readonly Pt[])[], x: number, y: number): boolean => shapes.some((shape) => inside(shape, x, y));

/** The line on which a cord hangs between a hand and the thing it carries. */
export function cordLine(from: Pt, to: Pt, unit: number): Pt[] {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const slack = clamp((unit * 0.42 - long) / (unit * 0.42)) * unit * 0.03;
  const upward = smooth(unit * 0.05, -unit * 0.12, to[1] - from[1]) * unit * 0.05;
  const line: Pt[] = [
    from,
    [lerp(from[0], to[0], 0.3) + upward, lerp(from[1], to[1], 0.42) + slack],
    [lerp(from[0], to[0], 0.78) + upward * 1.4, lerp(from[1], to[1], 0.8) + slack],
    to,
  ];
  return even(curve(line, 8), 24);
}
