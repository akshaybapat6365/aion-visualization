/* Paradise and the tree. */

import { Body, Plate, TAU, chance, clamp, curve, ellipse, lerp, place, profile, smooth } from '../aion/engrave';
import type { Pt } from '../aion/engrave';
import { snakeHead } from '../crystals/snake';
import { bird } from '../paradise/beasts';
import { bush, cypress, palm, roundTree } from '../paradise/flora';
import { limb, wideTree } from './growth';
import { HUSHED, borrow, flame, night, picture, rays, spot, tuft, windings } from './kit';
import { circle } from './medal';
import type { Picture } from './medal';

/* ---------- paradise ---------- */

/** Seen from above, as on old maps: four rivers leave the spring, and every tree points away from the middle. */
export function paradiseBright(w: number): Picture {
  const { back, front } = picture();
  const at = (angle: number, r: number): Pt => [Math.cos(angle) * r, Math.sin(angle) * r];
  const [inner, outer] = [111, 129];
  /* the sea that lies round the garden */
  for (let row = 0; row < 7; row += 1) {
    const r = outer + 5 + row * 4;
    const waves = 40 - row;
    let run: Pt[] = [];
    for (let step = 0; step <= 480; step += 1) {
      const angle = (step / 480) * TAU;
      const hidden = Math.sin(angle * 7 + row * 1.9) > 0.86;
      if (hidden || step === 480) {
        if (run.length > 3) back.cut(run, w * 1.15, row % 2 ? 'shade' : 'line');
        run = [];
      } else run.push(at(angle, r + 1.1 * Math.sin(angle * waves + row)));
    }
  }
  /* the hedge */
  front.cover(circle(outer, 90));
  const random = chance(6);
  const shrubs = 46;
  for (const layer of [0, 1]) for (let shrub = layer; shrub < shrubs; shrub += 2) {
    const angle = (shrub / shrubs) * TAU;
    const [x, y] = at(angle, (inner + outer) / 2);
    const r = 9.6;
    const lobes = 9;
    const crown = Array.from({ length: lobes * 5 }, (_, index) => {
      const a = (index / (lobes * 5)) * TAU + angle;
      return [x + Math.cos(a) * r * (0.86 + 0.16 * Math.abs(Math.sin((a - angle) * lobes * 0.5))), y + Math.sin(a) * r * (0.86 + 0.16 * Math.abs(Math.sin((a - angle) * lobes * 0.5)))] as Pt;
    });
    front.halo(crown, w * 0.8);
    front.hatch(crown, 0.8, 2.2 * w, w * 0.75, { tone: (px, py) => 0.1 + ((px - x) * 0.7 + (py - y) * 0.7) / r });
    front.contour(crown, w * 0.9, w * 1.7);
    for (let curl = 0; curl < 3; curl += 1) {
      const a = random() * TAU;
      front.cut(ellipse(x + Math.cos(a) * r * 0.4, y + Math.sin(a) * r * 0.4, 2.6, 2.6, a, 0.4, 3.4, 8), w * 0.9, 'shade');
    }
  }
  const lawn = circle(inner - 4, 90);
  front.cover(lawn);
  front.contour(lawn, w, w * 1.4);
  /* the rivers */
  const quarter = Math.PI / 2;
  for (let turn = 0; turn < 4; turn += 1) {
    const angle = turn * quarter - quarter;
    const bow = 9;
    const river = new Body(place([[14, 0], [34, bow * 0.6], [58, -bow * 0.55], [84, bow * 0.7], [112, -bow * 0.4], [140, 0], [166, 1]], 0, 0, 1, 1, angle), profile([6, 7, 8, 8.8, 9.8, 11.5, 15, 21]), undefined, 110);
    front.halo(river.outline(0, 1, 60), w * 1.6);
    const flows = Math.max(4, Math.round(15 / (2.6 * w)));
    for (let flow = 0; flow < flows; flow += 1) {
      const v = lerp(-0.72, 0.72, flow / (flows - 1));
      front.broken(80, (t) => [river.at(0.03 + 0.97 * t, v + 0.08 * Math.sin(t * 30 + flow)), Math.sin(t * 17 + flow * 2.7) + 0.55], w * 1.05, flow % 2 ? 'line' : 'shade');
    }
    front.cut(river.edge(-1, 0.02, 0.86, 60), (t) => w * lerp(1.6, 0.6, smooth(0.88, 1, t)));
    front.cut(river.edge(1, 0.02, 0.86, 60), (t) => w * lerp(2.1, 0.6, smooth(0.88, 1, t)));
  }
  /* four quarters of trees */
  for (let turn = 0; turn < 4; turn += 1) {
    const middle = turn * quarter - quarter / 2;
    const plant = (offset: number, r: number, kind: 'round' | 'palm' | 'cypress' | 'bush', h: number, seed: number): void => {
      const angle = middle + offset;
      const [x, y] = at(angle, r);
      const tree = kind === 'round' ? roundTree(h, seed, w * 0.95) : kind === 'palm' ? palm(h, seed, w * 0.95) : kind === 'cypress' ? cypress(h, seed, w * 0.95) : bush(h, seed, w * 0.95);
      front.add(borrow(tree), x, y, 1, 1, angle + quarter);
    };
    const kinds = turn % 2 ? (['cypress', 'palm', 'cypress'] as const) : (['palm', 'round', 'palm'] as const);
    plant(-0.41, 58, kinds[0], kinds[0] === 'palm' ? 44 : 43, 3 + turn);
    plant(0.41, 58, kinds[2], kinds[2] === 'palm' ? 44 : 43, 8 + turn);
    plant(0, 47, turn % 2 ? 'round' : kinds[1], 54, 12 + turn);
    plant(-0.2, 90, 'bush', 8, 4 + turn);
    plant(0.2, 90, 'bush', 8, 9 + turn);
    for (const [offset, r] of [[-0.3, 40], [0.3, 40], [0, 34], [-0.52, 50], [0.52, 50]] as const) {
      const [x, y] = at(middle + offset, r);
      const blades = new Plate();
      tuft(blades, w, 0, 0, 6.5, 3 + turn);
      front.add(blades, x, y, 1, 1, middle + offset + quarter);
    }
  }
  /* the spring */
  front.cover(circle(23, 40));
  for (const [r, weight] of [[21, 1.9], [17, 1.1]] as const) front.contour(circle(r, 40), w * weight * 0.8, w * weight * 1.2);
  for (let joint = 0; joint < 16; joint += 1) front.cut([at((joint / 16) * TAU, 17), at((joint / 16) * TAU, 21)], () => w);
  rays(front, 0, 0, 4, 15.5, 24, w * 1.5, { short: 0.62, taper: 0.7 });
  spot(front, 0, 0, 4, 'accent');
  return { back, front };
}

