/*
 * The band of the sky. It moves by the count of the years, so it runs slower
 * than the land when the years on earth lie wider apart. The part of it that
 * spring has already passed is ivory, the part to come is gray.
 */

import { fish } from '../aion/fish';
import type { FishDrawing } from '../aion/fish';
import { signPlate } from '../aion/signs';
import { INK, LABEL_FONT } from '../../sceneKit';
import { ram } from '../skyAndSea/flock';
import { jupiter, saturn, sun } from '../starClock/clockwork';
import type { Shelf } from './shelf';
import { Burin, TAU, chance, clamp, curve, ellipse, lerp } from './tools';
import type { Pt } from './tools';

/** The two fishes and the knot of their cord, in years. */
const FIRST = [1, 650] as const;
const SECOND = [1500, 2150] as const;
const KNOT = 1000;
/** Middle line of the fishes and their half height, in units from the top. */
const MIDDLE = 120;
const HALF = 68;
/** Half the width of the gold band at the needle, in pixels. */
const BAND = 9;

const GRAY_LINE = 'rgb(142,137,127)';
const GRAY_SHADE = 'rgb(104,100,92)';
const SHADE = 'rgb(190,184,171)';
const GOLD_LINE = 'rgb(226,190,74)';

/** Jupiter turns back once and so passes Saturn three times. */
function meeting(b: Burin): void {
  const { k, w } = b;
  const slow: Pt[] = [[-150, 243], [-60, 238], [60, 233], [150, 227]];
  const quick: Pt[] = [[-150, 206], [-96, 215], [-44, 236], [-4, 254], [38, 254], [40, 240], [4, 235], [-34, 229], [-38, 215], [2, 211], [46, 233], [94, 251], [150, 258]];
  const dots = (points: readonly Pt[], width: number): void => {
    const line = curve(b.on(points), false, 26);
    for (let index = 0; index + 2 < line.length; index += 4) b.plate.cut(line.slice(index, index + 3), () => width);
  };
  dots(slow, w * 1.1);
  dots(quick, w * 1.5);
  const globe = (x: number, y: number, r: number): void => {
    b.plate.halo(b.on(ellipse(x, y, r, r, 0, 0, TAU, 28).slice(0, -1)), 2.4 * k);
  };
  for (const x of [-40, 46]) {
    globe(x, 235.5, 6);
    for (let ray = 0; ray < 6; ray += 1) {
      const angle = (ray / 6) * Math.PI + 0.26;
      const long = ray % 3 === 0 ? 9 : 5.4;
      b.plate.cut(b.on([-1, -0.5, 0, 0.5, 1].map((t) => [x + Math.cos(angle) * long * t, 235.5 + Math.sin(angle) * long * t] as Pt)), (t) => w * 1.9 * (1 - 0.85 * Math.abs(2 * t - 1)), 'accent');
    }
  }
  globe(-9, 234, 12);
  b.bring(jupiter(11 * k, w), -9, 234);
  globe(17, 236, 11);
  b.bring(saturn(8.4 * k, w), 17, 236);
}

/** The knot in the middle of the cord: two loops and two loose ends. */
function bow(b: Burin): void {
  const { k, w } = b;
  const strand = (points: readonly Pt[]): void => {
    const line = curve(b.on(points), false, 12);
    b.plate.cut(line, () => 7.4 * k + 1.4, 'gap');
    for (const side of [-1, 1]) {
      b.plate.cut(line.map(([x, y], index) => {
        const a = line[Math.max(0, index - 1)];
        const c = line[Math.min(line.length - 1, index + 1)];
        const span = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
        return [x - ((c[1] - a[1]) / span) * side * (2.4 * k + 0.4), y + ((c[0] - a[0]) / span) * side * (2.4 * k + 0.4)] as Pt;
      }), () => w * (side > 0 ? 1.5 : 1));
    }
    for (let index = 2; index < line.length - 1; index += 2) {
      const [x, y] = line[index];
      b.plate.cut([[x - 1.8 * k, y + 1.4 * k], [x + 1.8 * k, y - 1.4 * k]], () => w * 0.8, 'shade');
    }
  };
  strand([[0, 0], [10, 14], [14, 30], [24, 42]]);
  strand([[0, 0], [-10, 15], [-13, 32], [-25, 41]]);
  strand([[2, 0], [18, -15], [36, -14], [35, 3], [18, 8], [0, 1]]);
  strand([[-2, 0], [-18, -15], [-36, -14], [-35, 3], [-18, 8], [0, 1]]);
  b.mass([[-8, -5], [0, -8], [8, -5], [8, 6], [0, 9], [-8, 6]], (x, y) => 0.2 + (x + y + 8) / 26, { angle: 1.1, gap: 2.2 });
}

