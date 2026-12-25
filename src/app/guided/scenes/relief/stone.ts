/*
 * The stone itself: a wheel with a rim of small arches, a hollow field that shows the marks of the chisel, and
 * the break that runs across it. The middle of the wheel is (0, 0) and `r` its radius.
 */

import { Plate, TAU, chance, clamp, curve, ellipse, lerp, smooth } from './engrave';
import type { Pt } from './engrave';
import { SIGNS } from './signs';
import type { Sign } from './signs';

/** Radius of the hollow field, as a share of the wheel. */
const FIELD = 0.805;

/** Places of the four signs, in shares of the wheel: middle, half size, and whether the sign looks to the left. */
const SIGN_PLACES: Record<Sign, { x: number; y: number; k: number; mirror: boolean }> = {
  angel: { x: -0.53, y: -0.325, k: 0.212, mirror: false },
  eagle: { x: 0.53, y: -0.325, k: 0.212, mirror: false },
  lion: { x: -0.55, y: 0.315, k: 0.212, mirror: false },
  ox: { x: 0.55, y: 0.315, k: 0.212, mirror: true },
};

const circle = (r: number, count = 120, from = 0, to = TAU): Pt[] => ellipse(0, 0, r, r, 0, from, to, count);

/** The number of arches is a multiple of eight, so that the wheel looks the same after an eighth of a turn. */
const archesOf = (r: number): number => (r > 190 ? 40 : r > 110 ? 32 : 24);

/** Places on the rim where a piece is missing, in eightieths of the way round. */
const BITES: readonly number[] = [4, 30, 34, 66];

/** How far the back of the slab shows on the side away from the light, in shares of the wheel. */
const THICK: Pt = [0.021, 0.027];

/** The thickness of the slab, seen a little from the upper left. */
export function side(r: number, weight: number): Plate {
  const plate = new Plate();
  const [dx, dy] = [THICK[0] * r, THICK[1] * r];
  const away = Math.atan2(dy, dx);
  const front = circle(r * 0.998, 90, away - Math.PI / 2, away + Math.PI / 2);
  const back = front.map(([x, y]) => [x + dx, y + dy] as Pt);
  plate.cover([...front, ...[...back].reverse()]);
  const count = Math.round((Math.PI * r) / 2.7);
  const random = chance(53);
  for (let mark = 1; mark < count; mark += 1) {
    const angle = away - Math.PI / 2 + (Math.PI * mark) / count;
    const [x, y] = [Math.cos(angle) * r, Math.sin(angle) * r];
    const long = 0.45 + 0.55 * random();
    plate.cut([[x, y], [x + dx * long, y + dy * long]], weight * 0.72, 'shade');
  }
  plate.cut(back, (t) => weight * 1.5 * Math.min(1, 6 * Math.min(t, 1 - t)));
  return plate;
}

