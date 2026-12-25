/* Signs that come out of the doors, the dragon of the North with its smoke, and the small crowns. */

import { dot } from './clockwork';
import { Body, Plate, TAU, clamp, curve, ellipse, lerp, profile, smooth } from './engrave';
import type { Pt } from './engrave';
import { fin, scales } from './fish';
import { crown } from './people';

const mirrored = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [-x, y] as Pt);

/** A foot of three steps on which a sign stands; y = 0 is the floor. */
function stand(plate: Plate, s: number, weight: number, wide = 0.26): void {
  for (const [y0, y1, k] of [[0, -0.045, 1], [-0.045, -0.085, 0.76], [-0.085, -0.115, 0.5]] as const) {
    plate.form([[-wide * k * s, y0 * s], [wide * k * s, y0 * s], [wide * k * s, y1 * s], [-wide * k * s, y1 * s]], weight * 0.8, weight * 1.4);
  }
}

/** The religion of Mani: a disc of two powers, one half light with rays, one half dark. */
export function twoPowers(size: number, weight: number): Plate {
  const plate = new Plate();
  const s = size;
  const r = 0.285 * s;
  const c = -0.6 * s;
  const fine = s > 60;
  stand(plate, s, weight);
  const shaft: Pt[] = [[0.05, -0.11], [0.035, -0.2], [0.07, -0.25], [0.035, -0.32]].map(([x, y]) => [x * s, y * s] as Pt);
  plate.form([...shaft, ...mirrored(shaft).reverse()], weight * 0.8, weight * 1.4);
  const rays = fine ? 13 : 7;
  for (let ray = 0; ray < rays; ray += 1) {
    const a = Math.PI / 2 + ((ray + 0.5) / rays) * Math.PI;
    const long = ray % 2 ? 1.22 : 1.38;
    plate.cut([[Math.cos(a) * r * 1.08, c + Math.sin(a) * r * 1.08], [Math.cos(a) * r * long, c + Math.sin(a) * r * long]], (t) => weight * lerp(2.6, 0.8, t));
  }
  const disc = ellipse(0, c, r, r).slice(0, -1);
  plate.form(disc, weight * 1.2, weight * 2);
  const dark = [...ellipse(0, c, r, r, 0, -Math.PI / 2, Math.PI / 2, 22), [0, c - r] as Pt];
  plate.hatch(dark, 0.7, fine ? 2.5 : 2, weight * (fine ? 0.95 : 0.9), {});
  if (fine) plate.hatch(dark, -0.7, 3.6, weight * 0.6, { tone: (x) => (x / r) * 1.1 });
  plate.cut([[0, c - r], [0, c + r]], () => weight * 1.5);
  if (fine) for (const k of [0.45, 0.72]) plate.cut(ellipse(0, c, r * k, r * k, 0, Math.PI / 2, Math.PI * 1.5, 18), () => weight * 0.7);
  return plate;
}

