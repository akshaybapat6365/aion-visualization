// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import Shell from '../../src/app/components/Shell';
import { getChapterContent } from '../../src/app/data/chapterContent';
import { estimateTextWidth, MIN_LABEL_SIZE } from '../../src/app/guided/sceneKit';
import createFishesScene, { notes } from '../../src/app/guided/scenes/fishes/fishesScene';
import GuidedChapterPage from '../../src/app/pages/GuidedChapterPage';
import rawContent from '../../src/data/aion-core/chapter-content.json';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const STEP_COUNT = 6;

interface LabelBox {
  key: string;
  text: string;
  size: number;
  rotated: boolean;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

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

function labelBoxes(svg: SVGSVGElement): LabelBox[] {
  return Array.from(svg.querySelectorAll('text'))
    .filter(isShown)
    .map((label) => {
      const text = label.textContent ?? '';
      const size = Number(label.getAttribute('font-size'));
      const width = estimateTextWidth(text, size, Number(label.getAttribute('font-weight') ?? 500));
      const x = Number(label.getAttribute('x'));
      const y = Number(label.getAttribute('y'));
      const anchor = label.getAttribute('text-anchor');
      const x0 = anchor === 'end' ? x - width : anchor === 'middle' ? x - width / 2 : x;
      return {
        key: label.getAttribute('data-label') ?? text,
        text,
        size,
        rotated: label.hasAttribute('transform'),
        x0,
        x1: x0 + width,
        y0: y - size * 0.82,
        y1: y + size * 0.24,
      };
    });
}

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
  [600, 372],
  [600, 380],
  [600, 396],
  [640, 272],
  [700, 320],
  [768, 400],
  [772, 472],
  [792, 544],
  [820, 320],
  [820, 384],
  [820, 508],
  [900, 544],
  [1000, 320],
  [1000, 560],
  [1024, 400],
];

