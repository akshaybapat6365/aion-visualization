// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import App from '../../src/app/App';
import { getChapterById } from '../../src/app/data/aionData';
import { getAllChapterContent } from '../../src/app/data/chapterContent';
import { findIdeaByTerm, getIdea, getIdeaGroups, getIdeas, searchIdeas } from '../../src/app/data/ideas';
import type { Idea } from '../../src/app/data/ideas';
import { FIGURES, LINES, SKY, STARS, STAR_BY_ID } from '../../src/app/guided/scenes/ideas/chart';
import createIdeasScene from '../../src/app/guided/scenes/ideas/ideasScene';
import { FAULT, lookAt, nameSize, placeNames, placeReading } from '../../src/app/guided/scenes/ideas/labels';
import type { Choice, Neighbour, Reading, Spot } from '../../src/app/guided/scenes/ideas/labels';
import { joined, threadBetween, threadPairs } from '../../src/app/guided/scenes/ideas/threads';
import GuidedChapterPage from '../../src/app/pages/GuidedChapterPage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

const all = <T extends Element = HTMLElement>(selector: string): T[] => Array.from(container.querySelectorAll<T>(selector));
const one = <T extends Element = HTMLElement>(selector: string): T => container.querySelector<T>(selector) as T;
const words = (selector: string): string[] => all(selector).map((node) => (node.textContent ?? '').replace(/\s+/g, ' ').trim());
const idea = (id: string): Idea => getIdea(id) as Idea;
const star = (id: string): HTMLElement => one(`.ideas-scene__star[data-idea="${id}"]`);
const names = (ids: readonly string[]): string[] => ids.map((id) => idea(id).name).sort();
const lit = (name: string): string[] => all(`.ideas-scene__star.${name}`).map((node) => node.dataset.idea as string).sort();

