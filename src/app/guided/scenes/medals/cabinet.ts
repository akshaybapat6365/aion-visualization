/*
 * The medals that lie in the cabinet are still pictures. They are printed one
 * after the other, those near the window first, so that the page never waits.
 */

import type { MedalRecord, Side } from '../../../data/medals';
import { REACH, loadLetters, printMedal } from './print';

/** Where a medal lies in the window: its middle, its width and how it is turned (in radians). */
export interface Place {
  x: number;
  y: number;
  wide: number;
  lean: number;
}

export interface Cabinet {
  /** Prints again what has changed: another side lies up, or the window has another width. */
  refresh(): void;
  /** Nothing is printed while a medal is in the hand, so that it moves smoothly. */
  pause(flag: boolean): void;
  placeOf(id: string): Place | null;
  /** The print of a medal, if that side lies up and is ready. `data-tilt` says how far the drawing is turned. */
  printOf(id: string, side: Side): HTMLCanvasElement | null;
  dispose(): void;
}

/** Every canvas with `data-medal` and `data-side` under `root` gets its picture. */
export function hangMedals(root: HTMLElement, medals: readonly MedalRecord[]): Cabinet {
  const canvases = Array.from(root.querySelectorAll<HTMLCanvasElement>('canvas[data-medal]'));
  const near = new Set<HTMLCanvasElement>();
  const printed = new Map<HTMLCanvasElement, string>();
  let timer = 0;
  let ready = false;
  let gone = false;
  let paused = false;

  const leanOf = (canvas: HTMLCanvasElement): number => (Number.parseFloat(getComputedStyle(canvas).getPropertyValue('--lean')) || 0) * (Math.PI / 180);
  const stateOf = (canvas: HTMLCanvasElement): string => `${canvas.dataset.side} ${canvas.offsetWidth}`;
  const work = (): void => {
    timer = 0;
    if (gone || !ready || paused) return;
    const open = canvases.filter((canvas) => canvas.offsetWidth > 0 && printed.get(canvas) !== stateOf(canvas));
    /* first what is near the window, then the others at leisure */
    const next = open.find((canvas) => near.has(canvas)) ?? open[0];
    if (!next) return;
    const medal = medals.find(({ id }) => id === next.dataset.medal);
    printed.set(next, stateOf(next));
    const tilt = leanOf(next);
    next.dataset.tilt = tilt.toFixed(5);
    if (medal && printMedal(next, medal, next.dataset.side as Side, next.offsetWidth, true, tilt)) next.classList.add('is-printed');
    timer = window.setTimeout(work, near.has(next) ? 16 : 160);
  };
  const refresh = (): void => {
    if (!timer && !gone) timer = window.setTimeout(work, 0);
  };
  let later = 0;
  const resized = (): void => {
    window.clearTimeout(later);
    later = window.setTimeout(refresh, 160);
  };

  const sight = typeof IntersectionObserver === 'function'
    ? new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        if (isIntersecting) near.add(target as HTMLCanvasElement);
        else near.delete(target as HTMLCanvasElement);
      }
      refresh();
    }, { rootMargin: '700px 0px' })
    : null;
  canvases.forEach((canvas) => sight?.observe(canvas));
  window.addEventListener('resize', resized);
  void loadLetters().then(() => {
    ready = true;
    refresh();
  });

  const find = (id: string): HTMLCanvasElement | undefined => canvases.find((canvas) => canvas.dataset.medal === id);
  return {
    refresh,
    pause(flag) {
      paused = flag;
      if (!flag) refresh();
    },
    placeOf(id) {
      const canvas = find(id);
      const box = canvas?.getBoundingClientRect();
      if (!canvas || !box?.width) return null;
      return { x: box.left + box.width / 2, y: box.top + box.height / 2, wide: canvas.offsetWidth * (REACH.face / REACH.lying), lean: leanOf(canvas) };
    },
    printOf(id, side) {
      const canvas = find(id);
      return canvas && printed.get(canvas) === `${side} ${canvas.offsetWidth}` ? canvas : null;
    },
    dispose() {
      gone = true;
      window.clearTimeout(timer);
      window.clearTimeout(later);
      sight?.disconnect();
      window.removeEventListener('resize', resized);
      for (const canvas of canvases) {
        canvas.width = 0;
        canvas.height = 0;
      }
    },
  };
}
