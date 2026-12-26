/*
 * The drawing itself, on a canvas under the words. The sky of each view and the
 * land of each step are engraved once on sheets of their own; a frame only
 * lays these sheets down and adds the few things that follow the year.
 */

import { BLACK } from '../../sceneKit';
import { buildSky, drawStars } from './atlas';
import type { Sky } from './atlas';
import { Frame } from './chart';
import type { SceneState } from './chart';
import { drawCompanions } from './companions';
import type { Companions } from './companions';
import { GILT, IVORY, makeSheet, put } from './ink';
import type { Sheet } from './ink';
import type { Board } from './labels';
import type { Land } from './land';
import { LANDS } from './lands';

/** A view of the sky and how strongly it shows. */
export interface SkyShare {
  view: readonly number[];
  alpha: number;
}

interface PrintedLand {
  land: Land;
  sheet: Sheet | null;
  /** Device pixels from the top of the panel to the top of the sheet. */
  offset: number;
}

export class Painter {
  private width = 0;
  private height = 0;
  private readonly skies = new Map<string, Sky>();
  private readonly lands = new Map<number, PrintedLand>();
  private companions: Companions | null = null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly ctx: CanvasRenderingContext2D,
    private readonly pixels: number,
  ) {}

  resize(width: number, height: number): void {
    if (width === this.width && height === this.height) return;
    this.width = width;
    this.height = height;
    this.canvas.width = Math.round(width * this.pixels);
    this.canvas.height = Math.round(height * this.pixels);
    this.skies.clear();
    this.lands.clear();
    this.companions = null;
  }

  private sky(view: readonly number[]): Sky {
    const key = view.join(' ');
    let sky = this.skies.get(key);
    if (!sky) {
      const frame = new Frame();
      frame.resize(this.width, this.height);
      frame.fit(view);
      sky = buildSky(frame, this.pixels);
      this.skies.set(key, sky);
    }
    return sky;
  }

  private land(step: number, frame: Frame, state: SceneState): PrintedLand {
    let printed = this.lands.get(step);
    if (!printed) {
      const plan = LANDS[step];
      const land = plan.build(frame);
      let top = frame.horizon;
      for (const riser of plan.risers(frame)) top = Math.min(top, riser.y0);
      const offset = Math.max(0, Math.floor((top - 3) * this.pixels));
      const sheet = makeSheet(this.width, this.height - offset / this.pixels, this.pixels);
      if (sheet) {
        sheet.ctx.setTransform(this.pixels, 0, 0, this.pixels, 0, -offset);
        land.print(sheet.ctx);
      }
      printed = { land, sheet, offset };
      /* a sheet is kept only while its step shows */
      for (const other of this.lands.keys()) if (state.mix[other] <= 0.01) this.lands.delete(other);
      this.lands.set(step, printed);
    }
    return printed;
  }

  paint(b: Board, shares: readonly SkyShare[], rest: readonly Frame[], state: SceneState, currentYear: number): void {
    const { ctx, pixels } = this;
    const { frame } = b;
    const wide = this.canvas.width;
    const high = this.canvas.height;
    const edge = Math.round(frame.horizon * pixels);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = BLACK;
    ctx.fillRect(0, 0, wide, high);

    /* the sky, cut off where the land begins */
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, wide, edge);
    ctx.clip();
    let near: Sky | null = null;
    let nearK = 1;
    for (const share of shares) {
      if (share.alpha <= 0.004) continue;
      const sky = this.sky(share.view);
      const k = frame.scale / sky.frame.scale;
      const dx = frame.originX - sky.frame.originX * k;
      const dy = frame.originY - sky.frame.originY * k;
      if (!near || Math.abs(Math.log(k)) < Math.abs(Math.log(nearK))) {
        near = sky;
        nearK = k;
      }
      if (!sky.sheet) continue;
      ctx.globalAlpha = share.alpha;
      if (Math.abs(k - 1) < 1e-5 && Math.abs(dx) < 0.02 && Math.abs(dy) < 0.02) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(sky.sheet.canvas, 0, 0);
      } else {
        ctx.setTransform(pixels, 0, 0, pixels, 0, 0);
        ctx.drawImage(sky.sheet.canvas, dx, dy, sky.sheet.width * k, sky.sheet.height * k);
      }
    }
    ctx.globalAlpha = 1;
    ctx.setTransform(pixels, 0, 0, pixels, 0, 0);
    /* the step on the right angle: the upright fish in gold */
    if (near && state.mix[3] > 0.01) {
      const dx = frame.originX - near.frame.originX * nearK;
      const dy = frame.originY - near.frame.originY * nearK;
      put(ctx, near.figures.first, dx, dy, GILT, { scale: nearK, alpha: state.mix[3] });
      put(ctx, near.figures.cords, dx, dy, IVORY, { scale: nearK, alpha: state.mix[3] });
      ctx.globalAlpha = state.mix[3];
      drawStars(ctx, frame);
      ctx.globalAlpha = 1;
    }
    for (const stroke of b.strokes) {
      if (stroke.points.length < 4 || stroke.alpha <= 0.004) continue;
      ctx.globalAlpha = stroke.alpha;
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.width;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.setLineDash(stroke.dash ? [...stroke.dash] : []);
      ctx.beginPath();
      ctx.moveTo(stroke.points[0], stroke.points[1]);
      for (let index = 2; index < stroke.points.length; index += 2) ctx.lineTo(stroke.points[index], stroke.points[index + 1]);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    if (state.mix[2] > 0.01) {
      this.companions ??= drawCompanions.build(rest[2]);
      drawCompanions(ctx, this.companions, frame, state, state.mix[2]);
    }
    ctx.restore();

    /* the land of every step that shows */
    for (let step = 0; step < LANDS.length; step += 1) {
      const share = state.mix[step];
      if (share <= 0.01) continue;
      const printed = this.land(step, rest[step], state);
      ctx.globalAlpha = Math.min(1, share);
      if (printed.sheet) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(printed.sheet.canvas, 0, printed.offset);
      }
      ctx.setTransform(pixels, 0, 0, pixels, 0, 0);
      printed.land.live?.(ctx, state, currentYear);
    }
    ctx.globalAlpha = 1;
  }
}
