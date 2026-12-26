import './leviathan.css';

import { BLACK, GOLD, GRAY, INK, LABEL_FONT, LabelField, Layer, SOFT, SVG_NS, ease, followPointer } from '../../sceneKit';
import type { Anchor, LabelLine, Spot } from '../../sceneKit';
import type { GuidedSceneFactory, GuidedSceneNote } from '../../types';
import { LADDER, SKY_TOP, drawLadder, drawPool, drawPoolRim, drawPylon, drawQuay, drawSkyPlate, drawTemple, railOffset } from './buildings';
import { FISH_BACK, FISH_BELLY, drawBeasts, drawBull, drawFish, drawHind, fightEnds, fishOn, halves } from './creatures';
import type { BeastPose } from './creatures';
import { Plate, TAU, Tube, add, clamp, cut, form, mix, mixPt, pathOf, smooth, stroke, tint } from './engrave';
import type { Pt } from './engrave';
import { BANKS, FLOOR, HORIZON, WATERLINE, drawBeach, drawClouds, drawFlame, drawFoam, drawForeshore, drawMountain, drawRain, drawRipples, drawSea, drawSkyFish, drawTrails, skyFishBody } from './nature';
import { drawBier, drawGlory, drawMan, drawOsiris, drawRobed, drawTwin, manShade, robedShade } from './people';
import type { RobedLook } from './people';
import { Sheets } from './sheets';
import type { Room } from './sheets';
import { ACTS, NOTES, READOUTS, STEP_SUMMARIES, marksOf } from './words';
import type { Mark } from './words';

const STEP_COUNT = 6;
const TWEEN_MS = 1250;
/** Height of the stage that fills the frame. */
const STAGE = 690;
/** How far the ground sinks when the view turns up to the sky. */
const TILT = 252;

/** Everything that changes from step to step, as numbers from 0 to 1. */
const REST = {
  rise: 1, split: 0, apart: 0, storm: 0, clouds: 0, god: 0, lance: 0, beasts: 0, hill: 0, coast: 0, gap: 0,
  series: 0, honor: 0, border: 0.5, egypt: 0, climb: 0, tilt: 0, turn: 0,
};
type Key = keyof typeof REST;
type Stage = Record<Key, number>;
const KEYS = Object.keys(REST) as Key[];

/** The serpent already strains apart when the second step begins; the visitor does the rest. */
const STRAIN = 0.2;

const STEPS: readonly Stage[] = [
  { ...REST, storm: 1, clouds: 1, god: 1, lance: 1, beasts: 1, hill: 0.4 },
  { ...REST, split: STRAIN, storm: 1, clouds: 1, god: 1, lance: 1, beasts: 1, hill: 0.5 },
  { ...REST, split: 1, apart: 1, clouds: 0.5, god: 0.42, beasts: 0.44, hill: 0.26, coast: 1, gap: 1, series: 1 },
  { ...REST, split: 1, apart: 1, honor: 1 },
  { ...REST, split: 1, apart: 1, beasts: 0.34, hill: 0.2, coast: 1, egypt: 1, climb: 1 },
  { ...REST, split: 1, apart: 1, hill: 0.5, tilt: 1 },
];

/** The part of the movement from step to step in which a value changes. */
const WINDOWS: Partial<Record<Key, readonly [number, number]>> = {
  gap: [0, 0.4], series: [0.2, 1], climb: [0.45, 1], egypt: [0.08, 0.85], honor: [0.05, 0.95], god: [0, 0.6], beasts: [0, 0.6], lance: [0, 0.5],
};
/** What belongs to one step only is gone before the next thing arrives. */
const LEAVING: Partial<Record<Key, readonly [number, number]>> = { gap: [0, 0.35], series: [0.35, 0.6], honor: [0, 0.62], egypt: [0, 0.6], climb: [0.6, 0.7] };

/** The value that the visitor moves in each step. */
const HELD: readonly Key[] = ['rise', 'split', 'series', 'border', 'climb', 'turn'];

const GOD_FOOT: Pt = [514, 214];
const GOD_HIGH = 182;
/** Places along the two spines where the rays fall. */
const SHADOW_FISH = 0.51;
const SHADOW_BULL = 0.6;
const MAN_FOOT: Pt = [516, 640];
const MAN_HIGH = 322;
const POLE: Pt = [500, 288];
const FLAME: Pt = [500, 666];
/** Mouth of the fish of the second step. */
const FISH_MOUTH: Pt = [440, 478];
const BIG_FISH: readonly Pt[] = [[806, 348], [742, 351], [652, 358], [540, 364], [420, 362], [326, 350], [258, 332], [212, 310]];
const SMALL_FISH: readonly Pt[] = [[214, 552], [196, 557], [170, 569], [142, 588], [118, 612], [102, 640]];
/** The animal wades: its hooves are just under the water. */
const HIND_FOOT: Pt = [312, 638];
const WADE = 634;
/** In a wide, low picture it wades farther out, so that they stay clear of its name at the edge. */
export const wadeOf = (height: number, scale: number, narrow: boolean): number => Math.min(WADE, STAGE / 2 + (height / 2 - (narrow ? 16.5 : 26)) / scale);
const SOUL_FISH: readonly Pt[] = [[388, 544], [368, 544], [336, 546], [302, 545], [272, 540], [250, 532]];
/** Fish and bull at the place where the serpent has let go of them. */
const WHOLE: BeastPose = { split: 1, rise: 1, apart: 0 };

/** The room that each part needs on the stage which is drawn once and then only moved. */
const PARTS = {
  sky: [-224, -6, 1224, 1012],
  rain: [-50, 104, 1026, 422], 'bank-left': [-108, -87, 378, 196], 'bank-right': [631, -83, 1112, 189], heaven: [299, -38, 703, 291],
  mountain: [617, 79, 1410, 668], beach: [332, 576, 1410, 788], beasts: [-91, 150, 1010, 690], bull: [560, 256, 969, 485], fish: [-28, 316, 448, 576],
  temple: [614, 40, 1168, 458], pool: [60, 396, 1256, 551], pylon: [-68, 186, 232, 412], 'fish-gray': [76, 128, 814, 481], 'fish-gold': [76, 128, 814, 481],
  rim: [60, 515, 1335, 570], bier: [-740, 482, 1740, 694], priest: [10, 361, 196, 606], worshipper: [796, 359, 970, 605],
  'soul-gray': [192, 474, 396, 584], 'soul-gold': [192, 474, 396, 584],
  'small-fish': [45, 522, 222, 684], hind: [215, 452, 430, 648], man: [432, 309, 622, 650],
  osiris: [464, 8, 545, 224], 'osiris-glory': [418, -19, 580, 143], twin: [395, 250, 605, 635], flame: [0, 530, 1160, 735],
} as const satisfies Record<string, Room>;
type Part = keyof typeof PARTS;

/** How far the border between the avoided and the honored part of the fish can go. */
const BORDER: Pt = [104, 822];

