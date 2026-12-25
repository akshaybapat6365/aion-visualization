/*
 * The jellyfish as a body in space. Its bell is half a globe: every point has
 * a distance from the crown (0 at the crown, 90 at the rim, in degrees) and a
 * direction around the axis. Seen from the side it is a jellyfish, seen from
 * exactly above it is the northern half of the Earth with the crown as Pole.
 */

import { COASTS, RIVERS, mapRadius, seaLines } from './coast';
import type { Coast, SeaLine } from './coast';
import { BLACK, DEG, GOLD, GRAY, INK, SOFT, TAU, chance, clamp, curve, mix, smooth } from './ink';
import type { Dot, Line, Pen } from './ink';

/** Height of the bell, measured in radii of its rim. */
export const BELL_HEIGHT = 0.8;
/** How far above the rim the visitor's eye stands in the view from the side. */
export const SIDE_ELEVATION = 15 * DEG;
const EYE_DISTANCE = 6.5;
const RIBS = 64;
const LAPPETS = 32;

export interface Eye {
  /** Center of the rim on the screen, and the radius of the rim in pixels. */
  x: number;
  y: number;
  r: number;
  /** 0 from the side, 1 from exactly above. */
  turn: number;
  cosE: number;
  sinE: number;
  cosLean: number;
  sinLean: number;
  spin: number;
}

export function elevation(turn: number): number {
  return SIDE_ELEVATION + (Math.PI / 2 - SIDE_ELEVATION) * clamp(turn);
}

export function eyeAt(x: number, y: number, r: number, turn: number): Eye {
  const e = elevation(turn);
  const upright = 1 - smooth(0, 0.9, turn);
  const lean = -9 * DEG * upright;
  return {
    x,
    y,
    r,
    turn,
    cosE: turn >= 1 ? 0 : Math.cos(e),
    sinE: turn >= 1 ? 1 : Math.sin(e),
    cosLean: Math.cos(lean),
    sinLean: Math.sin(lean),
    spin: -34 * DEG * upright,
  };
}

/** Screen place of a point in space. Y runs along the axis to the crown, Z towards the visitor at the side view. */
export function project(eye: Eye, X: number, Y: number, Z: number): [x: number, y: number] {
  const up = Y * eye.cosE - Z * eye.sinE;
  const near = Y * eye.sinE + Z * eye.cosE;
  const scale = (eye.r * EYE_DISTANCE) / (EYE_DISTANCE - near);
  return [eye.x + (X * eye.cosLean + up * eye.sinLean) * scale, eye.y - (up * eye.cosLean - X * eye.sinLean) * scale];
}

const bellHeight = (radius: number): number => BELL_HEIGHT * Math.pow(Math.max(0, 1 - Math.pow(radius, 2.3)), 1 / 2.3);

/** A point of the bell: degrees from the crown and direction around the axis (0 is the front, 90 is right). */
export function onBell(eye: Eye, fromCrown: number, direction: number, breath = 0, inset = 0): [number, number, number] {
  const radius = Math.sin(fromCrown * DEG) * (1 - inset);
  const height = (bellHeight(Math.sin(fromCrown * DEG)) - inset * 0.7) * (1 + 0.06 * breath);
  const wide = radius * (1 - 0.07 * breath * radius * radius);
  const angle = direction * DEG + eye.spin;
  const X = wide * Math.sin(angle);
  const Z = wide * Math.cos(angle);
  const [x, y] = project(eye, X, height, Z);
  /* the slope of the bell decides whether its outer side faces the visitor */
  const step = 0.004;
  const slope = (bellHeight(Math.min(1, radius + step)) - bellHeight(Math.max(0, radius - step))) / (2 * step);
  const facing = eye.sinE - slope * Math.cos(angle) * eye.cosE;
  return [x, y, facing];
}

/** Screen place of the crown, the point by which the visitor turns the jellyfish. */
export function crownOf(eye: Eye): [number, number] {
  return project(eye, 0, BELL_HEIGHT, 0);
}

