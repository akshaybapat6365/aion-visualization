// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';

import Shell from '../../src/app/components/Shell';
import { getChapters, getParts } from '../../src/app/data/aionData';
import { getAllChapterContent } from '../../src/app/data/chapterContent';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

async function open(path: string): Promise<void> {
  await act(async () => {
    root.render(
      <MemoryRouter key={path} initialEntries={[path]}>
        <Shell>
          <p>Page</p>
        </Shell>
      </MemoryRouter>,
    );
  });
}

const press = async (key: string): Promise<void> => {
  await act(async () => {
    (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  });
};
const chooser = (): HTMLButtonElement => container.querySelector('.chapter-jump') as HTMLButtonElement;
const list = (): HTMLElement => container.querySelector('#chapter-list') as HTMLElement;

beforeEach(() => {
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

describe('the titles of the chapters', () => {
  test('are the same in the menu and in the texts', () => {
    expect(getChapters().map(({ id, title }) => [id, title])).toEqual(getAllChapterContent().map(({ id, title }) => [id, title]));
  });

  test('stand in three parts without a gap', () => {
    expect(getParts().map(({ title, chapters }) => [title, chapters.map(({ order }) => order)])).toEqual([
      ['The person', [1, 2, 3, 4, 5]],
      ['The fish and the age', [6, 7, 8, 9]],
      ['Alchemy, Gnosis and the self', [10, 11, 12, 13, 14]],
    ]);
  });
});

describe('the header', () => {
  test.each([
    ['/', null, "Aion: a living picture book of C. G. Jung’s work"],
    ['/chapters', 'Chapters', 'Aion: The Fourteen Chapters'],
    ['/journey/chapter/ch8', 'Chapter 8 of 14', 'Aion: The Historical Significance of the Fish'],
    ['/journey/chapter/ch10', 'Chapter 10 of 14', 'Aion: The Fish in Alchemy'],
    ['/atlas', 'Ideas', 'Aion: Ideas'],
    ['/timeline', 'Timeline', 'Aion: Timeline'],
    ['/symbols', 'Symbols', 'Aion: Symbols'],
    ['/about', 'About', 'Aion: About'],
  ])('%s says where one is, and names the window', async (path, where, title) => {
    await open(path);
    expect(container.querySelector('.app-nav__brand')?.textContent).toBe('Aion');
    expect(container.querySelector('.app-nav__where')?.textContent ?? null).toBe(where);
    expect(document.title).toBe(title);
  });

  test('leads to the six pages and marks the one that is open', async () => {
    await open('/atlas');
    const links = Array.from(container.querySelectorAll('.app-nav__link'));
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Home', '/'],
      ['Chapters', '/chapters'],
      ['Ideas', '/atlas'],
      ['Timeline', '/timeline'],
      ['Symbols', '/symbols'],
      ['About', '/about'],
    ]);
    expect(links.filter((link) => link.getAttribute('aria-current')).map((link) => link.textContent)).toEqual(['Ideas']);
  });

  test('marks Chapters as the place of every single chapter', async () => {
    await open('/journey/chapter/ch8');
    const marked = Array.from(container.querySelectorAll('.app-nav__link[aria-current]'));
    expect(marked.map((link) => [link.textContent, link.getAttribute('aria-current')])).toEqual([['Chapters', 'true']]);
  });

  test('closes the menu when one chooses the page that is already open', async () => {
    await open('/about');
    await act(async () => container.querySelector<HTMLElement>('.app-nav__menu')?.click());
    const links = container.querySelector('#app-nav-links') as HTMLElement;
    expect(links.classList.contains('is-open')).toBe(true);
    await act(async () => links.querySelector<HTMLElement>('[aria-current="page"]')?.click());
    expect(links.classList.contains('is-open')).toBe(false);
  });

  test('opens and closes the menu of pages', async () => {
    await open('/timeline');
    const menu = container.querySelector('.app-nav__menu') as HTMLButtonElement;
    const links = container.querySelector('#app-nav-links') as HTMLElement;
    expect(menu.getAttribute('aria-controls')).toBe('app-nav-links');
    expect(menu.getAttribute('aria-expanded')).toBe('false');
    await act(async () => menu.click());
    expect(menu.getAttribute('aria-expanded')).toBe('true');
    expect(links.classList.contains('is-open')).toBe(true);
    expect(document.activeElement?.textContent).toBe('Timeline');
    await press('Escape');
    expect(links.classList.contains('is-open')).toBe(false);
    expect(document.activeElement).toBe(menu);
  });

  test('lists all fourteen chapters with their full titles', async () => {
    await open('/journey/chapter/ch12');
    expect(list().hidden).toBe(true);
    await act(async () => chooser().click());
    expect(list().hidden).toBe(false);
    expect(chooser().getAttribute('aria-expanded')).toBe('true');
    const links = Array.from(list().querySelectorAll('a'));
    expect(links.map((link) => link.querySelector('.chapter-list__title')?.textContent)).toEqual(getChapters().map(({ title }) => title));
    expect(links.map((link) => link.getAttribute('href'))).toEqual(getChapters().map(({ id }) => `/journey/chapter/${id}`));
    expect(Array.from(list().querySelectorAll('h2')).map((title) => title.textContent)).toEqual(getParts().map(({ title }) => title));
  });

  test('is used with the keyboard alone', async () => {
    await open('/journey/chapter/ch12');
    chooser().focus();
    await press('ArrowDown');
    expect(document.activeElement?.getAttribute('href')).toBe('/journey/chapter/ch12');
    await press('ArrowDown');
    expect(document.activeElement?.getAttribute('href')).toBe('/journey/chapter/ch13');
    await press('Home');
    expect(document.activeElement?.getAttribute('href')).toBe('/journey/chapter/ch1');
    await press('ArrowUp');
    expect(document.activeElement?.getAttribute('href')).toBe('/journey/chapter/ch14');
    await press('Escape');
    expect(list().hidden).toBe(true);
    expect(document.activeElement).toBe(chooser());
  });

  test('closes the list after a choice, after a click beside it, and when the focus leaves it', async () => {
    await open('/journey/chapter/ch6');
    await act(async () => chooser().click());
    await act(async () => list().querySelectorAll('a')[8].click());
    expect(list().hidden).toBe(true);
    expect(container.querySelector('.app-nav__where')?.textContent).toBe('Chapter 9 of 14');

    await act(async () => chooser().click());
    await act(async () => {
      container.querySelector('main')?.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    });
    expect(list().hidden).toBe(true);

    await act(async () => chooser().click());
    await act(async () => container.querySelector<HTMLElement>('.app-nav__brand')?.focus());
    expect(list().hidden).toBe(true);
  });
});
