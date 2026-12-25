/* The three places on the river: the cave with the spring, the vault of the alchemist, the observatory. */

import { Body, Plate, TAU, chance, clamp, curve, dense, ellipse, lerp, pointed, smooth } from './engrave';
import type { Pt } from './engrave';
import { alchemist, astronomer } from './people';

type Put = (points: readonly Pt[]) => Pt[];
const by = (k: number): Put => (points) => points.map(([x, y]) => [x * k, y * k] as Pt);

/** The cave with the spring. 0, 0 is the middle of its floor at the height of the water. */
export function cave(k: number, weight: number): Plate {
  const plate = new Plate();
  const on = by(k);
  const random = chance(8);
  const rim = curve(on([[-110, 20], [-113, -26], [-97, -76], [-60, -112], [-4, -126], [50, -114], [90, -84], [112, -46], [134, -27], [172, -21]]), false, 10);
  plate.cover([...rim, ...on([[172, 20]])]);
  /* broken rock round the rim, cut toward the inside */
  for (let index = 2; index < rim.length - 8; index += k > 0.6 ? 1 : 2) {
    const [x, y] = rim[index];
    const way = Math.atan2(-56 * k - y, 10 * k - x);
    for (let part = 0; part < 2; part += 1) {
      const long = lerp(5, 17, random()) * k;
      const lean = way + (random() - 0.5) * 0.7;
      const px = x + (random() - 0.5) * 5 * k;
      plate.cut([[px, y], [px + Math.cos(lean) * long, y + Math.sin(lean) * long]], (t) => weight * (1.2 - 0.9 * t));
    }
  }
  plate.cut(rim, (t) => weight * lerp(1.9, 1.3, t));
  /* the rock */
  const rock = curve(on([[-70, 8], [-81, -24], [-72, -72], [-48, -101], [-12, -109], [23, -101], [45, -72], [51, -38], [39, -22], [52, -8], [57, 8]]), true, 9);
  plate.form(rock, weight * 1.1, weight * 2.2);
  plate.hatch(rock, 0.34, 2.7, weight * 0.6, { bend: 0.05, tone: (x, y) => 0.05 + 0.85 * smooth(8, 54, x / k + 0.25 * (y / k + 40)) + 0.35 * smooth(-26, 16, y / k) + 0.1 * Math.sin(x / (7 * k) + y / (11 * k)) });
  for (const crack of [[[-70, -40], [-58, -34], [-60, -18], [-50, -6]], [[44, -60], [34, -50], [38, -38], [28, -32]], [[-58, -84], [-50, -80], [-54, -70]]] as const) plate.cut(curve(on(crack)), weight * 1.3);
  /* the signs: seven spheres inside one great circle, and a name of god in Greek letters */
  const [cx, cy] = [-14 * k, -74 * k];
  const disc = ellipse(cx, cy, 28.5 * k, 28.5 * k, 0, 0, TAU, 44).slice(0, -1);
  plate.form(disc, weight * 1.4, weight * 1.4);
  plate.cut(ellipse(cx, cy, 25.4 * k, 25.4 * k, 0, 0, TAU, 40), () => weight * 0.8);
  for (let ball = 0; ball < 7; ball += 1) {
    const angle = (ball / 7) * TAU - Math.PI / 2;
    const [bx, by2] = [cx + Math.cos(angle) * 17.2 * k, cy + Math.sin(angle) * 17.2 * k];
    plate.cut(ellipse(bx, by2, 5.6 * k, 5.6 * k, 0, 0, TAU, 16), () => weight * 1.2);
    if (k > 0.6) plate.cut(ellipse(bx, by2, 1.2 * k, 1.2 * k, 0, 0, TAU, 8), () => weight * 1.2);
  }
  plate.cut(ellipse(cx, cy, 7.2 * k, 7.2 * k, 0, 0, TAU, 20), () => weight * 1.3);
  plate.cut(on([[-14, -81], [-14, -67]]), () => weight * 1.1);
  plate.cut(on([[-21, -74], [-7, -74]]), () => weight * 1.1);
  const bold = (): number => weight * 1.7;
  plate.cut(on([[-36, -40], [-36, -27]]), bold);
  plate.cut(on([[-26, -27], [-20, -40], [-14, -27]]), bold);
  plate.cut(on([[-23.6, -31.6], [-16.4, -31.6]]), () => weight * 1.2);
  plate.cut(curve(on([[-6, -27], [-1.6, -27.4], [-4.6, -34], [1, -40.4], [6.6, -34], [3.6, -27.4], [8, -27]]), false, 6), bold);
  /* the cleft from which the water springs */
  plate.form(curve(on([[36, -40], [47, -33], [50, -22], [42, -18], [35, -25]]), true, 7), weight * 1.2, weight * 2);
  return plate;
}

