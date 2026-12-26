// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { getChapterContent } from '../../src/app/data/chapterContent';
import { MIN_LABEL_SIZE, estimateTextWidth } from '../../src/app/guided/sceneKit';
import { figureAt, frameOf, markAt, TURN } from '../../src/app/guided/scenes/relief/compose';
import { labelsOf, ringsOf } from '../../src/app/guided/scenes/relief/labels';
import createReliefScene, { notes } from '../../src/app/guided/scenes/relief/reliefScene';
import type { GuidedSceneHandle } from '../../src/app/guided/types';
import { quotedWords } from './quotedWords';

const STEP_COUNT = 6;
const MARK_STEP = 3;

/** Words that must stand in the wide picture of each step. */
const STEP_LABELS: readonly (readonly string[])[] = [
  ['the self: the whole person', 'Christ: the true image of God', 'the copy in the soul: damaged', 'signs of the four gospel writers'],
  ['Christ: light without shadow', 'Antichrist: the shadow of the self', 'split', 'kingdom of heaven', 'world of the damned'],
  ['privatio boni', 'God: the highest good', 'less good', 'evil: only a lack'],
  ['privatio boni', 'human experience', 'good', 'still a little good', 'evil', 'still warm?', 'evil: real'],
  ['one God', 'good', 'evil', 'Clementine Homilies', 'mercy', 'justice', 'rabbinic sayings'],
  ['GOOD', 'EVIL', 'SPIRITUAL', 'MATERIAL', 'Christ: perfection', 'the self: completeness', 'Antichrist', 'ego'],
];

/** What a phone must still name in each step. */
const PHONE_LABELS: readonly (readonly string[])[] = [
  ['the self: the whole person', 'Christ: true image of God', 'the copy in the soul: damaged', 'four gospel writers'],
  ['Christ: light without shadow', 'Antichrist: the shadow of the self', 'kingdom of heaven', 'world of the damned'],
  ['privatio boni', 'God: the highest good', 'less good', 'evil: only a lack'],
  ['privatio boni', 'human experience', 'good', 'still a little good', 'evil', 'still warm?', 'evil: real'],
  ['one God', 'good', 'evil', 'Clementine Homilies', 'mercy', 'justice', 'rabbinic sayings'],
  ['good', 'evil', 'spiritual', 'material', 'Christ: perfection', 'the self: completeness', 'Antichrist', 'ego'],
];

/** Sizes that the page gives the picture: phones upright and on their side, tablets, and the wide layout. */
const CHART_SIZES: readonly (readonly [number, number])[] = [
  [344, 286], [360, 275], [375, 266], [390, 275], [390, 318], [414, 335], [430, 346], [494, 371], [560, 415], [600, 441],
  [640, 317], [700, 365], [772, 517], [820, 517], [868, 643], [900, 589], [1000, 605], [1024, 445],
  /* phones on their side */
  [331, 235], [346, 250], [386, 253], [443, 233], [443, 283],
];

/* ---------- a canvas that only checks what is drawn on it ---------- */

let drawn = 0;
let broken: string[] = [];

function check(name: string, values: unknown[]): void {
  drawn += 1;
  if (values.some((value) => typeof value === 'number' && !Number.isFinite(value))) broken.push(`${name}(${values.join(', ')})`);
}

/** Some hundred thousand points pass through here, so the check is kept short. */
class FakePath {
  moveTo(x: number, y: number): void {
    drawn += 1;
    if (!Number.isFinite(x + y)) broken.push(`moveTo(${x}, ${y})`);
  }
  lineTo(x: number, y: number): void {
    drawn += 1;
    if (!Number.isFinite(x + y)) broken.push(`lineTo(${x}, ${y})`);
  }
  closePath(): void {}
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

/* ---------- a clock that the test turns by hand ---------- */

let waiting = new Map<number, FrameRequestCallback>();
let ticket = 0;
let now = 1000;

function setClock(): void {
  waiting = new Map();
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    ticket += 1;
    waiting.set(ticket, callback);
    return ticket;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => waiting.delete(id));
}

