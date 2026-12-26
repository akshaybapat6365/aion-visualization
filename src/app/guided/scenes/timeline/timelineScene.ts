/*
 * Two thousand years on one strip. The strip is a real scroller, so a finger,
 * the wheel and the keys move it as they move everything else; the picture
 * itself is one canvas that stays in the window and is painted for the place
 * under the needle.
 */

import { moveFrieze } from '../../../components/friezeMotion';
import type { Frieze as Motion } from '../../../components/friezeMotion';
import { GOLD, LABEL_FONT, followPointer } from '../../sceneKit';
import type { GuidedSceneHandle, GuidedSceneOptions } from '../../types';
import { FAR_TILE, THINGS, TILE, farHills, ground } from './land';
import type { Thing } from './land';
import { rings } from './modern';
import { FINGER, ROWS, drawOverview, drawScale, putOverview } from './scale';
import type { OverviewSize } from './scale';
import { Shelf } from './shelf';
import { Sky } from './sky';
import { Burin, clamp } from './tools';
import { EVENTS, LAST, PLACES, nearestEvent, xOf, yearAt, yearName, yearOfShare } from './years';

import './timeline.css';

export interface TimelineOptions extends GuidedSceneOptions {
  /** Place for the overview of all centuries; without it the overview stands above the strip. */
  overview?: HTMLElement;
  /** Hears which event is under the needle, and whether the strip has come to rest there. */
  onStep?: (index: number, atRest: boolean) => void;
}

/** Hills far away move at half the pace of the land. */
const FAR = 0.5;
/** Time for printing plates in one frame, in milliseconds. */
const PRINT_TIME = 9;
const LETTERS = `400 13px ${LABEL_FONT}`;

const smooth = (low: number, high: number, value: number): number => {
  const t = clamp((value - low) / (high - low));
  return t * t * (3 - 2 * t);
};

function element<K extends keyof HTMLElementTagNameMap>(tag: K, name: string, parent: HTMLElement): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = name;
  parent.append(node);
  return node;
}

