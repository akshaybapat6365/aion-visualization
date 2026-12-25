/*
 * Finished drawings kept as pictures. What only moves or fades is drawn once and then laid down at its
 * new place, so that a phone does not have to draw thousands of lines again for every frame.
 */

import type { Pt } from './engrave';

/** A part of the stage: left, top, right, bottom. */
export type Room = readonly [left: number, top: number, right: number, bottom: number];

type Draw = (ctx: CanvasRenderingContext2D) => void;

export interface Laying {
  dx?: number;
  dy?: number;
  alpha?: number;
  /** Size against the drawing, measured from the point `about`. */
  zoom?: number;
  about?: Pt;
}

interface Sheet {
  key: string;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  left: number;
  top: number;
}

const CORNER: Pt = [0, 0];

export class Sheets {
  private readonly kept = new Map<string, Sheet>();
  private readonly seen = new Map<string, string>();
  /** Where the corner of a sheet lies on the picture. */
  private readonly corners = new WeakMap<CanvasRenderingContext2D, Pt>();
  private view = '';
  private k = 1;
  private x = 0;
  private y = 0;
  private wide = 1;
  private high = 1;

  /** The camera: `k` dots of the screen for one unit of the stage, and the place of the stage's zero point. */
  look(k: number, x: number, y: number, wide: number, high: number): void {
    this.k = k;
    this.x = x;
    this.y = y;
    this.wide = wide;
    this.high = high;
    this.view = [k.toFixed(5), x.toFixed(2), y.toFixed(2), wide, high].join(',');
  }

  /** Lets the following drawing use the measure of the stage. */
  place(ctx: CanvasRenderingContext2D, dx = 0, dy = 0): void {
    const [left, top] = this.corners.get(ctx) ?? CORNER;
    ctx.setTransform(this.k, 0, 0, this.k, this.x + dx * this.k - left, this.y + dy * this.k - top);
  }

  private open(name: string): Sheet | null {
    const old = this.kept.get(name);
    if (old) return old;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const sheet: Sheet = { key: '', canvas, ctx, left: 0, top: 0 };
    this.kept.set(name, sheet);
    return sheet;
  }

  /** Lays a drawing down. It is drawn anew only when its key or the camera has changed. */
  lay(ctx: CanvasRenderingContext2D, name: string, key: string, room: Room | null, draw: Draw, at: Laying = {}): void {
    const { dx = 0, dy = 0, alpha = 1, zoom = 1, about = CORNER } = at;
    if (alpha < 0.01) return;
    const { k } = this;
    const sheet = this.open(name);
    if (!sheet) return;
    const full = `${key}|${this.view}`;
    if (sheet.key !== full) {
      /* what lies outside the frame on the left or right is not needed */
      const left = room ? Math.floor(this.x + Math.max(room[0], -this.x / k - 4) * k) : 0;
      const top = room ? Math.floor(this.y + room[1] * k) : 0;
      const wide = room ? Math.ceil(this.x + Math.min(room[2], (this.wide - this.x) / k + 4) * k) - left + 1 : this.wide;
      const high = room ? Math.ceil((room[3] - room[1]) * k) + 2 : this.high;
      if (wide < 2 || high < 2) return;
      if (sheet.canvas.width !== wide || sheet.canvas.height !== high) {
        sheet.canvas.width = wide;
        sheet.canvas.height = high;
      } else {
        sheet.ctx.setTransform(1, 0, 0, 1, 0, 0);
        sheet.ctx.clearRect(0, 0, wide, high);
      }
      sheet.left = left;
      sheet.top = top;
      this.corners.set(sheet.ctx, [left, top]);
      sheet.ctx.save();
      this.place(sheet.ctx);
      draw(sheet.ctx);
      sheet.ctx.restore();
      sheet.key = full;
    }
    const [x0, y0] = this.corners.get(ctx) ?? CORNER;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = alpha;
    if (zoom === 1) ctx.drawImage(sheet.canvas, sheet.left - x0 + Math.round(dx * k), sheet.top - y0 + Math.round(dy * k));
    else {
      const left = this.x + (about[0] * (1 - zoom) + dx) * k + (sheet.left - this.x) * zoom - x0;
      const top = this.y + (about[1] * (1 - zoom) + dy) * k + (sheet.top - this.y) * zoom - y0;
      ctx.drawImage(sheet.canvas, left, top, sheet.canvas.width * zoom, sheet.canvas.height * zoom);
    }
    ctx.restore();
  }

  /** Draws straight on the picture while something changes, and keeps the drawing as soon as it stands still. */
  rest(ctx: CanvasRenderingContext2D, name: string, key: string, draw: Draw): void {
    const full = `${key}|${this.view}`;
    if (this.seen.get(name) === full) {
      this.lay(ctx, name, key, null, draw);
      return;
    }
    this.seen.set(name, full);
    ctx.save();
    draw(ctx);
    ctx.restore();
  }

  /** Lets a whole group come or go as one thing. */
  fade(ctx: CanvasRenderingContext2D, name: string, key: string, alpha: number, draw: Draw): void {
    if (alpha < 0.01) return;
    if (alpha < 0.995) {
      this.lay(ctx, name, key, null, draw, { alpha });
      return;
    }
    ctx.save();
    draw(ctx);
    ctx.restore();
  }

  /** Gives the memory of all sheets back. */
  clear(): void {
    for (const { canvas } of this.kept.values()) {
      canvas.width = 0;
      canvas.height = 0;
    }
    this.kept.clear();
    this.seen.clear();
  }
}