/** Splits a curve on the bell into the parts on the near side and the parts seen through the body. */
function onBothSides(eye: Eye, parts: number, breath: number, at: (t: number) => readonly [number, number], near: Line[], far: Line[] | null): void {
  let run: Line = [];
  let front = true;
  const close = (): void => {
    if (run.length >= 4) (front ? near : far)?.push(run);
  };
  for (let i = 0; i <= parts; i += 1) {
    const [fromCrown, direction] = at(i / parts);
    const [x, y, facing] = onBell(eye, fromCrown, direction, breath);
    const now = facing >= 0;
    if (i === 0) front = now;
    run.push(x, y);
    if (now !== front) {
      close();
      run = [x, y];
      front = now;
    }
  }
  close();
}

export interface Look {
  /** Seconds, for the slow breathing and the drifting arms. */
  time: number;
  /** Fewer, wider spaced lines for a small picture. */
  small: boolean;
  /** Factor for the width of lines. */
  weight: number;
  /** 0 when the arms hang free, 1 when they are drawn up under the bell. */
  gather: number;
}

/** How far the map is drawn, in degrees from the crown. */
export const mapReach = (turn: number): number => 96 * smooth(0.3, 0.97, turn);
/** How far the gold has run through the four strong canals, in degrees from the crown. */
export const goldReach = (turn: number): number => 92 * smooth(0.05, 0.8, turn);

const breathing = (look: Look, eye: Eye): number => (0.5 - 0.5 * Math.cos(look.time * 1.15)) * (1 - smooth(0.3, 0.9, eye.turn));

/* ---------- what hangs below the bell ---------- */

interface Thread {
  direction: number;
  length: number;
  phase: number;
  wave: number;
}

const THREADS: readonly Thread[] = (() => {
  const next = chance(7);
  return Array.from({ length: 48 }, (_, index) => ({
    direction: (index + 0.5) * (360 / 48),
    length: 1.25 + 1.15 * next(),
    phase: next() * TAU,
    wave: 0.05 + 0.07 * next(),
  }));
})();

/** The current that carries everything below the bell to one side. */
const drift = (depth: number): number => 0.34 * Math.pow(depth, 1.7);

function drawThreads(pen: Pen, eye: Eye, look: Look, front: boolean): void {
  const breath = breathing(look, eye);
  const drawnIn = (1 - 0.8 * smooth(0.25, 0.95, eye.turn)) * (1 - 0.82 * look.gather);
  THREADS.forEach((thread, index) => {
    if (look.small && index % 2) return;
    const angle = thread.direction * DEG + eye.spin;
    if (Math.cos(angle) >= 0 !== front) return;
    const line: Line = [];
    const parts = 22;
    for (let i = 0; i <= parts; i += 1) {
      const t = i / parts;
      const down = t * thread.length * drawnIn;
      const sway = thread.wave * Math.sin(5.2 * t + thread.phase - look.time * 0.9) * Math.min(1, t * 3);
      const radius = (0.985 - 0.06 * breath) * (1 - 0.34 * smooth(0, 1, t)) + sway * 0.4;
      line.push(...project(eye, Math.sin(angle) * radius + sway + drift(down) * drawnIn, -0.1 - down, Math.cos(angle) * radius));
    }
    pen.line(line, (front ? 1.15 : 0.8) * look.weight, front ? INK : GRAY, front ? 0.85 : 0.6, 'out');
  });
}