const press = async (target: Element, key: string): Promise<void> => {
  await act(async () => void target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })));
};
const click = async (target: Element): Promise<void> => {
  await act(async () => void target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })));
};
const type = async (text: string): Promise<void> => {
  const field = one<HTMLInputElement>('.ideas__search input');
  await act(async () => {
    field.focus();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(field, text);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
};
/** Opens an address of the site and waits until the page and its star chart have come. */
const open = async (address: string): Promise<void> => {
  window.history.pushState(null, '', address);
  await act(async () => root.render(<App />));
  for (let turn = 0; turn < 300 && !star('self'); turn += 1) await act(async () => new Promise((done) => setTimeout(done, 10)));
  expect(star('self')).not.toBeNull();
};
const back = async (): Promise<void> => {
  await act(async () => {
    const gone = new Promise((done) => window.addEventListener('popstate', done, { once: true }));
    window.history.back();
    await gone;
  });
};

beforeEach(() => {
  window.scrollTo = () => {};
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

describe('the map of the sky', () => {
  test('gives every idea a star, and every pair of neighbours a thread', () => {
    expect(STARS.map(({ id }) => id).sort()).toEqual(getIdeas().map(({ id }) => id).sort());
    expect(new Set(STARS.map(({ at }) => at.join())).size).toBe(STARS.length);
    const pairs = getIdeas().flatMap(({ id, neighbours }) => neighbours.map((other) => [id, other.id].sort().join(' ')));
    expect(threadPairs().sort()).toEqual([...new Set(pairs)].sort());
    expect(FIGURES.map(({ id }) => id).sort()).toEqual(getIdeaGroups().map(({ id }) => id).sort());
    for (const [from, to] of LINES) expect(idea(from).group).toBe(idea(to).group);
  });

  test('keeps every thread inside the sky and the same from both ends', () => {
    for (const { id, neighbours } of getIdeas()) {
      for (const { id: other } of neighbours) {
        const thread = threadBetween(id, other);
        expect(thread[0]).toEqual(STAR_BY_ID.get(id)?.at);
        expect(thread[thread.length - 1]).toEqual(STAR_BY_ID.get(other)?.at);
        expect(threadBetween(other, id)).toEqual([...thread].reverse());
        expect(joined(id, other)).toBe(true);
        for (const [x, y] of thread) expect(Math.hypot(x, y)).toBeLessThan(SKY);
      }
    }
    expect(joined('ego', 'uroboros')).toBe(false);
  });
});

/** The rooms that the page gives the chart: half its width, or a small window. */
const RADII = [0, 12, 8.4, 6.6, 5.2];
const spotIn = (reach: number, grow: number) => (id: string): Spot => {
  const { at, size } = STAR_BY_ID.get(id) as (typeof STARS)[number];
  return { id, name: idea(id).name, at: [reach + 60 + (at[0] * reach) / SKY, reach + 60 + (at[1] * reach) / SKY], radius: RADII[size] * grow };
};
const touching = (places: readonly Choice[]): number => {
  let count = 0;
  places.forEach(({ box: a }, index) => {
    for (const { box: b } of places.slice(index + 1)) if (Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0.01 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0.01) count += 1;
  });
  return count;
};

describe('the words in the sky', () => {
  test.each([300, 352, 446])('names never lie on each other in a sky of %i pixels', (reach) => {
    const spot = spotIn(reach, 1);
    const lines = LINES.map(([from, to]) => [spot(from).at, spot(to).at] as const);
    const places = [...placeNames(STARS.map(({ id }) => spot(id)), lines, [reach + 60, reach + 60], reach - 4, nameSize(reach)).values()];
    expect(places).toHaveLength(STARS.length);
    expect(touching(places)).toBe(0);
    expect(Math.max(...places.map(({ cost }) => cost))).toBeLessThan(FAULT);
  });

  test.each([
    ['a sky of 300 pixels', 300, null],
    ['a sky of 352 pixels', 352, null],
    ['the window of a phone', 470, [390, 438]],
    ['the window of a narrow phone', 470, [344, 458]],
  ] as const)('the sentences of every idea fit into %s', (_, reach, room) => {
    const spot = spotIn(reach, room ? 1.1 : 1);
    const hub = reach + 60;
    const limit = ([x, y]: readonly [number, number]): readonly [number, number] => {
      const far = Math.hypot(x - hub, y - hub) / (reach * 0.9);
      return far <= 1 ? [x, y] : [hub + (x - hub) / far, hub + (y - hub) / far];
    };
    const faults = getIdeas().filter(({ id, neighbours }) => {
      const me = spot(id);
      const others: Neighbour[] = neighbours.map((next) => ({
        ...spot(next.id),
        words: next.words,
        thread: threadBetween(id, next.id).map(([x, y]) => [hub + (x * reach) / SKY, hub + (y * reach) / SKY] as const),
      }));
      const chosen = { ...me, radius: me.radius * 1.35 };
      const reading: Reading = room
        ? lookAt(chosen, others, room[0], room[1], limit, { chosen: 20, name: 15, words: 14 }, { hub: [hub, hub], reach }).reading
        : placeReading(chosen, others, { hub: [hub, hub], reach: reach - 4 }, { chosen: 20, name: Math.max(14, nameSize(reach) + 0.5), words: Math.max(13, nameSize(reach)) });
      const places = [reading.name, ...reading.names.filter((place) => place !== null), ...reading.words];
      return touching(places) > 0 || places.some(({ cost }) => cost >= FAULT);
    });
    expect(faults.map(({ id }) => id)).toEqual([]);
  });
});

describe('the page Ideas', () => {
  test('shows every idea as a star and in the list from A to Z', async () => {
    await open('/atlas');
    expect(one('h1').textContent).toBe('Ideas');
    const sorted = getIdeas().map(({ name }) => name).sort((a, b) => a.localeCompare(b, 'en'));
    expect(words('.ideas-scene__star').sort((a, b) => a.localeCompare(b, 'en'))).toEqual(sorted);
    expect(words('.ideas__index li a')).toEqual(sorted);
    expect(words('.ideas__index li p').sort()).toEqual(getIdeas().map(({ short }) => short).sort());
    expect(words('.ideas__groups button')).toEqual(getIdeaGroups().map(({ name }) => name));
    expect(all('.ideas-scene__thread')).toHaveLength(0);
    expect(one('.idea')).toBeNull();
  });

  test.each(['self', 'shadow', 'age-of-the-fishes', 'stone'])('a touch on the star "%s" tells everything about it', async (id) => {
    await open('/atlas');
    await click(star(id));
    const { name, group, short, meaning, inAion, neighbours } = idea(id);
    const chapters = [...idea(id).chapters].sort((a, b) => a - b);
    expect(one('.idea h2').textContent).toBe(name);
    expect(one('.idea__group').textContent).toBe(getIdeaGroups().find((entry) => entry.id === group)?.name);
    for (const text of [short, meaning, inAion]) expect(one('.idea').textContent).toContain(text);
    expect(words('.idea__next a')).toEqual(neighbours.map((next) => `${next.words} ${idea(next.id).name}`));
    expect(all<HTMLAnchorElement>('.idea__chapters a').map((link) => link.getAttribute('href'))).toEqual(chapters.map((number) => `/journey/chapter/ch${number}`));
    expect(words('.idea__chapters a').map((text, index) => text.endsWith(getChapterById(`ch${chapters[index]}`)?.title ?? '?'))).toEqual(chapters.map(() => true));
    /* in the sky: one gold star, a thread with its words to every neighbour, the rest steps back */
    expect(lit('is-chosen')).toEqual([id]);
    expect(lit('is-near')).toEqual(neighbours.map((next) => next.id).sort());
    expect(lit('is-quiet')).toHaveLength(STARS.length - neighbours.length - 1);
    expect(all('.ideas-scene__thread')).toHaveLength(neighbours.length);
    expect(words('.ideas-scene__word')).toEqual(neighbours.map((next) => next.words));
    expect(words('.ideas-scene__star.is-near .ideas-scene__name').sort()).toEqual(names(neighbours.map((next) => next.id)));
  });

  test('the address remembers the idea, and the back button goes back one idea', async () => {
    await open('/atlas#shadow');
    expect(one('.idea h2').textContent).toBe('Shadow');
    expect(lit('is-chosen')).toEqual(['shadow']);
    await click(star('projection'));
    expect(window.location.hash).toBe('#projection');
    await click(all('.idea__next a')[0]);
    const third = idea('projection').neighbours[0].id;
    expect(window.location.hash).toBe(`#${third}`);
    await back();
    expect(window.location.hash).toBe('#projection');
    expect(one('.idea h2').textContent).toBe('Projection');
    await back();
    expect(one('.idea h2').textContent).toBe('Shadow');
    expect(lit('is-chosen')).toEqual(['shadow']);
  });

  test('an address that nobody knows shows the whole sky', async () => {
    await open('/atlas#nonsense');
    expect(one('.idea')).toBeNull();
    expect(lit('is-chosen')).toEqual([]);
  });

  test('the way stays as a line, a leap between strangers as a dotted one', async () => {
    await open('/atlas');
    await click(star('self'));
    const next = idea('self').neighbours[0].id;
    await click(star(next));
    expect(all('.ideas-scene__step')).toHaveLength(1);
    const stranger = getIdeas().find(({ id }) => id !== next && !joined(next, id)) as Idea;
    await click(star(stranger.id));
    expect(all('.ideas-scene__step')).toHaveLength(1);
    expect(all('.ideas-scene__leap')).toHaveLength(1);
    expect(lit('is-met')).toEqual(['self', next, stranger.id].sort());
    expect(one('.ideas__way').textContent).toContain('3 ideas');
    /* the line stays when the idea is closed, and goes when a new one is wanted */
    await click(one('.idea .round-button'));
    expect(window.location.hash).toBe('');
    expect(one('.idea')).toBeNull();
    expect(all('.ideas-scene__step')).toHaveLength(1);
    await click(one('.ideas__way button'));
    expect(all('.ideas-scene__step, .ideas-scene__leap')).toHaveLength(0);
  });

  test('the list and the search open an idea', async () => {
    await open('/atlas');
    await click(all('.ideas__index a').find((link) => link.textContent === 'Uroboros') as HTMLElement);
    expect(one('.idea h2').textContent).toBe('Uroboros');
    await click(one('.idea .round-button'));
    await type('fish');
    expect(words('.ideas__result-name')[0]).toBe('Fish');
    expect(lit('is-quiet')).toHaveLength(STARS.length - searchIdeas('fish').length);
    const field = one('.ideas__search input');
    await press(field, 'ArrowDown');
    expect(one('[role="option"][aria-selected="true"] .ideas__result-name').textContent).toBe(searchIdeas('fish')[1].name);
    await press(field, 'Enter');
    expect(one('.idea h2').textContent).toBe(searchIdeas('fish')[1].name);
    await type('xyz');
    expect(one('.ideas__results--none').textContent).toContain('No idea fits');
    await press(field, 'Escape');
    expect(one('.ideas__results--none')).toBeNull();
  });

  /* where the chart, the words and the end of the first sentence lie before the search, as measured in a browser */
  test.each([
    ['a small phone', 568, [128, 488, 0, 320], [488, 1668, 0, 320], 678],
    ['a phone', 844, [128, 623, 0, 390], [623, 1739, 0, 390], 784],
    ['a phone on its side', 390, [158, 978, 0, 844], [978, 1841, 70, 774], 1154],
    ['a tablet', 1024, [155, 899, 0, 768], [899, 1761, 32, 736], 1073],
    ['a desk', 900, [64, 888, 594, 1418], [242, 1124, 79, 558], 432],
  ] as const)('the search leads to the name of the idea and brings its first sentence into the window of %s', async (_, high, chart, words, end) => {
    await open('/atlas');
    vi.stubGlobal('innerHeight', high);
    const goTo = vi.spyOn(window, 'scrollTo');
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function place(this: Element) {
      const [top, bottom, left, right] = this.matches('.ideas__stage') ? chart : this.matches('.ideas__words') ? words : this.matches('.idea__short') ? [end - 57, end, 0, 0] : [0, 0, 0, 0];
      return { top, bottom, left, right } as DOMRect;
    });
    await type('fish');
    await press(one('.ideas__search input'), 'Enter');
    expect(document.activeElement).toBe(one('.idea h2'));
    expect(document.activeElement?.textContent).toBe('Fish');
    const [to] = (goTo.mock.lastCall ?? [{ top: 0 }]) as unknown as [ScrollToOptions];
    expect(end - (to.top ?? 0)).toBeLessThanOrEqual(high);
    expect(words[0] - (to.top ?? 0)).toBeGreaterThanOrEqual(0);
  });

  test('the search knows names first, then the beginnings of words', () => {
    const found = (text: string): string[] => searchIdeas(text).map(({ id }) => id);
    expect(found('sha')[0]).toBe('shadow');
    expect(found('god image')[0]).toBe('god-image');
    expect(found('boni')[0]).toBe('privatio-boni');
    expect(found('  ')).toEqual([]);
    /* "sto" is the beginning of "stone" and not the end of "history" */
    for (const { name } of searchIdeas('sto')) expect(name.toLowerCase()).toMatch(/sto/);
    expect(found('sto')).toContain('stone');
    /* no idea is called a monster, but the Leviathan is one */
    expect(found('monst')).toContain('leviathan');
    for (const { short, meaning, inAion } of searchIdeas('monst')) expect(`${short} ${meaning} ${inAion}`).toMatch(/\bmonst/i);
  });

  test('a neighbour in the text points out its star, its thread and its words', async () => {
    await open('/atlas#shadow');
    const first = idea('shadow').neighbours[0].id;
    await act(async () => all('.idea__next a')[0].focus());
    expect(all('.is-hinted').map((node) => node.dataset.idea ?? node.dataset.to)).toHaveLength(3);
    expect(new Set(all('.is-hinted').map((node) => node.dataset.idea ?? node.dataset.to))).toEqual(new Set([first]));
    await click(all('.idea__next a')[0]);
    expect(all('.is-hinted')).toHaveLength(0);
  });

  test('works with the keyboard alone', async () => {
    await open('/atlas');
    expect(all('.ideas-scene__star[tabindex="0"]').map((node) => node.dataset.idea)).toEqual(['self']);
    await act(async () => star('self').focus());
    await press(star('self'), 'ArrowRight');
    expect((document.activeElement as HTMLElement).dataset.idea).toBe('god-image');
    await press(star('god-image'), 'ArrowLeft');
    expect(document.activeElement).toBe(star('self'));
    await click(star('self'));
    /* while an idea is open the arrows walk along its threads */
    await press(star('self'), 'ArrowDown');
    const reached = (document.activeElement as HTMLElement).dataset.idea as string;
    expect(idea('self').neighbours.map(({ id }) => id)).toContain(reached);
    expect(all('.ideas-scene__star[tabindex="0"]').map((node) => node.dataset.idea)).toEqual([reached]);
    await press(star(reached), 'Escape');
    expect(one('.idea')).toBeNull();
  });

  test('the button under the chart opens the brightest star, and the reading goes on at its name', async () => {
    await open('/atlas');
    await click(one('.ideas__start'));
    expect(window.location.hash).toBe('#self');
    expect(document.activeElement).toBe(one('.idea h2'));
  });

  test('a constellation lights up when it is picked beside the chart', async () => {
    await open('/atlas');
    await click(all('.ideas__groups button')[3]);
    expect(lit('is-quiet')).toHaveLength(getIdeas().filter(({ group }) => group !== 'sky').length);
    expect(one('.ideas-scene__figure.is-lit').dataset.group).toBe('sky');
    await click(all('.ideas__groups button')[3]);
    expect(lit('is-quiet')).toHaveLength(0);
  });
});

describe('the scene', () => {
  let host: HTMLDivElement;
  let frames: FrameRequestCallback[] = [];
  const room = (wide: number, high: number): void => {
    Object.defineProperty(host, 'clientWidth', { configurable: true, value: wide });
    Object.defineProperty(host, 'clientHeight', { configurable: true, value: high });
  };
  const run = (milliseconds: number, from = 1000): void => {
    for (let now = from; now < from + milliseconds; now += 16) {
      const due = frames;
      frames = [];
      due.forEach((frame) => frame(now));
    }
  };
  const pointer = (name: string, x: number, y: number, time: number): void => {
    const event = new MouseEvent(name, { bubbles: true, cancelable: true, clientX: x, clientY: y });
    Object.defineProperties(event, { pointerId: { value: 1 }, pointerType: { value: 'touch' }, timeStamp: { value: time } });
    host.querySelector('.ideas-scene__star')?.dispatchEvent(event);
  };
  const place = (): string => (host.querySelector('.ideas-scene__sheet') as HTMLElement).style.transform;

  beforeEach(() => {
    frames = [];
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => frames.push(frame));
    vi.stubGlobal('cancelAnimationFrame', () => {
      frames = [];
    });
    host = document.createElement('div');
    container.append(host);
  });
  afterEach(() => void vi.useRealTimers());

  test('leaves nothing behind', () => {
    const added = [vi.spyOn(window, 'addEventListener'), vi.spyOn(document, 'addEventListener')];
    const removed = [vi.spyOn(window, 'removeEventListener'), vi.spyOn(document, 'removeEventListener')];
    for (const [wide, high] of [[900, 850], [390, 438]]) {
      room(wide, high);
      const scene = createIdeasScene(host, { reducedMotion: false, way: ['ego', 'shadow'], chosen: 'shadow' });
      vi.advanceTimersByTime(400);
      run(300);
      scene.show(['ego', 'shadow', 'projection'], 'projection');
      window.dispatchEvent(new Event('resize'));
      scene.dispose();
      expect(host.childNodes).toHaveLength(0);
      expect(vi.getTimerCount()).toBe(0);
      expect(frames).toHaveLength(0);
      /* nothing wakes up later */
      scene.show([], null);
      scene.setStep(3);
      scene.light('sky');
      scene.setReducedMotion(true);
      expect(host.childNodes).toHaveLength(0);
      expect(vi.getTimerCount()).toBe(0);
      expect(frames).toHaveLength(0);
    }
    added.forEach((spy, index) => expect(removed[index]).toHaveBeenCalledTimes(spy.mock.calls.length));
  });

  test('captures a star before a pull, lets go outside and stops a glide on reduced motion', () => {
    room(390, 438);
    const media = Object.assign(new EventTarget(), { matches: false });
    vi.stubGlobal('matchMedia', () => media);
    const scene = createIdeasScene(host, { reducedMotion: false });
    const start = place();
    const link = one('.ideas-scene__star');
    link.setPointerCapture = vi.fn();
    pointer('pointerdown', 300, 300, 0);
    pointer('pointermove', 298, 300, 10);
    expect(link.setPointerCapture).toHaveBeenCalledWith(1);
    pointer('lostpointercapture', 298, 300, 20);
    pointer('pointermove', 260, 300, 30);
    pointer('pointermove', 100, 300, 40);
    expect(place()).toBe(start);
    scene.light('sky');
    run(200);
    const here = place();
    expect(here).not.toBe(start);
    media.matches = true;
    media.dispatchEvent(new Event('change'));
    run(1200, 1200);
    expect(place()).toBe(here);
    scene.dispose();
  });

  test('a small window is pulled with the finger, and a pull is not a touch on a star', () => {
    room(390, 438);
    const chosen: string[] = [];
    const seen: string[] = [];
    const scene = createIdeasScene(host, { reducedMotion: false, onChoose: (id) => chosen.push(id), onGroup: (id) => seen.push(id) });
    const start = place();
    pointer('pointerdown', 300, 300, 0);
    pointer('pointermove', 303, 301, 10);
    pointer('pointerup', 303, 301, 20);
    pointer('click', 303, 301, 21);
    expect(place()).toBe(start);
    expect(chosen).toHaveLength(1);
    pointer('pointerdown', 300, 300, 1000);
    for (let step = 1; step <= 12; step += 1) pointer('pointermove', 300 - step * 18, 300 - step * 8, 1000 + step * 16);
    pointer('pointerup', 84, 204, 1200);
    pointer('click', 84, 204, 1201);
    expect(chosen).toHaveLength(1);
    const released = place();
    expect(released).not.toBe(start);
    run(1200);
    expect(place()).not.toBe(released);
    expect(seen.length).toBeGreaterThan(0);
    /* the buttons let it glide to a constellation */
    scene.light('sky');
    run(1500, 4000);
    expect(seen[seen.length - 1]).toBe('sky');
    /* and whoever pulls on from there finds all other stars awake, and is told where the sky stands */
    expect(host.querySelectorAll('.is-quiet')).toHaveLength(0);
    scene.light('work');
    run(200, 7000);
    pointer('pointerdown', 100, 100, 8000);
    for (let step = 1; step <= 12; step += 1) pointer('pointermove', 100 + step * 20, 100 + step * 22, 8000 + step * 16);
    pointer('pointerup', 340, 364, 8400);
    run(1200, 9000);
    expect(seen[seen.length - 1]).not.toBe('work');
    scene.dispose();
  });

  test('a small window opens with the sky in motion, unless a finger holds it', () => {
    room(390, 438);
    const seen: string[] = [];
    const scene = createIdeasScene(host, { reducedMotion: false, onGroup: (id) => seen.push(id) });
    const start = place();
    vi.advanceTimersByTime(400);
    run(1500);
    expect(place()).not.toBe(start);
    expect(seen).toEqual(['whole']);
    scene.dispose();
    const second = createIdeasScene(host, { reducedMotion: false });
    pointer('pointerdown', 200, 200, 0);
    vi.advanceTimersByTime(400);
    run(1500);
    expect(place()).toBe(start);
    second.dispose();
    /* with reduced motion it stands in the middle at once */
    const third = createIdeasScene(host, { reducedMotion: true });
    const middle = place();
    expect(middle).not.toBe(start);
    vi.advanceTimersByTime(400);
    expect(place()).toBe(middle);
    third.dispose();
  });

  test('a name in the ring steps aside where the words of an idea lie on it', () => {
    room(412, 476);
    const scene = createIdeasScene(host, { reducedMotion: true, chosen: 'archetype' });
    const hidden = (): (string | undefined)[] => Array.from(host.querySelectorAll<SVGElement>('.ideas-scene__group.is-under'), (node) => node.dataset.group);
    expect(hidden()).toEqual(['person']);
    scene.show([], null);
    expect(hidden()).toEqual([]);
    room(900, 850);
    window.dispatchEvent(new Event('resize'));
    vi.advanceTimersByTime(400);
    for (const { id } of STARS) {
      scene.show([id], id);
      expect(hidden()).toEqual([]);
    }
    scene.dispose();
  });

  test('stands still when somebody wants less motion', () => {
    room(900, 850);
    const scene = createIdeasScene(host, { reducedMotion: true });
    vi.advanceTimersByTime(400);
    expect(frames).toHaveLength(0);
    expect(host.querySelector('.ideas-scene')?.classList.contains('is-still')).toBe(true);
    const planets = (): string[] => Array.from(host.querySelectorAll<HTMLElement>('.ideas-scene__planet'), (node) => node.style.transform);
    const before = planets();
    scene.show(['great-conjunction'], 'great-conjunction');
    expect(frames).toHaveLength(0);
    /* Jupiter and Saturn still meet, without the journey */
    expect(planets()).not.toEqual(before);
    scene.dispose();
  });
});

describe('the terms of a chapter', () => {
  test('find the idea of the same name', () => {
    expect(findIdeaByTerm('God-image')?.id).toBe('god-image');
    expect(findIdeaByTerm('privatio boni')?.id).toBe('privatio-boni');
    expect(findIdeaByTerm('Original Man (Anthropos)')?.id).toBe('original-man');
    expect(findIdeaByTerm('affect')).toBeNull();
    for (const { id, name } of getIdeas()) expect(findIdeaByTerm(name)?.id).toBe(id);
  });

  test('link to it', async () => {
    const content = getAllChapterContent().find(({ id }) => id === 'ch6');
    await act(async () =>
      root.render(
        <MemoryRouter>
          <GuidedChapterPage chapterId="ch6" />
        </MemoryRouter>,
      ),
    );
    const linked = content?.terms.filter(({ term }) => findIdeaByTerm(term)) ?? [];
    expect(linked.length).toBeGreaterThan(1);
    expect(all<HTMLAnchorElement>('.guided__terms dt a').map((link) => [link.textContent, link.getAttribute('href')])).toEqual(
      linked.map(({ term }) => [term, `/atlas#${findIdeaByTerm(term)?.id}`]),
    );
  });
});
