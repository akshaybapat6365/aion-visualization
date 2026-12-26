// @vitest-environment jsdom
import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import App from '../../src/app/App';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

const wait = (time = 10): Promise<void> => act(async () => new Promise((done) => setTimeout(done, time)));
const until = async (there: () => unknown): Promise<void> => {
  for (let turn = 0; turn < 500 && !there(); turn += 1) await wait();
  expect(there()).toBeTruthy();
};
const heading = (): HTMLElement | null => container.querySelector<HTMLElement>('main h1');
const named = (name: string) => (): boolean => heading()?.textContent === name;
const open = async (address: string, name: string): Promise<void> => {
  window.history.pushState(null, '', address);
  await act(async () => root.render(<App />));
  await until(named(name));
};
/** A click on the first link that leads to an address. */
const follow = async (address: string, inside = ''): Promise<void> => {
  const link = container.querySelector<HTMLElement>(`${inside} a[href="${address}"]`)!;
  await act(async () => {
    link.focus();
    link.click();
  });
};

beforeEach(() => {
  window.scrollTo = () => {};
  Element.prototype.scrollIntoView = () => {};
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/');
});

describe('the focus after a click that leads to another page', () => {
  test('goes to the name of the new page and does not move the window', async () => {
    await open('/chapters', 'The fourteen chapters');
    await wait(50);
    expect(document.activeElement).toBe(document.body);
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');

    for (const [address, name, inside] of [
      ['/journey/chapter/ch2', 'The Shadow', '.contents__list'],
      ['/journey/chapter/ch3', 'The Syzygy: Anima and Animus', '.guided__pager'],
      ['/journey/chapter/ch9', 'The Ambivalence of the Fish Symbol', '.chapter-list'],
      ['/about', 'About', '.app-nav__links'],
      ['/symbols', 'Symbols', '.app-nav__links'],
      ['/chapters', 'The fourteen chapters', '.app-nav__links'],
    ] as const) {
      await follow(address, inside);
      await until(named(name));
      expect(document.activeElement, address).toBe(heading());
      expect(heading()?.tabIndex).toBe(-1);
      expect(focus).toHaveBeenLastCalledWith({ preventScroll: true });
    }
  });

  test('stays where it is when only the part behind the # changes', async () => {
    await open('/symbols', 'Symbols');
    await act(async () => container.querySelector<HTMLElement>('#medal-fish')?.click());
    expect(window.location.hash).toBe('#fish');
    expect(document.activeElement).not.toBe(heading());
    expect(heading()?.hasAttribute('tabindex')).toBe(false);
  });

  test('leaves the way back alone, which has a place of its own on the page', async () => {
    await open('/chapters', 'The fourteen chapters');
    await follow('/journey/chapter/ch2');
    await until(named('The Shadow'));
    await act(async () => {
      const gone = new Promise((done) => window.addEventListener('popstate', done, { once: true }));
      window.history.back();
      await gone;
    });
    await until(named('The fourteen chapters'));
    await wait(50);
    expect(document.activeElement).not.toBe(heading());
  });
});

/** Every file that comes with the first one, because something names it directly and not on demand. */
function firstLoad(): string[] {
  const files = new Set<string>();
  const read = (file: string): void => {
    if (files.has(file)) return;
    files.add(file);
    if (!/\.tsx?$/.test(file)) return;
    for (const [, from] of readFileSync(file, 'utf8').matchAll(/^(?:import|export)\s(?!type\b)(?:[^;]*?\sfrom\s+)?'(\.[^']+)'/gm)) {
      const name = path.posix.join(path.posix.dirname(file), String(from));
      const found = ['', '.ts', '.tsx'].map((end) => name + end).find((each) => statSync(each, { throwIfNoEntry: false })?.isFile());
      expect(found, `${from} in ${file}`).toBeDefined();
      read(String(found));
    }
  };
  read('src/app/main.tsx');
  return [...files];
}

describe('what the first page brings along', () => {
  test('none of the pages that nobody has asked for yet', () => {
    const files = firstLoad();
    expect(files).toContain('src/app/pages/HomePage.tsx');
    for (const name of ['About', 'Atlas', 'Chapters', 'GuidedChapter', 'Symbols', 'Timeline']) expect(files).not.toContain(`src/app/pages/${name}Page.tsx`);
  });

  test('the styles that those pages share, so that they come before the styles of each page', () => {
    const files = firstLoad();
    for (const name of ['About', 'Atlas', 'Chapters', 'Symbols', 'Timeline']) expect(readFileSync(`src/app/pages/${name}Page.tsx`, 'utf8')).toContain("import '../components/book.css'");
    expect(files).toContain('src/app/components/book.css');
  });

  test.each([
    ['/about', 'About'],
    ['/atlas', 'Ideas'],
    ['/symbols', 'Symbols'],
    ['/timeline', 'Two thousand years'],
  ])('and still %s opens with its name', async (address, name) => {
    await open(address, name);
    expect(document.title).toMatch(/^Aion: /);
  });
});
