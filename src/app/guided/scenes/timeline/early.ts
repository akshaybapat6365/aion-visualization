/* The first thousand years: from the town under the star to the wooden village in the north wind. */

import { praying } from '../crystals/people';
import { lamb, lambShadow } from '../skyAndSea/flock';
import { Burin, TAU, arch, box, chance, clamp, curve, ellipse, lerp, rise } from './tools';
import type { Pt } from './tools';

export type Draw = (b: Burin) => void;

/** A small town with flat roofs on its hill; a few sheep lie in front of it. */
export const town: Draw = (b) => {
  const hill = (x: number): number => -44 * Math.exp(-((x / 118) ** 2));
  const houses: readonly (readonly [number, number, number, number, number, number])[] = [
    [-62, -12, 24, 24, 10, 3], [-26, -16, 30, 32, 11, 5], [16, -14, 26, 26, 12, 9], [50, -8, 26, 20, 10, 4],
    [-84, 2, 26, 20, 10, 12], [-46, -3, 28, 28, 12, 7], [-6, -4, 26, 24, 11, 15], [30, 0, 30, 25, 12, 8], [72, 6, 24, 18, 9, 6],
  ];
  for (const [x, lift, wide, tall, deep, seed] of houses) {
    b.cube(x, hill(x + wide / 2) + 12 + lift, wide, tall, deep, seed);
    if (seed === 5 || seed === 8) b.dome(x + wide / 2, hill(x + wide / 2) + 12 + lift - tall, wide * 0.36, wide * 0.36, 0);
  }
  const slope: Pt[] = Array.from({ length: 31 }, (_, index) => {
    const x = lerp(-176, 176, index / 30);
    return [x, hill(x) + 17] as Pt;
  });
  b.plate.cover(b.on([...slope, [176, 30], [-176, 30]]));
  for (let row = 0; row < 5; row += 1) {
    b.plate.broken(46, (t) => {
      const [x, y] = slope[Math.round(t * 30)];
      return [[x * b.k, (y + 3 + row * 6.4 * (1 - 0.2 * Math.abs(x) / 176)) * b.k], y + row * 6.4 > 14 ? -1 : 0.3 + 0.5 * Math.sin(x / 13 + row * 2.4) + x / 260];
    }, b.w * 0.8);
  }
  b.plate.cut(b.on(slope), (t) => b.w * (0.4 + 1.5 * Math.sin(Math.PI * t)));
  b.tree('palm', -112, 6, 58, 5).tree('palm', 118, 8, 50, 9).tree('cypress', 98, 8, 40, 3);
};

/** Sheep on the pasture: the age of the Ram draws to its end. */
export const flock: Draw = (b) => {
  for (const [x, y, size, mirror] of [[-64, -2, 25, false], [2, 2, 29, true], [70, 0, 23, false]] as const) {
    b.bring(lamb({ size: size * b.k, weight: b.w * 0.9, curl: Math.max(3, 3.4 * b.k) }), x, y, 1, mirror);
  }
  b.tree('bush', 122, 0, 16, 5);
};

/** Pyramids in the desert, much older than all that follows. */
export const pyramids: Draw = (b) => {
  const random = chance(12);
  for (const [x, high] of [[-76, 74], [84, 58], [0, 112]] as const) {
    const half = high * 0.86;
    const rib = x + half * 0.34;
    b.wall([[x - half, 0], [x, -high], [rib, 0]], () => 0.12, { thick: 1.3 });
    b.wall([[rib, 0], [x, -high], [x + half, -2]], () => 0.8, { angle: 0, gap: 2.8, thick: 1.8 });
    const rows = Math.round(high / 7);
    for (let row = 1; row < rows; row += 1) {
      const t = row / rows;
      const y = -high * (1 - t);
      for (let part = 0; part < 1 + t * 5; part += 1) {
        if (random() < 0.45) continue;
        const from = lerp(x - half * t, x + (rib - x) * t, part / (1 + t * 5));
        b.line([[from, y], [from + 9, y]], 0.6, 'shade');
      }
    }
  }
  b.tree('palm', -150, 2, 66, 14).tree('palm', 148, 2, 78, 6).tree('palm', 172, 4, 58, 25);
};

