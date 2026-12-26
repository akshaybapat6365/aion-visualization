/*
 * The later steps of the story: the ship held by the tiny fish, the two yoked
 * fishes on the dark water, and the woman at the river. Each group knows its
 * place on the stage and how it comes and goes.
 */

import { SUCKER, bow, girth, makeEmblemFish, makeFish, makeRemora } from './fish';
import { BLACK, DEEP, GOLD, GRAY, INK, SOFT, TAU, along, chance, clamp, curve, even, mix, piece, smooth, trace } from './ink';
import type { Dot, Line, Pen, Sketch } from './ink';
import { drawSun } from './lights';
import { makeAdept, makeRock, makeWoman } from './people';
import type { Pose } from './poses';
import { RUDDER_CONTACT, makeBoat, makeMagnet, makePlow, makeShip } from './ship';

/** The picture in pixels: the stage of 870 by 600 units stands in its middle. */
export interface Stage {
  width: number;
  height: number;
  /** Pixels per unit. */
  unit: number;
  small: boolean;
  /** Factor for the width of lines. */
  weight: number;
  time: number;
}

const px = (stage: Stage, x: number): number => stage.width / 2 + x * stage.unit;
const py = (stage: Stage, y: number): number => stage.height / 2 + y * stage.unit;

/** Turns a flat list of stage places into pixels. */
function onStage(stage: Stage, line: Line): Line {
  return line.map((value, index) => (index % 2 ? py(stage, value) : px(stage, value)));
}

const YOKED = { length: 352, depth: 0.3 } as const;
const CATCH_LENGTH = 318;
const EMBLEM_LENGTH = 92;
export const REMORA_LENGTH = 74;

export interface Cast {
  ship: Sketch;
  boat: Sketch;
  adept: Sketch;
  magnet: Sketch;
  remora: Sketch;
  farFish: Sketch;
  nearFish: Sketch;
  plow: Sketch;
  catchFish: Sketch;
  woman: Sketch;
  rock: Sketch;
  emblem: Sketch;
}

/** Draws every figure once, with as many lines as the size of the picture can carry. */
export function makeCast(unit: number): Cast {
  const coarse = clamp(0.94 / unit, 1, 2.4);
  return {
    ship: makeShip(coarse),
    boat: makeBoat(coarse),
    adept: makeAdept(clamp(coarse * 1.6, 1, 3.2)),
    magnet: makeMagnet(40, coarse, GOLD),
    remora: makeRemora(REMORA_LENGTH, clamp(coarse * 1.2, 1, 2.4), GOLD),
    farFish: makeFish({ ...YOKED, back: INK, belly: INK, coarse }),
    nearFish: makeFish({ ...YOKED, back: DEEP, belly: GRAY, dark: true, coarse }),
    plow: makePlow(coarse, INK),
    catchFish: makeFish({ length: CATCH_LENGTH, depth: 0.32, back: GOLD, belly: INK, metallic: true, coarse }),
    woman: makeWoman(coarse),
    rock: makeRock(coarse),
    emblem: makeEmblemFish(EMBLEM_LENGTH, clamp(coarse * 2, 2, 4.4)),
  };
}

/* ---------- the great sea ---------- */

export const FISH_PLACE: Dot = [0, 108];
/** Radius of the thin ring that is left of the round creature. */
export const FISH_RING = 50;
const SHIP_X = 128;
const SHIP_SIZE = 0.95;
const BOAT_X = -218;
const MAGNET_PLACE: Dot = [-115, 86];

/** The head lies flat against the foot of the rudder. Only the tail can move. */
function remoraBend(time: number): (x: number, y: number) => Dot {
  const drop = REMORA_LENGTH * (0.17 + 0.03 * Math.sin(time * 2));
  return (x, y) => [x, y + drop * smooth(0, 0.56, SUCKER.back - x / REMORA_LENGTH)];
}