/** The vaulted workshop. 0, 0 is the middle of the front edge of its floor. */
export function workshop(k: number, weight: number, narrow: boolean): Plate {
  const plate = new Plate();
  const on = by(k);
  const arch = (half: number, base: number, spring: number, rise: number, count = 40): Pt[] =>
    Array.from({ length: count + 1 }, (_, index) => {
      const angle = Math.PI - (Math.PI * index) / count;
      return [Math.cos(angle) * half, base - spring - Math.sin(angle) * rise] as Pt;
    });
  const shell = (half: number, base: number, spring: number, rise: number): Pt[] => [[-half, base], ...arch(half, base, spring, rise), [half, base]];
  /* the ring of cut stones */
  const outer = on(shell(145, 0, 56, 93));
  plate.cover([...outer, ...on([[145, 44], [-145, 44]])]);
  plate.contour(outer, weight * 1.1, weight * 2);
  const ringIn = arch(132, 0, 56, 80, 26);
  const ringOut = arch(145, 0, 56, 93, 26);
  ringIn.forEach((point, index) => index % 1 === 0 && plate.cut(on([point, ringOut[index]]), () => weight * (index % 2 ? 1.1 : 0.8)));
  for (const side of [-1, 1]) for (const y of [-14, -28, -42]) plate.cut(on([[side * 132, y], [side * 145, y]]), () => weight);
  plate.hatch(outer, 0.8, 3, weight * 0.5, { holes: [on(shell(132, 2, 56, 80))], tone: (x) => 0.1 + 0.6 * clamp(x / (145 * k)) });
  const front = on(shell(132, 0, 56, 80));
  plate.form(front, weight * 1.3, weight * 1.9);
  /* the vault runs back to a smaller arch */
  const near = arch(132, 0, 56, 80, 60);
  const far = arch(98, -13, 47, 60, 60);
  const gap = narrow ? 2 : 1;
  for (let index = 0; index <= 60; index += gap) {
    const wait = [0.02, 0.42, 0.2, 0.55][(index / gap) % 4];
    const a = near[index];
    const b = far[index];
    const side = (index / 60 - 0.5) * 2;
    if (wait > 0.62 - 0.34 * side) continue;
    plate.cut(on([[lerp(a[0], b[0], wait * 0.6), lerp(a[1], b[1], wait * 0.6)], b]), (t) => weight * (0.45 + 0.45 * t), 'shade');
  }
  for (const depth of [0.36, 0.72]) plate.cut(on(near.map((point, index) => [lerp(point[0], far[index][0], depth), lerp(point[1], far[index][1], depth)] as Pt)), () => weight * 0.9);
  for (const side of [-1, 1]) for (let row = 1; row < 5; row += 1) plate.cut(on([[side * 132, -row * 12], [side * 98, -13 - row * 9.8]]), () => weight * 0.6, 'shade');
  const back = on(shell(98, -13, 47, 60));
  plate.form(back, weight, weight * 1.5);
  plate.hatch(back, 0, 2.8, weight * 0.5, { tone: (x, y) => 0.2 + 0.34 * clamp(-y / (120 * k)) + 0.3 * clamp(x / (98 * k)) });
  /* floor */
  for (let tile = -5; tile <= 5; tile += 1) plate.cut(on([[tile * 26, 0], [tile * 19.4, -13]]), () => weight * 0.7);
  plate.cut(on([[-116, -6], [116, -6]]), () => weight * 0.6);

  /* shelves with jars and books */
  const random = chance(14);
  const shelves = narrow ? [-62] : [-58, -80];
  for (const y of shelves) {
    const [x0, x1] = y < -70 ? [-26, 60] : [-34, 76];
    let x = x0 + 4;
    while (x < x1 - 9) {
      const wide = lerp(6, 11, random());
      const tall = lerp(9, 15, random());
      if (random() < 0.62) {
        const jar = curve(on([[x, y], [x - 0.6, y - tall * 0.5], [x + wide * 0.3, y - tall * 0.8], [x + wide * 0.26, y - tall], [x + wide * 0.74, y - tall], [x + wide * 0.7, y - tall * 0.8], [x + wide + 0.6, y - tall * 0.5], [x + wide, y]]), true, 4);
        plate.form(jar, weight * 0.8, weight * 1.4);
        plate.hatch(jar, 0, 2, weight * 0.5, { tone: (px) => (px / k - x) / wide });
      } else {
        for (let book = 0; book < 3; book += 1) plate.form(dense(on([[x + book * 3.4, y], [x + book * 3.4, y - tall * lerp(0.8, 1, random())], [x + book * 3.4 + 3, y - tall * 0.9], [x + book * 3.4 + 3, y]]), 3), weight * 0.8, weight * 1.2);
      }
      x += wide + 3;
    }
    plate.form(dense(on([[x0, y], [x0, y + 3], [x1, y + 3], [x1, y]]), 6), weight, weight * 1.5);
  }

  /* the furnace: a round tower of brick with a fire door, and on it the still */
  const tower = dense(on([[-122, 0], [-120, -50], [-68, -50], [-66, 0]]), 8);
  plate.form(tower, weight * 1.1, weight * 2.1);
  plate.hatch(tower, 0, 2.6, weight * 0.55, { tone: (x) => -0.1 + clamp((x / k + 104) / 38) });
  for (let row = 1; row < 7; row += 1) {
    const y = -row * 7.2;
    plate.cut(curve(on([[-121, y], [-94, y + 2.4], [-67, y]])), () => weight * 0.8);
    for (let brick = 0; brick < 5; brick += 1) {
      const x = -117 + brick * 11 + (row % 2) * 5;
      if (x < -69) plate.cut(on([[x, y + 1.4], [x, y + 8]]), () => weight * 0.7);
    }
  }
  const door = pointed(-94, -4, 13, -16, 13).map(([x, y]) => [x * k, y * k] as Pt);
  plate.form(door, weight * 1.4, weight * 2);
  for (const [x, tall, lean] of [[-101, 13, -1], [-94, 21, 1.5], [-87, 14, 1]] as const) {
    const flame = curve(on([[x - 3.6, -5], [x - 4.4, -5 - tall * 0.4], [x + lean, -5 - tall], [x + 4, -5 - tall * 0.42], [x + 3.4, -5]]), false, 6);
    plate.cut(flame, () => weight * 1.2);
    plate.cut(on([[x, -6], [x + lean * 0.6, -5 - tall * 0.55]]), weight);
  }
  const lid = dense(on([[-122, -50], [-124, -55], [-64, -55], [-66, -50]]), 6);
  plate.form(lid, weight, weight * 1.8);
  const cone = curve(on([[-114, -55], [-108, -64], [-80, -64], [-74, -55]]), false, 6);
  plate.form(cone, weight, weight * 1.7);
  plate.hatch(cone, 0, 2.2, weight * 0.55, { tone: (x) => (x / k + 100) / 24 });
  const gourd = curve(on([[-98, -64], [-105, -72], [-103, -82], [-97.4, -88], [-90.6, -88], [-85, -82], [-83, -72], [-90, -64]]), true, 6);
  plate.form(gourd, weight, weight * 1.7);
  plate.hatch(gourd, 0, 2, weight * 0.6, { tone: (_, y) => (y / k + 78) / 8 });
  const beak = new Body(on([[-90, -92], [-78, -92], [-62, -78], [-50, -56]]), (t) => lerp(3, 1.5, t) * k, undefined, 24);
  plate.cover(beak.outline(0, 1, 18));
  plate.contour(beak.outline(0, 1, 18), weight * 0.9, weight * 1.5);
  const helm = curve(on([[-99, -86], [-102, -94], [-94, -104], [-86, -94], [-89, -86]]), true, 6);
  plate.form(helm, weight, weight * 1.7);
  const stool = on([[-58, 0], [-54, -30], [-40, -30], [-36, 0]]);
  plate.cut([stool[0], stool[1]], () => weight * 1.5);
  plate.cut([stool[3], stool[2]], () => weight * 1.5);
  plate.cut(on([[-57, -30], [-37, -30]]), () => weight * 2);
  plate.cut(on([[-55, -12], [-39, -12]]), () => weight);
  const bottle = curve(on([[-49.6, -56], [-49.6, -49], [-56, -43], [-55, -33], [-47, -31], [-39, -33], [-38, -43], [-44.4, -49], [-44.4, -56]]), false, 6);
  plate.form(bottle, weight, weight * 1.6);
  plate.hatch(curve(on([[-55, -40], [-54.4, -34], [-47, -32], [-39.6, -34], [-39, -40]]), false, 5), 0, 2, weight * 0.7);

  /* the table with glass vessels */
  plate.form(dense(on([[58, -34], [54, -30], [122, -30], [122, -34]]), 8), weight, weight * 2);
  for (const x of [62, 114]) plate.form(dense(on([[x - 3, 0], [x - 2.4, -30], [x + 2.4, -30], [x + 3, 0]]), 5), weight * 0.9, weight * 1.7);
  plate.cut(on([[62, -9], [114, -9]]), () => weight * 1.3);
  const retort = curve(on([[84, -48], [82, -38], [73, -34.6], [64, -38], [62, -48], [68, -57], [78, -60], [90, -57], [102, -46], [100, -44], [88, -52], [82, -53]]), true, 7);
  plate.form(retort, weight, weight * 1.7);
  plate.hatch(retort, 0, 2.1, weight * 0.6, { tone: (_, y) => (y / k + 46) / 6 });
  const glass = curve(on([[106, -54], [106, -46], [100, -38], [101, -34.6], [117, -34.6], [118, -38], [112, -46], [112, -54]]), false, 5);
  plate.form(glass, weight, weight * 1.6);
  plate.add(alchemist(97 * k, weight * 0.95), 22 * k, 0);
  /* the edge of the floor, where the river begins */
  plate.form(dense(on([[-145, 0], [-145, 4], [145, 4], [145, 0]]), 14), weight, weight * 1.7);
  return plate;
}

