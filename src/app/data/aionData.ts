import chaptersJson from '../../data/aion-core/chapters.json';

import type { ChapterId, ChapterRecord } from '../types';

const chapters = [...chaptersJson.chapters].sort((a, b) => a.order - b.order) as ChapterRecord[];
const chapterById = new Map(chapters.map((chapter) => [chapter.id, chapter]));

export function normalizeChapterId(raw: string | null | undefined): ChapterId {
  const value = String(raw || '').trim().toLowerCase();
  const chapterMatch = value.match(/^chapter-?(\d+)$/);
  const shorthandMatch = value.match(/^ch(\d+)$/);
  const numericMatch = value.match(/^(\d+)$/);
  const number = Number(chapterMatch?.[1] || shorthandMatch?.[1] || numericMatch?.[1] || 1);
  const clamped = Math.min(14, Math.max(1, Number.isFinite(number) ? number : 1));
  return `ch${clamped}` as ChapterId;
}

export function getChapters(): ChapterRecord[] {
  return chapters;
}

export function getChapterById(id: string | null | undefined): ChapterRecord | null {
  return chapterById.get(normalizeChapterId(id)) || null;
}

export interface BookPart {
  title: string;
  chapters: ChapterRecord[];
}

/** The three parts in which the fourteen chapters are told. */
const parts: BookPart[] = (
  [
    ['The person', 1, 5],
    ['The fish and the age', 6, 9],
    ['Alchemy, Gnosis and the self', 10, 14],
  ] as const
).map(([title, first, last]) => ({ title, chapters: chapters.filter((chapter) => chapter.order >= first && chapter.order <= last) }));

export function getParts(): BookPart[] {
  return parts;
}

export function getChapterRoute(id: string): string {
  return `/journey/chapter/${normalizeChapterId(id)}`;
}

export function getLegacyChapterRedirect(pathname: string): string | null {
  const match = pathname.match(/\/chapters\/chapter-(\d+)\.html$/);
  if (!match) return null;
  return getChapterRoute(`ch${match[1]}`);
}

export function getAdjacentChapters(id: string): {
  previous: ChapterRecord | null;
  next: ChapterRecord | null;
} {
  const chapter = getChapterById(id);
  if (!chapter) return { previous: null, next: null };
  const index = chapters.findIndex((item) => item.id === chapter.id);
  return {
    previous: index > 0 ? chapters[index - 1] : null,
    next: index >= 0 && index < chapters.length - 1 ? chapters[index + 1] : null,
  };
}
