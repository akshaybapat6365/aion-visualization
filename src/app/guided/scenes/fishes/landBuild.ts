/*
 * Buildings and instruments of the land: houses, towers, fields that run to
 * one point, the church porch with its door and the telescope.
 */
import { Body, Plate, TAU, chance, clamp, ellipse, lerp, mixPt, profile, type Pt } from '../skyAndSea/engrave';
import { face, lines, masonry, rect } from './landKit';

/** A small opening with a round head. */
export function opening(plate: Plate, w: number, x: number, top: number, half: number, tall: number): void {
  const arch: Pt[] = [[x - half, top + tall], [x - half, top + half], ...ellipse(x, top + half, half, half, 0, Math.PI, TAU, 6), [x + half, top + tall]];
  plate.cover(arch);
  plate.cut([...arch, arch[0]], () => w * 0.8);
}

/** A house or church seen from its long side: wall, roof and a row of small windows. */
export function hall(plate: Plate, w: number, x0: number, x1: number, base: number, eaves: number, crest: number, windows = 0, seed = 1): void {
  const lean = (eaves - crest) * 0.55;
  masonry(plate, w, [x0, eaves, x1, base], { course: Math.max(3.2, (base - eaves) / 5), seed, dark: 0.3 });
  const roof: Pt[] = [[x0 - 2, eaves], [x0 + lean, crest], [x1 - lean, crest], [x1 + 2, eaves]];
  plate.cover(roof);
  lines(plate, roof, Math.PI / 2 - 0.5, 2.3, w * 0.5, { tone: (x) => 0.35 + 0.5 * ((x - x0) / (x1 - x0)) });
  plate.contour(roof, w * 0.8, w * 1.7);
  for (let index = 0; index < windows; index += 1) {
    opening(plate, w, lerp(x0, x1, (index + 0.5) / windows), lerp(eaves, base, 0.2), Math.max(1.3, ((x1 - x0) / windows) * 0.13), (base - eaves) * 0.42);
  }
}

/** A square tower with a pointed roof and openings for the bells. */
export function belfry(plate: Plate, w: number, cx: number, half: number, base: number, top: number, roof: number, seed = 1): void {
  masonry(plate, w, [cx - half, top, cx + half, base], { course: Math.max(3.2, half * 0.7), seed, dark: 0.34 });
  const cap: Pt[] = [[cx - half - 1.5, top], [cx, top - roof], [cx + half + 1.5, top]];
  plate.cover(cap);
  lines(plate, cap, Math.PI / 2 - 0.35, 2.2, w * 0.5, { tone: (x) => 0.2 + 0.8 * ((x - cx + half) / (2 * half)) });
  plate.contour(cap, w * 0.8, w * 1.7);
  for (const side of [-0.42, 0.42]) opening(plate, w, cx + side * half, top + half * 0.5, half * 0.24, half * 0.9);
  plate.cut([[cx - half, top + half * 1.75], [cx + half, top + half * 1.75]], w * 0.8);
}

/** Fields in perspective: strips between rays to one point, ploughed, mown or fallow. */
export function fields(plate: Plate, w: number, vanish: Pt, levels: number[], feet: number[], foot: number, seed: number, span: readonly [number, number] = [-1e6, 1e6]): void {
  const dice = chance(seed);
  const ray = (x: number, y: number): number => Math.min(span[1], Math.max(span[0], vanish[0] + (x - vanish[0]) * ((y - vanish[1]) / (foot - vanish[1]))));
  for (let row = 0; row < levels.length - 1; row += 1) {
    const [y0, y1] = [levels[row], levels[row + 1]];
    for (let col = 0; col < feet.length - 1; col += 1) {
      const [a, b] = [feet[col], feet[col + 1]];
      const kind = Math.floor(dice() * 4);
      const border = dice() < 0.7;
      const quad: Pt[] = [[ray(a, y0), y0], [ray(b, y0), y0], [ray(b, y1), y1], [ray(a, y1), y1]];
      if (quad[2][0] - quad[3][0] < 2 && quad[1][0] - quad[0][0] < 2) continue;
      if (kind === 0) {
        const many = Math.max(3, Math.round((quad[2][0] - quad[3][0]) / 5));
        for (let index = 1; index < many; index += 1) {
          const x = lerp(a, b, index / many);
          plate.cut([[ray(x, y0), y0], [ray(x, y1), y1]], w * 0.8, 'shade');
        }
      } else if (kind < 3) {
        lines(plate, quad, 0, kind === 1 ? 2.5 : 4.2, w * 0.62, { tone: () => (kind === 1 ? 0.62 : 0.5), wave: kind === 1 ? 0 : 1.2 });
      }
      plate.cut([quad[0], quad[3]], w * 0.75);
      if (border) plate.cut([quad[0], quad[1]], w * 0.75);
    }
  }
}

