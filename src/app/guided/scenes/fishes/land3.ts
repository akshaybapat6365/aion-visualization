/* Step three: a scholar of the fifteenth century at his window, the book open on the sill and the astrolabe raised; behind him a coast at night. */

import { Body, Plate, TAU, chance, clamp, curve, ellipse, lerp, profile, type Pt } from '../skyAndSea/engrave';
import { cloth } from '../skyAndSea/people';
import { IVORY, MIDDLE } from './ink';
import { groundOf, type Ground, type LandPlan } from './land';
import { boat, cypress, face, lines, masonry, paving, rect, ridge, sea } from './landKit';
import { BUILD, scholar } from './landPeople';

/** A walled town on its rock above the water: walls with towers, roofs, a dome and a bell tower. */
function coastTown(far: Plate, g: Ground, u: number, m: number): void {
  const w = g.w;
  const wide = g.width;
  const Y = (y: number): number => g.top + (y + 8) * u;
  const rock = g.narrow
    ? curve([[-2, Y(27)], [wide * 0.08, Y(25)], [wide * 0.17, Y(26)], [wide * 0.25, Y(33)], [wide * 0.33, Y(43)]], false, 6)
    : curve([[-2, Y(30)], [wide * 0.12, Y(27)], [wide * 0.24, Y(25)], [wide * 0.36, Y(25)], [wide * 0.46, Y(26)], [wide * 0.52, Y(33)], [wide * 0.575, Y(43)]], false, 6);
  /* the town keeps clear of the place where the cord comes down to the horizon */
  const from = wide * (g.narrow ? 0.025 : 0.255);
  const reach = wide * (g.narrow ? 0.14 : 0.2);
  const X = (part: number): number => from + reach * part;
  /* the houses behind the wall */
  const houses: [number, number, number][] = g.narrow ? [[0.36, 0.22, 13], [0.66, 0.3, 11]] : [[0.06, 0.14, 12], [0.24, 0.1, 9], [0.5, 0.14, 13], [0.66, 0.12, 10], [0.8, 0.14, 12]];
  for (const [at, span, top] of houses) {
    masonry(far, w, [X(at), Y(top), X(at + span), Y(22)], { course: 4.4 * u * m, seed: at * 40 });
    const roof: Pt[] = [[X(at) - 1.5 * u, Y(top)], [X(at + span / 2), Y(top - 4 * m)], [X(at + span) + 1.5 * u, Y(top)]];
    far.cover(roof);
    far.hatch(roof, 0, 2, w * 0.5, { tone: (x) => 0.3 + 0.6 * clamp((x - X(at)) / (reach * span)) });
    far.contour(roof, w * 0.7, w * 1.5);
  }
  /* the dome on its drum */
  const dx = X(g.narrow ? 0.2 : 0.4);
  const dr = 7.5 * u * m;
  const dome: Pt[] = [...ellipse(dx, Y(11), dr, dr * 0.95, 0, Math.PI, TAU, 16), [dx + dr, Y(11)]];
  far.cover(dome);
  far.hatch(dome, Math.PI / 2, 2.1, w * 0.5, { tone: (x) => 0.15 + 0.8 * clamp(((x - dx) / dr) * 0.5 + 0.4), bend: 0.1 });
  far.contour(dome, w * 0.8, w * 1.7);
  masonry(far, w, [dx - dr, Y(11), dx + dr, Y(22)], { course: 4 * u * m, seed: 9 });
  far.cut([[dx, Y(11) - dr * 0.95], [dx, Y(11) - dr * 0.95 - 3 * u * m]], () => w * 1.2);
  /* the bell tower */
  const bx = X(g.narrow ? 0.56 : 0.9);
  const half = 3.6 * u * m;
  const top = Y(3 + 3 * (m - 1));
  masonry(far, w, [bx - half, top, bx + half, Y(22)], { course: 4.2 * u * m, seed: 4, long: 1.2 });
  const spire: Pt[] = [[bx - half - u, top], [bx, top - 6 * u * m], [bx + half + u, top]];
  far.cover(spire);
  far.hatch(spire, Math.PI / 2, 2, w * 0.5, { tone: (x) => (x > bx ? 0.9 : 0.1) });
  far.contour(spire, w * 0.8, w * 1.6);
  far.cut([[bx, top + 4 * u * m], [bx, top + 7 * u * m]], () => w * 1.7);
  /* the wall along the rock with its towers */
  masonry(far, w, [from - 4 * u, Y(19), from + reach + 4 * u, Y(27)], { course: 4 * u * m, seed: 12, dark: 0.3 });
  for (let tooth = from - 4 * u; tooth < from + reach + 3 * u; tooth += 5 * u * m) far.cut([[tooth, Y(19)], [tooth, Y(19) - 2 * u * m]], () => w * 1.5);
  for (const part of [0, 0.5, 1]) {
    const tx = X(part);
    masonry(far, w, [tx - 4.4 * u * m, Y(14), tx + 4.4 * u * m, Y(28)], { course: 4.4 * u * m, seed: 30 + part * 9, dark: 0.3 });
    for (const dxk of [-3.4, 0, 3.4]) far.cut([[tx + dxk * u * m, Y(14)], [tx + dxk * u * m, Y(14) - 2.4 * u * m]], () => w * 1.7);
  }
  ridge(far, w, rock, Y(46), { dark: 0.42, spurs: false, gap: 2.2, mist: 0 });
}

