/* The words in the picture: for every step the places that each label may take. */

import { GOLD, INK, SOFT } from '../../sceneKit';
import type { LabelLine, Spot } from '../../sceneKit';
import { grownOf, holeOf, openingOf, rungsOf, tiltOf, vesselOf } from './compose';
import type { Art, Look } from './compose';
import { RIVER, crackAt, tilted } from './land';

export interface LabelSpec {
  key: string;
  lines: LabelLine[];
  spots: Spot[];
}

const lines = (color: string, ...texts: string[]): LabelLine[] => texts.map((text) => ({ text, color }));
const spot = (x: number, y: number, anchor: Spot['anchor'] = 'middle'): Spot => ({ x, y, anchor });

/** From the first opening on the roots tear, and from the second on the picture speaks of two sides. */
export const TEAR = 0.02;
export const SPLIT = 0.3;

export function labelsOf(step: number, art: Art, look: Look, size: number): LabelSpec[] {
  const { width: w, height: h, narrow } = art.frame;
  const short = w < 760;
  const edge = narrow ? 5 : 12;
  const row = size + 3;
  const { near } = art;
  const { n } = near;

  if (step === 0) {
    const low = h - (narrow ? 6 : 15);
    return [
      { key: 'church', lines: lines(INK, narrow ? 'the Church, the Creed' : 'the Church and its Creed'), spots: [spot(0.505 * w, 0.135 * h, 'start')] },
      { key: 'antiquity', lines: lines(SOFT, 'antiquity'), spots: [spot(0.085 * w, 0.27 * h)] },
      { key: 'today', lines: lines(SOFT, 'today'), spots: [spot(0.885 * w, 0.43 * h)] },
      { key: 'undercurrent', lines: lines(GOLD, narrow ? 'undercurrent' : 'the undercurrent'), spots: [spot(0.872 * w, (RIVER - 0.052) * h + size * 0.35 - (narrow ? 1 : 0))] },
      { key: 'gnostics', lines: lines(GOLD, 'Gnostic systems'), spots: [spot(0.15 * w, low), spot(edge, low, 'start')] },
      { key: 'alchemy', lines: lines(GOLD, 'alchemy'), spots: [spot(0.47 * w, low)] },
      { key: 'science', lines: lines(GOLD, 'natural science'), spots: [spot(0.87 * w, low), spot(w - edge, low, 'end')] },
    ];
  }
  if (step === 1) {
    const scale = art.landscapeScale(look.lamp);
    /** The middle of the open ground under a place. */
    const gapAt = (x: number): number => {
      const y = crackAt(art.frame, x);
      return ((y + tilted(art.frame, [x, y], tiltOf(look))[1]) / 2 + look.shiftY) * scale + size * 0.36;
    };
    const riftX = 0.5 * w;
    if (openingOf(look.year) < SPLIT) {
      return [{ key: 'joined', lines: lines(GOLD, openingOf(look.year) < TEAR ? 'roots join church and river' : 'the roots tear'), spots: [spot(0.56 * w, 0.105 * h * scale)] }];
    }
    return [
      { key: 'faith', lines: short ? lines(INK, 'faith: knows', 'only the inside') : lines(INK, 'faith: knows only the inside'), spots: [spot((short ? 0.55 : 0.5) * w, (short ? 0.075 : 0.115) * h * scale, 'start')] },
      { key: 'science', lines: short ? lines(INK, 'science: knows', 'only the outside') : lines(INK, 'science: knows only the outside'), spots: [spot(w - edge, (short ? 0.36 : 0.39) * h * scale, 'end')] },
      { key: 'rift', lines: lines(GOLD, narrow ? 'the rift' : 'rift between faith and knowledge'), spots: [spot(riftX, gapAt(riftX))] },
    ];
  }
  if (step === 2) {
    const [hx] = holeOf(art.frame);
    const y = look.shiftY;
    const thin = narrow ? lines(INK, 'Christian: up to', '1,900 years') : lines(INK, 'Christian layer:', '500 to 1,900 years');
    return [
      { key: 'place', lines: narrow ? lines(INK, 'nature: no place', 'in the Creed') : lines(INK, 'nature: no place in the Creed'), spots: [spot(w - edge, narrow ? 0.07 * h : 0.075 * h, 'end')] },
      { key: 'thin', lines: thin, spots: [spot(0.11 * w, 0.54 * h + y + size * 0.35 - row / 2)] },
      { key: 'studied', lines: narrow ? lines(GOLD, 'nature, from outside', 'and from inside') : lines(GOLD, 'nature studied from outside and from inside'), spots: [spot(hx, (RIVER + 0.034) * h + y + size + (narrow ? 1 : 5))] },
      { key: 'thick', lines: lines(SOFT, short ? 'pagan: far longer' : 'the much longer pagan past'), spots: [spot(0.5 * w, h - (narrow ? 6 : 13)), spot(edge, h - 6, 'start')] },
    ];
  }
  const left = near.axis - near.rail - (narrow ? 8 : 18);
  const [px, py] = art.personAt;
  const beside = px + (1.36 * art.personSize) / 7.5;
  if (step === 3) {
    const [a, b] = art.ladder.gap;
    const middle = (a + b) / 2;
    const below = near.ground - (narrow ? row + 7 : 34 * n);
    return [
      { key: 'pictures', lines: narrow ? lines(INK, 'the pictures', 'of the Church') : lines(INK, 'the pictures of the Church'), spots: [spot(near.axis + near.half + 40 * n, near.spring - 30 * n, 'start')] },
      { key: 'believed', lines: lines(GOLD, 'believed,', 'no longer', 'experienced'), spots: [spot(left, Math.min(middle - row * 0.62, below - 2 * row - 14), 'end')] },
      { key: 'ladder', lines: narrow ? lines(INK, 'from dogma', 'to experience') : lines(INK, 'from dogma to', 'inner experience'), spots: [spot(left, below, 'end')] },
      { key: 'person', lines: lines(INK, 'person', 'of today'), spots: [spot(beside + (narrow ? 3 : 6), py - 0.56 * art.personSize, 'start')] },
    ];
  }
  if (step === 4) {
    const grown = grownOf(art.frame);
    const flask = vesselOf(art.frame);
    const s = grown.size / 7.5;
    return [
      { key: 'unconscious', lines: lines(INK, 'unconscious'), spots: [spot(grown.x - 0.86 * s, grown.y - 6.85 * s, 'end')] },
      { key: 'conscious', lines: lines(INK, 'conscious'), spots: [spot(grown.x + 0.86 * s, grown.y - 6.85 * s, 'start')] },
      { key: 'symbol', lines: narrow ? lines(GOLD, 'symbol: the', 'uniting third') : lines(GOLD, 'symbol:', 'the uniting third'), spots: [spot(grown.x + 1.6 * s, grown.y - 4.1 * s, 'start')] },
      { key: 'doctrine', lines: lines(GOLD, 'doctrine', 'of the Church'), spots: [spot(near.axis - near.half - (narrow ? 3 : 12), near.bookEdge[1] + near.figureHeight * 0.087 - row / 2 + 0.35 * size, 'end')] },
      { key: 'theoria', lines: narrow ? lines(GOLD, 'theoria', 'of the', 'alchemists') : lines(GOLD, 'theoria', 'of the alchemists'), spots: [spot(flask.x, flask.foot - 1.58 * flask.height - (narrow ? 2 : 1) * row)] },
    ];
  }
  const slots = rungsOf(art.ladder.gap);
  const spread = narrow ? 0 : Math.max(0, row + 2 - (slots.stone - slots.whole) / 2);
  const side = art.fishCentre - art.fishSize / 2 - (narrow ? 6 : 10);
  return [
    { key: 'christ', lines: narrow ? lines(INK, 'Christ of', 'the gospels') : lines(INK, 'Christ of the gospels'), spots: [spot(near.axis + near.half + 40 * n, near.spring - 30 * n, 'start')] },
    { key: 'fish', lines: lines(GOLD, 'fish'), spots: [spot(side, slots.fish + size * 0.36, 'end')] },
    { key: 'stone', lines: narrow ? lines(GOLD, 'the stone') : lines(GOLD, 'stone of', 'the alchemists'), spots: [spot(left, slots.stone + size * 0.36 - (narrow ? 0 : row / 2) + spread, 'end')] },
    { key: 'self', lines: narrow ? lines(GOLD, 'the self') : lines(GOLD, 'self:', 'human wholeness'), spots: [spot(left, slots.whole + size * 0.36 - (narrow ? 0 : row / 2) - spread, 'end')] },
    { key: 'person', lines: lines(INK, 'person', 'of today'), spots: [spot(beside + (narrow ? 3 : 6), py - 0.56 * art.personSize, 'start')] },
    { key: 'water', lines: lines(INK, 'the unconscious'), spots: [spot(0.76 * w, h - (narrow ? 12 : 30)), spot(w - edge, h - 12, 'end')] },
  ];
}
