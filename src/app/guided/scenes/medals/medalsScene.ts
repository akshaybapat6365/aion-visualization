/*
 * The medal that one holds in the hand. It comes from its place in the
 * cabinet, follows the finger that pulls it sideways, has weight, and swings
 * until it lies flat. Medal after medal rolls in and out; a step of the scene
 * is one medal. The finger that moves up or down still scrolls the page.
 */

import { getMedals, otherSide, pictureOf } from '../../../data/medals';
import type { Side } from '../../../data/medals';
import { followPointer } from '../../sceneKit';
import type { GuidedSceneHandle, GuidedSceneOptions } from '../../types';
import { clamp, lerp } from '../aion/engrave';
import type { Place } from './cabinet';
import { Coin, HOME } from './coin';
import type { Pose } from './coin';
import { loadLetters, printMedal } from './print';

import './medals.css';

export interface MedalsSceneOptions extends GuidedSceneOptions {
  /** The side that lies up when a medal comes. */
  sideOf?: (index: number) => Side;
  /** Where the first medal comes from. */
  from?: Place | null;
  /** A small print of the medal that is there already; it serves until the large one is ready. */
  sketch?: (index: number, side: Side) => HTMLCanvasElement | null;
  /** 1 while one looks at the bright side, -1 at the dark side, 0 at the edge. */
  onTurn?: (facing: number) => void;
  onSide?: (side: Side) => void;
}

export interface MedalsSceneHandle extends GuidedSceneHandle {
  /** Turns the medal over: 1 to the right, -1 to the left. */
  turnOver(way?: 1 | -1): void;
  /** Lays the medal back into its place in the cabinet. */
  leave(to: Place | null, done: () => void): void;
}

/** Strength that pulls the medal flat, resistance of the air, friction, speed of a hand that turns it over. */
const WEIGHT = 21;
const AIR = 2.3;
const RUB = 1.4;
const HAND = 7.6;
const TICK = 1 / 240;
/** What a short pull of the finger gets on top, so that a flick is enough. */
const FLICK = 1.35;

interface Sheet {
  canvas: HTMLCanvasElement;
  state: 'empty' | 'sketch' | 'print';
}

interface Move {
  coin: Coin;
  from: Pose;
  to: Pose;
  start: number;
  time: number;
  ease: (t: number) => number;
  done?: () => void;
}

/** How a medal that nobody holds goes on turning after a short time. */
function fall(angle: number, speed: number, time: number): [angle: number, speed: number] {
  const pull = -WEIGHT * Math.sin(2 * angle);
  const next = speed + (pull - AIR * speed) * time;
  const rub = RUB * time;
  const slowed = Math.abs(next) <= rub && Math.abs(pull) < RUB ? 0 : next - Math.sign(next) * rub;
  return [angle + slowed * time, slowed];
}

/** The half turn on which a medal comes to rest that is let go like this. */
export function landing(angle: number, speed: number): number {
  let [a, v] = [angle, speed];
  for (let ticks = 0; ticks < 9 / TICK; ticks += 1) {
    [a, v] = fall(a, v, TICK);
    if (v === 0) break;
  }
  return Math.round(a / Math.PI);
}

/** The speed after a flick: strong enough for the next side, and never so strong that the medal comes round to the same one. */
export function flicked(angle: number, speed: number): number {
  const way = Math.sign(speed);
  if (Math.abs(speed) < 2.2) return speed;
  const half = angle / Math.PI;
  const next = way > 0 ? Math.floor(half) + 1 : Math.ceil(half) - 1;
  let size = Math.min(15, Math.abs(speed));
  for (let trial = 0; trial < 40; trial += 1) {
    const far = (landing(angle, way * size) - next) * way;
    if (!far) break;
    size *= far > 0 ? 0.93 : 1.06;
  }
  return way * size;
}

const easeOut = (t: number): number => 1 - (1 - t) ** 3;
const easeIn = (t: number): number => t ** 2.2;
const easeBoth = (t: number): number => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