/** A turned post of a stone rail. */
export function baluster(plate: Plate, w: number, x: number, top: number, foot: number, wide: number): void {
  const body = new Body([[x, top], [x, lerp(top, foot, 0.5)], [x, foot]], profile([0.3, 0.22, 0.4, 0.5, 0.36, 0.2, 0.34].map((part) => part * wide)), undefined, 14);
  const outline = body.outline(0, 1, 12);
  plate.cover(outline);
  plate.cut(body.edge(-1, 0, 1, 10), w * 0.7);
  plate.cut(body.edge(1, 0, 1, 10), () => w * 1.4);
}

/** A clipped tree in a clay pot. */
function potTree(plate: Plate, w: number, x: number, base: number, k: number, seed: number): void {
  const pot = curve([[x - 9 * k, base], [x - 15 * k, base - 22 * k], [x - 17 * k, base - 26 * k], [x + 17 * k, base - 26 * k], [x + 15 * k, base - 22 * k], [x + 9 * k, base]], true, 3);
  plate.cut([[x, base - 26 * k], [x + 1.5 * k, base - 58 * k]], () => w * 2.2);
  const [cy, r] = [base - 82 * k, 27 * k];
  const dice = chance(seed);
  const rim: Pt[] = Array.from({ length: 14 }, (_, index) => {
    const turn = (index / 14) * TAU;
    const reach = r * (index % 2 ? 1.05 : 0.88 + 0.08 * dice());
    return [x + Math.cos(turn) * reach * 1.08, cy + Math.sin(turn) * reach];
  });
  const crown = curve(rim, true, 5);
  plate.cover(crown);
  plate.hatch(crown, 0.5, 2.2, w * 0.55, { tone: (px, py) => 0.2 + 0.5 * ((px - x) / r) + 0.6 * ((py - cy) / r), bend: 0.12 });
  for (let leaf = 0; leaf < 20; leaf += 1) {
    const turn = dice() * TAU;
    const out = Math.sqrt(dice()) * r * 0.78;
    const [lx, ly, long] = [x + Math.cos(turn) * out, cy + Math.sin(turn) * out * 0.95, 3.4 * k];
    plate.cut(curve([[lx - long, ly + long * 0.3], [lx, ly - long * 0.5], [lx + long, ly + long * 0.3]]), w * 0.8);
  }
  plate.contour(crown, w * 0.8, w * 1.8);
  plate.cover(pot);
  plate.hatch(pot, 0.1, 2.3, w * 0.55, { tone: (px) => 0.1 + 0.9 * clamp(((px - x) / (17 * k)) * 0.5 + 0.4), bend: 0.1 });
  plate.contour(pot, w * 0.9, w * 1.9);
  plate.cut([[x - 16 * k, base - 21 * k], [x + 16 * k, base - 21 * k]], w * 0.8);
  lines(plate, rect(x - 8 * k, base, x + 34 * k, base + 4 * k), 0, 2, w * 0.6, { tone: () => 0.8 });
}

