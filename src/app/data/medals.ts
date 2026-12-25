import data from '../../data/aion-core/symbols-two-sides.json';
import type { ChapterRecord } from '../types';
import { getChapters } from './aionData';

export type Side = 'bright' | 'dark';

export interface MedalSide {
  title: string;
  text: string;
  /** Paragraphs of the book that carry the text. */
  paragraphs: number[];
}

/** One great symbol with its two sides. */
export interface MedalRecord extends Record<Side, MedalSide> {
  id: string;
  name: string;
  question: string;
  /** What the symbol says about the soul. */
  forJung: string;
  forJungParagraphs: number[];
  /** Numbers of the chapters in which it appears, the most important first. */
  chapters: number[];
  /** What the bright side of the medal shows. */
  drawBright: string;
  /** What the dark side of the medal shows. */
  drawDark: string;
}

const medals: MedalRecord[] = data.symbols;

export const getMedals = (): MedalRecord[] => medals;

export const otherSide = (side: Side): Side => (side === 'bright' ? 'dark' : 'bright');

/** What one sees on a side, in words. */
export const pictureOf = (medal: MedalRecord, side: Side): string => (side === 'bright' ? medal.drawBright : medal.drawDark);

/** Its chapters in the order of the book. */
export function chaptersOf(medal: MedalRecord): ChapterRecord[] {
  return [...medal.chapters].sort((a, b) => a - b).flatMap((number) => getChapters().find(({ order }) => order === number) ?? []);
}