/** Points of the observatory that others need: where the glass of the telescope ends, and what it looks at. */
export const TELESCOPE = { eye: [-46, -86] as Pt, lens: [70, -190] as Pt };

/** The observatory, cut open. 0, 0 is the middle of its floor. */
export function observatory(k: number, weight: number): Plate {
  const plate = new Plate();
  const on = by(k);
  const wide = 82;
  const wall = 104;
  const thick = 7;
  const dome = (r: number, from: number, to: number, count = 30): Pt[] => Array.from({ length: count + 1 }, (_, index) => {
    const angle = lerp(from, to, index / count);
    return [Math.cos(angle) * r, -wall - Math.sin(angle) * r] as Pt;
  });
  const slit: [number, number] = [0.5, 1.06];
  /* inside */
  const inside = on([[-wide, 0], [-wide, -wall], ...dome(wide, Math.PI, 0), [wide, -wall], [wide, 0]]);
  plate.cover(inside);
  /* the lining of the dome: lines that run to its crown */
  for (let rib = 0; rib <= 22; rib += 1) {
    const u = -1 + (2 * rib) / 22;
    const lit = rib % 2 ? 0.5 : 0.92;
    plate.broken(20, (t) => {
      const angle = (Math.PI / 2) * t;
      const x = u * (wide - thick) * Math.cos(angle);
      const y = -wall - (wide - thick) * Math.sin(angle);
      const gap = Math.atan2(-wall - y, x);
      return [[x * k, y * k], gap > slit[0] - 0.05 && gap < slit[1] + 0.05 && u > 0.1 ? -1 : lit - t * 0.9];
    }, weight * 0.7);
  }
  for (const height of [0.22, 0.5]) plate.cut(on(Array.from({ length: 25 }, (_, index) => {
    const u = -1 + index / 12;
    const reach = (wide - thick) * Math.cos((Math.PI / 2) * height);
    return [u * reach, -wall - (wide - thick) * Math.sin((Math.PI / 2) * height) + 5 * Math.sqrt(Math.max(0, 1 - u * u))] as Pt;
  }).filter(([x]) => height < 0.4 || x < 24)), () => weight * 0.7);
  /* cut walls, hatched as in a drawing for a mason */
  const shell = (from: number, to: number): Pt[] => dense(on([...dome(wide, from, to, 14), ...dome(wide - thick, from, to, 14).reverse()]), 1);
  for (const piece of [shell(Math.PI, slit[1]), shell(slit[0], 0)]) {
    plate.form(piece, weight * 1.1, weight * 1.9);
    plate.hatch(piece, 0.9, 2.6, weight * 0.8);
  }
  for (const side of [-1, 1]) {
    const piece = dense(on([[side * wide, 0], [side * wide, -wall], [side * (wide - thick - 1), -wall], [side * (wide - thick - 1), 0]]), 10);
    plate.form(piece, weight * 1.1, weight * 2);
    plate.hatch(piece, 0.9, 2.6, weight * 0.8);
    plate.form(dense(on([[side * (wide + 4), -wall + 3], [side * (wide + 4), -wall - 3], [side * (wide - thick - 5), -wall - 3], [side * (wide - thick - 5), -wall + 3]]), 4), weight, weight * 1.7);
  }
  /* the pier and the telescope */
  const pier = dense(on([[-13, 0], [-9, -8], [-6, -121], [8, -121], [11, -8], [15, 0]]), 8);
  plate.form(pier, weight * 1.1, weight * 2.1);
  plate.hatch(pier, 0, 2.5, weight * 0.6, { tone: (x) => (x / k + 2) / 11 });
  const [ex, ey] = TELESCOPE.eye;
  const [lx, ly] = TELESCOPE.lens;
  const at = (t: number): Pt => [lerp(ex, lx, t), lerp(ey, ly, t)];
  const long = Math.hypot(lx - ex, ly - ey);
  const tube = new Body(on([at(0.1), at(0.5), at(0.9)]), (t) => lerp(6.4, 9.4, t) * k, undefined, 40);
  plate.form(tube.outline(0, 1, 24), weight * 1.1, weight * 2.1);
  plate.round(tube, 2.4, weight * 0.65, { bulge: 0.4, lift: 0.04 });
  const collar = (t0: number, t1: number, half: number): void => {
    const nx = (-(ly - ey) / long) * half;
    const ny = ((lx - ex) / long) * half;
    const [ax, ay] = at(t0);
    const [bx, bBy] = at(t1);
    plate.form(dense(on([[ax + nx, ay + ny], [ax - nx, ay - ny], [bx - nx, bBy - ny], [bx + nx, bBy + ny]]), 4), weight * 1.1, weight * 1.9);
  };
  collar(0.9, 1, 10.8);
  collar(0.44, 0.52, 10.6);
  collar(0.02, 0.1, 4);
  collar(-0.02, 0.03, 2.8);
  plate.form(ellipse(at(0.46)[0] * k, at(0.46)[1] * k, 5.6 * k, 5.6 * k, 0, 0, TAU, 18).slice(0, -1), weight * 1.1, weight * 1.9);
  /* the finder on top */
  const finder = new Body(on([[at(0.24)[0] - 9, at(0.24)[1] - 10], [at(0.5)[0] - 9, at(0.5)[1] - 10]]), () => 2.4 * k, undefined, 10);
  plate.form(finder.outline(0, 1, 8), weight * 0.9, weight * 1.5);
  /* whoever looks, on two steps */
  plate.form(dense(on([[-74, 0], [-74, -7], [-34, -7], [-34, 0]]), 6), weight, weight * 1.7);
  plate.form(dense(on([[-70, -7], [-70, -13], [-40, -13], [-40, -7]]), 6), weight, weight * 1.7);
  plate.add(astronomer(82 * k, weight * 0.92), -57 * k, -13 * k);
  /* the floor on its terrace */
  const floor = dense(on([[-90, 0], [-90, 6], [96, 6], [96, 0]]), 14);
  plate.form(floor, weight, weight * 2);
  return plate;
}

