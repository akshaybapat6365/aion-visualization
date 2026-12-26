// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import Shell from '../../src/app/components/Shell';
import { getChapters } from '../../src/app/data/aionData';
import { getAllChapterContent, getChapterContent } from '../../src/app/data/chapterContent';
import type { ChapterStep } from '../../src/app/data/chapterContent';
import { stepSentence } from '../../src/app/guided/useSpokenStep';
import GuidedChapterPage from '../../src/app/pages/GuidedChapterPage';
import type { ChapterId } from '../../src/app/types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** A small phone: the picture stands at the top of the window, and the text runs under it. */
const WINDOW = 568;
const PICTURE = 322;
const STEP_TOPS = [900, 1300, 1700, 2100, 2500, 2900];

let container: HTMLDivElement;
let root: Root;
let beside = false;
let scrolled = 0;
let scrollTo: ReturnType<typeof vi.fn>;

const one = <T extends Element = HTMLElement>(selector: string): T => container.querySelector<T>(selector) as T;
const heading = (step: number): string => getChapterContent('ch2')?.steps[step - 1].heading ?? '';
const spoken = (): string => one('.guided__figure > [role="status"]').textContent ?? '';
const goal = (): number => (scrollTo.mock.calls.at(-1)?.[0] as ScrollToOptions).top ?? 0;
const wait = (ms: number) => act(async () => void (await (vi.isFakeTimers() ? vi.advanceTimersByTimeAsync(ms) : new Promise((done) => setTimeout(done, ms)))));

/** Scrolls the page and gives it time to look where the visitor is. */
async function scroll(top: number, rest = 50): Promise<void> {
  scrolled = top;
  await act(async () => void window.dispatchEvent(new Event('scroll')));
  await wait(rest);
}

/** The place of the page at which a step stands just under the picture. */
const at = (step: number): number => STEP_TOPS[step - 1] - PICTURE - 14;

async function open(id: ChapterId = 'ch2'): Promise<void> {
  await act(async () => {
    root.render(
      <MemoryRouter key={id} initialEntries={[`/journey/chapter/${id}`]}>
        <Shell>
          <GuidedChapterPage chapterId={id} />
        </Shell>
      </MemoryRouter>,
    );
  });
  for (let turn = 0; turn < 400 && one('.guided__scene').dataset.state === 'loading'; turn += 1) await wait(20);
  expect(one('.guided__scene').dataset.state).toBe('ready');
  await wait(50);
}

const click = (target: HTMLElement) => act(async () => target.click());

async function press(key: string, target: Element = document.body, more: KeyboardEventInit = {}): Promise<KeyboardEvent> {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more });
  await act(async () => void target.dispatchEvent(event));
  return event;
}

function box(top: number, left: number, width: number, height: number): DOMRect {
  return { top, left, width, height, bottom: top + height, right: left + width, x: left, y: top, toJSON: () => ({}) };
}

beforeEach(() => {
  beside = false;
  scrolled = 0;
  scrollTo = vi.fn();
  window.scrollTo = scrollTo as unknown as typeof window.scrollTo;
  Object.defineProperty(window, 'scrollY', { configurable: true, get: () => scrolled });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: WINDOW });
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 320 });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 255 });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function where(this: Element) {
    const left = beside ? 340 : 0;
    if (this.classList.contains('guided__step')) return box(STEP_TOPS[Number(this.id.slice(-1)) - 1] - scrolled, left, 320, 380);
    if (this.classList.contains('guided__figure')) return box(Math.max(0, 220 - scrolled), 0, 320, PICTURE);
    if (this.classList.contains('guided__text')) return box(640 - scrolled, left, 320, 3700);
    return box(0, 0, 0, 0);
  });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(HTMLElement.prototype, 'clientWidth');
  Reflect.deleteProperty(HTMLElement.prototype, 'clientHeight');
});

describe('the arrows of the picture', () => {
  const arrows = (): HTMLButtonElement[] => Array.from(container.querySelectorAll('.guided__strip-button'));
  const names = (): (string | null)[] => arrows().map((arrow) => arrow.getAttribute('aria-label'));

  test('lead to the words of step 1 first, and say so', async () => {
    await open();
    expect(one('.guided__strip-count').textContent).toBe('Step 1 of 6');
    expect(names()).toEqual(['Previous step', 'Read step 1']);
    await click(arrows()[1]);
    expect(goal()).toBe(at(1));

    await scroll(goal());
    expect(one('.guided__strip-count').textContent).toBe('Step 1 of 6');
    expect(names()).toEqual(['Previous step', 'Next step']);
    await wait(700);
    await click(arrows()[1]);
    expect(goal()).toBe(at(2));

    await scroll(0);
    expect(names()).toEqual(['Previous step', 'Read step 1']);
  });

  test('keep the focus at the first and at the last step, where one of them leads nowhere', async () => {
    await open();
    for (const [step, end] of [[1, 0], [6, 1]] as const) {
      await scroll(at(step));
      const arrow = arrows()[end];
      arrow.focus();
      expect(arrow.disabled).toBe(false);
      expect(document.activeElement).toBe(arrow);
      expect(arrows().map((button) => button.getAttribute('aria-disabled'))).toEqual(end ? ['false', 'true'] : ['true', 'false']);
      scrollTo.mockClear();
      await click(arrow);
      expect(scrollTo).not.toHaveBeenCalled();
    }
  });
});

