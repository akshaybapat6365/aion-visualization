// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { getChapterContent } from '../../src/app/data/chapterContent';
import { estimateTextWidth, MIN_LABEL_SIZE } from '../../src/app/guided/sceneKit';
import { REMORA_LENGTH, drawGreatSea, drawRiver, makeCast } from '../../src/app/guided/scenes/medusa/actors';
import { isLand, mapRadius, seaLines } from '../../src/app/guided/scenes/medusa/coast';
import { crownOf, drawCreature, eyeAt, goldReach, mapReach, onBell, rimLine } from '../../src/app/guided/scenes/medusa/creature';
import { SUCKER } from '../../src/app/guided/scenes/medusa/fish';
import { DEEP, GOLD, GRAY, INK, Pen } from '../../src/app/guided/scenes/medusa/ink';
import { drawGlory, drawHell } from '../../src/app/guided/scenes/medusa/lights';
import createMedusaScene, { describeTurn, notes } from '../../src/app/guided/scenes/medusa/medusaScene';
import { POSES } from '../../src/app/guided/scenes/medusa/poses';
import { RUDDER_CONTACT } from '../../src/app/guided/scenes/medusa/ship';

const STEP_COUNT = 6;
const POLE_LABEL = 'Pole, under the North Star:';

interface LabelBox {
  text: string;
  size: number;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** Sizes that the page gives the picture: phones upright and on their side, tablets, and the wide layout. */
const CHART_SIZES: readonly (readonly [number, number])[] = [
  [320, 224],
  [344, 241],
  [360, 252],
  [390, 273],
  [414, 290],
  [430, 301],
  [560, 370],
  [600, 372],
  [640, 400],
  [768, 476],
  [820, 508],
  [868, 599],
  [1000, 640],
  [1024, 704],
];

let brokenPoints = 0;
let strokes = 0;

/** A stand-in for the canvas that counts what is drawn and notices points that are not numbers. */
function fakeContext(): CanvasRenderingContext2D {
  const point = (x: number, y: number): void => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) brokenPoints += 1;
  };
  const nothing = (): void => undefined;
  const mark = (): void => {
    strokes += 1;
  };
  return {
    save: nothing,
    restore: nothing,
    setTransform: nothing,
    fillRect: nothing,
    beginPath: nothing,
    closePath: nothing,
    clip: nothing,
    moveTo: point,
    lineTo: point,
    stroke: mark,
    fill: mark,
  } as unknown as CanvasRenderingContext2D;
}

function setChartSize(width: number, height: number): void {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => width });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => height });
}

function isShown(element: Element): boolean {
  for (let node: Element | null = element; node; node = node.parentElement) {
    if (node.getAttribute('display') === 'none') return false;
  }
  return true;
}

function labelBoxes(host: HTMLElement): LabelBox[] {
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
      return { text, size, x0, x1: x0 + width, y0: y - size * 0.8, y1: y + size * 0.24 };
    });
}

const labelsOf = (host: HTMLElement): string[] => labelBoxes(host).map((box) => box.text);
const readoutOf = (host: HTMLElement): string => host.querySelector('.medusa__readout')?.textContent ?? '';