/** Islam: the crescent on the top of a ribbed dome. */
export function crescent(size: number, weight: number): Plate {
  const plate = new Plate();
  const s = size;
  const fine = s > 60;
  const put = (points: readonly (readonly [number, number])[]): Pt[] => points.map(([x, y]) => [x * s, y * s] as Pt);
  plate.form(put([[-0.27, 0], [0.27, 0], [0.27, -0.13], [-0.27, -0.13]]), weight * 0.9, weight * 1.6);
  for (let bay = 0; bay < (fine ? 5 : 3); bay += 1) {
    const x = lerp(-0.21, 0.21, bay / (fine ? 4 : 2));
    plate.cut(curve(put([[x - 0.028, -0.005], [x - 0.028, -0.07], [x, -0.105], [x + 0.028, -0.07], [x + 0.028, -0.005]])), () => weight * 0.85);
  }
  const right = curve(put([[0.24, -0.13], [0.29, -0.2], [0.255, -0.3], [0.13, -0.4], [0.03, -0.46], [0, -0.52]]), false, 7);
  const dome = [...right, ...mirrored(right).reverse()];
  plate.cover(dome);
  const ribs = fine ? 4 : 2;
  for (let rib = -ribs; rib <= ribs; rib += 1) {
    const k = Math.sin((rib / (ribs + 0.8)) * (Math.PI / 2));
    plate.cut(right.map(([x, y]) => [x * k, y] as Pt), (t) => weight * (rib > 0 ? 1.1 : 0.7) * (1 - 0.6 * t), rib % 2 ? 'shade' : 'line');
  }
  plate.hatch(dome, 0.1, fine ? 2.8 : 2.4, weight * 0.55, { tone: (x) => (x / s) * 3.2 - 0.05 });
  plate.contour(dome, weight * 0.9, weight * 1.8);
  plate.cut(put([[0, -0.5], [0, -0.63]]), () => weight * 1.6);
  plate.cut(ellipse(0, -0.56 * s, 0.018 * s, 0.018 * s, 0, 0, TAU, 12), () => weight * 1.6);
  /* horns up, a little turned */
  const cy = -0.8 * s;
  const outer = ellipse(0, cy, 0.17 * s, 0.17 * s, -0.42, -0.42 * Math.PI + 0.36, 1.42 * Math.PI - 0.36, 34);
  const inner = ellipse(0.0 + 0.026 * s, cy - 0.058 * s, 0.13 * s, 0.13 * s, -0.42, -0.42 * Math.PI + 0.28, 1.42 * Math.PI - 0.28, 34);
  const horns = [...outer, ...[...inner].reverse()];
  plate.cover(horns);
  plate.hatch(horns, 0.5, 2.1, weight * 0.9, { tone: () => 0.9 });
  plate.contour(horns, weight * 1.1, weight * 1.9);
  return plate;
}

/** A church with two towers, broken down the middle; the halves lean apart. */
export function splitChurch(size: number, weight: number): Plate {
  const s = size;
  const fine = s > 60;
  const half = (way: number): Plate => {
    const plate = new Plate();
    const put = (points: readonly (readonly [number, number])[]): Pt[] => points.map(([x, y]) => [x * s * way, y * s] as Pt);
    /* nave with a broken edge */
    const jag: [number, number][] = way > 0 ? [[0.02, 0], [0.055, -0.1], [0.012, -0.2], [0.06, -0.3], [0.02, -0.4], [0.05, -0.5], [0.015, -0.62]] : [[0, 0], [-0.03, -0.1], [0.012, -0.2], [-0.035, -0.3], [0.005, -0.4], [-0.025, -0.5], [0.01, -0.62]];
    plate.form(put([...jag, [0.2, -0.42], [0.2, 0]]), weight * 0.9, weight * 1.5);
    plate.cut(put(jag), () => weight * 2.1);
    const door = curve(put([[0.14, 0], [0.14, -0.1], [0.09, -0.17], [0.045, -0.2]]));
    plate.cut(door, weight * 1.1);
    if (fine) plate.cut(curve(put([[0.12, 0], [0.12, -0.09], [0.08, -0.145], [0.045, -0.165]])), weight * 0.7);
    plate.cut(ellipse(0.02 * way * s, -0.345 * s, 0.085 * s, 0.085 * s, 0, way > 0 ? -Math.PI * 0.42 : Math.PI * 0.6, way > 0 ? Math.PI * 0.42 : Math.PI * 1.4, 18), () => weight * 1.2);
    if (fine) for (const a of [-0.8, 0, 0.8]) plate.cut([[0.05 * s * way, (-0.345 + Math.sin(a) * 0.03) * s], [(0.02 + Math.cos(a) * 0.085) * s * way, (-0.345 + Math.sin(a) * 0.085) * s]], () => weight * 0.8);
    /* tower */
    plate.form(put([[0.18, 0], [0.18, -0.6], [0.36, -0.6], [0.36, 0]]), weight * 0.9, weight * 1.7);
    plate.form(put([[0.165, -0.6], [0.27, -0.97], [0.375, -0.6]]), weight * 0.9, weight * 1.7);
    const shade: Pt[] = put([[way > 0 ? 0.27 : 0.19, 0], [way > 0 ? 0.27 : 0.19, -0.59], [way > 0 ? 0.355 : 0.23, -0.59], [way > 0 ? 0.355 : 0.23, 0]]);
    plate.hatch(shade, 0, fine ? 2.8 : 2.4, weight * 0.55, { tone: () => 0.7 });
    plate.hatch(put([[0.27, -0.94], [0.27, -0.61], [way > 0 ? 0.37 : 0.17, -0.61]]), way > 0 ? 1.25 : 1.85, 2.6, weight * 0.6, { tone: () => 0.7 });
    for (const [y, tall] of [[-0.5, 0.12], [-0.3, 0.1], [-0.1, 0.1]] as const) {
      const arch = curve(put([[0.24, y + tall * 0.5], [0.24, y - tall * 0.1], [0.27, y - tall * 0.5], [0.3, y - tall * 0.1], [0.3, y + tall * 0.5]]), false, 5);
      plate.cover(arch);
      plate.cut(arch, () => weight);
    }
    for (const y of [-0.4, -0.2]) plate.cut(put([[0.18, y], [0.36, y]]), () => weight * 0.9);
    plate.cut(put([[0.27, -0.97], [0.27, -1.04]]), () => weight * 1.2);
    plate.cut(put([[0.245, -1.015], [0.295, -1.015]]), () => weight * 1.2);
    return plate;
  };
  const plate = new Plate();
  for (const way of [-1, 1]) plate.add(half(way), way * 0.045 * s, 0, 1, 1, way * 0.085);
  return plate;
}

