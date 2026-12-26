/* The scale under the land, the marks of the events, and the small overview of all centuries. */

import { fish } from '../aion/fish';
import { GOLD, GRAY, INK, LABEL_FONT, SOFT } from '../../sceneKit';
import type { Shelf } from './shelf';
import { Burin, clamp } from './tools';
import { EVENTS, FIELD, JOINT, LAST, PLACES, shareOf, xOf } from './years';

/** Heights in units from the top of the picture. */
export const ROWS = { ground: 398, marks: 421, band: 434, foot: 444, numbers: 462, jung: 487, height: 506 } as const;
/** A place to touch is at least so wide and so high, in pixels. */
export const FINGER = 40;

const DARK = 'rgb(58,55,50)';
const EDGE = 'rgb(142,137,127)';

export interface ScaleView {
  /** The place under the needle, in units. */
  x: number;
  k: number;
  wide: number;
  /** The needle in the window. */
  cx: number;
  active: number;
}

function diamond(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.lineTo(x + size * 0.72, y);
  ctx.lineTo(x, y + size);
  ctx.lineTo(x - size * 0.72, y);
  ctx.closePath();
}

const joint = xOf(JOINT);

export function drawScale(ctx: CanvasRenderingContext2D, { x, k, wide, cx, active }: ScaleView): void {
  const put = (place: number): number => cx + (place - x) * k;
  const from = x - cx / k;
  const to = x + (wide - cx) / k;
  const band = ROWS.band * k;
  const foot = ROWS.foot * k;
  /* fields: ten years each, and from 1875 on one year each */
  const start = xOf(-1) - FIELD * 0.1 * 9;
  ctx.lineWidth = 1;
  for (let index = Math.floor((from - start) / FIELD); start + index * FIELD < to; index += 1) {
    const a = start + index * FIELD;
    let b = a + FIELD;
    if (a < joint && b > joint) b = joint;
    const late = a >= joint - 0.01;
    if (!late && index % 2 === 0) {
      ctx.fillStyle = EDGE;
      ctx.fillRect(put(a), band, (b - a) * k, foot - band);
    }
    if (a < joint && a + FIELD > joint) break;
  }
  for (let year = Math.max(0, Math.floor((from - joint) / FIELD)); joint + year * FIELD < to; year += 1) {
    if (year % 2 === 0) {
      ctx.fillStyle = INK;
      ctx.fillRect(put(joint + year * FIELD), band, FIELD * k, foot - band);
    }
  }
  ctx.fillStyle = EDGE;
  ctx.fillRect(0, band - 1, wide, 1);
  ctx.fillRect(0, foot, wide, 1);

  /* numbers */
  ctx.font = `400 13px ${LABEL_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const number = (text: string, place: number, color: string): void => {
    const px = put(place);
    if (px < -40 || px > wide + 40) return;
    ctx.fillStyle = EDGE;
    ctx.fillRect(px - 0.5, foot, 1, 5 * k);
    ctx.fillStyle = color;
    ctx.fillText(text, px, foot + 5 * k + 13);
  };
  for (let year = -250; year < JOINT - 30; year += 50) {
    if (year === 0) number('A.D. 1', xOf(1), SOFT);
    else number(year < 0 ? `${-year} B.C.` : String(year), xOf(year), year % 100 ? GRAY : SOFT);
  }
  for (let year = 1880; year < 2000; year += 5) number(String(year), xOf(year), year % 10 ? GRAY : SOFT);

  /* where the years begin to lie wider apart */
  const px = put(joint);
  if (px > -170 && px < wide + 170) {
    const base = foot + 5 * k + 13;
    ctx.fillStyle = GOLD;
    ctx.fillRect(px - 1, band - 9 * k, 2, base - band + 13 * k);
    ctx.fillStyle = SOFT;
    ctx.textAlign = 'right';
    ctx.fillText('each field ten years', px - 9, base);
    ctx.fillText('1875', px - 13, ROWS.jung * k + 5);
    ctx.textAlign = 'left';
    ctx.fillText('each field one year', px + 9, base);
  }

  /* the life of Jung */
  const row = ROWS.jung * k;
  const [a, b] = [Math.max(-2, px), Math.min(wide + 2, put(LAST))];
  if (b > a) {
    ctx.fillStyle = GRAY;
    ctx.fillRect(a, row - 0.75, b - a, 1.5);
  }

  /* marks */
  EVENTS.forEach((event, index) => {
    const mx = put(PLACES[index]);
    if (mx < -20 || mx > wide + 20) return;
    const on = index === active;
    const own = event.line === 'jung';
    const size = (own ? [4, 5, 6] : [5, 6.6, 8.6])[event.weight - 1] * Math.max(0.86, Math.min(1.1, k)) + (on ? 1.4 : 0);
    const my = own ? row : ROWS.marks * k;
    if (own) {
      ctx.beginPath();
      ctx.arc(mx, my, size + 3, 0, Math.PI * 2);
      ctx.fillStyle = '#000';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(mx, my, size, 0, Math.PI * 2);
    } else diamond(ctx, mx, my, size);
    ctx.fillStyle = on ? GOLD : event.weight === 3 ? SOFT : '#000';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = on ? GOLD : event.weight === 1 ? GRAY : SOFT;
    ctx.stroke();
  });

  /* the name of the second line stays in the window */
  if (b > a) {
    const text = 'Life of C. G. Jung';
    ctx.font = `400 14px ${LABEL_FONT}`;
    const long = ctx.measureText(text).width + 20;
    const left = Math.min(Math.max(px + 22 * k, wide < 600 ? 14 : 28), put(LAST) - long);
    const near = Math.abs(left + long / 2 - cx) < long / 2 + 16;
    if (!near && left > px) {
      ctx.fillStyle = '#000';
      ctx.fillRect(left, row - 12, long, 24);
      ctx.textAlign = 'left';
      ctx.fillStyle = SOFT;
      ctx.fillText(text, left + 10, row + 5);
    }
  }
}

/* ---------- the overview ---------- */

const NUMBERS: readonly (readonly [number, string])[] = [[1, '1'], [500, '500'], [1000, '1000'], [1500, '1500'], [1875, '1875'], [1961, '1961']];

export interface OverviewSize {
  wide: number;
  high: number;
  /** Room for half a number at both ends. */
  edge: number;
}

export function putOverview(shelf: Shelf, { wide, edge }: OverviewSize): void {
  const room = wide - edge * 2;
  const long = room * 0.303;
  const half = Math.min(11, long * 0.1);
  const swimmer = (mirror: boolean) => () => {
    const b = new Burin(1, 0.8);
    b.plate.add(fish({ length: long, height: half, scale: 6, weight: 0.78, fins: 1.1 }).plate, 0, 0, mirror ? -1 : 1, 1);
    return b.plate;
  };
  shelf.put('small-first', swimmer(false));
  shelf.put('small-second', swimmer(true));
}

export function drawOverview(ctx: CanvasRenderingContext2D, shelf: Shelf, { wide, high, edge }: OverviewSize, year: number): void {
  const room = wide - edge * 2;
  const put = (at: number): number => edge + shareOf(at) * room;
  const y = 17;
  const here = clamp(put(year), edge, wide - edge);
  for (const [tone, from, to] of [['lit', -Infinity, here], ['dim', here, Infinity]] as const) {
    shelf.lay(ctx, 'small-first', tone, edge, y, from, to);
    shelf.lay(ctx, 'small-second', tone, wide - edge, y, from, to);
  }
  /* the cord */
  const [a, b] = [edge + room * 0.25, wide - edge - room * 0.25];
  const middle = put(1000);
  const cord = (from: number, to: number, color: string): void => {
    if (to <= from) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(from, 0, to - from, high);
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(a, y);
    ctx.quadraticCurveTo((a + middle) / 2, y + 17, middle, y - 4);
    ctx.quadraticCurveTo((b + middle) / 2, y + 17, b, y);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  };
  cord(0, here, INK);
  cord(here, wide, EDGE);

  const foot = high - 19;
  ctx.fillStyle = EDGE;
  ctx.fillRect(edge, foot, room, 1);
  ctx.font = `400 13px ${LABEL_FONT}`;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'center';
  for (const [at, text] of NUMBERS) {
    const px = put(at);
    ctx.fillStyle = EDGE;
    ctx.fillRect(px - 0.5, foot - 4, 1, 5);
    ctx.fillStyle = SOFT;
    ctx.fillText(text, px, high - 2);
  }
  /* the needle */
  ctx.fillStyle = '#000';
  ctx.fillRect(here - 3, 0, 6, foot + 2);
  ctx.fillStyle = GOLD;
  ctx.fillRect(here - 1, 0, 2, foot);
  diamond(ctx, here, foot - 1, 5.5);
  ctx.fill();
}
