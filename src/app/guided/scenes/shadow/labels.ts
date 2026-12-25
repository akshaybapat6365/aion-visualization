/*
 * The words in the picture: for every step the places that each label may take.
 * Places are counted in the house and then seen through the camera of the step.
 * What belongs to a shadow stands in its black, where nothing is drawn.
 */

import { GOLD, INK, SOFT } from '../../sceneKit';
import type { LabelLine, Spot } from '../../sceneKit';
import { FORWARD, LEDGE, LEVEL, PLACE, manAt } from './compose';
import type { Camera, Frame } from './compose';
import type { Pt } from './engrave';
import { POSES, SPARKS, WOUND, leaning } from './people';
import { lookOf } from './web';

export interface LabelSpec {
  key: string;
  lines: LabelLine[];
  spots: Spot[];
  /** The place that a thin line joins to the words. */
  lead?: Pt;
  /** A size of its own, for what is only said in passing. */
  size?: number;
}

export const labelSizeOf = (frame: Frame): number => (frame.narrow ? 13 : frame.width < 760 ? 14 : 15);
export const rowOf = (size: number): number => size + 3;

const lines = (color: string, ...texts: string[]): LabelLine[] => texts.map((text) => ({ text, color }));

/** The step at which the patch can be carried back. */
export const RETURN_STEP = 3;

/** From a place in the house to a place on the screen. */
export const seen = (frame: Frame, camera: Camera) => ([x, y]: Pt): Pt => [(x - camera.x * frame.width) * camera.zoom, (y - camera.y * frame.height) * camera.zoom];

/** The level line of the outburst, across his lower legs: where it begins and ends, and its height. */
export function levelOf(frame: Frame): readonly [number, number, number] {
  const { head: s, narrow } = frame;
  const x = manAt(frame, 2);
  return [x - 1.5 * s, x + 1.12 * s, LEVEL.stand * frame.height - (narrow ? 1.58 : 1.36) * s];
}