describe('the picture of chapter 10', () => {
  let host: HTMLDivElement;
  const measure = HTMLCanvasElement.prototype.getContext;

  beforeEach(() => {
    brokenPoints = 0;
    strokes = 0;
    HTMLCanvasElement.prototype.getContext = (() => fakeContext()) as unknown as typeof measure;
    setChartSize(868, 599);
    host = document.createElement('div');
    document.body.append(host);
  });

  afterEach(() => {
    host.remove();
    HTMLCanvasElement.prototype.getContext = measure;
    delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth;
    delete (HTMLElement.prototype as { clientHeight?: number }).clientHeight;
    vi.unstubAllGlobals();
  });

  function turnTo(percent: number): void {
    const slider = host.querySelector('input[type="range"]') as HTMLInputElement;
    slider.value = String(percent);
    slider.dispatchEvent(new Event('input', { bubbles: true }));
  }

  test('belongs to a chapter that tells the visitor what to do', () => {
    const prompt = getChapterContent('ch10')?.interaction.prompt ?? '';
    expect(prompt).toContain('gold ring');
    expect(prompt).toContain('slider');
    expect(notes.length).toBeGreaterThan(0);
  });

  test('names what it shows in every step, in readable type, inside the frame and without collisions', () => {
    const problems: string[] = [];
    for (const [width, height] of CHART_SIZES) {
      setChartSize(width, height);
      const scene = createMedusaScene(host, { reducedMotion: true });
      const check = (where: string): void => {
        const boxes = labelBoxes(host);
        if (boxes.length < 3 || boxes.length > 9) problems.push(`${where}: ${boxes.length} lines of labels`);
        for (const box of boxes) {
          if (box.size < MIN_LABEL_SIZE) problems.push(`${where}: "${box.text}" is set in ${box.size} px`);
          if (box.x0 < 2 || box.x1 > width - 2 || box.y0 < 0 || box.y1 > height) problems.push(`${where}: "${box.text}" leaves the frame`);
        }
        boxes.forEach((a, first) => {
          for (const b of boxes.slice(first + 1)) {
            if (a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1) problems.push(`${where}: "${a.text}" meets "${b.text}"`);
          }
        });
      };
      for (let step = 0; step < STEP_COUNT; step += 1) {
        scene.setStep(step);
        check(`${width} x ${height}, step ${step + 1}`);
        if (step === 2) {
          turnTo(0);
          check(`${width} x ${height}, step 3 from the side`);
          turnTo(14);
          check(`${width} x ${height}, step 3 with the first tip`);
        }
      }
      scene.dispose();
      expect(host.childElementCount, `${width} px after leaving`).toBe(0);
    }
    expect(problems).toEqual([]);
    expect(brokenPoints).toBe(0);
  });

  test('shows the words that the description of each step promises', () => {
    const steps = getChapterContent('ch10')?.steps ?? [];
    const expected: readonly (readonly string[])[] = [
      ['the round fish:', 'a jellyfish', 'slow fire', 'begins to shine'],
      ['fire of the Holy Ghost,', 'divine love', 'fire of hell,', 'burns without light', 'God himself', 'in this fire'],
      ['East', 'West', POLE_LABEL, 'heart of Mercurius,', 'hidden fire', 'magnet', 'mandala'],
      ['Echeneis, the remora', 'for Jung the self', 'magnet of the wise:', 'the teaching', 'the sea: for Jung the unconscious', 'the ship', 'stands still'],
      ['West, sunset', 'East, sunrise', 'Christ', 'the adversary', 'sent by God', 'before the creation'],
      ['silver and gold:', 'the opposites in one fish', 'two circles: a mandala', 'Lambspringk, an alchemist: spirit and soul', 'no proof of a link', 'the yoked fishes'],
    ];
    const scene = createMedusaScene(host, { reducedMotion: true });
    expected.forEach((names, step) => {
      scene.setStep(step);
      const labels = labelsOf(host);
      for (const name of names) expect(labels, `step ${step + 1}`).toContain(name);
      for (const label of labels) expect(steps[step].picture, `step ${step + 1}: "${label}"`).toContain(label);
    });
    scene.dispose();
  });

  test('says that the tiny fish holds the rudder', () => {
    const scene = createMedusaScene(host, { reducedMotion: true, initialStep: 3 });
    expect(readoutOf(host)).toContain('grips the rudder');
    expect(host.querySelector('svg')?.getAttribute('aria-label')).toContain('grips the rudder');
    scene.dispose();
  });

  test('draws a full picture for every step and says it in words as well', () => {
    const scene = createMedusaScene(host, { reducedMotion: true });
    const summaries = new Set<string>();
    const readouts = new Set<string>();
    for (let step = 0; step < STEP_COUNT; step += 1) {
      strokes = 0;
      scene.setStep(step);
      if (step === 0) window.dispatchEvent(new Event('resize'));
      expect(strokes, `step ${step + 1}`).toBeGreaterThan(150);
      summaries.add(host.querySelector('svg')?.getAttribute('aria-label') ?? '');
      readouts.add(readoutOf(host));
      expect((host.querySelector('.medusa__row') as HTMLElement).hidden, `step ${step + 1}`).toBe(step !== 2);
    }
    expect(summaries.size).toBe(STEP_COUNT);
    expect(readouts.size).toBe(STEP_COUNT);
    scene.dispose();
  });

  test('turns the jellyfish with the slider, the keys and the button', () => {
    const scene = createMedusaScene(host, { reducedMotion: true, initialStep: 2 });
    const slider = host.querySelector('input[type="range"]') as HTMLInputElement;
    const button = host.querySelector('button') as HTMLButtonElement;
    expect(host.querySelector('label')?.getAttribute('for')).toBe(slider.id);

    /* with reduced motion the step starts with its finished state: the globe */
    expect(readoutOf(host)).toContain('From above');
    expect(labelsOf(host)).toContain(POLE_LABEL);
    const arrows = () => Array.from(host.querySelectorAll('[data-layer="grip"] path')).filter(isShown);
    expect(arrows()).toHaveLength(0);

    turnTo(0);
    expect(arrows().length).toBeGreaterThan(0);
    expect(readoutOf(host)).toContain('From the side');
    expect(labelsOf(host)).toContain('the rim');
    expect(labelsOf(host).join(' ')).not.toContain('North Star');

    slider.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageUp', bubbles: true, cancelable: true }));
    slider.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
    expect(slider.value).toBe('24');
    expect(readoutOf(host)).toContain('Tipping');
    expect(slider.getAttribute('aria-valuetext')).toContain('Tipping');

    expect(button.textContent).toBe('From above');
    button.click();
    expect(slider.value).toBe('100');
    expect(readoutOf(host)).toContain('the rim is the horizon');
    expect(arrows()).toHaveLength(0);
    button.click();
    expect(slider.value).toBe('0');
    scene.dispose();
  });

  test('keeps the crown under the finger while it is pulled down', () => {
    for (const [width, height] of [
      [390, 273],
      [868, 599],
    ]) {
      setChartSize(width, height);
      const scene = createMedusaScene(host, { reducedMotion: true, initialStep: 2 });
      turnTo(0);
      const svg = host.querySelector('svg') as SVGSVGElement;
      const ring = host.querySelector('[data-handle="crown"]') as SVGElement;
      const heightOf = (): number => Number(ring.getAttribute('cy'));
      const start = heightOf();
      const press = (type: string, y: number, pointerId = 1): void => {
        const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: 0, clientY: y });
        (type === 'pointerdown' ? ring : svg).dispatchEvent(Object.assign(event, { pointerId }));
      };
      /* taken a little beside its middle, the ring must not jump */
      press('pointerdown', start + 5);
      press('pointerdown', height, 2);
      press('pointermove', start, 2);
      press('pointerup', start, 2);
      expect(heightOf()).toBeCloseTo(start, 1);
      const slider = host.querySelector('input') as HTMLInputElement;
      let before = 0;
      const middle = height / 2 + 10 * Math.min(width / 870, height / 600);
      for (let y = start + 4; y < middle; y += 4) {
        press('pointermove', y + 5);
        expect(Math.abs(heightOf() - y), `${width} px at ${y}`).toBeLessThan(0.6);
        expect(Number(slider.value)).toBeGreaterThanOrEqual(before);
        before = Number(slider.value);
      }
      press('pointermove', height);
      expect(slider.value).toBe('100');
      const point = labelBoxes(host).filter(({ text }) => /Pole|North Star|Mercurius|hidden fire/.test(text));
      expect(point.map(({ text }) => text).join(' ')).toBe(width === 390 ? 'Pole, North Star: hidden fire' : `${POLE_LABEL} heart of Mercurius, hidden fire`);
      expect(new Set(point.map(({ x0 }) => x0)).size).toBe(1);
      press('pointerup', height);
      press('pointermove', start);
      expect(slider.value, 'after letting go').toBe('100');
      /* a tap on the ring turns it as well, a cancelled touch does not */
      press('pointerdown', middle);
      press('pointercancel', middle);
      expect(slider.value, 'after a cancelled touch').toBe('100');
      press('pointerdown', middle);
      press('pointerup', middle);
      expect(slider.value, 'after a tap').toBe('0');
      scene.dispose();
    }
  });

  test('turns by itself when the visitor only reads, and stops as soon as the visitor takes over', () => {
    const waiting: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => waiting.push(callback));
    vi.stubGlobal('cancelAnimationFrame', () => undefined);
    let time = 0;
    const run = (milliseconds: number): void => {
      for (const end = time + milliseconds; time < end; ) {
        time += 20;
        for (const callback of waiting.splice(0)) callback(time);
      }
    };
    const scene = createMedusaScene(host, { reducedMotion: false, initialStep: 1 });
    run(100);
    scene.setStep(2);
    run(1900);
    expect(readoutOf(host)).toContain('From the side');
    expect(labelsOf(host)).toContain('the crown: pull it down');
    run(4600);
    expect(readoutOf(host)).toContain('From above');
    expect(labelsOf(host)).toContain(POLE_LABEL);

    scene.setStep(1);
    run(1500);
    scene.setStep(2);
    run(1400);
    turnTo(30);
    run(7000);
    expect((host.querySelector('input') as HTMLInputElement).value).toBe('30');

    /* reduced motion shows the finished state at once and asks for no further frame */
    scene.setReducedMotion(true);
    expect(readoutOf(host)).toContain('From above');
    waiting.length = 0;
    scene.setStep(3);
    expect(labelsOf(host)).toContain('Echeneis, the remora');
    expect(waiting).toHaveLength(0);
    scene.dispose();
  });

  test('leaves nothing behind', () => {
    const cancelled: number[] = [];
    let asked = 0;
    vi.stubGlobal('requestAnimationFrame', () => {
      asked += 1;
      return asked;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => cancelled.push(id));
    const observers: { disconnected: boolean }[] = [];
    class Observer {
      disconnected = false;
      constructor() {
        observers.push(this);
      }
      observe(): void {
        /* nothing to watch here */
      }
      disconnect(): void {
        this.disconnected = true;
      }
    }
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
    const added = vi.spyOn(SVGElement.prototype, 'addEventListener');
    const removed = vi.spyOn(SVGElement.prototype, 'removeEventListener');
    const scene = createMedusaScene(host, { reducedMotion: false });
    scene.setStep(2);
    expect(asked).toBeGreaterThan(0);
    scene.dispose();
    expect(host.childElementCount).toBe(0);
    expect(cancelled).toContain(asked);
    expect(observers).toHaveLength(2);
    expect(observers.every((observer) => observer.disconnected)).toBe(true);
    expect(removed.mock.calls.map((call) => call[0]).sort()).toEqual(added.mock.calls.map((call) => call[0]).sort());
    const frames = asked;
    scene.setStep(4);
    scene.setReducedMotion(true);
    scene.dispose();
    expect(asked).toBe(frames);
    expect(host.childElementCount).toBe(0);
    added.mockRestore();
    removed.mockRestore();
  });

  test('keeps names, ring and text when there is no canvas', () => {
    HTMLCanvasElement.prototype.getContext = (() => null) as unknown as typeof measure;
    const scene = createMedusaScene(host, { reducedMotion: true, initialStep: 2 });
    expect(labelsOf(host)).toContain(POLE_LABEL);
    expect(host.querySelector('[data-handle="crown"]')).not.toBeNull();
    scene.dispose();
  });
});

