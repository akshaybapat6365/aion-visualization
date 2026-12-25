/* From the laboratories of the 19th century to the house by the lake. */

import { Plate as Cloth } from '../crystals/engrave';
import { arm, cloth, head, leg, scientist } from '../crystals/people';
import { book } from '../../../engravings/vignettes';
import { bentTree, chapel, wind } from './early';
import type { Draw } from './early';
import { peaks } from './middle';
import { Burin, TAU, arch, box, chance, clamp, curve, ellipse, lerp, rise } from './tools';
import type { Pt } from './tools';

/** A tall house of a town with several floors, a cornice and a steep roof with dormers. */
function townHouse(b: Burin, x: number, y: number, wide: number, tall: number, floors: number, bays: number, seed: number, high = 18): void {
  const top = y - tall;
  const random = chance(seed);
  b.roof([[x - 2, top], [x + 6, top - high], [x + wide - 6, top - high], [x + wide + 2, top]], 0.5);
  for (let index = 0; index < Math.max(1, bays - 2); index += 1) {
    const cx = lerp(x, x + wide, (index + 1) / (Math.max(1, bays - 2) + 1));
    b.wall([[cx - 4, top - 1], [cx - 4, top - 9], [cx, top - 14], [cx + 4, top - 9], [cx + 4, top - 1]]).hole(box(cx - 1.8, top - 8, cx + 1.8, top - 2), 0.8);
  }
  const chimney = lerp(x + 10, x + wide - 14, random());
  b.wall(box(chimney, top - high - 10, chimney + 6, top - high + 2), rise(chimney, chimney + 6, 0.1, 0.9));
  b.wall(box(x, top, x + wide, y), rise(x - wide * 0.3, x + wide * 1.2, 0, 0.62));
  b.wall(box(x - 2.4, top - 2.6, x + wide + 2.4, top + 1.4), undefined, { thick: 1.5 });
  for (let floor = 0; floor < floors; floor += 1) {
    const sill = lerp(top, y, (floor + 0.72) / floors);
    const last = floor === floors - 1;
    for (let bay = 0; bay < bays; bay += 1) {
      const cx = lerp(x, x + wide, (bay + 0.5) / bays);
      if (last && bay === Math.floor(bays / 2)) b.hole(arch(cx, y, 4.2, y - 9, 7), 1.2);
      else {
        b.hole(box(cx - 2.6, sill - 9.6, cx + 2.6, sill), 0.95);
        b.line([[cx, sill - 9.6], [cx, sill]], 0.55, 'shade').line([[cx - 4, sill + 1], [cx + 4, sill + 1]], 1);
      }
    }
    if (!last) b.line([[x, lerp(top, y, (floor + 1) / floors)], [x + wide, lerp(top, y, (floor + 1) / floors)]], 0.7, 'shade');
  }
}

