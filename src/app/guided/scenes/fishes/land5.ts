/*
 * The land of the fifth step: mountains, on the left the monastery and the
 * abbot Joachim who writes, on the right a town on its hill. Between the two
 * sides the ground opens while the year runs through the eleventh century.
 * Both walls of the gulf are cut once along one line through the ground; the
 * year only slides the two sides apart.
 */
import { BLACK } from '../../sceneKit';
import { Plate, chance, lerp, smooth, type Pt } from '../skyAndSea/engrave';
import { IVORY, MIDDLE, QUIET } from './ink';
import { groundOf, type LandPlan } from './land';
import { belfry, fields, hall } from './landBuild';
import { cypress, face, lines, masonry, pine, rect, ridge } from './landKit';
import { abbot, scaleOf, setFigure } from './landPeople';
import { springPoint } from './skyMath';

/** One side of the gulf: its rim along the line, the wall below it and small cracks in the ground beside it. */
function gulfSide(w: number, line: Pt[], half: (y: number) => number, way: number, seed: number): { wall: Plate; lip: Plate } {
  const [wall, lip] = [new Plate(), new Plate()];
  const dice = chance(seed);
  /* the wall away from the light is cut close, the other keeps a few lines */
  const [gap, deep, ink] = way < 0 ? ([2.1, 1.5, 'shade'] as const) : ([4.6, 1, 'line'] as const);
  for (let index = 0; index < line.length - 1; index += 1) {
    const [[x0, y0], [x1, y1]] = [line[index], line[index + 1]];
    const many = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / gap));
    for (let part = 0; part < many; part += 1) {
      const t = (part + dice() * 0.7) / many;
      const [x, y] = [lerp(x0, x1, t), lerp(y0, y1, t)];
      const long = half(y) * deep * (0.55 + 0.6 * dice());
      wall.cut([[x, y], [x - way * long * 0.22, y + long * 0.5], [x - way * long * 0.5, y + long]], w * (0.6 + 0.3 * dice()), ink);
    }
  }
  for (const depth of way < 0 ? [0.5] : [0.3, 0.62]) {
    wall.cut(line.slice(1).map(([x, y]) => [x - way * half(y) * depth * 0.55, y + half(y) * depth * 0.9] as Pt), w * 0.7, ink);
  }
  lip.cut(line, (t) => w * (1 + 1.3 * t), 'accent');
  for (let index = 2; index < line.length - 1; index += 1) {
    const [x, y] = line[index];
    const long = half(y) * (0.25 + 0.5 * dice());
    lip.cut([[x, y], [x + way * long * 0.6, y - long * 0.1], [x + way * long, y + long * (dice() - 0.3) * 0.5]], w * 0.9);
  }
  return { wall, lip };
}