/** One slice of the rim, so that a slow device can carve it piece by piece. `turned` is the part of a whole turn that the wheel has made. */
export function rim(r: number, weight: number, from = 0, to = 1, turned = 0): Plate {
  const plate = new Plate();
  const arches = archesOf(r);
  const fine = r > 190;
  const a0 = from * TAU;
  const a1 = to * TAU;
  const parts = Math.max(8, Math.round(120 * (to - from)));
  /* the slice as a black ground */
  plate.cover([...circle(r, parts, a0, a1), ...circle(r * FIELD * 0.985, parts, a0, a1).reverse()]);
  /* the outer moulding, twisted like a rope */
  const strands = arches * (r > 190 ? 4 : 3);
  const [out, deep] = [r * 0.996, r * 0.948];
  const turnOf = (strand: number, k: number): number => ((strand + 1.35 * (k + 0.16 * Math.sin(TAU * k))) / strands) * TAU;
  const strandLine = (strand: number, k0 = 0, k1 = 1): Pt[] => Array.from({ length: 9 }, (_, index) => {
    const k = lerp(k0, k1, index / 8);
    const angle = turnOf(strand, k);
    const reach = lerp(deep, out, k);
    return [Math.cos(angle) * reach, Math.sin(angle) * reach];
  });
  const lines = r > 190 ? 4 : 2;
  for (let strand = Math.round(from * strands); strand < Math.round(to * strands); strand += 1) {
    plate.cut(strandLine(strand), weight * 0.95, 'accent');
    for (let line = 1; line <= lines; line += 1) {
      const dark = lit(turnOf(strand, 0.5));
      /* the lower right of every strand is in shadow */
      const share = line / (lines + 1);
      plate.cut(strandLine(strand - share * 0.86, lerp(0.08, 0.3 * share, dark), lerp(1 - 0.45 * share, 0.95, dark)), weight * lerp(0.75, 0.45, share), 'shade');
    }
  }
  plate.cut(circle(r, parts, a0, a1), (t) => weight * lerp(1, 2.1, lit(lerp(a0, a1, t))));
  plate.cut(circle(r * 0.944, parts, a0, a1), (t) => weight * lerp(1.5, 0.7, lit(lerp(a0, a1, t))));
  if (fine) plate.cut(circle(r * 0.93, parts, a0, a1), () => weight * 0.6, 'shade');
  /* the small arches */
  const first = Math.round(from * arches);
  const last = Math.round(to * arches);
  const low = r * 0.838;
  const spring = r * 0.888;
  const pitch = (TAU / arches) * spring;
  const half = pitch * 0.33;
  const random = chance(91 + first);
  for (let arch = first; arch < last; arch += 1) {
    const angle = ((arch + 0.5) / arches) * TAU;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    /* x runs along the rim, y outward */
    const at = (x: number, y: number): Pt => [cos * y - sin * x, sin * y + cos * x];
    const bow = (wide: number, foot: number): Pt[] => [at(-wide, foot), ...Array.from({ length: 13 }, (_, index) => {
      const turn = Math.PI - (Math.PI * index) / 12;
      return at(Math.cos(turn) * wide, spring + Math.sin(turn) * wide);
    }), at(wide, foot)];
    const niche = bow(half, low);
    const toward: Pt = [-0.59, -0.81];
    const [mx, my] = at(0, (low + spring + half) / 2);
    plate.hatch(niche, angle + 0.7, r > 110 ? 2 : 1.9, weight * 0.62, { tone: (x, y) => 0.42 + ((x - mx) * toward[0] + (y - my) * toward[1]) / half * 0.55 });
    plate.contour(niche, weight * 0.75, weight * 1.4, 'accent');
    if (fine) {
      plate.cut(bow(half * 1.32, spring - half * 0.2), () => weight * 0.65, 'shade');
      /* a bud in every arch */
      const mid = low + (spring - low) * 0.66;
      for (const way of [-1, 1]) plate.form(curve([at(0, low + r * 0.004), at(way * half * 0.42, low + r * 0.008), at(way * half * 0.74, mid), at(way * half * 0.34, mid - r * 0.004)], true, 4), weight * 0.7, weight * 1.1, 'accent');
      const bud = curve([at(0, low + r * 0.004), at(-half * 0.36, mid), at(0, spring + half * 0.5), at(half * 0.36, mid)], true, 4);
      plate.form(bud, weight * 0.8, weight * 1.2, 'accent');
      plate.cut([at(0, low + r * 0.006), at(0, spring + half * 0.2)], weight * 0.7, 'accent');
    }
    /* the small pillar between two arches */
    const side = ((arch + 1) / arches) * TAU;
    const c2 = Math.cos(side);
    const s2 = Math.sin(side);
    const on = (x: number, y: number): Pt => [c2 * y - s2 * x, s2 * y + c2 * x];
    const slim = pitch * 0.075;
    if (r > 110) for (const way of [-1, 1]) plate.cut([on(way * slim, low), on(way * slim, spring * 0.998)], () => weight * 0.7, 'accent');
    else plate.cut([on(0, low), on(0, spring)], () => weight * 0.7, 'accent');
    plate.cut([on(-slim * 2.1, spring), on(slim * 2.1, spring)], () => weight * 1.1, 'accent');
    if (BITES.includes((Math.round(((arch - turned * arches) / arches) * 80) + 80) % 80)) {
      /* a corner that has broken off in eight hundred years */
      const wide = pitch * (0.2 + 0.16 * random());
      const deepest = r * (0.02 + 0.014 * random());
      const bite = Array.from({ length: 8 }, (_, index) => {
        const k = index / 7;
        return at(lerp(-wide, wide, k), r * 1.002 - deepest * Math.sin(Math.PI * k) ** 0.6 * (0.7 + 0.5 * random()));
      });
      plate.cover([at(-wide, r * 1.02), ...bite, at(wide, r * 1.02)]);
      plate.cut(bite, () => weight * 1.3);
      for (let mark = 1; mark < 7; mark += 1) {
        const [px, py] = bite[mark];
        plate.cut([[px, py], [px * (0.985 - 0.01 * random()) + (random() - 0.5) * 3, py * (0.985 - 0.01 * random())]], weight * 0.7, 'shade');
      }
    }
  }
  plate.cut(circle(low, parts, a0, a1), (t) => weight * lerp(1.4, 0.8, lit(lerp(a0, a1, t))));
  /* the inner moulding with its row of beads */
  const beads = Math.round((TAU * r * 0.8225) / Math.max(4.4, r * 0.026));
  if (r > 110) {
    for (let bead = Math.round(from * beads); bead < Math.round(to * beads); bead += 1) {
      const angle = ((bead + 0.5) / beads) * TAU;
      const size = r * 0.0085;
      plate.cut(ellipse(Math.cos(angle) * r * 0.8225, Math.sin(angle) * r * 0.8225, size, size, 0, -0.5, 3.4, 9), weight * 0.95, 'shade');
    }
  }
  plate.cut(circle(r * FIELD, parts, a0, a1), (t) => weight * lerp(1.7, 0.8, lit(lerp(a0, a1, t))));
  return plate;
}

