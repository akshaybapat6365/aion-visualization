/* The land under the sky: what stands where, the ground, and the hills far behind. */

import * as early from './early';
import type { Draw } from './early';
import * as middle from './middle';
import * as modern from './modern';
import { Burin, chance, lerp } from './tools';
import type { Pt } from './tools';
import { EVENTS, xOf } from './years';

export interface Thing {
  id: string;
  /** Place of its foot on the strip, in units. */
  x: number;
  draw: Draw;
  /** The event it belongs to. */
  event: number;
  /** Where it reaches to on both sides, for the light. */
  half: number;
}

const event = (id: string): number => EVENTS.findIndex((entry) => entry.id === id);
const at = (id: string, move = 0): number => xOf(EVENTS[event(id)].year) + move;

/** Trees and hills without a story. */
const grove = (seed: number, kinds: readonly ('round' | 'cypress' | 'palm' | 'bush' | 'fir')[], wide = 90, high = 62): Draw => (b) => {
  const random = chance(seed);
  kinds.forEach((kind, index) => {
    const x = lerp(-wide, wide, kinds.length > 1 ? index / (kinds.length - 1) : 0.5) + (random() - 0.5) * 18;
    const tall = high * lerp(0.72, 1.2, random()) * (kind === 'bush' ? 0.3 : kind === 'cypress' ? 1.25 : 1);
    if (kind === 'fir') b.fir(x, (index % 2) * 3, tall, seed + index);
    else b.tree(kind, x, (index % 2) * 3, tall, seed + index);
  });
};

/* From left to right; what comes later stands in front. */
const PLACED: readonly (readonly [string, number, Draw, string | null, number])[] = [
  ['pyramids', -640, early.pyramids, null, 110],
  ['flock', -348, early.flock, null, 70],
  ['town', at('three-meetings', 8), early.town, 'three-meetings', 80],
  ['temple', at('temple-falls', -26), early.temple, 'temple-falls', 60],
  ['horns', at('revelation', 34), early.sevenHorns, 'revelation', 24],
  ['tombs', at('valentinus', -58), early.tombs, null, 40],
  ['hands', at('two-hands'), early.twoHands, 'two-hands', 30],
  ['slab', at('fish-sign'), early.slab, 'fish-sign', 40],
  ['lighthouse', at('origen', 14), early.lighthouse, 'origen', 40],
  ['aqueduct', at('origen', 340), early.aqueduct, null, 110],
  ['basilica', at('augustine', 6), early.basilica, 'augustine', 70],
  ['columns', 2330, early.fallenColumns, null, 60],
  ['monastery', at('benedict'), early.monastery, 'benedict', 90],
  ['oasis', at('islam', 60), early.oasis, 'islam', 50],
  ['east', at('morienus', -20), early.easternCity, 'morienus', 100],
  ['wooden', at('north-wind', -330), early.woodenVillage, null, 80],
  ['wind', at('north-wind'), early.northWind, 'north-wind', 70],
  ['castle', at('middle-of-age', -330), middle.castle, null, 80],
  ['voices', at('middle-of-age', 24), middle.newVoices, 'middle-of-age', 60],
  ['grove-3', at('middle-of-age', 260), grove(8, ['round', 'bush', 'round', 'fir'], 84), null, 60],
  ['onion', at('bogomil', -24), early.chapel({ roof: 'onion', tower: 84, long: 58 }), 'bogomil', 40],
  ['fish', at('round-fish'), middle.roundFish, 'round-fish', 34],
  ['rings', at('joachim', 22), middle.threeRings, 'joachim', 70],
  ['cathedral', at('roger-bacon', -18), middle.cathedral, 'roger-bacon', 110],
  ['gothic', at('eckhart', 26), middle.gothicTown, 'eckhart', 90],
  ['reckoner', at('dailly', 6), middle.reckoner, 'dailly', 60],
  ['hermitage', at('brother-klaus', 74), middle.hermitage, 'brother-klaus', 60],
  ['press', at('brother-klaus', -76), middle.press, null, 50],
  ['door', at('reformation'), middle.churchDoor, 'reformation', 50],
  ['seer', at('nostradamus'), middle.seer, 'nostradamus', 50],
  ['alchemy', at('dorn', 90), middle.alchemy, 'dorn', 80],
  ['sea', at('remora-text', 206), middle.openSea, null, 120],
  ['remora', at('remora-text', 14), middle.tinyFish, 'remora-text', 30],
  ['towers', at('faith-knowledge', -46), middle.twoTowers, 'faith-knowledge', 90],
  ['barricade', at('new-calendar', 6), middle.barricade, 'new-calendar', 60],
  ['laboratory', at('materialism', -14), modern.laboratory, 'materialism', 70],
  ['birth', at('born'), modern.birthHouse, 'born', 40],
  ['railway', at('born', 470), modern.railway, null, 130],
  ['zurich', at('proof', -100), modern.zurich, 'proof', 100],
  ['clinic', at('clinic', 14), modern.clinic, 'clinic', 100],
  ['couch', at('meets-freud', 4), modern.couch, 'meets-freud', 90],
  ['descent', at('breaks-with-freud'), modern.descent, 'breaks-with-freud', 60],
  ['grove-7', at('breaks-with-freud', 208), grove(17, ['fir', 'round', 'fir', 'bush', 'fir'], 80), null, 60],
  ['tower', at('breaks-with-freud', 500), modern.lakeTower, null, 100],
  ['grove-8', at('myth-1933', -238), grove(27, ['round', 'fir', 'bush', 'fir'], 60), null, 50],
  ['storm', at('myth-1933'), modern.storm, 'myth-1933', 100],
  ['grove-9', at('myth-1933', 290), grove(35, ['fir', 'fir', 'bush', 'fir'], 60, 54), null, 50],
  ['ruins', at('war-ends', -10), modern.ruins, 'war-ends', 130],
  ['book', at('aion-german', 4), modern.openBook, 'aion-german', 60],
  ['grove-10', at('aion-english', -170), grove(43, ['round', 'bush', 'cypress', 'round'], 60), null, 50],
  ['house', at('dies', -6), modern.lakeHouse, 'dies', 100],
  ['lake', at('dies', 500), modern.farLake, null, 200],
];