export class Sky {
  /** Pixels for one year. */
  readonly rate: number;
  private readonly first: FishDrawing;
  private readonly second: FishDrawing;
  private readonly stars: { year: number; y: number; size: number }[];
  private readonly high: number;

  constructor(private readonly shelf: Shelf, private readonly k: number, private readonly wide: number, w: number) {
    this.rate = clamp(wide * 0.00118, 0.62, 1.75);
    const small = k < 0.8;
    const long = (FIRST[1] - FIRST[0]) * this.rate;
    this.high = Math.min(HALF * k, long * 0.125);
    const swimmer = (spine: readonly Pt[]): FishDrawing => fish({ length: long, height: this.high, spine, scale: small ? 7.4 : 10.5, weight: w, fins: 1 });
    this.first = swimmer([[0, 0.02], [0.26, -0.016], [0.6, 0.018], [1, -0.03]]);
    this.second = swimmer([[0, 0.016], [0.28, -0.018], [0.62, 0.016], [1, -0.026]]);
    const tied = ({ plate, body }: FishDrawing, mirror: boolean) => () => {
      const b = new Burin(k, w);
      b.plate.add(plate, 0, 0, mirror ? -1 : 1, 1);
      /* the cord goes round the root of the tail three times */
      for (const u of [0.95, 0.968, 0.986]) {
        const turn = [-1.5, -0.7, 0, 0.7, 1.5].map((v) => {
          const [x, y] = body.at(u + 0.004 * (1 - v * v), v);
          return [mirror ? -x : x, y] as Pt;
        });
        b.plate.cut(turn, () => 4.6 * k + 1, 'gap').cut(turn, () => 2.6 * k + 0.4);
      }
      return b.plate;
    };
    shelf.put('first', tied(this.first, false), ['dim', 'lit', 'gold']);
    shelf.put('second', tied(this.second, true), ['dim', 'lit', 'gold']);
    const own = (draw: (b: Burin) => void) => () => {
      const b = new Burin(k, w);
      draw(b);
      return b.plate;
    };
    shelf.put('knot', own(bow), ['dim', 'lit', 'gold']);
    shelf.put('meeting', own(meeting));
    shelf.put('ram', own((b) => b.bring(ram({ size: 86 * k, weight: w, curl: Math.max(4.4, 6.6 * k) }))), ['dim']);
    shelf.put('sun', own((b) => b.bring(sun((small ? 9 : 10) * Math.max(0.9, k), w))), ['lit']);
    shelf.put('bearer', own((b) => {
      const sign = signPlate(1, 0.98 * k, w);
      /* the first cuts are the stream; here the jar only begins to run */
      sign.cuts.splice(0, sign.cuts.findIndex((cut) => cut.ink === 'cover'));
      b.bring(sign, 0, 0, 1, true);
    }));
    const random = chance(77);
    this.stars = Array.from({ length: 96 }, (_, index) => ({ year: -560 + index * 32 + random() * 24, y: lerp(10, 262, random()), size: lerp(1.6, 3.6, random() ** 2) }));
  }

  /** Room between the nose of the second fish and the drops, in units; in a narrow window they move together. */
  private get gap(): number {
    return this.k < 0.8 ? 32 : 58;
  }

  /** How far right of the needle the drops fall in a year, in pixels. */
  fall(year: number): number {
    return (SECOND[1] - year) * this.rate + this.gap * this.k;
  }

  prints(): string[] {
    return ['sun', 'first', 'meeting', 'ram', 'knot', 'second', 'bearer'];
  }