/** What is left of Rome: columns, some of them broken. */
export const fallenColumns: Draw = (b) => {
  for (const x of [-74, -44]) b.column(x, 0, -112, 7);
  b.wall([[-90, -112], [-90, -130], [-34, -130], [-26, -122], [-30, -112]], rise(-90, -20, 0, 0.6));
  b.wall([[-20, 0], [-20.6, -58], [-15, -66], [-10, -58], [-6, -62], [-6, 0]], rise(-22, -6, 0, 0.9)).wall(box(-23, -5, -3, 0));
  b.wall([[24, 0], [23.6, -30], [30, -36], [38, -28], [38, 0]], rise(22, 38, 0, 0.9)).wall(box(20, -5, 41, 0));
  /* a drum of a column that rolled away */
  b.wall([[56, -16], [84, -13], [84, 1], [56, 1]], (_, y) => 0.1 + (y + 16) / 20, { thick: 1.7 });
  b.plate.form(b.on(ellipse(56, -7.6, 3.6, 8.6, 0, 0, TAU, 22).slice(0, -1)), b.w, b.w * 1.6);
  b.rubble(-4, 24, 1, 7, 9, 8).rubble(88, 112, 1, 4, 3, 7);
  b.tree('bush', -104, 2, 18, 5).tree('cypress', 128, 0, 72, 11);
};

/** The Temple breaks apart: on the left it still stands, on the right it falls. */
export const temple: Draw = (b) => {
  b.smoke(-64, -168, 92, 34, 34, 4, 7).smoke(4, -96, 110, 46, 30, 9, 7);
  /* the high house behind the porch */
  b.wall([[-128, -110], [-128, -170], [-52, -170], [-46, -160], [-40, -166], [-34, -148], [-26, -150], [-20, -110]], rise(-120, -20, 0, 0.8));
  b.stones(-126, -168, -48, -134, 8.5, 17, 3, 0.4);
  for (let tooth = 0; tooth < 8; tooth += 1) b.wall([[-128 + tooth * 9.6, -170], [-128 + tooth * 9.6, -177], [-122.6 + tooth * 9.6, -177], [-122.6 + tooth * 9.6, -170]]);
  for (const crack of [[[-52, -170], [-60, -154], [-54, -142], [-62, -134]], [[-34, -148], [-44, -138], [-40, -130]]] as const) b.stroke(crack, 1.6);
  /* the hall in the dark between the columns */
  b.wall(box(-140, -112, -4, -18), (x) => 0.45 + (x + 140) / 300, { gap: 2.8 });
  b.hole(arch(-88, -18, 13, -66, 12), 1.3);
  b.fire(-30, -18, 24).fire(-6, -18, 17);
  for (const x of [-134, -110, -66, -42]) b.column(x, -18, -112, 6.6);
  /* beam: whole on the left, broken off on the right */
  b.wall([[-148, -112], [-148, -134], [-22, -134], [-28, -126], [-20, -121], [-30, -112]], rise(-150, 10, 0.05, 0.5));
  b.line([[-148, -127], [-27, -127]], 0.9);
  for (let mark = 0; mark < 11; mark += 1) b.line([[-142 + mark * 11, -125], [-142 + mark * 11, -114]], 0.8, 'shade');
  /* the broken end */
  b.wall([[-20, -18], [-20, -62], [-15, -70], [-11, -60], [-7, -66], [-7, -18]], rise(-22, -6, 0.1, 0.9));
  b.wall([[8, -98], [44, -78], [36, -62], [22, -66], [16, -76], [0, -84]], (x, y) => 0.2 + (y + 98) / 60, { angle: 0.5 });
  b.wall([[14, -18], [12, -40], [18, -46], [24, -39], [27, -44], [27, -18]], rise(10, 30, 0.1, 0.9));
  for (const [x, y, r, turn] of [[-8, -108, 7, 0.4], [54, -48, 8, 0.9], [32, -34, 6, 0.2], [2, -46, 5, 0.7]] as const) {
    b.wall(ellipse(x, y, r, r * 0.8, turn, 0, TAU, 5).slice(0, -1), (px) => 0.3 + (px - x) / r);
  }
  /* steps */
  for (let step = 2; step >= 0; step -= 1) b.wall(box(-164 + step * 6, -6 - step * 6, 44 - step * 7, -step * 6), (x) => 0.1 + (x + 160) / 420, { gap: 2.2 });
  b.rubble(-14, 74, 1, 20, 8, 10);
};