export const GULF_LAND: LandPlan = {
  risers: () => [],
  build(frame) {
    const g = groundOf(frame);
    const u = g.deep / 180;
    const w = g.w;
    const wide = g.width;
    const n = g.narrow;
    const Y = (y: number): number => g.top + y * u;
    /* buildings and people stand larger on a narrow panel */
    const k = n ? 1.5 * u : 1.25 * u;
    const gx = frame.px(springPoint(1050).lon);
    const vanish: Pt = [gx, Y(n ? 50 : 42)];
    const foot = g.height + 3;
    const plainTop = Y(n ? 68 : 62);
    const [far, hills, left, right, ground, front] = Array.from({ length: 6 }, () => new Plate());

    /* back: two ranges of mountains */
    const peaks: Pt[] = [[-2, Y(30)], [wide * 0.07, Y(12)], [wide * 0.15, Y(24)], [wide * 0.24, Y(3)], [wide * 0.31, Y(20)], [wide * 0.37, Y(11)], [wide * 0.46, Y(28)], [wide * 0.58, Y(2)], [wide * 0.66, Y(20)], [wide * 0.77, Y(7)], [wide * 0.87, Y(24)], [wide + 2, Y(10)]];
    ridge(far, w, peaks, Y(52), { dark: 0.3, gap: 2.3, mist: 0.3 });
    const nearer: Pt[] = [[-2, Y(44)], [wide * 0.1, Y(34)], [wide * 0.2, Y(42)], [wide * 0.3, Y(32)], [gx - wide * 0.03, Y(40)], [gx, Y(50)], [gx + wide * 0.04, Y(38)], [wide * 0.6, Y(44)], [wide * 0.74, Y(33)], [wide * 0.9, Y(43)], [wide + 2, Y(36)]];
    ridge(hills, w, nearer, plainTop + 6 * u, { dark: 0.4, gap: 2.4 });

    /* the plain: fields that run to one point, and the road from the monastery to the town */
    ground.cover(rect(-2, plainTop, wide + 2, g.height + 2));
    const levels = n ? [68, 96, 132, 184] : [62, 78, 100, 132, 184];
    const feet = [-1.2, -0.9, -0.66, -0.47, -0.3, -0.18, -0.07, 0.06, 0.2, 0.33, 0.5, 0.7, 0.94, 1.2].filter((_, index) => !n || index % 2 === 0).map((part) => gx + part * wide);
    fields(ground, w, vanish, levels.map(Y), feet, foot, 5);
    const roadY = Y(n ? 118 : 106);
    const road: Pt[] = [[wide * 0.3, Y(n ? 92 : 84)], [wide * 0.34, lerp(Y(90), roadY, 0.7)], [gx, roadY], [wide * 0.55, lerp(Y(90), roadY, 0.6)], [wide * 0.63, Y(n ? 94 : 84)]];
    const lane = (side: number): Pt[] => road.map(([x, y], index) => [x, y + side * (1.6 + 2.4 * Math.sin((index / 4) * Math.PI)) * Math.max(0.7, u)] as Pt);
    ground.cover([...lane(-1), ...lane(1).reverse()]);
    for (const side of [-1, 1]) ground.cut(lane(side), () => w * 1.1);

    /* left: the monastery on its rise */
    const base = Y(n ? 86 : 82);
    const mx = (part: number): number => wide * ((n ? 0.03 : 0.1) + part * (n ? 0.36 : 0.25));
    const rise: Pt[] = [[mx(-0.3), base + 12 * k], [mx(-0.1), base + 1 * k], [mx(0.4), base - 2 * k], [mx(1.02), base + 1 * k], [mx(1.2), base + 9 * k], [mx(1.32), base + 17 * k]];
    ridge(left, w, rise, base + 20 * k, { dark: 0.4, spurs: false, mist: 0, gap: 2.3 });
    belfry(left, w, mx(0.13), 8.5 * k, base, base - 42 * k, 12 * k, 2);
    hall(left, w, mx(0.2), mx(0.64), base, base - 23 * k, base - 34 * k, n ? 3 : 5, 4);
    if (!n) {
      hall(left, w, mx(0.64), mx(0.97), base + 1 * k, base - 14 * k, base - 22 * k, 4, 7);
      cypress(left, w, mx(1.06), base + 3 * k, 34 * k, 8 * k, 4);
      cypress(left, w, mx(1.13), base + 5 * k, 25 * k, 7 * k, 6);
    } else {
      cypress(left, w, mx(0.76), base + 2 * k, 28 * k, 8 * k, 4);
    }
    face(left, w, rect(mx(0.02), base, mx(n ? 0.68 : 1), base + 4.5 * k), { dark: 0.3, gap: 2.2 });

    /* right: a walled town on its hill */
    const town = Y(n ? 84 : 80);
    const tx = (part: number): number => wide * ((n ? 0.6 : 0.59) + part * (n ? 0.34 : 0.27));
    const mound: Pt[] = [[tx(-0.3), town + 15 * k], [tx(-0.1), town + 4 * k], [tx(0.2), town - 2 * k], [tx(0.8), town - 2 * k], [tx(1.1), town + 5 * k], [tx(1.3), town + 15 * k]];
    ridge(right, w, mound, town + 19 * k, { dark: 0.36, spurs: false, mist: 0, gap: 2.3 });
    belfry(right, w, tx(0.3), 5 * k, town, town - 35 * k, 6 * k, 5);
    hall(right, w, tx(0.36), tx(0.66), town, town - 15 * k, town - 23 * k, 3, 3);
    if (!n) {
      belfry(right, w, tx(0.72), 4.5 * k, town, town - 28 * k, 5 * k, 8);
      hall(right, w, tx(0.04), tx(0.25), town, town - 11 * k, town - 18 * k, 2, 9);
      belfry(right, w, tx(0.9), 4 * k, town, town - 20 * k, 4 * k, 3);
    }
    masonry(right, w, [tx(-0.04), town - 1 * k, tx(1.02), town + 6 * k], { course: 3.4, seed: 6, dark: 0.36 });
    for (let x = tx(-0.04); x < tx(1.02) - 2; x += 5.2 * k) right.cut([[x, town - 1 * k], [x, town - 3 * k], [x + 2.6 * k, town - 3 * k], [x + 2.6 * k, town - 1 * k]], () => w * 0.8);

    /* front: the abbot at his desk, rocks and a pine */
    const dice = chance(11);
    const rock = (x: number, y: number, r: number): void => {
      const stone: Pt[] = Array.from({ length: 9 }, (_, index) => {
        const turn = Math.PI + (index / 8) * Math.PI;
        return [x + Math.cos(turn) * r * (1 + 0.24 * (dice() - 0.5)), y + Math.sin(turn) * r * (0.62 + 0.3 * dice())] as Pt;
      });
      front.cover(stone);
      lines(front, stone, 1.1, 2.3, w * 0.55, { tone: (px, py) => 0.45 + 0.5 * ((px - x) / r) + 0.3 * ((py - y) / r + 0.5) });
      front.contour(stone, w * 0.85, w * 1.8);
    };
    const seatX = wide * (n ? 0.16 : 0.105);
    rock(seatX - 34 * u * (n ? 1.5 : 1), Y(178), 26 * u * (n ? 1.3 : 1));
    const high = (n ? 104 : 100) * u;
    setFigure(front, abbot(scaleOf({ tall: 5.6 }, high), w), seatX, Y(n ? 178 : 174), high);
    if (!n) rock(seatX + 74 * u, Y(181), 13 * u);
    rock(wide * 0.8, Y(178), (n ? 22 : 20) * u);
    if (!n) {
      rock(wide * 0.755, Y(181), 11 * u);
      pine(front, w, wide * 0.93, Y(172), 112 * u, 130 * u, 5);
    }

    /* the gulf: one broken line from the far point toward us, wider where it is nearer */
    const reach = (n ? 0.075 : 0.07) * wide;
    const half = (y: number): number => (reach * (y - vanish[1])) / (foot - vanish[1]);
    const jag = chance(23);
    const rows = n ? 9 : 13;
    const line: Pt[] = Array.from({ length: rows + 1 }, (_, row) => {
      const y = vanish[1] + (foot - vanish[1]) * (row / rows) ** 1.5;
      return [gx + (row === 0 ? 0 : (row % 2 ? 1 : -1) * half(y) * (0.16 + 0.3 * jag())), y] as Pt;
    });
    const sides = [gulfSide(w, line, half, -1, 3), gulfSide(w, line, half, 1, 8)];
    const shear = reach / (foot - vanish[1]);

    return {
      print(ctx) {
        far.draw(ctx, QUIET);
        hills.draw(ctx, QUIET);
        ground.draw(ctx, QUIET);
        right.draw(ctx, MIDDLE);
        left.draw(ctx, MIDDLE);
        front.draw(ctx, IVORY);
      },
      live(ctx, state) {
        const open = smooth(1000, 1100, state.year);
        if (open < 0.004) return;
        const slide = open * shear;
        const edge = (way: number): Pt[] => line.map(([x, y]) => [x + way * slide * (y - vanish[1]), y] as Pt);
        const through = (way: number, plate: Plate): void => {
          ctx.save();
          ctx.transform(1, 0, way * slide, 1, -way * slide * vanish[1], 0);
          plate.draw(ctx, IVORY);
          ctx.restore();
        };
        ctx.save();
        ctx.globalAlpha *= Math.min(1, open * 10);
        ctx.save();
        ctx.beginPath();
        [...edge(-1), ...edge(1).reverse()].forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
        ctx.clip();
        ctx.fillStyle = BLACK;
        ctx.fillRect(0, vanish[1] - 2, wide, foot);
        sides.forEach((side, index) => through(index ? 1 : -1, side.wall));
        ctx.restore();
        sides.forEach((side, index) => through(index ? 1 : -1, side.lip));
        ctx.restore();
      },
    };
  },
};
