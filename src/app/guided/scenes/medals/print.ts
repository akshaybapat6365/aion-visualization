/* Prints one side of a medal on a canvas: a still picture, with the letters on its rim. */

import type { MedalRecord } from '../../../data/medals';
import { Plate, TAU, clamp, inside } from '../aion/engrave';
import type { Pt } from '../aion/engrave';
import { EDGE, FIELD, LOUD, QUIET, circle, nameArc } from './medal';
import type { Side } from './medal';
import { medalLayers } from './pictures';

const LETTERS = "'Aion Fraunces', serif";
const fontOf = (size: number): string => `500 ${size}px ${LETTERS}`;

/** Half the width of a canvas in the measure of the medal, without and with the shadow that it throws. */
export const REACH = { face: EDGE + 1, lying: EDGE + 17 };

/**
 * How many pixels of a print fall on one of the page. On a plain screen a hair
 * line is thinner than a pixel; there the print has exactly twice the pixels of
 * the screen, and the browser makes one clean tone out of four.
 */
function densityOf(wide: number): number {
  const screen = window.devicePixelRatio || 1;
  return screen < 2 && 2 * screen * wide <= 2200 ? 2 * screen : Math.min(3, screen);
}

/** The letters have to be there before the first medal is printed. */
export async function loadLetters(): Promise<void> {
  await document.fonts?.load(fontOf(40), 'ABCDEFGHIKLMNOPRSTUVW').catch(() => undefined);
}

/** The shadow of a medal that lies on the paper: short lines to the lower right of its edge. */
function shadow(w: number): Plate {
  const plate = new Plate();
  const fallen = circle(EDGE - 1, 90, 9.5, 12.5);
  const coin = circle(EDGE + 1, 90);
  const gap = 3.6 * w;
  for (let row = -120; row <= 120; row += 1) {
    const b = row * gap;
    if (Math.abs(b) > EDGE + 20) continue;
    plate.broken(180, (t) => {
      const a = -230 + 460 * t;
      const spot: Pt = [(a - b) * Math.SQRT1_2, (a + b) * Math.SQRT1_2];
      return [spot, inside(fallen, spot[0], spot[1]) && !inside(coin, spot[0], spot[1]) ? 1 : -1];
    }, w * 0.8, 'line');
  }
  return plate;
}

/**
 * `wide` is the width of the canvas on the page. A medal that lies in the
 * cabinet throws a shadow and leaves some room round itself; one that is held
 * in the hand fills the canvas. `tilt` turns the drawing and not the canvas,
 * because a print that the browser turns afterwards loses its fine lines.
 * Returns false where there is no canvas.
 */
export function printMedal(canvas: HTMLCanvasElement, medal: MedalRecord, side: Side, wide: number, lying = false, tilt = 0): boolean {
  const pen = wide > 0 ? canvas.getContext('2d') : null;
  if (!pen) return false;
  const pixels = Math.round(wide * densityOf(wide));
  canvas.width = pixels;
  canvas.height = pixels;
  const reach = lying ? REACH.lying : REACH.face;
  const w = clamp((2 * reach) / wide, 0.7, 2);
  const zoom = pixels / (2 * reach);
  pen.setTransform(zoom, 0, 0, zoom, pixels / 2, pixels / 2);
  if (lying) shadow(w).draw(pen, QUIET);
  pen.rotate(tilt);

  const word = nameArc(medal.name, w, (glyph, size) => {
    pen.font = fontOf(size);
    return pen.measureText(glyph).width;
  });
  for (const { plate, inks, clip } of medalLayers(medal.id, side, w, word.reach)) {
    pen.save();
    if (clip) {
      pen.beginPath();
      pen.arc(0, 0, FIELD, 0, TAU);
      pen.clip();
    }
    plate.draw(pen, inks);
    pen.restore();
  }
  pen.textAlign = 'center';
  pen.lineJoin = 'round';
  pen.strokeStyle = '#000';
  pen.lineWidth = 5 * w;
  pen.fillStyle = LOUD.line;
  for (const { glyph, x, y, turn, size } of word.glyphs) {
    pen.save();
    pen.translate(x, y);
    pen.rotate(turn);
    pen.font = fontOf(size);
    pen.strokeText(glyph, 0, 0);
    pen.fillText(glyph, 0, 0);
    pen.restore();
  }
  return true;
}
