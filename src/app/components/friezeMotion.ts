/*
 * The hand on the strip: pulls it with the mouse, lets it run out and come to
 * rest with a plate in its place, moves it with the wheel, the buttons and the
 * keys, and lets the numbers on the gold thread swing after it.
 */

import { followPointer } from '../guided/sceneKit';

const REDUCED = '(prefers-reduced-motion: reduce)';
/** The wheel takes the strip only after the page has stood still for so many milliseconds. */
const PAGE_REST = 320;

/** Bends the thread under a field that is `wide` pixels wide; `swing` runs from -1 to 1. */
export type Thread = (field: HTMLElement, swing: number, wide: number) => void;

export interface Frieze {
  readonly held: boolean;
  drop(): void;
  /** Moves back (-1) or forward (1), by as many plates as are to be seen if no number is given. */
  step(way: -1 | 1, plates?: number): void;
  /** Glides until the field with this number stands in its place. */
  show(index: number): void;
  dispose(): void;
}

/** A turned wheel, not two fingers on a touchpad: those send the same number three times over. */
export function isWheel(event: WheelEvent): boolean {
  if (event.deltaMode !== 0) return true;
  const { wheelDeltaY } = event as WheelEvent & { wheelDeltaY?: number };
  return Boolean(wheelDeltaY) && Math.abs((wheelDeltaY as number) + 3 * event.deltaY) > 1;
}

