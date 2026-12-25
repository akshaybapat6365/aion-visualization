// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { getChapterById, getChapterRoute } from '../../src/app/data/aionData';
import AboutPage from '../../src/app/pages/AboutPage';
import about from '../../src/data/aion-core/about.json';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(async () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root.render(<MemoryRouter><AboutPage /></MemoryRouter>));
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});

const words = (selector: string): (string | null)[] => Array.from(container.querySelectorAll(selector), (node) => node.textContent);
const { book, jung, howToRead, howChecked, disagreements, readOn } = about;

describe('the last page', () => {
  test('has all its parts, one after the other', () => {
    expect(words('h1')).toEqual(['About']);
    expect(words('h2')).toEqual([book, jung, howToRead, howChecked, disagreements, readOn].map((part) => part.heading));
    expect(words('section > p')).toEqual([book, jung, howToRead, howChecked, readOn].flatMap((part) => part.paragraphs));
  });

  test('names every place where others disagree and leads to its chapter', () => {
    const entries = Array.from(container.querySelectorAll('li'));
    expect(entries).toHaveLength(disagreements.items.length);
    entries.forEach((entry, index) => {
      const { title, text, chapter } = disagreements.items[index];
      expect(entry.querySelector('h3')?.textContent).toBe(title);
      expect(entry.textContent).toContain(text);
      const link = entry.querySelector('a');
      expect(link?.getAttribute('href')).toBe(getChapterRoute(`ch${chapter}`));
      expect(link?.textContent).toBe(`Chapter ${chapter}: ${getChapterById(`ch${chapter}`)?.title}`);
    });
  });

  test('is quiet: one small engraving, nothing to press', () => {
    expect(container.querySelectorAll('.engraving')).toHaveLength(1);
    expect(container.querySelectorAll('button, svg, img')).toHaveLength(0);
  });
});