/** The lamb of the Revelation: quiet in the light, and behind it the shadow with seven horns. */
export const sevenHorns: Draw = (b) => {
  b.bring(lambShadow({ size: 68 * b.k, weight: b.w, curl: 5.4 * b.k }), -10, 0, 1);
  b.bring(lamb({ size: 46 * b.k, weight: b.w, curl: Math.max(3.4, 4.6 * b.k) }), 10, 6, 1);
};

/** Someone at prayer with both hands raised. */
export const twoHands: Draw = (b) => {
  b.tree('cypress', -74, 0, 104, 4).tree('cypress', -50, 0, 84, 8).tree('cypress', 66, 0, 96, 12);
  b.bring(praying(104 * b.k, b.w), 0, 0);
};

/** Tombs along a Roman road. */
export const tombs: Draw = (b) => {
  b.tree('cypress', -58, 0, 70, 21);
  b.wall([[-44, 0], [-44, -30], [-4, -30], [-4, 0]], rise(-44, 0, 0, 0.7)).wall([[-49, -30], [-24, -46], [1, -30]], rise(-49, 1, 0, 0.6));
  b.hole(arch(-24, -4, 7, -15, 8));
  b.wall([[18, 0], [16, -24], [52, -24], [50, 0]], rise(14, 52, 0.05, 0.9)).dome(34, -24, 16, 13, 0);
  b.hole(box(29, -14, 39, 0));
  b.rubble(58, 80, 1, 5, 6, 6);
};

/** Where the fish lies on the stone, in units round the middle of the stone. */
export const signOfFish = (): Pt[][] => {
  const side = (way: 1 | -1): Pt[] => curve([[-33, 0], [-20, way * 11.4], [0, way * 14.6], [18, way * 6.4], [34, -way * 11.5]], false, 12);
  return [side(-1), side(1)];
};

/** A stone slab with the sign of the fish, and a lamp of clay before it. */
export const slab: Draw = (b) => {
  b.tree('cypress', 74, 0, 90, 31);
  const stone: Pt[] = [[-54, 0], [-51, -46], [-54, -84], [-36, -91], [-6, -88], [22, -93], [47, -86], [44, -70], [52, -56], [49, -24], [53, 0]];
  b.wall([[53, 0], [49, -24], [52, -56], [44, -70], [47, -86], [55, -90], [54, -72], [61, -58], [58, -26], [62, 0]], () => 0.9, { angle: Math.PI / 2, gap: 2.1 });
  b.wall(stone, (x, y) => 0.02 + 0.5 * clamp((x + 10) / 62) ** 2 + (Math.hypot(x / 44, (y + 50) / 22) < 1 ? 0.24 : 0) + 0.12 * Math.sin(x / 7 + y / 9), { thick: 2 });
  b.stroke([[-54, -84], [-44, -72], [-46, -62]], 1).stroke([[52, -56], [40, -50], [38, -42]], 1.1);
  for (const side of signOfFish()) b.plate.cut(b.on(side.map(([x, y]) => [x, y - 50] as Pt)), (t) => b.w * (1.5 + 1.5 * Math.sin(Math.PI * t)), 'accent');
  b.rubble(-70, -48, 2, 5, 3, 7);
  /* the lamp */
  b.plate.contour(b.on(ellipse(-45, -9, 5, 5.4, 0, 0, TAU, 18).slice(0, -1)), b.w * 1.2, b.w * 1.8);
  b.mass([[-34, 3], [-42, -3], [-43, -10], [-33, -15], [-20, -14], [-10, -13], [-2, -16], [4, -13], [-2, -6], [-12, 0], [-20, 3]], (x, y) => 0.12 + (y + 11) / 15 + (x + 30) / 90);
  b.plate.form(b.on(ellipse(-28, -12.6, 6, 1.9, 0, 0, TAU, 18).slice(0, -1)), b.w * 0.8, b.w * 1.3);
  b.wall([[-34, 3], [-32, 6], [-18, 6], [-19, 3]], undefined, { thick: 1.4 });
  b.fire(2, -15, 9);
};

