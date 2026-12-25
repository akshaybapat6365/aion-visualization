/*
 * The walk of the king and what the garden does while he passes: heads go up,
 * birds fly off, grass bends after him. When he stands still, a ring of pull
 * runs out from the stone, and everything it reaches turns back to the stone.
 */

import { clamp } from './engrave';
import type { Pt } from './engrave';
import { DRAWS, FLOCK, HERD, KING_START, SHIPS, atStone, drawnTo, keepInside, pullDelay } from './world';
import type { Blade } from './world';
import type { Lean } from './paint';

const DEER_NOTICE = 0.36;
const BIRD_NOTICE = 0.24;
const SHIP_NOTICE = 0.66;
const GRASS_NOTICE = 0.24;
/** Length of one flight of a bird, in seconds. */
export const FLIGHT = 1.7;
/** The ring has left the garden after this time. */
const PULL_LONG = 1.5;

export type Mood = 'start' | 'pass' | 'pull' | 'rest' | 'kneel';

const toward = (value: number, goal: number, pace: number): number => (value < goal ? Math.min(goal, value + pace) : Math.max(goal, value - pace));

export const shipAt = ([angle, out]: readonly [number, number]): Pt => [Math.sin(angle) * out, Math.cos(angle) * out];

export class Walk {
  king: Pt = [...KING_START];
  goal: Pt = [...KING_START];
  /** -1 looks to the left, 1 to the right. */
  facing = -1;
  /** Way he has gone, for the swing of his steps. */
  gone = 0;
  moving = false;
  held = false;
  /** 0 stands, 1 kneels before the stone. */
  bow = 0;
  /** Seconds since the ring of pull has left the stone; -1 while it rests. */
  pull = -1;
  mood: Mood = 'start';
  walked = false;
  readonly deer = HERD.map(() => ({ lift: 0, back: 0, awake: false }));
  readonly birds = FLOCK.map(() => ({ air: -1, awake: false }));
  readonly ships = SHIPS.map(() => ({ turn: 0, awake: false }));
  readonly grass: { a: number; v: number; x: number; z: number; awake: boolean }[];
  readonly leans: Lean[];
  /** Led away from the stone, he is not drawn back at once. */
  private leaves = false;
  /** How far the stone reaches for him. */
  private reach = DRAWS;
  private still = 0;
  private stirred = false;
  private readonly tufts: readonly Blade[];

  constructor(tufts: readonly Blade[]) {
    this.tufts = tufts;
    this.grass = tufts.map(() => ({ a: 0, v: 0, x: 0, z: 0, awake: false }));
    this.leans = tufts.map(() => ({ x: 0, z: 0, glow: 0 }));
    this.lean();
  }

  /** Sends the king to a place on the ground. */
  send(x: number, z: number, reach = DRAWS): void {
    this.reach = reach;
    if (this.kneels()) this.leaves = true;
    this.goal = keepInside(x, z);
    this.walked = true;
  }

  private distance(x: number, z: number): number {
    return Math.hypot(x - this.king[0], z - this.king[1]);
  }