export const SCHOLAR_LAND: LandPlan = {
  risers: () => [],
  build(frame) {
    const g = groundOf(frame);
    const u = g.deep / 180;
    const m = g.narrow ? 1.3 : 1;
    const w = g.w;
    const wide = g.width;
    const Y = (y: number): number => g.top + y * u;
    const [far, water, ships, garden, front] = [new Plate(), new Plate(), new Plate(), new Plate(), new Plate()];
    const wallX = wide * (g.narrow ? 0.46 : 0.6);
    const cx = wide * (g.narrow ? 0.72 : 0.79);
    const hw = (g.narrow ? 86 : 70) * u;
    const [sill, spring, rise] = [Y(152), Y(g.narrow ? 60 : 57), (g.narrow ? 38 : 35) * u];
    const rail = Y(88);

    /* back: the sea, the town on its rock, a ship */
    sea(water, w, { x0: 0, x1: wallX, top: Y(3), foot: Y(112) }, { seed: 11, last: g.narrow ? 5 : 8, long: g.narrow ? 0.6 : 1 });
    coastTown(far, g, u, m);
    if (!g.narrow) boat(ships, w, wide * 0.215, Y(72), 50 * u, { mast: 0.62, way: 1 });

    /* middle: the garden below the terrace, and its rail */
    const trees: [number, number, number, number][] = g.narrow ? [[wallX - 20 * u, 104, 24, 3]] : [[wallX - 62 * u, 100, 21, 3], [wallX - 26 * u, 84, 18, 8]];
    for (const [x, tall, span, seed] of trees) cypress(garden, w, x, Y(112), tall * u, span * u, seed);
    if (g.narrow) {
      masonry(garden, w, [-2, rail + 5 * u, wallX, Y(112)], { course: 8 * u, seed: 6, dark: 0.3 });
    } else {
      for (let x = 7 * u; x < wallX - 4 * u; x += 11 * u) baluster(garden, w, x, rail + 4 * u, Y(108), 9 * u);
      face(garden, w, rect(-2, Y(107), wallX, Y(113)), { dark: 0.6, gap: 2.1 });
    }
    face(garden, w, rect(-2, rail, wallX, rail + 5 * u), { dark: 0.25, gap: 2.2 });

    /* front: the paved terrace, the tree in its pot, the wall of the house */
    const floor = rect(-2, Y(113), wallX + 2, g.height + 2);
    paving(front, w, floor, { x0: -2, x1: wallX + 2, top: Y(113), foot: g.height + 2 }, { vanish: [wide * 0.34, Y(-40)], rows: g.narrow ? 3 : 4, every: (g.narrow ? 70 : 58) * u, dark: 0.3 });
    lines(front, rect(wallX - 30 * u, Y(113), wallX, g.height + 2), 1.2, 2.2, w * 0.6, { tone: (x) => 0.2 + 0.8 * clamp((x - (wallX - 30 * u)) / (30 * u)) });
    potTree(front, w, wide * (g.narrow ? 0.3 : 0.1), Y(g.narrow ? 172 : 166), u * (g.narrow ? 1.25 : 1), 3);
    if (!g.narrow) potTree(front, w, wide * 0.36, Y(148), u * 0.72, 11);

    masonry(front, w, [wallX, Y(0), wide + 2, g.height + 2], { course: 10.5 * u * m, seed: 5, dark: 0.08, long: 2.3 });
    /* the stones of the corner */
    for (let row = 0, y = Y(9); y < g.height; row += 1, y += 10.5 * u * m) {
      const block = rect(wallX, y, wallX + (row % 2 ? 24 : 15) * u * m, Math.min(g.height + 2, y + 10.5 * u * m));
      front.cover(block);
      front.hatch(block, 0.9, 2.5, w * 0.5, { tone: () => 0.18 });
      front.contour(block, w * 0.8, w * 1.5);
    }
    /* the ledge under the roof */
    const ledge = rect(wallX - 5 * u, Y(0), wide + 2, Y(7));
    front.cover(ledge);
    lines(front, ledge, 0, 2.1, w * 0.55, { tone: (_x, y) => (y > Y(3.5) ? 0.9 : 0.2) });
    front.contour(ledge, w * 0.8, w * 1.7);
    for (let x = wallX; x < wide; x += 8 * u * m) front.cut([[x, Y(7)], [x, Y(11)]], () => w * 1.5, 'shade');

    /* the window: its stones, the dark room, a curtain drawn back */
    const arc = (grow: number, count = 24): Pt[] => ellipse(cx, spring, hw + grow, rise + grow, 0, Math.PI, TAU, count);
    const surround: Pt[] = [[cx - hw - 12 * u, sill], ...arc(12 * u), [cx + hw + 12 * u, sill]];
    const opening: Pt[] = [[cx - hw, sill], ...arc(0), [cx + hw, sill]];
    front.cover(surround);
    front.hatch(surround, 0.9, 2.6, w * 0.45, { tone: (x) => 0.1 + 0.35 * clamp((x - cx) / hw) });
    front.contour(surround, w * 0.9, w * 1.9);
    for (let stone = 1; stone < 12; stone += 1) {
      const turn = Math.PI + (stone / 12) * Math.PI;
      front.cut([[cx + Math.cos(turn) * hw, spring + Math.sin(turn) * rise], [cx + Math.cos(turn) * (hw + 12 * u), spring + Math.sin(turn) * (rise + 12 * u)]], w * 0.8);
    }
    for (let y = spring + 16 * u * m; y < sill - 4 * u; y += 16 * u * m) {
      for (const side of [-1, 1]) front.cut([[cx + side * hw, y], [cx + side * (hw + 12 * u), y]], w * 0.8);
    }
    front.cover(opening);
    lines(front, opening, 0.32, 2.1, w * 0.55, { tone: () => 1 });
    lines(front, opening, -0.9, 2.4, w * 0.5, { tone: (x, y) => 0.15 + 0.85 * clamp((spring + rise * 0.4 - y) / (rise * 1.4)) + 0.5 * clamp((x - cx - hw * 0.4) / (hw * 0.6)) });
    front.contour(opening, w * 1.7, w * 0.8);
    cloth(
      { plate: front, s: 1, weight: w },
      [[cx + hw * 0.3, spring - rise * 0.92], [cx + hw * 0.58, lerp(spring, sill, 0.2)], [cx + hw * 0.76, lerp(spring, sill, 0.62)], [cx + hw * 0.7, sill]],
      [[cx + hw * 0.97, spring - rise * 0.2], [cx + hw * 0.98, lerp(spring, sill, 0.3)], [cx + hw * 0.98, lerp(spring, sill, 0.7)], [cx + hw * 0.97, sill]],
      { folds: 4, seed: 6, hem: 0.02, start: [0.1, 0.5], dark: 0.25, sway: 1.5 * u },
    );

    /* the scholar, turned to the sky */
    const head = (g.narrow ? 38 : 35) * u;
    const figure = scholar(head / BUILD, w);
    front.add(figure.plate, cx + head * 0.42, sill, -head / BUILD, head / BUILD);

    /* the sill, its shade and the two stones that carry it */
    for (const side of [-1, 1]) {
      const x = cx + side * (hw - 4 * u);
      const stone: Pt[] = [[x - 7 * u, sill + 8 * u], [x + 7 * u, sill + 8 * u], [x + 4 * u, sill + 24 * u], [x - 4 * u, sill + 24 * u]];
      front.cover(stone);
      front.hatch(stone, 0.9, 2.3, w * 0.5, { tone: () => 0.5 });
      front.contour(stone, w * 0.8, w * 1.7);
    }
    lines(front, rect(cx - hw - 12 * u, sill + 8 * u, cx + hw + 16 * u, sill + 15 * u), 0, 2, w * 0.6, { tone: () => 0.85 });
    const slab = rect(cx - hw - 17 * u, sill, cx + hw + 17 * u, sill + 8 * u);
    front.cover(slab);
    lines(front, slab, 0, 2.2, w * 0.5, { tone: (_x, y) => (y > sill + 4 * u ? 0.7 : 0.05) });
    front.contour(slab, w * 0.9, w * 1.9);

    /* a shutter of boards, open against the wall */
    const [sx0, sx1, sy0] = [cx + hw + 18 * u, Math.min(wide - 6 * u, cx + hw + 58 * u), spring - rise * 0.2];
    if (sx1 - sx0 > 20 * u) {
      const leaf = rect(sx0, sy0, sx1, sill);
      front.cover(leaf);
      front.hatch(leaf, Math.PI / 2, 2.4, w * 0.5, { tone: (x) => 0.3 + 0.4 * clamp((x - sx0) / (sx1 - sx0)) });
      for (let x = sx0 + 9 * u * m; x < sx1 - 3 * u; x += 9 * u * m) front.cut([[x, sy0], [x, sill]], w * 0.9);
      for (const part of [0.16, 0.84]) front.form(rect(sx0, lerp(sy0, sill, part) - 2.5 * u, sx1, lerp(sy0, sill, part) + 2.5 * u), w * 0.7, w * 1.4);
      front.contour(leaf, w * 0.9, w * 1.9);
    }
    return {
      print(ctx) {
        water.draw(ctx, MIDDLE);
        far.draw(ctx, MIDDLE);
        ships.draw(ctx, MIDDLE);
        garden.draw(ctx, MIDDLE);
        front.draw(ctx, IVORY);
      },
    };
  },
};