/** The lighthouse of Alexandria on its rock in the sea. */
export const lighthouse: Draw = (b) => {
  b.smoke(0, -192, 34, 40, 13, 8, 4);
  b.wall([[-27, -8], [-21, -96], [21, -96], [27, -8]], rise(-16, 27, -0.04, 0.95), { thick: 2 });
  b.stones(-22, -94, 6, -10, 8.6, 15, 5, 0.42);
  for (let row = 0; row < 5; row += 1) b.hole(box(-3, -26 - row * 15.4, 3, -19 - row * 15.4), 0.9);
  b.wall(box(-25, -101, 25, -96), undefined, { thick: 1.5 });
  b.wall([[-13, -101], [-11.5, -146], [11.5, -146], [13, -101]], rise(-9, 13, 0, 1));
  for (const y of [-114, -130]) b.hole(arch(0, y, 2.8, y - 6, 5), 0.9);
  b.wall(box(-14.5, -150, 14.5, -146), undefined, { thick: 1.5 });
  b.wall([[-8, -150], [-7.4, -172], [7.4, -172], [8, -150]], rise(-6, 8, 0, 1));
  b.wall(box(-11, -175.5, 11, -172), undefined, { thick: 1.5 });
  b.fire(0, -175, 15);
  b.rubble(-56, 58, 2, 13, 12, 13);
  b.water(-104, 112, 3, 11, 4, 3);
};

/** An aqueduct that runs through the land; at its end some of the arches have fallen. */
export const aqueduct: Draw = (b) => {
  const pace = 34;
  for (let bay = 0; bay < 9; bay += 1) {
    const x = -153 + bay * pace;
    const whole = bay < 8;
    b.wall([[x, 0], [x, -56], [x + pace, -56], [x + pace, 0]], (px) => (px - x < 7 || px - x > 27 ? 0.1 + (px > x + 27 ? 0.6 : 0) : 0.2), { gap: 2.7, thick: 1.2 });
    b.plate.cover(b.on(arch(x + pace / 2 + 1, 2, 11.5, -34, 12)));
    b.line(arch(x + pace / 2 + 1, 0, 11.5, -34, 12), 1.4);
    b.line(arch(x + pace / 2 + 1, -30, 14.4, -34, 12).slice(1, -1), 0.6, 'shade');
    if (whole) {
      for (let part = 0; part < 2; part += 1) {
        const px = x + (part * pace) / 2;
        b.wall(box(px, -84, px + pace / 2, -56), (qx) => 0.12 + (qx - px) / 40, { thick: 1.1 });
        b.plate.cover(b.on(arch(px + pace / 4 + 0.5, -56, 5.6, -70, 8)));
        b.line(arch(px + pace / 4 + 0.5, -56, 5.6, -70, 8), 1.1);
      }
    }
  }
  b.wall([[-157, -56], [-157, -60], [155, -60], [155, -56]], undefined, { thick: 1.6 });
  b.wall([[-157, -84], [-157, -91], [112, -91], [119, -84]], (x) => 0.2 + (x + 157) / 700, { thick: 1.9 });
  b.wall([[119, -60], [118, -76], [124, -80], [128, -68], [136, -64], [138, -60]], rise(116, 138, 0.1, 0.9));
  b.rubble(140, 178, 2, 9, 5, 9);
  b.tree('bush', -166, 2, 17, 8).tree('round', 196, 0, 46, 17);
};