/** The two sight lines graze the rim of the enlarged view on opposite sides. */
function drawRudderFish(pen: Pen, stage: Stage, remora: Sketch, water: number, radius: number, reveal: number): void {
  const { small, weight, unit, time } = stage;
  const length = small ? 44 : 36;
  const x = SHIP_X + RUDDER_CONTACT[0] * SHIP_SIZE + (SUCKER.front + SUCKER.back) * length / 2;
  const y = water + RUDDER_CONTACT[1] * SHIP_SIZE - SUCKER.top * length;
  const [cx, cy] = FISH_PLACE;
  /* Leave a sliver of black between the tail and the lines of the sea. */
  pen.line(onStage(stage, [x - length * 0.55, y + length * 0.1, x + length * 0.56, y + length * 0.13]), 0.44 * length * unit, BLACK, 1, 'none');
  for (const side of [-1, 1]) {
    const startX = x + side * 0.46 * length;
    const startY = y + (side < 0 ? 0.075 : 0.28) * length;
    const dx = startX - cx;
    const dy = startY - cy;
    const angle = Math.atan2(dy, dx) + side * Math.acos(radius / Math.hypot(dx, dy));
    const endX = cx + radius * Math.cos(angle);
    const endY = cy + radius * Math.sin(angle);
    const line = onStage(stage, [startX, startY, endX, endY]);
    pen.line(line, 3 * weight, BLACK, reveal, 'none');
    pen.line(line, 0.95 * weight, SOFT, reveal, 'none');
  }
  pen.play(remora, {
    x: px(stage, x),
    y: py(stage, y),
    size: unit * length / REMORA_LENGTH,
    flip: true,
    weight: weight * 0.8,
    bend: remoraBend(time),
  });
}

export function drawGreatSea(pen: Pen, stage: Stage, pose: Pose, cast: Cast): void {
  const { unit, weight, small, time } = stage;
  const water = pose.surface;
  const [fishX, fishY] = FISH_PLACE;
  const extra = small ? 1.18 : 1;
  const there = smooth(0, 0.5, pose.remora);
  const radius = FISH_RING * extra;
  const ring = there > 0 ? onStage(stage, trace(64, (a) => [fishX + Math.cos(a) * radius, fishY + Math.sin(a) * radius], 0, TAU)) : [];
  if (there > 0) pen.area(ring, BLACK, there);
  if (pose.ship > 0) {
    const drop = (1 - pose.ship) * -260;
    const shown = smooth(0, 0.6, pose.ship);
    const place = { x: px(stage, SHIP_X), y: py(stage, water + drop), size: unit * SHIP_SIZE, weight: weight * (small ? 0.72 : 0.92), strength: shown };
    pen.play(cast.ship, place);
    /* small waves break along the hull */
    pen.strength = shown;
    for (let i = 0; i < (small ? 5 : 9); i += 1) {
      const x = mix(-82, 92, i / (small ? 4 : 8));
      pen.line(onStage(stage, curve([[SHIP_X + x * SHIP_SIZE - 12, water + drop + 2], [SHIP_X + x * SHIP_SIZE - 3, water + drop - 2.5], [SHIP_X + x * SHIP_SIZE + 10, water + drop + 3]], 5)), 1.3 * weight, INK, 0.95, 'both');
    }
    drawRudderFish(pen, stage, cast.remora, water + drop, radius, smooth(0.65, 1, pose.ship) * there);
    pen.strength = 1;
  }
  if (pose.boat > 0) {
    const shown = smooth(0, 0.7, pose.boat);
    const x = BOAT_X - (1 - pose.boat) * 160;
    const y = water + 1.4 * Math.sin(time * 0.55);
    pen.play(cast.adept, { x: px(stage, x - 16), y: py(stage, y - 15), size: unit * 0.63 * extra, weight: weight * 0.8, strength: shown });
    pen.play(cast.boat, { x: px(stage, x), y: py(stage, y - 2), size: unit * 1.14 * extra, weight: weight * 0.92, strength: shown });
    /* the cord runs down and leans towards the fish that draws the magnet */
    const hands: Dot = [x - 16 + 74 * 0.63 * extra, y - 15 - 45 * 0.63 * extra];
    const [mx, my] = MAGNET_PLACE;
    const cord = even(curve([hands, [hands[0] + 6, mix(hands[1], my, 0.35)], [hands[0] + 15, mix(hands[1], my, 0.72)], [mx, my]], 12), 40);
    const down = smooth(0.45, 1, pose.boat);
    pen.strength = shown;
    pen.line(onStage(stage, piece(cord, 0, Math.max(0.04, down))), 1.2 * weight, GOLD, 1, 'none');
    const end = along(cord, down);
    const lean = Math.atan2(fishY - my, fishX - mx) - Math.PI / 2;
    const size = small ? 1.15 : 1;
    pen.play(cast.magnet, { x: px(stage, end[0]), y: py(stage, end[1]), size: unit * size, turn: lean * down, weight });
    /* the pull between the poles and the fish: a few lines that spread and meet again */
    if (down > 0.98) {
      const pull = smooth(0.85, 1, pose.boat);
      const nose: Dot = [fishX - 36 * extra, fishY - 5 * extra];
      for (const side of [-1, 1]) {
        const [ox, oy] = [side * 12 * size, 43 * size];
        const pole: Dot = [mx + ox * Math.cos(lean) - oy * Math.sin(lean), my + ox * Math.sin(lean) + oy * Math.cos(lean)];
        for (const lift of [4, 11]) {
          const [dx, dy] = [nose[0] - pole[0], nose[1] - pole[1]];
          const far = Math.hypot(dx, dy) || 1;
          const line = curve([pole, [mix(pole[0], nose[0], 0.5) + (dy / far) * side * lift, mix(pole[1], nose[1], 0.5) - (dx / far) * side * lift], nose], 9);
          pen.line(onStage(stage, piece(line, 0, pull)), 1 * weight, GOLD, 0.95, 'none');
        }
      }
    }
    pen.strength = 1;
  }
  if (pose.remora > 0) {
    const size = mix(0.3, 1, smooth(0, 1, pose.remora)) * extra;
    pen.play(cast.remora, {
      x: px(stage, fishX),
      y: py(stage, fishY - 6 * size),
      size: unit * size,
      flip: true,
      weight: weight * 0.95,
      strength: there,
      bend: remoraBend(time),
    });
    pen.strength = there;
    pen.line(ring, 1.1 * weight, GOLD, 0.95, 'none');
    pen.strength = 1;
  }
}