/** A works with chimneys, and before it somebody who measures and weighs matter. */
export const laboratory: Draw = (b) => {
  const { k, w } = b;
  /* the works */
  for (const [x, top, half, seed] of [[-128, -150, 7, 3], [-98, -176, 8, 8]] as const) {
    b.smoke(x, top - 3, 54, 62, 26, seed, 6);
    b.wall([[x - half, 0], [x - half * 0.66, top], [x + half * 0.66, top], [x + half, 0]], rise(x - half, x + half, -0.05, 1), { thick: 1.8 });
    b.wall(box(x - half, top - 4, x + half, top + 3), undefined, { thick: 1.4 });
    b.stones(x - half * 0.6, top + 8, x + half * 0.3, -40, 6, 8, seed, 0.4);
  }
  for (let bay = 0; bay < 5; bay += 1) {
    const x = -160 + bay * 34;
    b.wall([[x, 0], [x, -44], [x + 8, -66], [x + 34, -44], [x + 34, 0]], rise(x - 20, x + 60, 0, 0.7));
    b.line([[x + 8, -66], [x + 34, -44]], 1.8);
    b.windows(x + 3, x + 31, -16, 2, 4.4, 17, 'round');
  }
  /* table with glasses and a scale */
  b.wall(box(28, -44, 104, -39), undefined, { thick: 1.8 });
  for (const x of [33, 94]) b.wall(box(x, -39, x + 5, 0), rise(x, x + 5, 0.1, 0.9));
  b.wall(box(38, -39, 94, -28), (x) => 0.2 + (x - 38) / 120);
  const flask = (x: number, r: number, neck: number): void => {
    const shape: Pt[] = [[x - 2, -44 - r * 1.9 - neck], [x - 2, -44 - r * 1.8], ...Array.from({ length: 21 }, (_, index) => {
      const angle = -Math.PI / 2 - 0.34 - (index / 20) * (TAU - 0.68);
      return [x + Math.cos(angle) * r, -44 - r + Math.sin(angle) * r] as Pt;
    }), [x + 2, -44 - r * 1.8], [x + 2, -44 - r * 1.9 - neck]];
    b.plate.cover(b.on(shape));
    b.plate.hatch(b.on(shape), 0, 2.2, w * 0.7, { tone: (px, py) => (py / k > -44 - r * 0.9 ? 0.3 + (px / k - x) / (1.4 * r) : 0) });
    b.plate.contour(b.on(shape), w * 0.8, w * 1.6);
    b.line([[x - 3.4, -44 - r * 1.9 - neck], [x + 3.4, -44 - r * 1.9 - neck]], 1.4);
  };
  flask(46, 10, 12);
  flask(66, 7, 17);
  b.line([[88, -44], [88, -78]], 1.8).line([[74, -76], [102, -72]], 1.5);
  for (const [x, y] of [[74, -76], [102, -72]] as const) {
    b.line([[x, y], [x - 6, y + 18]], 0.7).line([[x, y], [x + 6, y + 18]], 0.7);
    b.wall(ellipse(x, y + 18, 7.6, 3.4, 0, 0, Math.PI, 10), () => 0.5);
  }
  b.bring(scientist(112 * k, w), 6, 3);
};

/** The house of a pastor on the shore, with its church behind it. One window is lit. */
export const birthHouse: Draw = (b) => {
  peaks(b, [[196, -84], [268, -112], [330, -76]], 2, 12);
  const right = new Burin(b.k, b.w);
  chapel({ tower: 100, long: 46, round: true, seed: 17 })(right);
  b.bring(right.plate, 134, 0);
  b.tree('round', 92, 0, 66, 23).tree('bush', 112, 3, 17, 4);
  /* the parsonage */
  b.wall([[36, 0], [36, -60], [64, -68], [64, -6]], () => 0.8, { angle: Math.PI / 2, gap: 2.4 });
  b.roof([[0, -98], [40, -56], [68, -65], [30, -106]], 0.55, 1.1);
  b.wall([[-36, 0], [-36, -60], [0, -98], [36, -60], [36, 0]], rise(-66, 74, 0, 0.6), { thick: 1.9 });
  b.line([[-41, -55], [0, -100], [41, -55]], 2.2);
  b.wall(box(16, -100, 23, -84), rise(16, 24, 0.1, 0.9)).smoke(19, -102, 34, 20, 9, 5, 3);
  for (const y of [-60, -32]) b.line([[-36, y], [36, y]], 0.8, 'shade');
  for (const [x, y] of [[-23, -38], [23, -38], [-23, -10], [23, -10]] as const) {
    b.hole(box(x - 4, y - 13, x + 4, y), 1.1).line([[x, y - 13], [x, y]], 0.7);
    for (const side of [-1, 1]) b.wall(box(x + side * 7.4 - 2.6, y - 13, x + side * 7.4 + 2.6, y), () => 0.6, { gap: 2, thick: 1 });
  }
  b.hole(box(-5, -20, 5, 0), 1.3).line([[-5, -13], [5, -13]], 0.7);
  /* the lit window */
  const lit = box(-5.5, -54, 5.5, -38);
  b.wall(lit, undefined, { ink: 'accent', thin: 1.6, thick: 2 });
  b.plate.hatch(b.on(lit), Math.PI / 2, 2.4, b.w * 0.9, { ink: 'accent', tone: () => 0.9 });
  b.line([[0, -54], [0, -38]], 1.8, 'gap').line([[-5.5, -46], [5.5, -46]], 1.8, 'gap');
  b.line([[0, -54], [0, -38]], 1, 'accent').line([[-5.5, -46], [5.5, -46]], 1, 'accent');
  b.hole(ellipse(0, -76, 4, 4, 0, 0, TAU, 12).slice(0, -1), 1.1);
  /* garden fence and the lake */
  for (let post = 0; post < 7; post += 1) b.wall([[66 + post * 6, 1], [66 + post * 6, -13], [67.6 + post * 6, -16], [69.2 + post * 6, -13], [69.2 + post * 6, 1]], undefined, { thick: 1.1 });
  b.line([[63, -9], [106, -9]], 1);
  b.water(-60, 250, 7, 18, 14, 3);
};

