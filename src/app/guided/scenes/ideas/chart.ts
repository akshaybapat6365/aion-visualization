/*
 * The map of the sky. The sky is a disc with a radius of 1000 units round the
 * brightest star; every idea has its place on a figure, and where the figure
 * allows it a meaning too: the light in the hand is the ego, the dark on the
 * ground the shadow, the two pans of the scales are Christ and Antichrist.
 */

import type { Pt } from '../aion/engrave';
import type { Burin } from '../aion/burin';
import { REACH, balance } from './balance';
import { BITE, RING, TIPS, crystal } from './crystal';
import { fishes } from './fishes';
import { ROSE, rose } from './rose';
import { serpent } from './serpent';
import { still } from './still';
import { LAMP } from './walker';

export type GroupId = 'person' | 'whole' | 'light' | 'sky' | 'work' | 'gnosis' | 'four';

export const SKY = 1000;

export interface Figure {
  id: GroupId;
  /** The zero point of the drawing. */
  at: Pt;
  /** The room the drawing takes round its zero point, in its own units: left, top, right, bottom. */
  room: readonly [number, number, number, number];
  /** Units of the sky for one unit of the drawing. */
  size: number;
  /** Draws the figure; the walker is made by people.ts and has a plate of its own. */
  draw: ((burin: Burin) => void) | 'walker';
  /** Where the name of the constellation stands in the ring, in degrees from the top. The one in the middle has none. */
  angle: number | null;
  /** The point that stands in the middle of a small window when the sky glides here. */
  middle: Pt;
}

/** The height of a head of the walker. */
export const HEAD = 81;

export const FIGURES: readonly Figure[] = [
  { id: 'sky', at: [-8, -672], size: 1.1, room: [-335, -220, 335, 220], draw: fishes, angle: 0, middle: [0, -650] },
  { id: 'light', at: [592, -326], size: 1.07, room: [-290, -290, 290, 312], draw: balance, angle: 60, middle: [575, -315] },
  { id: 'gnosis', at: [578, 352], size: 1.08, room: [-260, -270, 320, 285], draw: serpent, angle: 120, middle: [590, 335] },
  { id: 'work', at: [-4, 672], size: 1, room: [-290, -290, 310, 290], draw: still, angle: 180, middle: [0, 650] },
  { id: 'four', at: [-584, 356], size: 1.06, room: [-285, -285, 285, 285], draw: crystal, angle: 240, middle: [-575, 345] },
  { id: 'person', at: [-600, -34], size: HEAD, room: [-5.4, -8, 4.9, 1.3], draw: 'walker', angle: 300, middle: [-600, -300] },
  { id: 'whole', at: [0, 0], size: 1, room: [-322, -322, 322, 322], draw: rose, angle: null, middle: [0, 0] },
];

const on = (id: GroupId, x: number, y: number): Pt => {
  const { at, size } = FIGURES.find((figure) => figure.id === id) as Figure;
  return [at[0] + x * size, at[1] + y * size];
};
const walk = (x: number, y: number): Pt => on('person', x, y);
const petal = (eighth: number): Pt => [Math.sin((eighth * Math.PI) / 4) * ROSE, -Math.cos((eighth * Math.PI) / 4) * ROSE];
const tip = (name: keyof typeof TIPS): Pt => on('four', TIPS[name][0], TIPS[name][1]);

export interface Star {
  id: string;
  at: Pt;
  /** Brightness as on old charts: 1 is the brightest. */
  size: 1 | 2 | 3 | 4;
}

const star = (id: string, size: Star['size'], at: Pt): Star => ({ id, at, size });

