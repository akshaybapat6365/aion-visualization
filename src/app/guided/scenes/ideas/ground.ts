/*
 * What lies under the constellations: the small nameless stars, the circles of
 * the sky and the ring with its fine divisions, as on the maps of the 17th
 * century. The middle of the sky is the zero point of all drawing.
 */

import { TAU, chance, clamp } from '../aion/engrave';

/** Room round the sky for the ring, in pixels. */
export const RIM = 60;
/** Distance of the planets from the edge of the sky. */
export const TRACK = 46;

const FRAME = '#cfc8ba';
const FINE = '#8d887d';
const SKY_LINE = '#34312c';

function circle(pen: CanvasRenderingContext2D, radius: number, width: number, color: string, x = 0, y = 0): void {
  pen.beginPath();
  pen.arc(x, y, radius, 0, TAU);
  pen.lineWidth = width;
  pen.strokeStyle = color;
  pen.stroke();
}

function ticks(pen: CanvasRenderingContext2D, from: number, to: number, count: number, width: number, color: string, skip = 0): void {
  pen.beginPath();
  for (let index = 0; index < count; index += 1) {
    if (skip && index % skip === 0) continue;
    const angle = (index / count) * TAU;
    const [x, y] = [Math.sin(angle), -Math.cos(angle)];
    pen.moveTo(x * from, y * from);
    pen.lineTo(x * to, y * to);
  }
  pen.lineWidth = width;
  pen.strokeStyle = color;
  pen.stroke();
}

/** Hours, circles and the slanted way of the sun, hardly brighter than the paper. */
function heavens(pen: CanvasRenderingContext2D, reach: number): void {
  const k = reach / 1000;
  ticks(pen, 350 * k, reach, 24, 0.8, SKY_LINE);
  for (const radius of [350, 660]) circle(pen, radius * k, 0.8, SKY_LINE);
  /* the way of the sun crosses the circle of the middle at two points */
  const [x, y, radius] = [0, -190 * k, 660 * k];
  circle(pen, radius, 1.2, '#4a463f', x, y);
  pen.beginPath();
  for (let index = 0; index < 72; index += 1) {
    const angle = (index / 72) * TAU;
    const long = index % 6 ? 4 : 9;
    pen.moveTo(x + Math.sin(angle) * radius, y - Math.cos(angle) * radius);
    pen.lineTo(x + Math.sin(angle) * (radius + long), y - Math.cos(angle) * (radius + long));
  }
  pen.lineWidth = 0.8;
  pen.strokeStyle = '#4a463f';
  pen.stroke();
}

function dust(pen: CanvasRenderingContext2D, reach: number): void {
  const random = chance(1665);
  for (const [count, size, color] of [[340, 0.45, '#6f6a60'], [120, 0.7, '#8d887d'], [34, 1, '#b5afa2']] as const) {
    pen.beginPath();
    for (let index = 0; index < count; index += 1) {
      const angle = random() * TAU;
      const far = Math.sqrt(random()) * (reach - 6);
      const r = size * (0.8 + random() * 0.5);
      const [x, y] = [Math.cos(angle) * far, Math.sin(angle) * far];
      pen.moveTo(x + r, y);
      pen.arc(x, y, r, 0, TAU);
    }
    pen.fillStyle = color;
    pen.fill();
  }
}

function ring(pen: CanvasRenderingContext2D, reach: number): void {
  const fine = clamp(reach / 400, 0.85, 1.2);
  circle(pen, reach, 1.5, FRAME);
  ticks(pen, reach + 2.5, reach + 6.5, 360, 0.6 * fine, FINE, 5);
  ticks(pen, reach + 2.5, reach + 9.5, 72, 0.9 * fine, FRAME);
  /* the scale of light and dark parts, five degrees each */
  pen.beginPath();
  for (let part = 0; part < 72; part += 2) {
    const [from, to] = [(part / 72) * TAU, ((part + 1) / 72) * TAU];
    pen.moveTo(Math.cos(from) * (reach + 12.4), Math.sin(from) * (reach + 12.4));
    pen.arc(0, 0, reach + 12.4, from, to);
    pen.arc(0, 0, reach + 14.6, to, from, true);
    pen.closePath();
  }
  pen.fillStyle = '#b5afa2';
  pen.fill();
  for (const [out, width, color] of [[11.6, 0.7, FINE], [15.4, 0.7, FINE], [36, 0.8, FINE], [TRACK, 0.7, '#5a564f'], [56, 0.8, FINE], [59, 1.5, FRAME]] as const) circle(pen, reach + out, width, color);
  ticks(pen, reach + 36, reach + 39.5, 144, 0.6, '#77726a');
  /* a small star between two names */
  pen.fillStyle = FRAME;
  for (let gap = 0; gap < 6; gap += 1) {
    const angle = ((gap + 0.5) / 6) * TAU;
    const [x, y] = [Math.sin(angle) * (reach + 25.6), -Math.cos(angle) * (reach + 25.6)];
    pen.beginPath();
    for (let ray = 0; ray < 16; ray += 1) {
      const turn = angle + (ray / 16) * TAU;
      const r = ray % 2 ? 1.7 : ray % 4 ? 4.4 : 7;
      pen.lineTo(x + Math.sin(turn) * r, y - Math.cos(turn) * r);
    }
    pen.closePath();
    pen.fill();
  }
}

export function drawGround(pen: CanvasRenderingContext2D, reach: number): void {
  heavens(pen, reach);
  dust(pen, reach);
  ring(pen, reach);
}