/** A railway that crosses a valley under the mountains. */
export const railway: Draw = (b) => {
  peaks(b, [[-150, -132], [64, -170], [-44, -196], [158, -138], [-206, -96], [212, -98]], 2, 21);
  const deck = -58;
  for (let bay = 0; bay < 9; bay += 1) {
    const x = -162 + bay * 36;
    b.wall(box(x, deck, x + 36, 2), (px) => (px - x > 27 ? 0.75 : 0.18), { gap: 2.7, thick: 1.1 });
    b.plate.cover(b.on(arch(x + 18, 4, 12.5, -32, 12)));
    b.line(arch(x + 18, 2, 12.5, -32, 12), 1.4);
  }
  b.wall(box(-170, deck - 5, 170, deck), undefined, { thick: 1.6 });
  const y = deck - 5;
  /* wagons */
  for (const x of [-108, -62, -16]) {
    b.wall(box(x, y - 22, x + 41, y - 5), rise(x - 10, x + 70, 0.05, 0.7)).wall([[x - 2, y - 22], [x + 3, y - 26], [x + 38, y - 26], [x + 43, y - 22]], () => 0.5);
    b.windows(x + 2, x + 39, y - 10, 5, 2.5, 7.4, 'flat');
    for (const wx of [x + 8, x + 33]) b.plate.form(b.on(ellipse(wx, y - 3, 3.4, 3.4, 0, 0, TAU, 14).slice(0, -1)), b.w, b.w * 1.5);
  }
  /* engine */
  b.wall(box(32, y - 28, 52, y - 5), rise(30, 56, 0.1, 0.8)).wall(box(29, y - 31, 55, y - 28), undefined, { thick: 1.3 }).hole(box(38, y - 24, 46, y - 16));
  b.wall([[52, y - 20], [86, y - 20], [90, y - 13], [86, y - 6], [52, y - 6]], (_, py) => 0.1 + (py - y + 20) / 14, { thick: 1.8 });
  b.wall([[76, y - 20], [75, y - 32], [72, y - 36], [84, y - 36], [81, y - 32], [80, y - 20]], rise(74, 82, 0, 1));
  b.wall(ellipse(63, y - 20, 4, 5, 0, Math.PI, TAU, 8), () => 0.4);
  for (const [x, r] of [[40, 5.4], [54, 5.4], [70, 3.6], [82, 3.6]] as const) b.plate.form(b.on(ellipse(x, y - r, r, r, 0, 0, TAU, 18).slice(0, -1)), b.w, b.w * 1.7);
  b.smoke(78, y - 38, 34, -128, 26, 9, 7);
};

/** The town by the lake: the church with its two towers, houses, and doctors' windows. */
export const zurich: Draw = (b) => {
  townHouse(b, -150, 0, 48, 78, 4, 4, 5);
  townHouse(b, 100, 0, 50, 84, 4, 4, 9);
  for (const x of [-40, 6]) {
    b.wall(box(x, -128, x + 32, -30), rise(x, x + 32, -0.04, 1), { thick: 1.9 });
    b.stones(x + 1, -96, x + 19, -40, 8, 13, x + 60, 0.4);
    b.windows(x + 2, x + 30, -104, 2, 4, 18, 'point').windows(x + 2, x + 30, -74, 2, 3, 13, 'round');
    b.wall(box(x - 2, -132, x + 34, -128), undefined, { thick: 1.5 });
    b.mass([[x, -132], [x + 1, -143], [x + 9, -152], [x + 14, -160], [x + 18, -160], [x + 23, -152], [x + 31, -143], [x + 32, -132]], (px, py) => 0.1 + (px - x) / 36 + (py + 132) / 120, { angle: 1.35 });
    b.line([[x + 16, -160], [x + 16, -174]], 1.6);
  }
  b.wall([[-44, 0], [-44, -52], [20, -74], [44, -52], [44, 0]].map(([x, y]) => [x === 20 ? 0 : x, y] as Pt), rise(-60, 60, 0, 0.6), { thick: 1.8 });
  b.hole(arch(0, 0, 9, -17, 10), 1.5).windows(-40, -12, -14, 2, 3.4, 17, 'round').windows(12, 40, -14, 2, 3.4, 17, 'round');
  b.hole(ellipse(0, -48, 5, 5, 0, 0, TAU, 14).slice(0, -1), 1.2);
  townHouse(b, -100, 2, 42, 62, 3, 3, 14);
  townHouse(b, 54, 2, 42, 58, 3, 3, 21);
  /* street lamps */
  for (const x of [-56, 50]) b.line([[x, 4], [x, -32]], 1.8).wall([[x - 3, -33], [x - 4, -42], [x + 4, -42], [x + 3, -33]]).line([[x - 5, -42], [x, -47], [x + 5, -42]], 1.4);
};

