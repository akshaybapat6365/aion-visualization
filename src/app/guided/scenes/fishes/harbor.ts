/**
 * The harbor of Alexandria at night: the far mole with the lighthouse, the
 * town at the left, the water with its boats and the paved quay in front.
 * The first step shows it whole; the second keeps it in gray behind the globe.
 */
import type { Box } from '../../sceneKit';
import { Plate, clamp, curve, lerp, type Pt } from '../skyAndSea/engrave';
import type { Frame } from './chart';
import { groundOf, type Ground } from './land';
import { boat, face, fire, lines, masonry, palm, paving, rect, ridge, sea } from './landKit';

export interface Harbor {
  g: Ground;
  /** Pixels for one unit of the drawing; the land is 180 units high. */
  u: number;
  /** How much larger the main forms are drawn on a narrow panel. */
  m: number;
  far: Plate;
  lights: Plate;
  water: Plate;
  ships: Plate;
  quay: Plate;
  /** The right edge of the quay at a height. */
  edge: (y: number) => number;
}

const measures = (g: Ground): { u: number; m: number; wide: number; towerX: number; towerHigh: number } => {
  const u = g.deep / 180;
  const m = g.narrow ? 1.4 : 1;
  return { u, m, wide: g.width / u, towerX: g.width * (g.narrow ? 0.63 : 0.6), towerHigh: 74 * m * u };
};

/** The room that the lighthouse takes above the horizon. */
export function harborRisers(frame: Frame): Box[] {
  const g = groundOf(frame);
  const { u, towerX, towerHigh } = measures(g);
  const boxes: Box[] = [{ x0: towerX - towerHigh * 0.2, y0: g.top - towerHigh * 1.2, x1: towerX + towerHigh * 0.2, y1: g.top }];
  if (!g.narrow) boxes.push({ x0: 0, y0: g.top - 32 * u, x1: 164 * u, y1: g.top });
  return boxes;
}

/** The lighthouse: a square tower, an eight sided one, a round one and the fire. */
function pharos(far: Plate, lights: Plate, w: number, x: number, base: number, h: number): void {
  const stage = (half0: number, half1: number, from: number, to: number, ribs: readonly number[]): void => {
    const [y0, y1] = [base - from * h, base - to * h];
    const outline: Pt[] = [[x - half0 * h, y0], [x - half1 * h, y1], [x + half1 * h, y1], [x + half0 * h, y0]];
    far.cover(outline);
    far.hatch(outline, Math.PI / 2, 2.3, w * 0.55, { tone: (px) => 0.1 + 0.95 * clamp((px - x) / (half0 * h) * 0.5 + 0.35) });
    const rows = Math.max(2, Math.round((y0 - y1) / 5.5));
    for (let row = 1; row < rows; row += 1) {
      const y = lerp(y0, y1, row / rows);
      const half = lerp(half0, half1, row / rows) * h;
      far.cut([[x - half, y], [x + half * 0.2, y]], w * 0.55, 'shade');
    }
    for (const rib of ribs) far.cut([[x + rib * half0 * h, y0], [x + rib * half1 * h, y1]], w * 0.8);
    far.contour(outline, w * 0.9, w * 1.9);
  };
  const ledge = (half: number, at: number): void => {
    far.form(rect(x - half * h, base - (at + 0.03) * h, x + half * h, base - at * h), w * 0.8, w * 1.6);
  };
  stage(0.15, 0.118, 0, 0.52, []);
  for (const [dx, dy] of [[-0.05, 0.14], [0.03, 0.27], [-0.03, 0.4]] as const) far.cut([[x + dx * h, base - dy * h], [x + dx * h, base - (dy + 0.045) * h]], () => w * 1.5);
  ledge(0.14, 0.52);
  stage(0.08, 0.066, 0.55, 0.8, [-0.4, 0.4]);
  ledge(0.085, 0.8);
  stage(0.045, 0.04, 0.83, 0.93, []);
  for (const dx of [-0.036, 0, 0.036]) far.cut([[x + dx * h, base - 0.93 * h], [x + dx * h, base - 1.0 * h]], () => w * 1.1);
  far.cut([[x - 0.055 * h, base - 1.0 * h], [x + 0.055 * h, base - 1.0 * h]], () => w * 1.6);
  fire(lights, w, x, base - 1.0 * h, 0.15 * h);
  /* the light lies broken on the water */
  for (let row = 0; row < 11; row += 1) {
    const y = base + 5 + row * (2.6 + row * 0.5);
    const half = h * (0.1 - row * 0.006) * (row % 2 ? 0.7 : 1);
    const shift = Math.sin(row * 2.3) * h * 0.03;
    lights.cut([[x - half + shift, y], [x + half + shift, y]], w * (1.5 - row * 0.07));
  }
}