/* ---------- before the creation ---------- */

const FAR_PLACE: Dot = [106, -18];
const NEAR_PLACE: Dot = [62, 142];
const PLOW_PLACE: Dot = [-278, 150];

export function drawPlowing(pen: Pen, stage: Stage, pose: Pose, cast: Cast): void {
  const { unit, weight, small, time } = stage;
  if (pose.suns > 0) {
    const horizon = py(stage, pose.surface);
    pen.strength = smooth(0, 0.5, pose.suns);
    drawSun(pen, px(stage, -366), horizon, 42 * unit, mix(0, 0.62, pose.suns), 0.5 * pose.suns, GRAY, weight, small);
    drawSun(pen, px(stage, 366), horizon, 48 * unit, mix(0, 0.86, pose.suns), 1.05 * pose.suns, GOLD, weight, small);
    /* the light of the rising sun on the water */
    const next = chance(31);
    for (let i = 0; i < (small ? 9 : 16); i += 1) {
      const t = (i + 0.6) / (small ? 9 : 16);
      const y = horizon + Math.pow(t, 1.5) * 150 * unit;
      const half = (18 + 34 * next() + 26 * t) * unit * pose.suns;
      const x = px(stage, 366) + (next() - 0.5) * 34 * unit;
      pen.line([x - half, y, x, y + Math.sin(time * 0.7 + i) * 0.8, x + half * 0.8, y], 1.3 * weight, GOLD, 0.95 - 0.45 * t, 'both');
    }
    pen.strength = 1;
  }
  if (pose.pair <= 0) return;
  const grown = clamp(pose.pair);
  const away = clamp(pose.pair - 1);
  const emblems = emblemLayout(stage.width, unit);
  const scale = mix(mix(0.12, 1, grown), (EMBLEM_LENGTH * emblems.size) / YOKED.length, away);
  const strength = smooth(0.05, 0.4, grown);
  const placeOf = (large: Dot, corner: Dot): Dot => [
    mix(mix(FISH_PLACE[0], large[0], grown), corner[0], away),
    mix(mix(FISH_PLACE[1], large[1], grown), corner[1], away),
  ];
  const far = placeOf(FAR_PLACE, [-352, emblems.top]);
  const near = placeOf(NEAR_PLACE, [-360, emblems.bottom]);
  const reminder = away > 0.8;
  const wag = (shift: number): number => (1 - away) * 0.17 * Math.sin(time * 1.5 + shift);
  const ink = away > 0.3 ? GRAY : INK;

  /* furrow and plow follow behind the fishes */
  if (pose.plow > 0) {
    const pulled = pose.plow;
    const slide = (1 - pulled) * -190;
    const [sx, sy] = [PLOW_PLACE[0] + slide, PLOW_PLACE[1]];
    pen.strength = smooth(0, 0.6, pulled);
    const rows = small ? 4 : 7;
    for (const side of [-1, 1]) {
      for (let i = 0; i < rows; i += 1) {
        const k = i / (rows - 1);
        const line = trace(26, (t) => {
          const x = mix(sx + 6, -470, t);
          const spread = (6 + 22 * k) * smooth(0, 0.3, t) * (side < 0 ? 0.62 : 1);
          return [x, sy + 6 + side * (spread + 2.6 * Math.sin(t * 24 + i * 0.9 + time * 0.8) * (0.3 + k))];
        });
        pen.line(onStage(stage, line), (i === 1 ? 1.7 : 0.95) * weight, i === 1 ? INK : SOFT, 0.95 - 0.4 * k, 'none');
        if (side > 0 && i > 0 && i % 2 === 0) {
          for (let c = 0; c < 6; c += 1) {
            const x = mix(sx - 70, -440, c / 5);
            const y = sy + 6 + 28 * k;
            pen.line(onStage(stage, curve([[x + 13, y + 4], [x + 2, y - 10], [x - 11, y - 6], [x - 8, y + 2]], 6)), 1.15 * weight, INK, 0.95, 'both');
          }
        }
      }
    }
    pen.strength = 1;
  }

  const yokeOnBody = 0.3;
  const neck = (place: Dot, part: number): Dot => {
    const line = girth(YOKED, yokeOnBody, 0.02, 1.12);
    const at = Math.round(part * (line.length / 2 - 1));
    return [place[0] + line[2 * at] * scale, place[1] + line[2 * at + 1] * scale];
  };
  const farTop = neck(far, 0);
  const nearTop = neck(near, 0);
  const width = (value: number): number => value * mix(1, 0.62, away) * weight;
  const wood = (line: Line, thick: number): void => {
    const pixels = onStage(stage, line);
    pen.line(pixels, thick * unit * scale + 2.2 * weight, ink, strength, 'none');
    pen.line(pixels, Math.max(0.6, thick * unit * scale - 0.6 * weight), BLACK, strength, 'none');
    if (!reminder) pen.line(pixels, 0.7 * weight, ink, 0.8 * strength, 'none');
  };
  const collar = (place: Dot): void => {
    const line = girth(YOKED, yokeOnBody, 0.026, 1.1);
    wood(line.map((value, index) => place[index % 2] + value * scale), 5.5);
  };

  if (reminder) {
    for (const place of [far, near]) pen.play(cast.emblem, { x: px(stage, place[0]), y: py(stage, place[1]), size: (unit * scale * YOKED.length) / EMBLEM_LENGTH, weight: 0.8 * weight, strength });
  } else {
    pen.play(cast.farFish, { x: px(stage, far[0]), y: py(stage, far[1]), size: unit * scale, weight: width(0.92), strength, tint: away > 0.3 ? GRAY : undefined, bend: bow(YOKED.length, 0.06, wag(0)) });
  }
  if (!reminder) {
    /* water laps at the far fish */
    laps(pen, stage, far, YOKED.length * scale, strength);
    collar(far);
    if (pose.plow > 0.02) {
      const from: Dot = [PLOW_PLACE[0] + 100 + (1 - pose.plow) * -190, PLOW_PLACE[1] - 57];
      const to: Dot = [mix(farTop[0], nearTop[0], 0.62) - 4, mix(farTop[1], nearTop[1], 0.62)];
      pen.strength = smooth(0.3, 0.9, pose.plow);
      wood(curve([from, [mix(from[0], to[0], 0.5), mix(from[1], to[1], 0.5) + 3], to], 8), 7);
      pen.strength = 1;
    }
    pen.play(cast.nearFish, { x: px(stage, near[0]), y: py(stage, near[1]), size: unit * scale, weight: width(0.92), strength, tint: away > 0.3 ? GRAY : undefined, bend: bow(YOKED.length, 0.06, wag(1.2)) });
    laps(pen, stage, near, YOKED.length * scale, strength);
    collar(near);
  }
  /* the beam of the yoke lies across both necks and reaches a little beyond them */
  const beam = curve(
    [
      [farTop[0] + 17 * scale, farTop[1] - 24 * scale],
      [farTop[0] + 9 * scale, farTop[1] + 4 * scale],
      [mix(farTop[0], nearTop[0], 0.5) + 14 * scale, mix(farTop[1], nearTop[1], 0.5) - 4 * scale],
      [nearTop[0] + 4 * scale, nearTop[1] - 4 * scale],
      [nearTop[0] - 7 * scale, nearTop[1] + 24 * scale],
    ],
    10,
  );
  wood(beam, reminder ? 7 : 15);
  if (!reminder) {
    for (const [x, y] of [[beam[0], beam[1]], [beam[beam.length - 2], beam[beam.length - 1]]] as const) {
      const knob = trace(18, (a) => [px(stage, x) + Math.cos(a) * 9.5 * unit * scale, py(stage, y) + Math.sin(a) * 9.5 * unit * scale], 0, TAU);
      pen.area(knob, BLACK, strength);
      pen.line(knob, 1.4 * weight, ink, strength, 'none');
    }
  }
  if (pose.plow > 0) {
    const slide = (1 - pose.plow) * -190;
    pen.play(cast.plow, { x: px(stage, PLOW_PLACE[0] + slide), y: py(stage, PLOW_PLACE[1]), size: unit, weight, strength: smooth(0, 0.6, pose.plow) });
  }
}