/** A small crown, centred on the middle of its band. */
export function smallCrown(wide: number, weight: number): Plate {
  const plate = new Plate();
  crown({ plate, s: wide / 0.93, weight }, (points) => points.map(([x, y]) => [(x * wide) / 0.93, (y * wide) / 0.93] as Pt), [0, 0.16], 1);
  return plate;
}

/* ---------- the dragon ---------- */

/**
 * The head of a dragon that looks to the right, on a neck that rises from
 * below. The measure is the length of the head; the origin lies at its cheek.
 */
export function dragonHead(size: number, weight: number, small: boolean): { plate: Plate; mouth: Pt } {
  const plate = new Plate();
  const s = size;
  const put = (points: readonly (readonly [number, number])[]): Pt[] => points.map(([x, y]) => [x * s, y * s] as Pt);
  /* neck with a comb of spines */
  const neck = new Body(put([[-0.02, 0.02], [-0.32, 0.0], [-0.6, 0.18], [-0.72, 0.5], [-0.62, 0.9], [-0.44, 1.3]]), profile([0.19, 0.2, 0.185, 0.19, 0.21, 0.24, 0.27].map((w) => w * s)), undefined, 80);
  for (let spike = 0; spike < 9; spike += 1) {
    const u = 0.14 + spike * 0.098;
    const long = 0.13 * s * (0.75 + 0.35 * Math.sin(spike * 1.3));
    const a = neck.at(u - 0.028, 0.97);
    const b = neck.at(u + 0.034, 0.97);
    const [nx, ny] = neck.normal(u + 0.07);
    const [mx, my] = neck.at(u + 0.075, 1);
    plate.form(curve([a, [lerp(a[0], mx + nx * long, 0.5) + nx * 2, lerp(a[1], my + ny * long, 0.5) + ny * 2], [mx + nx * long, my + ny * long], b], false, 5), weight * 0.8, weight * 1.5);
  }
  const outline = neck.outline(0, 1, 60);
  plate.cover(outline);
  scales(plate, neck, () => 0.1, 1, small ? 5.4 : 10, weight * 0.8);
  /* belly plates on the inner side */
  for (let row = 0; row < (small ? 16 : 26); row += 1) {
    const u = 0.16 + row * (small ? 0.054 : 0.033);
    if (u < 1) plate.cut([-1, -0.86, -0.72, -0.58].map((v) => neck.at(u + 0.012 * (1 + v), v)), () => weight * 1.1);
  }
  plate.cut(neck.edge(-0.58, 0.12, 1, 40), () => weight * 0.8);
  plate.rails(neck, 0.1, 1, weight * 0.9, weight * 1.9);
  /* far horn, frill behind the cheek, near horn */
  const horn = (points: readonly (readonly [number, number])[], wide: number): void => {
    const body = new Body(put(points), (u) => s * wide * (1 - u) ** 0.8 + 0.5, undefined, 40);
    plate.cover(body.outline(0, 1, 30));
    plate.round(body, small ? 3 : 4.4, weight * 0.9, { bulge: 0.7, lift: 0.3 });
    plate.contour(body.outline(0, 1, 30), weight * 0.8, weight * 1.7);
  };
  horn([[0.14, -0.2], [0.02, -0.42], [-0.18, -0.54], [-0.42, -0.52]], 0.05);
  fin(plate, put([[-0.02, -0.14], [-0.08, 0.06], [-0.02, 0.26]]), put([[-0.34, -0.3], [-0.46, -0.08], [-0.44, 0.16], [-0.26, 0.42]]), small ? 7 : 10, weight);
  /* tongue and lower jaw */
  const tongue = curve(put([[0.24, 0.2], [0.5, 0.2], [0.7, 0.13], [0.86, 0.2], [0.98, 0.15]]));
  const jaw = curve(put([[0.04, 0.2], [0.2, 0.2], [0.42, 0.28], [0.62, 0.33], [0.73, 0.29], [0.76, 0.37], [0.64, 0.46], [0.4, 0.45], [0.16, 0.4], [-0.04, 0.3]]), true, 7);
  for (let tooth = 0; tooth < 6; tooth += 1) {
    const x = 0.3 + tooth * 0.066;
    const y = lerp(0.245, 0.33, tooth / 5);
    plate.form(put([[x - 0.022, y + 0.02], [x + 0.012, y - 0.075 - (tooth === 5 ? 0.05 : 0)], [x + 0.03, y + 0.02]]), weight * 0.7, weight * 1.2);
  }
  plate.cover(jaw);
  plate.hatch(jaw, 0.2, small ? 2.3 : 2.9, weight * 0.65, { bend: 0.06, tone: (_, y) => 0.1 + (y / s - 0.24) * 4.2 });
  plate.contour(jaw, weight, weight * 2);
  for (const [x, y] of [[0.3, 0.45], [0.46, 0.47], [0.6, 0.46]] as const) plate.form(curve(put([[x - 0.035, y - 0.02], [x - 0.06, y + 0.11], [x + 0.035, y - 0.02]]), false, 5), weight * 0.7, weight * 1.3);
  plate.cut(tongue, (t) => weight * lerp(3.4, 1.1, t));
  plate.cut(curve(put([[0.84, 0.19], [0.92, 0.23], [0.99, 0.26]])), weight * 1.4);
  /* upper jaw, brow and snout */
  const skull = curve(put([[-0.1, 0.24], [-0.14, 0.02], [-0.08, -0.18], [0.08, -0.29], [0.24, -0.27], [0.36, -0.17], [0.52, -0.13], [0.64, -0.2], [0.76, -0.18], [0.85, -0.07], [0.82, 0.04], [0.7, 0.075], [0.54, 0.05], [0.38, 0.1], [0.24, 0.19], [0.08, 0.28]]), true, 7);
  for (let tooth = 0; tooth < 7; tooth += 1) {
    const x = 0.3 + tooth * 0.074;
    const y = lerp(0.13, 0.055, Math.min(1, tooth / 3));
    const long = tooth === 6 ? 0.17 : 0.085;
    plate.form(put([[x - 0.024, y - 0.02], [x + 0.004, y + long], [x + 0.028, y - 0.02]]), weight * 0.7, weight * 1.2);
  }
  plate.cover(skull);
  plate.hatch(skull, 0.42, small ? 2.2 : 2.8, weight * 0.65, {
    bend: -0.08,
    tone: (x, y) => 0.08 + clamp((y / s + 0.12) * 2.3) * 0.8 - clamp(1 - Math.hypot(x / s - 0.2, y / s + 0.1) / 0.13) * 1.2,
  });
  /* wrinkles of the snout, nostril */
  for (let fold = 0; fold < 5; fold += 1) {
    const x = 0.44 + fold * 0.05;
    plate.cut(curve(put([[x, -0.13 - Math.sin(fold) * 0.01], [x + 0.03, -0.06], [x + 0.005, 0.02]])), weight * 1.1);
  }
  plate.cut(curve(put([[0.7, -0.13], [0.76, -0.12], [0.77, -0.07], [0.72, -0.075]])), weight * 2.6);
  plate.contour(skull, weight, weight * 2.1);
  /* eye under a heavy brow */
  const eye = curve(put([[0.13, -0.1], [0.2, -0.15], [0.29, -0.12], [0.22, -0.065]]), true, 6);
  plate.form(eye, weight * 1.1, weight * 1.8);
  plate.cut(put([[0.212, -0.145], [0.206, -0.07]]), (t) => weight * 3.4 * Math.sin(Math.PI * clamp(t * 0.8 + 0.1)));
  plate.cut(curve(put([[0.04, -0.17], [0.16, -0.225], [0.3, -0.18], [0.37, -0.1]])), (t) => weight * lerp(1, 3.2, Math.sin(Math.PI * t)));
  for (const k of [0, 1, 2]) plate.cut(curve(put([[0.02 + k * 0.05, -0.05 + k * 0.035], [0.1 + k * 0.05, 0.05 + k * 0.03], [0.1 + k * 0.045, 0.14 + k * 0.02]])), weight * 0.9);
  horn([[0.05, -0.2], [-0.1, -0.38], [-0.34, -0.44], [-0.62, -0.36], [-0.78, -0.42]], 0.066);
  return { plate, mouth: [0.8 * s, 0.17 * s] };
}