/** The town at the left: flat roofs, a temple front, an obelisk and palms. */
function town(far: Plate, g: Ground, u: number): void {
  const w = g.w;
  const base = g.top + 2 * u;
  const houses: [number, number, number][] = [[0, 46, 15], [40, 32, 23]];
  for (const [x, wide, high] of houses) {
    masonry(far, w, [x * u, base - high * u, (x + wide) * u, base], { course: 4.6, seed: x + 3 });
    for (let hole = 0; hole < 2; hole += 1) far.cut([[(x + wide * (0.3 + 0.4 * hole)) * u, base - high * 0.62 * u], [(x + wide * (0.3 + 0.4 * hole)) * u, base - high * 0.38 * u]], () => w * 1.6);
  }
  /* temple: steps, six columns, beam and gable */
  const [tx, tw, th] = [80 * u, 50 * u, 19 * u];
  far.cover(rect(tx, base - th - 9 * u, tx + tw, base));
  for (let column = 0; column < 6; column += 1) {
    const x = tx + 3 * u + (column * (tw - 6 * u)) / 5;
    far.cut([[x - 1.1 * u, base - 2 * u], [x - 1.1 * u, base - th]], w * 0.7);
    far.cut([[x + 1.1 * u, base - 2 * u], [x + 1.1 * u, base - th]], () => w * 1.25);
  }
  far.form(rect(tx - 1 * u, base - 2 * u, tx + tw + 1 * u, base), w * 0.7, w * 1.4);
  far.form(rect(tx, base - th - 3 * u, tx + tw, base - th), w * 0.7, w * 1.5);
  const gable: Pt[] = [[tx - 1 * u, base - th - 3 * u], [tx + tw / 2, base - th - 11 * u], [tx + tw + 1 * u, base - th - 3 * u]];
  far.cover(gable);
  far.hatch(gable, 0, 2.2, w * 0.5, { tone: (x) => 0.25 + 0.6 * clamp((x - tx) / tw) });
  far.contour(gable, w * 0.8, w * 1.7);
  /* obelisk */
  const ox = 139 * u;
  const needle: Pt[] = [[ox - 2.6 * u, base], [ox - 1.6 * u, base - 26 * u], [ox, base - 30 * u], [ox + 1.6 * u, base - 26 * u], [ox + 2.6 * u, base]];
  far.cover(needle);
  far.hatch(needle, Math.PI / 2, 2, w * 0.5, { tone: (x) => (x > ox ? 0.9 : 0.1) });
  far.contour(needle, w * 0.8, w * 1.7);
  palm(far, w, 20 * u, base, 27 * u, 4);
  palm(far, w, 152 * u, base, 20 * u, 9);
  face(far, w, rect(0, g.top + 1 * u, 166 * u, g.top + 6 * u), { dark: 0.75, gap: 2.1, edge: false });
}