export default function createTimeline(host: HTMLElement, options: TimelineOptions): GuidedSceneHandle {
  let reduced = options.reducedMotion;
  let active = clamp(Math.round(options.initialStep ?? 0), 0, EVENTS.length - 1);
  const clean: (() => void)[] = [];
  const listen = <E extends Event>(target: EventTarget, name: string, handler: (event: E) => void, settings?: AddEventListenerOptions): void => {
    target.addEventListener(name, handler as EventListener, settings);
    clean.push(() => target.removeEventListener(name, handler as EventListener, settings));
  };

  /* ---------- the parts of the page ---------- */

  const guide = element('div', 'years__guide', options.overview ?? host);
  guide.tabIndex = 0;
  guide.setAttribute('role', 'slider');
  guide.setAttribute('aria-label', 'All centuries');
  guide.setAttribute('aria-valuemin', '1');
  guide.setAttribute('aria-valuemax', String(EVENTS.length));
  const small = element('canvas', 'years__small', guide);
  small.setAttribute('aria-hidden', 'true');

  const strip = element('div', 'years__strip', host);
  strip.setAttribute('role', 'group');
  strip.setAttribute('aria-label', 'Strip of the years. Arrow keys go from event to event.');
  const world = element('div', 'years__world', strip);
  const canvas = element('canvas', 'years__picture', world);
  canvas.setAttribute('aria-hidden', 'true');
  const marks = EVENTS.map((event, index) => {
    const field = element('div', 'years__field', world);
    field.dataset.card = '';
    const mark = element('button', 'years__mark', field);
    mark.type = 'button';
    mark.tabIndex = -1;
    mark.setAttribute('aria-label', `${event.date}: ${event.title}`);
    listen(mark, 'click', () => go(index));
    return { field, mark };
  });

  const ctx = canvas.getContext('2d');
  const smallCtx = small.getContext('2d');

  /* ---------- measures ---------- */

  let wide = 0;
  let high = 0;
  let k = 1;
  let x = PLACES[active];
  let sway = 0;
  let shelf = new Shelf(1);
  let sky: Sky | null = null;
  let motion: Motion | null = null;
  let over: OverviewSize = { wide: 0, high: 0, edge: 18 };
  let ratio = 1;
  let ready = false;

  /* ---------- which event ---------- */

  /** An event that was asked for; on the way there the others are passed over. */
  let goal = -1;
  let touching = false;
  const held = (): boolean => touching || !!motion?.held || !!scrub.held?.on;
  let rest = 0;

  const mark = (): void => {
    marks.forEach((entry, index) => {
      const on = index === active;
      entry.mark.tabIndex = on ? 0 : -1;
      if (on) entry.mark.setAttribute('aria-current', 'true');
      else entry.mark.removeAttribute('aria-current');
    });
    guide.setAttribute('aria-valuenow', String(active + 1));
    guide.setAttribute('aria-valuetext', `${EVENTS[active].date}: ${EVENTS[active].title}`);
  };
  const choose = (index: number, atRest: boolean): void => {
    if (index === active && !atRest) return;
    active = index;
    mark();
    request();
    options.onStep?.(active, atRest);
  };
  const settle = (): void => {
    if (held()) {
      rest = window.setTimeout(settle, 160);
      return;
    }
    if (Math.abs(PLACES[active] * k - strip.scrollLeft) > 2 && ready) {
      goal = active;
      motion?.show(active);
      rest = window.setTimeout(settle, 700);
      return;
    }
    goal = -1;
    host.classList.remove('is-moving');
    strip.classList.remove('is-led');
    choose(active, true);
  };
  const moved = (left: number): void => {
    if (!ready) return;
    x = left / k;
    host.classList.add('is-moving');
    choose(goal >= 0 ? goal : nearestEvent(x), false);
    window.clearTimeout(rest);
    rest = window.setTimeout(settle, 170);
    request();
  };
  function go(index: number): void {
    const next = clamp(index, 0, EVENTS.length - 1);
    goal = next;
    choose(next, false);
    motion?.show(next);
    window.clearTimeout(rest);
    rest = window.setTimeout(settle, 220);
  }

  /* ---------- painting ---------- */

  let frame = 0;
  function request(): void {
    if (!frame && ctx) frame = requestAnimationFrame(paint);
  }

  const lightOf = (thing: Thing): number => {
    const far = Math.max(0, Math.abs(thing.x - x) - thing.half * 0.8);
    return 1 - smooth(8, 150, far);
  };

  const paint = (): void => {
    frame = 0;
    if (!ctx || !sky || !wide) return;
    const start = performance.now();
    const cx = wide / 2;
    const floor = ROWS.ground * k;
    const put = (place: number): number => cx + (place - x) * k;
    const near = wide / k;

    /* print what is to be seen, the middle first, and then what comes next */
    const wanted: { key: string; far: number }[] = sky.prints().map((key, index) => ({ key, far: index ? 40 + index : 0 }));
    const things = THINGS.filter((thing) => Math.abs(thing.x - x) < near + 200);
    for (const thing of things) wanted.push({ key: thing.id, far: Math.abs(thing.x - x) });
    if (x > xOf(1940)) wanted.push({ key: 'ripples', far: 90 });
    const tiles: number[] = [];
    for (let index = Math.floor((x - near / 2) / TILE); index * TILE < x + near / 2; index += 1) tiles.push(index);
    const hills: number[] = [];
    for (let index = Math.floor((x * FAR - near / 2) / FAR_TILE); index * FAR_TILE < x * FAR + near / 2; index += 1) hills.push(index);
    for (const index of tiles) {
      shelf.put(`ground${index}`, () => plateOf((b) => ground(b, index)), ['dim']);
      wanted.push({ key: `ground${index}`, far: 60 });
    }
    for (const index of hills) {
      shelf.put(`hills${index}`, () => plateOf((b) => farHills(b, index)), ['far']);
      wanted.push({ key: `hills${index}`, far: 30 });
    }
    wanted.push({ key: 'small-first', far: 95 }, { key: 'small-second', far: 96 });
    wanted.sort((a, b) => a.far - b.far);
    for (const { key } of wanted) shelf.keep(key);
    const open = wanted.filter(({ key }) => !shelf.ready(key));
    for (let next = open.shift(); next; next = open.shift()) {
      shelf.print(next.key);
      if (performance.now() - start > PRINT_TIME) break;
    }
    if (open.length) request();
    host.classList.toggle('is-printed', !open.length && document.fonts?.check?.(LETTERS) !== false);

    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, wide, high);
    const year = yearAt(x);
    sky.draw(ctx, year, cx, sway, { drops: smooth(xOf(1945), xOf(1959), x), floor: floor + 8 * k });

    for (const index of hills) shelf.lay(ctx, `hills${index}`, 'far', cx + (index * FAR_TILE - x * FAR) * k, floor);

    /* the needle: before the sky, behind the things on the land */
    const top = 27;
    ctx.fillStyle = '#000';
    ctx.fillRect(cx - 3, top, 6, floor - top);
    ctx.fillStyle = GOLD;
    ctx.fillRect(cx - 0.75, top, 1.5, floor - top);
    const sunAt = sky.path(year, sway);
    ctx.beginPath();
    ctx.arc(cx, sunAt, 13 * Math.max(0.9, k), 0, Math.PI * 2);
    ctx.fillStyle = '#000';
    ctx.fill();
    shelf.lay(ctx, 'sun', 'lit', cx, sunAt);
    sky.planets(ctx, year, cx, 1 - smooth(60, 420, Math.abs(x)));

    for (const index of tiles) shelf.lay(ctx, `ground${index}`, 'dim', put(index * TILE), floor);
    for (const thing of things) {
      const light = lightOf(thing);
      if (light < 1) shelf.lay(ctx, thing.id, 'dim', put(thing.x), floor);
      if (light > 0) {
        ctx.globalAlpha = light;
        shelf.lay(ctx, thing.id, 'lit', put(thing.x), floor);
        ctx.globalAlpha = 1;
      }
    }

    const wet = cx + sky.fall(year);
    if (x > xOf(1945) && wet < wide + 90) {
      const light = smooth(xOf(1945), xOf(1959), x);
      ctx.globalAlpha = light;
      shelf.lay(ctx, 'ripples', 'lit', wet, floor + 13 * k);
      ctx.globalAlpha = 1;
    }

    drawScale(ctx, { x, k, wide, cx, active });

    /* its foot on the scale, and the year it shows */
    const own = EVENTS[active].line === 'jung';
    const foot = (own ? ROWS.jung - 8 : ROWS.marks - 9) * k;
    ctx.fillStyle = GOLD;
    if (own) ctx.fillRect(cx - 0.75, (ROWS.ground + 4) * k, 1.5, foot - (ROWS.ground + 4) * k);
    else ctx.fillRect(cx - 0.75, floor + 3, 1.5, Math.max(0, foot - floor - 3));
    ctx.font = `500 16px ${LABEL_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const text = yearName(year);
    const long = ctx.measureText(text).width + 14;
    ctx.fillStyle = '#000';
    ctx.fillRect(cx - long / 2, 2, long, 22);
    ctx.fillStyle = '#ffe39c';
    ctx.fillText(text, cx, 18);

    if (smallCtx && over.wide) {
      smallCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
      smallCtx.fillStyle = '#000';
      smallCtx.fillRect(0, 0, over.wide, over.high);
      drawOverview(smallCtx, shelf, over, year);
    }
    shelf.tidy();
  };

  /** Weight of a line: fine on a small picture, a little stronger where the screen has few points. */
  const weight = (): number => (k < 0.8 ? 0.92 : 1) * (ratio < 1.5 ? 1.16 : 1);

  function plateOf(draw: (b: Burin) => void) {
    const b = new Burin(k, weight());
    draw(b);
    return b.plate;
  }

  /* cuts the plates one after another while nothing else happens */
  let spare = 0;
  const later = typeof window.requestIdleCallback === 'function' ? (work: () => void) => window.requestIdleCallback(work, { timeout: 900 }) : (work: () => void) => window.setTimeout(work, 90);
  const never = typeof window.cancelIdleCallback === 'function' ? (id: number) => window.cancelIdleCallback(id) : (id: number) => window.clearTimeout(id);
  const prepare = (): void => {
    const order = [...THINGS].sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x));
    const cut = (): void => {
      spare = 0;
      const next = order.shift();
      if (!next) return;
      shelf.cut(next.id);
      spare = later(cut);
    };
    never(spare);
    spare = later(cut);
  };

  /* ---------- laying everything out ---------- */

  const measure = (): void => {
    const nextWide = host.clientWidth;
    const nextHigh = strip.clientHeight;
    const nextOver = guide.clientWidth;
    if (ready && nextWide === wide && nextHigh === high && nextOver === over.wide) return;
    ready = false;
    motion?.dispose();
    wide = nextWide;
    high = nextHigh;
    k = clamp(high / ROWS.height, 0.6, 1.36) || 1;
    ratio = Math.min(window.devicePixelRatio || 1, wide < 700 ? 3 : 2);
    x = PLACES[active];
    for (const [picture, w, h] of [[canvas, wide, high], [small, nextOver, guide.clientHeight]] as const) {
      picture.width = Math.round(w * ratio);
      picture.height = Math.round(h * ratio);
      picture.style.width = `${w}px`;
      picture.style.height = `${h}px`;
    }
    over = { wide: nextOver, high: guide.clientHeight, edge: 18 };
    world.style.width = `${wide + LAST * k}px`;

    /* the field of an event is centred on it; the places to touch meet halfway between two marks, and between the two rows */
    const field = wide * 0.6;
    const middle = Math.min((ROWS.numbers + 4) * k, high - FINGER);
    marks.forEach(({ field: box, mark: button }, index) => {
      const row = EVENTS[index].line;
      const place = PLACES[index] * k;
      const others = PLACES.filter((_, other) => other !== index && EVENTS[other].line === row).map((spot) => spot * k);
      const before = Math.max(-Infinity, ...others.filter((spot) => spot < place));
      const after = Math.min(Infinity, ...others.filter((spot) => spot > place));
      let left = Math.max((before + place) / 2, place - 24);
      let right = Math.min((after + place) / 2, place + 24);
      if (place - left < right - place) right = Math.max(right, left + FINGER);
      else left = Math.min(left, right - FINGER);
      box.style.left = `${wide / 2 + place - field / 2}px`;
      box.style.width = `${field}px`;
      button.style.left = `${field / 2 + left - place}px`;
      button.style.width = `${right - left}px`;
      const [top, bottom] = row === 'jung' ? [middle, high] : [Math.min((ROWS.ground + 2) * k, middle - FINGER), middle];
      button.style.top = `${top}px`;
      button.style.height = `${bottom - top}px`;
    });

    shelf.clear();
    if (ctx) {
      shelf = new Shelf(ratio);
      sky = new Sky(shelf, k, wide, weight());
      for (const thing of THINGS) shelf.put(thing.id, () => plateOf(thing.draw));
      shelf.put('ripples', () => plateOf(rings), ['lit']);
      if (over.wide) putOverview(shelf, over);
      prepare();
    }
    strip.style.scrollSnapType = 'none';
    strip.scrollLeft = x * k;
    motion = moveFrieze(strip, (_, swing) => {
      if (reduced) return;
      sway = swing;
      request();
    }, moved);
    strip.style.scrollSnapType = '';
    ready = true;
    request();
  };

  /* ---------- hands ---------- */

  const free = (): void => {
    goal = -1;
  };
  listen<PointerEvent>(strip, 'pointerdown', (event) => {
    if (!event.button && !held()) free();
  });
  /* Native scrolling continues after the browser cancels the pointer. */
  listen<TouchEvent>(strip, 'touchstart', () => {
    touching = true;
    free();
  }, { passive: true });
  for (const name of ['touchend', 'touchcancel']) listen<TouchEvent>(window, name, (event) => {
    if (!event.touches?.length) touching = false;
  });
  listen(strip, 'wheel', free, { passive: true });
  listen<FocusEvent>(strip, 'focusin', ({ target }) => {
    const index = marks.findIndex((entry) => entry.mark === target);
    if (index < 0 || !(target as Element).matches(':focus-visible')) return;
    goal = index;
    choose(index, false);
  });
  /* a thing on the land is a mark, too */
  const thingAt = (clientX: number, clientY: number): number => {
    const box = canvas.getBoundingClientRect();
    const [px, py] = [clientX - box.left, clientY - box.top - ROWS.ground * k];
    let best = { event: -1, far: Infinity };
    for (const thing of THINGS) {
      const edge = shelf.box(thing.id);
      const left = wide / 2 + (thing.x - x) * k;
      if (thing.event < 0 || !edge || px < left + edge[0] || px > left + edge[2] || py < edge[1] || py > edge[3]) continue;
      const far = Math.abs(px - left);
      if (far < best.far) best = { event: thing.event, far };
    }
    return best.event;
  };
  listen<MouseEvent>(strip, 'click', (event) => {
    if ((event.target as Element).closest('button')) return;
    const index = thingAt(event.clientX, event.clientY);
    if (index >= 0) go(index);
  });
  listen<PointerEvent>(strip, 'pointermove', (event) => {
    if (event.pointerType !== 'mouse' || held()) return;
    const index = thingAt(event.clientX, event.clientY);
    strip.classList.toggle('is-over', index >= 0 && index !== active);
  });

  /* the overview: touch a century, or draw the needle along */
  const placeOn = (clientX: number): number => {
    const box = guide.getBoundingClientRect();
    const share = clamp((clientX - box.left - over.edge) / Math.max(1, box.width - over.edge * 2));
    return clamp(xOf(yearOfShare(share)), 0, LAST);
  };
  const scrub = followPointer(guide, {
    press(event) {
      if (motion?.held || touching) return null;
      return { from: event.clientX, on: false };
    },
    move(event, pull) {
      if (!pull.on && Math.abs(event.clientX - pull.from) < 4) return;
      pull.on = true;
      free();
      strip.classList.add('is-led');
      strip.scrollLeft = placeOn(event.clientX) * k;
    },
    release({ on }, up) {
      if (up) go(nearestEvent(placeOn(up.clientX)));
      else if (on) strip.classList.remove('is-led');
    },
  });
  listen<KeyboardEvent>(guide, 'keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const next = { ArrowRight: active + 1, ArrowUp: active + 1, ArrowLeft: active - 1, ArrowDown: active - 1, PageUp: active + 5, PageDown: active - 5, Home: 0, End: EVENTS.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    go(next);
  });

  /* ---------- start ---------- */

  mark();
  measure();
  listen(window, 'resize', measure);
  let watcher: ResizeObserver | null = null;
  if (typeof ResizeObserver === 'function') {
    watcher = new ResizeObserver(measure);
    watcher.observe(host);
    watcher.observe(guide);
  }
  void document.fonts?.load?.(LETTERS).then(request, () => undefined);

  return {
    setStep(index) {
      if (index === active) return;
      motion?.drop();
      scrub.drop();
      go(index);
    },
    setReducedMotion(flag) {
      reduced = flag;
      if (flag) {
        motion?.drop();
        scrub.drop();
      }
      sway = 0;
      request();
    },
    dispose() {
      cancelAnimationFrame(frame);
      window.clearTimeout(rest);
      never(spare);
      frame = 0;
      ready = false;
      watcher?.disconnect();
      scrub.dispose();
      motion?.dispose();
      clean.forEach((remove) => remove());
      shelf.clear();
      for (const picture of [canvas, small]) {
        picture.width = 0;
        picture.height = 0;
      }
      guide.remove();
      strip.remove();
      host.classList.remove('is-moving', 'is-printed');
    },
  };
}