/** An early church in the manner of a Roman hall: porch, high nave, low aisle, and a round end. */
export const basilica: Draw = (b) => {
  b.tree('cypress', 142, 0, 86, 14).tree('cypress', 164, 0, 68, 33);
  /* round end */
  b.wall([[88, 0], [88, -48], [112, -46], [122, -38], [122, 0]], rise(84, 122, 0.1, 1), { thick: 2 });
  b.wall([[86, -48], [98, -62], [116, -54], [125, -38], [112, -45]], () => 0.6, { angle: 0.9, gap: 2.4 });
  b.hole(arch(103, -14, 4, -27, 6));
  /* nave behind, with its row of windows */
  b.roof([[-58, -78], [-36, -101], [76, -101], [92, -78]], 0.42);
  b.wall(box(-58, -78, 90, -48), rise(-200, 160, 0.05, 0.5));
  b.windows(-34, 86, -56, 7, 4, 14, 'round');
  /* aisle */
  b.roof([[-40, -30], [-40, -48], [90, -48], [94, -30]], 0.34);
  b.wall(box(-40, -31, 92, 0), rise(-200, 180, 0.02, 0.6));
  b.windows(-28, 88, -8, 6, 4, 14, 'round');
  /* front with its gable */
  b.wall([[-94, 0], [-94, -78], [-58, -106], [-22, -78], [-22, 0]], rise(-80, -20, 0, 0.6), { thick: 1.9 });
  b.line([[-98, -75], [-58, -107], [-18, -75]], 2).line([[-88, -76], [-58, -99], [-28, -76]], 0.7);
  b.hole(ellipse(-58, -86, 5.4, 5.4, 0, 0, TAU, 14).slice(0, -1), 1.2);
  b.windows(-86, -30, -54, 3, 3.6, 13, 'round');
  /* porch */
  b.roof([[-106, -38], [-98, -48], [-18, -48], [-10, -38]], 0.38);
  b.wall(box(-104, -38, -12, -33), undefined, { thick: 1.4 });
  b.wall(box(-100, -33, -16, 0), () => 0.72, { gap: 2.7, thick: 1 });
  b.hole(arch(-58, 0, 8, -20, 10), 1.2);
  for (const x of [-100, -79, -37, -16]) b.column(x, 0, -33, 2.7, 2);
  b.line([[-58, -107], [-58, -120]], 1.6).line([[-62.5, -115], [-53.5, -115]], 1.6);
};