/** 0 where the outer edge of the wheel looks into the light, 1 where it turns away. */
const lit = (angle: number): number => smooth(-0.7, 0.7, Math.cos(angle) * 0.59 + Math.sin(angle) * 0.81);

/** The hollow ground: marks of the chisel, a shadow under the upper left of the rim, a few old cracks. */
export function field(r: number, weight: number): Plate {
  const plate = new Plate();
  const inner = r * FIELD;
  plate.cover(circle(inner).slice(0, -1));
  const random = chance(17);
  const gap = clamp(r * 0.045, 6, 11);
  for (let ring = inner - gap * 0.7; ring > gap; ring -= gap) {
    const count = Math.max(6, Math.round((TAU * ring) / (gap * 1.05)));
    for (let mark = 0; mark < count; mark += 1) {
      if (random() < 0.16) continue;
      const angle = ((mark + random() * 0.7) / count) * TAU;
      const [x, y] = [Math.cos(angle) * ring, Math.sin(angle) * ring];
      const turn = -0.95 + (random() - 0.5) * 0.7;
      const long = gap * (0.3 + 0.35 * random());
      plate.cut([[x - Math.cos(turn) * long, y - Math.sin(turn) * long], [x + Math.cos(turn) * long, y + Math.sin(turn) * long]], weight * (0.68 + 0.5 * random()), 'shadow');
    }
  }
  /* shadow of the rim on the hollow ground */
  const depth = r * 0.05;
  plate.hatch(circle(inner).slice(0, -1), -0.86, 2.6, weight * 0.62, { ink: 'shadow', tone: (x, y) => (Math.hypot(x - depth * 0.7, y - depth * 0.95) > inner - 1 ? 2 : -1) });
  /* small chips where the ground has flaked off */
  for (const [a, far, size] of [[-2.2, 0.9, 1], [-0.42, 0.93, 0.8], [0.12, 0.88, 1.1], [1.18, 0.93, 0.9], [1.9, 0.86, 0.8], [3.05, 0.92, 1]] as const) {
    const [x, y] = [Math.cos(a) * inner * far, Math.sin(a) * inner * far];
    const wide = r * 0.017 * size;
    const chip = Array.from({ length: 7 }, (_, index) => {
      const angle = (index / 7) * TAU;
      const reach = wide * (0.65 + 0.6 * random());
      return [x + Math.cos(angle) * reach * 1.5, y + Math.sin(angle) * reach] as Pt;
    });
    plate.cover(chip);
    plate.contour(chip, 0, weight * 1.1, 'shade');
    if (wide > 3) plate.hatch(chip, -0.86, 2.2, weight * 0.6, { ink: 'shadow', tone: (px, py) => 0.7 - (px - x + py - y) / wide });
  }
  return plate;
}