/** Lets the given time pass, as a rule in sixty pictures a second. */
function pass(ms: number, rate = 60): void {
  for (const end = now + ms; now < end; now += 1000 / rate) {
    const due = [...waiting.values()];
    waiting.clear();
    due.forEach((callback) => callback(now));
  }
}

/* ---------- reading the picture ---------- */

interface LabelBox {
  key: string;
  text: string;
  size: number;
  /** One box for a straight label, a row of small ones for words on the rim. */
  boxes: { x0: number; x1: number; y0: number; y1: number }[];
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
      const key = label.getAttribute('data-label') ?? text;
      const run = label.querySelector('textPath');
      if (run) {
        const path = host.querySelector(run.getAttribute('href') as string)?.getAttribute('d') ?? '';
        const [ax, ay, r, , , , , bx, by] = (path.match(/-?[\d.]+/g) ?? []).map(Number);
        /* The wheel sits above center. Recover the center of the short clockwise arc from its chord. */
        const [dx, dy] = [bx - ax, by - ay];
        const offset = Math.sqrt(r * r / (dx * dx + dy * dy) - 0.25);
        const [cx, cy] = [(ax + bx) / 2 - dy * offset, (ay + by) / 2 + dx * offset];
        const middle = Math.atan2(-dx, dy);
        const count = text.length;
        return {
          key, text, size,
          boxes: Array.from({ length: count }, (_, index) => {
            const angle = middle + ((index + 0.5) / count - 0.5) * (width / r);
            const [x, y] = [cx + Math.cos(angle) * (r + size * 0.3), cy + Math.sin(angle) * (r + size * 0.3)];
            return { x0: x - size * 0.4, x1: x + size * 0.4, y0: y - size * 0.4, y1: y + size * 0.4 };
          }),
        };
      }
      const x = Number(label.getAttribute('x'));
      const y = Number(label.getAttribute('y'));
      const anchor = label.getAttribute('text-anchor');
      const x0 = anchor === 'end' ? x - width : anchor === 'middle' ? x - width / 2 : x;
      return { key, text, size, boxes: [{ x0, x1: x0 + width, y0: y - size * 0.78, y1: y + size * 0.22 }] };
    });
}

const words = (host: Element): string => labelBoxes(host).map((box) => box.text).join(' ');

/** Labels that are cut off or lie over each other. */
function faults(host: Element, width: number, height: number): string[] {
  const labels = labelBoxes(host);
  const out: string[] = [];
  labels.forEach((a, index) => {
    if (a.size < MIN_LABEL_SIZE) out.push(`${a.text} is too small`);
    if (a.boxes.some(({ x0, x1, y0, y1 }) => x0 < 0 || y0 < 0 || x1 > width || y1 > height)) out.push(`${a.text} is cut off`);
    for (const b of labels.slice(index + 1)) {
      if (a.boxes.some((p) => b.boxes.some((q) => p.x0 < q.x1 - 0.5 && q.x0 < p.x1 - 0.5 && p.y0 < q.y1 - 0.5 && q.y0 < p.y1 - 0.5))) out.push(`${a.text} lies over ${b.text}`);
    }
  });
  return out;
}