/**
 * A church porch seen from the front: gable, a round portal in two orders,
 * the two leaves of the door and the steps. The sheet nailed to the right
 * leaf is cut on its own plate. `cx` is the middle of the door, `base` its
 * sill, `k` the size of one unit.
 */
export function porch(w: number, cx: number, base: number, k: number): { wall: Plate; sheet: Plate } {
  const [wall, sheet] = [new Plate(), new Plate()];
  const [x0, x1, eaves, apex, spring] = [cx - 68 * k, cx + 68 * k, base - 112 * k, base - 146 * k, base - 62 * k];
  masonry(wall, w, [x0, eaves, x1, base], { course: Math.max(4, 9 * k), seed: 4, dark: 0.3 });
  const gable: Pt[] = [[x0 - 5 * k, eaves], [cx, apex], [x1 + 5 * k, eaves]];
  wall.cover(gable);
  lines(wall, gable, 0, 2.4, w * 0.5, { tone: (x) => 0.25 + 0.5 * ((x - x0) / (x1 - x0)) });
  wall.contour(gable, w * 0.9, w * 1.9);
  wall.cut([[x0 - 3 * k, eaves + 4 * k], [x1 + 3 * k, eaves + 4 * k]], () => w);
  const eye = ellipse(cx, eaves - 11 * k, 6 * k, 6 * k, 0, 0, TAU, 14);
  wall.cover(eye);
  lines(wall, eye, 0.8, 2.2, w * 0.5, { tone: () => 0.75 });
  wall.contour(eye, w * 0.8, w * 1.6);
  const arch = (r: number): Pt[] => [[cx - r * k, base], ...ellipse(cx, spring, r * k, r * k, 0, Math.PI, TAU, 18), [cx + r * k, base]];
  wall.cover(arch(42));
  for (let index = 0; index <= 12; index += 1) {
    const turn = Math.PI + (index / 12) * Math.PI;
    wall.cut([[cx + Math.cos(turn) * 30 * k, spring + Math.sin(turn) * 30 * k], [cx + Math.cos(turn) * 42 * k, spring + Math.sin(turn) * 42 * k]], w * 0.8);
  }
  for (const side of [-1, 1]) {
    lines(wall, rect(cx + side * 36 * k - 6 * k, spring, cx + side * 36 * k + 6 * k, base), Math.PI / 2, 2.2, w * 0.5, { tone: () => (side > 0 ? 0.8 : 0.4) });
    wall.cut([[cx + side * 44 * k, spring], [cx + side * 29 * k, spring]], w * 1.4);
    wall.cut([[cx + side * 44 * k, spring + 3 * k], [cx + side * 29 * k, spring + 3 * k]], w * 0.8);
  }
  wall.cut(arch(36), () => w * 0.8);
  wall.cut(arch(42), () => w * 1.7);
  /* the door: planks, iron straps and two rings */
  wall.cover(arch(30));
  const gap = Math.max(5 * k, 3.4);
  for (let x = gap; x < 30 * k - 1; x += gap) {
    for (const side of [-1, 1]) wall.cut([[cx + side * x, base], [cx + side * x, spring - Math.sqrt((30 * k) ** 2 - x * x)]], w * 0.7, 'shade');
  }
  wall.cut([[cx, base], [cx, spring - 30 * k]], () => w * 1.3);
  for (const side of [-1, 1]) {
    for (const high of [14, 52]) {
      const y = base - high * k;
      wall.cut([[cx + side * 30 * k, y], [cx + side * 12 * k, y]], () => w * 1.5);
      for (const fork of [-1, 1]) wall.cut([[cx + side * 12 * k, y], [cx + side * 8 * k, y + fork * 2.2 * k], [cx + side * 9.5 * k, y + fork * 4.2 * k]], w * 1.2);
    }
    wall.cut(ellipse(cx + side * 4.5 * k, base - 33 * k, 2.2 * k, 2.6 * k, 0, 0, TAU, 10), () => w * 0.9);
  }
  wall.cut(arch(30), () => w * 1.5);
  for (const [half, top] of [[54, 0], [64, 5]]) face(wall, w, rect(cx - half * k, base + top * k, cx + half * k, base + (top + 5) * k), { dark: 0.4, gap: 2.2 });
  /* the sheet */
  const [sx0, sy0, sx1, sy1] = [cx + 7 * k, base - 64 * k, cx + 25 * k, base - 38 * k];
  const paper: Pt[] = [[sx0, sy0], [sx1, sy0 + 0.8 * k], [sx1 - 0.5 * k, sy1], [sx0 + 0.6 * k, sy1 - 1 * k]];
  sheet.cover(paper);
  sheet.contour(paper, w * 0.9, w * 1.5, 'accent');
  const rows = clamp(Math.round((sy1 - sy0) / 3.2), 3, 8);
  for (let row = 1; row < rows; row += 1) {
    const y = lerp(sy0, sy1, (row + 0.4) / (rows + 0.2));
    sheet.cut([[sx0 + 2.6 * k, y], [sx1 - (row === rows - 1 ? 8 : 2.6) * k, y + 0.5 * k]], () => w * 0.7, 'accent');
  }
  sheet.cut(ellipse(lerp(sx0, sx1, 0.5), sy0 + 2 * k, 0.9 * k, 0.9 * k, 0, 0, TAU, 8), () => w * 0.9, 'accent');
  return { wall, sheet };
}