/** Small level strokes where the water touches a body. */
function laps(pen: Pen, stage: Stage, place: Dot, length: number, strength: number): void {
  const count = stage.small ? 7 : 12;
  for (let i = 0; i < count; i += 1) {
    const t = i / (count - 1);
    const x = place[0] + mix(-0.46, 0.44, t) * length;
    const depth = 0.15 * length * Math.sin(Math.PI * clamp(0.12 + t * 0.84)) + 7;
    const y = place[1] + depth + 1.5 * Math.sin(stage.time * 0.8 + i * 1.7);
    const half = (i % 3 === 0 ? 27 : 17) * (length / 340);
    pen.line(onStage(stage, curve([[x - half, y + 1.5], [x, y - 1.5], [x + half, y + 2]], 5)), 1.25 * stage.weight, SOFT, 0.95 * strength, 'both');
  }
}

/* ---------- the river ---------- */

export const WOMAN_PLACE: Dot = [-268, 66];
const WOMAN_SIZE = 1.14;
export const CATCH_PLACE: Dot = [196, 40];
const CATCH_TURN = 0.62;
const CATCH_BOW = -0.62;
const SHORE: readonly Dot[] = [[-520, 34], [-430, 44], [-350, 62], [-262, 84], [-176, 122], [-108, 168], [-62, 214], [-20, 252], [30, 330]];
export const labelSizeFor = (width: number): number => width < 560 ? 13 : width < 760 ? 14 : 16;

