/*
 * The rope and the three things in the deep. Each of them answers the pull in
 * its own way: the chest comes, the fish slips away and later leaps when it
 * wants, and what lies in the dark never moves.
 */

import { HALFWAY, IDLE, IN_THE_LIGHT, LEAP, RETURN, chestAt, deepOf } from './compose';
import type { Deep } from './compose';
import { clamp, lerp } from './engrave';
import type { Pt } from './engrave';

/** 0 the chest, 1 the old fish, 2 what is never seen. */
export type Find = 0 | 1 | 2;

export type Story = 'rest' | 'chest-follows' | 'chest-up' | 'chest-down' | 'fish-hooked' | 'fish-slips' | 'fish-leaps' | 'fish-uninvited' | 'fish-away' | 'tight';

/** Units that the hand has to rise until the chest stands on the rock. */
const WAY_UP = 96;
/** Seconds between the slip and the leap. */
const PAUSE = 0.95;
/** Seconds of a pull that runs by itself after a tap or a key. */
const PULL = 0.85;

export class Tackle {
  /** How far the chest is up, from 0 on its ledge to 1 on the rock. */
  chest = 0;
  /** Place of the hook, and how tight the rope is. */
  hook: Pt = IDLE;
  tight = 0;
  /** Seconds since the fish left its ledge, or -1 while it lies there. */
  leap = -1;
  /** Seconds since the hook slipped off, or -1. */
  slip = -1;
  /** Where the hook is wanted. */
  target: Find | null = 0;
  story: Story = 'rest';
  /** Seconds since the story last changed. */
  since = 0;

  private deep: Deep = deepOf({ boost: 1, prize: 1 });
  private aim = 0;
  private rise = 0;
  private from = 0;
  private held: Find | null = null;
  private alone = -1;
  private hint = -1;
  /** The visitor has pulled at something already. */
  touched = false;

  /** Fits rope and hook to the size in which the things are drawn. */
  fit(deep: Deep): void {
    this.deep = deep;
    this.hook = this.wanted();
  }

  private tell(story: Story): void {
    if (this.story === story) return;
    this.story = story;
    this.since = 0;
  }

  /** The state in which the step begins; the still picture shows every answer at once. */
  begin(still: boolean): void {
    this.chest = still ? HALFWAY : 0;
    this.aim = this.chest;
    this.hint = -1;
    this.leap = still ? IN_THE_LIGHT : -1;
    this.slip = -1;
    this.tight = 0;
    this.target = 0;
    this.held = null;
    this.alone = -1;
    this.touched = false;
    this.hook = this.chestHook();
    this.story = 'rest';
    this.since = 0;
  }

  /** The hand takes hold of the rope at one of the three. */
  grab(find: Find): void {
    this.touched = true;
    this.hint = -1;
    this.held = find;
    this.alone = -1;
    this.rise = 0;
    this.from = this.chest;
    this.target = find;
    if (find === 0) {
      this.aim = this.chest;
      this.tell('chest-follows');
    } else if (find === 1) {
      this.slip = -1;
      this.tell(this.leap < 0 ? 'fish-hooked' : 'fish-away');
    }
  }

  /** The hand has moved by so many units, upward positive. */
  move(rise: number): void {
    this.rise = rise;
    if (this.held === 0) {
      this.aim = clamp(this.from + rise / WAY_UP);
      this.tell(this.aim > 0.97 ? 'chest-up' : 'chest-follows');
    } else if (this.held === 1) {
      if (rise > 9 && this.slip < 0 && this.leap < 0) {
        this.slip = 0;
        this.tell('fish-slips');
      }
    } else if (this.held === 2 && rise > 5) this.tell('tight');
  }

  release(): void {
    if (this.held === 0) {
      this.aim = this.aim > HALFWAY + 0.08 || (this.from < 0.9 && this.rise > 26) ? 1 : 0;
      this.tell(this.aim === 1 ? 'chest-up' : 'chest-down');
    }
    this.held = null;
    this.rise = 0;
  }

  /** A pull that runs by itself: after a tap, a click or a key. The chest goes back when it is already up. */
  pull(find: Find): void {
    const down = find === 0 && this.chest > 0.9;
    this.grab(find);
    if (find === 0) {
      this.aim = down ? 0 : 1;
      this.held = null;
      this.tell(down ? 'chest-down' : 'chest-up');
      return;
    }
    this.alone = 0;
  }

  /** The same pull without the way there, for those who want less movement. */
  jump(find: Find): void {
    const down = find === 0 && this.chest > 0.9;
    this.touched = true;
    this.held = null;
    this.alone = -1;
    this.target = find;
    this.slip = -1;
    this.leap = -1;
    this.tight = 0;
    /* the still picture shows the chest at the surface; without the hook it lies on its ledge */
    if (find !== 0 && this.chest < 0.9) this.chest = 0;
    this.aim = this.chest;
    if (find === 0) {
      this.chest = down ? 0 : 1;
      this.aim = this.chest;
      this.tell(down ? 'chest-down' : 'chest-up');
      this.hook = this.wanted();
    } else if (find === 1) {
      this.leap = IN_THE_LIGHT;
      this.hook = [this.deep.mouth[0], this.deep.mouth[1] - 34];
      this.tell('fish-leaps');
    } else {
      this.tight = 1;
      this.hook = [this.deep.unknown[0], this.deep.unknown[1] - 4];
      this.tell('tight');
    }
  }

