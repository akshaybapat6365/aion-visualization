// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { getChapterContent } from '../../src/app/data/chapterContent';
import { GOLD, MIN_LABEL_SIZE, SOFT, estimateTextWidth } from '../../src/app/guided/sceneKit';
import { Needles, bedOf, pullAt, rows, scattered, turnBetween } from '../../src/app/guided/scenes/magnet/field';
import type { Pull } from '../../src/app/guided/scenes/magnet/field';
import { inside } from '../../src/app/guided/scenes/magnet/forms';
import createMagnetScene, { notes } from '../../src/app/guided/scenes/magnet/magnetScene';
import { labelsOf } from '../../src/app/guided/scenes/magnet/names';
import { person } from '../../src/app/guided/scenes/magnet/people';
import { EGO, frameOf, stageOf, truthsOf } from '../../src/app/guided/scenes/magnet/stage';
import { horseshoe } from '../../src/app/guided/scenes/magnet/things';

const STEP_COUNT = 6;

/** Chart sizes that the page gives the picture: phones upright and on their side, tablets, and the wide layout. */
const CHART_SIZES: readonly (readonly [number, number])[] = [
  [320, 210],
  [320, 224],
  [344, 210],
  [344, 241],
  [360, 230],
  [375, 221],
  [390, 230],
  [390, 273],
  [414, 290],
  [430, 301],
  [420, 210],
  [440, 250],
  [494, 326],
  [560, 370],
  [600, 320],
  [600, 396],
  [640, 272],
  [700, 320],
  [768, 400],
  [772, 472],
  [792, 544],
  [820, 320],
  [820, 508],
  [868, 600],
  [900, 544],
  [1000, 320],
  [1000, 560],
  [1024, 400],
];

function setChartSize(width: number, height: number) {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => width });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => height });
}

function clearChartSize() {
  delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth;
  delete (HTMLElement.prototype as { clientHeight?: number }).clientHeight;
}

function isShown(element: Element): boolean {
  for (let node: Element | null = element; node; node = node.parentElement) {
    if (node.getAttribute('display') === 'none') return false;
  }
  return true;
}

function shownLabels(host: Element) {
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
      return { key: label.getAttribute('data-label') ?? '', text, size, color: label.getAttribute('fill'), x0, x1: x0 + width, y0: y - size * 0.82, y1: y + size * 0.24 };
    });
}

const words = (host: Element): string => shownLabels(host).map((label) => label.text).join(' ');
const readout = (host: Element): string => host.querySelector('.magnet__readout')?.textContent ?? '';
const part = (host: Element, figure: string, name: string): string => host.querySelector(`[data-figure="${figure}"] [data-part="${name}"]`)?.getAttribute('d') ?? '';
const button = (host: Element, text: string): HTMLButtonElement => Array.from(host.querySelectorAll('button')).find((node) => node.textContent === text) as HTMLButtonElement;

function moveSlider(host: Element, value: number) {
  const slider = host.querySelector('input[type="range"]') as HTMLInputElement;
  slider.value = String(value);
  slider.dispatchEvent(new Event('input', { bubbles: true }));
}

function pointer(target: Element, type: string, x: number, y: number, id = 7) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y });
  Object.defineProperty(event, 'pointerId', { value: id });
  target.dispatchEvent(event);
}

const still = (parts: Partial<Pull>): Pull => ({ unit: 500, links: [], poles: [], ring: { x: 0, y: 0, weight: 0 }, current: 0, time: 0, ...parts });