export const STARS: readonly Star[] = [
  /* the walker: the light, the dark, and what lies between */
  star('ego', 2, walk(LAMP[0], LAMP[1] + 0.06)),
  star('unconscious', 2, walk(-1.7, -4.62)),
  star('collective-unconscious', 3, walk(-3.1, -0.95)),
  star('archetype', 2, walk(0.3, -7.56)),
  star('shadow', 2, walk(-4.0, 0.32)),
  star('projection', 3, walk(2.1, 0.02)),
  star('anima', 3, walk(-0.02, -5.5)),
  star('animus', 3, walk(1.22, -2.36)),
  /* the flower */
  star('self', 1, [0, 0]),
  star('symbol', 3, petal(0)),
  star('completeness', 3, petal(1)),
  star('god-image', 2, petal(2)),
  star('individuation', 2, petal(4)),
  star('mandala', 3, petal(5)),
  star('inflation', 4, petal(7)),
  /* the scales */
  star('opposites', 2, on('light', 0, -176)),
  star('christ', 2, on('light', -REACH, -44)),
  star('antichrist', 2, on('light', REACH, -14)),
  star('privatio-boni', 4, on('light', 0, 138)),
  star('leviathan', 3, on('light', 0, 262)),
  /* the two Fishes and their cord */
  star('fish', 2, on('sky', -262, -138)),
  star('two-fishes', 3, on('sky', 0, 0)),
  star('spring-point', 4, on('sky', -304, 50)),
  star('age-of-the-fishes', 2, on('sky', 104, 215)),
  star('great-conjunction', 4, on('sky', 302, 118)),
  star('synchronicity', 4, on('sky', -170, 126)),
  star('prophecy', 3, on('sky', 156, -124)),
  star('enantiodromia', 3, on('sky', 304, -50)),
  /* the still */
  star('stone', 2, on('work', -122, -262)),
  star('alchemy', 2, on('work', -122, -92)),
  star('remora', 4, on('work', -154, 38)),
  star('first-matter', 3, on('work', -122, 206)),
  star('doctrine', 4, on('work', 66, -88)),
  star('magnet', 3, on('work', 206, 176)),
  /* the serpent */
  star('serpent', 2, on('gnosis', -104, -222)),
  star('gnostics', 2, on('gnosis', 60, -112)),
  star('original-man', 3, on('gnosis', -40, 226)),
  star('mistaken-creator', 4, on('gnosis', 274, -76)),
  /* the crystal in its ring */
  star('marriage-quaternio', 3, tip('top')),
  star('shadow-quaternio', 4, tip('left')),
  star('quaternity', 2, tip('right')),
  star('moses-quaternio', 4, tip('front')),
  star('rotundum', 3, tip('foot')),
  star('uroboros', 3, on('four', Math.sin(BITE) * RING, -Math.cos(BITE) * RING)),
];

export const STAR_BY_ID: ReadonlyMap<string, Star> = new Map(STARS.map((entry) => [entry.id, entry]));

/** Faces and other small things that no name should cover. */
export const KEEP: readonly { at: Pt; radius: number }[] = [
  { at: walk(0.6, -6.9), radius: 76 },
  { at: on('light', -REACH, 27), radius: 56 },
  { at: on('light', REACH, 36), radius: 48 },
  { at: on('sky', 262, 122), radius: 26 },
  { at: on('gnosis', -140, -190), radius: 44 },
  { at: on('work', -144, 26), radius: 34 },
];

/** The fine lines that join the stars of a constellation. */
export const LINES: readonly (readonly [string, string])[] = [
  ['archetype', 'anima'], ['anima', 'ego'], ['anima', 'unconscious'], ['unconscious', 'collective-unconscious'], ['anima', 'animus'], ['animus', 'projection'], ['animus', 'shadow'],
  ['self', 'symbol'], ['self', 'completeness'], ['self', 'god-image'], ['self', 'individuation'], ['self', 'mandala'], ['self', 'inflation'],
  ['opposites', 'christ'], ['opposites', 'antichrist'], ['opposites', 'privatio-boni'], ['privatio-boni', 'leviathan'],
  ['fish', 'prophecy'], ['prophecy', 'enantiodromia'], ['enantiodromia', 'two-fishes'], ['two-fishes', 'spring-point'], ['spring-point', 'synchronicity'], ['synchronicity', 'age-of-the-fishes'], ['age-of-the-fishes', 'great-conjunction'],
  ['stone', 'alchemy'], ['alchemy', 'remora'], ['remora', 'first-matter'], ['stone', 'doctrine'], ['doctrine', 'magnet'],
  ['serpent', 'gnostics'], ['gnostics', 'original-man'], ['gnostics', 'mistaken-creator'],
  ['marriage-quaternio', 'shadow-quaternio'], ['marriage-quaternio', 'moses-quaternio'], ['marriage-quaternio', 'quaternity'], ['shadow-quaternio', 'rotundum'], ['moses-quaternio', 'rotundum'], ['quaternity', 'rotundum'], ['marriage-quaternio', 'uroboros'],
];
