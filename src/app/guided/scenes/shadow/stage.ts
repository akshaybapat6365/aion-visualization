/*
 * The house as finished images. It never changes, only the place from which one
 * looks at it: so it is engraved once for each of the four views, and once as a
 * whole for the way from one view to the next. All of this is done in portions,
 * the later views while the visitor reads.
 */

import { BLACK } from '../../sceneKit';
import { cave } from './cave';
import { EDGE, cameras } from './compose';
import type { Camera, Frame } from './compose';
import { lerp } from './engrave';
import type { Palette, Plate } from './engrave';
import { beam, cellar, floor, sections, wall, wallStones } from './house';
import { stores } from './store';

type Rgb = readonly [number, number, number];

/** Lines and hatching: the depth of the cave, the house in the background, its wall in the light, what lies near, and gold. */
const TONES = {
  deep: [[150, 145, 134], [128, 123, 113]],
  low: [[146, 141, 131], [122, 117, 108]],
  dim: [[148, 143, 133], [110, 106, 98]],
  things: [[188, 181, 168], [146, 140, 129]],
  wall: [[194, 187, 173], [170, 163, 150]],
  ivory: [[246, 242, 234], [192, 186, 173]],
  gold: [[220, 183, 64], [174, 143, 50]],
} satisfies Record<string, readonly [Rgb, Rgb]>;
export type Tone = keyof typeof TONES;

export const ACCENT = 'rgb(222 184 64)';

const ready = new Map<string, Palette>();
/** The colors of a tone, or of a place between two tones. */
export function colorsOf(tone: Tone, next: Tone = tone, share = 0): Palette {
  const step = Math.round(share * 20);
  const key = `${tone}-${next}-${step}`;
  let found = ready.get(key);
  if (!found) {
    const mix = (part: 0 | 1): string => `rgb(${TONES[tone][part].map((value, index) => Math.round(lerp(value, TONES[next][part][index], step / 20))).join(' ')})`;
    found = { line: mix(0), shade: mix(1), shadow: mix(1), accent: ACCENT, cover: BLACK };
    ready.set(key, found);
  }
  return found;
}

interface Part {
  tone: Tone;
  make: () => Plate;
}

/** From the back to the front, as they are laid on one another. */
function partsOf(frame: Frame): Part[] {
  const many = wallStones(frame).length;
  const third = (index: number): number => Math.round((many * index) / 3);
  return [
    { tone: 'deep', make: () => cave(frame) },
    { tone: 'low', make: () => cellar(frame) },
    { tone: 'things', make: () => stores(frame) },
    ...[0, 1, 2].map((index): Part => ({ tone: 'wall', make: () => wall(frame, third(index), third(index + 1)) })),
    { tone: 'low', make: () => sections(frame) },
    { tone: 'wall', make: () => beam(frame) },
    { tone: 'wall', make: () => floor(frame) },
  ];
}

interface Sheet {
  image: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  done: number;
}

export class House {
  private readonly frame: Frame;
  private readonly pixels: number;
  private readonly parts: Part[];
  private readonly plates: (Plate | undefined)[] = [];
  private readonly views: Camera[];
  private sheets = new Map<number, Sheet>();

  constructor(frame: Frame, pixels: number) {
    this.frame = frame;
    this.pixels = pixels;
    this.parts = partsOf(frame);
    this.views = cameras(frame);
  }

  private plate(index: number): Plate {
    return this.plates[index] ??= this.parts[index].make();
  }

  /** The image of one view, or with -1 of the whole house. */
  private sheet(view: number): Sheet | null {
    let sheet = this.sheets.get(view);
    if (sheet) return sheet;
    const { frame: { width: w, height: h }, pixels } = this;
    const image = document.createElement('canvas');
    const ctx = image.getContext('2d');
    if (!ctx) return null;
    if (view < 0) {
      image.width = Math.round((EDGE.right - EDGE.left) * w * pixels);
      image.height = Math.round((EDGE.low - EDGE.top) * h * pixels);
      ctx.setTransform(pixels, 0, 0, pixels, -EDGE.left * w * pixels, -EDGE.top * h * pixels);
    } else {
      const { x, y, zoom } = this.views[view];
      image.width = Math.round(w * pixels);
      image.height = Math.round(h * pixels);
      ctx.setTransform(pixels * zoom, 0, 0, pixels * zoom, -x * w * zoom * pixels, -y * h * zoom * pixels);
    }
    sheet = { image, ctx, done: 0 };
    this.sheets.set(view, sheet);
    return sheet;
  }

  /** Lays the next part on a sheet; false when it was finished before. */
  private lay(view: number): boolean {
    const sheet = this.sheet(view);
    if (!sheet || sheet.done >= this.parts.length) return false;
    this.plate(sheet.done).draw(sheet.ctx, colorsOf(this.parts[sheet.done].tone));
    sheet.done += 1;
    return true;
  }

  private finish(view: number): Sheet | null {
    while (this.lay(view)) { /* one part after the other */ }
    return this.sheets.get(view) ?? null;
  }

  /** Paints the house as one sees it from a place at rest. */
  still(ctx: CanvasRenderingContext2D, view: number): void {
    const sheet = this.finish(view);
    if (!sheet) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.drawImage(sheet.image, 0, 0);
  }

  /** Paints the house from a place on the way between two views. The transform of the canvas is that of the house. */
  passing(ctx: CanvasRenderingContext2D): void {
    const sheet = this.finish(-1);
    if (!sheet) return;
    const { width: w, height: h } = this.frame;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(sheet.image, EDGE.left * w, EDGE.top * h, (EDGE.right - EDGE.left) * w, (EDGE.low - EDGE.top) * h);
  }

  /** The work that is left, in small portions: the whole house first, then the other views. */
  chores(first: number): (() => void)[] {
    const order = [-1, ...this.views.keys()].filter((view) => view !== first);
    return order.flatMap((view) => this.parts.map(() => (): void => { this.lay(view); }));
  }

  clear(): void {
    for (const { image } of this.sheets.values()) {
      image.width = 0;
      image.height = 0;
    }
    this.sheets.clear();
  }
}