/** A large clinic in a park. */
export const clinic: Draw = (b) => {
  b.tree('round', -170, 0, 70, 6).tree('round', 172, 0, 62, 11);
  const wing = (x0: number, x1: number, top: number, bays: number): void => {
    b.roof([[x0 - 3, top], [x0 + 9, top - 20], [x1 - 9, top - 20], [x1 + 3, top]], 0.46);
    b.wall(box(x0, top, x1, 0), rise(x0 - 60, x1 + 60, 0, 0.62), { thick: 1.7 });
    b.wall(box(x0 - 2, top - 2, x1 + 2, top + 1.6), undefined, { thick: 1.4 });
    for (let floor = 0; floor < 3; floor += 1) {
      b.windows(x0 + 2, x1 - 2, lerp(top, 0, (floor + 0.76) / 3), bays, 2.5, 10, floor === 0 ? 'round' : 'flat');
      if (floor) b.line([[x0, lerp(top, 0, floor / 3)], [x1, lerp(top, 0, floor / 3)]], 0.7, 'shade');
    }
  };
  wing(-142, -34, -58, 8);
  wing(34, 142, -58, 8);
  wing(-154, -122, -70, 2);
  wing(122, 154, -70, 2);
  /* middle part with a clock and a small tower */
  b.wall([[-38, 0], [-38, -78], [0, -100], [38, -78], [38, 0]], rise(-50, 60, 0, 0.7), { thick: 1.9 });
  b.line([[-42, -75], [0, -102], [42, -75]], 2);
  b.wall(box(-9, -124, 9, -98), rise(-9, 10, 0, 0.9)).wall([[-12, -124], [0, -146], [12, -124]], rise(-10, 12, 0.05, 0.9), { angle: 1.25 }).line([[0, -146], [0, -156]], 1.4);
  b.plate.form(b.on(ellipse(0, -82, 6.5, 6.5, 0, 0, TAU, 22).slice(0, -1)), b.w, b.w * 1.6);
  b.line([[0, -82], [0, -87]], 1.1).line([[0, -82], [3.4, -80]], 1.1);
  b.windows(-34, 34, -48, 5, 3, 13, 'round').windows(-34, -12, -20, 2, 3, 12, 'flat').windows(12, 34, -20, 2, 3, 12, 'flat');
  b.hole(arch(0, 0, 7.6, -15, 9), 1.4);
  b.wall(box(-15, -4, 15, 1), undefined, { thick: 1.4 });
  b.tree('bush', -72, 3, 15, 4).tree('bush', 78, 3, 16, 9).tree('bush', 104, 3, 12, 13);
};