/** Four frilled arms that hang from the mouth in the middle of the bell. */
function drawArms(pen: Pen, eye: Eye, look: Look): void {
  const breath = breathing(look, eye);
  const drawnIn = (1 - 0.72 * smooth(0.25, 0.95, eye.turn)) * (1 - 0.74 * look.gather);
  const arms = [0, 1, 2, 3].map((index) => ({ angle: (45 + 90 * index) * DEG + eye.spin + 0.35, index }));
  arms.sort((a, b) => Math.cos(a.angle) - Math.cos(b.angle));
  const parts = look.small ? 54 : 84;
  for (const { angle, index } of arms) {
    const front = Math.cos(angle) > 0;
    const length = (front ? 1.62 : 1.95) + 0.14 * Math.sin(index * 2.1);
    const spine: Line = [];
    for (let i = 0; i <= parts; i += 1) {
      const t = i / parts;
      const down = t * length * drawnIn;
      const radius = 0.1 + 0.3 * Math.sin(Math.PI * Math.min(1, t * 1.15)) * (1 - 0.4 * t) - 0.03 * breath;
      const sway = 0.1 * Math.sin(4.4 * t + index * 1.7 - look.time * 0.8) * Math.min(1, t * 2.2);
      spine.push(...project(eye, Math.sin(angle) * radius + sway + drift(down) * drawnIn, 0.16 - down * (1 + 0.04 * breath), Math.cos(angle) * radius));
    }
    const left: Line = [];
    const right: Line = [];
    const pleats: Line[] = [];
    const waves = 13;
    for (let i = 0; i <= parts; i += 1) {
      const t = i / parts;
      const p = Math.max(0, i - 2);
      const n = Math.min(parts, i + 2);
      const dx = spine[2 * n] - spine[2 * p];
      const dy = spine[2 * n + 1] - spine[2 * p + 1];
      const size = Math.hypot(dx, dy) || 1;
      const nx = -dy / size;
      const ny = dx / size;
      const wide = eye.r * 0.105 * (0.3 + 0.95 * Math.sin(Math.PI * Math.pow(t, 0.55))) * (1 - 0.35 * t);
      const ripple = (shift: number): number => 0.62 + 0.62 * Math.abs(Math.sin(waves * Math.PI * Math.pow(t, 0.9) + shift));
      const x = spine[2 * i];
      const y = spine[2 * i + 1];
      const a = wide * ripple(index);
      const b = wide * ripple(index + 1.2);
      left.push(x + nx * a, y + ny * a);
      right.push(x - nx * b, y - ny * b);
      if (i > 2 && i < parts - 2 && i % (look.small ? 4 : 2) === 0) {
        const back = Math.max(0, i - 4);
        const sx = spine[2 * back];
        const sy = spine[2 * back + 1];
        pleats.push([sx + nx * a * 0.12, sy + ny * a * 0.12, mix(sx, x, 0.7) + nx * a * 0.45, mix(sy, y, 0.7) + ny * a * 0.45, x + nx * a * 0.94, y + ny * a * 0.94]);
        pleats.push([sx - nx * b * 0.12, sy - ny * b * 0.12, mix(sx, x, 0.7) - nx * b * 0.45, mix(sy, y, 0.7) - ny * b * 0.45, x - nx * b * 0.94, y - ny * b * 0.94]);
      }
    }
    const outline = [...left];
    for (let i = right.length - 2; i >= 0; i -= 2) outline.push(right[i], right[i + 1]);
    const ink = front ? INK : GRAY;
    pen.area(outline, BLACK, 0.92);
    for (const pleat of pleats) pen.line(pleat, 0.62 * look.weight, ink, front ? 0.62 : 0.5, 'in');
    pen.line(left, 1.15 * look.weight, ink, 0.95, 'none');
    pen.line(right, 1.15 * look.weight, ink, 0.95, 'none');
    pen.line(spine, 1.3 * look.weight, ink, 0.8, 'out');
  }
}

/* ---------- the bell ---------- */