export function buildHarbor(frame: Frame, busy: boolean): Harbor {
  const g = groundOf(frame);
  const { u, m, towerX, towerHigh } = measures(g);
  const w = g.w;
  const wide = g.width;
  const Y = (y: number): number => g.top + y * u;
  const [far, lights, water, ships, quay] = [new Plate(), new Plate(), new Plate(), new Plate(), new Plate()];

  /* back: headland, mole and lighthouse, the town */
  const head = curve([[wide * 0.8, Y(2)], [wide * 0.86, Y(-7)], [wide * 0.92, Y(-12)], [wide * 0.97, Y(-9)], [wide + 4, Y(-13)]], false, 6);
  ridge(far, w, head, Y(4), { dark: 0.3, spurs: false, gap: 2.3, mist: 0 });
  face(far, w, rect(wide * 0.36, Y(-2.5), wide * 0.84, Y(3)), { dark: 0.7, gap: 2.1 });
  pharos(far, lights, w, towerX, Y(-2), towerHigh);
  if (!g.narrow) town(far, g, u);

  /* front: the quay, paved, with its kerb at the water */
  const [farRight, nearRight] = g.narrow ? [0.7, 0.8] : [0.56, 0.63];
  const edge = (y: number): number => wide * lerp(farRight, nearRight, clamp((y - Y(102)) / (Y(180) - Y(102))));
  const farEdge = (x: number): number => Y(lerp(107, 102, x / (wide * farRight)));
  const slab: Pt[] = [[-2, farEdge(0)], [wide * farRight, Y(102)], [wide * nearRight, g.height + 2], [-2, g.height + 2]];
  const onQuay = (x: number, y: number): boolean => x < edge(y) && y > farEdge(x) - 1;

  sea(water, w, { x0: 0, x1: wide, top: Y(3), foot: g.height }, { seed: 7, last: g.narrow ? 6 : 9.5, long: g.narrow ? 0.6 : 1, skip: onQuay });

  if (busy) {
    /* the light of the tower lies on the water as a path of short bright ripples that widens toward the quay */
    const [from, to] = [Y(4), Y(g.narrow ? 70 : 96)];
    const reach = (y: number): number => lerp(3, g.narrow ? 13 : 20, clamp((y - from) / (to - from))) * u;
    sea(lights, w, { x0: towerX - 24 * u, x1: towerX + 24 * u, top: from, foot: to }, { seed: 23, first: 2.2, last: 5.5, full: 1.1, long: 0.32, skip: (x, y) => Math.abs(x - towerX) > reach(y) || onQuay(x, y) });
    boat(ships, w, wide * (g.narrow ? 0.47 : 0.36), Y(g.narrow ? 46 : 50), (g.narrow ? 70 : 84) * m * u, { mast: 0.58 });
    if (!g.narrow) {
      boat(ships, w, wide * 0.47, Y(20), 36 * u, { mast: 0.5, furled: true, way: -1 });
      boat(ships, w, wide * 0.83, Y(30), 30 * u, { mast: 0.52, way: -1 });
    }
  }

  paving(quay, w, slab, { x0: -2, x1: wide * nearRight, top: Y(102), foot: g.height + 2 }, { vanish: [wide * 0.6, Y(-70)], rows: g.narrow ? 4 : 5, every: (g.narrow ? 60 : 52) * u, dark: 0.34 });
  quay.cut([[-2, farEdge(0)], [wide * farRight, Y(102)]], () => w * 1.5);
  /* kerb stones along the water */
  const stones = g.narrow ? 4 : 6;
  for (let stone = 0; stone < stones; stone += 1) {
    const [y0, y1] = [lerp(Y(102), g.height + 2, (stone / stones) ** 1.5), lerp(Y(102), g.height + 2, ((stone + 1) / stones) ** 1.5)];
    const thick = lerp(5, 11, stone / stones) * u * m;
    const block: Pt[] = [[edge(y0) - thick, y0], [edge(y0), y0], [edge(y1), y1 - 0.8], [edge(y1) - thick * 1.15, y1 - 0.8]];
    quay.cover(block);
    quay.hatch(block, 1.2, 2.3, w * 0.5, { tone: () => 0.42 });
    quay.contour(block, w * 0.8, w * 1.8);
  }
  if (busy) {
    /* a post for the rope and the boat that lies at it */
    const py = Y(g.narrow ? 126 : 120);
    const px = edge(py) - 9 * u * m;
    const post: Pt[] = [[px - 4 * u * m, py], [px - 3 * u * m, py - 15 * u * m], [px - 4.4 * u * m, py - 18 * u * m], [px + 4.4 * u * m, py - 18 * u * m], [px + 3 * u * m, py - 15 * u * m], [px + 4 * u * m, py]];
    const bx = Math.min(wide - 30 * u * m, edge(py) + (g.narrow ? 34 : 70) * u * m);
    const by = Y(g.narrow ? 150 : 146);
    boat(ships, w, bx, by, (g.narrow ? 52 : 62) * u * m, { way: -1 });
    quay.cut(curve([[px, py - 9 * u * m], [(px + bx) / 2, py + 12 * u * m], [bx - 22 * u * m, by - 9 * u * m]], false, 8), () => w * 1.2);
    quay.cover(post);
    quay.hatch(post, Math.PI / 2, 2.1, w * 0.55, { tone: (x) => 0.2 + 0.8 * clamp((x - px) / (4 * u * m) * 0.5 + 0.4) });
    quay.contour(post, w * 0.9, w * 1.9);
    if (!g.narrow) {
      /* two jars that wait for a ship */
      for (const [jx, high] of [[wide * 0.07, 30], [wide * 0.105, 24]] as const) {
        const jy = Y(128);
        const h = high * u;
        const jar = curve([[jx - 0.14 * h, jy], [jx - 0.34 * h, jy - 0.5 * h], [jx - 0.2 * h, jy - 0.82 * h], [jx - 0.1 * h, jy - 0.9 * h], [jx - 0.14 * h, jy - h], [jx + 0.14 * h, jy - h], [jx + 0.1 * h, jy - 0.9 * h], [jx + 0.2 * h, jy - 0.82 * h], [jx + 0.34 * h, jy - 0.5 * h], [jx + 0.14 * h, jy]], true, 5);
        quay.cover(jar);
        quay.hatch(jar, 0.15, 2.3, w * 0.55, { tone: (x) => 0.1 + 0.9 * clamp((x - jx) / (0.34 * h) * 0.5 + 0.4), bend: 0.12 });
        quay.contour(jar, w * 0.9, w * 1.9);
        for (const side of [-1, 1]) quay.cut(curve([[jx + side * 0.12 * h, jy - 0.95 * h], [jx + side * 0.3 * h, jy - 0.9 * h], [jx + side * 0.26 * h, jy - 0.7 * h]], false, 5), w * 1.1);
        lines(quay, rect(jx - 0.1 * h, jy, jx + 0.9 * h, jy + 4 * u), 0, 2, w * 0.6, { tone: () => 0.8 });
      }
    }
  }
  return { g, u, m, far, lights, water, ships, quay, edge };
}