/** A couch with a patterned rug, and behind its head the armchair of the doctor. */
export const couch: Draw = (b) => {
  /* the armchair stands behind the head of the couch */
  b.mass([[-104, -4], [-108, -44], [-102, -78], [-84, -86], [-66, -78], [-60, -44], [-62, -4]], (x) => 0.1 + (x + 104) / 60, { thick: 2 });
  for (const [x, y] of [[-92, -66], [-76, -66], [-84, -56], [-94, -46], [-74, -46]] as const) b.plate.contour(b.on(ellipse(x, y, 1.6, 1.6, 0, 0, TAU, 8).slice(0, -1)), b.w * 0.7, b.w);
  b.mass([[-116, -2], [-119, -34], [-110, -42], [-100, -36], [-98, -2]], (x) => 0.1 + (x + 116) / 26, { thick: 1.8 }).mass([[-70, -2], [-72, -36], [-62, -42], [-53, -34], [-54, -2]], (x) => 0.1 + (x + 72) / 22, { thick: 1.8 });
  b.wall(box(-100, -28, -70, -16), () => 0.3);
  /* the couch: high at the head */
  b.mass([[-44, -8], [-48, -40], [-38, -62], [-22, -62], [-10, -44], [20, -37], [92, -36], [104, -28], [104, -8]], undefined, { thick: 2.1 });
  const top = (x: number): number => (x < -10 ? lerp(-62, -44, clamp((x + 24) / 14)) : lerp(-44, -36, clamp((x + 10) / 40)));
  for (let row = 0; row < 4; row += 1) {
    b.stroke(Array.from({ length: 24 }, (_, index) => {
      const x = lerp(-42 + row, 102, index / 23);
      return [x, lerp(Math.max(top(x), -50) + 4, -12, (row + 0.5) / 4)] as Pt;
    }), 0.9, row % 2 ? 'shade' : 'line');
  }
  for (let mark = 0; mark < 15; mark += 1) {
    const x = -34 + mark * 9.2;
    const y = Math.max(top(x), -48) * 0.5 - 10;
    b.plate.contour(b.on([[x - 3.2, y], [x, y - 6], [x + 3.2, y], [x, y + 6]]), b.w * 0.8, b.w * 1.2, mark % 2 ? 'shade' : 'line');
  }
  for (let fringe = 0; fringe < 48; fringe += 1) b.line([[-43 + fringe * 3.1, -8], [-43.4 + fringe * 3.1, -3]], 0.7, 'shade');
  /* pillow */
  b.mass([[-46, -54], [-40, -72], [-22, -74], [-8, -56], [-14, -46], [-34, -48]], (x, y) => 0.05 + (x + 40) / 60 + (y + 60) / 60, { thick: 1.8 });
  for (const x of [-38, 98]) b.wall(box(x, -4, x + 5, 3), () => 0.6);
  /* small table with old figures */
  b.wall(box(122, -46, 164, -42), undefined, { thick: 1.7 }).line([[126, -42], [128, 2]], 2).line([[160, -42], [158, 2]], 2);
  for (const [x, tall] of [[131, 24], [143, 32], [155, 20]] as const) {
    b.wall([[x - 3.6, -46], [x - 2.6, -46 - tall * 0.62], [x + 2.6, -46 - tall * 0.62], [x + 3.6, -46]], rise(x - 4, x + 4, 0, 1));
    b.plate.form(b.on(ellipse(x, -46 - tall * 0.8, 2.8, tall * 0.2, 0, 0, TAU, 12).slice(0, -1)), b.w, b.w * 1.5);
  }
  b.wall([[-124, 4], [-112, -1], [168, -1], [176, 4]], () => 0.4, { angle: 0, gap: 2 });
};

/** Somebody with a lantern on old steps that lead down to the water. */
export const descent: Draw = (b) => {
  const { k, w } = b;
  /* the gate in the rock */
  const rock: Pt[] = curve([[-96, 2], [-88, -40], [-66, -78], [-34, -104], [6, -110], [46, -96], [76, -62], [92, -24], [102, 2]], false, 8);
  b.plate.cover(b.on(rock));
  b.plate.hatch(b.on(rock), 1.02, 3, w * 0.75, { bend: 0.04, tone: (x, y) => 0.26 + (x / k) / 190 + 0.3 * Math.sin(x / (9 * k) + y / (17 * k)) * Math.sin(y / (8 * k)) });
  b.plate.cut(b.on(rock), (t) => w * lerp(1.1, 2.2, t));
  const gate = arch(6, 2, 40, -44, 20);
  b.plate.cover(b.on(gate));
  for (let block = 0; block <= 14; block += 1) {
    const angle = Math.PI - (Math.PI * block) / 14;
    b.line([[6 + Math.cos(angle) * 40, -44 - Math.sin(angle) * 40], [6 + Math.cos(angle) * 50, -44 - Math.sin(angle) * 50]], 0.9);
  }
  b.line(gate, 1.9).line(arch(6, 2, 50, -44, 20), 1.2);
  /* steps that go down into the dark */
  for (let step = 0; step < 6; step += 1) {
    const x0 = -34 + step * 9;
    const y = -26 + step * 5.4;
    b.wall([[x0, y], [44, y], [44, y + 5.4], [x0, y + 5.4]], (x) => 0.25 + (x - x0) / 90 - step * 0.05, { thick: 1.4 });
  }
  /* the one who goes down, seen from the side */
  const plate = new Cloth();
  const hand = { plate, s: (62 * k) / 7.5, weight: w * 0.9 };
  leg(hand, [[0.05, -3.6], [0.4, -2], [0.72, 0.36]], 1);
  leg(hand, [[-0.1, -3.6], [-0.36, -1.9], [-0.62, -0.18]], 1);
  cloth(hand, [[-0.4, -6.1], [-0.74, -5.2], [-0.7, -3.2], [-0.92, -2]], [[0.4, -6.1], [0.74, -5.2], [0.66, -3.2], [0.74, -2]], { folds: 4, seed: 5, dark: 0.2, hem: 0.03 });
  arm(hand, [[0.5, -5.7], [1.1, -5], [1.86, -5.2]], { fist: true });
  head(hand, { x: 0.06, y: -6.1, look: 1, wear: 'hair' });
  b.bring(plate, -14, -20);
  const [lx, ly] = [2, -57];
  b.line([[lx, ly - 5], [lx, ly]], 1).wall([[lx - 3.4, ly + 9], [lx - 3, ly + 1], [lx, ly - 2], [lx + 3, ly + 1], [lx + 3.4, ly + 9]]).fire(lx, ly + 8, 4);
};