function drawLappets(pen: Pen, eye: Eye, look: Look, front: boolean): void {
  const breath = breathing(look, eye);
  const half = (0.47 * TAU) / LAPPETS;
  const spread = smooth(0.2, 0.8, eye.turn);
  for (let index = 0; index < LAPPETS; index += 1) {
    const middle = (index + 0.5) * (TAU / LAPPETS) + eye.spin;
    if (Math.cos(middle) >= 0 !== front) continue;
    const place = (q: number, drop: number): [number, number] => {
      const depth = drop * (1 - spread);
      const radius = (1 - 0.07 * breath) * (1 + 0.035 * Math.sin(Math.PI * Math.min(1, depth * 5)) - 0.55 * depth * (0.5 + breath) + 0.48 * drop * spread);
      return project(eye, Math.sin(middle + q * half) * radius, -depth, Math.cos(middle + q * half) * radius);
    };
    const edge: Line = [];
    for (let i = 0; i <= 12; i += 1) {
      const q = -1 + i / 6;
      edge.push(...place(q * (1 - 0.12 * (1 - q * q)), 0.175 * Math.pow(1 - Math.pow(Math.abs(q), 3), 0.6)));
    }
    pen.area(edge, BLACK, front ? 0.9 : 0.5);
    const shade = front ? 0.55 + 0.45 * smooth(-0.6, 0.9, Math.sin(middle)) : 0.45;
    const ink = front || spread > 0.5 ? INK : GRAY;
    pen.line(edge, mix(front ? 1.25 : 0.8, 1.5, spread) * look.weight, ink, mix(0.55 + 0.45 * shade, 1, spread), 'none');
    if (!front && spread === 0) continue;
    for (const q of look.small ? [0] : [-0.45, 0, 0.45]) {
      pen.line([...place(q, 0.005), ...place(q * 0.98, 0.06), ...place(q * 0.94, q === 0 ? 0.13 : 0.1)], mix(0.7, 1.2, spread) * look.weight, INK, mix(0.7 * shade, 0.88, spread), 'out');
    }
  }
}

/** Outline of the bell above its rim: the points at which its surface turns away from the visitor. */
function silhouette(eye: Eye, breath: number): Line {
  const line: Line = [];
  if (eye.cosE < 0.02) return line;
  const spin = eye.spin / DEG;
  const steep = eye.sinE / eye.cosE;
  for (let direction = 90; direction <= 270; direction += 4) {
    const cos = Math.cos(direction * DEG);
    let low = 0;
    let high = 90;
    for (let round = 0; round < 16; round += 1) {
      const middle = (low + high) / 2;
      const radius = Math.sin(middle * DEG);
      const slope = (bellHeight(Math.min(1, radius + 0.003)) - bellHeight(Math.max(0, radius - 0.003))) / 0.006;
      if (slope * cos > steep) high = middle;
      else low = middle;
    }
    const [x, y] = onBell(eye, high, direction - spin, breath);
    line.push(x, y);
  }
  return line;
}

export function rimLine(eye: Eye, radius: number, from = 0, to = 360, breath = 0): Line {
  const line: Line = [];
  const parts = Math.max(4, Math.round(Math.abs(to - from) / 4));
  const wide = radius * (1 - 0.07 * breath);
  for (let i = 0; i <= parts; i += 1) {
    const angle = mix(from, to, i / parts) * DEG + eye.spin;
    line.push(...project(eye, Math.sin(angle) * wide, 0, Math.cos(angle) * wide));
  }
  return line;
}

/** Degrees from the crown at which a latitude of the map lies on the bell. */
const onMap = (lat: number): number => Math.asin(clamp(mapRadius(lat))) / DEG;

type Shore = readonly (readonly [fromCrown: number, direction: number])[];

/** A line of the map as a smooth curve on the bell. */
function onGlobe(coast: Coast): Shore {
  const flat: Dot[] = [];
  for (let i = 0; i < coast.length; i += 2) {
    const radius = mapRadius(coast[i + 1]);
    flat.push([radius * Math.sin(coast[i] * DEG), radius * Math.cos(coast[i] * DEG)]);
  }
  const line = curve(flat, 4);
  const shore: [number, number][] = [];
  for (let i = 0; i < line.length; i += 2) {
    shore.push([Math.asin(clamp(Math.hypot(line[i], line[i + 1]))) / DEG, Math.atan2(line[i], line[i + 1]) / DEG]);
  }
  return shore;
}

let shores: readonly Shore[] | null = null;
let rivers: readonly Shore[] | null = null;

const seaCache = new Map<number, SeaLine[]>();
function seaFor(rows: number): SeaLine[] {
  let lines = seaCache.get(rows);
  if (!lines) {
    lines = seaLines(rows);
    seaCache.set(rows, lines);
  }
  return lines;
}