/** The god in the storm (0) and in the quiet after it (1). */
function godLook(quiet: number, fine: boolean): RobedLook {
  const turn = (a: Pt, b: Pt): Pt => mixPt(a, b, quiet);
  return {
    foot: GOD_FOOT,
    h: GOD_HIGH,
    fine,
    hair: 'long',
    beard: true,
    turn: 0,
    left: [turn([-0.232, -0.862], [-0.165, -0.64]), turn([-0.318, -1.02], [-0.15, -0.485])],
    right: [turn([0.215, -0.69], [0.165, -0.64]), turn([0.345, -0.64], [0.15, -0.485])],
    cloak: 1 - quiet,
  };
}

interface Drag {
  x: number;
  start: number;
  way: number;
  moved: boolean;
}

export const notes: readonly GuidedSceneNote[] = NOTES;

const createLeviathanScene: GuidedSceneFactory = (host, options) => {
  let reducedMotion = options.reducedMotion;
  let step = clamp(options.initialStep ?? 0, 0, STEP_COUNT - 1);
  let width = 640;
  let height = 440;
  let narrow = false;
  /** The picture is so small that only the short labels have room. */
  let brief = false;
  let scale = 1;
  let ratio = 1;
  let frame = 0;
  let lastPaint = 0;
  let disposed = false;
  let inView = true;
  let water = 0;
  /** How far the sky has turned by itself. */
  let spin = 0;
  /** Frames until a drawing made in haste is drawn again with all its points. */
  let rough = 0;
  let playing = false;

  const stage: Stage = { ...targetOf(step) };
  const mixOf: number[] = Array.from({ length: STEP_COUNT }, (_, index) => (index === step ? 1 : 0));
  let tween: { from: Stage; to: Stage; mix: number[]; start: number } | null = null;
  let glide: { from: number; to: number; ms: number; start: number } | null = null;

  /** With reduced motion every step shows its finished state, so the serpent is already two. */
  function targetOf(index: number): Stage {
    return index === 1 && reducedMotion ? { ...STEPS[1], split: 1 } : STEPS[index];
  }

  /* ---------- structure ---------- */

  const root = document.createElement('div');
  root.className = 'leviathan';
  const chart = document.createElement('div');
  chart.className = 'leviathan__chart';
  const canvas = document.createElement('canvas');
  canvas.className = 'leviathan__canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('xmlns', SVG_NS);
  svg.setAttribute('role', 'img');
  svg.setAttribute('class', 'leviathan__svg');
  svg.setAttribute('font-family', LABEL_FONT);
  chart.append(canvas, svg);

  const labelLayers = Array.from({ length: STEP_COUNT }, (_, index) => new Layer(svg, `step-${index + 1}`));
  const handleLayer = new Layer(svg, 'handles');

  const controls = document.createElement('div');
  controls.className = 'leviathan__controls';
  const readout = document.createElement('p');
  readout.className = 'leviathan__readout';
  readout.setAttribute('aria-live', 'polite');
  const readoutName = document.createElement('strong');
  const readoutText = document.createElement('span');
  readout.append(readoutName, ' ', readoutText);
  const row = document.createElement('div');
  row.className = 'leviathan__row';
  const playButton = document.createElement('button');
  playButton.type = 'button';
  playButton.className = 'leviathan__play';
  const sliderId = `leviathan-control-${Math.random().toString(36).slice(2, 8)}`;
  const sliderLabel = document.createElement('label');
  sliderLabel.className = 'leviathan__slider-label';
  sliderLabel.htmlFor = sliderId;
  const slider = document.createElement('input');
  slider.type = 'range';
  slider.id = sliderId;
  slider.className = 'leviathan__slider';
  slider.min = '0';
  slider.max = '100';
  slider.step = '1';
  row.append(playButton, sliderLabel, slider);
  controls.append(readout, row);
  root.append(chart, controls);
  host.appendChild(root);

  const field = new LabelField();
  const skyLeads: { from: Pt; to: Pt; ink: string }[] = [];
  const context = typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;

  /* ---------- plates and sheets ---------- */

  const plates = new Map<string, { key: string; plate: Plate }>();
  /** A drawing that is kept until something in it changes. */
  function plateOf(name: string, key: string | number, build: (plate: Plate) => void, quick = false): Plate {
    const full = `${key}|${scale.toFixed(4)}`;
    const kept = plates.get(name);
    if (kept && kept.key === full) return kept.plate;
    const plate = new Plate(1 / scale, quick);
    build(plate);
    plates.set(name, { key: full, plate });
    return plate;
  }

  const sheets = new Sheets();

  /* ---------- camera ---------- */

  function layout(): void {
    width = chart.clientWidth || 640;
    height = chart.clientHeight || 440;
    narrow = width < 560;
    scale = Math.max(height / STAGE, width / 1500);
    brief = narrow || scale < 0.62;
    ratio = options.pixelRatio ?? clamp(typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1, 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    sheets.look(scale * ratio, px(0) * ratio, py(0) * ratio, canvas.width, canvas.height);
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.setAttribute('width', String(width));
    svg.setAttribute('height', String(height));
  }

  const px = (x: number): number => width / 2 + (x - 500) * scale;
  const py = (y: number): number => height / 2 + (y - STAGE / 2) * scale;
  const drop = (): number => stage.tilt * TILT;

  /** The stage, with the ground lowered as far as the view has turned up. */
  const place = (ctx: CanvasRenderingContext2D, dx = 0, dy = drop()): void => sheets.place(ctx, dx, dy);

  /** Lays down something that only moves or fades, on the ground of the stage. */
  function lay(ctx: CanvasRenderingContext2D, name: Part, key: string, draw: (ctx: CanvasRenderingContext2D) => void, dx = 0, dy = 0, alpha = 1): void {
    sheets.lay(ctx, name, key, PARTS[name], draw, { dx, dy: dy + drop(), alpha });
  }

  /** The same for something that stays half lit: nothing behind it shines through. */
  function laySolid(ctx: CanvasRenderingContext2D, name: Part, key: string, plate: Plate, dx: number, dy: number, alpha: number): void {
    if (alpha < 0.01) return;
    if (alpha < 0.995) {
      ctx.save();
      place(ctx, dx, dy + drop());
      ctx.globalAlpha = smooth(0, 0.25, alpha);
      plate.cover(ctx);
      ctx.restore();
    }
    lay(ctx, name, key, (c) => plate.print(c, inks(INK, 1)), dx, dy, alpha);
  }

  /* ---------- painting ---------- */

  const inks = (color: string, k: number): string[] => [tint(color, k), tint(color, k * 0.56), tint(color, k * 0.3)];

  function pose(): BeastPose {
    return { split: stage.split, rise: stage.rise, apart: stage.apart };
  }

  const calm = (): number => smooth(0.35, 0.95, stage.split);
  const storm = (): number => stage.storm * (1 - 0.9 * calm());

  function paintSky(ctx: CanvasRenderingContext2D, fine: boolean): void {
    if (stage.tilt < 0.02) return;
    const show = smooth(0, 0.42, stage.tilt);
    const dy = (stage.tilt - 1) * 520;
    /* The two fixed lines pass behind the fish throughout a full turn. */
    ctx.save();
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineWidth = 1;
    for (const { from, to, ink } of skyLeads) {
      ctx.strokeStyle = ink;
      ctx.beginPath();
      ctx.moveTo(...from);
      /* In the narrow picture the two lines of type bracket the point. */
      if (brief) ctx.lineTo(px(595), py(POLE[1] + (from[1] < to[1] ? -18 : 18)));
      ctx.lineTo(...to);
      ctx.stroke();
    }
    ctx.restore();
    /* the sky is drawn anew only when the stars at the edge have moved by more than half a dot of the screen */
    const grain = 1.2 / Math.hypot(canvas.width, canvas.height);
    const turned = Math.round((stage.turn * TAU + spin) / grain);
    sheets.lay(ctx, 'sky', String(turned), PARTS.sky, (c) => {
      c.translate(POLE[0], POLE[1]);
      c.rotate(-turned * grain);
      plateOf('trails', 'all', (plate) => drawTrails(plate, fine)).print(c, [tint(INK, 0.62), tint(INK, 0.44), tint(INK, 0.3)]);
      plateOf('sky-fish', 'all', (plate) => drawSkyFish(plate, skyFishBody(FISH_BACK, FISH_BELLY), fine)).print(c, [INK, tint(INK, 0.5), tint(SOFT, 0.8)]);
    }, { dy, alpha: show });
    /* the Pole itself: the one point that does not turn */
    const pole = plateOf('pole', Number(brief), (plate) => {
      plate.lines((p) => {
        for (let i = 0; i < 4; i += 1) {
          const a = (Math.PI * i) / 2;
          const length = i % 2 && !brief ? 40 : 26;
          stroke(p, [[Math.cos(a) * 9, Math.sin(a) * 9], [Math.cos(a) * length, Math.sin(a) * length]], 1.5 * plate.u, (t) => 1 - t);
        }
        for (let i = 0; i <= 24; i += 1) if (i % 2 === 0) stroke(p, [[Math.cos((TAU * i) / 24) * 17, Math.sin((TAU * i) / 24) * 17], [Math.cos((TAU * (i + 1)) / 24) * 17, Math.sin((TAU * (i + 1)) / 24) * 17]], 1.2 * plate.u);
      });
      plate.lines((p) => form(p, Array.from({ length: 20 }, (_, i) => [Math.cos((TAU * i) / 20) * 6.5, Math.sin((TAU * i) / 20) * 6.5] as Pt)));
    });
    ctx.save();
    place(ctx, POLE[0], POLE[1] + dy);
    pole.print(ctx, [tint(GOLD, show)]);
    ctx.restore();
  }

  function paintBack(ctx: CanvasRenderingContext2D, fine: boolean): void {
    const wild = storm();
    const quiet = calm();
    const away = (1 - stage.clouds) * 420 + stage.clouds * quiet * 128;
    const banks = mix(0.56, 1, wild) * smooth(0, 0.6, stage.clouds);
    lay(ctx, 'rain', '', (c) => plateOf('rain', 'all', (plate) => drawRain(plate, fine)).print(c, [tint(GRAY, 0.66)]), 0, 0, smooth(0.14, 0.9, wild));
    lay(ctx, 'bank-left', '', (c) => plateOf('bank-left', 'all', (plate) => drawClouds(plate, BANKS.left, fine, 3)).print(c, [tint(INK, 0.72)]), -away, 0, banks);
    lay(ctx, 'bank-right', '', (c) => plateOf('bank-right', 'all', (plate) => drawClouds(plate, BANKS.right, fine, 9)).print(c, [tint(INK, 0.72)]), away, 0, banks);
    /* the god, with rays behind him and a seat of clouds in front of his feet */
    lay(ctx, 'heaven', quiet.toFixed(3), (c) => {
      sheets.lay(c, 'glory', '', PARTS.heaven, (d) => plateOf('glory', 'all', (plate) => drawGlory(plate, GOD_FOOT[0], GOD_FOOT[1] - GOD_HIGH * 0.92, 30, 76, fine ? 56 : 34)).print(d, [tint(INK, 0.55)]));
      plateOf('god', quiet.toFixed(3), (plate) => drawRobed(plate, godLook(quiet, fine))).print(c, inks(INK, 1));
      sheets.lay(c, 'seat', '', PARTS.heaven, (d) => plateOf('seat', 'all', (plate) => drawClouds(plate, BANKS.seat, fine, 5)).print(d, [tint(INK, 0.8)]));
    }, 0, 0, stage.god);
  }

  /** The shadow of the god, still with the raised arm, on the flank of each beast. */
  function paintShadows(ctx: CanvasRenderingContext2D, left: Tube, right: Tube, fine: boolean, k: number): void {
    if (k < 0.02) return;
    const cast = (body: Tube, center: number): void => {
      const shade = robedShade(godLook(0, fine), body, center);
      ctx.save();
      ctx.clip(pathOf((p) => body.body(p, 0.04, 0.97)));
      /* Light catches the curve of the back where the rays fall. Its cuts
         continue across the shadow at a much closer pitch. */
      const ribs = (gap: number, width: number, end: number): Path2D => pathOf((p) => {
        for (let d = -106; d < 106; d += gap / scale) {
          const t = center + d / body.length;
          const weight = width * (1 - (d / 106) ** 4) / scale;
          for (let i = 0; i <= 14; i += 1) {
            const f = i / 14;
            const v = mix(0.99, end, f);
            body.put(t + 0.045 * (1 - v * v), v);
            add(body.x, body.y, weight * (1 - f ** 3));
          }
          cut(p);
        }
      });
      ctx.globalAlpha = k * (body === left ? 0.65 : 0.92);
      ctx.fillStyle = SOFT;
      ctx.fill(ribs(fine ? 3.4 : 2.85, 1.15, -0.58));
      ctx.globalAlpha = k * 0.97;
      ctx.fillStyle = BLACK;
      ctx.fill(shade);
      ctx.clip(shade);
      ctx.fillStyle = tint(GRAY, 0.37);
      ctx.fill(ribs(1.85, 0.86, -1));
      ctx.restore();
    };
    cast(left, SHADOW_FISH);
    cast(right, SHADOW_BULL);
  }

  function paintMiddle(ctx: CanvasRenderingContext2D, fine: boolean): void {
    place(ctx);
    if (stage.hill > 0.01) laySolid(ctx, 'mountain', '', plateOf('mountain', 'all', (plate) => drawMountain(plate, fine)), 0, 0, stage.hill);
    if (stage.honor > 0.02) {
      const show = smooth(0.02, 0.5, stage.honor);
      const dx = (1 - stage.honor) * 420;
      lay(ctx, 'temple', '', (c) => plateOf('temple', 'all', (plate) => drawTemple(plate, fine)).print(c, inks(SOFT, 0.82)), dx, 0, show);
      const border = stage.border.toFixed(3);
      lay(ctx, 'pool', border, (c) => plateOf('pool', border, (plate) => drawPool(plate, borderAt() - 30, fine)).print(c, [tint(SOFT, 0.72)]), dx, 0, show);
      lay(ctx, 'pylon', '', (c) => plateOf('pylon', 'all', (plate) => drawPylon(plate, fine)).print(c, [tint(INK, 0.36)]), (1 - stage.honor) * -260, 0, show);
    }
    const now = pose();
    const { left, right } = halves(now);
    /* thin gray lines from the god down to his two shadows */
    const cone = smooth(0.8, 1, stage.split) * smooth(0.5, 1, stage.lance);
    if (cone > 0.02) {
      const from: Pt = [GOD_FOOT[0], 128];
      plateOf('cone', `${now.split.toFixed(3)},${stage.apart.toFixed(3)}`, (plate) => plate.lines((p) => {
        for (const [goal, start] of [[left.at(SHADOW_FISH, 0.66), 0.435], [right.at(SHADOW_BULL, 0.66), 0.66]] as const) {
          for (let i = -2; i <= 2; i += 1) {
            const end: Pt = [goal[0] + i * 23, goal[1]];
            stroke(p, [mixPt(from, end, start), end], (i % 2 ? 0.75 : 1.1) * plate.u, (t) => 0.65 + 0.35 * t);
          }
        }
      })).print(ctx, [tint(GRAY, 0.8 * cone)]);
    }
    if (stage.split < 0.999) {
      /* the whole serpent rises as one drawing; only while it tears it has to be drawn for every frame */
      const quick = stage.split > 0 && Boolean(tween || glide || rough);
      const key = `${now.split.toFixed(3)},${stage.apart.toFixed(3)}${quick ? ',quick' : ''}`;
      laySolid(ctx, 'beasts', key, plateOf('beasts', key, (plate) => drawBeasts(plate, { ...now, rise: 1 }, fine), quick), 0, (1 - stage.rise) * 330, stage.beasts);
    } else {
      const { right: torso } = halves(WHOLE);
      if (stage.beasts > 0.01) laySolid(ctx, 'bull', '', plateOf('bull', 'all', (plate) => drawBull(plate, torso, 1, 1, fine)), stage.apart * 48, 0, stage.beasts);
      paintFish(ctx, fine);
    }
    paintShadows(ctx, left, right, fine, cone);
  }

  /** The place on the stage where the avoided part of the fish ends and the honored part begins. */
  const borderAt = (): number => mix(BORDER[0], BORDER[1], stage.border);

  /** Both fish show the same division, measured from the tail of each fish to its mouth. */
  function dividedFish(ctx: CanvasRenderingContext2D, border: number, print: (side: 'gray' | 'gold', colors: string[]) => void): void {
    for (const [side, from, to, colors] of [['gray', -500, border, inks(GRAY, 0.62)], ['gold', border, 1500, inks(GOLD, 1)]] as const) {
      ctx.save();
      place(ctx);
      ctx.beginPath();
      ctx.rect(from, -300, to - from, 1400);
      ctx.clip();
      print(side, colors);
      ctx.restore();
    }
  }

  /** The fish of the second step swims to the middle and becomes the one fish that is honored and avoided. */
  function paintFish(ctx: CanvasRenderingContext2D, fine: boolean): void {
    const k = stage.honor;
    const strength = Math.max(stage.beasts, smooth(0, 0.3, k));
    if (strength < 0.02) return;
    /* As the shore appears, leave clear water above the animal coming out of it. */
    const home: Pt = [FISH_MOUTH[0] - 74 * stage.apart - 46 * stage.gap, FISH_MOUTH[1] - 56 * stage.gap];
    const mouth = mixPt(home, BIG_FISH[0], k);
    const small = plateOf('fish', 'all', (plate) => drawFish(plate, halves(WHOLE).left, { grow: 1, gape: 1, fine, size: 1 }));
    if (k < 0.004) {
      laySolid(ctx, 'fish', '', small, home[0] - FISH_MOUTH[0], home[1] - FISH_MOUTH[1], strength);
      return;
    }
    /* on its way it grows, and the hungry mouth closes: one drawing passes into the other */
    if (k < 0.4) {
      sheets.lay(ctx, 'fish', '', PARTS.fish, (c) => small.print(c, inks(INK, 1)), {
        dx: mouth[0] - FISH_MOUTH[0], dy: mouth[1] - FISH_MOUTH[1] + drop(), alpha: strength * (1 - smooth(0.05, 0.4, k)), zoom: mix(1, 1.58, k), about: FISH_MOUTH,
      });
    }
    const big = plateOf('big-fish', 'all', (plate) => drawFish(plate, fishOn(BIG_FISH, 1.5, -1), { grow: 1, gape: 0, fine, size: 1.5 }));
    dividedFish(ctx, borderAt(), (side, colors) => {
      const name = `fish-${side}` as const;
      sheets.lay(ctx, name, '', PARTS[name], (c) => big.print(c, colors), {
        dx: mouth[0] - BIG_FISH[0][0], dy: mouth[1] - BIG_FISH[0][1] + drop(), alpha: strength * smooth(0, 0.3, k), zoom: k > 0.996 ? 1 : mix(0.63, 1, k), about: BIG_FISH[0],
      });
    });
  }

  function paintLance(ctx: CanvasRenderingContext2D): void {
    if (stage.lance < 0.02 || stage.rise < 0.4) return;
    const [a, b] = fightLine();
    const wild = storm();
    const plate = new Plate(1 / scale);
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const long = Math.hypot(dx, dy) || 1;
    const nx = -dy / long;
    const ny = dx / long;
    const at = (t: number, off = 0): Pt => [a[0] + dx * t + nx * off, a[1] + dy * t + ny * off];
    const jag = 8.5 * wild * (1 - smooth(0.1, 0.6, stage.split));
    const bends: Pt[] = [at(0.045), at(0.24, jag), at(0.33, -jag), at(0.52, jag * 0.9), at(0.62, -jag * 0.9), at(0.8, jag * 0.6), at(0.955)];
    const head = (tip: Pt, way: 1 | -1): Pt[] => {
      const c = (dx / long) * way;
      const s = (dy / long) * way;
      const q = (f: number, w: number): Pt => [tip[0] + c * f - s * w, tip[1] + s * f + c * w];
      return [tip, q(17, 6.6), q(12.5, 0), q(17, -6.6)];
    };
    const line = pathOf((p) => {
      bends.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])));
    });
    plate.hair(line, narrow ? 5 : 7, 0);
    plate.hair(line, narrow ? 2 : 2.7);
    plate.lines((p) => {
      form(p, head(a, 1));
      form(p, head(b, -1));
    });
    ctx.save();
    ctx.globalAlpha = stage.lance * smooth(0.4, 0.9, stage.rise);
    plate.print(ctx, [GOLD]);
    ctx.restore();
  }

  /** The two ends of the line of the fight: first hand of the god and serpent, then bull and fish. */
  function fightLine(): [Pt, Pt] {
    const ends = fightEnds(pose());
    const look = godLook(0, false);
    const hand: Pt = [GOD_FOOT[0] + look.left[1][0] * GOD_HIGH - 4, GOD_FOOT[1] + look.left[1][1] * GOD_HIGH - 10];
    /* the lower end goes to the fish at once; the upper end lets go of the god later, falls past the clouds and swings over to the bull */
    const k = smooth(0.42, 0.9, stage.split);
    const fall: Pt = [428, 372];
    const top = mixPt(mixPt(hand, fall, k), mixPt(fall, [ends.bull[0] - 4, ends.bull[1]], k), k);
    const low = mixPt(ends.serpent, [ends.fish[0] + 14, ends.fish[1] - 2], smooth(0.2, 0.62, stage.split));
    return [top, low];
  }

  function paintFront(ctx: CanvasRenderingContext2D, fine: boolean): void {
    place(ctx);
    if (stage.coast > 0.01) lay(ctx, 'beach', '', (c) => plateOf('beach', 'all', (plate) => drawBeach(plate, fine)).print(c, [tint(INK, 0.5)]), 0, (1 - stage.coast) * 130);
    paintFoam(ctx, fine);
    paintLance(ctx);
    sheets.fade(ctx, 'series', stageKey(), stage.gap, (c) => paintSeries(c, fine));
    sheets.fade(ctx, 'honor', stageKey(), smooth(0.05, 0.7, stage.honor), (c) => paintBier(c, fine));
    if (stage.egypt > 0.02) paintEgypt(ctx, fine);
    if (stage.tilt > 0.3) {
      sheets.lay(ctx, 'flame', '', PARTS.flame, (c) => plateOf('flame', 'all', (plate) => {
        drawForeshore(plate, FLAME[1] - 10, fine);
        drawFlame(plate, FLAME, 0.94);
      }).print(c, [tint(INK, 0.95), tint(INK, 0.52), GOLD]), { dy: (1 - stage.tilt) * 120, alpha: smooth(0.4, 1, stage.tilt) });
    }
  }

  /** White water where the coils of the serpent go in and out of the sea. */
  function paintFoam(ctx: CanvasRenderingContext2D, fine: boolean): void {
    const k = stage.beasts * smooth(0.5, 1, stage.rise) * stage.lance;
    if (k < 0.03) return;
    const now = pose();
    const wild = storm();
    plateOf('foam', `${now.split.toFixed(3)},${now.rise.toFixed(3)}`, (plate) => {
      const { left, right } = halves(now);
      for (const body of [left, right]) {
        let count = 0;
        for (let i = 1; i < body.n; i += 1) {
          const [y0, y1] = [body.line.y[i - 1], body.line.y[i]];
          if ((y0 - WATERLINE - 8) * (y1 - WATERLINE - 8) > 0 || body.up[i] < 1) continue;
          count += 1;
          drawFoam(plate, body.line.x[i], WATERLINE + 9, (body.up[i] + body.down[i]) * 1.1, mix(5, 21, wild), i + count * 7);
        }
      }
      const belly = smooth(0.7, 1, now.split);
      if (belly > 0.02) drawRipples(plate, 262, WATERLINE + 10, 150 * belly, fine ? 5 : 3, 1, 3);
    }).print(ctx, [tint(INK, 0.92 * k)]);
  }

  /** Clips to what stands above the water while something comes out of it. */
  function emerge(ctx: CanvasRenderingContext2D, level: number, draw: () => void): void {
    ctx.save();
    place(ctx);
    ctx.beginPath();
    ctx.rect(-400, -400, 1800, 400 + level);
    ctx.clip();
    draw();
    ctx.restore();
  }

  function paintSeries(ctx: CanvasRenderingContext2D, fine: boolean): void {
    const s = stage.series;
    const come = smooth(0.5, 1, s);
    const filled = smooth(0.93, 1, s);
    place(ctx);
    /* the empty place: a form cut out of the picture */
    const shade = manShade(MAN_FOOT, MAN_HIGH);
    ctx.save();
    ctx.strokeStyle = tint(GOLD, 1 - 0.15 * filled);
    /* drawn close to the figure while it is empty, a little wider once the man stands in it */
    const away = ((narrow ? 0.62 : 1) * mix(3.2, 8, smooth(0.6, 1, s))) / scale;
    ctx.lineWidth = 2 * away + 3.6 / scale;
    ctx.lineJoin = 'round';
    ctx.setLineDash([]);
    ctx.stroke(shade);
    ctx.strokeStyle = BLACK;
    ctx.lineWidth = 2 * away;
    ctx.stroke(shade);
    ctx.fillStyle = BLACK;
    ctx.fill(shade);
    ctx.restore();
    /* first the fish */
    const f = smooth(0.02, 0.3, s);
    if (f > 0.01) {
      emerge(ctx, 634, () => lay(ctx, 'small-fish', '', (c) => plateOf('small-fish', 'all', (plate) => drawFish(plate, fishOn(SMALL_FISH, 0.42, -1), { grow: 1, gape: 0.2, fine: false, size: 0.42 })).print(c, inks(INK, 1)), 0, (1 - f) * 96));
      plateOf('splash', 'all', (plate) => drawRipples(plate, 118, 634, 46, 4, 1, 4)).print(ctx, [tint(INK, 0.8 * f)]);
    }
    /* then the animal on four feet */
    const a = smooth(0.24, 0.62, s);
    if (a > 0.01) {
      const wade = wadeOf(height, scale, narrow);
      emerge(ctx, mix(wade - 10, wade, a), () => lay(ctx, 'hind', '', (c) => plateOf('hind', 'all', (plate) => drawHind(plate, HIND_FOOT, 1.14, fine, 0.12)).print(c, inks(INK, 1)), (1 - a) * -52, (1 - a) * 92 + wade - WADE));
      place(ctx, 0, wade + drop());
      plateOf('wade', 'all', (plate) => drawRipples(plate, 316, 0, 74, 3, 1, 8)).print(ctx, [tint(INK, 0.8 * a)]);
      place(ctx);
    }
    /* last the man */
    if (come > 0.01) {
      const dx = (1 - come) * -96;
      emerge(ctx, mix(606, 720, come), () => lay(ctx, 'man', '', (c) => plateOf('man', 'all', (plate) => drawMan(plate, MAN_FOOT, MAN_HIGH, fine)).print(c, [INK, tint(INK, 0.6)]), dx, (1 - come) * 190));
      if (come < 0.9) {
        place(ctx, MAN_FOOT[0] + dx, mix(606, 660, come) + drop());
        plateOf('rise', 'all', (plate) => drawRipples(plate, 0, 0, 62, 4, 1, 2)).print(ctx, [tint(INK, 0.9 * (1 - come))]);
        place(ctx);
      }
    }
  }

  function paintBier(ctx: CanvasRenderingContext2D, fine: boolean): void {
    const k = stage.honor;
    const dy = (1 - k) * 130;
    const border = stage.border.toFixed(3);
    lay(ctx, 'rim', border, (c) => plateOf('rim', border, (plate) => drawPoolRim(plate, borderAt() - 30, fine)).print(c, [tint(SOFT, 0.8)]), 0, dy);
    lay(ctx, 'bier', '', (c) => {
      plateOf('quay', 'all', (plate) => drawQuay(plate, fine)).print(c, [tint(INK, 0.4)]);
      plateOf('bier', 'all', (plate) => drawBier(plate, [306, 622], 1.08, fine)).print(c, inks(INK, 0.95));
    }, 0, dy);
    const soul = plateOf('soul-fish', 'all', (plate) => drawFish(plate, fishOn(SOUL_FISH, 0.37, -1), { grow: 1, gape: 0, fine: false, size: 0.37 }));
    dividedFish(ctx, mix(214, 392, stage.border), (side, colors) => {
      lay(ctx, `soul-${side}`, '', (c) => soul.print(c, colors), 0, dy);
    });
    lay(ctx, 'priest', '', (c) => plateOf('priest', 'all', (plate) => drawRobed(plate, {
      foot: [85, 594], h: 212, fine, hair: 'none', beard: false, turn: -1, lean: -0.097,
      left: [[-0.238, -0.625], [-0.258, -0.47]], right: [[0.165, -0.68], [0.365, -0.693]],
      palms: [null, 0.2],
    })).print(c, inks(INK, 0.79)), (1 - k) * -160);
    lay(ctx, 'worshipper', '', (c) => plateOf('worshipper', 'all', (plate) => drawRobed(plate, {
      foot: [920, 594], h: 214, fine, hair: 'veil', beard: false, turn: -1, lean: -0.045,
      left: [[-0.295, -0.73], [-0.39, -0.937]], right: [[-0.046, -0.611], [-0.216, -0.78]],
      palms: [-0.56, -0.65],
    })).print(c, inks(INK, 0.95)), (1 - k) * 160);
  }

  function paintEgypt(ctx: CanvasRenderingContext2D, fine: boolean): void {
    const k = stage.egypt;
    sheets.fade(ctx, 'egypt', stageKey(), smooth(0.02, 0.4, k), (c) => {
      place(c);
      plateOf('sky-plate', k.toFixed(3), (plate) => drawSkyPlate(plate, k, fine)).print(c, inks(SOFT, 0.86));
      if (k > 0.2) plateOf('ladder', k.toFixed(3), (plate) => drawLadder(plate, smooth(0.2, 1, k))).print(c, [GOLD]);
    });
    const riser = smooth(0.3, 0.8, k);
    const down = mix(560 - SKY_TOP, 0, stage.climb);
    lay(ctx, 'osiris-glory', '', (c) => plateOf('osiris-glory', 'all', (plate) => drawGlory(plate, 500, SKY_TOP - 150, 30, 72, fine ? 48 : 30)).print(c, [tint(INK, 0.5)]), 0, down, riser * smooth(0.8, 1, stage.climb));
    lay(ctx, 'osiris', '', (c) => plateOf('osiris', 'all', (plate) => drawOsiris(plate, [500, SKY_TOP], 162, fine)).print(c, inks(INK, 1)), 0, down, riser);
    lay(ctx, 'twin', '', (c) => {
      const twin = plateOf('twin', 'all', (plate) => drawTwin(plate, [LADDER.x, LADDER.foot], 292, railOffset, fine));
      for (const [from, to, colors] of [[0, LADDER.x, inks(GRAY, 0.98)], [LADDER.x, 1000, inks(INK, 1)]] as const) {
        c.save();
        c.beginPath();
        c.rect(from, 0, to - from, 900);
        c.clip();
        twin.print(c, colors);
        c.restore();
      }
    }, 0, 0, riser);
  }

  function stageKey(): string {
    return KEYS.filter((key) => key !== 'turn').map((key) => stage[key].toFixed(3)).join(',') + (rough ? ',rough' : '');
  }

  function paint(): void {
    if (!context) return;
    const ctx = context;
    const fine = scale > 0.6;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = BLACK;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    paintSky(ctx, fine);
    const key = stageKey();
    sheets.rest(ctx, 'back', key, (c) => paintBack(c, fine));
    const wild = Math.max(storm(), 0.02);
    const dim = mix(mix(1, 0.72, stage.gap), 0.8, Math.max(stage.egypt, stage.tilt));
    const sea = (from: number, to: number): void => {
      place(ctx);
      drawSea(ctx, {
        u: 1 / scale,
        left: 500 - width / 2 / scale - 12,
        right: 500 + width / 2 / scale + 12,
        storm: wild,
        time: water,
        from,
        to,
        ink: (depth) => tint(INK, dim * mix(0.4, 0.74, depth) * mix(0.82, 1, wild)),
        land: stage.hill > 0.1 && stage.honor < 0.5 ? 1 : 0,
      });
    };
    sea(HORIZON - 1, WATERLINE);
    sheets.rest(ctx, 'middle', key, (c) => paintMiddle(c, fine));
    sea(WATERLINE, FLOOR + 1);
    sheets.rest(ctx, 'front', key, (c) => paintFront(c, fine));
  }

  /* ---------- labels ---------- */

  const labelSize = (): number => (narrow ? 13 : width < 760 ? 14 : 16);

  function drawMark(layer: Layer, mark: Mark, layerOpacity: number): void {
    const lines: readonly LabelLine[] = brief ? mark.short : mark.wide;
    if (!lines.length) return;
    const alpha = mark.show ?? 1;
    if (alpha < 0.04) return;
    const size = labelSize();
    const lineHeight = brief && mark.nearLeading ? mark.nearLeading * scale : size + 3;
    const spots: Spot[] = (brief && mark.near ? mark.near : mark.spots).map(([x, y, anchor]) => ({ x: px(x), y: py(y), anchor: anchor as Anchor }));
    let best = spots[0];
    let bestCost = Number.POSITIVE_INFINITY;
    const attempt = (spot: Spot, extra: number): void => {
      const free = field.clamp(field.boxOf(lines, size, lineHeight, spot), spot);
      const cost = field.cost(field.boxOf(lines, size, lineHeight, free)) + extra + Math.hypot(free.x - spot.x, free.y - spot.y) * 0.05;
      if (cost < bestCost) {
        best = free;
        bestCost = cost;
      }
    };
    spots.forEach((spot, index) => attempt(spot, index * 0.02));
    /* in a very flat frame the good places can be taken; then the label moves up or down line by line */
    for (let far = 1; far <= 8 && bestCost >= 1000 && !mark.optional; far += 1) {
      for (const way of [-1, 1]) for (const spot of spots) attempt({ ...spot, y: spot.y + way * far * lineHeight * 0.5 }, far);
    }
    if (bestCost >= 1000 && mark.optional) return;
    const box = field.boxOf(lines, size, lineHeight, best);
    field.block({ x0: box.x0 - size * 0.5, y0: box.y0 - 2, x1: box.x1 + size * 0.5, y1: box.y1 + 2 });
    if (mark.lead && !options.plate) {
      const tip: Pt = [px(mark.lead[0]), py(mark.lead[1])];
      const level = tip[1] >= box.y0 && tip[1] <= box.y1;
      const beside = tip[0] < box.x0 ? box.x0 - 5 : box.x1 + 5;
      const from: Pt = [
        level || tip[0] < box.x0 || tip[0] > box.x1 ? beside : tip[0],
        level || tip[0] < box.x0 || tip[0] > box.x1 ? (box.y0 + box.y1) / 2 : tip[1] < box.y0 ? box.y0 - 2 : box.y1 + 3,
      ];
      skyLeads.push({ from, to: tip, ink: tint(lines[0].color ?? INK, alpha * layerOpacity * 0.8) });
    }
    lines.forEach((entry, index) => {
      const node = layer.shape(`label-${mark.key}-${index}`, 'text', {
        x: best.x,
        y: best.y + index * lineHeight,
        fill: entry.color ?? INK,
        'font-size': size,
        'font-weight': entry.weight ?? 500,
        'text-anchor': best.anchor,
        stroke: BLACK,
        'stroke-width': 5,
        'stroke-linejoin': 'round',
        'paint-order': 'stroke',
        opacity: alpha,
        'data-label': index ? `${mark.key}-${index + 1}` : mark.key,
      });
      if (node.textContent !== entry.text) node.textContent = entry.text;
    });
  }

  /** The two rings by which the serpent is pulled apart, and the arrow each of them carries. */
  function drawHandles(): void {
    const show = tween ? mixOf[1] : step === 1 ? 1 : 0;
    const done = smooth(0.72, 0.97, stage.split);
    handleLayer.show(show * (1 - done));
    if (show * (1 - done) <= 0.01) return;
    handleLayer.begin();
    const { left, right } = halves(pose());
    const r = narrow ? 12 : 15;
    /* at first both rings sit side by side where the necks part; then each goes with its half */
    const go = smooth(0.2, 0.7, stage.split);
    const wide = narrow ? 52 : 34;
    const spots: [Pt, number][] = [[mixPt([470 - wide, 506], left.at(0.17), go), -1], [mixPt([470 + wide, 506], right.at(0.17), go), 1]];
    spots.forEach(([[x, y], way], index) => {
      const cx = clamp(px(x), r + 26, width - r - 26);
      const cy = py(Math.min(y, 560));
      const reach = (narrow ? 15 : 20) * (1 - done);
      handleLayer.shape(`ring-${index}`, 'circle', { cx, cy, r, fill: BLACK, 'fill-opacity': 0.82, stroke: GOLD, 'stroke-width': narrow ? 1.8 : 2.2, class: 'leviathan__handle', 'data-handle': 'serpent' });
      const tip = cx + way * (r + 5 + reach);
      handleLayer.shape(`arrow-${index}`, 'path', {
        d: `M${(cx - way * r * 0.42).toFixed(1)} ${cy.toFixed(1)}H${(tip - way * 2).toFixed(1)}M${(tip - way * 6).toFixed(1)} ${(cy - 5).toFixed(1)}L${tip.toFixed(1)} ${cy.toFixed(1)}L${(tip - way * 6).toFixed(1)} ${(cy + 5).toFixed(1)}`,
        fill: 'none', stroke: GOLD, 'stroke-width': narrow ? 1.8 : 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: 1 - done,
      });
      if (done < 0.5) field.blockCircle(cx + (way * reach) / 2, cy, r + 4 + reach / 2);
    });
    handleLayer.end();
  }

  function paintLabels(): void {
    skyLeads.length = 0;
    field.reset(width, height, narrow ? 5 : 10);
    drawHandles();
    const [a, b] = fightLine();
    if (step < 2) field.blockLine(px(a[0]), py(a[1]), px(b[0]), py(b[1]), 4);
    labelLayers.forEach((layer, index) => {
      layer.show(mixOf[index]);
      if (mixOf[index] <= 0.01) return;
      layer.begin();
      /* on a phone the names of the series go down to the edge, clear of the feet above them */
      field.margin = narrow ? (index === 2 ? 2 : 5) : 10;
      for (const mark of marksOf(index, stage, { fight: mixPt(a, b, 0.5), narrow })) drawMark(layer, mark, mixOf[index]);
      layer.end();
    });
  }

  function render(): void {
    paintLabels();
    paint();
    updateReadout();
  }

  /* ---------- controls ---------- */

  function syncControls(): void {
    sliderLabel.textContent = ACTS[step].label;
    slider.setAttribute('aria-label', ACTS[step].aria);
    playButton.hidden = reducedMotion;
    svg.setAttribute('aria-label', STEP_SUMMARIES[step]);
    root.setAttribute('data-step', String(step + 1));
  }

  function updateReadout(): void {
    const value = tween ? tween.to[HELD[step]] : stage[HELD[step]];
    const [name, text] = READOUTS[step](value);
    if (readoutName.textContent !== name) readoutName.textContent = name;
    if (readoutText.textContent !== text) readoutText.textContent = text;
    slider.value = String(Math.round(value * 100));
    slider.setAttribute('aria-valuetext', `${name}. ${text}`);
    const word = playing ? 'Pause' : 'Play';
    if (playButton.textContent !== word) playButton.textContent = word;
    playButton.setAttribute('aria-pressed', playing ? 'true' : 'false');
  }

  /** Brings everything to the state of the current step, except the value the visitor holds. */
  function settle(): void {
    const held = HELD[step];
    const keep = stage[held];
    Object.assign(stage, targetOf(step));
    stage[held] = keep;
    for (let index = 0; index < STEP_COUNT; index += 1) mixOf[index] = index === step ? 1 : 0;
    tween = null;
  }

  function hold(value: number): void {
    if (tween) stage[HELD[step]] = tween.to[HELD[step]];
    settle();
    stage[HELD[step]] = clamp(value);
    rough = typeof requestAnimationFrame === 'function' ? 10 : 0;
    render();
    requestFrame();
  }

  function stopPlaying(): void {
    playing = false;
    glide = null;
  }

  /* ---------- time ---------- */

  function requestFrame(): void {
    if (frame || disposed || typeof requestAnimationFrame !== 'function') return;
    frame = requestAnimationFrame(onFrame);
  }

  function onFrame(now: number): void {
    frame = 0;
    if (disposed) return;
    let active = false;
    if (tween) {
      if (tween.start < 0) tween.start = now;
      const t = clamp((now - tween.start) / TWEEN_MS);
      for (const key of KEYS) {
        const [from, to] = (tween.to[key] < tween.from[key] ? LEAVING[key] : undefined) ?? WINDOWS[key] ?? [0, 1];
        stage[key] = mix(tween.from[key], tween.to[key], ease(clamp((t - from) / (to - from))));
      }
      for (let index = 0; index < STEP_COUNT; index += 1) {
        const goal = index === step ? 1 : 0;
        mixOf[index] = goal ? mix(tween.mix[index], 1, clamp((t - 0.55) / 0.45)) : mix(tween.mix[index], 0, clamp(t / 0.35));
      }
      if (t >= 1) settle();
      active = true;
    } else if (glide) {
      if (glide.start < 0) glide.start = now;
      const t = clamp((now - glide.start) / glide.ms);
      stage[HELD[step]] = mix(glide.from, glide.to, playing ? t : 1 - Math.pow(1 - t, 3));
      active = true;
      if (t >= 1) stopPlaying();
    } else if (rough > 0) {
      rough -= 1;
      active = rough === 0;
    }
    if (tween || glide) rough = 0;
    /* the water and the sky move on by themselves, in small steps of time */
    const idle = !reducedMotion && inView;
    if (active || now - lastPaint > 31) {
      const passed = lastPaint ? Math.min(80, now - lastPaint) / 1000 : 0;
      if (idle) {
        water += passed;
        if (!tween) spin += passed * 0.02;
      }
      lastPaint = now;
      if (active) render();
      else paint();
    }
    if (active || tween || glide || rough || idle) requestFrame();
    else lastPaint = 0;
  }

  function goToStep(index: number): void {
    const next = clamp(index, 0, STEP_COUNT - 1);
    hand.drop();
    stopPlaying();
    step = next;
    syncControls();
    const goal = targetOf(next);
    if (reducedMotion || typeof requestAnimationFrame !== 'function') {
      Object.assign(stage, goal);
      settle();
      render();
      return;
    }
    tween = { from: { ...stage }, to: { ...goal }, mix: [...mixOf], start: -1 };
    updateReadout();
    requestFrame();
  }

  /* ---------- events ---------- */

  function onSliderInput(): void {
    stopPlaying();
    hold(Number(slider.value) / 100);
  }

  function onSliderKey(event: KeyboardEvent): void {
    const far = event.key === 'PageUp' ? 0.2 : event.key === 'PageDown' ? -0.2 : 0;
    const near = event.key === 'ArrowRight' || event.key === 'ArrowUp' ? 0.05 : event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -0.05 : 0;
    if (!far && !near) return;
    event.preventDefault();
    stopPlaying();
    hold(stage[HELD[step]] + far + near);
  }

  function onPlay(): void {
    if (reducedMotion) return;
    if (playing) {
      stopPlaying();
      updateReadout();
      return;
    }
    if (tween) hold(tween.to[HELD[step]]);
    const from = stage[HELD[step]] > 0.97 ? 0 : stage[HELD[step]];
    playing = true;
    glide = { from, to: 1, ms: (ACTS[step].seconds * 1000) * (1 - from) + 200, start: -1 };
    updateReadout();
    requestFrame();
  }

  function onPointerDown(event: PointerEvent): Drag {
    const box = svg.getBoundingClientRect();
    const x = event.clientX - box.left;
    /* in the second step a pull away from the middle opens, on either side */
    const middle = px(480);
    const start = tween ? tween.to[HELD[step]] : stage[HELD[step]];
    const way = step === 1 ? (Math.abs(x - middle) < 24 || start === 1 ? 0 : x < middle ? -1 : 1) : 1;
    return { x: event.clientX, start, way, moved: false };
  }

  function onPointerMove(event: PointerEvent, drag: Drag): void {
    const dx = event.clientX - drag.x;
    if (!drag.moved) {
      if (Math.abs(dx) < 4) return;
      drag.moved = true;
      stopPlaying();
      root.classList.add('is-dragging');
    }
    /* Once fully apart, a fresh pull can only bring the two halves together. */
    if (!drag.way) drag.way = Math.sign(dx) * (drag.start === 1 ? -1 : 1);
    /* in the fourth step the border stays under the finger */
    const span = step === 1 ? width * 0.27 : step === 3 ? (BORDER[1] - BORDER[0]) * scale : width * 0.62;
    hold(drag.start + (dx * drag.way) / span);
  }

  function onPointerUp({ moved }: Drag, up?: PointerEvent): void {
    root.classList.remove('is-dragging');
    if (!up || !moved || step !== 1) return;
    /* halfway torn, the halves spring apart; before that they spring back together */
    const goal = stage.split > 0.42 ? 1 : 0.08;
    if (reducedMotion) hold(goal);
    else {
      glide = { from: stage.split, to: goal, ms: 260 + 620 * Math.abs(goal - stage.split), start: -1 };
      requestFrame();
    }
  }

  slider.addEventListener('input', onSliderInput);
  slider.addEventListener('keydown', onSliderKey);
  playButton.addEventListener('click', onPlay);
  const hand = followPointer(svg, { press: onPointerDown, move: onPointerMove, release: onPointerUp });

  function onResize(): void {
    if (disposed) return;
    layout();
    render();
  }

  let resizeWatch: ResizeObserver | null = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeWatch = new ResizeObserver(onResize);
    resizeWatch.observe(chart);
  } else {
    window.addEventListener('resize', onResize);
  }
  let viewWatch: IntersectionObserver | null = null;
  if (typeof IntersectionObserver !== 'undefined') {
    viewWatch = new IntersectionObserver((entries) => {
      inView = entries[entries.length - 1]?.isIntersecting ?? true;
      if (inView) requestFrame();
    });
    viewWatch.observe(chart);
  }

  layout();
  syncControls();
  if (!reducedMotion && step === 0 && typeof requestAnimationFrame === 'function') {
    /* the serpent rises when the page opens */
    tween = { from: { ...STEPS[0], rise: 0, lance: 0 }, to: { ...STEPS[0] }, mix: mixOf.map(() => 0), start: -1 };
    Object.assign(stage, tween.from);
  }
  render();
  requestFrame();

  return {
    setStep(index: number): void {
      if (disposed || index === step) return;
      goToStep(index);
    },
    setReducedMotion(flag: boolean): void {
      if (disposed || flag === reducedMotion) return;
      reducedMotion = flag;
      if (flag) {
        const held = hand.held;
        hand.drop();
        stopPlaying();
        if (!held) Object.assign(stage, targetOf(step));
        settle();
      }
      syncControls();
      render();
      requestFrame();
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      stopPlaying();
      tween = null;
      if (frame && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame);
      frame = 0;
      if (resizeWatch) resizeWatch.disconnect();
      else window.removeEventListener('resize', onResize);
      if (viewWatch) viewWatch.disconnect();
      slider.removeEventListener('input', onSliderInput);
      slider.removeEventListener('keydown', onSliderKey);
      playButton.removeEventListener('click', onPlay);
      hand.dispose();
      plates.clear();
      sheets.clear();
      root.remove();
    },
  };
};

export default createLeviathanScene;