  /** Height of the path of the sun at a year, in pixels from the top. */
  path(year: number, sway = 0): number {
    const { k, rate } = this;
    const middle = MIDDLE * k;
    const along = (body: FishDrawing['body'], x: number): number => {
      let low = 0;
      let top = 1;
      for (let turn = 0; turn < 9; turn += 1) {
        const u = (low + top) / 2;
        if (body.at(u, 0)[0] < x) low = u;
        else top = u;
      }
      return body.at(low, 0)[1];
    };
    const [root1, root2] = [this.first.body.at(0.968, 0), this.second.body.at(0.968, 0)];
    const from = FIRST[0] + root1[0] / rate;
    const to = SECOND[1] - root2[0] / rate;
    if (year <= from) return middle + along(this.first.body, Math.max(0, (year - FIRST[0]) * rate));
    if (year >= to) return middle + along(this.second.body, Math.max(0, (SECOND[1] - year) * rate));
    const early = year < KNOT;
    const t = early ? (year - from) / (KNOT - from) : (to - year) / (to - KNOT);
    const start = early ? root1[1] : root2[1];
    const hang = Math.sin(Math.PI * t);
    return middle + lerp(start, -26 * k, t * t * (3 - 2 * t)) + hang * (50 + sway * 16) * k;
  }