/** Space for the two old images and their captions, above the dream. */
export function emblemLayout(width: number, unit: number) {
  const font = labelSizeFor(width);
  const narrow = width < 560;
  const size = narrow ? 0.84 : 1;
  const middle = narrow ? -262 : -250;
  const top = middle - 16 * size;
  const bottom = middle + 16 * size;
  const caption = bottom + 25 * size + (narrow ? font - 1 : font + 1) / unit;
  const rule = caption + (narrow ? font + 11 : 11) / unit;
  return { size, middle, top, bottom, caption, rule, font };
}

/** In perspective the larger circle reaches farther out over the water. */
function drawCircles(pen: Pen, stage: Stage, pose: Pose, slide: number): void {
  if (pose.circles <= 0) return;
  const ellipse = (left: number, right: number, far: number, near: number): void => {
    const ring = trace(144, (a) => [
      slide + mix(left, right, 0.5 + Math.cos(a) / 2),
      mix(far, near, 0.5 + Math.sin(a) / 2),
    ], 0, TAU);
    const line = onStage(stage, ring);
    pen.line(line, 4 * stage.weight, BLACK, 0.92, 'none');
    pen.line(line, 1.1 * stage.weight, GOLD, 0.84, 'none');
  };
  /* The second circle leaves the first only after it reaches the river. */
  const first = smooth(0, 0.5, pose.circles);
  const second = smooth(0.5, 1, pose.circles);
  const [x, y] = WOMAN_PLACE;
  ellipse(mix(x, -370, first), mix(x, -36, first), mix(y + 61, 34, first), mix(y + 61, 179, first));
  if (second > 0) ellipse(mix(-370, -422, second), mix(-36, 166, second), mix(34, pose.surface, second), mix(179, 214, second));
}

