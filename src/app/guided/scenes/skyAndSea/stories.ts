/* Six small pictures from the story of Christ. They appear inside the fish. Each stands on y = 0 around x = 0; the measure is the height of a standing figure. */

import { Body, Plate, curve, lerp, smooth } from './engrave';
import type { Pt } from './engrave';
import { HEADS, arm, belt, cloth, foot, head, infant, sword } from './people';
import type { Hand, HeadLook } from './people';

interface RobeLook {
  head: HeadLook;
  arms?: readonly { joints: readonly Pt[]; fist?: boolean; behind?: boolean; turn?: number }[];
  mantle?: boolean;
  seed?: number;
  dark?: number;
  short?: boolean;
}

function robed(size: number, weight: number, look: RobeLook): Plate {
  const plate = new Plate();
  const hand: Hand = { plate, s: size / HEADS, weight };
  const seed = look.seed ?? 3;
  for (const item of look.arms ?? []) if (item.behind) arm(hand, item.joints, { fist: item.fist, turn: item.turn });
  foot(hand, 0.4, 0, 1);
  foot(hand, -0.42, 0, -1);
  cloth(hand, [[-0.4, -6.35], [-0.94, -6.05], [-0.86, -5.1], [-0.74, -4.2], [-0.9, -3.2], [-0.98, -1.8], [-1.12, -0.24]], [[0.4, -6.35], [0.94, -6.05], [0.86, -5.1], [0.72, -4.2], [0.9, -3.2], [0.96, -1.8], [1.08, -0.24]], { folds: 6, seed, hem: 0.08, dark: look.dark ?? 0 });
  if (look.mantle) cloth(hand, [[-0.42, -6.34], [-1.0, -6.0], [-1.08, -4.6], [-1.0, -3.0], [-1.1, -1.4]], [[0.1, -6.2], [0.02, -5.2], [0.78, -4.05], [1.02, -3.1], [0.5, -1.9]], { folds: 5, seed: seed + 7, dark: (look.dark ?? 0) + 0.06, start: [0, 0.3] });
  for (const item of look.arms ?? []) if (!item.behind) arm(hand, item.joints, { fist: item.fist, turn: item.turn });
  head(hand, look.head);
  return plate;
}

function cross(size: number, weight: number): Plate {
  const plate = new Plate();
  const hill = curve([[-1.0, 0.12], [-0.6, 0.0], [-0.2, -0.09], [0.1, -0.1], [0.5, -0.02], [1.0, 0.12]].map(([x, y]) => [x * size, y * size] as Pt), false, 8);
  const beam = (points: readonly Pt[], along: Pt): void => {
    const shape = points.map(([x, y]) => [x * size, y * size] as Pt);
    plate.form(shape, weight, weight * 1.9, 'accent');
    plate.hatch(shape, Math.atan2(along[1], along[0]), 2.3, weight * 0.65, { ink: 'accent', tone: (x, y) => 0.42 + 0.3 * Math.sin(x * 0.4 + y * 0.23) });
  };
  beam([[-0.062, -1.18], [0.062, -1.18], [0.07, 0], [-0.07, 0]], [0, 1]);
  beam([[-0.4, -0.93], [0.4, -0.93], [0.4, -0.81], [-0.4, -0.81]], [1, 0]);
  const ground: Pt[] = [...hill, [size, 0.2 * size], [-size, 0.2 * size]];
  plate.cover(ground);
  plate.hatch(ground, 0.08, 2.6, weight * 0.65, { tone: (x, y) => 0.35 + 0.5 * smooth(-0.1, 0.2, y / size) + (0.25 * x) / size });
  plate.cut(hill, weight * 1.5);
  return plate;
}

