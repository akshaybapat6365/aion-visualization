/* The sky as a page of an old star atlas: the graduated path of the Sun, a quiet net of degrees, stars of many sizes. */

import { GRAY, INK, SOFT } from '../../sceneKit';
import type { Plate } from '../skyAndSea/engrave';
import type { Frame } from './chart';
import { FAINT_STARS, FIELD_STARS } from './fieldStars';
import { skyFigures } from './figures';
import type { SkyFigures } from './figures';
import { DEEP_GRAY, FAR_GRAY, IVORY, QUIET, hair, makeSheet, put, starMark } from './ink';
import type { Sheet } from './ink';
import { skyRam, waterCarrier } from './neighbours';
import { FISHES_STARS, RAM_STARS, WATER_CARRIER_STARS } from './skyData';
import type { StarRow } from './skyData';

/** The Sun's yearly path as a graduated band, and the net of degrees behind everything. */
export function drawNet(ctx: CanvasRenderingContext2D, frame: Frame): void {
  const { width, horizon, scale } = frame;
  const mesh = scale > 20 ? 5 : 10;
  const east = Math.ceil(frame.lonAt(0) / mesh) * mesh;
  const west = Math.floor(frame.lonAt(width) / mesh) * mesh;
  for (let lon = west; lon <= east; lon += mesh) hair(ctx, frame.px(lon), 0, frame.px(lon), horizon, DEEP_GRAY, 1, [1, 5]);
  for (let lat = -30; lat <= 40; lat += mesh) {
    if (lat === 0) continue;
    const y = frame.py(lat);
    if (y > 0 && y < horizon) hair(ctx, 0, y, width, y, DEEP_GRAY, 1, [1, 5]);
  }
  /* the band of the Sun's path: two fine rules with a mark for every degree */
  const y0 = frame.py(0);
  const half = Math.max(1.5, Math.min(2.6, scale * 0.15));
  hair(ctx, 0, y0 - half, width, y0 - half, GRAY, frame.narrow ? 0.7 : 0.9);
  hair(ctx, 0, y0 + half, width, y0 + half, GRAY, frame.narrow ? 0.7 : 0.9);
  const pace = scale >= 6.5 ? 1 : 5;
  const first = Math.floor(frame.lonAt(width) / pace) * pace;
  ctx.save();
  ctx.strokeStyle = FAR_GRAY;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let lon = first; lon <= frame.lonAt(0); lon += pace) {
    const x = Math.round(frame.px(lon)) + 0.5;
    const reach = lon % 10 === 0 ? half + 4 : lon % 5 === 0 ? half + 2 : half;
    ctx.moveTo(x, y0 - reach);
    ctx.lineTo(x, y0 + reach);
  }
  ctx.stroke();
  ctx.restore();
}

/** The many small stars behind the figures. */
export function drawField(ctx: CanvasRenderingContext2D, frame: Frame): void {
  const lists = frame.scale > 20 ? [FIELD_STARS, FAINT_STARS] : [FIELD_STARS];
  for (const list of lists) {
    for (let index = 0; index < list.length; index += 3) {
      const x = frame.px(list[index]);
      const y = frame.py(list[index + 1]);
      if (x < -6 || x > frame.width + 6 || y < -6 || y > frame.horizon + 6) continue;
      const magnitude = list[index + 2];
      if (frame.narrow && magnitude > 5.9) continue;
      const radius = frame.starRadius(magnitude) * (frame.narrow ? 0.6 : 0.8);
      if (magnitude <= 3.3) starMark(ctx, x, y, radius, SOFT, 4);
      else {
        ctx.fillStyle = magnitude <= 4.6 ? SOFT : magnitude <= 5.6 ? GRAY : FAR_GRAY;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(0.75, radius), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

const GROUPS: readonly (readonly [readonly StarRow[], string, number, number])[] = [
  [RAM_STARS, GRAY, 0.86, 3.3],
  [WATER_CARRIER_STARS, GRAY, 0.86, 3.4],
  [FISHES_STARS, INK, 0.92, 4.4],
];

/** The stars of the three constellations, on top of their figures. */
export function drawStars(ctx: CanvasRenderingContext2D, frame: Frame): void {
  for (const [stars, color, factor, bright] of GROUPS) {
    for (const star of stars) {
      const x = frame.px(star[1]);
      const y = frame.py(star[2]);
      if (x < -12 || x > frame.width + 12 || y < -12 || y > frame.horizon + 4) continue;
      const magnitude = star[3];
      const edge = frame.narrow ? bright - 0.5 : bright;
      starMark(ctx, x, y, frame.starRadius(magnitude) * factor * (frame.narrow ? 0.8 : 1), color, magnitude <= edge ? 6 : magnitude <= edge + 0.9 ? 4 : 0);
    }
  }
}

/** One view of the sky, drawn once: net, field stars, the neighbours, the cord and both fishes with their stars. */
export interface Sky {
  frame: Frame;
  sheet: Sheet | null;
  figures: SkyFigures;
  ram: Plate;
  water: Plate;
}

export function paintSky(ctx: CanvasRenderingContext2D, frame: Frame, sky: Pick<Sky, 'figures' | 'ram' | 'water'>): void {
  drawNet(ctx, frame);
  drawField(ctx, frame);
  put(ctx, sky.ram, 0, 0, QUIET);
  put(ctx, sky.water, 0, 0, QUIET);
  put(ctx, sky.figures.second, 0, 0, IVORY);
  put(ctx, sky.figures.first, 0, 0, IVORY);
  put(ctx, sky.figures.cords, 0, 0, IVORY);
  drawStars(ctx, frame);
}

export function buildSky(frame: Frame, pixels: number): Sky {
  const own = frame.copy();
  const sky: Sky = { frame: own, sheet: makeSheet(own.width, own.height, pixels), figures: skyFigures(own), ram: skyRam(own), water: waterCarrier(own) };
  if (sky.sheet) paintSky(sky.sheet.ctx, own, sky);
  return sky;
}
