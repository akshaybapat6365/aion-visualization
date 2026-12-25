/*
 * The gold threads between the stars. A thread hangs in an arc, and always in
 * the same one, whichever end one walks from. How far each of them swings is
 * chosen so that the threads of one star spread like a fan, pass by the other
 * stars and leave room for the words.
 */

import { getIdeas } from '../../../data/ideas';
import type { Pt } from '../aion/engrave';
import { STAR_BY_ID } from './chart';

/** The swing to the right of the straight way from the first star to the second, as a part of its length. */
const SWINGS: readonly (readonly [number, string])[] = [
  [-0.3, 'age-of-the-fishes spring-point, age-of-the-fishes synchronicity, animus archetype, archetype synchronicity, christ completeness, completeness ' +
    'quaternity, ego mistaken-creator, ego unconscious, enantiodromia uroboros, gnostics magnet, leviathan serpent'],
  [-0.24, 'anima projection, enantiodromia prophecy, fish leviathan, gnostics mistaken-creator, projection shadow, projection unconscious'],
  [-0.17, 'age-of-the-fishes enantiodromia, alchemy gnostics, alchemy stone, antichrist shadow, archetype prophecy, ego shadow, first-matter projection, ' +
    'great-conjunction prophecy, moses-quaternio shadow-quaternio, original-man rotundum, rotundum stone'],
  [-0.1, 'age-of-the-fishes two-fishes, animus marriage-quaternio, antichrist christ, christ fish, collective-unconscious unconscious, first-matter rotundum, ' +
    'fish two-fishes, god-image mandala, individuation inflation, mandala quaternity, moses-quaternio original-man, opposites privatio-boni, rotundum ' +
    'uroboros, shadow shadow-quaternio'],
  [-0.04, 'animus projection, doctrine magnet, ego inflation, god-image privatio-boni, individuation self, individuation stone, individuation uroboros, magnet ' +
    'remora, mandala self, marriage-quaternio quaternity'],
  [0.04, 'age-of-the-fishes great-conjunction, alchemy first-matter, anima animus, antichrist two-fishes, doctrine symbol, gnostics original-man, god-image ' +
    'leviathan, god-image original-man, opposites serpent, spring-point two-fishes, symbol unconscious'],
  [0.1, 'antichrist enantiodromia, gnostics privatio-boni, leviathan shadow, magnet serpent, opposites symbol'],
  [0.17, 'anima archetype, archetype collective-unconscious, ego self, fish symbol, marriage-quaternio moses-quaternio'],
  [0.24, 'alchemy doctrine, anima marriage-quaternio, antichrist prophecy, christ stone, collective-unconscious serpent, first-matter stone, great-conjunction ' +
    'opposites'],
  [0.3, 'alchemy individuation, christ self, completeness opposites, fish remora, god-image self, remora unconscious, serpent shadow-quaternio'],
];

const swings = new Map(SWINGS.flatMap(([swing, pairs]) => pairs.split(', ').map((pair) => [pair, swing] as const)));
const PARTS = 40;

const at = (id: string): Pt => (STAR_BY_ID.get(id) as { at: Pt }).at;

/** The pairs of stars that have a thread of their own. */
export const threadPairs = (): string[] => [...swings.keys()];

/** True when a thread joins the two, false when one has to leap from one to the other. */
export const joined = (from: string, to: string): boolean => getIdeas().some((idea) => idea.id === from && idea.neighbours.some((one) => one.id === to));

/** The thread from one star to another in units of the sky. */
export function threadBetween(from: string, to: string): Pt[] {
  const [first, second] = from < to ? [from, to] : [to, from];
  const a = at(first);
  const b = at(second);
  const swing = (swings.get(`${first} ${second}`) ?? 0.07) * 2;
  const cx = (a[0] + b[0]) / 2 - (b[1] - a[1]) * swing;
  const cy = (a[1] + b[1]) / 2 + (b[0] - a[0]) * swing;
  const line = Array.from({ length: PARTS + 1 }, (_, index) => {
    const t = index / PARTS;
    const s = 1 - t;
    return [s * s * a[0] + 2 * s * t * cx + t * t * b[0], s * s * a[1] + 2 * s * t * cy + t * t * b[1]] as Pt;
  });
  return from < to ? line : line.reverse();
}
