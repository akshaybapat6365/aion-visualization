/*
 * The chain of four links. It is either laid out by the directions of its
 * links, from a straight line to a closed ring, or it hangs and swings with
 * its own weight while somebody holds the lower end.
 */

import { clamp } from './engrave';
import type { Pt } from './engrave';

export const LINKS = 4;

/** Directions of the four links in degrees, clockwise from "to the right": hanging straight, and closed. */
export const STRAIGHT: readonly number[] = [90, 90, 90, 90];
export const CLOSED: readonly number[] = [45, 135, 225, 315];

const RAD = Math.PI / 180;

/** The five points of the chain. `grow` shortens links that are not there yet. */
export function pointsOf(top: Pt, length: number, turns: readonly number[], grow: readonly number[] = [1, 1, 1, 1]): Pt[] {
  const out: Pt[] = [top];
  turns.forEach((turn, index) => {
    const [x, y] = out[index];
    const reach = length * grow[index];
    out.push([x + Math.cos(turn * RAD) * reach, y + Math.sin(turn * RAD) * reach]);
  });
  return out;
}

/** Directions of the links of a given chain, each as close as possible to the directions it will turn to. */
export function turnsOf(points: readonly Pt[], near: readonly number[]): number[] {
  return near.map((goal, index) => {
    const [ax, ay] = points[index];
    const [bx, by] = points[index + 1];
    const turn = Math.atan2(by - ay, bx - ax) / RAD;
    return turn + 360 * Math.round((goal - turn) / 360);
  });
}

/** Size of one link so that a chain whose end hangs `drop` pixels under its top just fits into `span` pixels. */
export const linkFor = (span: number, drop: number): number => (2 * span - clamp(drop, 0, span)) / 4;

type Node = [number, number];

/** Two neighbouring crystals are solid, so the chain cannot fold flat. */
const NEAREST = 1.04;
const WEIGHT = 11;
const PACE = 1 / 240;

/** The heavy necklace. Measures are links: one link is 1 long, the top hangs at 0, 0 and y points down. */
export class Necklace {
  readonly at: Node[] = Array.from({ length: LINKS + 1 }, (_, index) => [0, index]);
  private last: Node[] = this.at.map(([x, y]) => [x, y]);
  private rest = 0;
  /** Where the lower end is held, or null when it hangs free. */
  hold: Pt | null = null;

  /** Takes over a chain that is already laid out. */
  take(points: readonly Pt[], length: number): void {
    const [x0, y0] = points[0];
    points.forEach(([x, y], index) => {
      this.at[index] = [(x - x0) / length, (y - y0) / length];
      this.last[index] = [...this.at[index]] as Node;
    });
    this.rest = 0;
  }

  get end(): Pt {
    return this.at[LINKS];
  }

  /** How fast the chain still moves, in links per second. */
  get speed(): number {
    return this.at.reduce((most, [x, y], index) => Math.max(most, Math.hypot(x - this.last[index][0], y - this.last[index][1]) / PACE), 0);
  }

  run(seconds: number): void {
    this.rest = Math.min(0.06, this.rest + seconds);
    while (this.rest >= PACE) {
      this.rest -= PACE;
      this.step();
    }
  }

  /** Lets the chain come to rest without showing the way there. */
  settle(): void {
    for (let round = 0; round < 900; round += 1) this.step(0.965);
    this.last = this.at.map(([x, y]) => [x, y]);
  }

  private step(keep = 0.9935): void {
    const { at, last, hold } = this;
    /* the more the end is lifted, the more the chain opens to its two sides */
    const lifted = clamp((LINKS - at[LINKS][1]) / LINKS);
    const push = [0, 0.34, 0.42, -0.26, 0];
    for (let index = 1; index <= LINKS; index += 1) {
      const [x, y] = at[index];
      const vx = (x - last[index][0]) * keep;
      const vy = (y - last[index][1]) * keep;
      last[index] = [x, y];
      const side = hold ? push[index] * lifted : 0;
      at[index] = [x + vx + side * WEIGHT * PACE * PACE, y + vy + WEIGHT * PACE * PACE];
    }
    if (hold) at[LINKS] = [hold[0], hold[1]];
    /* however fast somebody pulls, the chain hangs from its top point and never flies above it */
    for (let index = 1; index < LINKS; index += 1) at[index][1] = Math.max(at[index][1], 0.42);
    for (let round = 0; round < 14; round += 1) {
      for (let index = 0; index < LINKS; index += 1) this.tie(index, index + 1, 1, false);
      for (let index = 0; index + 2 <= LINKS; index += 1) this.tie(index, index + 2, NEAREST, true);
      this.tie(1, LINKS, NEAREST * 0.94, true);
      this.tie(0, LINKS - 1, 0.94, true);
    }
  }

  /** Brings two points to a distance; with `least` they may be further apart. */
  private tie(a: number, b: number, goal: number, least: boolean): void {
    const { at, hold } = this;
    const dx = at[b][0] - at[a][0];
    const dy = at[b][1] - at[a][1];
    const span = Math.hypot(dx, dy) || 1e-6;
    if (least && span >= goal) return;
    const freeA = a === 0 ? 0 : 1;
    const freeB = b === LINKS && hold ? 0 : 1;
    if (!freeA && !freeB) return;
    const share = (span - goal) / span / (freeA + freeB);
    at[a][0] += dx * share * freeA;
    at[a][1] += dy * share * freeA;
    at[b][0] -= dx * share * freeB;
    at[b][1] -= dy * share * freeB;
  }
}