/** The words of a step. In step 4 they change once the patch is home. */
export function labelsOf(step: number, frame: Frame, camera: Camera, size: number, home = false): LabelSpec[] {
  const { width: w, height: h, narrow, head: s, shadeHead } = frame;
  const row = rowOf(size);
  const look = seen(frame, camera);
  const at = (x: number, y: number, anchor: Spot['anchor'] = 'middle', dx = 0, dy = 0): Spot => {
    const [px, py] = look([x * w, y * h]);
    return { x: px + dx, y: py + dy, anchor };
  };
  const man = manAt(frame, step) / w;
  const crown = LEVEL.stand - (7.68 * s) / h;
  /* the dark edge of the floor carries the names of those who stand on it */
  const band = LEVEL.front;
  const under = (x: number): Spot[] => [at(x, band, 'middle', 0, size * 1.12), at(x, band, 'middle', 0, size * 1.3)];
  /** Lines in the black of the shadow, round a height that is counted in its own heads. */
  const inside = (count: number, middle: number): Spot[] => [at(PLACE.shadow, LEVEL.store - (middle * shadeHead) / h, 'middle', 0, -((count - 1) * row) / 2 + size * 0.35)];

  if (step === 0) {
    const own = narrow ? lines(GOLD, 'shadow:', 'what I do', 'not want', 'to be') : lines(GOLD, 'shadow:', 'what I do', 'not want to be');
    return [
      { key: 'shadow', lines: own, spots: inside(own.length, 5.15) },
      { key: 'ego', lines: narrow ? lines(INK, 'ego: what I', 'know of myself') : lines(INK, 'ego:', 'what I know of myself'), spots: [0.01, 0.03, 0.05, 0.07].map((off) => at(man + off, crown, 'middle', 0, -row - 6)) },
      { key: 'consciousness', lines: lines(INK, 'consciousness'), spots: [at(PLACE.lamp, 0.292, 'middle', 0, -3), at(PLACE.lamp + 0.02, 0.292, 'middle', 0, -3)] },
      { key: 'personal', lines: lines(SOFT, 'personal unconscious'), spots: [at(0.645, 0.664, 'start', 0, size * 0.6), at(0.63, 0.664, 'start', 0, size * 0.6)] },
      { key: 'anima', lines: lines(SOFT, 'anima'), spots: [at(PLACE.anima, LEDGE.foot - LEDGE.size * 0.4, 'end', -LEDGE.size * h * 0.2)] },
      { key: 'animus', lines: lines(SOFT, 'animus'), spots: [at(PLACE.animus, LEDGE.foot - LEDGE.size * 0.75, 'start', LEDGE.size * h * 0.14), at(PLACE.animus, LEDGE.foot - LEDGE.size * 0.4, 'start', LEDGE.size * h * 0.2)] },
      { key: 'collective', lines: narrow ? lines(SOFT, 'collective unconscious:', 'archetypes') : lines(SOFT, 'collective unconscious: archetypes'), spots: [at(0.03, narrow ? 0.965 : 0.985, 'start'), at(-0.02, 0.965, 'start'), at(-0.05, 0.94, 'start')] },
    ];
  }
  if (step === 1) {
    /* beside his raised hand, and along the line that goes from there to the face of the shadow */
    const path = lookOf(frame);
    const along = (t: number): Pt => {
      const [x, y] = path[Math.round(t * (path.length - 1))];
      return [x / w, y / h];
    };
    const [wx, wy] = leaning(POSES.ward)(POSES.ward.left[2]);
    const wrist: Pt = [man + (wx * s) / w, LEVEL.stand + (wy * s) / h];
    return [
      { key: 'shadow', lines: lines(INK, 'shadow:', 'real,', 'and mine'), spots: inside(3, 4.9) },
      { key: 'ego', lines: lines(INK, 'ego'), spots: under(man) },
      { key: 'effort', lines: lines(GOLD, 'moral effort'), spots: [0.96, 0.92, 1].map((t) => at(...along(t), 'start', narrow ? 10 : 18, narrow ? -5 : -8)) },
      { key: 'resistance', lines: lines(INK, 'resistance'), spots: [0.36, 0.7, 1].map((down) => at(wrist[0] - (0.46 * s) / w, wrist[1] + (down * s) / h, 'end', 0, size * 0.35)) },
    ];
  }
  if (step === 2) {
    const [wx, wy] = leaning(POSES.thrown)(WOUND);
    /* the end of the second spark */
    const [turn, long] = SPARKS[1];
    const spark: Pt = [man * w + (wx + Math.cos(turn) * long) * s, LEVEL.stand * h + (wy + Math.sin(turn) * long) * s];
    const [from, , y] = levelOf(frame);
    return [
      { key: 'affect', lines: lines(GOLD, 'affect:', 'it happens', 'to me'), spots: inside(3, 5.28) },
      { key: 'level', lines: lines(INK, 'lower level', 'of personality'), spots: [at(from / w, y / h, 'end', narrow ? -5 : -8, size * 0.35 - row / 2)] },
      /* where there is little room it moves down and to the side in the wide coat of the shadow */
      { key: 'shadow', lines: lines(INK, 'shadow'), spots: [...(narrow ? [] : inside(1, 2.85)), at(PLACE.shadow - 0.035, LEVEL.store - (2.5 * shadeHead) / h)] },
      { key: 'ego', lines: lines(INK, 'ego'), spots: [at(man - (0.35 * s) / w, LEVEL.stand - (6.9 * s) / h, 'end')] },
      { key: 'worst', lines: lines(GOLD, 'where I', 'cope worst'), spots: narrow ? [at(0.622, 0.2, 'start'), at(0.64, 0.19, 'start')] : [at(0.598, 0.285, 'start'), at(0.6, 0.27, 'start')], lead: look(spark) },
    ];
  }
  if (step === RETURN_STEP) {
    const names: LabelSpec[] = [{ key: 'ego', lines: lines(INK, 'ego'), spots: under(man) }];
    if (home) {
      return [
        { key: 'mine', lines: lines(GOLD, 'shadow:', 'real,', 'and mine'), spots: inside(3, 4.9) },
        ...names,
        { key: 'neighbor', lines: narrow ? lines(INK, 'the other person:', 'a neighbor') : lines(INK, 'the other person:', 'a neighbor with bread'), spots: narrow ? [at(1, 0.142, 'end', -8), at(1, 0.12, 'end', -8)] : [at(1, 0.165, 'end', -14), at(1, 0.14, 'end', -14)] },
      ];
    }
    return [
      { key: 'trait', lines: lines(GOLD, 'my trait,', 'seen there'), spots: [at(PLACE.other + 0.03, 0.2, 'middle', 0, -row - 7), at(PLACE.other + 0.05, 0.19, 'middle', 0, -row - 7)] },
      { key: 'shadow', lines: lines(INK, 'shadow'), spots: inside(1, 5.0) },
      ...names,
      { key: 'other', lines: lines(INK, 'the other person'), spots: [at(PLACE.other + (narrow ? 0.042 : 0.038), band, 'end', 0, size * 1.12)] },
      { key: 'fault', lines: lines(INK, '“the fault', 'lies with you”'), spots: [at(man, narrow ? 0.196 : 0.205, 'start', 1.15 * s), at(man, 0.19, 'start', 1.15 * s)] },
      { key: 'taking', lines: narrow ? lines(GOLD, 'taking', 'it back') : lines(GOLD, 'taking it back'), spots: narrow ? [at(0.302, 0.176, 'start'), at(0.312, 0.176, 'start')] : [at(0.33, 0.148, 'start'), at(0.34, 0.14, 'start')] },
      /* on a phone it stands in the rock under the feet of the shadow, where the dotted line begins */
      { key: 'projects', lines: lines(SOFT, 'the unconscious projects'), spots: narrow ? [at(0.15, 0.884, 'start'), at(0.13, 0.89, 'start')] : [at(0.6275, 0.674, 'start', 0, size * 0.85), at(0.62, 0.674, 'start', 0, size * 0.85)] },
    ];
  }
  if (step === 4) {
    return [
      { key: 'ego', lines: lines(INK, 'ego'), spots: under(man) },
      { key: 'cocoon', lines: narrow ? lines(INK, 'cocoon of', 'illusions') : lines(INK, 'cocoon of illusions'), spots: [at(man, 0.196, 'middle', 0, narrow ? -row - 4 : -6), at(man - 0.02, 0.19, 'middle', 0, narrow ? -row - 4 : -6)] },
      { key: 'contact', lines: narrow ? lines(GOLD, 'real contact', 'lost') : lines(GOLD, 'real contact lost'), spots: narrow ? [at(0.655, 0.246, 'middle', 0, -row - 5), at(0.675, 0.246, 'middle', 0, -row - 5)] : [at(0.64, 0.246, 'middle', 0, -8)] },
      { key: 'shadow', lines: lines(INK, 'shadow'), spots: inside(1, 5.0) },
      { key: 'others', lines: lines(INK, 'the others'), spots: under(PLACE.other - 0.01) },
    ];
  }
  const roots = lines(INK, 'shadow:', 'same sex,', 'personal,', 'can be seen', 'through');
  return [
    { key: 'shadow', lines: roots, spots: inside(roots.length, 3.9) },
    { key: 'ego', lines: lines(INK, 'ego'), spots: [at(man, 0.33, 'start', 1.75 * s)] },
    { key: 'personal', lines: lines(SOFT, 'personal unconscious'), spots: [at(0.645, 0.664, 'start', 0, size * 0.6), at(0.63, 0.664, 'start', 0, size * 0.6)] },
    { key: 'collective', lines: narrow ? lines(SOFT, 'collective', 'unconscious') : lines(SOFT, 'collective unconscious'), spots: [at(1, 1.375, 'end', narrow ? 18 : 0, narrow ? -row : 0)] },
    /* between the gold cord and the dim man; below 800 px one line would run into him, and on a phone it keeps the same distance to both */
    { key: 'deepest', lines: w < 800 ? lines(GOLD, 'the deepest', 'projections') : lines(GOLD, 'the deepest projections'), spots: narrow ? [at(0.58, 0.945)] : w < 800 ? [at(0.468, 0.955, 'start')] : [at(0.468, 0.972, 'start'), at(0.468, 0.96, 'start')] },
    { key: 'opposite', lines: lines(GOLD, 'anima:', 'opposite sex'), spots: [0.62, 0.7, 0.78, 0.86].map((up) => at(FORWARD.x, FORWARD.foot - FORWARD.size * up, 'start', (1.35 * FORWARD.size * h) / 7.5)) },
    { key: 'animus', size: 13, lines: lines(SOFT, 'animus,', 'in a woman'), spots: [0.8, 0.7, 0.9].map((up) => at(PLACE.animus, LEDGE.foot - LEDGE.size * up, 'start', LEDGE.size * h * 0.17)) },
    { key: 'evil', lines: narrow ? lines(INK, 'shadow as', 'archetype:', 'absolute evil') : lines(INK, 'shadow as archetype:', 'absolute evil'), spots: [at(0.186, narrow ? 1.165 : 1.18, 'middle', 0, narrow ? -row * 0.4 : -row * 0.5)] },
  ];
}

/** The circle of the fifth step, in one line with arrows. */
export const CIRCLE = ['isolation', 'blame', 'more isolation'] as const;