/** The map, drawn on the bell itself from the Pole outwards: the sea in fine circles, then the coasts. */
function drawMap(pen: Pen, eye: Eye, look: Look): void {
  const reach = mapReach(eye.turn);
  if (reach < 4) return;
  let run: Line = [];
  const close = (width: number, ink: string, alpha: number): void => {
    if (run.length >= 4) pen.line(run, width, ink, alpha, 'none');
    run = [];
  };
  for (const { lat, from, to } of seaFor(look.small ? 26 : 46)) {
    const fromCrown = onMap(lat);
    if (fromCrown > reach) continue;
    if (fromCrown < 6) continue;
    const parts = Math.max(1, Math.ceil((to - from) / Math.min(15, 5 / Math.sin(fromCrown * DEG))));
    for (let i = 0; i <= parts; i += 1) {
      const [x, y, facing] = onBell(eye, fromCrown, mix(from, to, i / parts));
      if (facing > 0.02) run.push(x, y);
      else close(0.6 * look.weight, GRAY, 0.72);
    }
    close(0.6 * look.weight, GRAY, 0.72);
  }
  shores ??= COASTS.map(onGlobe);
  rivers ??= RIVERS.map(onGlobe);
  const trail = (shore: Shore, width: number, ink: string, alpha: number): void => {
    for (const [fromCrown, direction] of shore) {
      const [x, y, facing] = onBell(eye, fromCrown, direction);
      if (fromCrown <= reach && facing > 0.02) run.push(x, y);
      else close(width, ink, alpha);
    }
    close(width, ink, alpha);
  };
  if (!look.small) for (const river of rivers) trail(river, 0.8 * look.weight, SOFT, 0.8);
  for (const shore of shores) trail(shore, 1.3 * look.weight, SOFT, 0.78);
}

