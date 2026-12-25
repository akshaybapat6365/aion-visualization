/* The two sides of every medal, by the id of its symbol. */

import { lambBright, lambDark, lionBright, lionDark, serpentBright, serpentDark } from './beasts';
import { fishBright, fishDark, leviathanBright, leviathanDark } from './fishes';
import { paradiseBright, paradiseDark, treeBright, treeDark } from './garden';
import { LOUD, QUIET, rim } from './medal';
import type { MedalLayer, Picture, Side } from './medal';
import { magnetBright, remoraDark, starBright, starDark, waterBright, waterDark } from './sea';
import { circleBright, circleDark, crossBright, crossDark, stoneBright, stoneDark } from './signs';
import { northBright, northDark, sunMoonBright, sunMoonDark } from './sky';

type Draw = (w: number) => Picture;

export const PICTURES: Record<string, Record<Side, Draw>> = {
  fish: { bright: fishBright, dark: fishDark },
  serpent: { bright: serpentBright, dark: serpentDark },
  'lamb-and-ram': { bright: lambBright, dark: lambDark },
  lion: { bright: lionBright, dark: lionDark },
  leviathan: { bright: leviathanBright, dark: leviathanDark },
  'star-of-the-sea': { bright: starBright, dark: starDark },
  'magnet-and-remora': { bright: magnetBright, dark: remoraDark },
  stone: { bright: stoneBright, dark: stoneDark },
  cross: { bright: crossBright, dark: crossDark },
  circle: { bright: circleBright, dark: circleDark },
  north: { bright: northBright, dark: northDark },
  'sun-and-moon': { bright: sunMoonBright, dark: sunMoonDark },
  paradise: { bright: paradiseBright, dark: paradiseDark },
  tree: { bright: treeBright, dark: treeDark },
  water: { bright: waterBright, dark: waterDark },
};

/** The layers of one side from below to above. `reach` is half the angle that the name takes on the rim. */
export function medalLayers(id: string, side: Side, w: number, reach: number): MedalLayer[] {
  const { back, front } = PICTURES[id][side](w);
  const { ground, metal } = rim(w, side, reach);
  return [
    { plate: ground, inks: QUIET, clip: false },
    { plate: back, inks: QUIET, clip: true },
    { plate: front, inks: LOUD, clip: true },
    { plate: metal, inks: LOUD, clip: false },
  ];
}