/** One of the four signs at its place, with the shadow it throws on the ground. */
export function signAt(name: Sign, r: number, weight: number): Plate {
  const { x, y, k, mirror } = SIGN_PLACES[name];
  const drawn = new Plate().add(SIGNS[name](k * r, weight), x * r, y * r, mirror ? -1 : 1, 1);
  const deep = r * 0.026;
  return new Plate().shadow(drawn, deep, deep * 1.25, -0.86, 2.6, weight * 0.62).add(drawn);
}

/* ---------- the break ---------- */

/** The course of the break from the left edge to the right, as a height for every x, both in shares of the wheel. */
const BREAK: readonly Pt[] = (() => {
  const random = chance(37);
  const out: Pt[] = [];
  let x = -1.05;
  let y = 0.006;
  while (x < 1.05) {
    out.push([x, y]);
    const stride = 0.018 + 0.075 * random() ** 1.6;
    /* stone breaks in flat runs with short steps between them */
    const steep = random() < 0.36 ? 1.5 : 0.35;
    y = clamp(y + (random() - 0.5) * stride * 2 * steep - y * 0.22, -0.045, 0.045);
    x += stride * (steep > 1 ? 0.55 : 1);
  }
  out.push([1.06, 0]);
  return out;
})();

const heightAt = (x: number): number => {
  for (let index = 1; index < BREAK.length; index += 1) {
    if (BREAK[index][0] >= x) {
      const [ax, ay] = BREAK[index - 1];
      const [bx, by] = BREAK[index];
      return lerp(ay, by, clamp((x - ax) / (bx - ax)));
    }
  }
  return BREAK[BREAK.length - 1][1];
};

/** The break as a line inside the wheel. */
export function breakLine(r: number): Pt[] {
  const edge = 0.9995;
  return [[-edge * r, heightAt(-edge) * r], ...BREAK.filter(([x]) => Math.abs(x) < edge).map(([x, y]) => [x * r, y * r] as Pt), [edge * r, heightAt(edge) * r]];
}

/**
 * The rough face of the broken stone. One looks between the halves at the height of the gap, so that both faces
 * can be seen: `way` 1 is the underside of the upper half, -1 the upper side of the lower one.
 */
export function brokenFace(r: number, depth: number, weight: number, way: 1 | -1): Plate {
  const plate = new Plate();
  const front = breakLine(r);
  const random = chance(way > 0 ? 5 : 11);
  const back = front.map(([x, y], index) => {
    const end = index === 0 || index === front.length - 1;
    return [x * 0.972, y * 0.7 + way * depth * (end ? 0.5 : 0.78 + 0.4 * random())] as Pt;
  });
  plate.cover([...front, ...[...back].reverse()]);
  for (let index = 1; index < front.length; index += 1) {
    const facet: Pt[] = [front[index - 1], front[index], back[index], back[index - 1]];
    const slope = (front[index][1] - front[index - 1][1]) / (front[index][0] - front[index - 1][0]);
    const dark = way > 0 ? 0.62 : 0.34;
    plate.hatch(facet, 1.2 + slope + (random() - 0.5) * 0.7, 2.1, weight * 0.7, { tone: () => dark + slope * way * 0.6 });
    if (random() < 0.4) plate.cut([front[index], [lerp(front[index][0], back[index][0], 0.6) + (random() - 0.5) * 5, lerp(front[index][1], back[index][1], 0.6)], back[index]], weight * 0.9);
  }
  plate.cut(back, () => weight * 0.9);
  plate.cut(front, () => weight * 1.7);
  return plate;
}
