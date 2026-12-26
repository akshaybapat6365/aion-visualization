/* Inks, sheets and small marks shared by the drawings of chapter 6. */

import { BLACK, GOLD, GRAY, INK, SOFT } from '../../sceneKit';
import type { Palette, Plate } from '../skyAndSea/engrave';

/** Ivory for the drawing itself. */
export const IVORY: Palette = { line: INK, shade: '#beb8ab', accent: GOLD, cover: BLACK };
/** The lighter of the two grays for what waits behind. */
export const MIDDLE: Palette = { line: SOFT, shade: '#8e897f', accent: SOFT, cover: BLACK };
/** The darker of the two grays. */
export const QUIET: Palette = { line: GRAY, shade: '#6a665e', accent: GRAY, cover: BLACK };
/** The far distance: the darker gray and its hatching tone. */
export const FAR: Palette = { line: '#6a665e', shade: '#4d4a44', accent: '#6a665e', cover: BLACK };
/** Gold for what the step is about. */
export const GILT: Palette = { line: GOLD, shade: '#a4872d', accent: GOLD, cover: BLACK };

export const FAR_GRAY = '#6a665e';
export const DEEP_GRAY = '#4d4a44';

/** A drawing that is made once and then only moved or shown. */
export interface Sheet {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
}

/** Null where a canvas cannot be drawn on; the picture then stays with its words and controls. */
export function makeSheet(width: number, height: number, pixels: number): Sheet | null {
  if (typeof document === 'undefined' || typeof CanvasRenderingContext2D === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * pixels));
  canvas.height = Math.max(1, Math.round(height * pixels));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(pixels, 0, 0, pixels, 0, 0);
  return { canvas, ctx, width, height };
}

export interface Pose {
  scale?: number;
  turn?: number;
  mirror?: boolean;
  alpha?: number;
  reveal?: number;
}

/** Prints a plate at a place. */
export function put(ctx: CanvasRenderingContext2D, plate: Plate, x: number, y: number, palette: Palette, pose: Pose = {}): void {
  const alpha = pose.alpha ?? 1;
  if (alpha <= 0.004) return;
  const scale = pose.scale ?? 1;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  if (pose.turn) ctx.rotate(pose.turn);
  if (scale !== 1 || pose.mirror) ctx.scale(pose.mirror ? -scale : scale, scale);
  plate.draw(ctx, palette, pose.reveal ?? 1);
  ctx.restore();
}

/** A star as the old atlases print it: a round body on a cleared ground, the brighter ones with fine rays. */
export function starMark(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string, rays: number): void {
  ctx.fillStyle = BLACK;
  ctx.beginPath();
  ctx.arc(x, y, radius + 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color;
  if (rays > 0) {
    const reach = radius * (rays > 4 ? 2.5 : 2.1);
    const waist = radius * 0.34;
    ctx.beginPath();
    for (let ray = 0; ray < rays; ray += 1) {
      const angle = (ray / rays) * Math.PI * 2 - Math.PI / 2;
      const side = angle + Math.PI / 2;
      ctx.moveTo(x + Math.cos(side) * waist, y + Math.sin(side) * waist);
      ctx.lineTo(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
      ctx.lineTo(x - Math.cos(side) * waist, y - Math.sin(side) * waist);
      ctx.closePath();
    }
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

/** A straight hairline. */
export function hair(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, color: string, width = 1, dash?: readonly number[]): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  if (dash) ctx.setLineDash(dash as number[]);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}
