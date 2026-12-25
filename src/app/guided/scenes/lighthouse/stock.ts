/*
 * The stock of drawings. A drawing that is seen from near and from far is cut
 * anew for each distance, because a line keeps its width while the things
 * grow and shrink.
 */

import { GROUND_HALF, ISLES, groundTop, keeperAt } from './compose';
import type { Frame } from './compose';
import { cavePlate, facePlate, groundPlate, ledgePlate, wavePlate } from './forms';
import { MAIN, cleftPlate, mountainPlates } from './mountain';
import type { MountainPlates, Peak } from './mountain';
import { keeperPlate, watcherPlate } from './people';
import type { Plate } from './engrave';
import { splashPlate, surfPlate } from './sea';
import type { Cell } from './sheets';
import { chestPlate, coastPlate, dinghyPlate, fishPlate, glassPlate, gullPlate, heartPlate, hookPlate, linerPlate, sailPlate } from './things';
import { cranePlate, detailFor, flamePlate, hutPlate, isletPlate, railPlate, stairPlate, towerPlate } from './tower';
import type { Detail } from './tower';

export interface Edition {
  name: string;
  /** Pixels for one unit. */
  k: number;
}

export interface Stock {
  cells: Map<string, Cell>;
  /** All editions of a drawing, from the smallest to the largest. */
  parts: Map<string, Edition[]>;
}

const ALL = [0, 1, 2, 3, 4, 5];
/** Height of the keeper on the gallery. */
const KEEPER_SIZE = 24;
/** The far things are drawn a little smaller or larger than they are cut. */
export const COAST = 1.02;
export const LINER = 0.72;

type Make = (detail: Detail) => Plate | Generator<void, Plate>;

/** Both halves of a mountain come from one piece of work. */
function halves(peak: Peak, k: number, weight: number, deep?: number): (part: keyof MountainPlates) => () => Generator<void, Plate> {
  let made: MountainPlates | null = null;
  return (part) =>
    function* half() {
      made ??= yield* mountainPlates(peak, k, weight, true, deep);
      return made[part];
    };
}

