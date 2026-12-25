// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import Shell from '../../src/app/components/Shell';
import createAionScene, { notes } from '../../src/app/guided/scenes/aion/aionScene';
import { BELOW, frameOf } from '../../src/app/guided/scenes/aion/frame';
import { SIGNS, signPlate } from '../../src/app/guided/scenes/aion/signs';
import { goldPlate, wheelPlate } from '../../src/app/guided/scenes/aion/wheel';
import { lineOf } from '../../src/app/guided/scenes/aion/words';
import type { GuidedSceneHandle } from '../../src/app/guided/types';
import HomePage from '../../src/app/pages/HomePage';

const FISHES = 'The age of the Fishes: the two thousand years this book is about.';
const RAM = 'The age of the Ram came before.';
const WATER_BEARER = 'The age of the Water Bearer comes next.';
const OTHER = 'The wheel of the ages turns on.';

/** Rooms that the page gives the picture: phones, a tablet, and the wide layout. */
const ROOMS: readonly (readonly [number, number])[] = [
  [320, 380],
  [344, 470],
  [390, 520],
  [430, 560],
  [820, 850],
  [640, 560],
  [860, 670],
  [907, 848],
  [1200, 1028],
];

let frames: FrameRequestCallback[] = [];
let now = 0;

/** Lets the given number of milliseconds pass, one picture at a time. */
function run(milliseconds: number): void {
  for (let passed = 0; passed < milliseconds; passed += 16) {
    now += 16;
    const due = frames;
    frames = [];
    due.forEach((frame) => frame(now));
  }
}

function setRoom(width: number, height: number): void {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => width });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => height });
}

