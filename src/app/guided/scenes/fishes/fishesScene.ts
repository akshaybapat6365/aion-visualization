/*
 * Chapter 6, The Sign of the Fishes. One picture lives through all six steps:
 * above, the sky as a page of an old star atlas, with the stars in their true
 * places; below, a land that changes with the time. The year control, the gold
 * point and the line of text under the picture run the same arithmetic for
 * every step.
 */

import { ease, followPointer, holdTouch } from '../../sceneKit';
import type { GuidedSceneFactory } from '../../types';
import { FIRST_MEETING_DAY, Frame, PLANET_STEP, STEP_COUNT, STEP_VIEWS, STEP_YEARS, TWEEN_MS } from './chart';
import type { SceneState } from './chart';
import { buildControls } from './controls';
import './fishes.css';
import { Board, WORD_LIMIT } from './labels';
import { LANDS } from './lands';
import { Painter } from './paint';
import type { SkyShare } from './paint';
import { FIRST_YEAR, LAST_DAY, LAST_YEAR, clampYear, yearAtLongitude } from './skyMath';
import { drawSpringPoint, reserveSpringPoint } from './springPoint';
import { drawDrift, drawNames } from './words';
import { drawAxes, drawLate, drawMidway, drawPlanets } from './wordsLate';

export const notes = [
  {
    label: 'Stars',
    text: 'Positions for the year 2000 from the published star lists of the Fishes, the Ram and the Water Carrier, set out along the yearly path of the Sun. North is up and east is left, as the sky looks from the northern half of the Earth. The small stars behind them come from the star list of the d3-celestial project.',
  },
  {
    label: 'Spring point',
    text: 'Reckoned for every year from the precession model of Vondrák, Capitaine and Wallace (2011). About the year 2595 the spring point reaches the border between the Fishes and the Water Carrier that astronomers fixed in 1928.',
  },
  {
    label: 'Jupiter and Saturn',
    text: 'Positions for 7 BC from the planetary theory VSOP87. The dates follow the Julian calendar.',
  },
  {
    label: 'Fish outlines',
    text: 'Each fish is drawn around the stars of its own figure and points along their longest line, as the old printed star atlases draw them. Old globes and atlases draw the fishes in their own ways.',
  },
];

const STEP_DRAWINGS = [drawNames, drawDrift, drawPlanets, drawAxes, drawMidway, drawLate];

const sameView = (a: readonly number[], b: readonly number[]): boolean => a.every((value, index) => Math.abs(value - b[index]) < 1e-9);

