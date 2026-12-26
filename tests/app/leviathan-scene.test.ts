// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { getChapterContent } from '../../src/app/data/chapterContent';
import { GOLD, MIN_LABEL_SIZE, estimateTextWidth } from '../../src/app/guided/sceneKit';
import { drawHind } from '../../src/app/guided/scenes/leviathan/creatures';
import { Plate } from '../../src/app/guided/scenes/leviathan/engrave';
import createLeviathanScene, { notes, wadeOf } from '../../src/app/guided/scenes/leviathan/leviathanScene';
import type { GuidedSceneHandle } from '../../src/app/guided/types';
import { quotedWords } from './quotedWords';

const STEP_COUNT = 6;

/** Words that must stand in the wide picture of each step. */
const STEP_LABELS: readonly (readonly string[])[] = [
  ['Ugarit: Baal Bible: Yahweh', 'the fight', 'Ugarit: Ltn Bible: Leviathan one serpent, seven heads'],
  ['Leviathan cold, the deep sea', 'Behemoth warm, the mountains', 'the fight', 'his shadow', 'the god'],
  ['fish', 'four-footed animal', 'man from the sea', 'the missing part: the human element', 'Leviathan', 'Behemoth'],
  ['sacred in the pools of Atargatis, worshipped in some towns', 'unclean for the priests, hated', 'in the place of the soul'],
  ['Osiris like Yahweh', 'Set, night', 'Heru-ur, day', 'ladder', 'the sky, a plate on four pillars', 'like Behemoth and Leviathan'],
  ['the north: the Pole', 'seat of the highest gods', 'home of evil', 'Qazvini: a fish around the Pole', 'alchemy: the love of God in hell-fire'],
];

/** Chart sizes that the page gives the picture: phones upright and on their side, tablets, and the wide layout. */
const CHART_SIZES: readonly (readonly [number, number])[] = [
  [320, 210], [320, 224], [344, 241], [360, 230], [375, 221], [390, 230], [390, 273], [414, 290], [430, 301], [494, 326],
  [560, 370], [600, 372], [600, 396], [640, 272], [700, 320], [768, 400], [772, 472], [820, 508], [868, 598], [900, 544], [1000, 560], [1024, 400],
  [331, 189], [346, 184], [419, 184], [443, 188], [443, 238], /* phones on their side */
];

/* ---------- a canvas that only checks what is drawn on it ---------- */

let drawn = 0;
let broken: string[] = [];

function check(name: string, values: unknown[]): void {
  drawn += 1;
  if (values.some((value) => typeof value === 'number' && !Number.isFinite(value))) broken.push(`${name}(${values.join(', ')})`);
}

class FakePath {
  moveTo(...values: number[]): void {
    check('moveTo', values);
  }
  lineTo(...values: number[]): void {
    check('lineTo', values);
  }
  closePath(): void {}
  addPath(): void {}
}

function fakeContext(): CanvasRenderingContext2D {
  const settings: Record<string, unknown> = {};
  return new Proxy(settings, {
    get: (target, name: string) => target[name] ?? ((...values: unknown[]) => check(name, values)),
    set: (target, name: string, value: unknown) => {
      check(name, [value]);
      target[name] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
}

function setChartSize(width: number, height: number): void {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => width });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => height });
}

/* ---------- reading the picture ---------- */

interface LabelBox {
  key: string;
  text: string;
  size: number;
  color: string;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

function isShown(element: Element): boolean {
  for (let node: Element | null = element; node; node = node.parentElement) {
    if (node.getAttribute('display') === 'none') return false;
  }
  return true;
}

function labelBoxes(host: Element): LabelBox[] {
  return Array.from(host.querySelectorAll('svg text'))
    .filter(isShown)
    .map((label) => {
      const text = label.textContent ?? '';
      const size = Number(label.getAttribute('font-size'));
      const width = estimateTextWidth(text, size, Number(label.getAttribute('font-weight') ?? 500));
      const x = Number(label.getAttribute('x'));
      const y = Number(label.getAttribute('y'));
      const anchor = label.getAttribute('text-anchor');
      const x0 = anchor === 'end' ? x - width : anchor === 'middle' ? x - width / 2 : x;
      return { key: label.getAttribute('data-label') ?? text, text, size, color: label.getAttribute('fill') ?? '', x0, x1: x0 + width, y0: y - size * 0.82, y1: y + size * 0.24 };
    });
}

const words = (host: Element): string => labelBoxes(host).map((box) => box.text).join(' ');
const boxOf = (host: Element, key: string): LabelBox | undefined => labelBoxes(host).find((box) => box.key === key);

describe('the picture of chapter 9', () => {
  let host: HTMLDivElement;
  let scene: GuidedSceneHandle | null = null;

  beforeEach(() => {
    drawn = 0;
    broken = [];
    vi.stubGlobal('Path2D', FakePath);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() => fakeContext()) as never);
    host = document.createElement('div');
    document.body.append(host);
    setChartSize(868, 598);
  });