describe('the details of the engraving', () => {
  const stage = { width: 870, height: 600, unit: 1, weight: 1, time: 0, small: false };
  const cast = makeCast(stage.unit);

  test('the rays and five long tongues of fire share the center inside the bell', () => {
    const pen = new Pen(fakeContext());
    const bodies = vi.spyOn(pen, 'area');
    const lines = vi.spyOn(pen, 'line');
    const { r } = POSES[1];
    drawHell(pen, 0, 0, r, 1, 1, false, 0);
    const tongues = bodies.mock.calls.filter(([points]) => points[0] === 0 && points[1] === 0);
    expect(tongues).toHaveLength(5);
    const tips = tongues.map(([points]) => points.filter((_, i) => i % 2 === 1));
    expect(tips.every((ys) => Math.min(...ys) >= 0 && Math.max(...ys) > r)).toBe(true);
    expect(lines.mock.calls.every(([points, , color]) => points.length > 4 && color !== GOLD)).toBe(true);
    drawGlory(pen, 0, 0, r, () => r * 2, 1, 1, false);
    const rays = lines.mock.calls.filter(([points, , color]) => color === GOLD && points[0] === 0 && points[1] === 0);
    expect(rays.length).toBeGreaterThan(10);
    expect(rays.every(([points]) => points[3] < 0)).toBe(true);
  });

  test('the lower fish keeps the size of the upper fish but has a dark, densely hatched body', () => {
    const span = (sketch: typeof cast.nearFish) => {
      const xs = sketch.marks.flatMap((mark) => mark.points.filter((_, i) => i % 2 === 0));
      return Math.max(...xs) - Math.min(...xs);
    };
    expect(span(cast.nearFish)).toBeCloseTo(span(cast.farFish));
    const dark = cast.nearFish.marks.filter((mark) => mark.color === GRAY || mark.color === DEEP);
    const bright = cast.nearFish.marks.filter((mark) => mark.color === INK);
    expect(dark.length).toBeGreaterThan(cast.farFish.marks.length);
    expect(bright.length).toBeGreaterThan(1);
    expect(bright.length).toBeLessThan(10);
  });

  test('the ship carries a rudder at its stern, as bright as its sails and broad enough to be seen', () => {
    const blades = cast.ship.marks.filter(({ points, color, width }) => {
      const xs = points.filter((_, i) => i % 2 === 0);
      const ys = points.filter((_, i) => i % 2 === 1);
      return color === INK && width >= 1.4 && Math.max(...xs) < -90 && Math.max(...xs) - Math.min(...xs) > 24 && Math.min(...ys) > -20 && Math.max(...ys) > 25;
    });
    expect(blades).toHaveLength(1);
    const { points } = blades[0];
    /* the fish holds its foot, well inside the two corners */
    const foot = Math.max(...points.filter((_, i) => i % 2 === 1));
    const corners = points.filter((_, i) => i % 2 === 0 && points[i + 1] > foot - 0.5);
    expect(RUDDER_CONTACT[1]).toBeCloseTo(foot);
    expect(RUDDER_CONTACT[0]).toBeGreaterThan(Math.min(...corners) + 8);
    expect(RUDDER_CONTACT[0]).toBeLessThan(Math.max(...corners) - 8);
  });

  test('the sucker meets the rudder and the same fish appears enlarged below', () => {
    for (const small of [false, true]) {
      const pen = new Pen(fakeContext());
      const places = vi.spyOn(pen, 'play').mockImplementation(() => {});
      drawGreatSea(pen, { ...stage, small }, POSES[3], cast);
      const ship = places.mock.calls.find(([sketch]) => sketch === cast.ship)![1];
      const fish = places.mock.calls.filter(([sketch]) => sketch === cast.remora).map(([, place]) => place);
      expect(fish).toHaveLength(2);
      const [attached, enlarged] = fish;
      const length = REMORA_LENGTH * attached.size!;
      expect(attached.flip).toBe(true);
      expect(attached.x - length * (SUCKER.front + SUCKER.back) / 2).toBeCloseTo(ship.x + RUDDER_CONTACT[0] * ship.size!);
      expect(attached.y + length * SUCKER.top).toBeCloseTo(ship.y + RUDDER_CONTACT[1] * ship.size!);
      expect(enlarged.y).toBeGreaterThan(attached.y);
      expect(enlarged.size).toBeGreaterThan(attached.size!);
    }
  });

  test('one fine circle around the woman reaches the river and the other touches the far bank', () => {
    const pen = new Pen(fakeContext());
    const places = vi.spyOn(pen, 'play').mockImplementation(() => {});
    const lines = vi.spyOn(pen, 'line');
    drawRiver(pen, stage, { ...POSES[5], circles: 0.5 }, cast);
    const first = lines.mock.calls.filter(([, , color]) => color === GOLD);
    expect(first).toHaveLength(1);
    lines.mockClear();
    drawRiver(pen, stage, POSES[5], cast);
    const woman = places.mock.calls.find(([sketch]) => sketch === cast.woman)![1];
    const rings = lines.mock.calls.filter(([, , color]) => color === GOLD);
    expect(rings).toHaveLength(2);
    expect(rings[0][0]).toEqual(first[0][0]);
    const bank = stage.height / 2 + POSES[5].surface;
    const reaches = rings.map(([points, width, , alpha]) => {
      expect(width).toBeLessThan(1.5);
      expect(alpha).toBeLessThan(1);
      const xs = points.filter((_, i) => i % 2 === 0);
      const ys = points.filter((_, i) => i % 2 === 1);
      expect(Math.min(...xs)).toBeGreaterThan(0);
      expect(Math.max(...xs)).toBeLessThan(stage.width);
      expect(Math.min(...ys)).toBeGreaterThan(0);
      expect(Math.max(...ys)).toBeLessThan(stage.height);
      expect(Math.min(...xs)).toBeLessThan(woman.x);
      expect(Math.max(...xs)).toBeGreaterThan(woman.x);
      expect(Math.min(...ys)).toBeLessThan(woman.y);
      expect(Math.max(...ys)).toBeGreaterThan(woman.y);
      return Math.min(...ys);
    });
    expect(reaches[0]).toBeGreaterThan(bank);
    expect(reaches[1]).toBeCloseTo(bank);
  });
});

