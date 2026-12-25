/* Plates that are printed once and then set down as often as needed. */

import { BLACK, GOLD } from '../../sceneKit';
import { clamp, lerp } from './engrave';
import type { Palette, Plate } from './engrave';

type Rgb = readonly [number, number, number];
const TONES: readonly { line: Rgb; shade: Rgb }[] = [
  { line: [132, 127, 117], shade: [96, 92, 84] },
  { line: [244, 240, 232], shade: [184, 178, 165] },
  { line: [218, 181, 62], shade: [164, 135, 45] },
];

/** Ink from quiet gray (0) over ivory (1) to gold (2). */
export function palette(tone: number, accent = false): Palette {
  const level = clamp(tone, 0, 2);
  const index = Math.min(1, Math.floor(level));
  const mix = (part: 'line' | 'shade'): string => `rgb(${TONES[index][part].map((value, spot) => Math.round(lerp(value, TONES[index + 1][part][spot], level - index))).join(',')})`;
  const line = mix('line');
  return { line, shade: mix('shade'), accent: accent ? GOLD : line, cover: BLACK };
}

export interface Setting {
  mirror?: boolean;
  /** Narrows the print from side to side, as when a thing turns round. */
  squash?: number;
  turn?: number;
  alpha?: number;
}

export class Stamp {
  readonly plate: Plate;
  private readonly colors: Palette;
  private prints: { grain: number; x: number; y: number; image: HTMLCanvasElement }[] = [];

  constructor(plate: Plate, tone: number, accent = false) {
    this.plate = plate;
    this.colors = palette(tone, accent);
  }

  private print(grain: number): { grain: number; x: number; y: number; image: HTMLCanvasElement } | null {
    const [x0, y0, x1, y1] = this.plate.extent();
    const x = Math.floor(x0 * grain) - 1;
    const y = Math.floor(y0 * grain) - 1;
    const image = document.createElement('canvas');
    image.width = Math.max(1, Math.ceil(x1 * grain) + 1 - x);
    image.height = Math.max(1, Math.ceil(y1 * grain) + 1 - y);
    const ctx = image.getContext('2d');
    if (!ctx) return null;
    ctx.setTransform(grain, 0, 0, grain, -x, -y);
    this.plate.draw(ctx, this.colors);
    const print = { grain, x, y, image };
    this.prints.push(print);
    if (this.prints.length > 3) this.prints.shift();
    return print;
  }

  /** Makes the print before it is needed. */
  ready(scale: number, pixels: number): void {
    if (!this.prints.some(({ grain }) => Math.abs(grain / (scale * pixels) - 1) < 0.02)) this.print(scale * pixels);
  }

  /** Sets the print down with its foot at x, y. While the view moves (`sharp` false) an older print is stretched. */
  draw(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, pixels: number, sharp: boolean, setting: Setting = {}): void {
    const { mirror = false, squash = 1, turn = 0, alpha = 1 } = setting;
    if (alpha <= 0.01 || scale <= 0.01) return;
    const goal = scale * pixels;
    let best = this.prints[0];
    for (const each of this.prints) if (Math.abs(Math.log(each.grain / goal)) < Math.abs(Math.log(best.grain / goal))) best = each;
    const off = best ? Math.abs(best.grain / goal - 1) : 9;
    if (off > (sharp ? 0.02 : 4)) best = this.print(goal) ?? best;
    if (!best) return;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(Math.round(x * pixels) / pixels, Math.round(y * pixels) / pixels);
    if (turn) ctx.rotate(turn);
    ctx.scale((mirror ? -1 : 1) * squash, 1);
    const k = scale / best.grain;
    ctx.drawImage(best.image, best.x * k, best.y * k, best.image.width * k, best.image.height * k);
    ctx.restore();
  }

  forget(): void {
    for (const { image } of this.prints) {
      image.width = 0;
      image.height = 0;
    }
    this.prints = [];
  }
}

/** Keeps one stamp for each kind of thing and size. Sizes run in steps, so that lines keep their weight. */
export class Chest {
  private readonly stamps = new Map<string, { stamp: Stamp; size: number }>();

  /** The stamp whose size comes nearest, and the scale that brings it to the wanted size. */
  take(name: string, size: number, tone: number, make: (size: number) => Plate, accent = false): { stamp: Stamp; scale: number } {
    const step = Math.round(Math.log(Math.max(3, size)) / Math.log(1.22));
    const key = `${name}/${step}/${Math.round(tone * 100)}`;
    let entry = this.stamps.get(key);
    if (!entry) {
      const nominal = 1.22 ** step;
      entry = { stamp: new Stamp(make(nominal), tone, accent), size: nominal };
      this.stamps.set(key, entry);
    }
    return { stamp: entry.stamp, scale: size / entry.size };
  }

  empty(): void {
    for (const { stamp } of this.stamps.values()) stamp.forget();
    this.stamps.clear();
  }
}