/** A round tower on the shore, built from field stones. */
export const lakeTower: Draw = (b) => {
  peaks(b, [[-128, -74], [-186, -92], [148, -82], [204, -66]], 2, 33);
  const tower = (x: number, half: number, top: number, point: number, seed: number): void => {
    b.wall(box(x - half, top, x + half, 0), rise(x - half * 0.7, x + half, -0.06, 1), { thick: 2 });
    b.stones(x - half + 1, top + 5, x + half * 0.4, -2, 7.4, 11, seed, 0.62);
    b.wall([[x - half - 6, top + 2], [x - half * 0.3, top - point * 0.72], [x, top - point], [x + half * 0.3, top - point * 0.72], [x + half + 6, top + 2]], rise(x - half, x + half, 0.04, 1), { angle: 1.3, gap: 2.3, thick: 1.9 });
    b.line([[x, top - point], [x, top - point - 8]], 1.5);
  };
  b.wall([[-4, 0], [-4, -46], [48, -46], [48, 0]], rise(-10, 60, 0.05, 0.8)).stones(-2, -44, 46, -2, 7.4, 12, 6, 0.5);
  b.roof([[-8, -45], [-2, -64], [46, -64], [52, -45]], 0.5);
  b.hole(arch(22, 0, 6.4, -16, 8), 1.4).windows(-2, 16, -20, 1, 3, 10, 'round');
  tower(-30, 26, -78, 44, 9);
  tower(64, 15, -88, 38, 14);
  b.windows(-46, -16, -44, 2, 3, 12, 'round').windows(-46, -16, -14, 1, 3.4, 13, 'round').windows(54, 74, -60, 1, 2.6, 11, 'round').windows(54, 74, -28, 1, 2.6, 11, 'round');
  b.wall([[78, 0], [78, -22], [118, -22], [118, 0]], rise(70, 130, 0, 0.8)).stones(79, -20, 117, -2, 7, 11, 3, 0.6);
  b.tree('round', -88, 0, 62, 14).tree('round', 142, 0, 54, 8).tree('bush', 122, 3, 14, 5);
  b.water(-200, 200, 5, 18, 21, 4);
};

/** A storm over the land: heavy clouds, bent trees, and a house with its shutters closed. */
export const storm: Draw = (b) => {
  const random = chance(18);
  /* clouds of arcs that lie over one another */
  for (const [x, y, r] of [[-124, -178, 24], [-84, -190, 30], [-38, -184, 28], [8, -194, 32], [56, -186, 29], [102, -180, 26], [-104, -160, 21], [-60, -164, 24], [-14, -166, 25], [32, -168, 26], [78, -162, 22]] as const) {
    const lobe = ellipse(x, y, r * 1.24, r * 0.74, 0, 0, TAU, 40).slice(0, -1);
    b.plate.cover(b.on(lobe));
    b.plate.hatch(b.on(lobe), 0.16, 2.8, b.w * 0.7, { bend: 0.05, tone: (px, py) => 0.18 + (py / b.k - y) / (1.1 * r) + (px / b.k - x) / (3.4 * r) });
    b.plate.cut(b.on(ellipse(x, y, r * 1.24, r * 0.74, 0, Math.PI * 0.98, TAU * 1.0, 30)), b.w * 1.6);
  }
  for (let drop = 0; drop < 40; drop += 1) {
    const x = lerp(-130, 116, random());
    const y = lerp(-138, -40, random());
    b.line([[x, y], [x - 7, y + 17]], 0.75, 'shade');
  }
  wind(b, 190, -112, 330, 5, 9);
  b.house(46, 0, 42, 32, 28, 30, { seed: 5 });
  bentTree(b, -92, 2, 108, 14, 1.15);
  bentTree(b, -26, 2, 128, 5, 1.2);
  bentTree(b, 176, 2, 84, 31, 1.1);
};