describe('the jellyfish that turns into a globe', () => {
  test('keeps the lobes all around the rim and fine cross marks in each canal', () => {
    const pen = new Pen(fakeContext());
    const lines = vi.spyOn(pen, 'line');
    const r = 210;
    drawCreature(pen, eyeAt(0, 0, r, 1), { time: 0, weight: 1, gather: 0.15, small: false });
    const lobes = lines.mock.calls.filter(([p, , color]) => {
      if (color !== INK || p.length <= 8) return false;
      return p.some((x, i) => i % 2 === 0 && Math.hypot(x, p[i + 1]) > r * 1.05);
    });
    expect(lobes).toHaveLength(32);
    const bars = lines.mock.calls.filter(([p, , color]) => color === GOLD && p.length === 4);
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      expect(bars.filter(([p]) => p[0] * x + p[1] * y > r / 2).length).toBeGreaterThan(5);
    }
  });

  test('shows its rim as a circle and its crown as the middle only from exactly above', () => {
    const above = eyeAt(400, 300, 200, 1);
    const [x, y] = crownOf(above);
    expect(x).toBeCloseTo(400, 6);
    expect(y).toBeCloseTo(300, 6);
    const rim = rimLine(above, 1);
    for (let i = 0; i < rim.length; i += 2) expect(Math.hypot(rim[i] - 400, rim[i + 1] - 300)).toBeCloseTo(200, 6);

    const side = eyeAt(400, 300, 200, 0);
    expect(crownOf(side)[1]).toBeLessThan(300 - 0.7 * 200);
    const heights = rimLine(side, 1).filter((_, index) => index % 2 === 1);
    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(200);
  });

  test('turns the four strong canals into the four directions', () => {
    const above = eyeAt(0, 0, 100, 1);
    const ends = [0, 90, 180, 270].map((direction) => onBell(above, 90, direction).slice(0, 2).map((value) => Math.round(value)));
    /* the Greenwich meridian points down, the East lies to the right, the West to the left */
    expect(ends.map((end) => end.map((value) => value + 0))).toEqual([[0, 100], [100, 0], [0, -100], [-100, 0]]);
  });

  test('is one true movement without a jump', () => {
    const points: readonly (readonly [number, number])[] = [[0, 0], [30, 40], [60, 130], [90, 0], [90, 200], [90, 290]];
    let before = points.map(([fromCrown, direction]) => onBell(eyeAt(0, 0, 200, 0), fromCrown, direction));
    let crown = crownOf(eyeAt(0, 0, 200, 0))[1];
    for (let turn = 0.005; turn <= 1.0001; turn += 0.005) {
      const eye = eyeAt(0, 0, 200, Math.min(1, turn));
      const now = points.map(([fromCrown, direction]) => onBell(eye, fromCrown, direction));
      now.forEach((point, index) => expect(Math.hypot(point[0] - before[index][0], point[1] - before[index][1])).toBeLessThan(5));
      const height = crownOf(eye)[1];
      expect(height).toBeGreaterThan(crown);
      crown = height;
      before = now;
    }
  });

  test('names each stage of the turn', () => {
    expect([0, 0.3, 0.7, 1].map((turn) => describeTurn(turn)[0])).toEqual(['From the side', 'Tipping', 'Almost above', 'From above']);
    /* the words speak of the gold and of the coasts only when they have come out of the ring, and then at once */
    for (let turn = 0; turn <= 1; turn += 0.01) {
      const [stage, text] = describeTurn(turn);
      if (text.includes('gold')) expect(goldReach(turn)).toBeGreaterThan(9);
      if (stage === 'From the side') expect(goldReach(turn)).toBeLessThan(10);
      if (text.includes('coasts')) expect(mapReach(turn)).toBeGreaterThan(18);
      if (stage === 'Tipping') expect(mapReach(turn)).toBeLessThan(22);
    }
  });

  test('carries the real coasts of the north', () => {
    const land: readonly (readonly [string, number, number])[] = [['Paris', 2.3, 48.9], ['Cairo', 31.2, 29.5], ['Moscow', 37.6, 55.8], ['Delhi', 77.2, 28.6], ['Denver', -105, 39.7], ['the ice of Greenland', -40, 72]];
    const water: readonly (readonly [string, number, number])[] = [['the Pole', 0, 89], ['the Atlantic', -40, 40], ['the Pacific', -170, 30], ['the Arabian Sea', 64, 15], ['the Black Sea', 34, 43.2], ['the Caspian Sea', 51, 42]];
    for (const [name, lon, lat] of land) expect(isLand(lon, lat), name).toBe(true);
    for (const [name, lon, lat] of water) expect(isLand(lon, lat), name).toBe(false);
    expect(mapRadius(90)).toBe(0);
    expect(mapRadius(0)).toBeCloseTo(1, 6);
    for (const line of seaLines(20)) expect(isLand(((((line.from + line.to) / 2 + 540) % 360) - 180), line.lat)).toBe(false);
  });
});