describe('the picture of chapter 6', () => {
  let host: HTMLDivElement;

  beforeEach(() => {
    host = document.createElement('div');
    document.body.append(host);
  });

  afterEach(() => {
    host.remove();
    clearChartSize();
  });

  test('names every shape in readable type, inside the frame and without collisions, at every width and step', () => {
    const problems: string[] = [];
    for (const [width, height] of CHART_SIZES) {
      setChartSize(width, height);
      const scene = createFishesScene(host, { reducedMotion: true, currentYear: 2026 });
      for (let step = 0; step < STEP_COUNT; step += 1) {
        scene.setStep(step);
        const svg = host.querySelector('svg');
        expect(svg, `${width} px, step ${step + 1}`).not.toBeNull();
        const boxes = labelBoxes(svg as SVGSVGElement);
        expect(boxes.length, `${width} px, step ${step + 1}`).toBeGreaterThan(2);
        const where = `${width} x ${height}, step ${step + 1}`;
        for (const box of boxes) {
          if (box.size < MIN_LABEL_SIZE) problems.push(`${where}: "${box.text}" is set in ${box.size} px`);
          if (box.rotated) continue;
          if (box.x0 < 2 || box.x1 > width - 2 || box.y0 < 1 || box.y1 > height - 1) problems.push(`${where}: "${box.text}" leaves the frame`);
        }
        for (let first = 0; first < boxes.length; first += 1) {
          for (let second = first + 1; second < boxes.length; second += 1) {
            const a = boxes[first];
            const b = boxes[second];
            if (a.rotated || b.rotated) continue;
            if (a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1) problems.push(`${where}: "${a.text}" meets "${b.text}"`);
          }
        }
      }
      scene.dispose();
      expect(host.childElementCount, `${width} px after leaving`).toBe(0);
    }
    expect(problems).toEqual([]);
  });

  test('changes with every step', () => {
    setChartSize(792, 520);
    const scene = createFishesScene(host, { reducedMotion: true, currentYear: 2026 });
    const seen = new Set<string>();
    for (let step = 0; step < STEP_COUNT; step += 1) {
      scene.setStep(step);
      const labels = labelBoxes(host.querySelector('svg') as SVGSVGElement)
        .map((box) => box.text)
        .sort()
        .join('|');
      expect(seen.has(labels), `step ${step + 1}`).toBe(false);
      seen.add(labels);
    }
    scene.dispose();
  });

  test('moves the spring point with the keyboard and says where it stands', () => {
    setChartSize(792, 520);
    const scene = createFishesScene(host, { reducedMotion: true, currentYear: 2026, initialStep: 1 });
    const slider = host.querySelector('input[type="range"]') as HTMLInputElement;
    const readout = host.querySelector('.fishes__readout') as HTMLElement;
    expect(slider.getAttribute('aria-valuetext')).toBeTruthy();
    expect(host.querySelector('label')?.getAttribute('for')).toBe(slider.id);

    slider.value = '1';
    slider.dispatchEvent(new Event('input', { bubbles: true }));
    expect(readout.textContent).toContain('AD 1');
    expect(readout.textContent).toContain('the first fish');

    slider.value = '1100';
    slider.dispatchEvent(new Event('input', { bubbles: true }));
    expect(readout.textContent).toContain('AD 1100');
    expect(readout.textContent).toContain('the cord between the fishes');

    slider.value = '2600';
    slider.dispatchEvent(new Event('input', { bubbles: true }));
    expect(readout.textContent).toContain('the Water Carrier');

    slider.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageDown', bubbles: true, cancelable: true }));
    expect(readout.textContent).toContain('AD 2500');

    expect(host.querySelector('[data-handle="spring-point"]')).not.toBeNull();
    scene.dispose();
    expect(host.childElementCount).toBe(0);
  });

  test('keeps the first finger on the spring point and leaves the planets alone after a step change', () => {
    setChartSize(792, 520);
    const scene = createFishesScene(host, { reducedMotion: true, initialStep: 1 });
    const marker = host.querySelector('[data-handle="spring-point"]')!;
    const slider = host.querySelector('input')!;
    const point = (type: string, pointerId: number, clientX: number) =>
      marker.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, clientX }), { pointerId }));
    point('pointerdown', 1, 200);
    const year = slider.value;
    point('pointerdown', 2, 300);
    point('pointermove', 2, 750);
    point('pointerup', 2, 750);
    expect(slider.value).toBe(year);
    point('pointermove', 1, 750);
    expect(slider.value).not.toBe(year);
    scene.setStep(2);
    const day = slider.value;
    point('pointermove', 1, 20);
    expect(slider.value).toBe(day);
    expect(host.querySelector('.is-dragging')).toBeNull();
    scene.dispose();
  });

  test('runs through the months of 7 BC in the step on the two planets', () => {
    setChartSize(792, 520);
    const scene = createFishesScene(host, { reducedMotion: true, currentYear: 2026, initialStep: 2 });
    const slider = host.querySelector('input[type="range"]') as HTMLInputElement;
    const readout = host.querySelector('.fishes__readout') as HTMLElement;
    slider.value = '117';
    slider.dispatchEvent(new Event('input', { bubbles: true }));
    expect(readout.textContent).toContain('7 BC');
    expect(readout.textContent).toMatch(/May/);
    scene.dispose();
  });

  test('offers no moving playback when the visitor asks for reduced motion', () => {
    setChartSize(792, 520);
    const scene = createFishesScene(host, { reducedMotion: true, currentYear: 2026 });
    const play = host.querySelector('.fishes__play') as HTMLButtonElement;
    expect(play.hidden).toBe(true);
    scene.setReducedMotion(false);
    expect(play.hidden).toBe(false);
    scene.dispose();
  });

  test('says where its positions come from', () => {
    expect(notes.map((note) => note.label)).toEqual(['Stars', 'Spring point', 'Jupiter and Saturn', 'Fish outlines']);
    for (const note of notes) expect(note.text.trim().length).toBeGreaterThan(20);
  });
});