/** A mountain with a monastery on its top and a path that climbs to it. */
export const monastery: Draw = (b) => {
  const rock: Pt[] = curve([[-196, 6], [-158, -14], [-128, -44], [-104, -58], [-84, -86], [-40, -94], [30, -96], [84, -90], [106, -66], [138, -46], [164, -16], [200, 6]], false, 8);
  const top = -92;
  /* buildings stand behind the rim */
  b.house(-20, top + 4, 34, 46, 20, 62, { seed: 5, door: false, floors: 2 });
  b.wall([[-30, top + 6], [-30, -166], [-6, -166], [-6, top + 6]], rise(-30, -4, 0, 0.8), { thick: 2 });
  b.wall([[-33, -166], [-18, -190], [-3, -166]], rise(-33, -3, 0.05, 0.9), { angle: 1.2 });
  b.line([[-18, -190], [-18, -200]], 1.6).line([[-22, -196], [-14, -196]], 1.6);
  for (const y of [-148, -126]) b.windows(-28, -8, y, 2, 3, 11, 'round');
  b.wall([[-76, top + 6], [-76, -120], [-30, -120], [-30, top + 6]], rise(-76, -30, 0, 0.5));
  b.roof([[-79, -119], [-70, -132], [-34, -132], [-30, -119]], 0.4);
  b.windows(-74, -32, -102, 5, 2.9, 11, 'round');
  b.wall(box(34, -116, 80, top + 8), rise(20, 90, 0.05, 0.8));
  b.roof([[30, -115], [38, -127], [80, -127], [85, -115]], 0.5);
  b.windows(38, 78, -98, 4, 2.8, 9, 'flat');
  b.tree('cypress', -88, -78, 34, 6).tree('cypress', 92, -80, 38, 9).tree('cypress', 101, -74, 28, 12);
  /* the rock */
  b.plate.cover(b.on([...rock, [200, 16], [-196, 16]]));
  const random = chance(14);
  const ridge = (x: number): number => {
    let best = rock[0];
    for (const point of rock) if (Math.abs(point[0] - x) < Math.abs(best[0] - x)) best = point;
    return best[1];
  };
  const count = Math.round(150 * Math.max(0.55, b.k));
  for (let index = 0; index < count; index += 1) {
    const x = lerp(-180, 188, index / count);
    const y0 = ridge(x);
    const from = y0 + (4 - y0) * random() * 0.66;
    const long = lerp(7, 24, random()) * (x > 20 ? 1.35 : 0.7);
    if (x < 0 && random() < 0.45) continue;
    const lean = (x / 190) * long * 0.7;
    b.plate.cut(curve(b.on([[x, from + 2], [x + lean * 0.4, from + long * 0.5], [x + lean, Math.min(6, from + long)]])), (t) => b.w * (x > 20 ? 1.15 : 0.8) * (1 - 0.7 * t), x > 40 ? 'line' : 'shade');
  }
  b.plate.cut(b.on(rock), (t) => b.w * lerp(1, 2, t));
  /* the path in three turns */
  const path: Pt[] = [[-120, 5], [-40, -8], [62, -20], [98, -30], [40, -44], [-46, -52], [-66, -64], [-20, -78], [-8, -92]];
  b.plate.cut(curve(b.on(path)), () => 6.4 * b.k, 'gap');
  for (const shift of [-2.4, 2.4]) b.plate.cut(curve(b.on(path.map(([x, y]) => [x, y + shift] as Pt))), () => b.w * 0.95);
  b.tree('round', -150, 6, 34, 41).tree('bush', 150, 6, 18, 11);
};

/** Palms and a tent at a well. */
export const oasis: Draw = (b) => {
  b.tree('palm', -46, 0, 92, 7).tree('palm', -14, 0, 112, 3).tree('palm', 62, 0, 84, 12);
  b.wall([[-2, 0], [16, -40], [52, -44], [78, 0]], (x, y) => 0.1 + (x + y * 0.3) / 110, { angle: 1.05, gap: 2.6, thick: 2 });
  for (const x of [4, 24, 42, 60]) b.stroke([[16 + (x / 76) * 32, -41], [x + 2, -20], [x, -1]], 1);
  b.hole([[22, 0], [32, -28], [42, 0]], 1.4);
  b.line([[16, -40], [-16, 0]], 0.7).line([[52, -44], [92, 0]], 0.7);
};