/** A long early telescope on its three-legged stand, turned up to the right. The ground is at `ground` below `x`. */
export function telescope(w: number, x: number, ground: number, t: number): Plate {
  const plate = new Plate();
  const P = (px: number, py: number): Pt => [x + px * t, ground + py * t];
  const beam = (from: Pt, to: Pt, wide: number): void => {
    const body = new Body([from, mixPt(from, to, 0.5), to], profile([wide * t, wide * t * 0.8, wide * t * 0.6]), undefined, 12);
    const outline = body.outline(0, 1, 10);
    plate.cover(outline);
    plate.round(body, 2.4, w * 0.5, { lift: 0.25 });
    plate.contour(outline, w * 0.8, w * 1.6);
  };
  beam(P(2, -50), P(8, -5), 1.9);
  beam(P(0, -50), P(-19, 0), 2.4);
  beam(P(0, -50), P(17, 0), 2.4);
  plate.cut([P(-9.5, -25), P(5, -27.5), P(8.5, -25)], w);
  plate.form([P(-2.4, -49), P(2.4, -49), P(2.8, -63), P(-2.8, -63)], w * 0.8, w * 1.5);
  const tube = new Body([P(-27, -39), P(0, -66.5), P(28, -95)], profile([2.2, 2.5, 3, 3.5, 3.9].map((wide) => wide * t)), undefined, 30);
  plate.cover(tube.outline(0, 1, 24));
  plate.round(tube, 2.3, w * 0.5, { from: 0.03, to: 0.97, bulge: 0.3, lift: 0.34 });
  plate.rails(tube, 0, 1, w * 0.9, w * 1.9);
  for (const part of [0, 0.2, 0.47, 0.53, 0.8, 1]) plate.cut([tube.at(part, -1), tube.at(part, 1)], () => w * 1.3);
  plate.form([P(-30.5, -37.6), P(-29.3, -36.2), P(-26.2, -39.2), P(-27.6, -40.6)], w * 0.8, w * 1.4);
  return plate;
}