/* ---------- smoke ---------- */

export interface Plume {
  body: Body;
  strands: number;
  /** Where the coil comes to rest. */
  eye: Pt;
}

/** A stream of smoke that leaves the mouth and rolls itself up. Way 1 rolls clockwise. */
export function plume(from: Pt, eye: Pt, radius: number, enter: number, turns: number, way: 1 | -1, start: number, strands: number): Plume {
  const coil: Pt[] = Array.from({ length: Math.round(turns * 14) + 1 }, (_, index) => {
    const t = index / Math.round(turns * 14);
    const angle = enter + way * t * turns * TAU;
    const r = radius * lerp(1, 0.32, t ** 0.85);
    return [eye[0] + Math.cos(angle) * r, eye[1] + Math.sin(angle) * r * 0.94] as Pt;
  });
  const first = coil[0];
  const reach = Math.hypot(first[0] - from[0], first[1] - from[1]);
  /* the stream meets the coil along its tangent */
  const tangent: Pt = [-way * Math.sin(enter), way * Math.cos(enter)];
  const lead: Pt[] = [from, [from[0] + reach * 0.3, from[1] + reach * start], [first[0] - tangent[0] * reach * 0.34, first[1] - tangent[1] * reach * 0.34]];
  const body = new Body([...lead, ...coil], (u) => radius * lerp(0.05, 0.3, smooth(0, 0.3, u)) * lerp(1, 0.42, smooth(0.45, 1, u)), undefined, 120);
  return { body, strands, eye };
}