  /** The fish comes when it wants. */
  uninvited(): void {
    if (this.leap >= 0 || this.held !== null || this.alone >= 0) return;
    this.leap = 0;
    this.tell('fish-uninvited');
  }

  /** A short tug that shows what can be pulled. */
  tug(): void {
    if (this.touched || this.held !== null) return;
    this.hint = 0;
  }

  get busy(): boolean {
    return this.held !== null || this.alone >= 0 || this.leap >= 0 || this.slip >= 0 || this.tight > 0.01 || Math.abs(this.chest - this.aim) > 0.002;
  }

  /** True while the hand is on the rope at the third thing and pulls. */
  get straining(): boolean {
    return this.target === 2 && this.tight > 0.4;
  }

  advance(delta: number): void {
    this.since += delta;
    if (this.hint >= 0) {
      this.hint += delta;
      this.aim = this.hint < 0.7 ? 0.2 : 0;
      if (this.hint > 0.7) this.hint = -1;
    }
    if (this.alone >= 0) {
      this.alone += delta;
      this.move(lerp(0, 60, clamp((this.alone - 0.25) / (PULL - 0.25))));
      if (this.alone > (this.target === 2 ? PULL + 0.9 : PULL)) {
        this.alone = -1;
        this.release();
      }
    }
    this.chest += (this.aim - this.chest) * Math.min(1, delta * (this.held === 0 ? 16 : 3.4));
    if (Math.abs(this.aim - this.chest) < 0.002) this.chest = this.aim;
    if (this.slip >= 0) {
      this.slip += delta;
      if (this.slip > PAUSE && this.leap < 0) {
        this.leap = 0;
        this.slip = -1;
        this.tell('fish-leaps');
      }
    }
    if (this.leap >= 0) {
      this.leap += delta;
      if (this.leap >= LEAP + RETURN) this.leap = -1;
    }
    const strain = this.held === 2 ? clamp(this.rise / 40) : 0;
    this.tight += (strain - this.tight) * Math.min(1, delta * 9);
    if (this.tight < 0.003 && !strain) this.tight = 0;
    /* after a try the hook goes back to the chest, or hangs free when the chest is up */
    if (this.held === null && this.alone < 0 && this.target !== 0 && this.tight === 0 && this.slip < 0 && this.since > 1.4) this.target = 0;
    const [hx, hy] = this.wanted();
    const quick = Math.min(1, delta * (this.held !== null || this.alone >= 0 ? 15 : 7));
    this.hook = [lerp(this.hook[0], hx, quick), lerp(this.hook[1], hy, quick)];
  }

  private wanted(): Pt {
    const { mouth, unknown } = this.deep;
    if (this.target === 1) {
      const empty = this.slip >= 0 || this.leap >= 0;
      return empty ? [mouth[0] - 6, mouth[1] - 26 - Math.max(0, this.rise)] : [mouth[0], mouth[1] - Math.min(9, this.rise * 0.6)];
    }
    if (this.target === 2) return [unknown[0], unknown[1] - 5 * this.tight];
    return this.chest > 0.97 ? IDLE : this.chestHook();
  }

  /** The hook above the chest. */
  private chestHook(): Pt {
    const [x, y] = chestAt(this.chest);
    return [x, y - this.deep.lift];
  }
}

const WORDS: Record<Story, readonly [string, string]> = {
  rest: ['Two bases carry the ego.', 'Left, the pulse of the body. Right, three things: pull at each.'],
  'chest-follows': ['It follows your hand.', 'Pull the chest up into the light.'],
  'chest-up': ['Recalled at will.', 'The chest came when you pulled. Now a line ties it to the lamp.'],
  'chest-down': ['Out of mind.', 'The chest sinks back. You can bring it up whenever you want.'],
  'fish-hooked': ['The hook holds the old fish.', 'Pull it up.'],
  'fish-slips': ['It slips off.', 'The hook comes up empty.'],
  'fish-leaps': ['Breaks in uninvited.', 'You got nothing, and now the fish leaps through the light by itself.'],
  'fish-uninvited': ['Breaks in uninvited.', 'Nobody pulled. The fish leaps through the light when it wants.'],
  'fish-away': ['The ledge is empty.', 'The fish is on its way. Nobody holds it.'],
  tight: ['Never conscious.', 'The rope goes tight, the tower shakes, nothing comes but bubbles.'],
};

/** What the visitor sees now, in words. */
export const tellOf = (tackle: Tackle): readonly [string, string] => WORDS[tackle.story];