  /** The king goes on for a moment; true while anything in the garden moves. */
  advance(seconds: number): boolean {
    const [kx, kz] = this.king;
    const way: Pt = [this.goal[0] - kx, this.goal[1] - kz];
    const long = Math.hypot(way[0], way[1]);
    const step = (this.held ? 1.7 : 0.62) * seconds;
    this.moving = long > 0.006;
    if (Math.hypot(kx, kz) > this.reach) this.leaves = false;
    if (this.moving) {
      const share = Math.min(1, step / long);
      let next: Pt = [kx + way[0] * share, kz + way[1] * share];
      if (Math.hypot(next[0], next[1]) < Math.hypot(...keepInside(next[0], next[1])) - 1e-6) {
        /* the stone is in the way: he goes round it */
        next = keepInside(next[0], next[1]);
        if (Math.hypot(next[0] - kx, next[1] - kz) < step * 0.25) {
          const side = Math.sign(kx * way[1] - kz * way[0]) || 1;
          next = keepInside(kx - (kz * side * step) / 0.2, kz + (kx * side * step) / 0.2);
        }
      }
      if (Math.abs(way[0]) > 0.012) this.facing = way[0] > 0 ? 1 : -1;
      this.gone += Math.min(long, step);
      this.king = next;
      this.still = 0;
      this.stirred = true;
      this.pull = -1;
      this.mood = 'pass';
    } else {
      this.still += seconds;
      /* the pull comes when he is let go and stands still */
      if (this.stirred && !this.held && this.still > 0.34) {
        const near = this.walked && !this.leaves && !this.kneels() ? drawnTo(kx, kz, this.reach) : null;
        if (near) {
          this.goal = near;
          this.still = 0;
        } else {
          this.stirred = false;
          this.pull = 0;
          this.mood = 'pull';
        }
      }
    }
    if (this.pull >= 0) {
      this.pull += seconds;
      if (this.pull > PULL_LONG) {
        this.pull = -1;
        /* after he has come in by himself, the invitation returns */
        this.mood = !this.walked ? 'start' : this.kneels() ? 'kneel' : 'rest';
      }
    }
    let busy = this.moving || this.stirred || this.pull >= 0;
    const bow = this.kneels() && !this.moving && !this.held ? 1 : 0;
    if (this.bow !== bow) {
      this.bow = toward(this.bow, bow, seconds * 3.2);
      if (bow) this.facing = this.king[0] > 0 ? -1 : 1;
      busy = true;
    }
    const wakes = (awake: boolean, x: number, z: number, room: number): boolean => {
      const far = this.distance(x, z);
      if (this.moving && far < room) return true;
      if (this.pull >= 0 && this.pull > pullDelay(x, z)) return false;
      return awake && far < room * 1.5;
    };
    this.deer.forEach((state, index) => {
      const { x, z } = HERD[index];
      state.awake = wakes(state.awake, x, z, DEER_NOTICE);
      /* the body goes on pointing to the stone; only the head turns */
      const behind = (this.king[0] - x) * (x > 0 ? 1 : -1) > 0.02;
      const lift = state.awake ? 1 : 0;
      const back = state.awake && behind ? 1 : 0;
      if (state.lift !== lift || state.back !== back) busy = true;
      state.lift = toward(state.lift, lift, seconds * 4.2);
      state.back = toward(state.back, back, seconds * 4.2);
    });
    this.birds.forEach((state, index) => {
      const [x, z] = FLOCK[index];
      const near = this.moving && this.distance(x, z) < BIRD_NOTICE;
      if (state.air < 0 && near && !state.awake) state.air = 0;
      state.awake = near;
      if (state.air >= 0) {
        state.air += seconds;
        busy = true;
        if (state.air > FLIGHT + (index % 3) * 0.12) state.air = -1;
      }
    });
    this.ships.forEach((state, index) => {
      const [x, z] = shipAt(SHIPS[index]);
      state.awake = wakes(state.awake, x, z, SHIP_NOTICE);
      const turn = state.awake ? 1 : 0;
      if (state.turn !== turn) busy = true;
      state.turn = toward(state.turn, turn, seconds * 2.6);
    });
    this.grass.forEach((state, index) => {
      const { x, z } = this.tufts[index];
      state.awake = wakes(state.awake, x, z, GRASS_NOTICE);
      if (state.awake) {
        const far = this.distance(x, z) || 1e-3;
        state.x = (this.king[0] - x) / far;
        state.z = (this.king[1] - z) / far;
        state.a = toward(state.a, 1, seconds * 7);
        state.v = 0;
        busy = true;
      } else if (Math.abs(state.a) > 0.004 || Math.abs(state.v) > 0.03) {
        /* swings back past the rest once or twice */
        state.v += (-150 * state.a - 9 * state.v) * seconds;
        state.a = clamp(state.a + state.v * seconds, -0.6, 1);
        busy = true;
      } else {
        state.a = 0;
        state.v = 0;
      }
    });
    this.lean();
    return busy;
  }