describe('the picture of chapter 5', () => {
  let host: HTMLDivElement;
  let scene: GuidedSceneHandle | null = null;

  /** With `canvas` false there is no drawing surface; the words, the marker and the sentence must work all the same. */
  const surface = (canvas: boolean): void => {
    vi.stubGlobal('Path2D', FakePath);
    vi.stubGlobal('CanvasRenderingContext2D', class {});
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() => (canvas ? fakeContext() : null)) as never);
  };

  beforeEach(() => {
    drawn = 0;
    broken = [];
    surface(false);
    setClock();
    host = document.createElement('div');
    document.body.append(host);
    setChartSize(868, 643);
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
    scene?.dispose();
    scene = createReliefScene(host, { reducedMotion, initialStep: step });
    return scene;
  };
  const marker = (): HTMLElement => host.querySelector('[role="slider"]') as HTMLElement;
  const sentence = (): string => host.querySelector('[aria-live]')?.textContent ?? '';
  const value = (): number => Number(marker().getAttribute('aria-valuenow'));
  /** How solid the gray figure in the stone is, from 0 to 1. */
  const body = (): number => Number(host.querySelector('.relief')?.getAttribute('data-body'));
  const press = (key: string): void => {
    marker().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  };
  const point = (type: string, target: Element, clientY: number, clientX = 0): void => {
    target.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientX, clientY }));
  };

  test('belongs to chapter 5 and says where it leaves the book', () => {
    const chapter = getChapterContent('ch5');
    expect(chapter?.interaction.step).toBe(MARK_STEP + 1);
    expect(chapter?.interaction.prompt).toMatch(/marker.*arrow keys.*gray figure/s);
    expect(notes.length).toBeGreaterThanOrEqual(3);
    for (const { label, text } of notes) {
      expect(label.length).toBeGreaterThan(3);
      expect(text.length).toBeGreaterThan(60);
    }
  });

  test.each(STEP_LABELS.map((labels, step) => [step + 1, labels] as const))('step %i names its parts', (step, labels) => {
    open(step - 1);
    for (const label of labels) expect(words(host)).toContain(label);
    setChartSize(390, 318);
    open(step - 1);
    for (const label of PHONE_LABELS[step - 1]) expect(words(host)).toContain(label);
  });

  test('shows every name that the written description puts in quotation marks', () => {
    const steps = getChapterContent('ch5')?.steps ?? [];
    expect(steps).toHaveLength(STEP_COUNT);
    open(0);
    steps.forEach(({ picture }, step) => {
      scene?.setStep(step);
      const names = quotedWords(picture);
      expect(names.length).toBeGreaterThan(2);
      for (const name of names) expect(words(host), `step ${step + 1}`).toContain(name);
    });
  });

  test('keeps the words apart and inside the frame at every size', () => {
    const found: string[] = [];
    for (const [width, height] of CHART_SIZES) {
      setChartSize(width, height);
      open(0);
      for (let step = 0; step < STEP_COUNT; step += 1) {
        scene?.setStep(step);
        found.push(...faults(host, width, height).map((fault) => `step ${step + 1} at ${width} x ${height}: ${fault}`));
        expect(labelBoxes(host).length).toBeLessThanOrEqual(12);
      }
    }
    expect(found).toEqual([]);
  });

  test('leaves the signs on the whole stone and gives both halves the same figure turned head to foot', () => {
    const { looks } = frameOf(390, 318);
    expect(looks.map((look) => look.signs)).toEqual([1, 0, 0, 0, 0, 0]);
    for (const look of looks.slice(1, 4)) {
      const top = figureAt(look, 1);
      const bottom = figureAt(look, -1);
      expect(top.tall).toBe(bottom.tall);
      expect(top.x).toBe(bottom.x);
      expect(look.y - top.y).toBeCloseTo(bottom.y - look.y);
      expect(bottom.turn - top.turn).toBeCloseTo(Math.PI);
    }
  });

  test('names the whole wheel below its four poles and reserves the arc for Christ', () => {
    for (const [width, height] of CHART_SIZES) {
      const frame = frameOf(width, height);
      const wheel = frame.looks[5];
      const [whole, gold] = ringsOf(wheel, frame.tight);
      const labels = labelsOf(5, frame, 0);
      const self = labels.find(({ key }) => key === 'completeness')!;
      expect(self.arc).toBeUndefined();
      expect(self.anchor).toBe('middle');
      expect(self.x).toBe(wheel.x);
      expect(self.y).toBeGreaterThan(wheel.y + whole);
      expect(self.y).toBeGreaterThan(labels.find(({ key }) => key === 'bottom')!.y);
      const arcs = labels.filter(({ arc }) => arc);
      expect(arcs.map(({ key }) => key)).toEqual(['perfection']);
      /* round the small wheel of a phone on its side they turn a little farther to the left */
      expect(Math.abs((arcs[0].arc?.angle ?? 0) - (TURN - Math.PI / 2))).toBeLessThan(height < 262 ? 0.09 : 0.005);
      expect(gold).toBeGreaterThan(whole);
    }
  });

  test('the ivory ring is continuous outside the stone and leaves with the last step', () => {
    surface(true);
    const picture = open(5);
    const ring = host.querySelector('[data-layer="whole-wheel"] circle:last-child')!;
    expect(ring.getAttribute('stroke-dasharray')).toBe('none');
    expect(Number(ring.getAttribute('r'))).toBeGreaterThan(frameOf(868, 643).looks[5].r);
    expect(isShown(ring)).toBe(true);
    picture.setStep(4);
    expect(isShown(ring)).toBe(false);
  });

  test('keeps both readings at marker height, outside the bars at every position', () => {
    for (const [width, height] of CHART_SIZES) {
      const frame = frameOf(width, height);
      const bars = frame.looks[MARK_STEP];
      setChartSize(width, height);
      open(MARK_STEP);
      press('Home');
      for (let turn = 0; turn <= 20; turn += 1) {
        const y = markAt(bars, turn / 20);
        const labels = labelBoxes(host);
        for (const key of ['first', 'second']) {
          const lines = labels.filter((label) => label.key.startsWith(key)).flatMap(({ boxes }) => boxes);
          const center = (lines[0].y0 + lines[lines.length - 1].y1) / 2;
          expect(Math.abs(center - y)).toBeLessThan(2);
          for (const { x0, x1 } of lines) {
            if (key === 'first') expect(x1).toBeLessThan(bars.barX - bars.half);
            else expect(x0).toBeGreaterThan(bars.twinX + bars.half);
          }
        }
        press('ArrowDown');
      }
    }
  });

  test('keeps the words apart wherever the marker stands', () => {
    const found: string[] = [];
    for (const [width, height] of CHART_SIZES) {
      setChartSize(width, height);
      open(MARK_STEP);
      press('Home');
      for (let turn = 0; turn <= 20; turn += 1) {
        found.push(...faults(host, width, height).map((fault) => `marker at ${value()} at ${width} x ${height}: ${fault}`));
        press('ArrowDown');
      }
    }
    expect(found).toEqual([]);
  });

  test('tells the picture in words, differently in every step', () => {
    open(0);
    const told = new Set<string>();
    const lines = new Set<string>();
    for (let step = 0; step < STEP_COUNT; step += 1) {
      scene?.setStep(step);
      const label = host.querySelector('svg')?.getAttribute('aria-label') ?? '';
      expect(label.length).toBeGreaterThan(80);
      told.add(label);
      lines.add(sentence());
      expect(sentence().length).toBeLessThan(112);
    }
    expect(told.size).toBe(STEP_COUNT);
    expect(lines.size).toBe(STEP_COUNT);
  });

  test('has one marker for both bars, and only in its step', () => {
    open(0);
    for (let step = 0; step < STEP_COUNT; step += 1) {
      scene?.setStep(step);
      expect(marker().hasAttribute('hidden')).toBe(step !== MARK_STEP);
    }
    scene?.setStep(MARK_STEP);
    expect(marker().tabIndex).toBe(0);
    expect(marker().getAttribute('aria-orientation')).toBe('vertical');
    expect(marker().getAttribute('aria-label')).toBeTruthy();
    expect(host.querySelectorAll('[role="slider"]')).toHaveLength(1);
  });

  test('gives two different answers where the marker comes to rest', () => {
    open(MARK_STEP);
    expect(value()).toBe(10);
    expect(sentence()).toBe('Arctic winter. The first bar says: still a little good. The second says: evil.');
    expect(body()).toBe(1);
    expect(words(host)).toContain('evil: real');
    expect(words(host)).toContain('still warm?');
  });

  test('the first bar only ever finds more or less good, the second turns to evil', () => {
    open(MARK_STEP);
    press('Home');
    expect(value()).toBe(100);
    expect(sentence()).toBe('Summer meadow. Both bars say: good.');
    expect(body()).toBe(0);
    expect(words(host)).toContain('evil: only a lack');
    expect(words(host)).not.toContain('still warm?');
    const seen: string[] = [];
    let solid = 0;
    for (let turn = 0; turn < 20; turn += 1) {
      press('ArrowDown');
      seen.push(sentence());
      expect(marker().getAttribute('aria-valuetext')).toContain('bar');
      expect(body()).toBeGreaterThanOrEqual(solid);
      solid = body();
    }
    expect(value()).toBe(0);
    const first = seen.map((line) => /first bar says: ([^.]+)|Both bars say: ([^.]+)/.exec(line)).map((hit) => hit?.[1] ?? hit?.[2]);
    expect([...new Set(first)]).toEqual(['good', 'a little less good', 'less good', 'still a little good']);
    expect(first.every((answer) => answer?.includes('good'))).toBe(true);
    const second = seen.map((line) => /second says: ([^.]+)|Both bars say: ([^.]+)/.exec(line)).map((hit) => hit?.[1] ?? hit?.[2]);
    expect([...new Set(second)]).toEqual(['good', 'neither good nor evil', 'evil']);
    expect([...new Set(seen.map((line) => line.split('.')[0]))]).toEqual(['Summer meadow', 'Bare autumn field', 'Arctic winter']);
    expect(solid).toBe(1);
  });

  test('the middle of the second bar is named in full words', () => {
    open(MARK_STEP);
    press('Home');
    for (let turn = 0; turn < 10; turn += 1) press('ArrowDown');
    expect(sentence()).toContain('The second says: neither good nor evil.');
    const middle = labelBoxes(host).filter(({ key }) => /^second(-\d)?$/.test(key));
    expect(middle.map(({ text }) => text).join(' ')).toBe('neither good nor evil');
  });

  test('up is up: the upper end is good for keyboard, reader and eye', () => {
    open(MARK_STEP);
    const height = (): number => Number.parseFloat(marker().style.top);
    press('End');
    const [low, deep] = [value(), height()];
    press('ArrowUp');
    expect(value()).toBeGreaterThan(low);
    expect(height()).toBeLessThan(deep);
    press('PageUp');
    press('Home');
    expect(value()).toBe(100);
    expect(height()).toBeLessThan(deep - 200);
    press('Tab');
    expect(value()).toBe(100);
  });

  test('the marker follows the finger until it lets go', () => {
    open(MARK_STEP);
    press('Home');
    const start = Number.parseFloat(marker().style.top);
    point('pointerdown', marker(), start + 6);
    expect(host.querySelector('.relief')?.classList.contains('is-pulling')).toBe(true);
    point('pointermove', marker(), start + 106);
    expect(Number.parseFloat(marker().style.top)).toBeCloseTo(start + 100, 0);
    point('pointermove', marker(), start + 5000);
    expect(value()).toBe(0);
    expect(sentence()).toContain('evil');
    point('pointerup', marker(), start + 5000);
    point('pointermove', marker(), start);
    expect(value()).toBe(0);
    expect(host.querySelector('.relief')?.classList.contains('is-pulling')).toBe(false);
    /* the arrow keys go on from where the finger stopped, and only then the frame of the focus appears */
    const byHand = (): boolean | undefined => host.querySelector('.relief')?.classList.contains('is-by-hand');
    expect(document.activeElement).toBe(marker());
    expect(byHand()).toBe(true);
    press('ArrowUp');
    expect(value()).toBeGreaterThan(0);
    expect(byHand()).toBe(false);
    point('pointerdown', marker(), start);
    point('pointerup', marker(), start);
    expect(byHand()).toBe(true);
    marker().blur();
    expect(byHand()).toBe(false);
  });

  test('only the first finger and the main button hold the marker', () => {
    open(MARK_STEP);
    press('Home');
    const start = Number.parseFloat(marker().style.top);
    const touch = (type: string, id: number, clientY: number, button = 0): void => {
      marker().dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, clientY, button }), { pointerId: id }));
    };
    touch('pointerdown', 1, start, 2);
    touch('pointermove', 1, start + 80);
    expect(value()).toBe(100);
    touch('pointerdown', 1, start);
    touch('pointerdown', 2, start + 10);
    touch('pointermove', 2, start + 200);
    expect(value()).toBe(100);
    touch('pointerup', 2, start + 200);
    touch('pointermove', 1, start + 60);
    expect(Number.parseFloat(marker().style.top)).toBeCloseTo(start + 60, 0);
  });

  test('catches the descending marker where it just passed, leaving the stone free to scroll', () => {
    const scene = open(2, false);
    scene.setStep(MARK_STEP);
    pass(1600);
    const top = Number.parseFloat(marker().style.top);
    const x = Number.parseFloat(marker().style.left) + Number.parseFloat(marker().style.width) / 2;
    const picture = host.querySelector('.relief__picture')!;
    pass(400);
    expect(Number.parseFloat(marker().style.top)).toBeGreaterThan(top + 26);
    point('pointerdown', picture, top, 40);
    expect(host.querySelector('.is-pulling')).toBeNull();
    point('pointerdown', picture, top, x);
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'lostpointercapture']) {
      marker().dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, clientY: top + 120 }), { pointerId: 2 }));
    }
    pass(150);
    expect(Number.parseFloat(marker().style.top)).toBeCloseTo(top, 0);
    point('pointermove', picture, top + 50, x);
    expect(Number.parseFloat(marker().style.top)).toBeCloseTo(top + 50, 0);
    point('pointerup', picture, top + 50, x);
  });

  test('a tap on a bar calls the marker, a tap on the stone does not', () => {
    open(MARK_STEP);
    press('Home');
    const top = Math.round(Number.parseFloat(marker().style.top));
    const x = Number.parseFloat(marker().style.left) + Number.parseFloat(marker().style.width) / 2;
    const picture = host.querySelector('.relief__picture') as Element;
    point('click', picture, top + 150, 40);
    expect(value()).toBe(100);
    expect(document.activeElement).not.toBe(marker());
    point('click', picture, top + 150, x);
    expect(Number.parseFloat(marker().style.top)).toBeCloseTo(top + 150, 0);
    expect(document.activeElement).toBe(marker());
  });

  test('comes down by itself the first time, and at once obeys the visitor', () => {
    open(2, false);
    pass(300);
    scene?.setStep(MARK_STEP);
    pass(1200);
    expect(value()).toBeGreaterThan(85);
    pass(700);
    const half = value();
    expect(half).toBeLessThan(85);
    expect(half).toBeGreaterThan(15);
    expect(host.querySelector('[aria-live]')?.getAttribute('aria-live')).toBe('off');
    pass(1500);
    expect(value()).toBe(10);
    expect(host.querySelector('[aria-live]')?.getAttribute('aria-live')).toBe('polite');
    /* once it has been shown, it stays where the visitor left it */
    press('Home');
    scene?.setStep(4);
    pass(1500);
    scene?.setStep(MARK_STEP);
    pass(3000);
    expect(value()).toBe(100);

    open(2, false);
    scene?.setStep(MARK_STEP);
    pass(1900);
    press('ArrowUp');
    const mine = value();
    pass(2000);
    expect(value()).toBe(mine);
  });

  test('the window always comes to rest on the one season that the sentence names', () => {
    const view = (): string => host.querySelector('.relief')?.getAttribute('data-window') ?? '';
    const names: Record<string, string> = { summer: 'Summer meadow', autumn: 'Bare autumn field', winter: 'Arctic winter' };
    open(MARK_STEP, false);
    pass(200);
    expect(view()).toBe('winter');
    press('Home');
    pass(120);
    expect(view()).toBe('turning');
    const seen = new Set<string>();
    for (let turn = 0; turn <= 20; turn += 1) {
      pass(500);
      seen.add(view());
      expect(sentence().split('.')[0]).toBe(names[view()]);
      expect(words(host).includes('still warm?')).toBe(view() === 'winter');
      press('ArrowDown');
    }
    expect([...seen]).toEqual(['summer', 'autumn', 'winter']);

    open(MARK_STEP);
    press('Home');
    expect(view()).toBe('summer');
  });

  test('is not left halfway when the visitor goes on too early', () => {
    open(2, false);
    scene?.setStep(MARK_STEP);
    pass(1900);
    expect(value()).toBeGreaterThan(10);
    scene?.setStep(4);
    pass(1300);
    scene?.setStep(MARK_STEP);
    pass(1300);
    expect(value()).toBe(10);
    scene?.setStep(2);
    pass(1300);
    scene?.setStep(MARK_STEP);
    pass(1250);
    expect(value()).toBeGreaterThan(80);
    pass(2000);
    expect(value()).toBe(10);
  });

  test('draws every step and every way between two steps without a broken number', () => {
    surface(true);
    for (const [width, height] of [[868, 643], [390, 318]] as const) {
      setChartSize(width, height);
      open(0, false);
      for (const step of [1, 2, 3, 4, 5, 3, 0, 5, 1, 4, 2]) {
        const before = drawn;
        scene?.setStep(step);
        pass(1300, 20);
        expect(drawn).toBeGreaterThan(before + 200);
      }
    }
    expect(broken).toEqual([]);
  }, 30000);

  test('stands still with reduced motion and shows the finished step at once', () => {
    surface(true);
    open(0, true);
    expect(waiting.size).toBe(0);
    for (let step = 1; step < STEP_COUNT; step += 1) {
      scene?.setStep(step);
      expect(waiting.size).toBe(0);
      for (const label of STEP_LABELS[step]) expect(words(host)).toContain(label);
    }
    scene?.setReducedMotion(false);
    expect(waiting.size).toBe(1);
    scene?.setReducedMotion(true);
    expect(waiting.size).toBe(0);
    expect(broken).toEqual([]);
  }, 30000);

  test('rests out of sight and goes on when it comes back', () => {
    surface(true);
    let look: (entries: { isIntersecting: boolean }[]) => void = () => undefined;
    vi.stubGlobal('IntersectionObserver', class {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        look = callback;
      }
      observe(): void {}
      disconnect(): void {}
    });
    open(5, false);
    pass(2500);
    const moving = (): boolean => {
      const before = drawn;
      pass(300);
      return drawn > before;
    };
    expect(moving()).toBe(true);
    look([{ isIntersecting: false }]);
    pass(100);
    expect(moving()).toBe(false);
    look([{ isIntersecting: true }]);
    expect(moving()).toBe(true);
  });

  test('leaves nothing behind', () => {
    surface(true);
    const watched: string[] = [];
    vi.stubGlobal('ResizeObserver', class {
      observe(): void {
        watched.push('size');
      }
      disconnect(): void {
        watched.splice(watched.indexOf('size'), 1);
      }
    });
    vi.stubGlobal('IntersectionObserver', class {
      observe(): void {
        watched.push('sight');
      }
      disconnect(): void {
        watched.splice(watched.indexOf('sight'), 1);
      }
    });
    open(2, false);
    scene?.setStep(MARK_STEP);
    pass(500);
    expect(watched).toHaveLength(2);
    expect(waiting.size).toBe(1);
    const grip = marker();
    point('pointerdown', grip, 200);
    scene?.dispose();
    expect(host.childNodes).toHaveLength(0);
    expect(watched).toHaveLength(0);
    expect(waiting.size).toBe(0);
    const before = grip.style.top;
    point('pointermove', grip, 20);
    grip.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home' }));
    expect(grip.style.top).toBe(before);
    expect(() => {
      scene?.dispose();
      scene?.setStep(1);
      scene?.setReducedMotion(true);
    }).not.toThrow();
    expect(waiting.size).toBe(0);
  });
});