/** A front of a house of which only the wall with its empty windows still stands. */
function shell(b: Burin, x: number, wide: number, tall: number, floors: number, bays: number, seed: number): void {
  const random = chance(seed);
  const rim: Pt[] = [];
  for (let step = 0; step <= bays * 2; step += 1) {
    const t = step / (bays * 2);
    const drop = random() * tall * 0.34 + (step === 0 || step === bays * 2 ? tall * 0.24 : 0);
    rim.push([x + wide * t, -tall + drop]);
    if (step < bays * 2) rim.push([x + wide * (t + 0.24 / bays), -tall + drop + (random() - 0.3) * 9]);
  }
  const face: Pt[] = [[x, 0], ...rim, [x + wide, 0]];
  b.wall([[x + wide, 0], rim[rim.length - 1], [x + wide + 7, rim[rim.length - 1][1] + 9], [x + wide + 7, 0]], () => 0.95, { angle: Math.PI / 2, gap: 2 });
  b.wall(face, rise(x - wide * 0.4, x + wide * 1.1, 0, 0.72), { thick: 2 });
  const high = (at: number): number => {
    for (let index = 1; index < rim.length; index += 1) if (rim[index][0] >= at) return lerp(rim[index - 1][1], rim[index][1], (at - rim[index - 1][0]) / Math.max(0.01, rim[index][0] - rim[index - 1][0]));
    return 0;
  };
  for (let floor = 0; floor < floors; floor += 1) {
    const sill = lerp(-tall, 0, (floor + 0.76) / floors);
    for (let bay = 0; bay < bays; bay += 1) {
      const cx = x + (wide * (bay + 0.5)) / bays;
      if (sill - 17 < Math.max(high(cx - 5), high(cx + 5))) continue;
      const jag = (): number => (random() - 0.5) * 3;
      b.hole([[cx - 4.6, sill + jag()], [cx - 4.8, sill - 13], [cx + jag(), sill - 15 + jag()], [cx + 4.8, sill - 13], [cx + 4.4, sill + jag()]], 1.3);
      if (random() < 0.5) b.stroke([[cx + 5, sill], [cx + 9, sill + 6], [cx + 6, sill + 14]], 1.2);
    }
  }
  b.stones(x + 2, -tall * 0.5, x + wide - 2, -3, 9, 15, seed + 3, 0.22);
}

/** The war has ended: a town in ruins, and the fence and the watchtower of a camp. */
export const ruins: Draw = (b) => {
  const random = chance(41);
  b.smoke(-116, -96, 96, 54, 30, 6, 6).smoke(-34, -124, 78, 58, 28, 12, 6);
  shell(b, -184, 58, 92, 4, 3, 5);
  shell(b, -58, 54, 116, 5, 3, 8);
  shell(b, -122, 56, 134, 5, 3, 17);
  /* a chimney that stayed */
  b.wall([[6, 0], [7, -98], [13, -104], [18, -96], [20, 0]], rise(6, 20, 0, 1), { thick: 1.8 }).stones(7, -90, 15, -4, 6, 8, 4, 0.6);
  b.rubble(-186, 44, 2, 22, 27, 12);
  /* barracks and the watchtower */
  b.roof([[112, -26], [118, -38], [204, -38], [210, -26]], 0.5).wall(box(114, -26, 208, 0), rise(60, 260, 0.1, 0.7)).windows(118, 204, -9, 7, 3, 8, 'flat');
  for (const [x0, x1] of [[78, 86], [108, 100]] as const) b.line([[x0, 0], [x1, -82]], 2.2);
  for (const y of [-26, -54]) b.line([[lerp(78, 86, -y / 82), y], [lerp(108, 100, -(y - 24) / 82), y - 24]], 1).line([[lerp(108, 100, -y / 82), y], [lerp(78, 86, -(y - 24) / 82), y - 24]], 1);
  b.wall(box(78, -108, 108, -82), rise(74, 112, 0.05, 0.9), { thick: 1.8 }).hole(box(83, -103, 103, -94), 1.2);
  b.wall([[72, -108], [93, -124], [114, -108]], rise(74, 114, 0.1, 0.9), { angle: 1.2, thick: 1.8 });
  /* the fence with its wire, in front */
  for (let post = 0; post < 7; post += 1) {
    const x = 50 + post * 27;
    b.wall([[x - 1.8, 5], [x - 1.8, -46], [x + 5, -56], [x + 7.4, -54], [x + 1.8, -44], [x + 1.8, 5]], rise(x - 2, x + 3, 0.1, 0.9), { thick: 1.6 });
  }
  for (let row = 0; row < 6; row += 1) {
    const y = -46 + row * 9;
    b.line(Array.from({ length: 49 }, (_, index) => {
      const t = index / 48;
      return [lerp(50, 212, t), y + 1.6 * Math.sin(((t * 6) % 1) * Math.PI)] as Pt;
    }), 0.9);
    for (let barb = 0; barb < 18; barb += 1) {
      const x = 54 + barb * 9 + random() * 3;
      b.line([[x - 1.6, y - 1.2], [x + 1.6, y + 3.4]], 0.8).line([[x + 1.6, y - 1.2], [x - 1.6, y + 3.4]], 0.8);
    }
  }
};