  private lean(): void {
    this.tufts.forEach(({ x, z }, index) => {
      const { a, x: tx, z: tz } = this.grass[index];
      const far = Math.hypot(x, z) || 1;
      const lean = this.leans[index];
      lean.x = (-x / far) * (1 - a) + tx * a;
      lean.z = (-z / far) * (1 - a) + tz * a;
      lean.glow = this.pull >= 0 ? clamp(1 - Math.abs(this.pull - pullDelay(x, z)) / 0.11) : 0;
    });
  }

  kneels(): boolean {
    return atStone(this.king[0], this.king[1]);
  }

  /** The finished state at once: he has arrived and everything has turned back; while he is held, those nearby look at him. */
  settle(): void {
    if (Math.hypot(...this.goal) > this.reach) this.leaves = false;
    if (this.walked && !this.leaves && !this.held) this.goal = drawnTo(this.goal[0], this.goal[1], this.reach) ?? this.goal;
    this.king = [...this.goal];
    this.moving = false;
    this.stirred = false;
    this.pull = -1;
    if (this.goal[0] !== KING_START[0] || this.goal[1] !== KING_START[1]) this.facing = this.king[0] > 0 ? -1 : 1;
    this.bow = this.kneels() && !this.held ? 1 : 0;
    this.deer.forEach((state, index) => {
      const { x, z } = HERD[index];
      state.awake = this.held && this.distance(x, z) < DEER_NOTICE;
      state.lift = state.awake ? 1 : 0;
      state.back = state.awake && (this.king[0] - x) * (x > 0 ? 1 : -1) > 0.02 ? 1 : 0;
    });
    for (const state of this.birds) state.air = -1;
    this.ships.forEach((state, index) => {
      const [x, z] = shipAt(SHIPS[index]);
      state.awake = this.held && this.distance(x, z) < SHIP_NOTICE;
      state.turn = state.awake ? 1 : 0;
    });
    this.grass.forEach((state, index) => {
      const { x, z } = this.tufts[index];
      const far = this.distance(x, z) || 1e-3;
      state.awake = this.held && far < GRASS_NOTICE;
      state.a = state.awake ? 1 : 0;
      state.v = 0;
      if (state.awake) {
        state.x = (this.king[0] - x) / far;
        state.z = (this.king[1] - z) / far;
      }
    });
    if (this.walked) this.mood = this.held ? 'pass' : this.kneels() ? 'kneel' : 'rest';
    this.lean();
  }

  /** What one sees now, in words. */
  words(): readonly [string, string] {
    if (this.mood === 'start') return ['The ego.', 'The small king thinks he is the highest. Lead him through the garden.'];
    if (this.mood === 'pull') return ['Then the pull.', 'A gold ring runs out from the stone, and everything turns back to it.'];
    if (this.mood === 'rest') return ['The other center.', 'Animals, ships and grass point to the gold stone, not to the king.'];
    if (this.mood === 'kneel') return ['At the stone.', 'The king kneels and holds out his crown to something higher.'];
    const seen: string[] = [];
    if (this.deer.some(({ awake }) => awake)) seen.push('the deer lift their heads');
    if (this.birds.some(({ air }) => air >= 0)) seen.push('the birds fly up');
    if (this.ships.some(({ awake }) => awake)) seen.push('ships turn their bows');
    const text = seen.length > 1 ? `${seen.slice(0, -1).join(', ')} and ${seen[seen.length - 1]}` : (seen[0] ?? 'the grass bends after him');
    return ['He passes.', `${text[0].toUpperCase()}${text.slice(1)}.`];
  }
}