/** A city of the East behind its wall. */
export const easternCity: Draw = (b) => {
  b.cube(-108, -28, 34, 44, 12, 4).cube(-66, -30, 30, 60, 12, 8).cube(62, -30, 34, 48, 12, 11).cube(102, -26, 28, 34, 10, 2);
  b.dome(-49, -90, 14, 15, 6);
  /* the slender tower */
  b.wall([[36, -26], [38, -140], [50, -140], [52, -26]], rise(38, 52, 0, 1), { thick: 1.9 });
  b.wall(box(33, -145, 55, -140), undefined, { thick: 1.6 }).wall([[40, -145], [40, -162], [48, -162], [48, -145]], rise(40, 48, 0, 0.9));
  b.dome(44, -162, 5.4, 9, 9);
  /* the great dome on its eight sides */
  b.wall([[-36, -24], [-36, -66], [-22, -72], [18, -72], [32, -66], [32, -24]], rise(-10, 32, 0, 0.9));
  b.windows(-34, 30, -40, 5, 4, 17, 'round');
  b.wall(box(-22, -88, 18, -72), rise(-20, 18, 0.05, 0.8));
  b.windows(-20, 16, -76, 5, 2, 7, 'round');
  b.dome(-2, -88, 21, 30, 9);
  /* wall and gate */
  b.wall([[-142, 0], [-142, -34], [146, -34], [146, 0]], (x) => 0.12 + (x + 142) / 900, { thick: 1.8 });
  b.stones(-140, -32, 144, -1, 8, 16, 7, 0.4);
  for (let tooth = 0; tooth < 24; tooth += 1) b.wall(box(-141 + tooth * 12, -40, -134.5 + tooth * 12, -34));
  for (const x of [-34, 18]) b.wall(box(x, -52, x + 16, 0), rise(x, x + 16, 0.05, 0.9), { thick: 1.9 });
  b.hole(arch(0, 0, 12, -20, 12), 1.5);
  b.tree('palm', -162, 0, 74, 15).tree('palm', 166, 0, 88, 22);
};

/** A small church with a tower; the tower stands on the left. */
export const chapel = (look: { tower?: number; roof?: 'point' | 'saddle' | 'onion'; long?: number; round?: boolean; seed?: number }): Draw => (b) => {
  const { tower = 92, roof = 'point', long = 74, round = true, seed = 3 } = look;
  const right = 16 + long;
  if (round) {
    b.wall([[right - 4, 0], [right - 4, -30], [right + 10, -28], [right + 16, -22], [right + 16, 0]], rise(right - 6, right + 16, 0.15, 1), { thick: 1.9 });
    b.wall([[right - 6, -30], [right + 4, -40], [right + 14, -32], [right + 18, -21], [right + 10, -27]], () => 0.6, { angle: 0.9, gap: 2.4 });
  }
  b.roof([[12, -36], [12, -62], [right - 8, -62], [right + 3, -36]], 0.42);
  b.wall(box(12, -37, right, 0), rise(-120, right + 60, 0, 0.62));
  b.windows(20, right - 4, -12, Math.max(2, Math.round(long / 20)), 3.2, 14, 'round');
  b.wall(box(-18, -tower, 16, 0), rise(-14, 16, -0.02, 0.86), { thick: 2 });
  b.stones(-17, -tower + 26, 4, -20, 8, 13, seed, 0.4);
  b.windows(-15, 13, -tower + 24, 2, 3.4, 13, 'round');
  b.hole(arch(-1, 0, 6, -13, 8), 1.2);
  if (roof === 'point') b.wall([[-21, -tower], [-1, -tower - 48], [19, -tower]], rise(-16, 19, 0.02, 0.95), { angle: 1.25, gap: 2.4, thick: 1.9 });
  else if (roof === 'saddle') b.roof([[-21, -tower], [-10, -tower - 26], [10, -tower - 26], [20, -tower]], 0.45);
  else {
    b.mass([[-18, -tower], [-20, -tower - 10], [-8, -tower - 24], [-2.4, -tower - 32], [0.4, -tower - 32], [6, -tower - 24], [18, -tower - 10], [16, -tower]], (x, y) => 0.12 + (x + 4) / 24 + (y + tower) / 90, { angle: 1.4 });
  }
  const tip = tower + (roof === 'point' ? 48 : roof === 'saddle' ? 26 : 32);
  b.line([[-1, -tip], [-1, -tip - 12]], 1.6).line([[-5, -tip - 8], [3, -tip - 8]], 1.6);
};