/** The gate is barred: a serpent lies across it, and behind it steps go down into the rock. */
export function paradiseDark(w: number): Picture {
  const { back, front } = picture();
  night(back, w, { gap: 2.9, tone: (_, y) => (y < -60 ? 1 : -1) });
  /* trees that look over the wall */
  for (const [x, h, kind, seed] of [[-122, 58, 0, 4], [-84, 66, 1, 7], [-46, 52, 0, 9], [44, 54, 0, 12], [84, 68, 1, 15], [120, 56, 0, 18], [0, 44, 1, 21]] as const) {
    front.add(borrow(kind ? cypress(h, seed, w) : roundTree(h, seed, w)), x, -84, 1, 1, 0, HUSHED);
  }
  const foot = 92;
  const top = -88;
  const wall: Pt[] = [[-170, top], [170, top], [170, foot], [-170, foot]];
  front.cover(wall);
  const random = chance(31);
  /* courses of dressed stone */
  const courses = 9;
  const high = (foot - top) / courses;
  for (let course = 0; course < courses; course += 1) {
    const y = top + course * high;
    front.cut([[-160, y], [160, y]], () => w * (course === 0 ? 2.2 : 1.2));
    let x = -164 + (course % 2) * 16;
    while (x < 164) {
      const long = lerp(26, 40, random());
      const block: Pt[] = [[x, y], [x + long, y], [x + long, y + high], [x, y + high]];
      front.cut([[x, y], [x, y + high]], () => w * 1.1);
      const dark = random();
      front.hatch(block, dark < 0.5 ? 0 : 1.1, 2.7 * w, w * 0.72, { tone: (px, py) => 0.42 + dark * 0.4 + ((px - x) / long + (py - y) / high - 1) * 0.55, ink: 'shade' });
      x += long;
    }
  }
  /* coping */
  const coping: Pt[] = [[-170, top - 9], [170, top - 9], [170, top], [-170, top]];
  front.halo(coping, w);
  front.hatch(coping, 0, 2.2 * w, w * 0.8, { tone: () => 0.5 });
  front.contour(coping, w * 1.1, w * 1.9);

  /* the arch */
  const [gx, spring, r] = [4, -6, 55];
  const arch = (k: number, cx = gx, cy = spring, floor = foot): Pt[] => [[cx - r * k, floor], [cx - r * k, cy], ...ellipse(cx, cy, r * k, r * k, 0, Math.PI, TAU, 40), [cx + r * k, cy], [cx + r * k, floor]];
  const ring = arch(1.3);
  front.halo(ring, w * 1.8);
  front.hatch(ring, 0.9, 2.2 * w, w * 0.75, { tone: (x, y) => 0.16 + 0.34 * smooth(-40, 70, x) + 0.2 * smooth(-70, 60, y) });
  const stones = 13;
  for (let stone = 0; stone <= stones; stone += 1) {
    const angle = Math.PI + (stone / stones) * Math.PI;
    front.cut([[gx + Math.cos(angle) * r, spring + Math.sin(angle) * r], [gx + Math.cos(angle) * r * 1.3, spring + Math.sin(angle) * r * 1.3]], () => w * 1.5);
  }
  for (const side of [-1, 1]) for (let row = 1; row < 5; row += 1) front.cut([[gx + side * r, spring + row * 20], [gx + side * r * 1.3, spring + row * 20]], () => w * 1.5);
  front.cut(arch(1.3), () => w * 2);
  /* what lies behind it: a stair that sinks away */
  const hole = arch(1);
  front.cover(hole);
  const flee: Pt = [gx + 2, 26];
  const near = (k: number): Pt[] => hole.map(([x, y]) => [lerp(flee[0], x, k), lerp(flee[1], y, k)] as Pt);
  const depth = [1, 0.8, 0.655, 0.545, 0.46, 0.39, 0.33, 0.28];
  depth.forEach((k, index) => {
    const next = depth[index + 1];
    const mouth = near(k);
    if (next === undefined) return;
    const beyond = near(next);
    const last = mouth.length - 1;
    /* the tread */
    const tread: Pt[] = [mouth[0], mouth[last], beyond[last], beyond[0]];
    front.hatch(tread, 0, lerp(2.2, 3, index / 7) * w, w * lerp(0.95, 0.7, index / 7), { tone: (x, y) => lerp(0.6, 0.2, index / 7) + 0.35 * smooth(beyond[0][1], mouth[0][1], y) - 0.12 * Math.sin(x * 0.2), ink: index < 4 ? 'line' : 'shade' });
    /* the rock of the walls, darker with every step */
    const many = Math.round(lerp(74, 34, index / 7) / clamp(w, 1, 1.6));
    for (let line = 0; line <= many; line += 1) {
      const spot2 = (line / many) * last;
      const slot = Math.min(last - 1, Math.floor(spot2));
      const pick = (shape: readonly Pt[]): Pt => [lerp(shape[slot][0], shape[slot + 1][0], spot2 - slot), lerp(shape[slot][1], shape[slot + 1][1], spot2 - slot)];
      const [a, b] = [pick(mouth), pick(beyond)];
      const from = random() * 0.5;
      const to = lerp(0.6, 1, random());
      if (random() < 0.22 + index * 0.07) continue;
      front.cut([[lerp(a[0], b[0], from), lerp(a[1], b[1], from)], [lerp(a[0], b[0], to), lerp(a[1], b[1], to)]], w * lerp(1.1, 0.7, index / 7), index < 3 ? 'line' : 'shade');
    }
    if (index) {
      front.cut([mouth[0], mouth[last]], () => w * lerp(2.3, 1, index / 7), 'line');
      const rough = mouth.map(([x, y], point) => [x + 1.6 * k * Math.sin(point * 2.1 + index), y + 1.6 * k * Math.cos(point * 1.7 + index * 2)] as Pt);
      front.cut(rough, () => w * lerp(1.2, 0.7, index / 7), index < 4 ? 'line' : 'shade');
    }
  });
  front.cover(near(0.28));
  front.cut(hole, () => w * 2.4);

  /* the ground before the gate */
  const ground: Pt[] = [[-170, foot], [170, foot], [170, 170], [-170, 170]];
  front.cover(ground);
  front.cut([[-160, foot], [160, foot]], () => w * 1.8);
  for (let row = 1; row * 2.9 * w < 70; row += 1) {
    const y = foot + row * 2.9 * w;
    front.broken(60, (t) => {
      const x = lerp(-156, 156, t);
      return [[x, y + Math.sin(x * 0.05 + row)] as Pt, 0.36 + 0.34 * Math.sin(x * 0.035 + row * 1.3) - [0.1, 0.55, 0.32][row % 3]];
    }, w * 0.95, 'shade');
  }
  for (const [x, y, h, seed] of [[-138, 100, 13, 2], [-118, 104, 10, 4], [136, 100, 12, 6], [104, 140, 11, 8], [-60, 146, 11, 3], [20, 148, 10, 5]] as const) tuft(front, w, x, y, h, seed);
  /* the serpent */
  const [hx, hy] = [-54, 22];
  const snake = new Body([[150, 126], [124, 134], [100, 122], [82, 104], [58, 100], [40, 116], [20, 128], [-4, 118], [-22, 102], [-46, 104], [-64, 122], [-90, 130], [-114, 114], [-116, 90], [-100, 72], [-92, 50], [-78, 30], [hx, hy]], profile([1.2, 5, 8.6, 10.6, 11.6, 12, 12, 12, 11.6, 11, 10, 9, 8.4]), undefined, 330);
  front.halo(snake.outline(0, 1, 160), w * 2.6);
  windings(front, w, snake, { size: Math.max(6.4, 4.6 * w), pieces: 56 });
  const skull = snakeHead(10.4, w * 1.05, 0.1, true);
  front.add(borrow(skull), hx - 4, hy + 0.5, 1, 1, 0.04);
  spotEye(front, w, hx + 19, hy - 4.6);
  return { back, front };
}