export function stockOf(frame: Frame): Stock {
  const cells = new Map<string, Cell>();
  const parts = new Map<string, Edition[]>();
  const { boost, chest, prize, crew, cameras } = frame;

  const add = (part: string, tone: number, steps: readonly number[], size: number, make: Make): void => {
    const list = parts.get(part) ?? [];
    parts.set(part, list);
    for (const step of steps) {
      const k = cameras[step].s * size;
      const near = list.find((entry) => Math.abs(Math.log(entry.k / k)) < 0.05);
      if (near) {
        const cell = cells.get(near.name) as Cell;
        cells.set(near.name, { ...cell, steps: [...cell.steps, step] });
        continue;
      }
      const name = `${part}-${step + 1}`;
      list.push({ name, k });
      cells.set(name, { k, tone, steps: [step], make: () => make(detailFor(k)) });
    }
    list.sort((a, b) => a.k - b.k);
  };

  /* the house on the rock */
  add('islet', 2, ALL, 1, (d) => isletPlate(d).add(hutPlate(d)).add(stairPlate(d)));
  add('tower', 2, ALL, 1, (d) => towerPlate(d));
  add('crane-folded', 2, [0, 1], 1, (d) => cranePlate(d, true));
  add('crane', 2, [2, 3, 4, 5], 1, (d) => cranePlate(d));
  add('rail', 2, ALL, 1, (d) => railPlate(d));
  add('flame', 3, ALL, 1, (d) => flamePlate(d));
  add('surf', 2, ALL, 1, (d) => surfPlate(d.k, d.weight));
  for (const step of [0, 1, 3, 5]) add('keeper-watch', 2, [step], keeperAt(cameras[step].s), (d) => keeperPlate(KEEPER_SIZE * d.k, d.weight, 'watch'));
  add('keeper-wind', 2, [2], keeperAt(cameras[2].s), (d) => keeperPlate(KEEPER_SIZE * d.k, d.weight, 'wind'));
  add('keeper-steer', 2, [4], keeperAt(cameras[4].s), (d) => keeperPlate(KEEPER_SIZE * d.k, d.weight, 'steer'));
  add('keeper-hold', 2, [4], keeperAt(cameras[4].s), (d) => keeperPlate(KEEPER_SIZE * d.k, d.weight, 'hold'));

  /* in the light */
  add('gull', 2, [0, 1, 3], boost, (d) => gullPlate(d.k, d.weight));
  add('sail', 2, [0, 1, 3], boost, (d) => sailPlate(d.k, d.weight));

  /* the world outside */
  add('coast', 0.95, [1], COAST, (d) => coastPlate(d.k, d.weight, 5));
  add('coast-far', 0.6, [1], COAST, (d) => coastPlate(d.k, d.weight, 12));
  add('liner', 1.1, [1], LINER * (frame.narrow ? 1.2 : 1), (d) => linerPlate(d.k, d.weight));

  /* the mountain */
  const mountains = new Map<number, ReturnType<typeof halves>>();
  const mountain = (part: keyof MountainPlates): Make => ({ k, weight }) => {
    const known = mountains.get(k) ?? halves(MAIN, k, mountainWeight(k, weight), k === cameras[0].s ? 112 : k === cameras[4].s ? 200 : undefined);
    mountains.set(k, known);
    return known(part)();
  };
  add('rest', 1, ALL, 1, mountain('rest'));
  add('legs', 1, ALL, 1, mountain('legs'));
  add('bright', 1.85, [2], 1, mountain('legs'));
  add('cleft', 1.65, [2], 1, (d) => cleftPlate(d.k, d.weight));
  add('face', 2, [3], 1, (d) => facePlate(d.k, d.weight * 1.1));

  /* the two bases */
  add('ledge-1', 0.95, [0, 1, 2, 3], 1, (d) => ledgePlate(d.k, d.weight, 44 * prize, 5));
  add('ledge-2', 1.2, [2], 1, (d) => ledgePlate(d.k, d.weight, 108, 8));
  add('cave', 1.1, [2], frame.narrow ? 1.2 : 1, (d) => cavePlate(d.k, d.weight));
  add('chest', 1.25, [0, 1, 3], chest, (d) => chestPlate(d.k, d.weight));
  add('chest', 1.25, [2], prize, (d) => chestPlate(d.k, d.weight));
  add('chest-lit', 2, [2], prize, (d) => chestPlate(d.k, d.weight));
  add('chest-ajar', 2, [2], prize, (d) => chestPlate(d.k, d.weight, 0.5));
  add('chest-open', 2, [2], prize, (d) => chestPlate(d.k, d.weight, 1));
  add('fish', 1.3, [2], boost, (d) => fishPlate(d.k, d.weight, 0.12));
  add('fish-lit', 2, [2], boost, (d) => fishPlate(d.k, d.weight, 0.85, 0.2));
  add('splash', 2, [2], boost, (d) => splashPlate(d.k, d.weight));
  add('heart', 1.7, [2], boost, (d) => heartPlate(d.k, d.weight));
  add('hook', 3, [2], boost * 1.15, (d) => hookPlate(d.k, d.weight * 1.15));

  /* the other person */
  add('watcher', 2, [3], crew, ({ k, weight }) => watcherPlate(k, weight).add(dinghyPlate(k, weight)).add(glassPlate(k, weight)));

  add('wave', 2, [4], 1, (d) => wavePlate(d.k, d.weight));

  /* the others and the ground */
  ISLES.forEach(({ peak }, index) => {
    add(`isle-${index}`, 1, [5], 1, ({ k, weight }) => (function* whole() {
      const { rest, legs } = yield* mountainPlates(peak, k, mountainWeight(k, weight), false);
      return rest.add(legs);
    })());
  });
  const camera = cameras[5];
  add('ground', 3, [5], 1, (d) => groundPlate(d.k, d.weight * 1.05, Math.min(GROUND_HALF, frame.width / 2 / camera.s + 24), (frame.height - camera.y) / camera.s + 10, groundTop));

  return { cells, parts };
}

const mountainWeight = (k: number, weight: number): number => weight * (k < 0.4 ? 0.92 : 1.02);