describe('the picture of chapter 11', () => {
  let host: HTMLDivElement;

  beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    host = document.createElement('div');
    document.body.append(host);
  });

  afterEach(() => {
    host.remove();
    clearChartSize();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  /** The page loads the picture of chapter 11 and tells the visitor what to do with it. */
  test('belongs to a chapter that says what the visitor can do', () => {
    expect(getChapterContent('ch11')?.interaction.prompt).toMatch(/^Drag the magnet/);
    for (const note of notes) expect(note.text.trim().length).toBeGreaterThan(20);
  });

  /* The sizes are shared out over four tests, so that no single test runs long. */
  test.each([0, 1, 2, 3])('names everything in readable type, inside the frame and without collisions (sizes, part %i)', (share) => {
    const problems: string[] = [];
    for (const [width, height] of CHART_SIZES.filter((_, index) => index % 4 === share)) {
      setChartSize(width, height);
      const scene = createMagnetScene(host, { reducedMotion: true });
      const check = (where: string) => {
        const boxes = shownLabels(host);
        expect(boxes.length, where).toBeGreaterThan(1);
        for (const box of boxes) {
          if (box.size < MIN_LABEL_SIZE) problems.push(`${where}: "${box.text}" is set in ${box.size} px`);
          if (box.x0 < 2 || box.x1 > width - 2 || box.y0 < 1 || box.y1 > height - 1) problems.push(`${where}: "${box.text}" leaves the frame`);
        }
        boxes.forEach((a, first) =>
          boxes.slice(first + 1).forEach((b) => {
            if (a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1) problems.push(`${where}: "${a.text}" meets "${b.text}"`);
          }),
        );
      };
      for (let step = 0; step < STEP_COUNT; step += 1) {
        scene.setStep(step);
        check(`${width} x ${height}, step ${step + 1}`);
        if (step === 0) {
          button(host, 'The fish pulls').click();
          check(`${width} x ${height}, step 1, the fish pulls`);
        }
        if (step === 3) {
          moveSlider(host, 0);
          moveSlider(host, 100);
          check(`${width} x ${height}, step 4, both points lit`);
        }
      }
      scene.dispose();
      expect(host.childElementCount).toBe(0);
    }
    expect(problems).toEqual([]);
  });

  test('shows the labels that belong to each step', () => {
    setChartSize(868, 600);
    const scene = createMagnetScene(host, { reducedMotion: true });
    const expected: readonly (readonly string[])[] = [
      ['adept', 'magnet of the wise', 'Echeneis (remora)', 'the adept draws the fish', 'the ship it once held'],
      ['pupil', 'theoria: the doctrine that can be taught', 'prima materia: the starting material also called water, sea, chaos, dragon'],
      ['made or known by the adept', 'solvents', 'theoria', 'hidden in nature', 'soul of the world', 'salt of wisdom', 'projection: he sees his own unknown in the fish'],
      ['veritas: the hidden truth', 'drag the magnet'],
      ['ego: who I am', 'self: what I am', 'causes', 'goals'],
      ['lapis: the philosophers’ stone', 'the self', 'you are its ore', 'theoria: concepts that keep it conscious', 'become one yourself'],
    ];
    expected.forEach((names, step) => {
      scene.setStep(step);
      for (const name of names) expect(words(host), `step ${step + 1}`).toContain(name);
      expect(host.querySelector('svg')?.getAttribute('aria-label')?.length, `step ${step + 1}`).toBeGreaterThan(60);
      expect(readout(host).length, `step ${step + 1}`).toBeGreaterThan(30);
    });
    scene.dispose();
  });

  test('keeps the most important labels on a phone', () => {
    setChartSize(344, 241);
    const scene = createMagnetScene(host, { reducedMotion: true });
    const expected: readonly (readonly string[])[] = [
      ['adept', 'magnet of the wise', 'Echeneis (remora)', 'the adept draws the fish'],
      ['pupil', 'theoria:', 'prima materia: the starting material'],
      ['by the adept', 'in nature', 'salt of wisdom', 'soul of the world', 'projection: his own unknown in the fish'],
      ['hidden truth', 'drag the magnet'],
      ['ego: who I am', 'self: what I am', 'causes', 'goals'],
      ['the stone', 'the self', 'you are its ore', 'theoria holds it', 'become one'],
    ];
    expected.forEach((names, step) => {
      scene.setStep(step);
      for (const name of names) expect(words(host), `step ${step + 1}`).toContain(name);
    });
    scene.dispose();
  });

  test.each([[344, 241], [390, 273], [820, 508], [868, 600]])('groups the names below the fish and distinguishes the white circle at %i px', (width, height) => {
    setChartSize(width, height);
    const scene = createMagnetScene(host, { reducedMotion: true, initialStep: 1 });
    const labels = shownLabels(host);
    const prima = labels.find((label) => label.key === 'prima')!;
    const names = labels.find((label) => label.key === 'prima-2')!;
    expect(prima.text).toBe('prima materia: the starting material');
    expect(prima.color).toBe(GOLD);
    expect(prima.y0).toBeGreaterThan(stageOf(2, frameOf(width, height)).fy);
    expect(names.text).toBe('also called water, sea, chaos, dragon');
    expect(names.color).toBe(SOFT);
    expect(names.y0).toBeGreaterThan(prima.y1);
    expect(names.x0 + names.x1).toBeCloseTo(prima.x0 + prima.x1);
    expect(labels.some(({ text }) => ['water of life', 'sea', 'chaos', 'dragon'].includes(text))).toBe(false);
    scene.setStep(4);
    expect(readout(host)).toContain('The small white circle is his conscious “I.”');
    scene.dispose();
  });

  test('lets the visitor change sides in the first step', () => {
    setChartSize(868, 600);
    const scene = createMagnetScene(host, { reducedMotion: true });
    expect(readout(host)).toContain('The adept pulls.');
    button(host, 'The fish pulls').click();
    expect(readout(host)).toContain('The small fish holds the ship');
    expect(readout(host)).toContain('. ');
    expect(words(host)).toContain('the fish holds the ship');
    expect(words(host)).not.toContain('the adept draws the fish');
    expect(button(host, 'The fish pulls').getAttribute('aria-pressed')).toBe('true');
    button(host, 'The adept pulls').click();
    expect(words(host)).toContain('the adept draws the fish');
    scene.dispose();
  });

  test('lights the same point, with the same needles around it, in the fish and in the adept', () => {
    setChartSize(868, 600);
    const scene = createMagnetScene(host, { reducedMotion: true, initialStep: 3 });
    const slider = host.querySelector('input[type="range"]') as HTMLInputElement;
    expect(isShown(slider)).toBe(true);
    expect(slider.closest('[hidden]')).toBeNull();
    expect(slider.previousElementSibling?.textContent).toBe('Adept');
    expect(slider.nextElementSibling?.textContent).toBe('Fish');
    expect(slider.getAttribute('aria-label')).toContain('adept on the left to the fish on the right');
    expect(slider.value).toBe('58');
    expect(part(host, 'truth-in-the-fish', 'point')).toBe('');
    expect(part(host, 'truth-in-the-adept', 'point')).toBe('');

    moveSlider(host, 100);
    expect(readout(host)).toContain('In the fish');
    expect(slider.getAttribute('aria-valuetext')).toContain('at the fish');
    expect(part(host, 'truth-in-the-fish', 'point')).not.toBe('');
    expect(part(host, 'truth-in-the-adept', 'point')).toBe('');
    expect(shownLabels(host).find((label) => label.key === 'truth-fish')?.color).toBe(GOLD);
    expect(words(host)).not.toContain('like frees like');

    moveSlider(host, 0);
    expect(readout(host)).toContain('One and the same.');
    expect(slider.getAttribute('aria-valuetext')).toContain('at the chest of the adept');
    expect(part(host, 'truth-in-the-adept', 'point')).not.toBe('');
    expect(part(host, 'truth-in-the-adept', 'rays').length).toBeGreaterThan(200);
    expect(part(host, 'truth-in-the-adept', 'rays')).toBe(part(host, 'truth-in-the-fish', 'rays'));
    expect(words(host)).toContain('like frees like');
    expect(part(host, 'thread', 'thread')).not.toBe('');
    scene.dispose();
  });

  test('leads both names to their rings and keeps the chest ring clear of the sleeves', () => {
    for (const [width, height] of CHART_SIZES) {
      const frame = frameOf(width, height);
      const s = stageOf(4, frame);
      const { adept, fish } = truthsOf(frame);
      expect(s.shoulders).toBe(stageOf(5, frame).shoulders);
      const { shape } = person(s.ah, s.turn, s.hold, frame.pen, false, s.shoulders);
      const labels = labelsOf(4, frame, s, { fish: false, adept: false, held: false });
      expect(labels.find(label => label.key === 'truth-adept')?.lead?.to).toEqual(adept);
      expect(labels.find(label => label.key === 'truth-fish')?.lead?.to).toEqual(fish);
      const radius = Math.max(frame.unit * 0.0085, 3.2) * 1.75;
      for (let i = 0; i < 12; i += 1) {
        const x = adept[0] - s.ax + radius * Math.cos(i * Math.PI / 6);
        const y = adept[1] - s.ay + radius * Math.sin(i * Math.PI / 6);
        expect(inside(shape[0], x, y)).toBe(true);
        expect(shape.slice(4).some(sleeve => inside(sleeve, x, y))).toBe(false);
      }
    }
  });

  test('aims the open end down at the inner fish and turns it up to cradle the stone', () => {
    const frame = frameOf(390, 273);
    const s = stageOf(5, frame);
    const { mouth } = horseshoe(s.ms, s.mr, frame.pen);
    expect(s.my).toBeGreaterThan(s.ay - EGO[1] * s.ah);
    expect(mouth[1]).toBeGreaterThan(0);
    expect(s.my + mouth[1]).toBeLessThan(s.fy);
    expect(Math.atan2(mouth[1], mouth[0])).toBeCloseTo(Math.atan2(s.fy - s.my, s.fx - s.mx));
    const last = stageOf(6, frame);
    expect(last.mr).toBeCloseTo(-Math.PI / 2);
    setChartSize(frame.width, frame.height);
    const scene = createMagnetScene(host, { reducedMotion: true, initialStep: 5 });
    expect(host.querySelector('[data-figure="magnet"]')?.getAttribute('color')).toBe(SOFT);
    for (const name of ['tips', 'inner-lip']) expect(part(host, 'magnet', name)).not.toBe('');
    for (const name of ['rough-edge', 'fractures', 'strata', 'grains']) expect(part(host, 'ore', name)).not.toBe('');
    scene.dispose();
  });

  test('follows the finger, a tap and the arrow keys', () => {
    setChartSize(868, 600);
    const scene = createMagnetScene(host, { reducedMotion: true, initialStep: 3 });
    const { fish, adept, rest } = truthsOf(frameOf(868, 600));
    const slider = host.querySelector('input[type="range"]') as HTMLInputElement;
    const svg = host.querySelector('svg') as SVGSVGElement;
    const handle = host.querySelector('[data-handle="magnet"]') as SVGElement;
    const place = () => [Number(handle.getAttribute('cx')), Number(handle.getAttribute('cy'))];
    expect(Math.hypot(place()[0] - rest[0], place()[1] - rest[1])).toBeLessThan(1);

    pointer(handle, 'pointerdown', rest[0], rest[1]);
    const held = place();
    pointer(handle, 'pointerdown', rest[0], rest[1], 8);
    pointer(svg, 'pointermove', fish[0], fish[1], 8);
    pointer(svg, 'pointerup', fish[0], fish[1], 8);
    expect(place()).toEqual(held);
    pointer(svg, 'pointermove', rest[0] + 60, rest[1] + 20);
    expect(Math.hypot(place()[0] - rest[0] - 60, place()[1] - rest[1] - 20)).toBeLessThan(1);
    expect(readout(host)).toContain('The needles follow.');
    pointer(svg, 'pointermove', fish[0], fish[1]);
    expect(readout(host)).toContain('In the fish');
    pointer(svg, 'pointerup', fish[0], fish[1]);
    expect(slider.value).toBe('100');
    pointer(svg, 'pointermove', 40, 560);
    expect(readout(host)).toContain('In the fish');

    pointer(svg, 'pointerdown', adept[0], adept[1]);
    pointer(svg, 'pointerup', adept[0], adept[1]);
    expect(readout(host)).toContain('One and the same.');
    expect(slider.value).toBe('0');

    const press = (key: string) => slider.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    moveSlider(host, 50);
    const middle = place()[0];
    press('ArrowRight');
    expect(place()[0]).toBeGreaterThan(middle);
    expect(slider.value).toBe('55');
    press('ArrowLeft');
    press('ArrowLeft');
    expect(place()[0]).toBeLessThan(middle);
    expect(slider.value).toBe('45');
    for (let step = 0; step < 9; step += 1) press('ArrowLeft');
    expect(slider.getAttribute('aria-valuetext')).toContain('at the chest of the adept');
    for (let step = 0; step < 20; step += 1) press('ArrowRight');
    expect(slider.getAttribute('aria-valuetext')).toContain('at the fish');
    scene.dispose();
  });

  test('says what is to be seen in two lines at most, also on the narrowest phone', () => {
    setChartSize(320, 224);
    const scene = createMagnetScene(host, { reducedMotion: true });
    /* The estimate is generous, so that names keep clear of each other. Set lines are about a tenth shorter. */
    const SET = 0.91;
    /** Lines that the sentence takes in a row of 296 px, the room it has on a screen of 320 px. */
    const lines = (): number => {
      const [title, text] = Array.from(host.querySelectorAll('.magnet__readout > *')).map((node) => node.textContent ?? '');
      let rowEnd = estimateTextWidth(title, 16, 600) * SET + 12;
      let count = 1;
      for (const word of text.split(' ')) {
        const wide = estimateTextWidth(word, 14) * SET;
        if (rowEnd + wide > 296) {
          count += 1;
          rowEnd = 0;
        }
        rowEnd += wide + estimateTextWidth(' ', 14) * SET;
      }
      return count;
    };
    const check = () => expect(lines(), readout(host)).toBeLessThanOrEqual(2);
    for (let step = 0; step < STEP_COUNT; step += 1) {
      scene.setStep(step);
      check();
    }
    scene.setStep(0);
    button(host, 'The fish pulls').click();
    check();
    for (const way of [[50, 0, 50, 100, 50], [100, 50, 0]]) {
      scene.setStep(2);
      scene.setStep(3);
      for (const value of way) {
        moveSlider(host, value);
        check();
      }
    }
    scene.dispose();
  });

  test('the moving magnet stays with the first finger after another touches and leaves the sea', () => {
    vi.useFakeTimers();
    setChartSize(390, 273);
    const scene = createMagnetScene(host, { reducedMotion: false, initialStep: 3 });
    const grip = host.querySelector('[data-handle="magnet"]')!;
    const svg = host.querySelector('svg')!;
    const { rest, fish, adept } = truthsOf(frameOf(390, 273));
    try {
      pointer(grip, 'pointerdown', ...rest);
      pointer(svg, 'pointermove', rest[0] + 10, rest[1] + 5);
      vi.advanceTimersByTime(64);
      pointer(svg, 'pointerdown', ...adept, 8);
      pointer(svg, 'pointerup', ...adept, 8);
      pointer(svg, 'pointermove', ...fish);
      vi.advanceTimersByTime(400);
      expect(readout(host)).toContain('In the fish');
      expect(Number(grip.getAttribute('cx'))).toBeGreaterThan(rest[0]);
      expect(host.querySelector('.is-dragging')).not.toBeNull();
      pointer(svg, 'pointerup', ...fish);
      expect(host.querySelector('.is-dragging')).toBeNull();
    } finally {
      scene.dispose();
      vi.useRealTimers();
    }
  });

  test('keeps the magnet and the lit points when the picture changes its size', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    setChartSize(390, 273);
    const scene = createMagnetScene(host, { reducedMotion: true, initialStep: 3 });
    moveSlider(host, 100);
    setChartSize(844, 400);
    window.dispatchEvent(new Event('resize'));
    const { fish } = truthsOf(frameOf(844, 400));
    const handle = host.querySelector('[data-handle="magnet"]') as SVGElement;
    expect(host.querySelector('svg')?.getAttribute('viewBox')).toBe('0 0 844 400');
    expect(Math.hypot(Number(handle.getAttribute('cx')) - fish[0], Number(handle.getAttribute('cy')) - fish[1])).toBeLessThan(80);
    expect(part(host, 'truth-in-the-fish', 'point')).not.toBe('');
    moveSlider(host, 0);
    expect(readout(host)).toContain('One and the same.');
    scene.dispose();
  });

  test('keeps the magnet still in the steps that have no use for the hand', () => {
    setChartSize(868, 600);
    const scene = createMagnetScene(host, { reducedMotion: true, initialStep: 1 });
    const handle = host.querySelector('[data-handle="magnet"]') as SVGElement;
    expect(handle.getAttribute('data-off')).toBe('true');
    const before = handle.getAttribute('cx');
    pointer(handle, 'pointerdown', 300, 300);
    pointer(host.querySelector('svg') as SVGSVGElement, 'pointermove', 500, 500);
    expect(handle.getAttribute('cx')).toBe(before);
    expect(host.querySelector('.magnet__way')?.hasAttribute('hidden')).toBe(true);
    scene.dispose();
  });

  test('changes sides by itself, stops at rest under reduced motion, and leaves nothing behind', () => {
    setChartSize(868, 600);
    const frames = new Map<number, FrameRequestCallback>();
    let next = 0;
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      next += 1;
      frames.set(next, callback);
      return next;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
    const disconnected = vi.fn();
    class Observer {
      observe() {}
      disconnect() {
        disconnected();
      }
    }
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
    let now = 1000;
    const run = (ms: number) => {
      for (const end = now + ms; now < end; now += 40) {
        const due = [...frames.values()];
        frames.clear();
        due.forEach((callback) => callback(now));
      }
    };
    const scene = createMagnetScene(host, { reducedMotion: false });
    const state = () => host.querySelector('.magnet')?.getAttribute('data-state');
    expect(state()).toBe('0');
    run(1000);
    expect(state()).toBe('0');
    expect(words(host)).toContain('the fish holds the ship');
    run(4800);
    expect(state()).toBe('1');
    expect(words(host)).toContain('the adept draws the fish');
    scene.setStep(4);
    run(1400);
    expect(words(host)).toContain('ego: who I am');
    expect(words(host)).not.toContain('the adept draws the fish');
    expect(button(host, 'Show the change again').hidden).toBe(false);
    button(host, 'Show the change again').click();
    run(300);
    expect(words(host)).not.toContain('ego: who I am');
    run(1200);
    expect(words(host)).toContain('ego: who I am');

    scene.setReducedMotion(true);
    run(200);
    expect(frames.size).toBe(0);
    expect(button(host, 'Show the change again').hidden).toBe(true);
    scene.setReducedMotion(false);
    run(80);
    expect(frames.size).toBe(1);

    scene.dispose();
    expect(host.childElementCount).toBe(0);
    expect(frames.size).toBe(0);
    expect(disconnected).toHaveBeenCalledTimes(2);
    scene.setStep(2);
    scene.dispose();
    expect(host.childElementCount).toBe(0);
    expect(frames.size).toBe(0);
  });

  test('takes its listener off the window where no observer exists', () => {
    setChartSize(390, 273);
    vi.stubGlobal('ResizeObserver', undefined);
    const added = vi.spyOn(window, 'addEventListener');
    const removed = vi.spyOn(window, 'removeEventListener');
    const scene = createMagnetScene(host, { reducedMotion: true });
    scene.dispose();
    const kinds = (calls: unknown[][]) => calls.map((call) => call[0]).sort();
    expect(kinds(added.mock.calls)).toEqual(['resize']);
    expect(kinds(removed.mock.calls)).toEqual(['resize']);
    expect(removed.mock.calls[0][1]).toBe(added.mock.calls[0][1]);
  });
});

