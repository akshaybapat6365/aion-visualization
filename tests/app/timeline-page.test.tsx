// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { getChapterById } from '../../src/app/data/aionData';
import { getChapterContent } from '../../src/app/data/chapterContent';
import { THINGS, farHills, ground } from '../../src/app/guided/scenes/timeline/land';
import { Shelf } from '../../src/app/guided/scenes/timeline/shelf';
import { Sky } from '../../src/app/guided/scenes/timeline/sky';
import createTimeline from '../../src/app/guided/scenes/timeline/timelineScene';
import { Burin } from '../../src/app/guided/scenes/timeline/tools';
import { CENTURIES, EVENTS, FIELD, JOINT, LAST, PLACES, centuryOf, nearestEvent, shareOf, xOf, yearAt, yearName, yearOfShare } from '../../src/app/guided/scenes/timeline/years';
import TimelinePage from '../../src/app/pages/TimelinePage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const indexOf = (id: string): number => EVENTS.findIndex((event) => event.id === id);
let container: HTMLDivElement;

beforeEach(() => {
  container = document.createElement('div');
  document.body.append(container);
  window.scrollBy = () => {};
  window.scrollTo = () => {};
});

afterEach(() => {
  container.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('the years', () => {
  test('stand in order, and each has its own place on the strip', () => {
    expect(EVENTS).toHaveLength(46);
    expect(PLACES[0]).toBe(0);
    for (let index = 1; index < PLACES.length; index += 1) expect(PLACES[index]).toBeGreaterThan(PLACES[index - 1]);
    for (const [index, event] of EVENTS.entries()) {
      expect(yearName(yearAt(PLACES[index]))).toBe(event.year < 0 ? `${-event.year} B.C.` : event.year < 1000 ? `A.D. ${event.year}` : String(event.year));
      expect(nearestEvent(PLACES[index] + 4)).toBe(index);
    }
  });

  test('know no year 0', () => {
    expect(xOf(1) - xOf(-1)).toBe(xOf(2) - xOf(1));
    expect(yearName(0)).toBe('1 B.C.');
  });

  test('lie ten times wider apart from 1875 on', () => {
    expect(xOf(JOINT) - xOf(JOINT - 10)).toBe(FIELD);
    expect(xOf(JOINT + 1) - xOf(JOINT)).toBe(FIELD);
    expect(EVENTS.filter((event) => event.line === 'jung')[0].year).toBe(JOINT);
  });

  test('fill the overview from one end to the other, there and back', () => {
    expect(shareOf(yearAt(0))).toBe(0);
    expect(shareOf(EVENTS[EVENTS.length - 1].year)).toBe(1);
    for (const year of [1, 640, 1500, 1875, 1933]) expect(yearOfShare(shareOf(year))).toBeCloseTo(year, 6);
  });

  test('belong to centuries that are complete and in order', () => {
    expect([-7, 1, 100, 200, 1000, 1110, 1202, 1900, 1901].map(centuryOf)).toEqual([
      '1st century B.C.', '1st century', '1st century', '2nd century', '10th century', '12th century', '13th century', '19th century', '20th century',
    ]);
    expect(CENTURIES.flatMap(({ events }) => events.map(({ index }) => index))).toEqual(EVENTS.map((_, index) => index));
    expect(new Set(CENTURIES.map(({ name }) => name)).size).toBe(CENTURIES.length);
  });

  test('lead to a step that is there', () => {
    for (const event of EVENTS) {
      const chapter = `ch${event.chapter}`;
      expect(getChapterById(chapter), event.id).not.toBeNull();
      expect(getChapterContent(chapter)?.steps[event.step - 1]?.heading, event.id).toBeTruthy();
      expect(event.paragraphs.length, event.id).toBeGreaterThan(0);
    }
  });
});

describe('the picture', () => {
  const sound = (b: Burin, name: string): void => {
    expect(b.plate.cuts.length, name).toBeGreaterThan(0);
    expect(b.plate.cuts.every(({ data }) => data.every(Number.isFinite)), name).toBe(true);
  };

  test.each([0.68, 1])('is drawn without a gap at size %s', (k) => {
    for (const thing of THINGS) {
      const b = new Burin(k, 1);
      thing.draw(b);
      sound(b, thing.id);
    }
    for (const index of [-2, 0, 9, 20]) {
      const b = new Burin(k, 1);
      ground(b, index);
      farHills(b, index);
      sound(b, `tile ${index}`);
    }
  });

  test('gives every heavy event something of its own under the needle', () => {
    expect(new Set(THINGS.map((thing) => thing.id)).size).toBe(THINGS.length);
    for (const [index, event] of EVENTS.entries()) {
      /* the first fish itself is the picture of this one */
      if (event.weight < 3 || event.id === 'first-fish') continue;
      const thing = THINGS.find((entry) => entry.event === index);
      expect(thing, event.id).toBeDefined();
      expect(Math.abs((thing?.x ?? Infinity) - PLACES[index]), event.id).toBeLessThan(40);
    }
  });

  test('ties the two fishes together: the path of the sun has no jump', () => {
    const sky = new Sky(new Shelf(1), 0.9, 1440, 1);
    for (let year = 1; year < 1961; year += 1) expect(Math.abs(sky.path(year + 1) - sky.path(year)), String(year)).toBeLessThan(3);
    /* the cord hangs lower in the middle of each half than at its knot */
    expect(sky.path(760)).toBeGreaterThan(sky.path(1000) + 20);
    expect(sky.path(1300)).toBeGreaterThan(sky.path(1000) + 20);
  });
});

/** Gives the strip a size, which jsdom does not know, and lets it scroll at once. */
function layOut(wide = 1200, high = 460): void {
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(wide);
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(high);
  vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockImplementation(function (this: Element) {
    return Number.parseFloat((this.firstElementChild as HTMLElement | null)?.style.width ?? '') || wide;
  });
  vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function (this: HTMLElement) {
    return Number.parseFloat(this.style.left) || 0;
  });
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return Number.parseFloat(this.style.width) || 0;
  });
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduce'), addEventListener() {}, removeEventListener() {} }));
  Element.prototype.scrollTo = function (this: Element, place?: ScrollToOptions | number) {
    this.scrollLeft = typeof place === 'object' ? (place.left ?? 0) : 0;
    this.dispatchEvent(new Event('scroll'));
  } as typeof Element.prototype.scrollTo;
}

