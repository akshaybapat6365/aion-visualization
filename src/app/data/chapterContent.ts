import rawContent from '../../data/aion-core/chapter-content.json';
import type { ChapterId } from '../types';

/** One or two paragraph numbers of Collected Works 9 part 2: a single paragraph or a range. */
export type ParagraphRange = readonly number[];

export interface StepFigure {
  label: string;
  jung: string;
  source: string;
  today: string;
}

export interface ChapterStep {
  heading: string;
  text: string;
  paragraphs: readonly ParagraphRange[];
  picture: string;
  figures: readonly StepFigure[];
}

export interface ChapterInteraction {
  verb: string;
  what: string;
  teaches: string;
  /** Number of the step, counted from 1, in which the visitor uses the picture. */
  step: number;
  /** Words addressed to the visitor beside the picture. */
  prompt?: string;
}

export interface ChapterTerm {
  term: string;
  meaning: string;
}

export interface ChapterQuestion {
  question: string;
  answer: string;
}

export interface ChapterLink {
  chapter: ChapterId;
  reason: string;
}

export interface ChapterSource {
  title: string;
  url: string;
}

export interface ChapterQuotation {
  text: string;
  paragraph: number;
}

export interface BorrowedClaim {
  claim: string;
  from: string;
  paragraph: number;
}

export interface ChapterContent {
  id: ChapterId;
  number: number;
  title: string;
  paragraphs: ParagraphRange;
  question: string;
  answer: string;
  steps: readonly ChapterStep[];
  interaction: ChapterInteraction;
  terms: readonly ChapterTerm[];
  questions: readonly ChapterQuestion[];
  links: readonly ChapterLink[];
  seenDifferently: string;
  seenDifferentlySources: readonly ChapterSource[];
  quotation: ChapterQuotation | null;
  borrowed: readonly BorrowedClaim[];
}

export interface WorkNotes {
  title: string;
  author: string;
  edition: string;
  paragraphNote: string;
}

type RawChapter = ChapterContent & { unconfirmed?: unknown };

const raw = rawContent as unknown as { work: WorkNotes; chapters: RawChapter[] };

const CHAPTERS = new Map<string, ChapterContent>(
  raw.chapters.map((entry) => {
    const { unconfirmed: _unconfirmed, ...chapter } = entry;
    return [chapter.id, chapter];
  }),
);

export function getChapterContent(id: string | null | undefined): ChapterContent | null {
  return (id && CHAPTERS.get(id)) || null;
}

export function getAllChapterContent(): ChapterContent[] {
  return [...CHAPTERS.values()];
}

export function getWorkNotes(): WorkNotes {
  const { title, author, edition, paragraphNote } = raw.work;
  return { title, author, edition, paragraphNote };
}

/** "¶127 to 128 and ¶145 to 147" */
export function formatParagraphs(ranges: readonly ParagraphRange[]): string {
  const parts = ranges.map((range) => (range.length > 1 && range[1] !== range[0] ? `¶${range[0]} to ${range[1]}` : `¶${range[0]}`));
  if (parts.length <= 1) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

export function paragraphInRanges(paragraph: number, ranges: readonly ParagraphRange[]): boolean {
  return ranges.some((range) => paragraph >= range[0] && paragraph <= (range.length > 1 ? range[1] : range[0]));
}
