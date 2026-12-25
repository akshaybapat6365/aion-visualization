// @vitest-environment jsdom
import { existsSync } from 'node:fs';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import steps from '../../scripts/plates/steps.json';
import App from '../../src/app/App';
import { isWheel, moveFrieze } from '../../src/app/components/friezeMotion';
import { sleepPlate, wakePlate, watchPlates } from '../../src/app/components/livingPlates';
import HomeBook from '../../src/app/components/HomeBook';
import Plate from '../../src/app/components/Plate';
import { getChapterById, getChapterRoute, getChapters } from '../../src/app/data/aionData';
import { getChapterContent } from '../../src/app/data/chapterContent';
import * as plateScene from '../../src/app/guided/plateScene';
import { firstSentences, plateFile, plateStep } from '../../src/app/guided/plates';
import { GUIDED_SCENES } from '../../src/app/guided/registry';
import ChaptersPage from '../../src/app/pages/ChaptersPage';
import PlatePage from '../../src/app/pages/PlatePage';
import type { ChapterRecord } from '../../src/app/types';

/* The site loads these on demand. Here they are loaded beforehand, so that no test has to wait for them on a busy machine. */
import '../../src/app/guided/scenes/leviathan/leviathanScene';
import '../../src/app/guided/scenes/skyAndSea/skyAndSeaScene';
import '../../src/app/pages/GuidedChapterPage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

const show = async (page: React.ReactNode): Promise<void> => {
  await act(async () => root.render(<MemoryRouter>{page}</MemoryRouter>));
};
function motionPreference() {
  const media = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal('matchMedia', (query: string) => query.includes('reduce') ? media : { matches: false });
  return (matches: boolean) => {
    media.matches = matches;
    media.dispatchEvent(new Event('change'));
  };
}

const words = (selector: string): (string | null)[] => Array.from(container.querySelectorAll(selector)).map((node) => node.textContent);

