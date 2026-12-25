/* What stands at the top of the wheel, in words. */

import { SIGNS } from './signs';

const WORDS: Partial<Record<(typeof SIGNS)[number]['id'], readonly [string, string]>> = {
  fishes: ['The age of the Fishes:', ' the two thousand years this book is about.'],
  ram: ['The age of the Ram', ' came before.'],
  waterBearer: ['The age of the Water Bearer', ' comes next.'],
};

const OTHERS: readonly [string, string] = ['', 'The wheel of the ages turns on.'];

/** The words for the sign with this number, the part that names the age apart from the rest. */
export const wordsOf = (index: number): readonly [string, string] => WORDS[SIGNS[index].id] ?? OTHERS;

export const lineOf = (index: number): string => wordsOf(index).join('');