export default function createMedalsScene(host: HTMLElement, options: MedalsSceneOptions): MedalsSceneHandle {
  const medals = getMedals();
  const { sideOf = () => 'bright' as Side, sketch, onTurn, onSide } = options;
  let still = options.reducedMotion;
  let index = clamp(options.initialStep ?? 0, 0, medals.length - 1);
  let gone = false;
  let leaving = false;

  const root = document.createElement('div');
  root.className = 'medals';
  const grip = document.createElement('div');
  grip.className = 'medals__grip';
  grip.setAttribute('role', 'img');
  root.append(grip);
  host.append(root);

  const clean: (() => void)[] = [];
  const listen = (target: EventTarget, name: string, handler: (event: never) => void, how?: AddEventListenerOptions): void => {
    target.addEventListener(name, handler as EventListener, how);
    clean.push(() => target.removeEventListener(name, handler as EventListener, how));
  };

  /* ---------- the prints ---------- */

  let wide = root.clientWidth;
  let letters = false;
  const sheets = new Map<string, Sheet>();
  const sheetOf = (step: number, side: Side): Sheet => {
    const key = `${step} ${side}`;
    let sheet = sheets.get(key);
    if (!sheet) {
      const canvas = document.createElement('canvas');
      canvas.className = `medals__face medals__face--${side}`;
      sheet = { canvas, state: 'empty' };
      sheets.set(key, sheet);
    }
    return sheet;
  };
  const print = (step: number, side: Side): void => {
    const sheet = sheetOf(step, side);
    if (letters && printMedal(sheet.canvas, medals[step], side, wide)) sheet.state = 'print';
  };
  /** Something to look at before the large print is ready. */
  const prepare = (step: number, side: Side): void => {
    const sheet = sheetOf(step, side);
    if (sheet.state !== 'empty') return;
    const small = sketch?.(step, side);
    const pen = small?.width && wide ? sheet.canvas.getContext('2d') : null;
    if (!small || !pen) {
      print(step, side);
      return;
    }
    const pixels = Math.round(wide * Math.min(2, window.devicePixelRatio || 1));
    sheet.canvas.width = pixels;
    sheet.canvas.height = pixels;
    /* the small print has a margin for its shadow */
    const margin = (small.width * 16) / 434;
    pen.beginPath();
    pen.arc(pixels / 2, pixels / 2, (pixels / 2) * 0.995, 0, Math.PI * 2);
    pen.clip();
    /* the medal in the cabinet lies a little tilted, the one in the hand is upright */
    pen.translate(pixels / 2, pixels / 2);
    pen.rotate(-(Number(small.dataset.tilt) || 0));
    pen.translate(-pixels / 2, -pixels / 2);
    pen.drawImage(small, margin, margin, small.width - 2 * margin, small.height - 2 * margin, 0, 0, pixels, pixels);
    sheet.state = 'sketch';
  };
  const near = (step: number): number => (step + medals.length) % medals.length;
  /** The large prints are made while nothing moves: first what one sees, then the back, then the neighbors. */
  const nextPrint = (): [number, Side] | undefined => {
    const seen = side;
    const wanted: [number, Side][] = [[index, seen], [index, otherSide(seen)], [near(index + 1), sideOf(near(index + 1))], [near(index - 1), sideOf(near(index - 1))]];
    return wanted.find(([step, face]) => sheetOf(step, face).state !== 'print');
  };
  let printing = 0;
  const printLater = (): void => {
    window.clearTimeout(printing);
    printing = window.setTimeout(() => {
      printing = 0;
      if (gone || leaving || !calm() || !letters || !wide) return;
      const job = nextPrint();
      if (!job) return;
      print(...job);
      if (sheetOf(...job).state === 'print') printLater();
    }, 40);
  };
  const forget = (keep: readonly number[]): void => {
    for (const [key, { canvas }] of sheets) {
      if (keep.includes(Number.parseInt(key, 10))) continue;
      canvas.width = 0;
      canvas.height = 0;
      sheets.delete(key);
    }
  };

  /* ---------- the turning ---------- */

  let angle = sideOf(index) === 'dark' ? Math.PI : 0;
  let speed = 0;
  /** Where the medal comes to rest, and the way in which a hand turns it over right now. */
  let goal = angle;
  let push: 0 | 1 | -1 = 0;
  /** A medal leans a little toward the mouse that moves over it. */
  let lean = 0;
  let leanGoal = 0;
  let resting = 0;
  let side: Side = sideOf(index);
  let facing = NaN;
  const moves: Move[] = [];

  const faces = (step: number): Record<Side, HTMLCanvasElement> => ({ bright: sheetOf(step, 'bright').canvas, dark: sheetOf(step, 'dark').canvas });
  prepare(index, side);
  let coin = new Coin(faces(index));
  grip.append(coin.element);

  const moving = (): boolean => Boolean(hand.held || push || moves.length) || Math.abs(speed) > 0.012 || Math.abs(leanGoal - lean) > 0.001;
  /** Nearly at rest: a large print can be made without a stumble that one would see. */
  const calm = (): boolean => !hand.held && !push && !moves.length && Math.abs(speed) < 0.5 && Math.abs(angle - goal) < 0.07;

  const tell = (): void => {
    const cos = Math.cos(angle);
    if (Math.abs(cos - facing) > 1e-4 || Number.isNaN(facing)) {
      facing = cos;
      onTurn?.(cos);
    }
    const seen: Side = cos >= 0 ? 'bright' : 'dark';
    if (seen === side) return;
    side = seen;
    label();
    onSide?.(seen);
  };
  const label = (): void => grip.setAttribute('aria-label', `The ${side} side of the medal. ${pictureOf(medals[index], side)}`);
  const show = (): void => {
    /* the back is needed as soon as the medal stands steep */
    if (Math.abs(Math.sin(angle)) > 0.8) for (const face of ['bright', 'dark'] as const) if (sheetOf(index, face).state === 'empty') prepare(index, face);
    if (wide) coin.turn(angle + lean, wide);
    tell();
  };

  const advance = (time: number): void => {
    if (hand.held) return;
    if (push) {
      if ((goal - angle) * push < Math.PI / 2 - 0.1) push = 0;
      else speed += (push * HAND - speed) * (1 - Math.exp(-9 * time));
    }
    if (push) angle += speed * time;
    else {
      [angle, speed] = fall(angle, speed, time);
      goal = Math.round(angle / Math.PI) * Math.PI;
    }
  };

  let frame = 0;
  let last = 0;
  const run = (now: number): void => {
    /* a slow device shows fewer pictures of the swing, but the swing takes no longer */
    const passed = Math.min(0.25, Math.max(0, (now - last) / 1000));
    last = now;
    for (let left = passed; left > 0; left -= TICK) advance(Math.min(TICK, left));
    lean += (leanGoal - lean) * (1 - Math.exp(-8 * passed));
    for (const move of [...moves]) {
      const t = clamp((now - move.start) / move.time);
      const k = move.ease(t);
      const [a, b] = [move.from, move.to];
      move.coin.place(t < 1 || move.to !== HOME ? { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), scale: lerp(a.scale, b.scale, k), spin: lerp(a.spin, b.spin, k) } : HOME);
      if (t < 1) continue;
      moves.splice(moves.indexOf(move), 1);
      move.done?.();
    }
    if (gone) return;
    if (!moving()) {
      angle = goal;
      speed = 0;
      lean = leanGoal;
    }
    show();
    if (!printing && calm()) printLater();
    frame = moving() ? requestAnimationFrame(run) : 0;
  };
  const wake = (): void => {
    if (frame || gone) return;
    last = performance.now();
    frame = requestAnimationFrame(run);
  };
  const halt = (): void => {
    cancelAnimationFrame(frame);
    frame = 0;
  };
  /** The other side at once, without the turn. */
  const flip = (): void => {
    halt();
    angle = Math.round(goal / Math.PI) * Math.PI + Math.PI;
    goal = angle;
    speed = 0;
    push = 0;
    hand.drop();
    show();
    printLater();
  };
  const turnOver = (way: 1 | -1 = 1): void => {
    if (gone || leaving) return;
    if (still || !wide) {
      flip();
      return;
    }
    hand.drop();
    const flat = Math.round((push ? goal : angle) / Math.PI) * Math.PI;
    goal = flat + way * Math.PI;
    push = way;
    wake();
  };

  /* ---------- the finger ---------- */

  /* Hover only tilts the medal when no one holds it. */
  listen(grip, 'pointermove', (event: PointerEvent) => {
    if (hand.held || event.pointerType !== 'mouse' || still || leaving) return;
    const box = grip.getBoundingClientRect();
    leanGoal = clamp((event.clientX - box.left - box.width / 2) / (box.width / 2 || 1), -1, 1) * 0.1;
    wake();
    window.clearTimeout(resting);
    resting = window.setTimeout(() => {
      leanGoal = 0;
      wake();
    }, 420);
  });
  const hand = followPointer(grip, {
    press(event) {
      if (leaving) return null;
      push = 0;
      speed = 0;
      leanGoal = 0;
      grip.classList.add('is-held');
      if (!still) wake();
      return { x: event.clientX, y: event.clientY, angle, far: 0, start: event.timeStamp, time: event.timeStamp, speed: 0 };
    },
    move(event, held) {
      const way = event.clientX - held.x;
      held.far = Math.max(held.far, Math.abs(way), Math.abs(event.clientY - held.y));
      if (still) {
        if (Math.abs(way) > wide * 0.16) flip();
        return;
      }
      const now = event.timeStamp;
      const next = held.angle + (way * Math.PI) / (wide || 1);
      const passed = Math.max(1, now - held.time) / 1000;
      held.speed = lerp(held.speed, (next - angle) / passed, 1 - Math.exp(-passed * 45));
      held.time = now;
      angle = next;
      goal = Math.round(angle / Math.PI) * Math.PI;
      wake();
    },
    release({ far, x, start, time, speed: pace }, up) {
      grip.classList.remove('is-held');
      if (!up) speed = 0;
      else if (far < 7 && up.timeStamp - start < 600) {
        /* a tap pushes the half that it meets away from the eye */
        const box = grip.getBoundingClientRect();
        turnOver(x < box.left + box.width / 2 ? -1 : 1);
        return;
      } else speed = flicked(angle, up.timeStamp - time < 90 ? pace * FLICK : 0);
      if (!still) wake();
    },
  });
  listen(grip, 'pointerleave', () => {
    leanGoal = 0;
    if (!still) wake();
  });

  /* ---------- coming and going ---------- */

  const poseFrom = (place: Place): Pose => {
    const box = grip.getBoundingClientRect();
    return { x: place.x - box.left - box.width / 2, y: place.y - box.top - box.height / 2, scale: place.wide / (wide || 1), spin: place.lean };
  };
  const arrive = (from: Pose, time: number, ease: (t: number) => number, swing: number): void => {
    coin.place(from);
    speed = swing;
    moves.push({ coin, from, to: HOME, start: performance.now(), time, ease });
    wake();
  };
  const enter = (step: number, way: 1 | -1): void => {
    halt();
    const old = coin;
    for (const move of moves.splice(0)) if (move.coin !== old) move.coin.dispose();
    hand.drop();
    push = 0;
    index = step;
    side = sideOf(step);
    angle = side === 'dark' ? Math.PI : 0;
    goal = angle;
    speed = 0;
    lean = 0;
    facing = NaN;
    if (still || !wide) old.dispose();
    prepare(step, side);
    coin = new Coin(faces(step));
    grip.append(coin.element);
    label();
    if (!still && wide) {
      const box = grip.getBoundingClientRect();
      /* one rolls out of the window, the other rolls in from the opposite side */
      const middle = box.left + box.width / 2;
      const out = (way > 0 ? middle : window.innerWidth - middle) + wide * 0.56;
      const far = (way > 0 ? window.innerWidth - middle : middle) + wide * 0.56;
      const roll = (x: number): Pose => ({ x, y: 0, scale: 1, spin: (2 * x) / wide });
      moves.push({ coin: old, from: old.where, to: roll(-way * out), start: performance.now(), time: 560, ease: easeIn, done: () => old.dispose() });
      arrive(roll(way * far), lerp(640, 900, clamp(far / 1400)), easeOut, 0);
      moves[moves.length - 1].done = () => {
        speed = -way * 3.1;
      };
    }
    show();
    forget([step, near(step + 1), near(step - 1)]);
    printLater();
  };

  const measure = (): void => {
    const now = root.clientWidth;
    if (gone || now === wide) return;
    wide = now;
    for (const sheet of sheets.values()) if (sheet.state === 'sketch') sheet.state = 'empty';
      else if (sheet.state === 'print') sheet.state = 'sketch';
    show();
    printLater();
  };
  const sight = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
  if (sight) sight.observe(root);
  else listen(window, 'resize', measure);

  label();
  show();
  void loadLetters().then(() => {
    if (gone) return;
    letters = true;
    if (sheetOf(index, side).state === 'empty') print(index, side);
    root.classList.add('is-ready');
    printLater();
  });
  if (!still && wide) {
    if (options.from) arrive(poseFrom(options.from), 760, easeOut, 3.6);
    else {
      speed = 3.1;
      wake();
    }
  }

  return {
    setStep(next) {
      const step = clamp(Math.round(next), 0, medals.length - 1);
      if (step === index || gone || leaving) return;
      const far = step - index;
      enter(step, Math.abs(far) > medals.length / 2 ? (far > 0 ? -1 : 1) : far > 0 ? 1 : -1);
    },
    turnOver,
    setReducedMotion(flag) {
      still = flag;
      if (!flag) return;
      window.clearTimeout(resting);
      halt();
      for (const { coin: other } of moves.splice(0)) if (other !== coin) other.dispose();
      coin.place(HOME);
      angle = Math.round((push ? goal : angle) / Math.PI) * Math.PI;
      goal = angle;
      speed = 0;
      push = 0;
      lean = 0;
      leanGoal = 0;
      hand.drop();
      show();
      printLater();
    },
    leave(to, done) {
      if (gone || leaving) return;
      leaving = true;
      window.clearTimeout(printing);
      hand.drop();
      leanGoal = 0;
      if (still || !wide || !to) {
        done();
        return;
      }
      const flat = Math.round((push ? goal : angle) / Math.PI) * Math.PI;
      push = 0;
      speed = 0;
      angle = lerp(flat, angle, 0.4);
      moves.push({ coin, from: coin.where, to: poseFrom(to), start: performance.now(), time: 520, ease: easeBoth, done });
      wake();
    },
    dispose() {
      if (gone) return;
      gone = true;
      hand.dispose();
      halt();
      window.clearTimeout(printing);
      window.clearTimeout(resting);
      sight?.disconnect();
      clean.forEach((stop) => stop());
      for (const { coin: other } of moves) other.dispose();
      moves.length = 0;
      coin.dispose();
      forget([]);
      root.remove();
    },
  };
}