beforeEach(() => {
  window.scrollBy = () => {};
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

describe('the plates', () => {
  test('stand for all fourteen chapters', () => {
    expect(Object.keys(steps)).toEqual(getChapters().map(({ id }) => id));
  });

  test.each(Object.entries(steps))('%s has a scene, a step, a description and its three pictures', (id, step) => {
    const chapter = getChapterById(id) as ChapterRecord;
    expect(GUIDED_SCENES[chapter.id]).toBeTypeOf('function');
    expect(step).toBeGreaterThanOrEqual(1);
    expect(step).toBeLessThanOrEqual(getChapterContent(id)?.steps.length ?? 0);
    expect(plateStep(chapter.id)).toBe(step);
    expect(plateFile(chapter.id).description).toBe(getChapterContent(id)?.steps[step - 1].picture);
    for (const file of [`plates/${id}.webp`, `plates/${id}-small.webp`, `share/${id}.jpg`]) expect(existsSync(`public/${file}`), file).toBe(true);
  });

  test('show the picture with its description and no number', async () => {
    await show(getChapters().map((chapter) => <Plate key={chapter.id} chapter={chapter} sizes="50vw" />));
    const pictures = Array.from(container.querySelectorAll('.plate img'));
    expect(pictures.map((picture) => picture.getAttribute('alt'))).toEqual(getChapters().map(({ id }) => plateFile(id).description));
    expect(container.querySelector('.plate text')).toBeNull();
  });

  test('fall back to the number when the file does not arrive', async () => {
    await show(<Plate chapter={getChapterById('ch8') as ChapterRecord} sizes="50vw" />);
    await act(async () => {
      container.querySelector('img')?.dispatchEvent(new Event('error'));
    });
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('text')?.textContent).toBe('8');
  });

  test('start the answer with one or two whole sentences', () => {
    expect(firstSentences('One. Two. Three.')).toBe('One. Two.');
    expect(firstSentences(`One. ${'Long '.repeat(60)}end. Three.`)).toBe('One.');
    for (const { id } of getChapters()) {
      const answer = getChapterContent(id)?.answer ?? '';
      const start = firstSentences(answer);
      expect(answer.startsWith(start)).toBe(true);
      expect(start).toMatch(/[.?!]['"”]?$/);
    }
  });
});

describe('the home page below its first screen', () => {
  test('shows the fourteen chapters as a strip, with number, title and question', async () => {
    await show(<HomeBook />);
    expect(container.querySelector('#frieze-title')?.textContent).toBe('Fourteen plates');
    expect(words('.frieze__number')).toEqual(getChapters().map(({ order }) => String(order)));
    expect(words('.frieze__field h3')).toEqual(getChapters().map(({ title }) => title));
    expect(words('.frieze__field > p')).toEqual(getChapters().map(({ id }) => getChapterContent(id)?.question));
    expect(Array.from(container.querySelectorAll('.frieze__field a')).map((link) => link.getAttribute('href'))).toEqual(getChapters().map(({ id }) => getChapterRoute(id)));
    expect(container.querySelectorAll('.frieze__thread')).toHaveLength(14);
  });

  test('says what the book is about', async () => {
    await show(<HomeBook />);
    expect(words('.about-book p')).toEqual([
      'Aion is a book by the Swiss psychiatrist C. G. Jung, published in 1951. The Greek word aion means an age of the world.',
      'Jung asks how the inner life of people changed during the two thousand years of the Christian age, the time that astrology calls the age of the Fishes.',
      'He looks for pictures of the self, his name for the whole person, and finds them in the figure of Christ, in the fish, in alchemy and among the Gnostics, religious teachers of the first centuries.',
      'He writes as a physician, he says: his book is no confession of faith but an attempt to understand what such pictures say about the soul.',
    ]);
  });

  test('names three other ways in', async () => {
    await show(<HomeBook />);
    const ways = Array.from(container.querySelectorAll('.ways li')).map((way) => [
      way.querySelector('a')?.getAttribute('href'),
      way.querySelector('a')?.textContent,
      way.querySelector('p')?.textContent,
    ]);
    expect(ways).toEqual([
      ['/atlas', 'Ideas', 'Every term of the book in plain words.'],
      ['/timeline', 'Timeline', 'From 7 B.C. to the year of the book.'],
      ['/symbols', 'Symbols', 'The pictures that return: fish, serpent, stone, circle.'],
    ]);
  });

  test('goes from chapter to chapter with the arrow keys', async () => {
    await show(<HomeBook />);
    const links = Array.from(container.querySelectorAll<HTMLElement>('.frieze__field a'));
    const press = (key: string): void => void document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    links[0].focus();
    press('ArrowRight');
    expect(document.activeElement).toBe(links[1]);
    press('End');
    expect(document.activeElement).toBe(links[13]);
    press('ArrowRight');
    expect(document.activeElement).toBe(links[13]);
    press('ArrowLeft');
    expect(document.activeElement).toBe(links[12]);
  });
});

describe('the hand on the strip', () => {
  const point = (node: HTMLElement, type: string, x: number, time: number, buttons = 1): void => {
    const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, buttons });
    Object.defineProperties(event, { pointerId: { value: 1 }, pointerType: { value: 'mouse' }, timeStamp: { value: time } });
    node.dispatchEvent(event);
  };

  test('pulls it with the mouse, and a pull opens nothing', () => {
    const strip = document.createElement('div');
    strip.innerHTML = '<div data-card><a href="#somewhere">1</a></div><div data-card><a href="#else">2</a></div>';
    container.append(strip);
    const motion = moveFrieze(strip, () => {}, () => {});
    const link = strip.querySelector('a') as HTMLElement;
    const opened = vi.fn();
    link.addEventListener('click', opened);

    point(link, 'pointerdown', 300, 0);
    point(link, 'pointermove', 180, 30);
    expect(strip.scrollLeft).toBe(120);
    expect(strip.classList.contains('is-pulled')).toBe(true);
    point(link, 'pointerup', 180, 40);
    link.click();
    expect(opened).not.toHaveBeenCalled();
    expect(strip.classList.contains('is-pulled')).toBe(false);

    point(link, 'pointerdown', 300, 900);
    point(link, 'pointerup', 302, 950);
    link.click();
    expect(opened).toHaveBeenCalledTimes(1);
    motion.dispose();
  });

  test('a release beyond a captured link cannot open it', () => {
    const strip = document.createElement('div');
    strip.innerHTML = '<div data-card><a href="#here">1</a></div>';
    const link = strip.querySelector('a')!;
    const motion = moveFrieze(strip, vi.fn(), vi.fn());
    const opened = vi.fn();
    link.addEventListener('click', opened);
    Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => document.body });
    try {
      point(link, 'pointerdown', 300, 0);
      point(link, 'pointerup', 300, 20, 0);
      link.click();
      expect(opened).not.toHaveBeenCalled();
    } finally {
      Reflect.deleteProperty(document, 'elementFromPoint');
      motion.dispose();
    }
  });

  test('takes the link on press and drops a short pull when the mouse comes back empty', () => {
    const strip = document.createElement('div');
    strip.innerHTML = '<div data-card><a href="#here">1</a></div>';
    const link = strip.querySelector('a')!;
    link.setPointerCapture = vi.fn();
    const motion = moveFrieze(strip, vi.fn(), vi.fn());
    point(link, 'pointerdown', 300, 0);
    point(link, 'pointermove', 298, 10);
    expect(link.setPointerCapture).toHaveBeenCalledWith(1);
    point(link, 'pointermove', 150, 20, 0);
    expect(strip.scrollLeft).toBe(0);
    expect(motion.held).toBe(false);
    motion.dispose();
  });

  test('rests on a new plate after resize and stops both the glide and the thread on reduced motion', () => {
    vi.useFakeTimers();
    const reduce = motionPreference();
    const strip = document.createElement('div');
    strip.innerHTML = '<div data-card></div><div data-card></div><div data-card></div>';
    let width = 400;
    Object.defineProperties(strip, { clientWidth: { get: () => width }, scrollWidth: { value: 1300 } });
    Array.from(strip.children).forEach((field, i) => Object.defineProperties(field, {
      offsetLeft: { value: 100 + 350 * i }, offsetWidth: { value: 350 },
    }));
    strip.scrollTo = vi.fn();
    const bend = vi.fn();
    const motion = moveFrieze(strip, bend, vi.fn());
    try {
      motion.show(2);
      vi.advanceTimersByTime(120);
      expect(strip.scrollLeft).toBeGreaterThan(0);
      width = 740;
      window.dispatchEvent(new Event('resize'));
      const rest = strip.scrollLeft;
      expect(rest).toBe(450 + (350 - width) / 2);
      vi.advanceTimersByTime(1400);
      expect(strip.scrollLeft).toBe(rest);
      motion.show(0);
      vi.advanceTimersByTime(96);
      strip.dispatchEvent(new Event('scroll'));
      vi.advanceTimersByTime(32);
      expect(bend.mock.calls.some(([, swing]) => swing !== 0)).toBe(true);
      reduce(true);
      const stopped = strip.scrollLeft;
      expect(bend.mock.calls.slice(-3).every(([, swing]) => swing === 0)).toBe(true);
      bend.mockClear();
      vi.advanceTimersByTime(1000);
      expect(strip.scrollLeft).toBe(stopped);
      expect(bend).not.toHaveBeenCalled();
    } finally {
      motion.dispose();
      vi.useRealTimers();
    }
  });

  test('moves one plate for a notch of the wheel, but never while the page is still moving, and lets go at its end', () => {
    const now = vi.spyOn(performance, 'now').mockReturnValue(5000);
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const strip = document.createElement('div');
    strip.innerHTML = '<div data-card></div><div data-card></div><div data-card></div>';
    const size = (node: Element, sizes: Record<string, number>): void => {
      for (const [name, value] of Object.entries(sizes)) Object.defineProperty(node, name, { configurable: true, value });
    };
    size(strip, { clientWidth: 400, scrollWidth: 1300 });
    Array.from(strip.children).forEach((field, index) => size(field, { offsetLeft: 100 + index * 350, offsetWidth: 350 }));
    strip.scrollTo = ((place: ScrollToOptions) => {
      strip.scrollLeft = place.left ?? 0;
    }) as typeof strip.scrollTo;
    container.append(strip);
    const motion = moveFrieze(strip, () => {}, () => {});
    const turn = (deltaY: number): boolean => {
      const event = new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true });
      Object.defineProperty(event, 'wheelDeltaY', { value: -1.2 * deltaY });
      return !strip.dispatchEvent(event);
    };
    expect(turn(100)).toBe(true);
    expect(strip.scrollLeft).toBe(75);
    expect(turn(100)).toBe(true);
    expect(strip.scrollLeft).toBe(425);
    window.dispatchEvent(new Event('scroll'));
    now.mockReturnValue(5100);
    expect(turn(100)).toBe(false);
    now.mockReturnValue(6000);
    turn(100);
    turn(100);
    expect(strip.scrollLeft).toBe(900);
    expect(turn(100)).toBe(false);
    expect(turn(-100)).toBe(true);
    motion.dispose();
  });

  test('tells a wheel from two fingers on a touchpad', () => {
    const turned = (deltaY: number, wheelDeltaY: number, deltaMode = 0): WheelEvent => ({ deltaY, wheelDeltaY, deltaMode }) as unknown as WheelEvent;
    expect(isWheel(turned(100, -120))).toBe(true);
    expect(isWheel(turned(3, 0, 1))).toBe(true);
    expect(isWheel(turned(7, -21))).toBe(false);
  });
});

