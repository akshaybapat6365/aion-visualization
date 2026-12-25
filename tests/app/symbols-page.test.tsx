// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router';
import type { NavigateFunction } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { getChapterRoute } from '../../src/app/data/aionData';
import { chaptersOf, getMedals } from '../../src/app/data/medals';
import { flicked, landing } from '../../src/app/guided/scenes/medals/medalsScene';
import { medalLayers } from '../../src/app/guided/scenes/medals/pictures';
import SymbolsPage from '../../src/app/pages/SymbolsPage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const medals = getMedals();
let container: HTMLDivElement;
let root: Root;
let address = '';
let go: NavigateFunction;

/* a clock of its own: pictures are drawn only when a test asks for them */
let now = 0;
let nextFrame = 1;
const frames = new Map<number, FrameRequestCallback>();
const tick = async (time: number): Promise<void> => {
  await act(async () => {
    for (let passed = 0; passed < time; passed += 16) {
      now += 16;
      const due = [...frames.values()];
      frames.clear();
      due.forEach((frame) => frame(now));
    }
  });
};

function Address() {
  const { pathname, hash } = useLocation();
  go = useNavigate();
  address = pathname + hash;
  return null;
}

async function settle(): Promise<void> {
  await act(async () => {
    await vi.dynamicImportSettled();
  });
}

async function open(path: string): Promise<void> {
  await act(async () => {
    root.render(
      <MemoryRouter key={path} initialEntries={['/', path]}>
        <Address />
        <Routes>
          <Route path="/symbols" element={<SymbolsPage />} />
          <Route path="*" element={<p>Another page</p>} />
        </Routes>
      </MemoryRouter>,
    );
  });
  await settle();
}

const click = async (target: Element | null | undefined): Promise<void> => {
  await act(async () => {
    target?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
  });
  await settle();
};
const press = async (key: string): Promise<void> => {
  await act(async () => {
    (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  });
};
const touch = async (type: string, x: number): Promise<void> => {
  const event = Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: 200, button: 0 }), { pointerId: 7, pointerType: 'touch' });
  await act(async () => {
    container.querySelector('.medals__grip')?.dispatchEvent(event);
  });
};

const front = (): HTMLElement | null => container.querySelector('.hand');
const turnOver = (): Element | null => container.querySelector('.hand__turn');
const words = (side: string): HTMLElement => container.querySelector(`.hand__side--${side}`) as HTMLElement;
/** The title of the side that can be read. */
const readable = (): (string | null)[] => Array.from(container.querySelectorAll('.hand__side:not([aria-hidden="true"]) h3'), (title) => title.textContent);
const facing = (): number => Number((container.querySelector('.hand__words') as HTMLElement).style.getPropertyValue('--facing'));

/** Gives every element a width, so that the medal can move. */
const giveRoom = (): void => {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(600);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, right: 600, bottom: 600, width: 600, height: 600, x: 0, y: 0, toJSON: () => ({}) });
};
const wantStillness = (flag: boolean): void => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: flag && query.includes('reduce'), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
};

