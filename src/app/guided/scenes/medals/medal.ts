/*
 * The body of a medal: a round piece of metal with a milled edge, a raised rim
 * and a band with the name in capitals. The middle of the medal is the zero
 * point and its edge has a radius of 200; the picture stands in the field
 * inside the band. `w` is the weight of a plain line in this measure, so that
 * a line keeps its strength when the medal is shown small.
 */

import { Plate, TAU, clamp, ellipse, lerp, smooth } from '../aion/engrave';
import type { Palette, Pt } from '../aion/engrave';
import type { Side } from '../../../data/medals';

export type { Side };

/** A picture in two depths: what waits in the background, and what one looks at. */
export interface Picture {
  back: Plate;
  front: Plate;
}

export interface MedalLayer {
  plate: Plate;
  inks: Palette;
  /** The layer ends at the edge of the field. */
  clip: boolean;
}

export interface Glyph {
  glyph: string;
  x: number;
  y: number;
  turn: number;
  size: number;
}

export const EDGE = 200;
export const FIELD = 156;
/** Notches round the edge. */
export const NOTCHES = 360;

const BAND = { inner: 162, outer: 190.5, middle: 176.2 };

export const LOUD: Palette = { line: '#f4f0e8', shade: '#a7a29a', accent: '#d4af37', accentShade: '#a98a2f', cover: '#000', gap: '#000' };
export const QUIET: Palette = { line: '#a7a29a', shade: '#7b766c', accent: '#a98a2f', accentShade: '#a98a2f', cover: '#000', gap: '#000' };

const TOP = -Math.PI / 2;

export const circle = (r: number, count = 120, x = 0, y = 0): Pt[] => ellipse(x, y, r, r, 0, 0, TAU, count).slice(0, -1);
const on = (angle: number, r: number): Pt => [Math.cos(angle) * r, Math.sin(angle) * r];

/** How far a place on the rim is turned away from the light in the upper left: 0 lit, 1 in shade. */
const turned = (angle: number): number => smooth(-0.75, 0.95, Math.cos(angle - 0.93));

const letterSize = (w: number): number => Math.max(24, 13.6 * w);

/** The capitals of a name along the upper half of the band, and half the angle that they take. `measure` gives the width of a capital. */
export function nameArc(name: string, w: number, measure: (glyph: string, size: number) => number): { glyphs: Glyph[]; reach: number } {
  const size = letterSize(w);
  const letters = [...name.toUpperCase()];
  const gap = size * 0.1;
  const widths = letters.map((glyph) => (glyph === ' ' ? size * 0.34 : measure(glyph, size)) + gap);
  const foot = BAND.middle - size * 0.35;
  const long = widths.reduce((sum, width) => sum + width, 0);
  let walked = -long / 2;
  const glyphs = letters.flatMap((glyph, index) => {
    const angle = TOP + (walked + widths[index] / 2) / BAND.middle;
    walked += widths[index];
    if (glyph === ' ') return [];
    const [x, y] = on(angle, foot);
    return [{ glyph, x, y, turn: angle - TOP, size }];
  });
  return { glyphs, reach: long / 2 / BAND.middle };
}

/** The rim with its edge and its band; on the dark side the band is covered with lines and the letters are spared out. */
export function rim(w: number, side: Side, reach: number): { ground: Plate; metal: Plate } {
  const metal = new Plate();
  const ground = new Plate();
  ground.cover(circle(EDGE - 0.4, 180));
  const bright = side === 'bright';

  /* the milled edge, seen from the front */
  const step = w > 1.35 ? 2 : 1;
  for (let notch = 0; notch < NOTCHES; notch += step) {
    const angle = (notch / NOTCHES) * TAU;
    metal.cut([on(angle, EDGE - 4.4), on(angle, EDGE)], () => w * lerp(1.05, 1.6, turned(angle)), 'line');
  }
  metal.contour(circle(EDGE - 5, 160), w * 0.8, w * 2.4);

  /* the slope from the raised rim down to the band: in shade below on the right, lit above on the left */
  metal.contour(circle(BAND.outer, 160), w * 0.7, w * 1.2);
  const strokes = Math.round(300 / Math.max(1, w));
  for (let index = 0; index < strokes; index += 1) {
    const angle = (index / strokes) * TAU;
    const dark = turned(angle);
    if (dark < [0.42, 0.75, 0.56, 0.9][index % 4]) continue;
    metal.cut([on(angle, BAND.outer), on(angle, EDGE - 5)], () => w * 0.7, 'shade');
  }

  /* the band: turned metal */
  const gap = Math.max(2.3, 2.5 * w);
  const rows = Math.floor((BAND.outer - BAND.inner - 2.4) / gap);
  for (let row = 1; row <= rows; row += 1) {
    const r = BAND.inner + ((BAND.outer - BAND.inner) * row) / (rows + 1);
    if (bright) {
      const wait = [0.3, 0.75, 0.5, 0.92][row % 4];
      metal.broken(150, (t) => {
        const angle = TOP + t * TAU;
        const away = Math.min(t, 1 - t) * TAU;
        return [on(angle, r), away < reach + 0.1 ? -1 : turned(angle) * 0.95 - wait];
      }, w * 0.62, 'shade');
    } else {
      ground.cut(ellipse(0, 0, r, r, 0, 0, TAU, 150), () => w * lerp(0.55, 0.85, (row % 2) * 0.5), 'shade');
    }
  }
  /* two small stars close the name */
  for (const way of [-1, 1]) {
    const [x, y] = on(TOP + way * (reach + 0.12), BAND.middle);
    const r = 6.4;
    metal.cover(circle(r * 1.3, 16, x, y));
    for (let ray = 0; ray < 4; ray += 1) {
      const angle = TOP + way * (reach + 0.12) + (ray * Math.PI) / 2;
      metal.cut([[x, y], [x + Math.cos(angle) * r, y + Math.sin(angle) * r]], (t) => r * 0.46 * (1 - t) + 0.2, 'line');
    }
  }

  /* the edge of the field: its step throws a shadow from the upper left */
  metal.contour(circle(BAND.inner, 150).reverse(), w * 0.8, w * 1.3);
  const pearls = w > 1.35 ? 72 : 108;
  for (let pearl = 0; pearl < pearls; pearl += 1) {
    const [x, y] = on(((pearl + 0.5) / pearls) * TAU, (BAND.inner + FIELD) / 2);
    const r = clamp((TAU * 159) / pearls / 3.4, 1, 3);
    metal.cut(circle(r / 2, 8, x, y).concat([[x + r / 2, y]]), () => r * 1.02, bright ? 'line' : 'shade');
  }
  metal.contour(circle(FIELD, 150), w * 0.8, w * 1.1, bright ? 'line' : 'shade');
  return { ground, metal };
}