describe('the way from the picture to the text', () => {
  test('is the last stop in the picture and leads to the heading of the step that it shows', async () => {
    await open();
    await scroll(at(3));
    const stops = Array.from(container.querySelectorAll<HTMLElement>('.guided__figure :is(a[href], button, input, [tabindex="0"])'));
    const link = stops[stops.length - 1];
    expect(link.textContent).toBe('Read step 3');
    /* the same words, the same look as at the top of the page */
    expect(link.className).toBe(container.querySelector('a[href="#main-content"]')?.className);
    link.focus();
    await click(link);
    expect(goal()).toBe(at(3));
    expect(document.activeElement?.textContent).toBe(heading(3));
    expect(document.activeElement?.tagName).toBe('H2');
    expect(one('.guided__step:nth-child(3)').contains(document.activeElement)).toBe(true);
  });
});

describe('Page Down, Page Up and the space bar under a picture', () => {
  const PART = 0.9 * (WINDOW - PICTURE);

  test('move the text by nine tenths of the free part', async () => {
    await open();
    for (const [key, more, way] of [['PageDown', {}, 1], [' ', {}, 1], ['PageUp', {}, -1], [' ', { shiftKey: true }, -1]] as const) {
      await wait(720);
      scrolled = 1500;
      expect((await press(key, document.body, more)).defaultPrevented).toBe(true);
      expect(goal()).toBeCloseTo(1500 + way * PART);
    }
    /* a second press counts from the place to which the page is still on its way */
    await press('PageUp');
    expect(goal()).toBeCloseTo(1500 - 2 * PART);
  });

  test('stay with the browser beside the picture, and where the picture scrolls away with the page', async () => {
    await open();
    scrolled = 1500;
    beside = true;
    expect((await press('PageDown')).defaultPrevented).toBe(false);
    beside = false;
    one('.guided__figure').style.position = 'static';
    expect((await press('PageDown')).defaultPrevented).toBe(false);
    expect(scrollTo).not.toHaveBeenCalled();
  });

  test('stay with what has the focus and uses them itself', async () => {
    await open('ch6');
    await scroll(at(2));
    scrollTo.mockClear();
    const slider = one('.guided__figure input[type="range"]');
    await press('PageDown', slider);
    expect((await press(' ', one('.guided__strip-button'))).defaultPrevented).toBe(false);
    expect((await press(' ', one('.guided__picture summary'))).defaultPrevented).toBe(false);
    await click(one('.app-nav__menu'));
    expect((await press('PageDown', document.activeElement as Element)).defaultPrevented).toBe(false);
    expect((await press('PageDown', document.body, { ctrlKey: true })).defaultPrevented).toBe(false);
    expect(scrollTo).not.toHaveBeenCalled();
    /* a link and an arrow have no use for them */
    await press('PageDown', one('.guided__figure .skip-link'));
    await press('PageDown', one('.guided__strip-button'));
    expect(scrollTo).toHaveBeenCalledTimes(2);
  });

  test('leave the page keys to the gold ball of chapter 14', async () => {
    await open('ch14');
    await scroll(at(4));
    scrollTo.mockClear();
    await press('PageUp', one('.crystals__ball'));
    await press(' ', one('.crystals__ball'));
    expect(scrollTo).not.toHaveBeenCalled();
  });
});

describe('what a screen reader hears', () => {
  test('is the number, the name and the paragraph of the step at which the visitor comes to rest', async () => {
    await open();
    vi.useFakeTimers();
    await wait(700);
    expect(spoken()).toBe('');
    /* the page passes steps 2 and 3 on its way */
    await scroll(at(2), 200);
    await scroll(at(3), 200);
    await scroll(at(4), 200);
    expect(spoken()).toBe('');
    await wait(500);
    expect(spoken()).toBe('Step 4 of 6. Stubborn traits hide in projection. Paragraphs 16 to 17.');
    await scroll(at(2));
    await wait(500);
    expect(spoken()).toBe('Step 2 of 6. Seeing it takes moral effort. Paragraph 14.');
  });

  test('is a full sentence for every step, without a full stop after a question mark', () => {
    const step = (name: string, paragraphs: ChapterStep['paragraphs']) => ({ heading: name, paragraphs }) as ChapterStep;
    expect(stepSentence([step('Who holds the two sides together?', [[16, 17]])], 0)).toBe('Step 1 of 1. Who holds the two sides together? Paragraphs 16 to 17.');
    for (const { steps } of getAllChapterContent()) {
      steps.forEach((_, index) => expect(stepSentence(steps, index)).toMatch(/^Step \d of 6\. [^.]+[.?] Paragraphs? \d[\d to,and]*\.$/));
    }
  });

  test('has a space between the two parts of every caption', async () => {
    for (const { id } of getChapters()) {
      await open(id);
      for (let step = 1; step <= 6; step += 1) {
        await scroll(at(step), 20);
        const captions = Array.from(container.querySelectorAll('.guided__scene-host strong + span'));
        expect(captions.length, `${id}, step ${step}`).toBeGreaterThan(0);
        for (const caption of captions) expect(caption.previousSibling?.textContent, `${id}, step ${step}: ${caption.parentElement?.textContent}`).toMatch(/\s$/);
      }
    }
  }, 60_000);
});
