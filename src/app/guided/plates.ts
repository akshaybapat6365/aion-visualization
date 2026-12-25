/*
 * The plates of the book: one still picture for every chapter. Which step
 * stands for a chapter is written in scripts/plates/steps.json; the files are
 * made by scripts/plates/export.mjs.
 */

import steps from '../../../scripts/plates/steps.json';
import { getChapterContent } from '../data/chapterContent';
import type { ChapterId } from '../types';

/** The size in which the still and the living picture are laid out, so that one covers the other. */
export const PLATE_WIDTH = 640;
export const PLATE_HEIGHT = 480;

export interface PlateFile {
  small: string;
  large: string;
  /** What the picture shows, for those who do not see it. */
  description: string;
}

/** The step (counted from 1) whose picture stands for a chapter. */
export const plateStep = (id: ChapterId): number => (steps as Record<ChapterId, number>)[id];

export function plateFile(id: ChapterId): PlateFile {
  const folder = `${import.meta.env.BASE_URL}plates/`;
  return {
    small: `${folder}${id}-small.webp`,
    large: `${folder}${id}.webp`,
    description: getChapterContent(id)?.steps[plateStep(id) - 1]?.picture ?? '',
  };
}

/** The first sentence of a text, and the second one too when both together stay short. */
export function firstSentences(text: string, room = 210): string {
  const sentences = text.split('\n')[0].split(/(?<=[.?!])\s+(?=[A-Z'"“])/);
  const two = sentences.slice(0, 2).join(' ');
  return two.length <= room ? two : sentences[0];
}