describe('the guided chapter page', () => {
  let container: HTMLDivElement;
  let root: Root;
  let scrollTo: ReturnType<typeof vi.fn>;
  let scrolled = 0;
  const stepTops = [900, 1300, 1700, 2100, 2500, 2900];
  const measure = Element.prototype.getBoundingClientRect;

  function box(top: number, left: number, width: number, height: number): DOMRect {
    return { top, left, width, height, bottom: top + height, right: left + width, x: left, y: top, toJSON: () => ({}) };
  }

  /** The wide layout: the picture on the left, the steps in a column on the right. */
  function placeBoxes() {
    Element.prototype.getBoundingClientRect = function getBoundingClientRect(this: Element): DOMRect {
      if (this.classList.contains('guided__step')) {
        const index = Array.from(this.parentElement?.children ?? []).indexOf(this);
        return box(stepTops[index] - scrolled, 820, 480, 380);
      }
      if (this.classList.contains('guided__figure')) return box(64, 24, 766, 636);
      if (this.classList.contains('guided__text')) return box(300 - scrolled, 820, 480, 3700);
      return box(0, 0, 0, 0);
    };
  }

  async function settle() {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 60));
    });
  }

  async function open(path: string, page: React.ReactNode) {
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={[path]}>
          <Shell>{page}</Shell>
        </MemoryRouter>,
      );
    });
    await settle();
  }

  beforeEach(() => {
    setChartSize(792, 520);
    scrolled = 0;
    placeBoxes();
    Object.defineProperty(window, 'scrollY', { configurable: true, get: () => scrolled });
    scrollTo = vi.fn();
    window.scrollTo = scrollTo as unknown as typeof window.scrollTo;
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    clearChartSize();
    Element.prototype.getBoundingClientRect = measure;
  });

  test('shows the question, the six steps and the picture of chapter 6', async () => {
    await open('/journey/chapter/ch6', <GuidedChapterPage chapterId="ch6" />);
    const content = getChapterContent('ch6');

    expect(container.querySelector('h1')?.textContent).toBe('The Sign of the Fishes');
    expect(container.querySelector('.guided__question')?.textContent).toBe(content?.question);
    expect(container.querySelectorAll('.guided__step')).toHaveLength(STEP_COUNT);
    expect(container.querySelector('.guided__strip-count')?.textContent).toBe('Step 1 of 6');
    expect(container.querySelector('.guided__strip-heading')?.textContent).toBe(content?.steps[0].heading);
    expect(container.querySelector('.guided__scene')?.getAttribute('data-state')).toBe('ready');
    expect(container.querySelector('.guided__scene-host svg[role="img"]')).not.toBeNull();
    expect(container.querySelectorAll('.guided__try')).toHaveLength(1);
    expect(container.querySelector('.guided__quote')?.textContent).toContain('¶148');
    expect(container.querySelectorAll('.guided__terms dt').length).toBe(content?.terms.length);
    expect(container.querySelectorAll('.guided__questions details')).toHaveLength(2);
    expect(container.querySelectorAll('.guided__links a').length).toBe(content?.links.length);
    expect(container.querySelector('.guided__pager a[rel="prev"]')?.getAttribute('href')).toBe('/journey/chapter/ch5');
    expect(container.querySelector('.guided__pager a[rel="next"]')?.getAttribute('href')).toBe('/journey/chapter/ch7');
  });

  test('keeps working remarks off the page', async () => {
    await open('/journey/chapter/ch6', <GuidedChapterPage chapterId="ch6" />);
    const raw = rawContent as unknown as { chapters: { id: string; unconfirmed?: unknown[] }[] };
    const remarks = raw.chapters.find((chapter) => chapter.id === 'ch6')?.unconfirmed ?? [];
    expect(remarks.length).toBeGreaterThan(0);
    const text = container.textContent ?? '';
    for (const remark of remarks) {
      const words = typeof remark === 'string' ? remark : JSON.stringify(remark);
      expect(text.includes(words.slice(0, 60))).toBe(false);
    }
  });

  test('follows the step that the visitor is reading and moves the picture with it', async () => {
    await open('/journey/chapter/ch6', <GuidedChapterPage chapterId="ch6" />);
    const steps = Array.from(container.querySelectorAll<HTMLElement>('.guided__step'));
    expect(container.querySelector('.fishes__readout')?.textContent).toContain('AD 1');

    scrolled = 1500;
    await act(async () => {
      window.dispatchEvent(new Event('scroll'));
    });
    await settle();
    expect(container.querySelector('.guided__strip-count')?.textContent).toBe('Step 3 of 6');
    expect(steps[2].classList.contains('is-active')).toBe(true);
    expect(steps[2].getAttribute('aria-current')).toBe('step');
    expect(container.querySelector('.fishes__readout')?.textContent).toContain('7 BC');

    await act(async () => {
      container.querySelector<HTMLButtonElement>('button[aria-label="Next step"]')?.click();
    });
    expect(scrollTo).toHaveBeenCalledTimes(1);
    const target = scrollTo.mock.calls[0][0] as ScrollToOptions;
    expect(target.top).toBeGreaterThan(1500);
    expect(target.top).toBeLessThan(2100);

    scrolled = 0;
    await act(async () => {
      window.dispatchEvent(new Event('scroll'));
    });
    await settle();
    expect(container.querySelector('.guided__strip-count')?.textContent).toBe('Step 1 of 6');
    expect(container.querySelector('button[aria-label="Previous step"]')?.getAttribute('aria-disabled')).toBe('true');
  });

  test('counts every press of the step button, even while the page is still on its way', async () => {
    await open('/journey/chapter/ch6', <GuidedChapterPage chapterId="ch6" />);
    await act(async () => {
      for (let i = 0; i < 3; i += 1) container.querySelector<HTMLButtonElement>('button[aria-label="Read step 1"]')?.click();
    });
    const places = scrollTo.mock.calls.map(([place]) => (place as ScrollToOptions).top ?? 0);
    expect(places.slice(1).map((place, index) => Math.round(place - places[index]))).toEqual([stepTops[1] - stepTops[0], stepTops[2] - stepTops[1]]);
  });

  test('lands a step just under the picture when the picture sits on top of the text', async () => {
    /* The phone layout: head, then the picture that sticks to the top, then the steps. */
    const pictureHeight = 400;
    Element.prototype.getBoundingClientRect = function getBoundingClientRect(this: Element): DOMRect {
      if (this.classList.contains('guided__step')) {
        const index = Array.from(this.parentElement?.children ?? []).indexOf(this);
        return box(stepTops[index] - scrolled, 0, 390, 380);
      }
      if (this.classList.contains('guided__figure')) return box(Math.max(0, 220 - scrolled), 0, 390, pictureHeight);
      if (this.classList.contains('guided__text')) return box(640 - scrolled, 0, 390, 3700);
      return box(0, 0, 0, 0);
    };
    await open('/journey/chapter/ch6', <GuidedChapterPage chapterId="ch6" />);

    for (const [step, name] of ['Read step 1', 'Next step'].entries()) {
      await act(async () => {
        container.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`)?.click();
      });
      const target = scrollTo.mock.calls[step][0] as ScrollToOptions;
      const landed = stepTops[step] - (target.top ?? 0);
      expect(landed).toBeGreaterThanOrEqual(pictureHeight);
      expect(landed).toBeLessThan(pictureHeight + 40);

      scrolled = target.top ?? 0;
      await act(async () => {
        window.dispatchEvent(new Event('scroll'));
      });
      await settle();
      expect(container.querySelector('.guided__strip-count')?.textContent).toBe(`Step ${step + 1} of 6`);
    }
  });

  test('clears the picture when the visitor leaves', async () => {
    await open('/journey/chapter/ch6', <GuidedChapterPage chapterId="ch6" />);
    const host = container.querySelector('.guided__scene-host') as HTMLElement;
    expect(host.childElementCount).toBe(1);

    const removed = vi.spyOn(window, 'removeEventListener');
    await act(async () => root.unmount());
    expect(host.childElementCount).toBe(0);
    expect(removed.mock.calls.map((call) => call[0])).toEqual(expect.arrayContaining(['scroll', 'resize']));
    removed.mockRestore();
    root = createRoot(container);
  });

  test('opens at the step that the address names, until the visitor moves', async () => {
    const places: (number | undefined)[] = [];
    window.scrollTo = ((place: ScrollToOptions) => places.push(place.top)) as typeof window.scrollTo;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function where(this: HTMLElement) {
      return { top: this.id === 'step-4' ? 2400 : 0, left: 0, right: 0, bottom: 0 } as DOMRect;
    });
    await open('/journey/chapter/ch6#step-4', <GuidedChapterPage chapterId="ch6" />);
    await vi.waitFor(() => expect(places.length).toBeGreaterThan(2));
    expect(new Set(places)).toEqual(new Set([2400 - (window.innerHeight * 0.45 - 48)]));
    window.dispatchEvent(new Event('wheel'));
    const count = places.length;
    await new Promise((done) => setTimeout(done, 80));
    expect(places).toHaveLength(count);
  });

  test('stands in the frame of a chapter, and the other pages do not', async () => {
    await open('/journey/chapter/ch6', <GuidedChapterPage chapterId="ch6" />);
    expect(container.querySelector('.app-shell')?.className).toBe('app-shell app-shell--guided');
    await act(async () => root.unmount());
    root = createRoot(container);
    await open('/chapters', <p />);
    expect(container.querySelector('.app-shell')?.className).toBe('app-shell');
  });
});
