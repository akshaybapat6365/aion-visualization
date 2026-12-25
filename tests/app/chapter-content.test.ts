import { describe, expect, test } from 'vitest';

import { getChapterById, getChapters } from '../../src/app/data/aionData';
import {
  formatParagraphs,
  getAllChapterContent,
  getChapterContent,
  getWorkNotes,
  paragraphInRanges,
} from '../../src/app/data/chapterContent';

const words = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;
/** Counts sentences. Abbreviations such as "A.D." or "d." do not end one. */
const sentences = (text: string) =>
  text
    .replace(/\b(A\.D|B\.C|St|Dr|c|d|b|ca|cf|vol|no)\.(?=\s)/g, '$1')
    .split(/(?<=[.!?])["”)]?\s+(?=["“(]?[A-Z0-9])/)
    .filter((part) => part.trim()).length;

describe('chapter content for the whole book', () => {
  const all = getAllChapterContent();

  test('covers the 14 chapters in reading order', () => {
    expect(all.map((chapter) => chapter.id)).toEqual(getChapters().map((chapter) => chapter.id));
    for (const chapter of all) {
      expect(getChapterById(chapter.id)?.order).toBe(chapter.number);
      expect(chapter.title.trim().length, chapter.id).toBeGreaterThan(0);
    }
  });

  test('gives every chapter one question and an answer of 150 to 250 words', () => {
    for (const chapter of all) {
      expect(chapter.question.trim().endsWith('?'), chapter.id).toBe(true);
      expect(chapter.question.match(/\?/g), chapter.id).toHaveLength(1);
      expect(words(chapter.answer), chapter.id).toBeGreaterThanOrEqual(150);
      expect(words(chapter.answer), chapter.id).toBeLessThanOrEqual(250);
    }
  });

  test('lays out the argument in 4 to 6 steps that rest on paragraphs of the chapter', () => {
    for (const chapter of all) {
      const [first, end] = chapter.paragraphs;
      /* The last step of chapter 14 also covers the short Conclusion of the book (¶422 to 429). */
      const last = chapter.id === 'ch14' ? 429 : end;
      expect(first, chapter.id).toBeLessThanOrEqual(end);
      expect(chapter.steps.length, chapter.id).toBeGreaterThanOrEqual(4);
      expect(chapter.steps.length, chapter.id).toBeLessThanOrEqual(6);
      for (const step of chapter.steps) {
        const where = `${chapter.id}: ${step.heading}`;
        expect(step.heading.trim().length, where).toBeGreaterThan(0);
        expect(words(step.heading), where).toBeLessThanOrEqual(10);
        expect(sentences(step.text), where).toBeGreaterThanOrEqual(2);
        expect(sentences(step.text), where).toBeLessThanOrEqual(4);
        expect(words(step.picture), where).toBeGreaterThanOrEqual(12);
        expect(step.paragraphs.length, where).toBeGreaterThan(0);
        for (const range of step.paragraphs) {
          expect(range.length === 1 || range.length === 2, where).toBe(true);
          const from = range[0];
          const to = range[range.length - 1];
          expect(from, where).toBeLessThanOrEqual(to);
          expect(from, where).toBeGreaterThanOrEqual(first);
          expect(to, where).toBeLessThanOrEqual(last);
        }
      }
    }
  });

  test('names one thing to do with the picture, tied to a step', () => {
    for (const chapter of all) {
      expect(chapter.interaction.verb.trim().length, chapter.id).toBeGreaterThan(0);
      expect(words(chapter.interaction.what), chapter.id).toBeGreaterThanOrEqual(8);
      expect(words(chapter.interaction.teaches), chapter.id).toBeGreaterThanOrEqual(8);
      expect(chapter.interaction.step, chapter.id).toBeGreaterThanOrEqual(1);
      expect(chapter.interaction.step, chapter.id).toBeLessThanOrEqual(chapter.steps.length);
    }
  });

  test('gives 3 to 5 terms, two questions with answers and reasoned links', () => {
    const ids = new Set(all.map((chapter) => chapter.id));
    for (const chapter of all) {
      expect(chapter.terms.length, chapter.id).toBeGreaterThanOrEqual(3);
      expect(chapter.terms.length, chapter.id).toBeLessThanOrEqual(5);
      for (const entry of chapter.terms) {
        expect(entry.term.trim().length, chapter.id).toBeGreaterThan(0);
        expect(sentences(entry.meaning), `${chapter.id}: ${entry.term}`).toBe(1);
      }
      expect(chapter.questions, chapter.id).toHaveLength(2);
      for (const entry of chapter.questions) {
        expect(entry.question.trim().endsWith('?'), chapter.id).toBe(true);
        expect(words(entry.answer), chapter.id).toBeGreaterThanOrEqual(8);
      }
      expect(chapter.links.length, chapter.id).toBeGreaterThan(0);
      for (const link of chapter.links) {
        expect(ids.has(link.chapter), chapter.id).toBe(true);
        expect(link.chapter, chapter.id).not.toBe(chapter.id);
        expect(words(link.reason), chapter.id).toBeGreaterThanOrEqual(5);
      }
      expect(new Set(chapter.links.map((link) => link.chapter)).size, chapter.id).toBe(chapter.links.length);
    }
  });

  test('states where others see it differently and names sources that open', () => {
    for (const chapter of all) {
      expect(words(chapter.seenDifferently), chapter.id).toBeGreaterThanOrEqual(15);
      for (const source of chapter.seenDifferentlySources) {
        expect(source.title.trim().length, chapter.id).toBeGreaterThan(0);
        expect(source.url, chapter.id).toMatch(/^https:\/\//);
      }
    }
  });

  test('quotes at most once per chapter, in 25 words or fewer, with its paragraph number', () => {
    for (const chapter of all) {
      if (!chapter.quotation) continue;
      const [first, last] = chapter.paragraphs;
      expect(words(chapter.quotation.text), chapter.id).toBeLessThanOrEqual(25);
      expect(chapter.quotation.paragraph, chapter.id).toBeGreaterThanOrEqual(first);
      expect(chapter.quotation.paragraph, chapter.id).toBeLessThanOrEqual(last);
    }
  });

  test('keeps working remarks out of what a page can show', () => {
    for (const chapter of all) {
      expect(Object.keys(chapter)).not.toContain('unconfirmed');
    }
    expect(Object.keys(getWorkNotes()).sort()).toEqual(['author', 'edition', 'paragraphNote', 'title']);
  });

  test('formats paragraph references in words', () => {
    expect(formatParagraphs([[127]])).toBe('¶127');
    expect(formatParagraphs([[127, 128]])).toBe('¶127 to 128');
    expect(formatParagraphs([[127, 128], [145, 147]])).toBe('¶127 to 128 and ¶145 to 147');
    expect(formatParagraphs([[127], [130, 133], [148]])).toBe('¶127, ¶130 to 133 and ¶148');
    expect(paragraphInRanges(148, [[145, 149]])).toBe(true);
    expect(paragraphInRanges(148, [[127], [130, 133]])).toBe(false);
  });
});

describe('chapter 6 as the model', () => {
  const chapter = getChapterContent('ch6');

  test('walks through six steps and shows where each figure comes from', () => {
    expect(chapter?.title).toBe('The Sign of the Fishes');
    expect(chapter?.steps).toHaveLength(6);
    const figures = chapter?.steps.flatMap((step) => step.figures) ?? [];
    expect(figures.length).toBeGreaterThanOrEqual(8);
    for (const figure of figures) {
      expect(figure.label.trim().length).toBeGreaterThan(0);
      expect(figure.jung.trim().length).toBeGreaterThan(0);
      expect(figure.source.trim().length).toBeGreaterThan(0);
      expect(figure.today.trim().length).toBeGreaterThan(0);
    }
    expect(chapter?.borrowed.length).toBeGreaterThanOrEqual(6);
    for (const entry of chapter?.borrowed ?? []) {
      expect(entry.paragraph).toBeGreaterThanOrEqual(127);
      expect(entry.paragraph).toBeLessThanOrEqual(149);
    }
  });

  test('tells the visitor what to do with the picture', () => {
    expect(chapter?.interaction.prompt).toMatch(/^Drag /);
  });
});