describe('a living plate', () => {
  const plates = (): HTMLElement[] =>
    ['ch8', 'ch9'].map((id) => {
      const plate = document.createElement('div');
      plate.dataset.plate = id;
      Object.defineProperties(plate, { clientWidth: { value: 320 }, clientHeight: { value: 240 } });
      container.append(plate);
      return plate;
    });

  test('lies on the still one in the same size, one at a time, and goes away again', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
    const [first, second] = plates();
    wakePlate(first);
    expect(first.querySelector<HTMLElement>('.plate__living')?.style.transform).toBe('scale(0.5)');
    await vi.waitFor(() => expect(first.querySelector('.plate-scene')).not.toBeNull());
    await vi.waitFor(() => expect(first.querySelector('.plate__living')?.classList.contains('is-awake')).toBe(true));
    wakePlate(second);
    expect(first.querySelector('.plate__living')?.classList.contains('is-awake')).toBe(false);
    expect(second.querySelector('.plate__living')).not.toBeNull();
    await vi.waitFor(() => expect(first.querySelector('.plate__living')).toBeNull());
    sleepPlate();
    await vi.waitFor(() => expect(second.querySelector('.plate__living')).toBeNull());
  });

  test('is not woken by a mouse that lies still while the strip moves by the keys', () => {
    vi.useFakeTimers();
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
    const [first, second] = plates();
    const root = document.createElement('div');
    container.append(root);
    for (const plate of [first, second]) {
      const card = document.createElement('div');
      card.dataset.card = '';
      card.append(plate);
      root.append(card);
    }
    const stop = watchPlates(root);
    const mouse = (type: string, target: HTMLElement): void => {
      const event = new MouseEvent(type, { bubbles: true });
      Object.defineProperty(event, 'pointerType', { value: 'mouse' });
      target.dispatchEvent(event);
      vi.advanceTimersByTime(1000);
    };
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    mouse('pointerover', first);
    expect(root.querySelector('.plate__living')).toBeNull();
    mouse('pointermove', second);
    expect(second.querySelector('.plate__living')).not.toBeNull();
    stop();
    vi.advanceTimersByTime(1000);
    expect(root.querySelector('.plate__living')).toBeNull();
    vi.useRealTimers();
  });

  test('stops an already moving plate and cancels any pending wake on reduced motion', async () => {
    vi.useFakeTimers();
    const reduce = motionPreference();
    const scene = { setReducedMotion: vi.fn(), setStep: vi.fn(), dispose: vi.fn() };
    vi.spyOn(plateScene, 'openPlate').mockResolvedValue(scene);
    const [first, second] = plates();
    try {
      wakePlate(first);
      await vi.advanceTimersByTimeAsync(450);
      expect(scene.setReducedMotion).toHaveBeenCalledWith(false);
      reduce(true);
      expect(scene.dispose).toHaveBeenCalledOnce();
      expect(first.childElementCount).toBe(0);
      reduce(false);
      wakePlate(second);
      await vi.advanceTimersByTimeAsync(60);
      reduce(true);
      await vi.advanceTimersByTimeAsync(500);
      expect(scene.setReducedMotion).toHaveBeenCalledOnce();
      expect(scene.dispose).toHaveBeenCalledTimes(2);
      expect(second.childElementCount).toBe(0);
    } finally {
      sleepPlate();
      vi.useRealTimers();
    }
  });

  test('follows the motion setting on the plate page until it leaves', async () => {
    const reduce = motionPreference();
    const scene = { setReducedMotion: vi.fn(), setStep: vi.fn(), dispose: vi.fn() };
    vi.spyOn(plateScene, 'openPlate').mockResolvedValue(scene);
    await act(async () => root.render(
      <MemoryRouter initialEntries={['/plate/ch8/1']}>
        <Routes><Route path="/plate/:chapterId/:step" element={<PlatePage />} /></Routes>
      </MemoryRouter>,
    ));
    expect(scene.setReducedMotion).toHaveBeenLastCalledWith(false);
    reduce(true);
    expect(scene.setReducedMotion).toHaveBeenLastCalledWith(true);
    reduce(false);
    expect(scene.setReducedMotion).toHaveBeenLastCalledWith(false);
    await act(async () => root.render(null));
    reduce(true);
    expect(scene.dispose).toHaveBeenCalledOnce();
    expect(scene.setReducedMotion).toHaveBeenCalledTimes(3);
  });

  test('stays still for those who want less movement', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} }));
    const [first] = plates();
    wakePlate(first);
    expect(first.childElementCount).toBe(0);
  });
});