/** The one gold spark of this side: the open eye. */
function spotEye(plate: Plate, w: number, x: number, y: number): void {
  spot(plate, x, y, 4.2, 'gap');
  spot(plate, x, y, 3.1, 'accent');
  plate.cut([[x, y - 2.4], [x, y + 2.4]], () => w * 0.9, 'gap');
}

/* ---------- the tree ---------- */

/** A white dove: the bird of the chapters, printed light, so that it stands out from the leaves. */
function dove(plate: Plate, w: number, x: number, y: number, size: number, side: 1 | -1, flap: number): void {
  const placed = new Plate().add(borrow(bird(size, w * 1.05, flap)), x, y, side, 1, side * -0.12);
  let first = true;
  for (const { ink, data } of placed.cuts) {
    if (ink !== 'cover') plate.cuts.push({ ink: 'gap', data });
    else {
      const shape: Pt[] = Array.from({ length: data.length / 2 }, (_, index) => [data[index * 2], data[index * 2 + 1]]);
      plate.halo(shape, w * (first ? 4.5 : 1.3));
      first = false;
      plate.hatch(shape, 0.3, w, w * 1.5, { ink: 'line' });
      plate.contour(shape, w * 1.2, w * 1.8);
    }
  }
}

/** From a grain grows a tree in which the birds live. */
export function treeBright(w: number): Picture {
  const { back, front } = picture();
  rays(back, -94, -98, 34, 380, 92, w * 1.05, { ink: 'shade', short: 0.62, taper: 0.4 });
  /* the sun */
  const [sx, sy, sr] = [-94, -98, 18];
  front.cover(circle(sr * 1.7, 40, sx, sy));
  front.contour(circle(sr, 44, sx, sy), w * 1.4, w * 2.2);
  front.contour(circle(sr - 3.4, 44, sx, sy), w * 0.8, w);
  rays(front, sx, sy, sr + 3, sr * 1.75, 24, w * 1.6, { ink: 'line', short: 0.55, taper: 0.7 });
  /* the hill */
  const ground = curve([[-172, 122], [-110, 112], [-50, 107], [0, 106], [54, 108], [112, 113], [172, 124]], false, 7);
  front.cover([...ground, [172, 172], [-172, 172]]);
  front.cut(ground, () => w * 1.7);
  for (let row = 1; row * 3.1 * w < 60; row += 1) {
    front.broken(70, (t) => {
      const x = lerp(-156, 156, t);
      const y = 106 + 16 * (Math.abs(x) / 172) ** 1.7 + row * 3.1 * w;
      const shadow = Math.exp(-((x - 22) ** 2 / 5200)) * (row < 7 ? 1 : 0.4);
      return [[x, y + 0.8 * Math.sin(x * 0.07 + row)] as Pt, 0.12 + 0.55 * shadow + 0.24 * Math.sin(x * 0.05 + row * 1.6) - [0.1, 0.5, 0.3][row % 3]];
    }, w * 0.95, row % 2 ? 'shade' : 'line');
  }
  const seats = wideTree(front, w, { x: 8, y: 110, h: 212, wide: 236, leaf: 13.4, seed: 5 });
  /* the birds */
  /* some are just coming down on the highest twigs */
  for (const [index, up, size, side, flap] of [[1, 12, 31, 1, 0.9], [2, 15, 32, -1, 0.7], [3, 12, 31, -1, 1]] as const) dove(front, w, seats[index][0], seats[index][1] - up, size, side, flap);
  for (const [x, y, size, side, flap] of [[-126, -2, 32, 1, 0.8], [134, 30, 29, -1, 0.6], [-70, 60, 30, 1, 0.7], [84, 66, 31, -1, 0.8]] as const) dove(front, w, x, y, size, side, flap);
  for (const [x, y, h, seed] of [[-122, 118, 12, 3], [-92, 124, 10, 5], [118, 120, 12, 7], [88, 134, 10, 9], [-40, 140, 11, 2], [-74, 146, 9, 6], [104, 146, 9, 8]] as const) tuft(front, w, x, y, h, seed);
  /* the seed */
  const [ox, oy] = [40, 134];
  front.cover(ellipse(ox, oy, 26, 14, 0, 0, TAU, 30));
  rays(front, ox, oy - 1, 11, 23, 18, w * 1.5, { short: 0.5, taper: 0.7 });
  const grain = place(curve([[-8, 0], [-4, -5], [3, -5.4], [9, -0.6], [3, 4.6], [-4, 4.4]], true, 6), ox, oy, 1.05, 1.05, -0.5);
  front.halo(grain, w);
  front.contour(grain, w * 1.4, w * 2.1, 'accent');
  front.hatch(grain, 0.9, 1.6 * w, w * 0.9, { ink: 'accent', tone: (x, y) => 0.2 + ((x - ox) + (y - oy)) / 12 });
  return { back, front };
}