/** A balance on a table under a window: other tools of those who measure. */
export function balance(k: number, weight: number): Plate {
  const plate = new Plate();
  const on = by(k);
  plate.contour(dense(on([[-15, -58], [-15, -108], [15, -108], [15, -58]]), 6), weight * 0.9, weight * 1.5);
  plate.cut(on([[0, -58], [0, -108]]), () => weight * 0.8);
  for (const y of [-74.5, -91.5]) plate.cut(on([[-15, y], [15, y]]), () => weight * 0.8);
  plate.form(dense(on([[-24, -22], [-24, -19], [24, -19], [24, -22]]), 6), weight, weight * 1.7);
  for (const x of [-20, 20]) plate.cut(on([[x, 0], [x, -19]]), () => weight * 1.7);
  plate.cut(on([[0, -22], [0, -50]]), () => weight * 1.7);
  plate.cut(curve(on([[-17, -45], [0, -49], [17, -45]])), () => weight * 1.5);
  for (const side of [-1, 1]) {
    plate.cut(on([[side * 17, -45], [side * 17 - 6, -31]]), () => weight * 0.7);
    plate.cut(on([[side * 17, -45], [side * 17 + 6, -31]]), () => weight * 0.7);
    plate.cut(curve(on([[side * 17 - 7, -31], [side * 17, -27], [side * 17 + 7, -31], [side * 17 - 7, -31]])), () => weight * 1.2);
  }
  return plate;
}
