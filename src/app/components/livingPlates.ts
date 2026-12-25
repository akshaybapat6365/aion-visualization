/*
 * A plate comes alive while the mouse rests on it or while it has the focus,
 * and on a screen for fingers while it stands in the middle. The scene of the
 * chapter is laid over the still picture in the same state, so nothing jumps;
 * then it begins to move. Only one plate lives at a time, and none on a
 * computer that turns out to be too slow for it.
 */

import { openPlate } from '../guided/plateScene';
import { PLATE_WIDTH, plateStep } from '../guided/plates';
import type { GuidedSceneHandle } from '../guided/types';
import type { ChapterId } from '../types';

/** Time in milliseconds that the mouse, the focus or the page must rest before a plate wakes. */
const REST = { mouse: 280, focus: 700, page: 500 };
const FADE = 350;
/** Slower than this many milliseconds for one picture is not smooth any more. */
const SLOW = 42;
/** Scenes that have no movement of their own. */
const STILL = new Set<string>(['ch6']);

interface Living {
  plate: HTMLElement;
  sleep(): void;
}

let living: Living | null = null;
let tooSlow = false;

export function sleepPlate(): void {
  living?.sleep();
}

export function wakePlate(plate: HTMLElement): void {
  if (living?.plate === plate) return;
  sleepPlate();
  const id = plate.dataset.plate as ChapterId | undefined;
  if (!id || STILL.has(id) || tooSlow || document.hidden) return;
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  if (connection?.saveData || !still || still.matches) return;

  const wide = plate.clientWidth;
  const gone = new AbortController();
  const layer = document.createElement('div');
  layer.className = 'plate__living';
  layer.setAttribute('aria-hidden', 'true');
  layer.inert = true;
  layer.style.transform = `scale(${wide / PLATE_WIDTH})`;
  const host = document.createElement('div');
  layer.append(host);
  let scene: GuidedSceneHandle | null = null;
  let timer = 0;
  let frame = 0;

  const onMotion = (): void => {
    if (still.matches) self.sleep();
  };
  const self: Living = {
    plate,
    sleep() {
      if (gone.signal.aborted) return;
      if (living === self) living = null;
      still.removeEventListener('change', onMotion);
      gone.abort();
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
      layer.classList.remove('is-awake');
      const remove = (): void => {
        scene?.dispose();
        layer.remove();
      };
      if (still.matches) remove();
      else window.setTimeout(remove, FADE);
    },
  };
  living = self;
  still.addEventListener('change', onMotion);

  /** Looks for a while at how long the pictures take, and gives up if they come too slowly. */
  const watch = (): void => {
    const spans: number[] = [];
    let last = 0;
    const look = (now: number): void => {
      if (last) spans.push(now - last);
      last = now;
      if (spans.length < 45) {
        frame = requestAnimationFrame(look);
        return;
      }
      spans.sort((a, b) => a - b);
      if (spans[30] > SLOW) {
        tooSlow = true;
        self.sleep();
      }
    };
    frame = requestAnimationFrame(look);
  };

  plate.append(layer);
  openPlate(host, id, plateStep(id), { pixelRatio: (wide / PLATE_WIDTH) * Math.min(3, window.devicePixelRatio || 1), signal: gone.signal }).then(
    (handle) => {
      if (!handle || gone.signal.aborted) return handle?.dispose();
      scene = handle;
      /* first the same still picture, and only when it covers the old one the movement */
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          layer.classList.add('is-awake');
          timer = window.setTimeout(() => {
            handle.setReducedMotion(false);
            watch();
          }, FADE);
        });
      });
    },
    () => self.sleep(),
  );
}

/** Watches the plates inside `root`. A plate belongs to the nearest element with `data-card`. */
export function watchPlates(root: HTMLElement): () => void {
  let timer = 0;
  let resting: HTMLElement | null = null;
  const plateIn = (target: EventTarget | null): HTMLElement | null =>
    (target instanceof Element ? target.closest('[data-card]')?.querySelector<HTMLElement>('[data-plate]') : null) ?? null;

  const rest = (plate: HTMLElement | null, wait: number): void => {
    if (plate === resting) return;
    resting = plate;
    window.clearTimeout(timer);
    if (living && living.plate !== plate) sleepPlate();
    if (plate) timer = window.setTimeout(() => wakePlate(plate), wait);
  };

  /* whoever uses the keys has left the mouse lying: it does not count again before it moves */
  let byKeys = false;
  const onKey = (): void => {
    byKeys = true;
  };
  const onOver = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse' && !event.buttons && !byKeys) rest(plateIn(event.target), REST.mouse);
  };
  const onMove = (event: PointerEvent): void => {
    if (!byKeys) return;
    byKeys = false;
    onOver(event);
  };
  const onLeave = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse') rest(plateIn(document.activeElement), REST.mouse);
  };
  const onFocus = (event: FocusEvent): void => {
    if (event.target instanceof Element && event.target.matches(':focus-visible')) rest(plateIn(event.target), REST.focus);
  };
  const onBlur = (): void => rest(null, 0);
  const onHide = (): void => {
    if (document.hidden) rest(null, 0);
  };
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const onMotion = (): void => {
    window.clearTimeout(timer);
    if (!still?.matches && resting) {
      const plate = resting;
      timer = window.setTimeout(() => wakePlate(plate), byKeys ? REST.focus : REST.mouse);
    }
  };

  /* fingers: whatever stands in the middle once the page has come to rest */
  const byFinger = typeof window.matchMedia === 'function' && window.matchMedia('(hover: none)').matches;
  let settle = 0;
  const middle = (): void => {
    let best: HTMLElement | null = null;
    let least = 0.26;
    for (const plate of root.querySelectorAll<HTMLElement>('[data-plate]')) {
      const { left, top, width, height } = plate.getBoundingClientRect();
      const away = Math.hypot((left + width / 2) / window.innerWidth - 0.5, (top + height / 2) / window.innerHeight - 0.5);
      if (away < least) {
        least = away;
        best = plate;
      }
    }
    rest(best, 0);
  };
  const onScroll = (): void => {
    window.clearTimeout(settle);
    settle = window.setTimeout(middle, REST.page);
    if (!living) return;
    const { left, top, width, height } = living.plate.getBoundingClientRect();
    const away = Math.hypot((left + width / 2) / window.innerWidth - 0.5, (top + height / 2) / window.innerHeight - 0.5);
    if (away > 0.32) rest(null, 0);
  };

  still?.addEventListener?.('change', onMotion);
  root.addEventListener('pointerover', onOver);
  root.addEventListener('pointermove', onMove, { passive: true });
  root.addEventListener('pointerleave', onLeave);
  root.addEventListener('focusin', onFocus);
  root.addEventListener('focusout', onBlur);
  document.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onHide);
  window.addEventListener('resize', onBlur);
  if (byFinger) {
    /* in the capture phase the page also hears the strip, whose own scrolling does not bubble */
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    settle = window.setTimeout(middle, REST.page);
  }

  return () => {
    window.clearTimeout(timer);
    window.clearTimeout(settle);
    still?.removeEventListener?.('change', onMotion);
    root.removeEventListener('pointerover', onOver);
    root.removeEventListener('pointermove', onMove);
    root.removeEventListener('pointerleave', onLeave);
    root.removeEventListener('focusin', onFocus);
    root.removeEventListener('focusout', onBlur);
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('visibilitychange', onHide);
    window.removeEventListener('resize', onBlur);
    document.removeEventListener('scroll', onScroll, { capture: true });
    sleepPlate();
  };
}
