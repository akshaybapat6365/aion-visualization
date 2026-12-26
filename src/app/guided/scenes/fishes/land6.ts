/*
 * The land of the sixth step, laid out along the time: the church door with
 * the sheet nailed to it, the telescope, and where the year stands today a
 * person of our time who looks up. To the right the land that follows: road,
 * fields, a river, far hills. What the year has reached is drawn in the light
 * tone, the rest waits in gray. The light ground is printed once on a sheet
 * of its own and only uncovered as far as the year has come.
 */
import { BLACK } from '../../sceneKit';
import { Plate, chance, clamp, curve, lerp, type Palette, type Pt } from '../skyAndSea/engrave';
import { FAR, IVORY, MIDDLE, QUIET, makeSheet, type Sheet } from './ink';
import { groundOf, type LandPlan } from './land';
import { belfry, fields, hall, porch, telescope } from './landBuild';
import { cypress, lines, pine, rect, ridge } from './landKit';
import { onlooker, scaleOf, setFigure } from './landPeople';
import { springPoint } from './skyMath';

/* what the year has not reached yet stands back a little behind the gray ground */
const WAITING: Palette = { ...QUIET, line: '#827d73', shade: '#5a574f', accent: '#827d73' };

export const LATE_LAND: LandPlan = {
  risers: () => [],
  build(frame) {
    const g = groundOf(frame);
    const u = g.deep / 180;
    const w = g.w;
    const wide = g.width;
    const n = g.narrow;
    const Y = (y: number): number => g.top + y * u;
    const view = frame.copy();
    const T = (year: number): number => view.px(springPoint(year).lon);
    const [far, plain, town, trees, fore] = Array.from({ length: 5 }, () => new Plate());

    /* the three things along the time */
    const sill = Y(150);
    const k = Math.min(n ? 1.15 * u : u, (sill - g.top - 3) / 146);
    const doorX = T(1517) - 5 * u - 68 * k;
    const door = porch(w, doorX, sill, k);
    const todayX = (currentYear: number): number => T(currentYear);
    const t = (n ? 1.05 : 0.8) * u;
    const scopeX = lerp(doorX + 68 * k, T(2026), 0.44);
    const scope = telescope(w, scopeX, Y(160), t);
    const high = (n ? 140 : 118) * u;
    const figure = onlooker(scaleOf({ tall: 7.4 }, high), w);
    const people = new Map<number, Plate>();
    const person = (currentYear: number): Plate => {
      let plate = people.get(currentYear);
      if (!plate) {
        plate = new Plate();
        setFigure(plate, figure, todayX(currentYear), Y(174), high);
        people.set(currentYear, plate);
      }
      return plate;
    };

    /* back: far hills */
    const horizon = Y(n ? 54 : 48);
    const crest: Pt[] = [[-2, Y(36)], [wide * 0.1, Y(27)], [wide * 0.22, Y(37)], [wide * 0.36, Y(22)], [wide * 0.5, Y(35)], [wide * 0.62, Y(17)], [wide * 0.74, Y(33)], [wide * 0.86, Y(13)], [wide + 2, Y(29)]];
    ridge(far, w, crest, horizon + 5 * u, { dark: 0.3, gap: 2.4, mist: 0.3 });

    /* the plain: fields, the road that runs away to the right, the river */
    const vanish: Pt = [wide * 0.72, horizon - 3 * u];
    const foot = g.height + 3;
    plain.cover(rect(-2, horizon, wide + 2, g.height + 2));
    lines(plain, rect(-2, horizon, wide + 2, Y(n ? 70 : 62)), 0, 2.6, w * 0.5, { tone: (x) => 0.3 + 0.2 * Math.sin(x * 0.03) });
    const offsets = [-5, -3.2, -2.1, -1.4, -0.95, -0.64, -0.42, -0.26, -0.14, -0.05, 0.05, 0.14, 0.26, 0.42, 0.64, 0.95, 1.4, 2.1].filter((_, index) => !n || index % 2 === 0);
    fields(plain, w, vanish, (n ? [70, 98, 134, 184] : [62, 78, 100, 132, 184]).map(Y), offsets.map((part) => vanish[0] + part * wide), foot, 9, [-4, wide + 4]);
    const band = (near: Pt[], back: Pt[]): void => {
      const [a, b] = [curve(near, false, 8), curve(back, false, 8)];
      plain.cover([...a, ...[...b].reverse()]);
      plain.cut(a, () => w * 1.2);
      plain.cut(b, () => w * 0.9);
    };
    const roadBack: Pt[] = [[-2, Y(159)], [wide * 0.28, Y(157)], [wide * 0.46, Y(134)], [wide * 0.62, Y(86)], [vanish[0] - 2, horizon + 1]];
    band([[-2, Y(179)], [wide * 0.3, Y(178)], [wide * 0.52, Y(152)], [wide * 0.66, Y(90)], [vanish[0] + 2, horizon + 1]], roadBack);
    const water: Pt[][] = [
      [[wide * 0.86, horizon + 1], [wide * 0.82, Y(70)], [wide * 0.9, Y(96)], [wide * 0.8, Y(130)], [wide * 0.86, Y(186)]],
      [[wide * 0.875, horizon + 1], [wide * 0.86, Y(70)], [wide * 0.97, Y(96)], [wide * 0.93, Y(130)], [wide * 1.12, Y(186)]],
    ];
    band(water[0], water[1]);
    lines(plain, [...curve(water[0], false, 8), ...curve(water[1], false, 8).reverse()], 0, 3.2, w * 0.55, { tone: (x, y) => 0.42 + 0.3 * Math.sin(x * 0.11 + y * 0.3), wave: 0.8 });

    /* houses behind the telescope, trees along the road and by the river */
    if (!n) {
      const left = doorX + 76 * k;
      const span = T(2026) - 30 * u - left;
      const row = Y(66);
      hall(town, w, left, left + span * 0.42, row, row - 11 * u, row - 17 * u, 2, 3);
      belfry(town, w, left + span * 0.55, 4 * u, row, row - 22 * u, 5 * u, 6);
      hall(town, w, left + span * 0.64, left + span, row, row - 9 * u, row - 14 * u, 2, 8);
    }
    const along = curve(roadBack, false, 10);
    for (const part of n ? [0.52, 0.72] : [0.46, 0.56, 0.66, 0.75, 0.83, 0.9]) {
      const [x, y] = along[Math.round(part * (along.length - 1))];
      const tall = Math.max(7, (y - vanish[1]) * 0.62);
      cypress(trees, w, x - tall * 0.12, y - 1, tall, tall * 0.24, Math.round(part * 40));
    }
    pine(trees, w, wide * (n ? 0.9 : 0.955), Y(174), 128 * u, 150 * u, 3);
    if (!n) pine(trees, w, wide * 0.6, Y(128), 60 * u, 62 * u, 8);

    /* front: grass and stones along the lower edge */
    const dice = chance(31);
    for (let index = 0; index < (n ? 5 : 14); index += 1) {
      const x = wide * lerp(0.34, 0.8, dice());
      const y = Y(lerp(168, 182, dice()));
      for (let blade = -2; blade <= 2; blade += 1) fore.cut([[x + blade * 1.6 * u, y], [x + blade * 3.4 * u, y - (9 - Math.abs(blade) * 2) * Math.max(0.6, u)]], w * 0.9);
    }

    const waiting = (ctx: CanvasRenderingContext2D): void => {
      far.draw(ctx, FAR);
      plain.draw(ctx, QUIET);
      town.draw(ctx, QUIET);
      trees.draw(ctx, QUIET);
      fore.draw(ctx, QUIET);
    };
    let lit: Sheet | null = null;

    return {
      print(ctx) {
        waiting(ctx);
        /* the same ground in the light tone, on a sheet of its own */
        lit = makeSheet(wide, g.deep + 2, ctx.getTransform().a);
        if (!lit) return;
        lit.ctx.fillStyle = BLACK;
        lit.ctx.fillRect(0, 0, wide, g.deep + 2);
        lit.ctx.translate(0, -g.top);
        far.draw(lit.ctx, QUIET);
        plain.draw(lit.ctx, MIDDLE);
        town.draw(lit.ctx, MIDDLE);
        trees.draw(lit.ctx, MIDDLE);
        fore.draw(lit.ctx, IVORY);
      },
      live(ctx, state, currentYear) {
        const keep = ctx.globalAlpha;
        const reach = T(state.year);
        if (lit) {
          const pixels = lit.canvas.width / lit.width;
          const snap = (x: number): number => Math.round(clamp(x, 0, wide) * pixels) / pixels;
          const strip = (from: number, to: number, alpha: number): void => {
            const [a, b] = [snap(from), snap(to)];
            if (b <= a || !lit) return;
            ctx.globalAlpha = keep * alpha;
            ctx.drawImage(lit.canvas, a * pixels, 0, (b - a) * pixels, lit.canvas.height, a, g.top, b - a, lit.height);
          };
          strip(0, reach, 1);
          for (let index = 0; index < 6; index += 1) strip(reach + index * 4, reach + (index + 1) * 4, 1 - (index + 1) / 7);
        }
        const show = (plates: Plate[], from: number): void => {
          const on = clamp((state.year - from) / 5 + 1);
          ctx.globalAlpha = keep;
          if (on < 1) for (const plate of plates) plate.draw(ctx, WAITING);
          ctx.globalAlpha = keep * on;
          if (on > 0) for (const plate of plates) plate.draw(ctx, IVORY);
        };
        show([door.wall, door.sheet], 1500);
        show([scope], 1609);
        show([person(currentYear)], currentYear);
        ctx.globalAlpha = keep;
      },
    };
  },
};