beforeEach(() => {
  frames = [];
  now = 0;
  setRoom(907, 848);
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => frames.push(frame));
  vi.stubGlobal('cancelAnimationFrame', () => {
    frames = [];
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth;
  delete (HTMLElement.prototype as { clientHeight?: number }).clientHeight;
  document.body.replaceChildren();
});

describe('the twelve signs', () => {
  test('stand on the wheel in the order in which the ages pass', () => {
    expect(SIGNS.map(({ name }) => name)).toEqual([
      'Fishes', 'Water Bearer', 'Goat', 'Archer', 'Scorpion', 'Scales', 'Virgin', 'Lion', 'Crab', 'Twins', 'Bull', 'Ram',
    ]);
  });

  test.each(SIGNS.map(({ name }, index) => [name, index] as const))('%s is a drawing of its own and stays inside its field', (_, index) => {
    const plate = signPlate(index, 0.4, 1);
    expect(plate.cuts.filter(({ ink }) => ink === 'line').length).toBeGreaterThan(25);
    for (const { ink, data } of plate.cuts) {
      const size = ink === 'cover' ? 2 : 3;
      for (let spot = 0; spot < data.length; spot += size) {
        expect(Math.abs(data[spot] / 0.4)).toBeLessThan(208);
        expect(Math.abs(data[spot + 1] / 0.4)).toBeLessThan(118);
      }
    }
  });

  test('only the field at the top is gold', () => {
    const inks = (cuts: readonly { ink: string }[]) => new Set(cuts.map(({ ink }) => ink));
    expect(inks(wheelPlate(0.4, 1).cuts).has('accent')).toBe(false);
    expect(inks(goldPlate(0, 0.4, 1).cuts).has('line')).toBe(false);
    expect(inks(goldPlate(0, 0.4, 1).cuts).has('accent')).toBe(true);
  });

  test('have the right words', () => {
    expect(SIGNS.map((_, index) => lineOf(index))).toEqual([FISHES, WATER_BEARER, ...Array.from({ length: 9 }, () => OTHER), RAM]);
  });
});

describe('the places in the picture', () => {
  test.each(ROOMS)('%i by %i: wheel, buttons and words keep clear of each other', (width, height) => {
    const { cx, cy, radius, corners, wordsX, wordsWidth, step } = frameOf(width, height);
    expect(cx - radius).toBeGreaterThanOrEqual(0);
    expect(cy - radius).toBeGreaterThanOrEqual(0);
    /* the globe reaches a little below the ring */
    expect(cy + radius * 1.02).toBeLessThanOrEqual(corners ? height : height - BELOW + 1);
    expect(cy + step.y).toBeGreaterThanOrEqual(23.9);
    expect(Math.hypot(step.x, step.y)).toBeGreaterThan(radius + 20);
    expect(cx + step.x + 20).toBeLessThanOrEqual(width);
    expect(wordsX + wordsWidth).toBeLessThanOrEqual(width);
    if (corners) {
      expect(wordsX).toBeGreaterThan(cx + step.x + 20);
      expect(Math.hypot(wordsX - cx, cy - 88)).toBeGreaterThan(radius);
    }
  });
});

describe('the scene', () => {
  let host: HTMLDivElement;
  let scene: GuidedSceneHandle | null = null;

  const open = (reducedMotion: boolean): GuidedSceneHandle => {
    host = document.createElement('div');
    document.body.append(host);
    scene = createAionScene(host, { reducedMotion });
    return scene;
  };
  const words = (): string => {
    const line = host.querySelector('.aion-scene__line');
    return `${line?.querySelector('.aion-scene__age')?.textContent}${line?.querySelector('.aion-scene__rest')?.textContent}`;
  };
  const wheel = (): HTMLElement => host.querySelector<HTMLElement>('[role="slider"]') as HTMLElement;
  const angle = (): number => Number(/rotate\((-?[\d.]+)deg\)/.exec(host.querySelector<HTMLElement>('.aion-scene__wheel')?.style.transform ?? '')?.[1]);
  const press = (key: string): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    wheel().dispatchEvent(event);
    return event;
  };
  const point = (type: string, x: number, y: number, time: number, pointerType = 'mouse'): void => {
    const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, buttons: type === 'pointerup' ? 0 : 1 });
    Object.defineProperties(event, { pointerId: { value: 1 }, pointerType: { value: pointerType }, timeStamp: { value: time } });
    wheel().dispatchEvent(event);
  };

  afterEach(() => {
    scene?.dispose();
    scene = null;
  });

  test('opens with the Fishes at the top and says so', () => {
    open(true);
    expect(words()).toBe(FISHES);
    expect(angle()).toBe(0);
    expect(wheel().tabIndex).toBe(0);
    expect(wheel().getAttribute('aria-valuetext')).toBe(FISHES);
    expect(host.querySelector('.aion-scene__caption')?.textContent).toBe("The Mithraic god Aion, after the Roman statue that opens Jung’s book.");
    expect(host.querySelectorAll('.aion-scene__gold.is-on')).toHaveLength(1);
    expect(notes[0].text).toContain('Vatican');
  });

  test('draws every sheet, and keeps the pictures of a breath for the next one', () => {
    class Paper {
      moveTo(): void {}
      lineTo(): void {}
      closePath(): void {}
    }
    const fills = new Map<string, number>();
    const copies = new Map<string, number>();
    const count = (map: Map<string, number>, name: string): void => void map.set(name, (map.get(name) ?? 0) + 1);
    vi.stubGlobal('Path2D', Paper);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function getContext(this: HTMLCanvasElement) {
      const name = this.className.replace('aion-scene__', '');
      return { setTransform: () => {}, clearRect: () => {}, fill: () => count(fills, name), drawImage: () => count(copies, name) } as unknown as RenderingContext;
    } as unknown as HTMLCanvasElement['getContext']);
    open(false);
    run(300);
    for (const name of ['sky', 'ring', 'gold', 'wing', 'body', 'serpent', 'front']) expect(fills.get(name), name).toBeGreaterThan(0);
    run(6400);
    const cut = fills.get('serpent');
    run(6200);
    expect(fills.get('serpent')).toBe(cut);
    expect(copies.get('serpent')).toBeGreaterThan(40);
  });

  test('turns with the arrow keys and always says what stands at the top', () => {
    open(true);
    expect(press('ArrowRight').defaultPrevented).toBe(true);
    expect(words()).toBe(WATER_BEARER);
    press('ArrowRight');
    expect(words()).toBe(OTHER);
    press('Home');
    expect(words()).toBe(FISHES);
    press('ArrowLeft');
    expect(words()).toBe(RAM);
    expect(wheel().getAttribute('aria-valuenow')).toBe('12');
    press('ArrowLeft');
    expect(words()).toBe(OTHER);
    expect(press('Tab').defaultPrevented).toBe(false);
  });

  test('turns with the two buttons', () => {
    open(true);
    const [back, on] = Array.from(host.querySelectorAll<HTMLButtonElement>('button'));
    on.click();
    expect(words()).toBe(WATER_BEARER);
    back.click();
    back.click();
    expect(words()).toBe(RAM);
  });

  test('comes round once after twelve steps', () => {
    const seen = new Set<string | undefined>();
    open(true);
    for (let step = 0; step < 12; step += 1) {
      seen.add(host.querySelector<HTMLElement>('.aion-scene')?.dataset.sign);
      press('ArrowRight');
    }
    expect(seen.size).toBe(12);
    expect(words()).toBe(FISHES);
  });

  test('has weight: it runs past its place, swings back and rests on one sign', () => {
    open(false);
    run(6000);
    expect(angle()).toBeCloseTo(0, 1);
    press('ArrowRight');
    let farthest = 0;
    for (let part = 0; part < 90; part += 1) {
      run(32);
      farthest = Math.min(farthest, angle());
    }
    expect(farthest).toBeLessThan(-31);
    expect(farthest).toBeGreaterThan(-38);
    run(2500);
    expect(angle()).toBeCloseTo(-30, 1);
    expect(words()).toBe(WATER_BEARER);
  });

  test('moves on very slowly by itself, and waits while it has the focus', () => {
    open(false);
    run(30000);
    const moved = angle();
    expect(moved).toBeLessThan(-1.5);
    expect(moved).toBeGreaterThan(-9);
    wheel().focus();
    run(8000);
    const waiting = angle();
    run(4000);
    expect(Math.abs(angle() - waiting)).toBeLessThan(0.05);
  });

  test.each(['mouse', 'touch'])('follows a %s and settles with one sign at the top', (pointerType) => {
    open(false);
    run(6000);
    const box = { left: 0, top: 0, width: 800, height: 800, right: 800, bottom: 800, x: 0, y: 0, toJSON: () => ({}) };
    wheel().getBoundingClientRect = () => box as DOMRect;
    point('pointerdown', 400, 60, 0, pointerType);
    for (let part = 1; part <= 10; part += 1) point('pointermove', 400 + part * 18, 60 + part * 4, part * 40, pointerType);
    expect(angle()).toBeGreaterThan(15);
    point('pointerup', 580, 100, 900, pointerType);
    run(6000);
    expect(angle()).toBeCloseTo(30, 1);
    expect(words()).toBe(RAM);
  });

  test('lets the wheel be held again after capture is lost without a lift', () => {
    open(true);
    point('pointerdown', 400, 60, 0);
    point('lostpointercapture', 400, 60, 30);
    expect(host.querySelector('.is-held')).toBeNull();
    point('pointermove', 520, 60, 40);
    expect(angle()).toBe(0);
    point('pointerdown', 400, 60, 50);
    point('pointermove', 520, 60, 60);
    expect(angle()).not.toBe(0);
  });

  test('a tap on a sign brings it to the top', () => {
    open(false);
    run(6000);
    const box = { left: 0, top: 0, width: 800, height: 800, right: 800, bottom: 800, x: 0, y: 0, toJSON: () => ({}) };
    wheel().getBoundingClientRect = () => box as DOMRect;
    point('pointerdown', 400 + 350 * Math.sin(Math.PI / 6), 400 - 350 * Math.cos(Math.PI / 6), 0);
    point('pointerup', 400 + 350 * Math.sin(Math.PI / 6), 400 - 350 * Math.cos(Math.PI / 6), 60);
    run(6000);
    expect(words()).toBe(WATER_BEARER);
  });

  test('stands still with reduced motion', () => {
    const handle = open(true);
    expect(frames).toHaveLength(0);
    handle.setReducedMotion(false);
    expect(frames).toHaveLength(1);
    handle.setReducedMotion(true);
    run(500);
    expect(frames).toHaveLength(0);
    expect(angle()).toBe(0);
  });

  test('a step turns the wheel to the sign with that number', () => {
    const handle = open(true);
    handle.setStep(11);
    expect(words()).toBe(RAM);
    handle.setStep(1);
    expect(words()).toBe(WATER_BEARER);
  });

  test('dispose leaves nothing behind', () => {
    const watch = vi.spyOn(window, 'addEventListener');
    const leave = vi.spyOn(window, 'removeEventListener');
    const handle = open(false);
    run(200);
    const node = wheel();
    handle.dispose();
    handle.dispose();
    expect(host.childElementCount).toBe(0);
    expect(frames).toHaveLength(0);
    expect(leave.mock.calls.length).toBe(watch.mock.calls.length);
    node.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    handle.setStep(3);
    handle.setReducedMotion(true);
    expect(frames).toHaveLength(0);
    expect(host.childElementCount).toBe(0);
  });
});

describe('the first screen of the home page', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    await act(async () => {
      root.render(createElement(MemoryRouter, { initialEntries: ['/'] }, createElement(Shell, null, createElement(HomePage))));
    });
  });

  test('shows title, sentence and both links before the picture is there', async () => {
    const opening = container.querySelector('.opening');
    expect(opening?.querySelector('h1')?.textContent).toBe('Aion');
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(opening?.textContent).toContain("A living picture book of C. G. Jung’s work on the self and the age of the Fishes.");
    const links = Array.from(opening?.querySelectorAll('a') ?? []).map((link) => [link.textContent, link.getAttribute('href')]);
    expect(links).toEqual([['Start with chapter 1', '/journey/chapter/ch1'], ['All fourteen chapters', '/chapters']]);
    await act(async () => root.unmount());
  });

  test('brings the picture in and takes it away again', async () => {
    await vi.waitFor(() => expect(container.querySelector('.opening__picture .aion-scene')).not.toBeNull());
    expect(container.querySelector('.opening__picture')?.getAttribute('data-state')).toBe('ready');
    await act(async () => root.unmount());
    expect(document.querySelector('.aion-scene')).toBeNull();
  });

});