/** A bare tree that the wind has bent to the left. */
export function bentTree(b: Burin, x: number, y: number, high: number, seed: number, lean = 1): void {
  const random = chance(seed);
  const grow = (from: Pt, way: number, long: number, wide: number, depth: number): void => {
    const bend = -0.24 * lean;
    const mid: Pt = [from[0] + Math.cos(way) * long * 0.5, from[1] + Math.sin(way) * long * 0.5];
    const end: Pt = [mid[0] + Math.cos(way + bend) * long * 0.5, mid[1] + Math.sin(way + bend) * long * 0.5];
    b.plate.cut(curve(b.on([from, mid, end])), (t) => Math.max(b.w * 0.6, lerp(wide, wide * 0.6, t) * b.k), 'line');
    if (wide > 2.6) b.plate.cut(curve(b.on([from, mid, end].map(([px, py]) => [px - wide * 0.14, py] as Pt))), (t) => Math.max(0.4, lerp(wide, wide * 0.5, t) * b.k * 0.5), 'gap');
    if (depth === 0) return;
    const count = depth > 2 ? 2 : 3;
    for (let part = 0; part < count; part += 1) {
      const spread = lerp(-0.7, 0.5, (part + random() * 0.6) / count) - 0.16 * lean;
      const spot = lerp(0.62, 1, (part + 1) / count);
      grow([lerp(from[0], end[0], spot), lerp(from[1], end[1], spot)], way + bend + spread, long * lerp(0.62, 0.78, random()), wide * 0.58, depth - 1);
    }
  };
  grow([x, y], -Math.PI / 2 - 0.1 * lean, high * 0.4, high * 0.075, 4);
}

/** Long lines of wind that roll up at their ends. */
export function wind(b: Burin, x: number, y: number, long: number, rows: number, seed: number): void {
  const random = chance(seed);
  for (let row = 0; row < rows; row += 1) {
    const top = y + row * 13 + random() * 6;
    const start = x + random() * 60;
    const reach = long * lerp(0.6, 1, random());
    const curl = row % 3 === 1;
    const points: Pt[] = Array.from({ length: 34 }, (_, index) => {
      const t = index / 33;
      return [start - reach * t, top + 4 * Math.sin(t * 6 + row)] as Pt;
    });
    if (curl) {
      const [ex, ey] = points[points.length - 1];
      for (let part = 1; part < 20; part += 1) {
        const angle = -Math.PI / 2 - (part / 19) * 4.6;
        const r = lerp(9, 3, part / 19);
        points.push([ex + Math.cos(angle) * r, ey + 9 + Math.sin(angle) * r]);
      }
    }
    b.plate.cut(b.on(points), (t) => b.w * (curl ? 1.1 : 0.8) * Math.sin(Math.PI * clamp(t, 0.04, 0.96)) ** 0.6, curl ? 'line' : 'shade');
  }
}

/** The north wind drives through bare trees. */
export const northWind: Draw = (b) => {
  wind(b, 170, -148, 330, 8, 5);
  bentTree(b, -58, 2, 104, 4);
  bentTree(b, 10, 2, 130, 11);
  bentTree(b, 78, 2, 92, 23);
};

/** Wooden houses between firs. */
export const woodenVillage: Draw = (b) => {
  b.fir(-128, 0, 82, 4).fir(-104, 0, 100, 9).fir(132, 0, 92, 3);
  b.house(-82, 0, 40, 24, 26, 34, { seed: 3 }).house(40, 2, 38, 22, 26, 36, { seed: 8 });
  chapel({ tower: 62, roof: 'saddle', long: 40, round: false, seed: 9 })(b);
  b.fir(108, 4, 70, 14).fir(-140, 4, 52, 20);
};
