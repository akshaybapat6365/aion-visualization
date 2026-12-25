/*
 * Finished plates as pictures. A plate has hundreds of cuts; while the strip
 * moves, only its picture is laid down: once in quiet gray, once lit.
 */

import type { Palette, Plate } from '../aion/engrave';

export type Tone = 'dim' | 'lit' | 'gold' | 'far';

export const PALETTES: Record<Tone, Palette> = {
  dim: { line: 'rgb(142,137,127)', shade: 'rgb(104,100,92)', accent: 'rgb(142,137,127)', accentShade: 'rgb(104,100,92)', cover: '#000', gap: '#000' },
  lit: { line: 'rgb(244,240,232)', shade: 'rgb(190,184,171)', accent: 'rgb(218,181,62)', accentShade: 'rgb(164,135,45)', cover: '#000', gap: '#000' },
  gold: { line: 'rgb(226,190,74)', shade: 'rgb(178,146,48)', accent: 'rgb(226,190,74)', accentShade: 'rgb(178,146,48)', cover: '#000', gap: '#000' },
  far: { line: 'rgb(92,88,81)', shade: 'rgb(72,69,63)', accent: 'rgb(92,88,81)', accentShade: 'rgb(72,69,63)', cover: '#000', gap: '#000' },
};

interface Item {
  tones: readonly Tone[];
  build: () => Plate;
  plate?: Plate;
  /** Edges of the plate round its foot, in pixels of the page. */
  box?: readonly [number, number, number, number];
  pictures?: Map<Tone, HTMLCanvasElement>;
  used: number;
}

function edges(plate: Plate): readonly [number, number, number, number] {
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { ink, data } of plate.cuts) {
    const size = ink === 'cover' ? 2 : 3;
    for (let index = 0; index < data.length; index += size) {
      box[0] = Math.min(box[0], data[index]);
      box[1] = Math.min(box[1], data[index + 1]);
      box[2] = Math.max(box[2], data[index]);
      box[3] = Math.max(box[3], data[index + 1]);
    }
  }
  /* a stretch of ground may lie wholly under water and be empty */
  if (box[0] === Infinity) return [0, 0, 1, 1];
  return [Math.floor(box[0]) - 3, Math.floor(box[1]) - 3, Math.ceil(box[2]) + 3, Math.ceil(box[3]) + 3];
}

export class Shelf {
  private readonly items = new Map<string, Item>();
  private turn = 0;

  /** `ratio`: points of the screen for one pixel of the page. */
  constructor(readonly ratio: number) {}

  put(key: string, build: () => Plate, tones: readonly Tone[] = ['dim', 'lit']): void {
    if (!this.items.has(key)) this.items.set(key, { build, tones, used: 0 });
  }

  has(key: string): boolean {
    return this.items.has(key);
  }

  ready(key: string): boolean {
    return Boolean(this.items.get(key)?.pictures);
  }

  /** Cuts the plate, but does not print it yet. Says whether there was something to do. */
  cut(key: string): boolean {
    const item = this.items.get(key);
    if (!item || item.plate) return false;
    item.plate = item.build();
    item.box = edges(item.plate);
    return true;
  }

  box(key: string): readonly [number, number, number, number] | undefined {
    return this.items.get(key)?.box;
  }

  print(key: string): void {
    const item = this.items.get(key);
    if (!item || item.pictures) return;
    this.cut(key);
    const { plate, box } = item;
    if (!plate || !box) return;
    const runs = plate.runs(() => new Path2D());
    item.pictures = new Map(item.tones.map((tone) => {
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil((box[2] - box[0]) * this.ratio);
      canvas.height = Math.ceil((box[3] - box[1]) * this.ratio);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(this.ratio, 0, 0, this.ratio, -box[0] * this.ratio, -box[1] * this.ratio);
        for (const run of runs) {
          ctx.fillStyle = PALETTES[tone][run.ink];
          ctx.fill(run.path);
        }
      }
      return [tone, canvas] as const;
    }));
    item.used = this.turn;
  }

  /** Lays a picture down with its foot at x and y; with `from` and `to` only the part between two places of the window. */
  lay(ctx: CanvasRenderingContext2D, key: string, tone: Tone, x: number, y: number, from = -Infinity, to = Infinity): void {
    const item = this.items.get(key);
    const picture = item?.pictures?.get(tone);
    if (!item?.box || !picture?.width) return;
    item.used = this.turn;
    const [x0, y0] = item.box;
    const wide = picture.width / this.ratio;
    const high = picture.height / this.ratio;
    const left = x + x0;
    const a = Math.max(0, from - left);
    const b = Math.min(wide, to - left);
    if (b <= a) return;
    /* whole points of the screen, so that the fine lines stay sharp */
    const snap = (value: number): number => Math.round(value * this.ratio) / this.ratio;
    if (a === 0 && b === wide) ctx.drawImage(picture, snap(left), snap(y + y0), wide, high);
    else ctx.drawImage(picture, a * this.ratio, 0, (b - a) * this.ratio, picture.height, left + a, snap(y + y0), b - a, high);
  }

  /** Says that a picture is still wanted, though it may not be in the window yet. */
  keep(key: string): void {
    const item = this.items.get(key);
    if (item) item.used = this.turn;
  }

  /** Lets go of the pictures that nobody has wanted for a while. */
  tidy(): void {
    this.turn += 1;
    if (this.turn % 40) return;
    this.items.forEach((item) => {
      if (item.pictures && item.used < this.turn - 80) this.free(item);
    });
  }

  private free(item: Item): void {
    item.pictures?.forEach((canvas) => {
      canvas.width = 0;
      canvas.height = 0;
    });
    item.pictures = undefined;
  }

  clear(): void {
    this.items.forEach((item) => this.free(item));
    this.items.clear();
  }
}
