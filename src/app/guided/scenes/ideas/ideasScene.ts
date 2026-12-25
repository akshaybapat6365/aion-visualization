import './ideas.css';

import { getIdea, getIdeaGroup } from '../../../data/ideas';
import type { IdeaGroupId } from '../../../data/ideas';
import { SVG_NS } from '../../sceneKit';
import type { GuidedSceneHandle, GuidedSceneOptions } from '../../types';
import { Plate, TAU, chance, clamp } from '../aion/engrave';
import type { Palette, Pt } from '../aion/engrave';
import { FIGURES, HEAD, KEEP, LINES, SKY, STARS, STAR_BY_ID } from './chart';
import { RIM, TRACK, drawGround } from './ground';
import { breakLines, lookAt, nameSize, placeNames, placeReading, widthOf } from './labels';
import type { Choice, Neighbour, Reading, Spot } from './labels';
import { planetsIn } from './planets';
import { pullSheet } from './pull';
import { joined, threadBetween } from './threads';
import { walker } from './walker';

export interface IdeasSceneOptions extends GuidedSceneOptions {
  /** The ideas somebody has walked through, in this order. */
  way?: readonly string[];
  /** The idea that is open. */
  chosen?: string | null;
  /** The address of an idea. */
  addressOf?(id: string): string;
  onChoose?(id: string): void;
  /** The visitor goes back to the whole sky. */
  onRest?(): void;
  /** Another constellation has come into the middle of a small window, or its name in the ring was touched. */
  onGroup?(id: IdeaGroupId, how: 'pulled' | 'touched'): void;
}

export interface IdeasSceneHandle extends GuidedSceneHandle {
  show(way: readonly string[], chosen: string | null): void;
  /** Lights one constellation; in a small window the sky glides there. */
  light(group: IdeaGroupId | null): void;
  /** Lights the stars that somebody looks for. */
  find(ids: readonly string[] | null): void;
  /** Points out one neighbour of the open idea: its star, its thread and the words between them. */
  hint(id: string | null): void;
  /** Gives the keyboard to a star. */
  focus(id: string): void;
}

/** The smallest window in which the whole sky fits with all its names. */
const WHOLE = 720;
/** Half the width of the sky when it is larger than its window, in pixels. */
const LARGE = 470;
/** The middle of the window stays this near to the middle of the sky. */
const LEASH = 0.9;
/** Radius of the stars by their brightness, in pixels. */
const RADII = [0, 12, 8.4, 6.6, 5.2];
/** The chosen star grows. */
const GROWN = 1.35;
/** Where the sky of a small window stands when the page opens, before it glides to the middle. */
const ARRIVAL: Pt = [-190, -150];
/** The name of the constellation in the middle stands on an arc under the flower. */
const UNDER = 351;
/** The names of the others stand in the ring, this far from the edge of the sky, in pixels. */
const IN_RING = 25.7;

const SUMMARY =
  'An old star chart. Every idea is a star, and seven constellations hold them together: a person who walks with a lantern, a flower, a pair of scales, two fishes on a cord, a still, a serpent and a cut crystal in a ring.';
const FIGURE_INKS: Palette = { line: '#e8e2d6', shade: '#a49e92', accent: '#e8e2d6', accentShade: '#a49e92', cover: '#000', gap: '#000' };

interface Frame {
  wide: number;
  high: number;
  /** The whole sky is in the window. */
  whole: boolean;
  reach: number;
  hub: number;
  k: number;
  grow: number;
  name: number;
}

const starPath = (radius: number, count: number): string =>
  `${Array.from({ length: count * 2 }, (_, index) => {
    const r = index % 2 ? radius * 0.3 : count === 8 && index % 4 ? radius * 0.68 : radius;
    const angle = (index / (count * 2)) * TAU;
    return `${index ? 'L' : 'M'}${(Math.sin(angle) * r).toFixed(2)} ${(-Math.cos(angle) * r).toFixed(2)}`;
  }).join('')}Z`;