  afterEach(() => {
    scene?.dispose();
    scene = null;
    host.remove();
    delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth;
    delete (HTMLElement.prototype as { clientHeight?: number }).clientHeight;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const open = (step = 0, reducedMotion = true): GuidedSceneHandle => {
    scene = createLeviathanScene(host, { reducedMotion, initialStep: step });
    return scene;
  };
  const slider = (): HTMLInputElement => host.querySelector('input[type="range"]') as HTMLInputElement;
  const readout = (): string => host.querySelector('.leviathan__readout')?.textContent ?? '';
  const slide = (value: number): void => {
    slider().value = String(value);
    slider().dispatchEvent(new Event('input', { bubbles: true }));
  };
  const press = (key: string): void => {
    slider().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  };
  const point = (type: string, x: number, id = 1): void => {
    const event = new MouseEvent(type, { clientX: x, clientY: 300, bubbles: true });
    Object.defineProperty(event, 'pointerId', { value: id });
    host.querySelector('svg')?.dispatchEvent(event);
  };

  test('is drawn', () => {
    open();
    expect(host.querySelector('svg')?.getAttribute('role')).toBe('img');
    expect(drawn).toBeGreaterThan(5000);
  });

  test('shows the labels of every step and describes the step in words', () => {
    const page = open();
    const told = new Set<string>();
    STEP_LABELS.forEach((labels, step) => {
      page.setStep(step);
      for (const label of labels) expect(words(host), `step ${step + 1}`).toContain(label);
      const summary = host.querySelector('svg')?.getAttribute('aria-label') ?? '';
      expect(summary.length, `step ${step + 1}`).toBeGreaterThan(80);
      told.add(summary);
      expect(readout().trim().length, `step ${step + 1}`).toBeGreaterThan(20);
    });
    expect(told.size).toBe(STEP_COUNT);
  });

  test.each([344, 390, 820, 868])('names both traditions and compares the two pairs together at %i px', (width) => {
    setChartSize(width, Math.round(width * 0.7));
    const page = open();
    expect(boxOf(host, 'god')?.text).toBe('Ugarit: Baal');
    expect(boxOf(host, 'god-2')?.text).toBe('Bible: Yahweh');
    expect(boxOf(host, 'serpent')?.text).toBe('Ugarit: Ltn');
    expect(boxOf(host, 'serpent-2')?.text).toBe('Bible: Leviathan');
    page.setStep(4);
    const comparisons = labelBoxes(host).filter((label) => label.text.startsWith('like '));
    expect(comparisons.map((label) => label.text)).toEqual(['like Yahweh', 'like Behemoth and Leviathan']);
    const [osiris, pair] = comparisons;
    expect(pair.color).toBe(osiris.color);
    expect(pair.size).toBe(osiris.size);
    expect((pair.x0 + pair.x1) / 2).toBeCloseTo(width / 2);
    expect(host.querySelector('svg')?.getAttribute('aria-label')).toContain('They belong to Osiris');
  });

  test.each([344, 390, 820, 868])('keeps a shadow on each side and names the north at the Pole at %i px', (width) => {
    setChartSize(width, Math.round(width * 0.7));
    const page = open(1);
    const shadows = labelBoxes(host).filter((box) => box.text === 'his shadow');
    expect(shadows).toHaveLength(2);
    expect(shadows[0].x1).toBeLessThan(width / 2);
    expect(shadows[1].x0).toBeGreaterThan(width / 2);
    page.setStep(5);
    const pole = labelBoxes(host).filter((box) => box.key.startsWith('pole'));
    expect(pole.map((box) => box.text).join(' ')).toBe('the north: the Pole');
    expect(pole.every((box) => box.color === GOLD && box.x0 < width / 2 && box.x1 > width / 2)).toBe(true);
    expect(boxOf(host, 'north')).toBeUndefined();
  });

  test('draws every label that the text of the page quotes', () => {
    const page = open();
    const plain = (text: string): string => text.toLowerCase().replace(/[^a-z]+/g, ' ').trim();
    getChapterContent('ch9')?.steps.forEach((step, index) => {
      page.setStep(index);
      const quoted = quotedWords(step.picture);
      expect(quoted.length, `step ${index + 1}`).toBeGreaterThan(0);
      for (const label of quoted) expect(plain(words(host)), `step ${index + 1}: ${label}`).toContain(plain(label));
    });
  });

  test.each(CHART_SIZES)('keeps labels readable, inside the frame and apart at %i x %i', (width, height) => {
    setChartSize(width, height);
    const page = open();
    const problems: string[] = [];
    for (let step = 0; step < STEP_COUNT; step += 1) {
      page.setStep(step);
      for (const value of [0, 25, 50, 75, 100]) {
        slide(value);
        const boxes = labelBoxes(host);
        const where = `step ${step + 1} at ${value}`;
        expect(boxes.length, where).toBeGreaterThan(1);
        boxes.forEach((a, first) => {
          if (a.size < MIN_LABEL_SIZE) problems.push(`${where}: "${a.text}" is set in ${a.size} px`);
          if (a.x0 < 2 || a.x1 > width - 2 || a.y0 < 1 || a.y1 > height - 1) problems.push(`${where}: "${a.text}" leaves the frame`);
          for (const b of boxes.slice(first + 1)) {
            if (a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1) problems.push(`${where}: "${a.text}" meets "${b.text}"`);
          }
        });
      }
    }
    expect(problems).toEqual([]);
  });

  test('sets the animal of the third step on four legs, the far two a little apart and in a thinner line', () => {
    const paths = new Map<unknown, [number, number][]>();
    class Trace extends FakePath {
      lineTo(x: number, y: number): void {
        paths.set(this, [...(paths.get(this) ?? []), [x, y]]);
      }
    }
    vi.stubGlobal('Path2D', Trace);
    const contours = vi.spyOn(Plate.prototype, 'contour');
    drawHind(new Plate(1), [0, 0], 1, true, 0.12);
    /* where each outline stands on the ground, behind and in front */
    const feet = contours.mock.calls.flatMap(([path, thin = 0, , tone = 1]) =>
      [-1, 1].flatMap((side) => {
        const xs = (paths.get(path) ?? []).filter(([x, y]) => y > -3 && x * side > 0).map(([x]) => x);
        return xs.length ? [{ x: (Math.min(...xs) + Math.max(...xs)) / 2, thin, tone }] : [];
      }));
    const near = feet.filter(({ tone }) => tone === 1);
    const far = feet.filter(({ tone }) => tone === 2);
    expect([near.length, far.length]).toEqual([2, 2]);
    far.forEach(({ x, thin }, index) => {
      expect(Math.abs(x - near[index].x)).toBeGreaterThan(9);
      expect(Math.abs(x - near[index].x)).toBeLessThan(20);
      expect(thin).toBeLessThan(near[index].thin);
    });
  });

  test('keeps the name of the animal off its hooves on phones', () => {
    for (const [width, height] of CHART_SIZES.filter(([w]) => w < 560)) {
      setChartSize(width, height);
      const page = open(2);
      const scale = Math.max(height / 690, width / 1500);
      const hooves = height / 2 + (wadeOf(height, scale, true) - 345) * scale;
      expect(boxOf(host, 'animal')?.y0, `${width} x ${height}`).toBeGreaterThan(hooves);
      page.dispose();
    }
  });

  test('never draws a line to a place that does not exist', () => {
    const page = open();
    for (let step = 0; step < STEP_COUNT; step += 1) {
      page.setStep(step);
      for (const value of [0, 12, 37, 50, 63, 88, 100]) slide(value);
    }
    expect(broken).toEqual([]);
  });

  test('pulls the serpent apart: the fight leaves the god and settles between two beasts', () => {
    open(1);
    slide(0);
    expect(readout()).toContain('still goes up to the god');
    expect(words(host)).not.toContain('Behemoth');
    expect(words(host)).toContain('pull it apart');
    const before = boxOf(host, 'fight') as LabelBox;

    slide(60);
    expect(readout()).toContain('lets go of the god');

    slide(100);
    expect(readout()).toContain('Two beasts');
    expect(words(host)).toContain('Leviathan');
    expect(words(host)).toContain('Behemoth');
    expect(words(host)).toContain('his shadow');
    expect(words(host)).not.toContain('pull it apart');
    const after = boxOf(host, 'fight') as LabelBox;
    const fish = boxOf(host, 'leviathan') as LabelBox;
    const bull = boxOf(host, 'behemoth') as LabelBox;
    expect(after.y0).toBeGreaterThan(before.y0 + 100);
    expect(after.x0).toBeGreaterThan(fish.x0);
    expect(after.x1).toBeLessThan(bull.x1);
  });

  test('captures before four pixels and keeps the first finger through a second lift', () => {
    open(1);
    slide(0);
    const svg = host.querySelector('svg')!;
    svg.setPointerCapture = vi.fn();
    point('pointerdown', 470);
    point('pointermove', 472);
    expect(svg.setPointerCapture).toHaveBeenCalledWith(1);
    point('lostpointercapture', 472);
    point('pointerdown', 470, 2);
    point('pointerup', 470, 3);
    point('pointermove', 620, 2);
    point('pointerup', 620, 2);
    expect(slider().value).toBe('100');
  });

  test('a fresh pull works from the middle even when the halves already stand apart', () => {
    open(1);
    expect(slider().value).toBe('100');
    point('pointerdown', 417);
    point('pointermove', 617);
    expect(Number(slider().value)).toBeLessThan(20);
    point('pointerup', 617);
    expect(readout()).toContain('Still one');
  });

  test('answers to a finger that pulls to either side, and lets go again', () => {
    for (const way of [-1, 1]) {
      open(1);
      slide(0);
      expect(host.querySelectorAll('[data-handle="serpent"]')).toHaveLength(2);
      const from = 417 + way * 60;
      point('pointerdown', from);
      point('pointermove', from + way * 40);
      expect(Number(slider().value)).toBeGreaterThan(10);
      expect(readout()).toContain('Still one');
      point('pointerup', from + way * 40);
      expect(Number(slider().value), 'a weak pull springs back').toBeLessThan(10);

      point('pointerdown', from);
      point('pointermove', from + way * 150);
      point('pointerup', from + way * 150);
      expect(Number(slider().value), 'a strong pull tears it apart').toBe(100);
      expect(readout()).toContain('Two beasts');

      point('pointerdown', from + way * 150);
      point('pointermove', from - way * 60);
      expect(Number(slider().value), 'pushed together it is one again').toBeLessThan(30);
      point('pointerup', from - way * 60);
      scene?.dispose();
    }
  });

  test('works with the keyboard and tells what is seen', () => {
    open(1);
    expect(host.querySelector('label')?.getAttribute('for')).toBe(slider().id);
    slide(0);
    for (let count = 0; count < 5; count += 1) press('PageUp');
    expect(slider().value).toBe('100');
    expect(slider().getAttribute('aria-valuetext')).toContain('Two beasts');
    press('ArrowLeft');
    expect(slider().value).toBe('95');
    expect(host.querySelector('[aria-live="polite"]')?.textContent).toBe(readout());
  });

  test('gives every step its own control', () => {
    const page = open();
    const labels = new Set<string>();
    for (let step = 0; step < STEP_COUNT; step += 1) {
      page.setStep(step);
      labels.add(host.querySelector('label')?.textContent ?? '');
      expect(slider().getAttribute('aria-label')?.length).toBeGreaterThan(10);
    }
    expect(labels.size).toBe(STEP_COUNT);

    page.setStep(2);
    slide(0);
    expect(words(host)).toContain('an empty place');
    expect(words(host)).not.toContain('man from the sea');
    slide(100);
    expect(words(host)).toContain('man from the sea');

  });

  test('moves the border in the one fish that is honored and avoided', () => {
    open(3);
    slide(50);
    expect(readout()).toContain('Holy and unclean');
    expect(words(host)).toContain('sacred');
    expect(words(host)).toContain('unclean');
    slide(0);
    expect(readout()).toContain('All holy');
    expect(words(host)).toContain('sacred');
    expect(words(host)).not.toContain('unclean');
    slide(100);
    expect(readout()).toContain('All unclean');
    expect(words(host)).toContain('unclean');
    expect(words(host)).not.toContain('sacred');
  });

  test('stands still and shows the finished step when the visitor asks for reduced motion', () => {
    const frames = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 7);
    const page = open(0);
    page.setStep(1);
    expect(slider().value).toBe('100');
    expect(words(host)).toContain('Behemoth');
    expect((host.querySelector('.leviathan__play') as HTMLButtonElement).hidden).toBe(true);
    page.setReducedMotion(false);
    expect((host.querySelector('.leviathan__play') as HTMLButtonElement).hidden).toBe(false);
    expect(frames).toHaveBeenCalled();
  });

  test('waits for the visitor in the second step when things may move', () => {
    let clock = 0;
    let next: FrameRequestCallback | null = null;
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((run) => {
      next = run;
      return 1;
    });
    const play = (ms: number): void => {
      for (const end = clock + ms; clock < end; clock += 50) next?.(clock);
    };
    const page = open(0, false);
    play(1600);
    expect(words(host)).toContain('one serpent');
    page.setStep(1);
    play(1600);
    expect(Number(slider().value)).toBeLessThan(35);
    expect(words(host)).toContain('pull it apart');

    (host.querySelector('.leviathan__play') as HTMLButtonElement).click();
    play(3200);
    expect(slider().value).toBe('100');
    expect(readout()).toContain('Two beasts');
  });

  test('draws few lines anew while the picture moves, so that a phone can follow', () => {
    setChartSize(390, 273);
    let clock = 0;
    let next: FrameRequestCallback | null = null;
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((run) => {
      next = run;
      return 1;
    });
    const linesPerFrame = (ms: number): number => {
      const before = drawn;
      let frames = 0;
      for (const end = clock + ms; clock < end; clock += 33) {
        next?.(clock);
        frames += 1;
      }
      return (drawn - before) / frames;
    };
    const page = open(0, false);
    expect(linesPerFrame(1300), 'the serpent rises').toBeLessThan(9000);
    page.setStep(1);
    linesPerFrame(1500);
    (host.querySelector('.leviathan__play') as HTMLButtonElement).click();
    expect(linesPerFrame(2200), 'the serpent is torn').toBeLessThan(24000);
    for (let step = 2; step < STEP_COUNT; step += 1) {
      page.setStep(step);
      expect(linesPerFrame(1300), `on the way to step ${step + 1}`).toBeLessThan(9000);
      expect(linesPerFrame(600), `step ${step + 1} at rest`).toBeLessThan(6000);
    }
  });

  test('leaves nothing behind', () => {
    const cancel = vi.spyOn(window, 'cancelAnimationFrame');
    const frames = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 9);
    const removed = vi.spyOn(window, 'removeEventListener');
    const page = open(1, false);
    const input = slider();
    page.dispose();
    page.dispose();
    expect(host.childElementCount).toBe(0);
    expect(cancel).toHaveBeenCalledWith(9);
    expect(removed.mock.calls.map((call) => call[0])).toContain('resize');
    const asked = frames.mock.calls.length;
    const lines = drawn;
    page.setStep(3);
    page.setReducedMotion(true);
    input.value = '80';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    window.dispatchEvent(new Event('resize'));
    expect(frames.mock.calls.length).toBe(asked);
    expect(drawn).toBe(lines);
    expect(host.childElementCount).toBe(0);
  });

  test('says what in the picture is free invention', () => {
    expect(notes.length).toBeGreaterThan(1);
    for (const note of notes) expect(note.text.trim().length).toBeGreaterThan(40);
  });
});