/** Draws the whole creature. What lies behind comes first. */
export function drawCreature(pen: Pen, eye: Eye, look: Look): void {
  const { weight, small } = look;
  const { turn } = eye;
  const breath = breathing(look, eye);
  const asGlobe = smooth(0.35, 0.95, turn);

  drawThreads(pen, eye, look, false);
  drawLappets(pen, eye, look, false);
  drawArms(pen, eye, look);
  drawThreads(pen, eye, look, true);
  drawLappets(pen, eye, look, true);

  /* the body: half clear from the side, closed like a globe from above */
  const back = silhouette(eye, breath);
  const body = [...back, ...rimLine(eye, 1, -90 - eye.spin / DEG, 90 - eye.spin / DEG, breath)];
  const disc = eye.cosE < 0.05 || back.length < 8 ? rimLine(eye, 1, 0, 360, breath) : body;
  pen.area(disc, BLACK, mix(0.62, 1, smooth(0.35, 0.8, turn)));
  if (turn > 0.35) pen.area(rimLine(eye, 1, 0, 360), BLACK, smooth(0.35, 0.8, turn));

  /* ribs: long from the side, short ticks along the rim from above */
  const near: Line[] = [];
  const far: Line[] = [];
  const count = small ? RIBS / 2 : RIBS;
  for (let index = 0; index < count; index += 1) {
    const direction = (index * 360) / count;
    if (direction % 45 === 0) continue;
    const order = index % 4 === 2 ? 0 : index % 2 === 0 ? 1 : 2;
    const start = mix([20, 34, 52][order], 85, smooth(0.15, 0.85, turn));
    onBothSides(eye, 12, breath, (t) => [mix(start, 90, t), direction], near, far);
  }
  for (const line of far) pen.line(line, 0.6 * weight, GRAY, 0.5 * (1 - asGlobe), 'in');
  for (const line of near) {
    const side = (line[line.length - 2] - eye.x) / eye.r;
    pen.line(line, mix(0.7, 1.2, smooth(-0.9, 0.95, side)) * weight, INK, mix(0.55, 0.95, smooth(-0.8, 0.9, side)), 'in');
  }

  /* level strokes that model the shadow side */
  const spin = eye.spin / DEG;
  if (asGlobe < 0.98) {
    const next = chance(21);
    for (let fromCrown = 24; fromCrown < 89; fromCrown += small ? 5 : 2.6) {
      const right = 108 - spin;
      const span = (46 + 30 * next()) * (1 - asGlobe) * mix(0.75, 1.15, fromCrown / 90);
      const shadow: Line[] = [];
      onBothSides(eye, 10, breath, (t) => [fromCrown, right - t * span], shadow, null);
      for (const line of shadow) pen.line(line, 0.9 * weight, INK, 0.66, 'out');
      const light: Line[] = [];
      const short = (10 + 12 * next()) * (1 - asGlobe);
      onBothSides(eye, 5, breath, (t) => [fromCrown, -108 - spin + t * short * 1.6], light, null);
      for (const line of light) pen.line(line, 0.5 * weight, GRAY, 0.55, 'out');
    }
  }

  drawMap(pen, eye, look);

  /* Leave a clear horseshoe between each pair of canals as the map comes through. */
  const closed = smooth(0.3, 0.9, turn);
  for (let quarter = 0; quarter < 4; quarter += 1) {
    const middle = 45 + quarter * 90;
    for (const inner of small ? [1] : [1, 0.72]) {
      const line: Line = [];
      for (let i = 0; i <= 18; i += 1) {
        const a = mix(-140, 140, i / 18) * DEG;
        const wide = mix(12, 7, closed) * inner;
        const far0 = mix(27, 15.2, closed) + Math.cos(a) * wide;
        const [x, y] = onBell(eye, far0, middle + (Math.sin(a) * wide) / Math.sin(Math.max(6, far0) * DEG), breath, 0.1 * (1 - closed));
        line.push(x, y);
      }
      if (inner === 1 && closed > 0) {
        pen.area(line, BLACK, 0.86 * closed);
        pen.line(line, 6 * weight, BLACK, closed, 'none');
      }
      pen.line(line, (inner === 1 ? mix(1.2, 2, closed) : mix(0.7, 1, closed)) * weight, INK, 0.85 + closed * 0.15, 'none');
    }
  }

  /* eight canals: four strong double ones and four fine ones, all with branches towards the rim */
  const gold = goldReach(turn);
  for (let index = 0; index < 8; index += 1) {
    const direction = index * 45;
    const strong = index % 2 === 0;
    const start = strong ? 5 : mix(12, 24, closed);
    const branches: Line[] = [];
    const lift = mix(0, 28, asGlobe);
    for (const side of [-1, 1]) {
      onBothSides(eye, 10, breath, (t) => [mix(50 + lift, 90, t), direction + side * 9.5 * Math.pow(t, 0.7)], branches, null);
      if (!small) onBothSides(eye, 8, breath, (t) => [mix(68 + lift * 0.6, 90, t), direction + side * (7.4 * Math.pow(t, 0.7) + 5.6)], branches, null);
    }
    for (const line of branches) pen.line(line, 0.8 * weight, INK, 0.75, 'none');
    if (!strong) {
      const lines: Line[] = [];
      const behind: Line[] = [];
      onBothSides(eye, 18, breath, (t) => [mix(start, 90, t), direction], lines, behind);
      for (const line of behind) pen.line(line, 0.7 * weight, GRAY, 0.5 * (1 - asGlobe), 'none');
      for (const line of lines) pen.line(line, 1.15 * weight, INK, mix(0.9, 0.5, closed), 'none');
      continue;
    }
    const edges: Line[] = [];
    const behind: Line[] = [];
    /* The two walls bend and narrow together but still meet the rim on the meridian. */
    const wall = (arc: number, side: number): Dot => {
      const phase = arc * DEG;
      const bend = asGlobe * Math.sin(phase * 2) ** 2 * (0.85 * Math.sin(phase * 7 + index) + 0.3 * Math.sin(phase * 16));
      const width = 1.15 + asGlobe * (0.36 + 0.23 * Math.cos(phase * 11 + index));
      return [arc, direction + (bend + side * width) / Math.max(0.12, Math.sin(phase))];
    };
    for (const side of [-1, 1]) {
      onBothSides(eye, asGlobe ? 40 : 20, breath, (t) => wall(mix(start, 90, t), side), edges, behind);
    }
    for (const line of behind) pen.line(line, 0.7 * weight, GRAY, 0.55 * (1 - asGlobe), 'none');
    if (edges.length === 2) {
      const tube = [...edges[0]];
      for (let i = edges[1].length - 2; i >= 0; i -= 2) tube.push(edges[1][i], edges[1][i + 1]);
      pen.area(tube, BLACK, 0.9);
    }
    for (const line of edges) pen.line(line, 1.2 * weight, INK, 0.95, 'none');
    if (gold > start) {
      const end = Math.min(90, gold);
      const run: Line[] = [];
      onBothSides(eye, 40, breath, (t) => wall(mix(start, end, t), -1), run, null);
      for (const line of run) pen.line(line, 2 * weight, GOLD, 1, 'none');
      const count = small ? 17 : 31;
      for (let i = 1; i < count; i += 1) {
        const arc = Math.asin((i + 0.65) / count) / DEG;
        if (arc < start || arc > end) continue;
        const [x1, y1, facing] = onBell(eye, ...wall(arc, -1), breath);
        const [x2, y2] = onBell(eye, ...wall(arc + 0.55 * Math.sin(i), 1), breath);
        if (facing > 0) pen.line([x1, y1, x2, y2], 0.95 * weight, GOLD, 0.9, 'none');
      }
    }
  }

  /* outline: heavy on the shadow side, thin towards the light */
  const lightToShadow = (x: number): number => mix(0.9, 2.3, smooth(-0.9, 0.95, (x - eye.x) / eye.r)) * weight;
  if (back.length > 6) pen.brush(back, (t) => lightToShadow(back[2 * Math.round(t * (back.length / 2 - 1))]), INK, 0.98);
  const rim = rimLine(eye, 1, -90 - spin, 90 - spin, breath);
  pen.brush(rim, (t) => lightToShadow(rim[2 * Math.round(t * (rim.length / 2 - 1))]), INK, 0.98);
  pen.line(rimLine(eye, 1, 90 - spin, 270 - spin, breath), mix(0.8, 1.5, asGlobe) * weight, asGlobe > 0.5 ? INK : GRAY, mix(0.6, 0.98, asGlobe), 'none');
  if (asGlobe < 0.9) pen.line(rimLine(eye, 0.965, -88 - spin, 88 - spin, breath), 0.7 * weight, SOFT, 0.7 * (1 - asGlobe), 'none');
}