/** `onMove` hears how far the strip has moved and how far it can go. */
export function moveFrieze(strip: HTMLElement, bend: Thread, onMove: (left: number, end: number) => void): Frieze {
  const fields = Array.from(strip.querySelectorAll<HTMLElement>('[data-card]'));
  const still = typeof window.matchMedia === 'function' ? window.matchMedia(REDUCED) : null;
  const byFinger = typeof window.matchMedia === 'function' && window.matchMedia('(hover: none)').matches;
  const clean: (() => void)[] = [];
  const listen = (target: EventTarget, name: string, handler: (event: never) => void, options?: AddEventListenerOptions): void => {
    target.addEventListener(name, handler as EventListener, options);
    clean.push(() => target.removeEventListener(name, handler as EventListener, options));
  };

  /* the measures are taken once for each size of the window, not while the strip moves */
  let room = 0;
  let long = 0;
  let spots: { left: number; wide: number }[] = [];
  const measure = (): void => {
    room = strip.clientWidth;
    long = strip.scrollWidth - room;
    spots = fields.map((field) => ({ left: field.offsetLeft, wide: field.offsetWidth }));
  };
  const end = (): number => long;
  /** Where the strip must stand for a field: in the middle of a narrow window, at the left margin of a wide one. */
  const placeOf = ({ left, wide }: { left: number; wide: number }): number =>
    Math.min(end(), Math.max(0, wide > room * 0.52 ? left + wide / 2 - room / 2 : left - room * 0.055));
  const places = (): number[] => [0, ...spots.map(placeOf), end()].filter((place, index, all) => all.indexOf(place) === index);

  /* ---------- gliding ---------- */

  let glide = 0;
  let smooth = false;
  let goal = strip.scrollLeft;
  const stop = (): void => {
    cancelAnimationFrame(glide);
    glide = 0;
    if (smooth) strip.scrollTo({ left: strip.scrollLeft, behavior: 'instant' });
    smooth = false;
  };
  listen(strip, 'scrollend', () => { smooth = false; });
  const glideTo = (place: number, time = 620): void => {
    stop();
    goal = Math.min(end(), Math.max(0, place));
    if (byFinger || still?.matches || typeof strip.scrollTo !== 'function') {
      if (typeof strip.scrollTo === 'function') {
        smooth = !still?.matches;
        strip.scrollTo({ left: goal, behavior: smooth ? 'smooth' : 'instant' });
      } else strip.scrollLeft = goal;
      return;
    }
    const from = strip.scrollLeft;
    const start = performance.now();
    const go = (now: number): void => {
      const t = Math.min(1, (now - start) / time);
      strip.scrollLeft = from + (goal - from) * (1 - (1 - t) ** 3.2);
      glide = t < 1 ? requestAnimationFrame(go) : 0;
    };
    glide = requestAnimationFrame(go);
  };
  const nearest = (place: number, stops = places()): number => stops.reduce((best, spot) => (Math.abs(spot - place) < Math.abs(best - place) ? spot : best), Infinity);

  const step = (way: -1 | 1, plates = Math.max(1, Math.floor((room * 0.95) / (spots[0]?.wide || room || 1)))): void => {
    const here = glide ? goal : strip.scrollLeft;
    const all = places();
    const ahead = way > 0 ? all.filter((place) => place > here + 8) : all.filter((place) => place < here - 8).reverse();
    glideTo(ahead[Math.min(plates, ahead.length) - 1] ?? (way > 0 ? end() : 0));
  };

  const show = (index: number): void => {
    if (!spots[index]) return;
    const place = placeOf(spots[index]);
    glideTo(place, Math.min(1600, 520 + Math.abs(place - strip.scrollLeft) * 0.3));
  };

  /* ---------- the mouse ---------- */

  let pulled = false;
  listen(strip, 'dragstart', (event: DragEvent) => event.preventDefault());
  const hand = followPointer(strip, {
    press(event) {
      pulled = false;
      stop();
      /* A finger scrolls the strip natively. */
      if (event.pointerType !== 'mouse') return null;
      return { x: event.clientX, left: strip.scrollLeft, trail: [{ x: event.clientX, time: event.timeStamp }] };
    },
    move(event, hold) {
      const way = event.clientX - hold.x;
      if (!pulled && Math.abs(way) > 5) {
        pulled = true;
        strip.classList.add('is-pulled');
      }
      if (!pulled) return;
      strip.scrollLeft = hold.left - way;
      const { trail } = hold;
      trail.push({ x: event.clientX, time: event.timeStamp });
      while (trail.length > 2 && event.timeStamp - trail[0].time > 90) trail.shift();
    },
    release({ trail }, up) {
      strip.classList.remove('is-pulled');
      if (!up) {
        pulled = false;
        return;
      }
      if (!pulled) {
        /* Capture can send a click back to a link even after the mouse left it. */
        if (document.elementFromPoint && up.target instanceof Element) pulled = !up.target.contains(document.elementFromPoint(up.clientX, up.clientY));
        return;
      }
      const first = trail[0];
      const last = trail[trail.length - 1];
      const pace = up.timeStamp - last.time > 80 ? 0 : (last.x - first.x) / Math.max(16, last.time - first.time);
      const rest = nearest(strip.scrollLeft - pace * 380);
      glideTo(rest, Math.min(1100, 480 + Math.abs(rest - strip.scrollLeft) * 0.7));
    },
  });
  /* the click at the end of a pull opens nothing */
  listen(strip, 'click', (event: MouseEvent) => {
    if (!pulled && !hand.held) return;
    event.preventDefault();
    event.stopPropagation();
    if (!hand.held) pulled = false;
  }, { capture: true });

  /* ---------- the wheel ---------- */

  let pageMoved = -Infinity;
  let wound = { way: 0, time: 0 };
  listen(window, 'scroll', () => {
    pageMoved = performance.now();
  }, { passive: true });
  listen(strip, 'wheel', (event: WheelEvent) => {
    if (event.shiftKey || event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return stop();
    const now = performance.now();
    if (!isWheel(event) || now - pageMoved < PAGE_REST) return undefined;
    const here = glide ? goal : strip.scrollLeft;
    const way = event.deltaMode === 1 ? event.deltaY * 34 : event.deltaY;
    if ((way > 0 && here >= end() - 1) || (way < 0 && here <= 1)) return undefined;
    event.preventDefault();
    /* one notch, one plate */
    wound = { way: way + (now - wound.time < 200 ? wound.way : 0), time: now };
    if (Math.abs(wound.way) < 50) return undefined;
    wound.way = 0;
    step(way > 0 ? 1 : -1, 1);
    return undefined;
  }, { passive: false });

  /* ---------- the keys ---------- */

  const linkOf = (field: HTMLElement | undefined): HTMLElement | null => field?.querySelector<HTMLElement>('a, button') ?? null;
  listen(strip, 'keydown', (event: KeyboardEvent) => {
    const here = fields.findIndex((field) => field.contains(event.target as Node));
    if (here < 0 || event.altKey || event.ctrlKey || event.metaKey) return;
    const next = { ArrowRight: here + 1, ArrowLeft: here - 1, Home: 0, End: fields.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    linkOf(fields[next])?.focus({ preventScroll: true });
  });
  listen(strip, 'focusin', (event: FocusEvent) => {
    const field = fields.find((entry) => entry.contains(event.target as Node));
    if (!field || hand.held || !(event.target as Element).matches(':focus-visible')) return;
    glideTo(placeOf(spots[fields.indexOf(field)]));
    /* the keyboard brings the whole picture into the window, not only its title */
    const { top, bottom, height } = field.getBoundingClientRect();
    if (top >= 64 && bottom <= window.innerHeight) return;
    window.scrollBy({ top: top - Math.max(76, (window.innerHeight - height) / 2), behavior: still?.matches ? 'instant' : 'smooth' });
  });

  /* ---------- the thread ---------- */

  const pendulums = [0, 1, 2].map((index) => ({ angle: 0, speed: 0, pull: 0.0058 + index * 0.0009 }));
  let swinging = 0;
  let before = { left: strip.scrollLeft, time: 0, pace: 0 };
  const swing = (now: number): void => {
    const span = Math.min(40, Math.max(8, now - before.time || 16));
    const pace = (strip.scrollLeft - before.left) / span;
    const jolt = Math.max(-0.5, Math.min(0.5, pace - before.pace));
    before = { left: strip.scrollLeft, time: now, pace };
    let awake = Math.abs(pace) > 0.002;
    for (const one of pendulums) {
      one.speed += jolt * 0.003;
      for (let part = 0; part < 4; part += 1) {
        one.speed += (-one.pull * one.pull * one.angle - 0.0021 * one.speed) * (span / 4);
        one.angle += one.speed * (span / 4);
      }
      one.angle = Math.max(-1, Math.min(1, one.angle));
      if (Math.abs(one.angle) > 0.004 || Math.abs(one.speed) > 0.00002) awake = true;
    }
    const { left } = before;
    spots.forEach((spot, index) => {
      if (spot.left + spot.wide > left - 40 && spot.left < left + room + 40) bend(fields[index], awake ? pendulums[index % 3].angle : 0, spot.wide);
    });
    swinging = awake ? requestAnimationFrame(swing) : 0;
  };

  const tell = (): void => onMove(strip.scrollLeft, end());
  listen(strip, 'scroll', () => {
    tell();
    if (swinging || still?.matches) return;
    before = { left: before.left, time: performance.now() - 16, pace: 0 };
    swinging = requestAnimationFrame(swing);
  }, { passive: true });
  if (still?.addEventListener) listen(still, 'change', () => {
    if (!still.matches) return;
    hand.drop();
    stop();
    cancelAnimationFrame(swinging);
    swinging = 0;
    before = { left: strip.scrollLeft, time: 0, pace: 0 };
    for (const one of pendulums) one.angle = one.speed = 0;
    spots.forEach((spot, index) => bend(fields[index], 0, spot.wide));
  });
  listen(window, 'resize', () => {
    const snap = glide || smooth;
    stop();
    measure();
    if (snap) {
      const centers = spots.map(({ left, wide }) => left + (wide - room) / 2);
      strip.scrollLeft = nearest(strip.scrollLeft, [0, ...centers, end()]);
    }
    tell();
  });
  measure();
  tell();

  return {
    get held() { return !!hand.held; },
    drop: hand.drop,
    step,
    show,
    dispose() {
      hand.dispose();
      stop();
      cancelAnimationFrame(swinging);
      clean.forEach((remove) => remove());
    },
  };
}