  private cord(ctx: CanvasRenderingContext2D, year: number, cx: number, sway: number): void {
    const { k, rate } = this;
    const from = FIRST[0] + this.first.body.at(0.968, 0)[0] / rate;
    const to = SECOND[1] - this.second.body.at(0.968, 0)[0] / rate;
    const a = Math.max(from, year - (cx + 20) / rate);
    const b = Math.min(to, year + (this.wide - cx + 20) / rate);
    if (b <= a) return;
    const step = 5 / rate;
    const points: Pt[] = [];
    for (let spot = Math.floor(a / step) * step; spot <= b + step; spot += step) {
      const here = clamp(spot, from, to);
      points.push([cx + (here - year) * rate, this.path(here, sway)]);
    }
    const half = 2.5 * k + 0.5;
    const edge = (side: number): void => {
      ctx.beginPath();
      points.forEach(([x, y], index) => (index ? ctx.lineTo(x, y + side * half) : ctx.moveTo(x, y + side * half)));
      ctx.stroke();
    };
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = half * 2 + 4;
    edge(0);
    for (const [left, right, line, shade] of [
      [-1, cx - BAND, INK, SHADE],
      [cx + BAND, this.wide + 1, GRAY_LINE, GRAY_SHADE],
      [cx - BAND, cx + BAND, GOLD_LINE, GOLD_LINE],
    ] as const) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(left, 0, right - left, 400);
      ctx.clip();
      ctx.strokeStyle = shade;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      /* the twist belongs to the cord, so it is counted from the year, not from the window */
      for (const [x, y] of points) {
        if (x < left - 6 || x > right + 6) continue;
        ctx.moveTo(x - 2.2, y + half);
        ctx.quadraticCurveTo(x - 0.4, y - 0.4, x + 2.2, y - half);
      }
      ctx.stroke();
      ctx.strokeStyle = line;
      ctx.lineWidth = 1;
      edge(-1);
      ctx.lineWidth = 1.5;
      edge(1);
      ctx.restore();
    }
  }

  /** `end.drops`: how far the jar has begun to run, from 0 to 1. */
  draw(ctx: CanvasRenderingContext2D, year: number, cx: number, sway: number, end: { drops: number; floor: number }): void {
    const { k, rate, shelf } = this;
    const put = (at: number): number => cx + (at - year) * rate;
    ctx.fillStyle = GRAY_LINE;
    for (const star of this.stars) {
      const x = put(star.year);
      if (x < -6 || x > this.wide + 6) continue;
      const y = star.y * k;
      ctx.beginPath();
      ctx.moveTo(x, y - star.size);
      ctx.lineTo(x + 0.6, y - 0.6);
      ctx.lineTo(x + star.size, y);
      ctx.lineTo(x + 0.6, y + 0.6);
      ctx.lineTo(x, y + star.size);
      ctx.lineTo(x - 0.6, y + 0.6);
      ctx.lineTo(x - star.size, y);
      ctx.lineTo(x - 0.6, y - 0.6);
      ctx.fill();
    }
    const middle = MIDDLE * k;
    const parted = (key: string, x: number, y: number): void => {
      shelf.lay(ctx, key, 'lit', x, y, -Infinity, cx - BAND);
      shelf.lay(ctx, key, 'gold', x, y, cx - BAND, cx + BAND);
      shelf.lay(ctx, key, 'dim', x, y, cx + BAND, Infinity);
    };
    parted('first', put(FIRST[0]), middle);
    parted('second', put(SECOND[1]), middle);
    this.cord(ctx, year, cx, sway);
    parted('knot', put(KNOT), this.path(KNOT));

    /* the sign that leaves and the sign that comes */
    const ramAt = put(-150) - 150 * k;
    shelf.lay(ctx, 'ram', 'dim', ramAt, 176 * k);
    const jar = put(SECOND[1]) + (this.gap + 70) * k;
    shelf.lay(ctx, 'bearer', 'dim', jar, 118 * k);
    if (end.drops > 0) {
      ctx.globalAlpha = end.drops;
      shelf.lay(ctx, 'bearer', 'lit', jar, 118 * k);
      ctx.globalAlpha = 1;
    }
    this.drops(ctx, cx + this.fall(year), 92 * k, end);

    /* names; they step back where the needle passes */
    ctx.font = `400 13px ${LABEL_FONT}`;
    ctx.textBaseline = 'alphabetic';
    const name = (text: string, x: number, y: number, align: -1 | 0 | 1, of?: [number, number] | null, shown = 1): void => {
      const long = ctx.measureText(text).width;
      let left = align < 0 ? x : align > 0 ? x - long : x - long / 2;
      let light = shown;
      if (of) {
        /* a name stays whole in the window as long as enough of its picture does */
        light *= clamp((Math.min(of[1], this.wide) - Math.max(of[0], 0) - 24) / 16);
        left = clamp(left, 8, this.wide - long - 8);
      }
      light *= clamp((Math.max(left - cx, cx - left - long) - 3) / 10);
      if (light <= 0 || left > this.wide || left + long < 0) return;
      ctx.globalAlpha = light;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#000';
      ctx.fillRect(left - 4, y - 13, long + 8, 18);
      ctx.fillStyle = '#a7a29a';
      ctx.fillText(text, left, y);
      ctx.globalAlpha = 1;
    };
    const brow = middle - this.high * clamp((62 * 4.2) / (this.wide ? this.rate * 520 : 1), 0.24, 0.84) - 13;
    name('First Fish', put(FIRST[0]) + 10, brow, -1);
    name('Second Fish', put(SECOND[1]) - 2, brow, 1);
    const ramBox = shelf.box('ram');
    if (ramBox) name('The Ram', ramAt + (ramBox[0] + ramBox[2]) / 2, 176 * k + 22, 0, [ramAt + ramBox[0], ramAt + ramBox[2]]);
    const bearer = shelf.box('bearer');
    if (!bearer) return;
    /* narrow windows show the jar but not its bearer: there the name comes with the jar and stands beside the drops */
    if (k < 0.8) name('Water Bearer', cx + this.fall(year) - 14, lerp(92 * k, end.floor, 0.5 ** 1.15) + 4, 1, null, clamp((year - 1936) / 6));
    else name('Water Bearer', jar + (bearer[0] + bearer[2]) / 2 + 34 * k, 118 * k + bearer[3] + 16, 0, [jar + bearer[0], jar + bearer[2]]);
  }

  /** The two planets stand before the needle. `light` runs from 0 to 1. */
  planets(ctx: CanvasRenderingContext2D, year: number, cx: number, light: number): void {
    const x = cx + (-6 - year) * this.rate;
    this.shelf.lay(ctx, 'meeting', 'dim', x, 0);
    if (light <= 0) return;
    ctx.globalAlpha = light;
    this.shelf.lay(ctx, 'meeting', 'lit', x, 0);
    ctx.globalAlpha = 1;
  }

  /** The first drops fall from the jar to the lake. */
  private drops(ctx: CanvasRenderingContext2D, x: number, y: number, { drops, floor }: { drops: number; floor: number }): void {
    if (x < -20 || x > this.wide + 20) return;
    for (let index = 0; index < 5; index += 1) {
      const t = index / 5 + 0.04;
      const top = lerp(y, floor, t ** 1.15);
      const size = lerp(5.4, 8, t) * Math.max(0.8, this.k);
      const left = x;
      ctx.beginPath();
      ctx.moveTo(left, top - size * 1.5);
      ctx.bezierCurveTo(left + size * 0.2, top - size * 0.7, left + size * 0.72, top - size * 0.2, left + size * 0.62, top + size * 0.3);
      ctx.bezierCurveTo(left + size * 0.5, top + size * 0.95, left - size * 0.5, top + size * 0.95, left - size * 0.62, top + size * 0.3);
      ctx.bezierCurveTo(left - size * 0.72, top - size * 0.2, left - size * 0.2, top - size * 0.7, left, top - size * 1.5);
      ctx.fillStyle = '#000';
      ctx.fill();
      ctx.strokeStyle = drops > 0.5 ? GOLD_LINE : GRAY_LINE;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
}