describe('the field of needles', () => {
  test('turns every needle toward the magnet, near ones strongly and far ones weakly', () => {
    const pull = still({ poles: [{ x: 250, y: 250, weight: 2.6 }], current: 1.3 });
    let before = Infinity;
    for (const far of [30, 60, 120, 240]) {
      const reading = pullAt(pull, 250 + far * 0.6, 250 + far * 0.8);
      expect(Math.abs(turnBetween(reading.angle, Math.atan2(0.8, 0.6))), `${far} px away`).toBeLessThan(0.45);
      expect(reading.strength).toBeLessThan(before);
      before = reading.strength;
    }
    const near = pullAt(pull, 268, 274);
    expect(Math.abs(turnBetween(near.angle, Math.atan2(24, 18)))).toBeLessThan(0.05);
  });

  test('lets the needles run from the magnet to the fish', () => {
    const pull = still({ links: [{ ax: 100, ay: 100, bx: 400, by: 100, weight: 1 }] });
    expect(Math.abs(turnBetween(pullAt(pull, 250, 100).angle, 0))).toBeLessThan(0.01);
    expect(Math.abs(turnBetween(pullAt(pull, 250, 190).angle, 0))).toBeLessThan(0.01);
    expect(pullAt(pull, 250, 100).strength).toBeGreaterThan(pullAt(pull, 250, 300).strength * 2);
  });

  test('treats both ends of a needle alike', () => {
    expect(turnBetween(0, Math.PI)).toBeCloseTo(0);
    expect(turnBetween(0.2, Math.PI - 0.2)).toBeCloseTo(-0.4);
    for (let index = 0; index < 40; index += 1) expect(Math.abs(turnBetween(index, index * 2.7))).toBeLessThanOrEqual(Math.PI / 2 + 1e-9);
  });

  test('brings the needles to rest in closed rows around the centre', () => {
    const places = rows(400, 300, 260, 10, 800, 600, 5000);
    const distances = places.map(([x, y]) => Math.hypot(x - 400, y - 300));
    expect(Math.min(...distances)).toBeGreaterThan(258);
    expect(distances.filter(r => r < 262).length).toBeGreaterThan(450);
    expect(distances.some(r => r > 262 && r < 274)).toBe(false);
    const radii = new Set(places.map((p) => Math.round(Math.hypot(p[0] - 400, p[1] - 300) * 10)));
    expect(radii.size).toBeLessThan(60);
    const ring = still({ ring: { x: 400, y: 300, weight: 9 } });
    for (const p of places.filter((_, index) => index % 97 === 0)) {
      const along = Math.atan2(p[1] - 300, p[0] - 400) + Math.PI / 2;
      expect(Math.abs(turnBetween(pullAt(ring, p[0], p[1]).angle, along))).toBeLessThan(0.01);
    }
  });

  test('gives every needle a place in each bed and brings it there', () => {
    const sea = scattered(0, 260, 868, 600, 10);
    expect(sea.length).toBeGreaterThan(1500);
    const first = bedOf(sea, sea, 'columns', 434, 0);
    const ring = bedOf(rows(434, 300, 277, 10, 868, 600, sea.length), sea, 'angle', 434, 420);
    expect(Array.from(first.shown).every((shown) => shown === 1)).toBe(true);
    const needles = new Needles(first, 10);
    needles.move(ring);
    needles.travel(1);
    for (let index = 0; index < needles.count; index += 50) {
      expect(needles.x[index]).toBeCloseTo(ring.x[index], 3);
      expect(needles.y[index]).toBeCloseTo(ring.y[index], 3);
    }
  });

  test('quivers and settles on the same direction as a needle at rest', () => {
    const sea = scattered(0, 0, 300, 200, 20);
    const bed = bedOf(sea, sea, 'columns', 150, 0);
    const pull = still({ poles: [{ x: 150, y: 100, weight: 2.6 }] });
    const moving = new Needles(bed, 20);
    const resting = new Needles(bed, 20);
    for (let step = 0; step < 90; step += 1) moving.turn(pull, 0.016);
    resting.settle(pull);
    for (let index = 0; index < moving.count; index += 1) expect(Math.abs(turnBetween(moving.angle[index], resting.angle[index]))).toBeLessThan(0.03);
  });

  test('keeps the magnet exactly between the two hidden points in every frame', () => {
    for (const [width, height] of CHART_SIZES) {
      const frame = frameOf(width, height);
      const { fish, adept, rest } = truthsOf(frame);
      const stage = stageOf(4, frame);
      expect(Math.hypot(stage.mx - rest[0], stage.my - rest[1])).toBeLessThan(0.01);
      const cross = (adept[0] - fish[0]) * (rest[1] - fish[1]) - (adept[1] - fish[1]) * (rest[0] - fish[0]);
      expect(Math.abs(cross)).toBeLessThan(0.01);
    }
  });
});