/** Draws smoke as strands that run along each stream and waver with time. */
export function drawSmoke(ctx: CanvasRenderingContext2D, plumes: readonly Plume[], time: number, share: number, light: string, dark: string, weight: number): void {
  if (share <= 0) return;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  plumes.forEach((stream, number) => {
    const { body, strands } = stream;
    const end = clamp(share);
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    body.outline(0, end, 80).forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
    for (let strand = 0; strand < strands; strand += 1) {
      const v = strands > 1 ? lerp(-0.96, 0.96, strand / (strands - 1)) : 0;
      const edge = strand === 0 || strand === strands - 1;
      const parts = 84;
      const stop = Math.min(end, 1 - 0.05 * ((strand * 7) % 5));
      ctx.beginPath();
      for (let part = 0; part <= parts; part += 1) {
        const u = (part / parts) * stop;
        const waver = (edge ? 0.1 : 0.2) * smooth(0, 0.25, u) * Math.sin(u * 30 - time * 1.1 + strand * 0.8 + number * 2);
        const [x, y] = body.at(u, clamp(v + waver, -1.1, 1.1));
        if (part) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.strokeStyle = edge || strand % 3 === 0 ? light : dark;
      ctx.lineWidth = weight * (edge ? 1.25 : strand % 2 ? 0.7 : 0.95);
      ctx.stroke();
    }
  });
}

/** Ezekiel's fire. The two wheels stay still as the tongues of flame rise in front. */
export function smallLight(r: number, weight: number): { wheels: Plate; fire: Plate } {
  const wheels = new Plate();
  wheels.cover(ellipse(0, 0, r * 1.16, r * 1.16, 0, 0, TAU, 60));
  for (const radius of [1.1 * r, 0.84 * r]) {
    wheels.contour(ellipse(0, 0, radius, radius, 0, 0, TAU, 56).slice(0, -1), weight * 0.86, weight * 1.55);
  }
  for (let i = 0; i < 12; i += 1) {
    const a = (i + 0.5) * TAU / 12;
    dot(wheels, Math.cos(a) * r * 0.97, Math.sin(a) * r * 0.97, weight * 0.78, 'shade');
  }
  const fire = new Plate();
  const line = (...points: Pt[]): Pt[] => curve(points.map(([x, y]) => [x * r, y * r] as Pt), false, 6);
  const flame = [
    ...line([0, 0.66], [-0.42, 0.49], [-0.58, 0.14], [-0.54, -0.26], [-0.63, -0.57]),
    ...line([-0.63, -0.57], [-0.43, -0.4], [-0.25, -0.05]).slice(1),
    ...line([-0.25, -0.05], [-0.29, -0.66], [0.1, -1.39]).slice(1),
    ...line([0.1, -1.39], [0.06, -0.9], [0.3, -0.38], [0.26, -0.06]).slice(1),
    ...line([0.26, -0.06], [0.49, -0.37], [0.53, -0.72]).slice(1),
    ...line([0.53, -0.72], [0.61, -0.16], [0.55, 0.29], [0.37, 0.57], [0, 0.66]).slice(1),
  ];
  fire.form(flame.slice(0, -1), weight * 1.3, weight * 2.4, 'accent');
  fire.cut(line([-0.39, 0.39], [-0.44, 0.17], [-0.44, -0.08]), weight * 1.25);
  fire.cut(line([-0.2, -0.27], [-0.17, -0.59], [0, -1.04]), weight * 1.55);
  fire.cut(line([0.46, -0.1], [0.43, 0.18], [0.28, 0.45]), weight * 1.55);
  fire.cut(line([0.01, 0.55], [-0.058, 0.34], [0.05, -0.06], [-0.02, -0.53]),
    (t) => r * 0.59 * Math.sin(Math.PI * t ** 0.62) * (1 - t * 0.64), 'accent');
  return { wheels, fire };
}