export const THINGS: readonly Thing[] = [
  ...PLACED.map(([id, x, draw, name, half]) => ({ id, x, draw, event: name === null ? -1 : event(name), half })),
  { id: 'grove-1', x: 2198, draw: grove(5, ['cypress', 'bush', 'round', 'cypress'], 64), event: -1, half: 50 },
  { id: 'grove-2', x: 3820, draw: grove(11, ['palm', 'bush', 'palm'], 50, 74), event: -1, half: 40 },
  { id: 'grove-0', x: -176 - 24, draw: grove(3, ['palm', 'bush', 'palm'], 34, 58), event: -1, half: 30 },
];

/** Stretches of water: there the ground is left out. */
const WATER: readonly (readonly [number, number])[] = [
  [at('origen', -84), at('origen', 126)],
  [at('remora-text', -20), at('remora-text', 372)],
  [at('born', -62), at('born', 252)],
  [at('breaks-with-freud', 300), at('breaks-with-freud', 700)],
  [at('dies', -214), at('dies', 1500)],
];

/** Length of a piece of ground in units. */
export const TILE = 420;

/** Grass, pebbles and short lines along the edge of the ground. */
export function ground(b: Burin, index: number): void {
  const random = chance(900 + index * 7);
  const wet = (x: number): boolean => WATER.some(([from, to]) => x + index * TILE > from && x + index * TILE < to);
  let run: Pt[] = [];
  const flush = (): void => {
    if (run.length > 2) b.plate.cut(b.on(run), () => b.w * 1.15);
    run = [];
  };
  for (let x = 0; x <= TILE; x += 6) {
    if (wet(x)) flush();
    else run.push([x, 1.2 * Math.sin((x + index * TILE) / 37) + 0.6 * Math.sin((x + index * TILE) / 11)]);
  }
  flush();
  for (let mark = 0; mark < 46; mark += 1) {
    const x = random() * TILE;
    const y = 3 + random() ** 1.6 * 13;
    const kind = random();
    if (wet(x) || wet(x + 14)) continue;
    if (kind < 0.62) b.stroke([[x, y], [x + lerp(5, 13, random()), y + 0.6], [x + lerp(16, 30, random()), y + 0.2]], 0.85, 'shade');
    else if (kind < 0.9) for (const [dx, up] of [[-2, 5], [0, 7], [2.4, 4.4]] as const) b.stroke([[x, y - 2], [x + dx * 0.5, y - 2 - up * 0.6], [x + dx, y - 2 - up]], 0.9);
    else b.plate.contour(b.on([[x, y], [x + 2, y - 2.4], [x + 5, y - 2], [x + 6.4, y]]), b.w * 0.7, b.w * 1.2);
  }
}

/** Length of a piece of the far hills in units. */
export const FAR_TILE = 760;

const ridge = (x: number, deep: number): number => {
  const phase = deep * 1.7;
  return -(deep ? 26 : 50) - 15 * Math.sin(x / 121 + phase) - 10 * Math.sin(x / 57 + phase * 2.3) - 4 * Math.sin(x / 23 + phase);
};

/** Two rows of hills with short cuts on the side away from the light. */
export function farHills(b: Burin, index: number): void {
  const start = index * FAR_TILE;
  for (const deep of [0, 1]) {
    const random = chance(300 + index * 13 + deep);
    const rim: Pt[] = Array.from({ length: 96 }, (_, spot) => {
      const x = (spot / 95) * FAR_TILE;
      return [x, ridge(x + start, deep)] as Pt;
    });
    b.plate.cover(b.on([...rim, [FAR_TILE, 0], [0, 0]]));
    for (let mark = 0; mark < (deep ? 90 : 120); mark += 1) {
      const x = random() * (FAR_TILE - 16);
      const fall = ridge(x + start + 3, deep) - ridge(x + start - 3, deep);
      if (fall < 0.2) continue;
      const top = ridge(x + start, deep) + random() ** 1.3 * 22 + 2;
      const long = lerp(5, 15, random()) * Math.min(1.4, 0.5 + fall * 0.4);
      if (top > -4) continue;
      b.stroke([[x, top], [x + long * 0.44, top + long * 0.42], [x + long, top + long * 0.7]], 0.85, 'shade');
    }
    b.plate.cut(b.on(rim), () => b.w * (deep ? 1.1 : 0.9), deep ? 'line' : 'shade');
  }
}