/** The ring of the horizon around the globe, divided like the ring of an engraved globe. It is drawn as the turn goes on. */
export function drawHorizon(pen: Pen, eye: Eye, look: Look, part: number): void {
  if (part <= 0) return;
  const span = 45 * part;
  for (let quarter = 0; quarter < 4; quarter += 1) {
    const middle = quarter * 90;
    pen.line(rimLine(eye, 1.1, middle - span, middle + span), 0.8 * look.weight, GOLD, 0.95, 'none');
    pen.line(rimLine(eye, 1.135, middle - span, middle + span), 1.5 * look.weight, GOLD, 1, 'none');
    for (let step = look.small ? 7.5 : 5; step <= span + 0.01; step += look.small ? 7.5 : 5) {
      for (const side of step < 45 ? [-1, 1] : [1]) {
        const angle = (middle + side * step) * DEG + eye.spin;
        const long = Math.round(step) % 15 === 0;
        const inner = long ? 1.1 : 1.115;
        pen.line(
          [
            ...project(eye, Math.sin(angle) * inner, 0, Math.cos(angle) * inner),
            ...project(eye, Math.sin(angle) * 1.135, 0, Math.cos(angle) * 1.135),
          ],
          (long ? 1.1 : 0.7) * look.weight,
          GOLD,
          0.95,
          'none',
        );
      }
    }
  }
}

/** Distance from the center of the rim to the outline of the bell in a direction of the screen, in radii. 0 is right, 90 is up. */
export function outlineAt(angle: number): number {
  const up = Math.sin(angle);
  const high = up > 0 ? BELL_HEIGHT * 1.02 : 0.42;
  return 1 / Math.sqrt(Math.cos(angle) ** 2 + (up / high) ** 2);
}