/** The open book, and out of it leaps the fish. */
export const openBook: Draw = (b) => {
  b.bring(book.draw(2), -104, -150, 0.37 * b.k);
};

/** A house with a stair tower by the lake, and a gate with a path. */
export const lakeHouse: Draw = (b) => {
  peaks(b, [[-152, -70], [-206, -88], [168, -78], [226, -96]], 2, 9);
  b.tree('round', -110, 0, 78, 5).tree('round', 122, 0, 70, 19);
  b.roof([[-56, -64], [-34, -104], [44, -104], [66, -64]], 0.44);
  b.wall(box(-52, -64, 62, 0), rise(-90, 120, 0, 0.62), { thick: 1.9 });
  for (const x of [-22, 30]) b.wall([[x - 9, -70], [x - 9, -86], [x, -96], [x + 9, -86], [x + 9, -70]], rise(x - 9, x + 9, 0, 0.6)).hole(box(x - 4, -85, x + 4, -74), 1);
  b.wall(box(40, -116, 48, -98), rise(40, 49, 0.1, 0.9));
  for (const y of [-40, -10]) {
    b.windows(-48, -18, y, 2, 4, 15, 'flat').windows(26, 58, y, 2, 4, 15, 'flat');
  }
  /* the stair tower before the front */
  b.wall(box(-13, -92, 19, 0), rise(-12, 19, -0.04, 0.9), { thick: 2 });
  b.wall([[-17, -92], [3, -140], [23, -92]], rise(-14, 22, 0.02, 1), { angle: 1.28, gap: 2.4, thick: 1.9 }).line([[3, -140], [3, -150]], 1.5);
  b.windows(-9, 15, -64, 2, 3, 14, 'round').windows(-9, 15, -36, 2, 3, 13, 'round');
  b.hole(arch(3, 0, 6.6, -15, 8), 1.5).line([[-4, -21], [10, -21]], 1.4);
  for (const side of [-1, 1]) for (let index = 0; index < 5; index += 1) b.tree('bush', 3 + side * (22 + index * 13), 4, 11 + (index % 2) * 3, 30 + index + side);
  b.water(-210, 230, 8, 20, 17, 4);
};

/** A quiet lake under far mountains. */
export const farLake: Draw = (b) => {
  peaks(b, [[-210, -58], [-120, -84], [-34, -62], [120, -78], [214, -104], [306, -70]], -2, 44);
  b.water(-330, 380, 2, 24, 51, 7);
};

/** Rings where the water of the next age falls into the lake. */
export const rings: Draw = (b) => {
  for (let ring = 5; ring > 0; ring -= 1) {
    const shape = ellipse(0, 0, ring * 15, ring * 3.3, 0, 0, TAU, 60);
    b.plate.cover(b.on(shape));
    b.plate.cut(b.on(shape), (t) => b.w * lerp(1.9, 0.8, ring / 5) * (0.55 + 0.45 * Math.sin(t * TAU + 1.2)), ring < 3 ? 'accent' : 'line');
  }
};