/** A canvas that takes every command and counts what is painted. */
function paper(): { painted: string[] } {
  const painted: string[] = [];
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (target, name: string) => target[name] ?? (name === 'measureText' ? (text: string) => ({ width: text.length * 7 }) : (...args: unknown[]) => void painted.push(name === 'fillText' ? String(args[0]) : name)),
    set: (target, name: string, value) => {
      target[name] = value;
      return true;
    },
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never);
  vi.stubGlobal('Path2D', class { moveTo() {} lineTo() {} closePath() {} });
  return { painted };
}

describe('the strip', () => {
  const build = (step = 0) => {
    const heard: [number, boolean][] = [];
    const scene = createTimeline(container, { reducedMotion: true, initialStep: step, onStep: (index, atRest) => heard.push([index, atRest]) });
    const strip = container.querySelector('.years__strip') as HTMLElement;
    const guide = container.querySelector('[role="slider"]') as HTMLElement;
    const marks = Array.from(container.querySelectorAll<HTMLButtonElement>('.years__mark'));
    return { scene, strip, guide, marks, heard };
  };
  const press = (node: Element, key: string): void => void node.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

  test('works without a canvas: every event is a button with its date and title', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const { scene, marks, guide, heard } = build(3);
    expect(marks.map((mark) => mark.getAttribute('aria-label'))).toEqual(EVENTS.map((event) => `${event.date}: ${event.title}`));
    /* one stop for the Tab key, not 46 */
    expect(marks.filter((mark) => mark.tabIndex === 0)).toEqual([marks[3]]);
    marks[20].click();
    expect(heard).toEqual([[20, false]]);
    expect(marks[20].getAttribute('aria-current')).toBe('true');
    expect(guide.getAttribute('aria-valuetext')).toBe('before 1202: Joachim announces the Holy Ghost');
    scene.dispose();
    expect(container.childElementCount).toBe(0);
  });

  test.each([320, 363, 468, 640])('gives every event a place of 40 pixels in a strip %i high, and no two of them share one', (high) => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    layOut(390, high);
    const { scene, strip, marks } = build();
    const k = (Number.parseFloat((strip.firstElementChild as HTMLElement).style.width) - 390) / LAST;
    const places = marks.map(({ style, parentElement }, index) => {
      const [left, top, wide, tall] = [style.left, style.top, style.width, style.height].map((value) => Number.parseFloat(value));
      const x0 = Number.parseFloat(parentElement!.style.left) + left;
      return { name: EVENTS[index].title, own: 195 + PLACES[index] * k, x0, x1: x0 + wide, y0: top, y1: top + tall };
    });
    places.forEach(({ name, own, x0, x1, y0, y1 }, index) => {
      expect(Math.min(x1 - x0, y1 - y0), name).toBeGreaterThanOrEqual(39.99);
      expect(own - x0, name).toBeGreaterThanOrEqual(0);
      expect(x1 - own, name).toBeGreaterThanOrEqual(0);
      expect(y1, name).toBeLessThanOrEqual(high + 0.01);
      for (const other of places.slice(index + 1)) {
        const shared = Math.min(x1, other.x1) - Math.max(x0, other.x0) > 0.01 && Math.min(y1, other.y1) - Math.max(y0, other.y0) > 0.01;
        expect(shared, `${name} and ${other.name}`).toBe(false);
      }
    });
    scene.dispose();
  });

  test('brings an event under the needle and says when it rests', () => {
    vi.useFakeTimers();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    layOut();
    const { scene, strip, heard } = build();
    expect(strip.scrollLeft).toBe(0);
    scene.setStep(20);
    const long = Number.parseFloat((strip.firstElementChild as HTMLElement).style.width) - 1200;
    expect(strip.scrollLeft).toBeCloseTo((PLACES[20] / PLACES[45]) * long, 3);
    expect(heard).toEqual([[20, false]]);
    expect(container.classList.contains('is-moving')).toBe(true);
    vi.advanceTimersByTime(400);
    expect(heard[heard.length - 1]).toEqual([20, true]);
    expect(container.classList.contains('is-moving')).toBe(false);
    scene.dispose();
  });

  test('comes to rest at an event when it is left between two', () => {
    vi.useFakeTimers();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    layOut();
    const { scene, strip, heard } = build();
    const k = (Number.parseFloat((strip.firstElementChild as HTMLElement).style.width) - 1200) / PLACES[45];
    strip.scrollLeft = (PLACES[12] + 60) * k;
    strip.dispatchEvent(new Event('scroll'));
    expect(heard[heard.length - 1]).toEqual([12, false]);
    vi.advanceTimersByTime(1500);
    expect(strip.scrollLeft).toBeCloseTo(PLACES[12] * k, 3);
    expect(heard[heard.length - 1]).toEqual([12, true]);
    scene.dispose();
  });

  test('goes from event to event with the arrow keys, on the marks and on the overview', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const { scene, marks, guide, heard } = build(5);
    marks[5].focus();
    press(marks[5], 'ArrowRight');
    expect(document.activeElement).toBe(marks[6]);
    press(marks[6], 'End');
    expect(document.activeElement).toBe(marks[45]);
    heard.length = 0;
    press(guide, 'Home');
    press(guide, 'ArrowRight');
    press(guide, 'PageUp');
    press(guide, 'ArrowLeft');
    press(guide, 'End');
    expect(heard.map(([index]) => index)).toEqual([0, 1, 6, 5, 45]);
    scene.dispose();
  });

  test('goes one event on for a notch of the wheel, and leaves the wheel to the page at both ends', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    layOut();
    const { scene, strip, heard } = build();
    const turn = (deltaY: number): boolean => {
      const event = new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true });
      Object.defineProperty(event, 'wheelDeltaY', { value: -1.2 * deltaY });
      return !strip.dispatchEvent(event);
    };
    expect(turn(-100)).toBe(false);
    expect(turn(100)).toBe(true);
    expect(turn(100)).toBe(true);
    expect(heard[heard.length - 1][0]).toBe(2);
    expect(turn(-100)).toBe(true);
    expect(heard[heard.length - 1][0]).toBe(1);
    scene.setStep(45);
    expect(turn(100)).toBe(false);
    scene.dispose();
  });

  test('leaves a finger to the browser, so that the page still scrolls under it', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const { scene, strip, guide } = build();
    for (const node of [strip, strip.querySelector('canvas') as HTMLElement, strip.querySelector('.years__mark') as HTMLElement, guide]) {
      for (const type of ['touchstart', 'touchmove', 'touchend', 'pointerdown', 'pointermove', 'pointercancel']) {
        const event = new Event(type, { bubbles: true, cancelable: true });
        Object.defineProperty(event, 'pointerType', { value: 'touch' });
        node.dispatchEvent(event);
        expect(event.defaultPrevented, `${node.className} ${type}`).toBe(false);
      }
    }
    /* sideways the overview follows the finger, up and down belongs to the page */
    const rules = readFileSync('src/app/guided/scenes/timeline/timeline.css', 'utf8').match(/touch-action: [^;]+/g);
    expect(rules).toEqual(['touch-action: pan-y']);
    scene.dispose();
  });

  test('lets go of the strip and overview even if a lift went missing', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    layOut();
    const { scene, strip, guide } = build();
    for (const node of [strip, guide]) {
      const point = (type: string, clientX: number, buttons: number) => node.dispatchEvent(
        Object.assign(new MouseEvent(type, { bubbles: true, clientX, buttons }), { pointerId: 1, pointerType: 'mouse' }),
      );
      node.setPointerCapture = vi.fn();
      point('pointerdown', 400, 1);
      point('pointermove', 398, 1);
      expect(node.setPointerCapture).toHaveBeenCalledWith(1);
      point('pointermove', 120, 0);
      expect(strip.scrollLeft).toBe(0);
      expect(strip.matches('.is-led, .is-pulled')).toBe(false);
    }
    scene.dispose();
  });

  test('jumps to the century that is touched on the overview', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const { scene, guide, heard } = build();
    vi.spyOn(guide, 'getBoundingClientRect').mockReturnValue({ left: 0, width: 636 } as DOMRect);
    for (const type of ['pointerdown', 'pointerup']) {
      const event = new MouseEvent(type, { bubbles: true, clientX: 18 + 600 * shareOf(1202), button: 0 });
      Object.defineProperty(event, 'pointerId', { value: 1 });
      guide.dispatchEvent(event);
    }
    expect(heard[heard.length - 1][0]).toBe(indexOf('joachim'));
    scene.dispose();
  });

  test('paints the year, both fishes, the scale and the life of Jung, and lets go of its canvases', () => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'setTimeout', 'clearTimeout', 'performance'] });
    layOut();
    const { painted } = paper();
    const { scene } = build(indexOf('proof'));
    vi.advanceTimersByTime(300);
    expect(painted).toContain('1895');
    expect(painted).toContain('Second Fish');
    expect(painted).toContain('Life of C. G. Jung');
    expect(painted).toContain('drawImage');
    scene.setStep(indexOf('born'));
    vi.advanceTimersByTime(300);
    expect(painted).toContain('each field ten years');
    expect(painted).toContain('each field one year');
    const canvases = Array.from(container.querySelectorAll('canvas'));
    scene.dispose();
    expect(canvases.map((canvas) => canvas.width)).toEqual([0, 0]);
    painted.length = 0;
    vi.advanceTimersByTime(3000);
    expect(painted).toEqual([]);
  });
});

