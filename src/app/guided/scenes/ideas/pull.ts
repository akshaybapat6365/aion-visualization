/*
 * Lets somebody pull a large sheet about in a small window. The sheet has
 * weight: it runs on for a moment when it is let go, and it gives a little at
 * the edge before it comes back.
 */

import { ease, followPointer } from '../../sceneKit';
import type { Pt } from '../aion/engrave';

/** Pixels a finger may tremble before a touch becomes a pull. */
const SLACK = 7;
/** How far a sheet runs on: milliseconds at the speed it had when it was let go. */
const RUN = 260;

export interface Pull {
  /** The point of the sheet that is in the middle of the window. */
  readonly middle: Pt;
  /** A new size: a sheet that is `free` can be pulled, any other stays where it is put. */
  lay(size: { wide: number; high: number; hub: number; reach: number; free: boolean }, middle: Pt): void;
  /** The nearest point that may stand in the middle of the window. */
  within(point: Pt): Pt;
  /** Lets the sheet glide to a point, unless a finger holds it. */
  glide(to: Pt, still?: boolean): void;
  dispose(): void;
}

export function pullSheet(window_: HTMLElement, sheet: HTMLElement, moved: (middle: Pt, byHand: boolean) => void): Pull {
  let [wide, high, hub, reach] = [0, 0, 0, 0];
  let free = false;
  let middle: Pt = [0, 0];
  let frame = 0;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let pulledAt = -1000;

  const within = ([x, y]: Pt): Pt => {
    const far = Math.hypot(x - hub, y - hub);
    return far <= reach ? [x, y] : [hub + ((x - hub) / far) * reach, hub + ((y - hub) / far) * reach];
  };
  const put = (point: Pt, byHand = false): void => {
    middle = point;
    sheet.style.transform = `translate3d(${(wide / 2 - point[0]).toFixed(2)}px, ${(high / 2 - point[1]).toFixed(2)}px, 0)`;
    moved(point, byHand);
  };
  const stop = (): void => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  };
  const travel = (to: Pt, long: number, pace: (t: number) => number, byHand = false): void => {
    stop();
    const from = middle;
    if (reduced?.matches || typeof requestAnimationFrame !== 'function' || Math.hypot(to[0] - from[0], to[1] - from[1]) < 1) {
      put(to, byHand);
      return;
    }
    let start = 0;
    const step = (now: number): void => {
      start ||= now;
      const t = Math.min(1, (now - start) / long);
      const part = pace(t);
      frame = t < 1 ? requestAnimationFrame(step) : 0;
      put([from[0] + (to[0] - from[0]) * part, from[1] + (to[1] - from[1]) * part], byHand);
    };
    frame = requestAnimationFrame(step);
  };

  const hand = followPointer(window_, {
    press(event) {
      if (!free) return null;
      stop();
      return { x: event.clientX, y: event.clientY, from: middle, pulled: false, speed: [0, 0] as Pt, time: event.timeStamp };
    },
    move(event, held) {
      const [dx, dy] = [event.clientX - held.x, event.clientY - held.y];
      if (!held.pulled) {
        if (Math.hypot(dx, dy) < SLACK) return;
        held.pulled = true;
        held.x += dx;
        held.y += dy;
        window_.classList.add('is-pulled');
        return;
      }
      const wanted: Pt = [held.from[0] - dx, held.from[1] - dy];
      const edge = within(wanted);
      const next: Pt = [edge[0] + (wanted[0] - edge[0]) * 0.3, edge[1] + (wanted[1] - edge[1]) * 0.3];
      const passed = Math.max(1, event.timeStamp - held.time);
      const weight = Math.min(1, passed / 60);
      held.speed = [held.speed[0] + ((next[0] - middle[0]) / passed - held.speed[0]) * weight, held.speed[1] + ((next[1] - middle[1]) / passed - held.speed[1]) * weight];
      held.time = event.timeStamp;
      put(next, true);
    },
    release({ pulled, speed, time }, up) {
      window_.classList.remove('is-pulled');
      if (!pulled || !up) return;
      pulledAt = up.timeStamp;
      const run = reduced?.matches || up.timeStamp - time > 90 ? 0 : RUN;
      const goal = within([middle[0] + speed[0] * run, middle[1] + speed[1] * run]);
      const long = Math.hypot(goal[0] - middle[0], goal[1] - middle[1]);
      travel(goal, Math.min(900, 280 + long * 2.4), (t) => 1 - (1 - t) ** 4, true);
    },
  });
  const rest = (): void => {
    if (!reduced?.matches) return;
    hand.drop();
    stop();
  };
  /* whoever has just pulled did not mean the star under the finger */
  const click = (event: Event): void => {
    if (!hand.held && event.timeStamp - pulledAt > 60) return;
    event.preventDefault();
    event.stopPropagation();
  };

  reduced?.addEventListener?.('change', rest);
  window_.addEventListener('click', click, true);

  return {
    get middle() {
      return middle;
    },
    within,
    lay(size, point) {
      stop();
      hand.drop();
      ({ wide, high, hub, reach, free } = size);
      window_.classList.toggle('is-free', free);
      put(free ? within(point) : [hub, hub]);
    },
    glide(to, still = false) {
      if (!free || hand.held) return;
      const goal = within(to);
      const long = Math.hypot(goal[0] - middle[0], goal[1] - middle[1]);
      if (still) {
        stop();
        put(goal);
      } else travel(goal, Math.min(1100, 420 + long * 1.1), ease);
    },
    dispose() {
      stop();
      hand.dispose();
      reduced?.removeEventListener?.('change', rest);
      window_.removeEventListener('click', click, true);
    },
  };
}