/** Under the same tree: the roots go down to a cave of fire. */
export function treeDark(w: number): Picture {
  const { back, front } = picture();
  const soil = -46;
  night(back, w, { gap: 2.9, tone: (_, y) => (y < soil ? 1 : -1) });
  /* the layers of the earth */
  const crest = (x: number): number => soil + 7 * (x / 160) ** 2 + 1.6 * Math.sin(x * 0.06);
  const earth = Array.from({ length: 49 }, (_, index) => {
    const x = lerp(-172, 172, index / 48);
    return [x, crest(x)] as Pt;
  });
  front.cover([...earth, [172, 172], [-172, 172]]);
  const cave = curve([[-118, 172], [-126, 122], [-112, 86], [-88, 72], [-68, 52], [-40, 56], [-14, 42], [16, 49], [44, 45], [68, 60], [96, 70], [114, 94], [126, 126], [118, 172]], false, 4);
  const open = [...cave, [118, 172] as Pt, [-118, 172] as Pt];
  const bends = [0, 21, 47, 74, 104, 140];
  const layer = (index: number, x: number): number => crest(x) + bends[index] + (index ? 5 * Math.sin(x * (0.022 + index * 0.004) + index * 2.1) : 0);
  for (let index = 0; index < bends.length; index += 1) {
    const rows = Math.round(((bends[index + 1] ?? 210) - bends[index]) / (2.7 * w));
    for (let row = 0; row < rows; row += 1) {
      const k = row / rows;
      front.broken(110, (t) => {
        const x = lerp(-157, 157, t);
        const y = index + 1 < bends.length ? lerp(layer(index, x), layer(index + 1, x), k) : layer(index, x) + row * 2.7 * w;
        const depth = [0.62, 0.34, 0.74, 0.3, 0.66, 0.4][index];
        return [[x, y], row === 0 ? 1 : depth + 0.3 * Math.sin(x * 0.09 + row * 1.7 + index) - [0.12, 0.5, 0.3, 0.7][row % 4]];
      }, w * (row === 0 ? 1.5 : 0.95), row === 0 ? 'line' : 'shade');
    }
  }
  /* pebbles in the ground */
  const random = chance(23);
  for (let stone = 0; stone < 26; stone += 1) {
    const x = lerp(-148, 148, random());
    const y = lerp(-20, 150, random());
    if (Math.abs(x) < 130 && y > 34) continue;
    const r = lerp(2.6, 6, random());
    const shape = ellipse(x, y, r * 1.3, r * 0.85, random() - 0.5, 0, TAU, 16).slice(0, -1);
    front.halo(shape, w * 0.8);
    front.contour(shape, w * 0.9, w * 1.6);
  }
  /* the cave */
  front.cover(open);
  front.cut(cave, () => w * 4.6, 'gap');
  front.cut(cave, (t) => w * lerp(1.6, 2.4, t));
  front.cut(cave.map(([x, y]) => [x * 0.955, y + 6.5] as Pt), w * 1.1, 'shade');
  front.cut(cave.map(([x, y]) => [x * 0.91, y + 12.5] as Pt), w * 0.9, 'shade');
  /* fire on the floor of the cave: gray behind, bright in front, gold at its heart */
  const flames: [number, number, number, number][] = [];
  for (let index = 0; index < 9; index += 1) flames.push([lerp(-96, 96, index / 8), 143, lerp(38, 56, Math.abs(Math.sin(index * 1.9 + 0.4))), 60 + index]);
  for (const [x, y, h, seed] of flames) flame(front, w, x, y, h, { seed, ink: 'shade', inner: 'shade', lean: 0.1 * Math.sin(seed) });
  for (const [x, y, h, seed] of [[-70, 146, 50, 3], [-37, 152, 60, 9], [38, 152, 62, 14], [72, 146, 48, 21], [-98, 138, 34, 27], [98, 138, 34, 33]] as const) flame(front, w, x, y, h, { seed, lean: 0.08 * Math.sin(seed) });
  flame(front, w, 0, 155, 80, { seed: 5, inner: 'accent' });

  /* the roots */
  const roots: [number, number, number, number, number][] = [
    [-0.1, 2.86, 48, 4.6, 5], [0.1, 0.28, 48, 4.6, 8], [-0.07, 2.3, 56, 5.6, 11], [0.07, 0.86, 56, 5.6, 14], [0, 1.58, 60, 6.4, 17],
  ];
  for (const [x, angle, long, wide, seed] of roots) limb(front, w, [x * 100, soil + 6], angle, { long, wide, depth: 2, seed, open: 0.4, wind: 0.22, pull: { angle: Math.PI / 2, by: 0.09 } });
  /* the tree above, small */
  wideTree(front, w, { x: 0, y: soil + 2, h: 98, wide: 130, leaf: Math.max(8, 7.4 * w), seed: 5, rows: 0.9 });
  for (const [x, h, seed] of [[-128, 9, 3], [-96, 8, 5], [-62, 8, 6], [60, 8, 7], [94, 9, 8], [126, 8, 9]] as const) tuft(front, w, x, crest(x) + 1, h, seed);
  return { back, front };
}