describe('the page', { timeout: 20000 }, () => {
  let root: Root;
  const show = async (): Promise<void> => {
    root = createRoot(container);
    await act(async () => root.render(<MemoryRouter><TimelinePage /></MemoryRouter>));
    await act(async () => {
      await vi.waitFor(() => expect(container.querySelector('.years__strip')).not.toBeNull(), { timeout: 12000 });
    });
  };
  const text = (selector: string): string | null | undefined => container.querySelector(selector)?.textContent;

  beforeEach(() => void vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null));
  afterEach(async () => act(async () => root.unmount()));

  test('shows the event under the needle and goes on to the next', async () => {
    await show();
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(text('.years-event h2')).toBe(EVENTS[0].title);
    expect(text('.years-event__date')).toBe(EVENTS[0].date);
    const [earlier, later] = Array.from(container.querySelectorAll<HTMLButtonElement>('.years-event .round-button'));
    expect(earlier.getAttribute('aria-disabled')).toBe('true');
    await act(async () => later.click());
    expect(text('.years-event h2')).toBe(EVENTS[1].title);
    expect(text('.years-event__words')).toContain(EVENTS[1].why);
    await act(async () => container.querySelectorAll<HTMLButtonElement>('.years__mark')[8].click());
    expect(text('.years-event h2')).toBe(EVENTS[8].title);
  });

  test('comes back to the event that was left', async () => {
    await show();
    expect(text('.years-event h2')).toBe(EVENTS[8].title);
    expect(container.querySelector('.years__mark[tabindex="0"]')?.getAttribute('aria-label')).toContain(EVENTS[8].title);
  });

  test('lists every event in words, under its century, and marks general knowledge', async () => {
    await show();
    expect(Array.from(container.querySelectorAll('.years-list__century h3'), (node) => node.textContent)).toEqual(CENTURIES.map(({ name }) => name));
    const entries = Array.from(container.querySelectorAll('.years-list li'));
    expect(entries).toHaveLength(EVENTS.length);
    entries.forEach((entry, index) => {
      const event = EVENTS[index];
      for (const words of [event.date, event.title, event.what, event.why]) expect(entry.textContent).toContain(words);
      expect(entry.textContent?.includes('general knowledge')).toBe(event.general);
      const link = entry.querySelector('a')?.getAttribute('href');
      expect(link).toBe(`/journey/chapter/ch${event.chapter}#step-${event.step}`);
    });
  });
});