export function drawRiver(pen: Pen, stage: Stage, pose: Pose, cast: Cast): void {
  const { unit, weight, small, time } = stage;
  const { bank } = pose;
  if (bank > 0) {
    /* the other bank: a low shore with bushes, far and gray */
    const next = chance(77);
    const count = small ? 40 : 90;
    pen.strength = smooth(0.2, 1, bank);
    const top: Line = [];
    for (let i = 0; i <= count; i += 1) {
      const x = mix(-stage.width / 2 - 8, stage.width / 2 + 8, i / count) / unit;
      const bush = Math.max(0, Math.sin(x * 0.021 + 1) * Math.sin(x * 0.0083 + 2.1)) * (small ? 14 : 24) + 5 + next() * 4;
      top.push(x, pose.surface - bush);
    }
    const form = [...top, stage.width / unit, pose.surface, -stage.width / unit, pose.surface];
    pen.area(onStage(stage, form), BLACK, 1);
    for (let i = 0; i <= count; i += 1) pen.line(onStage(stage, [top[2 * i], top[2 * i + 1], top[2 * i] - 1.5, pose.surface]), 0.9 * weight, DEEP, 0.95, 'in');
    pen.line(onStage(stage, top), 1 * weight, GRAY, 0.9, 'none');
    pen.line(onStage(stage, [-stage.width / unit, pose.surface, stage.width / unit, pose.surface]), 1.2 * weight, GRAY, 0.95, 'none');
    pen.strength = 1;
  }

  const slide = (1 - bank) * -330;
  if (bank > 0) {
    const shore = even(curve(SHORE.map(([x, y]) => [x + slide, y] as Dot), 8), 60);
    const land = [...shore, 30 + slide, 460, -700, 460, -700, 34];
    pen.strength = smooth(0, 0.4, bank);
    pen.area(onStage(stage, land), BLACK, 1);
    /* turf and earth: strokes that follow the slope, with tufts along the edge */
    const next = chance(41);
    for (let row = 0; row < (small ? 9 : 17); row += 1) {
      const lower = shore.map((value, index) => (index % 2 ? value + 7 + (small ? 17 : 9.5) * row + 3 * Math.sin(index * 0.3 + row) : value - 7 * row));
      let at = next() * 0.05;
      while (at < 0.98) {
        const to = at + 0.05 + next() * 0.16;
        pen.line(onStage(stage, piece(lower, at, to)), (row % 3 === 0 ? 1.2 : 0.8) * weight, row % 3 === 0 ? SOFT : GRAY, 0.9 - 0.03 * row, 'both');
        at = to + 0.015 + next() * 0.05;
      }
    }
    drawCircles(pen, stage, pose, slide);
    pen.line(onStage(stage, shore), 1.8 * weight, INK, 1, 'none');
    for (let i = 0; i < (small ? 13 : 26); i += 1) {
      const [x, y] = along(shore, 0.1 + 0.84 * next());
      for (let blade = 0; blade < 5; blade += 1) {
        const lean = (blade - 2) * 3.4 + next() * 3;
        const high = 10 + 13 * next();
        pen.line(onStage(stage, curve([[x + blade * 1.6 - 3, y + 3], [x + blade * 1.6 - 3 + lean * 0.3, y - high * 0.6], [x + blade * 1.6 - 3 + lean, y - high]], 4)), 1.05 * weight, INK, 0.92, 'out');
      }
    }
    pen.strength = 1;
  }

  /* the great fish leaps on the line */
  if (pose.catch > 0) {
    const leap = pose.catch;
    const [x, y] = CATCH_PLACE;
    const rise = (1 - leap) * 210;
    const sway = 0.012 * Math.sin(time * 1.1);
    pen.play(cast.catchFish, {
      x: px(stage, x),
      y: py(stage, y + rise),
      size: unit * (small ? 1.06 : 1),
      turn: CATCH_TURN + sway - (1 - leap) * 0.5,
      flip: true,
      weight: weight * 1.12,
      strength: smooth(0, 0.35, leap),
      bend: bow(CATCH_LENGTH, CATCH_BOW, 0.05 * Math.sin(time * 1.6)),
    });
    /* water that it throws up */
    pen.strength = smooth(0.4, 1, leap);
    for (const [cx, cy, wide] of [[288, 152, 44], [288, 152, 74], [288, 152, 108]] as const) {
      const line = trace(40, (a) => [cx + Math.cos(a) * wide, cy + Math.sin(a) * wide * 0.2], 0.2, TAU - 0.5);
      pen.line(onStage(stage, line), (wide < 60 ? 1.7 : 1) * weight, wide < 80 ? INK : SOFT, 0.95, 'both');
    }
    const spray = chance(5);
    for (let i = 0; i < (small ? 9 : 17); i += 1) {
      const a = mix(-2.75, -0.4, (i + 0.7 * spray()) / (small ? 9 : 17));
      const from = 26 + 10 * spray();
      const to = from + 16 + 40 * spray();
      const bendDown = 9 * Math.sign(Math.cos(a));
      const at = (r: number, low: number): Dot => [288 + Math.cos(a) * r + low * 0.4, 150 + Math.sin(a) * r * 0.86 + Math.abs(low)];
      pen.line(onStage(stage, curve([at(from, 0), at((from + to) / 2, 0), at(to, bendDown)], 5)), 1.25 * weight, INK, 0.95, 'out');
    }
    pen.strength = 1;
  }

  const { rule, font, size, middle, top, bottom } = emblemLayout(stage.width, unit);
  if (bank > 0) {
    pen.strength = smooth(0, 0.4, bank);
    const [wx, wy] = WOMAN_PLACE;
    const place = { x: px(stage, wx + slide), y: py(stage, wy), size: unit * WOMAN_SIZE, weight: weight * (small ? 0.82 : 1) };
    pen.play(cast.rock, place);
    /* rod and line: from her hands to the mouth of the fish */
    const hands: Dot = [wx + slide + 70 * WOMAN_SIZE, wy - 60 * WOMAN_SIZE];
    const butt: Dot = [wx + slide + 22 * WOMAN_SIZE, wy - 28 * WOMAN_SIZE];
    const pulled = pose.catch;
    const mouth = catchMouth(pose, small);
    const tip: Dot = [mix(-20, 42, pulled) + slide, Math.max(rule + (small ? 6 : 14) / unit, mix(-196, -186, pulled))];
    const rod = curve([butt, hands, [mix(hands[0], tip[0], 0.42), mix(hands[1], tip[1], 0.52)], [mix(hands[0], tip[0], 0.76), mix(hands[1], tip[1], 0.9)], tip], 10);
    const rodLine = onStage(stage, rod);
    pen.brush(rodLine, (t) => mix(5.4, 1.5, t) * Math.max(0.6, unit) * (small ? 1.05 : 0.92), INK, 1);
    if (pulled > 0.03) pen.line(onStage(stage, [...tip, mix(tip[0], mouth[0], 0.5) + 5, mix(tip[1], mouth[1], 0.5), ...mouth]), 1.15 * weight, INK, 1, 'none');
    pen.play(cast.woman, place);
    pen.strength = 1;
  }

  /* the second small pair: Lambspringk's two fishes that swim in opposite directions */
  if (pose.emblems > 0) {
    const shown = pose.emblems;
    for (const [x, y, flip] of [[352, top, false], [360, bottom, true]] as const) {
      pen.play(cast.emblem, { x: px(stage, x), y: py(stage, y), size: unit * size, flip, weight: 0.8 * weight, strength: smooth(0, 1, shown) });
    }
    const dash = 7;
    const gap = small ? 15 : 13;
    const stop = font * 4.7 / unit;
    for (const side of [-1, 1]) {
      for (let x = 292; x - dash > mix(292, stop, shown); x -= gap) {
        pen.line(onStage(stage, [side * x, middle, side * (x - dash), middle]), 1.2 * weight, GRAY, 1, 'none');
      }
    }
    pen.line(onStage(stage, [-418, rule, 418, rule]), 1 * weight, GRAY, 0.87 * shown, 'none');
  }
}

/** Place of the mouth of the great fish on the stage. */
export function catchMouth(pose: Pose, small: boolean): Dot {
  const [bx, by] = bow(CATCH_LENGTH, CATCH_BOW)(CATCH_LENGTH * 0.497, 4);
  const turn = CATCH_TURN - (1 - pose.catch) * 0.5;
  const size = small ? 1.06 : 1;
  const x = -bx * size;
  const y = by * size;
  return [CATCH_PLACE[0] + x * Math.cos(turn) - y * Math.sin(turn), CATCH_PLACE[1] + (1 - pose.catch) * 210 + x * Math.sin(turn) + y * Math.cos(turn)];
}