const createFishesScene: GuidedSceneFactory = (host, options) => {
  const currentYear = options.currentYear ?? new Date().getFullYear();
  let reducedMotion = options.reducedMotion;
  let step = Math.min(STEP_COUNT - 1, Math.max(0, options.initialStep ?? 0));
  let frame = 0;
  let playing = false;
  let lastFrameTime = 0;
  let disposed = false;

  const restOf = (index: number): SceneState => ({
    view: [...STEP_VIEWS[index]] as [number, number, number, number],
    year: STEP_YEARS[index],
    day: FIRST_MEETING_DAY,
    mix: Array.from({ length: STEP_COUNT }, (_, layer) => (layer === index ? 1 : 0)),
  });
  const state = restOf(step);
  let tween: { from: SceneState; to: SceneState; start: number; t: number; left: number } | null = null;

  const ui = buildControls(host);
  const { root, chart, svg, slider, playButton } = ui;
  const board = new Board(state, options.plate === true, currentYear);
  /* the frame of each step at rest; the land of a step is laid out in it */
  const rest = Array.from({ length: STEP_COUNT }, () => new Frame());
  const pixels = options.pixelRatio ?? Math.min(3, Math.max(1, (typeof window !== 'undefined' && window.devicePixelRatio) || 1));
  const context = typeof CanvasRenderingContext2D !== 'undefined' ? ui.canvas.getContext('2d') : null;
  const painter = context ? new Painter(ui.canvas, context, pixels) : null;

  const planetMode = (): boolean => step === PLANET_STEP;

  function layout(): void {
    const width = chart.clientWidth || 640;
    const height = chart.clientHeight || 400;
    board.frame.resize(width, height);
    rest.forEach((item, index) => {
      item.resize(width, height);
      item.fit(STEP_VIEWS[index]);
    });
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.setAttribute('width', String(width));
    svg.setAttribute('height', String(height));
    painter?.resize(width, height);
  }

  /** The skies that show: one at rest, the old and the new one on the way between two views. */
  function skies(): SkyShare[] {
    const to = STEP_VIEWS[step];
    if (!tween) return [{ view: to, alpha: 1 }];
    const from = STEP_VIEWS[tween.left];
    if (sameView(from, to)) return [{ view: to, alpha: 1 }];
    const { t } = tween;
    return [
      { view: from, alpha: 1 - Math.min(1, Math.max(0, (t - 0.55) / 0.3)) },
      { view: to, alpha: Math.min(1, Math.max(0, (t - 0.15) / 0.4)) },
    ];
  }

  function render(): void {
    const b = board;
    b.frame.fit(state.view);
    const shown = state.mix.map((share) => share > 0.01);
    b.reset(LANDS.flatMap((plan, index) => (shown[index] ? plan.risers(rest[index]) : [])));
    reserveSpringPoint(b);
    ui.stepLayers.forEach((layer, index) => {
      const opacity = state.mix[index];
      layer.show(opacity);
      if (!shown[index]) return;
      b.showing = Math.min(1, opacity);
      layer.begin();
      STEP_DRAWINGS[index](b, layer);
      for (const name of LANDS[index].names?.(rest[index]) ?? []) {
        if (name.optional && b.count >= WORD_LIMIT - 1) continue;
        b.count += 1;
        b.drawText(layer, name.key, name.text, name.x, name.y, { anchor: name.anchor, color: name.color });
      }
      layer.end();
    });
    b.showing = 1;
    painter?.paint(b, skies(), rest, state, currentYear);
    drawSpringPoint(b, ui.markerLayer);
    ui.report(state, step, playing);
  }

  /* ---------- the control ---------- */

  /** Jumps every moving quantity of the step to its end value, except the one the visitor controls. */
  function settle(): void {
    state.view = [...STEP_VIEWS[step]] as [number, number, number, number];
    state.mix = state.mix.map((_, index) => (index === step ? 1 : 0));
  }

  function setValue(value: number): void {
    tween = null;
    if (planetMode()) state.day = Math.min(LAST_DAY, Math.max(0, value));
    else state.year = clampYear(value);
    settle();
    render();
  }

  function stopPlaying(): void {
    playing = false;
  }

  function requestFrame(): void {
    if (frame || disposed) return;
    if (typeof requestAnimationFrame !== 'function') return;
    frame = requestAnimationFrame(onFrame);
  }

  function onFrame(now: number): void {
    frame = 0;
    if (disposed) return;
    let active = false;
    if (tween) {
      if (tween.start < 0) tween.start = now;
      const t = Math.min(1, Math.max(0, (now - tween.start) / TWEEN_MS));
      const k = ease(t);
      tween.t = t;
      for (let index = 0; index < 4; index += 1) {
        state.view[index] = tween.from.view[index] + (tween.to.view[index] - tween.from.view[index]) * k;
      }
      state.year = tween.from.year + (tween.to.year - tween.from.year) * k;
      state.day = tween.from.day + (tween.to.day - tween.from.day) * k;
      for (let index = 0; index < STEP_COUNT; index += 1) {
        const from = tween.from.mix[index];
        const to = tween.to.mix[index];
        if (to > from) state.mix[index] = from + (to - from) * Math.min(1, Math.max(0, (t - 0.5) / 0.5));
        else state.mix[index] = from + (to - from) * Math.min(1, t / 0.45);
      }
      if (t >= 1) tween = null;
      else active = true;
    } else if (playing) {
      const elapsed = lastFrameTime ? Math.min(64, now - lastFrameTime) : 16;
      if (planetMode()) {
        state.day += (elapsed / 1000) * 32;
        if (state.day >= LAST_DAY) {
          state.day = LAST_DAY;
          stopPlaying();
        }
      } else {
        state.year += (elapsed / 1000) * 230;
        if (state.year >= LAST_YEAR) {
          state.year = LAST_YEAR;
          stopPlaying();
        }
      }
      active = playing;
    }
    lastFrameTime = now;
    render();
    if (active) requestFrame();
    else lastFrameTime = 0;
  }

  function goToStep(index: number, animate: boolean): void {
    hand.drop();
    const left = step;
    step = Math.min(STEP_COUNT - 1, Math.max(0, index));
    stopPlaying();
    const target = restOf(step);
    ui.sync(step, reducedMotion);
    if (animate && !reducedMotion && typeof requestAnimationFrame === 'function') {
      tween = {
        from: { view: [...state.view] as [number, number, number, number], year: state.year, day: state.day, mix: [...state.mix] },
        to: target,
        start: -1,
        t: 0,
        left,
      };
      if (step === PLANET_STEP) state.day = target.day;
      ui.report(state, step, playing);
      requestFrame();
    } else {
      tween = null;
      state.view = target.view;
      state.year = target.year;
      state.day = target.day;
      state.mix = target.mix;
      render();
    }
  }

  /* ---------- events ---------- */

  function onSliderInput(): void {
    stopPlaying();
    setValue(Number(slider.value));
  }

  function onSliderKey(event: KeyboardEvent): void {
    const planets = planetMode();
    const value = planets ? state.day : state.year;
    let next: number | null = null;
    if (event.key === 'PageUp') next = value + (planets ? 30 : 100);
    else if (event.key === 'PageDown') next = value - (planets ? 30 : 100);
    else if (event.shiftKey && (event.key === 'ArrowRight' || event.key === 'ArrowUp')) next = value + 1;
    else if (event.shiftKey && (event.key === 'ArrowLeft' || event.key === 'ArrowDown')) next = value - 1;
    if (next === null) return;
    event.preventDefault();
    stopPlaying();
    setValue(next);
  }

  function onPlay(): void {
    if (reducedMotion) return;
    if (playing) {
      stopPlaying();
      render();
      return;
    }
    tween = null;
    settle();
    if (planetMode()) {
      if (state.day >= LAST_DAY - 1) state.day = 0;
    } else if (state.year >= LAST_YEAR - 10) {
      /* the slider moves in tens, so its right end can lie a few years before the last one */
      state.year = FIRST_YEAR;
    }
    playing = true;
    lastFrameTime = 0;
    render();
    requestFrame();
  }

  function yearFromPointer(event: PointerEvent): number {
    const box = svg.getBoundingClientRect();
    const x = ((event.clientX - box.left) / (box.width || board.frame.width)) * board.frame.width;
    return yearAtLongitude(board.frame.lonAt(x));
  }

  const hand = followPointer(svg, {
    press(event) {
      if (!(event.target instanceof Element) || event.target.getAttribute('data-handle') !== 'spring-point' || planetMode()) return null;
      stopPlaying();
      root.classList.add('is-dragging');
      event.preventDefault();
      return true;
    },
    move(event) {
      setValue(yearFromPointer(event));
    },
    release() {
      root.classList.remove('is-dragging');
    },
  });

  slider.addEventListener('input', onSliderInput);
  slider.addEventListener('keydown', onSliderKey);
  playButton.addEventListener('click', onPlay);
  const releaseTouch = holdTouch(svg, '.fishes__handle');

  function onResize(): void {
    if (disposed) return;
    layout();
    render();
  }

  let observer: ResizeObserver | null = null;
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(onResize);
    observer.observe(chart);
  } else if (typeof window !== 'undefined') {
    window.addEventListener('resize', onResize);
  }

  layout();
  ui.sync(step, reducedMotion);
  render();

  return {
    setStep(index: number): void {
      if (disposed || index === step) return;
      goToStep(index, true);
    },
    setReducedMotion(flag: boolean): void {
      if (disposed) return;
      reducedMotion = flag;
      if (flag) {
        hand.drop();
        stopPlaying();
        tween = null;
        settle();
        state.year = planetMode() ? STEP_YEARS[step] : state.year;
      }
      ui.sync(step, reducedMotion);
      render();
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      playing = false;
      tween = null;
      if (frame && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame);
      frame = 0;
      if (observer) observer.disconnect();
      else if (typeof window !== 'undefined') window.removeEventListener('resize', onResize);
      slider.removeEventListener('input', onSliderInput);
      slider.removeEventListener('keydown', onSliderKey);
      playButton.removeEventListener('click', onPlay);
      hand.dispose();
      releaseTouch();
      root.remove();
    },
  };
};

export default createFishesScene;