beforeEach(() => {
  now = 0;
  frames.clear();
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => {
    nextFrame += 1;
    frames.set(nextFrame, frame);
    return nextFrame;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('the cabinet', () => {
  test('holds every symbol with its question', async () => {
    await open('/symbols');
    expect(front()).toBeNull();
    expect(medals).toHaveLength(15);
    const places = Array.from(container.querySelectorAll<HTMLAnchorElement>('.cabinet a'));
    expect(places.map((place) => place.textContent)).toEqual(medals.map(({ name, question }) => `${name}: ${question}`));
    expect(places.map((place) => place.getAttribute('href'))).toEqual(medals.map(({ id }) => `/symbols#${id}`));
    expect(places.every((place) => place.querySelector('canvas[data-side]'))).toBe(true);
  });

  test.each(medals.map(({ id }) => id))('%s has two different pictures', (id) => {
    const [bright, dark] = (['bright', 'dark'] as const).map((side) => medalLayers(id, side, 1.2, 0.4).map(({ plate }) => plate.cuts));
    for (const side of [bright, dark]) expect(side.flat().length).toBeGreaterThan(400);
    for (const { data } of [...bright, ...dark].flat()) expect(data.every(Number.isFinite)).toBe(true);
    expect(bright[2].length).not.toBe(dark[2].length);
  });
});

describe('the medal in front', () => {
  test.each(medals)('$name shows both sides, what it means for Jung and its chapters', async (medal) => {
    await open(`/symbols#${medal.id}`);
    expect(front()?.getAttribute('aria-labelledby')).toBe('medal-name');
    expect(container.querySelector('#medal-name')?.textContent).toBe(medal.name);
    expect(container.querySelector('.hand__question')?.textContent).toBe(medal.question);
    for (const side of ['bright', 'dark'] as const) {
      expect(words(side).querySelector('h3')?.textContent).toBe(medal[side].title);
      expect(words(side).lastElementChild?.textContent).toBe(medal[side].text);
    }
    expect(container.querySelector('.hand__soul')?.textContent).toBe(medal.forJung);
    expect(chaptersOf(medal).map(({ order }) => order)).toEqual([...medal.chapters].sort((a, b) => a - b));
    expect(Array.from(container.querySelectorAll('.hand__chapters a'), (link) => link.getAttribute('href'))).toEqual(chaptersOf(medal).map(({ id }) => getChapterRoute(id)));
    expect(container.querySelector('.symbols__all')?.hasAttribute('inert')).toBe(true);
  });

  test('changes its words when it is turned over', async () => {
    await open('/symbols#fish');
    expect(readable()).toEqual(['Sign of Christ']);
    expect(container.querySelector('.medals__grip')?.getAttribute('aria-label')).toContain('leaps upright out of the waves');
    await click(turnOver());
    expect(readable()).toEqual(['Greedy and unclean']);
    expect(facing()).toBe(-1);
    expect(container.querySelector('[role="status"]')?.textContent).toBe('The dark side: Greedy and unclean');
    expect(container.querySelector('.medals__grip')?.getAttribute('aria-label')).toContain('with open jaws');
    await press('ArrowRight');
    expect(readable()).toEqual(['Sign of Christ']);
    await press('ArrowLeft');
    expect(readable()).toEqual(['Greedy and unclean']);
  });

  test('turns with weight and swings to rest', async () => {
    giveRoom();
    await open('/symbols#fish');
    await tick(6000);
    expect(frames.size).toBe(0);
    await click(turnOver());
    expect(readable()).toEqual(['Sign of Christ']);
    await tick(160);
    expect(facing()).toBeLessThan(0.99);
    expect(facing()).toBeGreaterThan(-0.99);
    await tick(6000);
    expect(readable()).toEqual(['Greedy and unclean']);
    expect(facing()).toBeCloseTo(-1, 2);
    expect(frames.size).toBe(0);
  });

  test('at rest is a plain picture that nothing turns, so that its fine lines stay sharp', async () => {
    giveRoom();
    await open('/symbols#fish');
    await tick(6000);
    const coin = container.querySelector('.medals__coin') as HTMLElement;
    const look = (): string[] => ['.medals__body', '.medals__face--bright', '.medals__face--dark'].map((name) => (coin.querySelector(name) as HTMLElement).style.transform);
    const hidden = (): boolean[] => ['bright', 'dark'].map((side) => (coin.querySelector(`.medals__face--${side}`) as HTMLElement).style.visibility === 'hidden');
    expect(look()).toEqual(['none', 'none', 'none']);
    expect(hidden()).toEqual([false, true]);
    await click(turnOver());
    await tick(160);
    expect(look()[0]).toContain('rotateY');
    expect(hidden()).toEqual([false, false]);
    await tick(6000);
    expect(look()).toEqual(['none', 'none', 'none']);
    expect(hidden()).toEqual([true, false]);
  });

  test('follows the finger, waits at the edge and falls to the side that it is let go on', async () => {
    giveRoom();
    await open('/symbols#fish');
    await tick(6000);
    await touch('pointerdown', 500);
    await touch('pointermove', 350);
    await touch('pointermove', 200);
    await tick(400);
    expect(facing()).toBeCloseTo(0, 5);
    await touch('pointermove', 60);
    expect(readable()).toEqual(['Sign of Christ']);
    await tick(32);
    expect(facing()).toBeLessThan(-0.6);
    expect(readable()).toEqual(['Greedy and unclean']);
    await touch('pointercancel', 60);
    await tick(6000);
    expect(facing()).toBeCloseTo(-1, 2);
    expect(frames.size).toBe(0);
  });

  test.each([-1, 1])('lands on the next side after a flick, however strong it is (%i)', (way) => {
    for (const speed of [2.5, 5, 8, 12, 30]) for (const angle of [0.1, 0.6, 1.2, 1.7]) expect(landing(way * angle, flicked(way * angle, way * speed))).toBe(way);
    /* a slow hand lets it fall back */
    expect(landing(way * 0.6, flicked(way * 0.6, way * 0.5))).toBeCloseTo(0);
  });

  test('is not turned by a finger that moves up, but by a short touch', async () => {
    giveRoom();
    await open('/symbols#fish');
    await tick(6000);
    const at = async (type: string, y: number): Promise<void> => {
      const event = Object.assign(new MouseEvent(type, { bubbles: true, clientX: 400, clientY: y, button: 0 }), { pointerId: 3, pointerType: 'touch' });
      await act(async () => {
        container.querySelector('.medals__grip')?.dispatchEvent(event);
      });
    };
    await at('pointerdown', 300);
    await at('pointermove', 180);
    await at('pointerup', 180);
    await tick(6000);
    expect(readable()).toEqual(['Sign of Christ']);
    await at('pointerdown', 300);
    await at('pointerup', 300);
    await tick(6000);
    expect(readable()).toEqual(['Greedy and unclean']);
  });

  test('changes the side at once when less movement is wanted', async () => {
    giveRoom();
    wantStillness(true);
    await open('/symbols#cross');
    expect(frames.size).toBe(0);
    await click(turnOver());
    expect(readable()).toEqual(['Between two thieves']);
    expect(facing()).toBe(-1);
    await touch('pointerdown', 400);
    await touch('pointermove', 250);
    expect(readable()).toEqual(['Four arms, one center']);
    expect(frames.size).toBe(0);
  });
});

describe('the address', () => {
  test('remembers the medal that one takes out of the cabinet', async () => {
    await open('/symbols');
    await click(container.querySelector('#medal-serpent'));
    expect(address).toBe('/symbols#serpent');
    expect(container.querySelector('#medal-name')?.textContent).toBe('Serpent');
    await press('Escape');
    expect(address).toBe('/symbols');
    expect(front()).toBeNull();
    expect(container.querySelector('.symbols__all')?.hasAttribute('inert')).toBe(false);
    expect(document.activeElement?.id).toBe('medal-serpent');
  });

  test('goes from medal to medal and leads back in one step', async () => {
    await open('/symbols');
    await click(container.querySelector('#medal-fish'));
    const [before, after] = Array.from(container.querySelectorAll('.hand__way'));
    expect([before, after].map((way) => way.getAttribute('aria-label'))).toEqual(['Previous medal: Tree', 'Next medal: Serpent']);
    await click(after);
    await click(container.querySelectorAll('.hand__way')[1]);
    expect(address).toBe('/symbols#lamb-and-ram');
    expect(container.querySelector('#medal-name')?.textContent).toBe('Lamb and Ram');
    expect(container.querySelectorAll('.medals__coin')).toHaveLength(1);
    await act(async () => go(-1));
    expect(address).toBe('/symbols');
    expect(front()).toBeNull();
  });

  test('without the way through the cabinet the button leads into it', async () => {
    await open('/symbols#water');
    await click(container.querySelector('.hand__close'));
    expect(address).toBe('/symbols');
    expect(front()).toBeNull();
  });

  test('that names no medal shows the cabinet', async () => {
    await open('/symbols#dragon');
    expect(front()).toBeNull();
  });

  test('a medal that was turned stays so in the cabinet', async () => {
    await open('/symbols#fish');
    await click(turnOver());
    await press('Escape');
    expect(container.querySelector('canvas[data-medal="fish"]')?.getAttribute('data-side')).toBe('dark');
  });
});

describe('after leaving', () => {
  test('nothing is left behind', async () => {
    giveRoom();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const watched = { added: [] as string[], removed: [] as string[] };
    const [add, remove] = [window.addEventListener.bind(window), window.removeEventListener.bind(window)];
    vi.spyOn(window, 'addEventListener').mockImplementation((name: string, ...rest: unknown[]) => {
      watched.added.push(name);
      (add as (...all: unknown[]) => void)(name, ...rest);
    });
    vi.spyOn(window, 'removeEventListener').mockImplementation((name: string, ...rest: unknown[]) => {
      watched.removed.push(name);
      (remove as (...all: unknown[]) => void)(name, ...rest);
    });
    await open('/symbols#fish');
    await click(turnOver());
    await tick(100);
    expect(frames.size).toBe(1);
    const canvases = Array.from(container.querySelectorAll('canvas'));
    expect(canvases.length).toBeGreaterThan(15);
    const ours = (names: string[]): string[] => names.filter((name) => name === 'resize').sort();
    expect(ours(watched.added).length).toBeGreaterThan(0);

    await act(async () => go('/'));
    expect(container.textContent).toBe('Another page');
    expect(container.querySelector('canvas')).toBeNull();
    expect(canvases.every(({ width }) => width === 0)).toBe(true);
    expect(frames.size).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
    expect(ours(watched.removed)).toEqual(ours(watched.added));
    vi.useRealTimers();
  });
});