describe('the table of contents', () => {
  test('tells every chapter in three parts', async () => {
    await show(<ChaptersPage />);
    expect(words('h1')).toEqual(['The fourteen chapters']);
    expect(words('.contents__title h2')).toEqual(['The person', 'The fish and the age', 'Alchemy, Gnosis and the self']);
    expect(Array.from(container.querySelectorAll('.contents__list')).map((part) => part.children.length)).toEqual([5, 4, 5]);
    expect(words('h3 a')).toEqual(getChapters().map(({ title }) => title));
    expect(words('.contents__number')).toEqual(getChapters().map(({ order }) => String(order)));
    expect(words('.contents__question')).toEqual(getChapters().map(({ id }) => getChapterContent(id)?.question));
    expect(words('.contents__answer')).toEqual(getChapters().map(({ id }) => firstSentences(getChapterContent(id)?.answer ?? '')));
  });
});

describe('the addresses', () => {
  const visit = async (path: string): Promise<void> => {
    window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} }));
    window.history.replaceState(null, '', path);
    await act(async () => root.render(<App />));
  };

  test('/plate/ch8/1 shows the drawing alone', async () => {
    await visit('/plate/ch8/1');
    await vi.waitFor(() => expect(container.querySelector<HTMLElement>('.plate-page')?.dataset.state).toBe('ready'));
    expect(container.querySelector('.app-nav')).toBeNull();
    expect(container.querySelector('.plate-page')?.classList.contains('plate-scene')).toBe(true);
  });

  test('going back leads to the place from which one left', async () => {
    await visit('/chapters');
    vi.stubGlobal('scrollY', 1200);
    window.dispatchEvent(new Event('scroll'));
    await act(async () => container.querySelector<HTMLElement>('.contents__entry a[href$="ch9"]')?.click());
    expect(container.querySelector('.contents')).toBeNull();
    expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 0, left: 0, behavior: 'instant' });
    /* The browser goes back a moment after it was asked to. act() must last until then: only then is the page drawn and scrolled when it ends. */
    await act(async () => {
      const wentBack = new Promise((done) => window.addEventListener('popstate', done, { once: true }));
      window.history.back();
      await wentBack;
    });
    expect(window.location.pathname).toBe('/chapters');
    expect(container.querySelector('.contents')).not.toBeNull();
    expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 1200, left: 0, behavior: 'instant' });
  });

  test.each([
    ['/chapters/chapter-7.html', '/journey/chapter/ch7'],
    ['/nowhere', '/'],
  ])('%s leads to %s', async (from, to) => {
    await visit(from);
    await vi.waitFor(() => expect(window.location.pathname).toBe(to));
  });
});