function against(size: number, weight: number): Plate {
  const plate = new Plate();
  const bright = robed(size, weight, { seed: 3, mantle: true, head: { x: 0, y: -6.3, look: -1, wear: 'long', beard: true }, arms: [{ joints: [[0.74, -5.8], [0.96, -4.7], [0.2, -4.4]] }, { joints: [[-0.76, -5.84], [-1.3, -4.9], [-1.62, -5.9]], turn: -0.2 }] });
  const dark = robed(size, weight, { seed: 3, mantle: true, dark: 0.5, head: { x: 0, y: -6.3, look: -1, wear: 'long', beard: true }, arms: [{ joints: [[0.74, -5.8], [0.96, -4.7], [0.2, -4.4]] }, { joints: [[-0.76, -5.84], [-1.3, -4.7], [-1.66, -3.7]], fist: true }] });
  plate.add(dark, 0.27 * size, 0, -1, 1, 0, { line: 'shade' });
  plate.add(bright, -0.27 * size, 0, 1, 1, 0, { line: 'accent' });
  return plate;
}

function virgin(size: number, weight: number): Plate {
  const plate = robed(size, weight, { seed: 14, head: { x: 0, y: -6.3, look: 1, turn: 0.12, wear: 'veil' }, arms: [{ joints: [[-0.8, -5.8], [-1.26, -4.7], [-0.7, -4.2]] }] });
  const s = size / HEADS;
  plate.add(infant(2.7 * s, weight), 0.02 * s, -4.5 * s, 1, 1, 0.34, { line: 'accent' });
  arm({ plate, s, weight }, [[0.82, -5.8], [1.36, -4.6], [0.5, -4.0]]);
  return plate;
}

function mourning(size: number, weight: number): Plate {
  const plate = new Plate();
  const s = size / HEADS;
  const hand: Hand = { plate, s, weight };
  /* the mother kneels behind her son */
  cloth(hand, [[-0.1, -4.5], [-0.9, -4.1], [-1.3, -2.8], [-1.9, -1.4], [-2.2, -0.1]], [[0.7, -4.5], [1.1, -4.0], [1.0, -2.8], [1.5, -1.4], [1.7, -0.1]], { folds: 7, seed: 19, hem: 0.06 });
  arm(hand, [[0.9, -4.1], [1.0, -2.9], [0.2, -2.1]]);
  head(hand, { x: 0.12, y: -4.35, turn: -0.42, look: -1, wear: 'veil' });
  /* the dead son lies in front */
  const body = new Body([[-2.3, -1.25], [-1.2, -1.15], [0.4, -1.05], [1.8, -0.62], [3.3, -0.42]].map(([x, y]) => [x * s, y * s] as Pt), (u) => s * lerp(0.62, 0.3, u ** 0.8), (u) => s * lerp(0.52, 0.26, u), 50);
  const outline = body.outline(0, 1, 40);
  plate.cover(outline);
  plate.round(body, 2.8, weight * 0.6, { bulge: 0.4, ink: 'accent' });
  for (const v of [-0.5, -0.05, 0.4]) plate.cut(Array.from({ length: 24 }, (_, index) => body.at(0.1 + index * 0.038, v + 0.16 * Math.sin(index * 0.5 + v * 5))), weight * 0.9, 'accent');
  plate.contour(outline, weight, weight * 1.8, 'accent');
  head(hand, { x: -2.2, y: -1.2, turn: -1.42, look: 1, wear: 'long', beard: true });
  arm(hand, [[-0.95, -3.9], [-1.7, -2.9], [-1.5, -1.8]], { turn: 0.3 });
  return plate;
}