const pathOf = (points: readonly Pt[]): string => points.map(([x, y], index) => `${index ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');

const createIdeasScene = (host: HTMLElement, options: IdeasSceneOptions): IdeasSceneHandle => {
  let still = options.reducedMotion;
  let chosen: string | null = options.chosen ?? (options.initialStep ? (STARS[options.initialStep - 1]?.id ?? null) : null);
  let way: readonly string[] = options.way ?? (chosen ? [chosen] : []);
  let lit: IdeaGroupId | null = null;
  let found: ReadonlySet<string> | null = null;
  let disposed = false;
  let visible = true;
  let frame: Frame = { wide: 0, high: 0, whole: true, reach: 0, hub: 0, k: 0, grow: 1, name: 13 };
  const addressOf = options.addressOf ?? ((id: string) => `#${id}`);

  /* ---------- the page of the picture ---------- */

  const make = <T extends keyof HTMLElementTagNameMap>(tag: T, name: string, parent: HTMLElement): HTMLElementTagNameMap[T] => {
    const node = document.createElement(tag);
    node.className = `ideas-scene__${name}`;
    parent.appendChild(node);
    return node;
  };
  const draw = (tag: string, name: string, parent: Element): SVGElement => {
    const node = document.createElementNS(SVG_NS, tag);
    if (name) node.setAttribute('class', `ideas-scene__${name}`);
    parent.appendChild(node);
    return node;
  };
  const root = document.createElement('div');
  root.className = 'ideas-scene';
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', 'Star chart of the ideas');
  make('p', 'summary', root).textContent = SUMMARY;
  const window_ = make('div', 'window', root);
  const sheet = make('div', 'sheet', window_);

  const canvasIn = (name: string): HTMLCanvasElement => {
    const canvas = make('canvas', name, sheet);
    canvas.setAttribute('aria-hidden', 'true');
    return canvas;
  };
  const contextOf = (canvas: HTMLCanvasElement): CanvasRenderingContext2D | null => {
    try {
      return typeof Path2D === 'undefined' ? null : canvas.getContext('2d');
    } catch {
      return null;
    }
  };
  const ground = canvasIn('ground');
  const figures = FIGURES.map((figure) => {
    const canvas = canvasIn('figure');
    canvas.dataset.group = figure.id;
    return { figure, canvas };
  });

  const lines = draw('svg', 'lines', sheet);
  lines.setAttribute('aria-hidden', 'true');
  const rings = FIGURES.map(({ id, angle }) => {
    const path = draw('path', 'arc', lines);
    path.id = `ideas-arc-${id}`;
    const text = draw('text', 'group', lines);
    text.dataset.group = id;
    const words = draw('textPath', '', text);
    words.setAttribute('href', `#${path.id}`);
    words.setAttribute('startOffset', '50%');
    words.textContent = getIdeaGroup(id).name;
    return { id, angle, path, text };
  });
  const webs = FIGURES.map(({ id }) => {
    const path = draw('path', 'web', lines);
    path.dataset.group = id;
    const members = new Set(STARS.filter((star) => getIdea(star.id)?.group === id).map((star) => star.id));
    return { path, pairs: LINES.filter(([from]) => members.has(from)) };
  });
  const wayLines = draw('g', 'way', lines);
  const threads = draw('g', 'threads', lines);

  const planets = planetsIn(sheet, contextOf);

  const twinkle = chance(17);
  const stars = STARS.map(({ id, at, size }) => {
    const idea = getIdea(id);
    const link = make('a', 'star', sheet);
    link.href = addressOf(id);
    link.draggable = false;
    link.tabIndex = -1;
    link.dataset.idea = id;
    link.dataset.group = idea?.group;
    link.dataset.size = String(size);
    link.setAttribute('aria-label', idea?.name ?? id);
    link.style.setProperty('--wait', `${(twinkle() * 0.7).toFixed(2)}s`);
    link.style.setProperty('--beat', `${(4 + twinkle() * 5).toFixed(2)}s`);
    const glyph = draw('svg', 'glyph', link);
    glyph.setAttribute('viewBox', '-20 -20 40 40');
    glyph.setAttribute('aria-hidden', 'true');
    const dark = draw('circle', 'dark', glyph);
    const rays = draw('path', 'rays', glyph);
    const name = make('span', 'name', link);
    name.textContent = idea?.name ?? id;
    return { id, at, size, group: idea?.group, label: idea?.name ?? id, link, dark, rays, name, rest: null as Choice | null, out: false };
  });
  const starOf = new Map(stars.map((star) => [star.id, star]));
  const words = make('div', 'words', sheet);
  words.setAttribute('aria-hidden', 'true');
  host.appendChild(root);

  /* ---------- places ---------- */

  const onSheet = ([x, y]: Pt): Pt => [frame.hub + x * frame.k, frame.hub + y * frame.k];
  const spotOf = (id: string, grown = 1): Spot => {
    const { at, size } = STAR_BY_ID.get(id) as (typeof STARS)[number];
    return { id, name: starOf.get(id)?.label ?? id, at: onSheet(at), radius: RADII[size] * frame.grow * grown };
  };

  const readings = new Map<string, { middle: Pt; reading: Reading }>();
  /** The places of all words for one idea, and in a small window the point to look at. */
  function readingOf(id: string): { middle: Pt; reading: Reading } {
    const known = readings.get(id);
    if (known) return known;
    const { wide, high, hub, reach, whole, name } = frame;
    const me = spotOf(id, GROWN);
    const others: Neighbour[] = (getIdea(id)?.neighbours ?? []).map((one) => ({ ...spotOf(one.id), words: one.words, thread: threadBetween(id, one.id).map(onSheet) }));
    const sizes = whole ? { chosen: 20, name: Math.max(14, name + 0.5), words: Math.max(13, name) } : { chosen: 20, name: 15, words: 14 };
    const made = whole
      ? { middle: [hub, hub] as Pt, reading: placeReading(me, others, { hub: [hub, hub], reach: reach - 4 }, sizes) }
      : lookAt(me, others, wide, high, pull.within, sizes, { hub: [hub, hub], reach });
    readings.set(id, made);
    return made;
  }

  function putName(star: (typeof stars)[number], choice: Choice, size: number): void {
    const [x, y] = onSheet(star.at);
    const { style } = star.name;
    star.name.textContent = choice.lines.join('\n');
    star.name.dataset.hang = choice.anchor;
    style.left = `${(choice.x - x).toFixed(1)}px`;
    style.top = `${(choice.y - y).toFixed(1)}px`;
    style.fontSize = `${size}px`;
  }

  /* ---------- what is lit and what steps back ---------- */

  function apply(): void {
    const idea = getIdea(chosen);
    const near = new Set(idea?.neighbours.map((one) => one.id));
    const been = new Set(way);
    const group = idea?.group ?? (found ? null : lit);
    root.dataset.state = idea ? 'chosen' : found ? 'found' : lit ? 'lit' : 'rest';
    for (const star of stars) {
      const { link, id } = star;
      const first = id === chosen;
      link.classList.toggle('is-chosen', first);
      link.classList.toggle('is-near', near.has(id));
      link.classList.toggle('is-met', been.has(id));
      link.classList.toggle('is-quiet', idea ? !first && !near.has(id) : found ? !found.has(id) : lit !== null && star.group !== lit);
      if (first) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
    const shine = (node: Element, own: string | undefined): void => {
      node.classList.toggle('is-lit', own === group);
      node.classList.toggle('is-quiet', group ? own !== group : found !== null);
    };
    for (const { figure, canvas } of figures) shine(canvas, figure.id);
    for (const { path } of webs) shine(path, path.dataset.group);
    for (const { text } of rings) shine(text, text.dataset.group);
  }

  /** A name in the ring steps aside where the words of an idea lie on it. */
  function clearRing(places: readonly (Choice | null)[]): void {
    const size = ringSize();
    const radius = frame.reach + IN_RING;
    for (const { id, angle, text } of rings) {
      if (angle === null) continue;
      const half = (widthOf([getIdeaGroup(id).name], size) * 0.54) / radius;
      const crossed = places.some((place) => place && Array.from({ length: 17 }, (_, index) => (angle / 360) * TAU + half * (index / 8 - 1)).some((turn) => {
        const [x, y] = [frame.hub + Math.sin(turn) * radius, frame.hub - Math.cos(turn) * radius];
        const { x0, y0, x1, y1 } = place.box;
        return x > x0 - size / 2 && x < x1 + size / 2 && y > y0 - size / 2 && y < y1 + size / 2;
      }));
      text.classList.toggle('is-under', crossed);
    }
  }

  function showWords(): void {
    words.replaceChildren();
    threads.replaceChildren();
    for (const star of stars) {
      star.link.classList.remove('is-beyond');
      if (star.rest) putName(star, star.rest, frame.name);
    }
    const idea = getIdea(chosen);
    if (!idea || !frame.reach) {
      clearRing([]);
      return;
    }
    const { reading } = readingOf(idea.id);
    clearRing([reading.name, ...reading.names, ...reading.words]);
    putName(starOf.get(idea.id) as (typeof stars)[number], reading.name, 20);
    idea.neighbours.forEach((one, index) => {
      const star = starOf.get(one.id) as (typeof stars)[number];
      const place = reading.names[index];
      if (place) putName(star, place, frame.whole ? Math.max(14, frame.name + 0.5) : 15);
      star.link.classList.toggle('is-beyond', !place);
      const thread = draw('path', 'thread', threads);
      thread.setAttribute('d', pathOf(threadBetween(idea.id, one.id).map(onSheet)));
      thread.setAttribute('pathLength', '1');
      thread.dataset.to = one.id;
      const text = reading.words[index];
      const word = make('a', 'word', words);
      word.href = addressOf(one.id);
      word.tabIndex = -1;
      word.draggable = false;
      word.dataset.idea = one.id;
      word.style.left = `${text.x.toFixed(1)}px`;
      word.style.top = `${text.y.toFixed(1)}px`;
      word.style.fontSize = `${frame.whole ? Math.max(13, frame.name) : 14}px`;
      /* a star beyond the edge of the window has its name at the end of the words */
      const own = place ? 0 : star.label.length > 14 ? breakLines(star.label, 2).length : 1;
      word.textContent = text.lines.slice(0, text.lines.length - own).join('\n');
      if (own) make('b', 'far', word).textContent = `\n${text.lines.slice(-own).join('\n')}`;
    });
  }

  function showWay(): void {
    wayLines.replaceChildren();
    for (let index = 1; index < way.length; index += 1) {
      const [from, to] = [way[index - 1], way[index]];
      if (!STAR_BY_ID.has(from) || !STAR_BY_ID.has(to) || from === to) continue;
      const path = draw('path', joined(from, to) ? 'step' : 'leap', wayLines);
      path.setAttribute('d', pathOf(threadBetween(from, to).map(onSheet)));
    }
  }

  /* ---------- the camera of a small window ---------- */

  /** The group to which the sky glides; those it passes on the way do not count. */
  let aim: IdeaGroupId | null = null;
  let inMiddle: IdeaGroupId | null = null;
  /** A small window opens with the sky still in motion, so that one sees that it can be pulled. */
  let arriving = false;
  const pull = pullSheet(window_, sheet, ([x, y], byHand) => {
    if (!frame.k) return;
    for (const star of stars) {
      const [sx, sy] = onSheet(star.at);
      const out = !frame.whole && (Math.abs(sx - x) > frame.wide / 2 + 180 || Math.abs(sy - y) > frame.high / 2 + 40);
      if (out !== star.out) {
        star.out = out;
        star.link.classList.toggle('is-out', out);
      }
    }
    if (frame.whole) return;
    const [ux, uy] = [(x - frame.hub) / frame.k, (y - frame.hub) / frame.k];
    let nearest: IdeaGroupId = 'whole';
    let least = Infinity;
    for (const { id, middle } of FIGURES) {
      const far = Math.hypot(middle[0] - ux, middle[1] - uy) * (id === 'whole' ? 1.15 : 1);
      if (far < least) {
        least = far;
        nearest = id;
      }
    }
    if (byHand) {
      aim = null;
      arriving = false;
    }
    if (aim && nearest !== aim) return;
    aim = null;
    if (nearest === inMiddle) return;
    inMiddle = nearest;
    options.onGroup?.(nearest, 'pulled');
  });
  const lookTo = (point: Pt, atOnce = still): void => {
    arriving = false;
    if (!frame.whole) pull.glide(point, atOnce);
  };

  /* ---------- drawing ---------- */

  const timers = new Set<ReturnType<typeof setTimeout>>();
  const later = (task: () => void, wait = 0): void => {
    const timer = setTimeout(() => {
      timers.delete(timer);
      if (!disposed) task();
    }, wait);
    timers.add(timer);
  };
  const density = (size: number): number => Math.min(clamp(window.devicePixelRatio || 1, 1.5, 3), 2600 / Math.max(size, 1));

  /** Sets a canvas to a part of the sheet and gives back a pen whose zero point is `zero`. */
  function paper(canvas: HTMLCanvasElement, zero: Pt, [x0, y0, x1, y1]: readonly [number, number, number, number]): CanvasRenderingContext2D | null {
    const wide = Math.ceil(x1 - x0);
    const high = Math.ceil(y1 - y0);
    const scale = density(Math.max(wide, high));
    canvas.width = Math.round(wide * scale);
    canvas.height = Math.round(high * scale);
    canvas.style.cssText = `left:${(zero[0] + x0).toFixed(2)}px;top:${(zero[1] + y0).toFixed(2)}px;width:${wide}px;height:${high}px`;
    const pen = contextOf(canvas);
    pen?.setTransform(canvas.width / wide, 0, 0, canvas.height / high, (-x0 * canvas.width) / wide, (-y0 * canvas.height) / high);
    return pen;
  }

  function drawFigure(index: number): void {
    const { figure, canvas } = figures[index];
    const unit = frame.k * figure.size;
    const [x0, y0, x1, y1] = figure.room;
    const pen = paper(canvas, onSheet(figure.at), [x0 * unit, y0 * unit, x1 * unit, y1 * unit]);
    if (pen) {
      const thin = clamp(frame.reach / 410, 0.8, 1.15);
      let plate: { draw(pen: CanvasRenderingContext2D, inks: Palette): void };
      if (figure.draw === 'walker') plate = walker(HEAD * 7.6 * frame.k, thin);
      else {
        const made = new Plate();
        figure.draw({ plate: made, k: unit, w: thin });
        plate = made;
      }
      plate.draw(pen, FIGURE_INKS);
    }
    canvas.classList.add('is-drawn');
  }

  /** The names of all stars. The name under the flower has a place of its own that they leave free. */
  function drawNames(): void {
    const { hub, reach, k, name } = frame;
    const radius = UNDER * k;
    const half = widthOf([getIdeaGroup('whole').name], ringSize()) / 2;
    const under = Array.from({ length: 9 }, (_, index) => {
      const angle = ((index / 8 - 0.5) * 2 * half) / radius;
      return { at: [hub + Math.sin(angle) * radius, hub + Math.cos(angle) * radius] as Pt, radius: ringSize() * 0.5, hard: true };
    });
    const pairs = LINES.map(([from, to]) => [onSheet((STAR_BY_ID.get(from) as { at: Pt }).at), onSheet((STAR_BY_ID.get(to) as { at: Pt }).at)] as const);
    const places = placeNames(stars.map(({ id }) => spotOf(id)), pairs, [hub, hub], reach - 4, name, [...KEEP.map(({ at, radius: r }) => ({ at: onSheet(at), radius: r * k })), ...under]);
    for (const star of stars) star.rest = places.get(star.id) ?? null;
    showWords();
    root.classList.add('is-named');
  }

  const ringSize = (): number => clamp(frame.reach * 0.0405, 13, 18);

  function drawRing(): void {
    const { hub, reach, k } = frame;
    const size = ringSize();
    for (const { angle, path, text } of rings) {
      const flip = angle === null || Math.abs(((angle + 180) % 360) - 180) > 90;
      const radius = angle === null ? UNDER * k + size * 0.35 : reach + IN_RING + size * 0.35 * (flip ? 1 : -1);
      const middle = ((angle ?? 180) / 360) * TAU;
      const [from, to] = flip ? [middle + 0.5, middle - 0.5] : [middle - 0.5, middle + 0.5];
      const at = (turn: number): string => `${(hub + Math.sin(turn) * radius).toFixed(2)} ${(hub - Math.cos(turn) * radius).toFixed(2)}`;
      path.setAttribute('d', `M${at(from)}A${radius.toFixed(2)} ${radius.toFixed(2)} 0 0 ${flip ? 0 : 1} ${at(to)}`);
      text.style.fontSize = `${size.toFixed(1)}px`;
    }
    for (const { path, pairs } of webs) path.setAttribute('d', pairs.map(([from, to]) => pathOf([from, to].map((id) => onSheet((STAR_BY_ID.get(id) as { at: Pt }).at)))).join(''));
  }

  let drawn = 0;
  function layout(): void {
    const wide = host.clientWidth || 800;
    const high = host.clientHeight || 800;
    const whole = Math.min(wide, high) >= WHOLE;
    const reach = whole ? Math.floor(Math.min(wide, high) / 2) - RIM : LARGE;
    if (wide === frame.wide && high === frame.high) return;
    arriving = !frame.k && !whole && !chosen && !still;
    const before: Pt = frame.k ? [(pull.middle[0] - frame.hub) / frame.k, (pull.middle[1] - frame.hub) / frame.k] : arriving ? ARRIVAL : [0, 0];
    frame = { wide, high, whole, reach, hub: reach + RIM, k: reach / SKY, grow: whole ? clamp(reach / 368, 0.95, 1.3) : 1.1, name: nameSize(reach) };
    readings.clear();
    root.classList.toggle('is-whole', whole);
    if (!whole && lit) {
      lit = null;
      apply();
    }
    sheet.style.width = `${frame.hub * 2}px`;
    sheet.style.height = sheet.style.width;
    pull.lay({ wide, high, hub: frame.hub, reach: reach * LEASH, free: !whole }, onSheet(before));
    if (reach !== drawn) {
      drawn = reach;
      lines.setAttribute('viewBox', `0 0 ${frame.hub * 2} ${frame.hub * 2}`);
      for (const { at, size, link, dark, rays } of stars) {
        const [x, y] = onSheet(at);
        const radius = RADII[size] * frame.grow;
        link.style.left = `${x.toFixed(1)}px`;
        link.style.top = `${y.toFixed(1)}px`;
        dark.setAttribute('r', (radius * 0.86).toFixed(1));
        rays.setAttribute('d', starPath(radius, size <= 2 ? 8 : 6));
      }
      drawRing();
      planets.lay(frame.hub, reach + TRACK);
      for (const { canvas } of figures) canvas.classList.remove('is-drawn');
      /* one thing after the other, so that the page stays awake */
      const tasks: (() => void)[] = [
        drawNames,
        () => {
          const half = reach + RIM;
          const pen = paper(ground, [frame.hub, frame.hub], [-half, -half, half, half]);
          if (pen) drawGround(pen, reach);
          ground.classList.add('is-drawn');
        },
        ...[6, 5, 0, 1, 2, 3, 4].map((index) => () => drawFigure(index)),
      ];
      const next = (): void => {
        if (drawn !== reach) return;
        tasks.shift()?.();
        if (tasks.length) later(next, 16);
        else root.classList.add('is-ready');
      };
      later(next);
    }
    showWay();
    showWords();
    if (chosen && !whole) lookTo(readingOf(chosen).middle, true);
    if (arriving) {
      later(() => {
        if (arriving) lookTo([frame.hub, frame.hub]);
      }, 350);
    }
  }

  /* ---------- time ---------- */

  let raf = 0;
  let last = 0;
  function onFrame(now: number): void {
    raf = 0;
    if (disposed || still || !visible || !frame.whole) return;
    /* the planets creep; a few pictures a second are enough unless they hurry to a meeting */
    if (now - last > 45 || now < last || hurry) {
      hurry = planets.move(now);
      last = now;
    }
    request();
  }
  let hurry = false;
  function request(): void {
    if (raf || disposed || still || !visible || !frame.whole || typeof requestAnimationFrame !== 'function') return;
    raf = requestAnimationFrame(onFrame);
  }

  /** The words round the neighbours are placed before somebody goes there. */
  function prepare(): void {
    const queue = (getIdea(chosen)?.neighbours ?? []).map((one) => one.id);
    const at = chosen;
    const next = (): void => {
      const id = queue.shift();
      if (!id || at !== chosen) return;
      readingOf(id);
      later(next, 60);
    };
    later(next, 1100);
  }

  /* ---------- the visitor ---------- */

  const tabStop = (id: string): void => {
    for (const star of stars) star.link.tabIndex = star.id === id ? 0 : -1;
  };
  const visibleStar = (id: string): void => {
    if (frame.whole) return;
    const [x, y] = spotOf(id).at;
    if (Math.abs(x - pull.middle[0]) > frame.wide * 0.36 || Math.abs(y - pull.middle[1]) > frame.high * 0.36) lookTo([x, y]);
  };
  /** The next star in a direction. While an idea is open one walks along its threads. */
  function nextStar(from: string, dx: number, dy: number): string | null {
    const [x, y] = (STAR_BY_ID.get(from) as { at: Pt }).at;
    const open = getIdea(chosen);
    let best: string | null = null;
    let least = Infinity;
    for (const { id, at } of STARS) {
      if (id === from || (open && id !== open.id && !open.neighbours.some((one) => one.id === id))) continue;
      const along = (at[0] - x) * dx + (at[1] - y) * dy;
      const across = Math.abs((at[0] - x) * dy) + Math.abs((at[1] - y) * dx);
      if (along <= 0 || along < across * 0.36) continue;
      const cost = along + across * 1.7;
      if (cost < least) {
        least = cost;
        best = id;
      }
    }
    return best;
  }

  const ideaAt = (target: EventTarget | null): string | null => (target instanceof Element ? (target.closest<HTMLElement>('[data-idea]')?.dataset.idea ?? null) : null);

  const onClick = (event: MouseEvent): void => {
    const id = ideaAt(event.target);
    if (id) {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (id !== chosen) options.onChoose?.(id);
      return;
    }
    const group = event.target instanceof Element ? event.target.closest<SVGElement>('text[data-group]')?.dataset.group : null;
    if (group) options.onGroup?.(group as IdeaGroupId, 'touched');
    else if (chosen || lit) options.onRest?.();
  };
  const onKey = (event: KeyboardEvent): void => {
    const from = ideaAt(event.target);
    if (!from || event.metaKey || event.ctrlKey || event.altKey) return;
    const ways: Record<string, Pt> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const direction = ways[event.key];
    const to = direction ? nextStar(from, ...direction) : event.key === 'Home' ? 'self' : null;
    if (!direction && !to) return;
    event.preventDefault();
    if (to) starOf.get(to)?.link.focus({ preventScroll: true });
  };
  const onFocus = (event: FocusEvent): void => {
    const id = ideaAt(event.target);
    if (!id) return;
    tabStop(id);
    if (id !== chosen) visibleStar(id);
  };
  function hint(id: string | null): void {
    for (const node of root.querySelectorAll('.is-hinted')) node.classList.remove('is-hinted');
    if (!id || id === chosen) return;
    starOf.get(id)?.link.classList.add('is-hinted');
    threads.querySelector(`[data-to="${id}"]`)?.classList.add('is-hinted');
    words.querySelector(`[data-idea="${id}"]`)?.classList.add('is-hinted');
  }
  const onHover = (event: Event): void => {
    if (chosen) hint(ideaAt(event.target));
  };
  root.addEventListener('pointerover', onHover);
  root.addEventListener('pointerleave', onHover);
  root.addEventListener('click', onClick);
  root.addEventListener('keydown', onKey);
  root.addEventListener('focusin', onFocus);

  function show(nextWay: readonly string[], next: string | null): void {
    const known = next && STAR_BY_ID.has(next) ? next : null;
    const changed = known !== chosen;
    way = nextWay;
    chosen = known;
    apply();
    showWay();
    if (!changed) return;
    hint(null);
    showWords();
    tabStop(known ?? 'self');
    if (known) {
      aim = getIdea(known)?.group ?? null;
      if (!frame.whole) lookTo(readingOf(known).middle);
      prepare();
    }
    planets.meet(known, still || !frame.whole);
    hurry = true;
    request();
  }

  /* ---------- size, sight and the end ---------- */

  let resizing: ReturnType<typeof setTimeout> | null = null;
  const onResize = (): void => {
    if (resizing) clearTimeout(resizing);
    resizing = setTimeout(() => {
      resizing = null;
      if (disposed) return;
      layout();
      request();
    }, 90);
  };
  let observer: ResizeObserver | null = null;
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(onResize);
    observer.observe(host);
  } else window.addEventListener('resize', onResize);
  let sight: IntersectionObserver | null = null;
  if (typeof IntersectionObserver !== 'undefined') {
    sight = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting;
      root.classList.toggle('is-away', !visible);
      request();
    });
    sight.observe(host);
  }

  root.classList.toggle('is-still', still);
  layout();
  apply();
  tabStop(chosen ?? 'self');
  planets.meet(chosen, true);
  if (chosen) prepare();
  request();

  return {
    show,
    hint,
    light(group) {
      if (disposed) return;
      /* a small window shows a constellation by gliding there; whoever pulls on finds all stars awake */
      lit = frame.whole ? group : null;
      apply();
      const figure = FIGURES.find(({ id }) => id === group);
      if (!figure || frame.whole) return;
      aim = figure.id;
      lookTo(onSheet(figure.middle));
    },
    find(ids) {
      if (disposed) return;
      found = ids ? new Set(ids) : null;
      apply();
      if (ids?.length && !frame.whole && !chosen) lookTo(spotOf(ids[0]).at);
    },
    focus(id) {
      starOf.get(id)?.link.focus({ preventScroll: true });
    },
    setStep(index) {
      if (disposed) return;
      const id = STARS[index - 1]?.id ?? null;
      show(id ? [id] : [], id);
    },
    setReducedMotion(flag) {
      if (disposed || flag === still) return;
      still = flag;
      root.classList.toggle('is-still', still);
      request();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      if (resizing) clearTimeout(resizing);
      timers.forEach(clearTimeout);
      timers.clear();
      if (observer) observer.disconnect();
      else window.removeEventListener('resize', onResize);
      sight?.disconnect();
      pull.dispose();
      root.removeEventListener('pointerover', onHover);
      root.removeEventListener('pointerleave', onHover);
      root.removeEventListener('click', onClick);
      root.removeEventListener('keydown', onKey);
      root.removeEventListener('focusin', onFocus);
      for (const canvas of root.querySelectorAll('canvas')) {
        canvas.width = 0;
        canvas.height = 0;
      }
      root.remove();
    },
  };
};

export default createIdeasScene;