function danger(size: number, weight: number): Plate {
  const plate = new Plate();
  const s = size / HEADS;
  const hand: Hand = { plate, s, weight };
  const soldier = new Plate();
  const his: Hand = { plate: soldier, s, weight };
  sword(his, -1.5, -7.3, -0.72, 2.8);
  arm(his, [[-0.74, -5.86], [-1.5, -6.3], [-1.5, -7.2]], { fist: true });
  foot(his, 0.5, 0, 1);
  foot(his, -0.6, 0, -1);
  for (const x of [-0.44, 0.42]) {
    const calf = new Body([[x * s, -2.6 * s], [x * 1.15 * s, -1.3 * s], [x * 1.2 * s, -0.2 * s]], (u) => s * lerp(0.36, 0.2, u), undefined, 24);
    soldier.cover(calf.outline(0, 1, 16));
    soldier.round(calf, 2.6, weight * 0.6).rails(calf, 0, 1, weight, weight * 1.6);
  }
  cloth(his, [[-0.4, -6.35], [-0.94, -6.05], [-0.84, -5.1], [-0.7, -4.2], [-0.96, -2.3]], [[0.4, -6.35], [0.94, -6.05], [0.84, -5.1], [0.7, -4.2], [0.96, -2.3]], { folds: 7, seed: 5, start: [0.45, 0.55], dark: 0.15 });
  belt(his, [-0.72, -4.2], [0.72, -4.2]);
  arm(his, [[0.78, -5.84], [1.2, -4.7], [0.72, -3.9]], { fist: true });
  head(his, { x: 0, y: -6.3, look: -1, wear: 'helmet' });
  plate.add(soldier, 1.1 * s, 0);
  /* the crib */
  const crib = curve(([[-3.5, -1.9], [-3.2, -0.95], [-2.0, -0.7], [-0.8, -0.95], [-0.5, -1.9]] as Pt[]).map(([x, y]) => [x * s, y * s] as Pt), false, 8);
  for (const x of [-2.9, -1.1]) {
    plate.cut([[(x - 0.35) * s, 0], [(x + 0.35) * s, -1.1 * s]], () => weight * 2.2);
    plate.cut([[(x + 0.35) * s, 0], [(x - 0.35) * s, -1.1 * s]], () => weight * 2.2);
  }
  plate.add(infant(2.5 * s, weight), -2.1 * s, -2.05 * s, 1, 1, -0.05, { line: 'accent' });
  const box: Pt[] = [...crib];
  plate.form(box, weight, weight * 1.8);
  plate.hatch(box, 0, 2.6, weight * 0.7, { tone: (x) => 0.5 + (0.25 * (x + 2 * s)) / s });
  for (let straw = 0; straw < 12; straw += 1) {
    const x = -3.4 + straw * 0.25;
    hand.plate.cut([[x * s, -1.85 * s], [(x + (straw % 3) * 0.12 - 0.1) * s, (-2.12 - (straw % 2) * 0.12) * s]], weight * 0.8);
  }
  return plate;
}

function healer(size: number, weight: number): Plate {
  const plate = new Plate();
  const s = size / HEADS;
  /* the blind man kneels with his stick */
  const blind = new Plate();
  const his: Hand = { plate: blind, s, weight };
  blind.cut([[1.75 * s, -4.1 * s], [2.1 * s, 0]], () => weight * 2);
  cloth(his, [[-0.42, -4.2], [-0.86, -3.8], [-0.78, -2.6], [-0.95, -1.6], [-1.25, -0.08]], [[0.42, -4.2], [0.94, -3.8], [1.0, -2.6], [1.5, -1.2], [2.0, -0.08]], { folds: 6, seed: 15 });
  arm(his, [[0.8, -3.7], [1.3, -2.7], [1.78, -3.3]], { fist: true });
  head(his, { x: 0, y: -4.16, turn: -0.14, look: -1, wear: 'hair', beard: true });
  plate.add(blind, 1.55 * s, 0);
  plate.add(
    robed(size, weight, { seed: 6, mantle: true, head: { x: 0, y: -6.3, look: 1, turn: 0.1, wear: 'long', beard: true }, arms: [{ joints: [[-0.76, -5.84], [-1.1, -4.6], [-0.3, -4.0]] }] }),
    -1.15 * s,
    0,
    1,
    1,
    0,
    { line: 'accent' },
  );
  const reach = new Plate();
  arm({ plate: reach, s, weight }, [[-0.4, -5.8], [0.2, -4.95], [1.02, -5.12]], { turn: 0.1 });
  plate.add(reach, 0, 0, 1, 1, 0, { line: 'accent' });
  return plate;
}

export const STORY_DRAWINGS: readonly ((size: number, weight: number) => Plate)[] = [cross, against, virgin, mourning, danger, healer];
