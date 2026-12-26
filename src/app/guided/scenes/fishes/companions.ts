/*
 * The company of the two planets in the year 7 BC. Jupiter walks with a
 * small crowned king, Saturn with an old man who carries a sickle, and each
 * of their three meetings is struck as a round medal at its true place.
 * The figures are cut once; while the visitor moves through the months they
 * are only set at new places.
 */
import { Body, Plate, TAU, clamp, smooth, type Pt } from '../skyAndSea/engrave';
import { arm, belt, cloth, foot, head } from '../skyAndSea/people';
import type { Frame, SceneState } from './chart';
import { GILT, IVORY, QUIET, put } from './ink';
import { BUILD, handFor, shape, stroke, type Figure } from './landPeople';
import { PLANET_MEETINGS, type PlanetMeeting } from './skyData';
import { planetsOnDay } from './skyMath';

export interface Meeting {
  x: number;
  y: number;
  r: number;
}

/** The three places where Jupiter passes Saturn, each with the size of its medal. */
export function meetingSpots(frame: Frame): Meeting[] {
  const spots = PLANET_MEETINGS.map((meeting) => ({
    x: frame.px(meeting.lon),
    y: frame.py((meeting.jupiterLat + meeting.saturnLat) / 2),
  }));
  let gap = Number.POSITIVE_INFINITY;
  for (let index = 1; index < spots.length; index += 1) gap = Math.min(gap, Math.abs(spots[index].x - spots[index - 1].x));
  const r = Math.min(frame.scale * 0.86, Math.max(9, gap / 2 - 2));
  return spots.map((spot) => ({ ...spot, r }));
}

export interface Company {
  /** Height of the king in pixels. */
  tall: number;
  /** How far a figure stands from his planet. */
  reach: number;
  /** The line on which both stand. */
  feet: number;
  /** Radius of a medal. */
  r: number;
}

/** Where the king and the old man stand: under the two paths, on one line. */
export function companyOf(frame: Frame): Company {
  const spots = meetingSpots(frame);
  const tall = clamp(frame.horizon * (frame.narrow ? 0.27 : 0.3), 30, 128);
  const middle = (spots[0].y + spots[1].y + spots[2].y) / 3;
  return { tall, reach: spots[0].r + tall * 0.24, feet: middle + tall * 0.7, r: spots[0].r };
}

const ring = (radius: number, count: number, cx = 0, cy = 0): Pt[] =>
  Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * TAU;
    return [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius] as Pt;
  });

const KING_HEADS = 8.05;
const ELDER_HEADS = 7;

/** Jupiter's king, turned to the right: crown, beard, a cloak over the long robe, the open hand raised to his star. */
function king(scale: number, weight: number): Figure {
  const hand = handFor(scale, weight);
  const { plate, s } = hand;
  cloth(hand, [[-0.7, -6.2], [-1.25, -5.2], [-1.5, -2.8], [-1.75, -0.12]], [[0.7, -6.2], [1.2, -5.2], [1.45, -2.8], [1.7, -0.12]], { folds: 9, seed: 21, hem: 0.12, dark: 0.3 });
  foot(hand, 0.46, 0, 1);
  foot(hand, -0.34, 0, 1);
  cloth(
    hand,
    [[-0.4, -6.35], [-0.94, -6.05], [-0.84, -5.1], [-0.68, -4.2], [-0.86, -3.2], [-0.9, -1.8], [-1.0, -0.26]],
    [[0.4, -6.35], [0.94, -6.05], [0.84, -5.1], [0.68, -4.2], [0.86, -3.2], [0.88, -1.8], [0.96, -0.26]],
    { folds: 7, seed: 8, start: [0.38, 0.5] },
  );
  belt(hand, [-0.7, -4.22], [0.7, -4.22]);
  /* the sceptre in the hand at his side */
  const rod = new Body([[-0.98 * s, -2.7 * s], [-1.12 * s, -5 * s], [-1.26 * s, -7.25 * s]], () => 0.075 * s, undefined, 12);
  plate.form(rod.outline(0, 1, 10), hand.weight * 0.8, hand.weight * 1.5, 'accent');
  plate.form(ring(0.17 * s, 10, -1.27 * s, -7.4 * s), hand.weight * 0.8, hand.weight * 1.5, 'accent');
  arm(hand, [[-0.76, -5.86], [-1.36, -4.8], [-1.06, -4.12]], { fist: true });
  /* the other hand shows the star */
  arm(hand, [[0.78, -5.86], [1.56, -5.3], [2.28, -6.2]]);
  head(hand, { x: 0.05, y: -6.3, look: 1, wear: 'crown', beard: true });
  return { plate, tall: KING_HEADS };
}

/** Saturn's old man, turned to the right: bald and bearded, the back bent, the sickle raised. */
function elder(scale: number, weight: number): Figure {
  const hand = handFor(scale, weight);
  const { plate, s } = hand;
  foot(hand, 0.52, 0, 1);
  foot(hand, -0.3, 0, 1);
  cloth(
    hand,
    [[-0.16, -5.42], [-0.94, -5.16], [-1.22, -4.2], [-1.0, -2.3], [-1.06, -0.22]],
    [[0.62, -5.26], [1.0, -4.7], [0.82, -3.4], [0.8, -1.8], [0.92, -0.22]],
    { folds: 7, seed: 5, hem: 0.08, start: [0.2, 0.5], dark: 0.18 },
  );
  stroke(hand, [[-1.08, -3.32], [-0.1, -3.08], [0.82, -3.3]], 1.3);
  /* the sickle: a short handle and the hooked blade */
  plate.cut([[1.7 * s, -4.62 * s], [1.98 * s, -5.8 * s]], () => hand.weight * 2.4);
  const blade = shape(hand, [
    [1.94, -5.7], [1.86, -6.3], [2.2, -6.86], [2.8, -6.96], [3.26, -6.6], [3.42, -6.02],
    [3.18, -6.44], [2.8, -6.66], [2.38, -6.58], [2.12, -6.24], [2.1, -5.72],
  ]);
  plate.form(blade, hand.weight * 0.8, hand.weight * 1.7);
  arm(hand, [[0.5, -4.95], [1.14, -4.22], [1.76, -4.9]], { fist: true });
  head(hand, { x: 0.44, y: -5.16, turn: 0.32, look: 1, wear: 'bald', beard: true });
  return { plate, tall: ELDER_HEADS };
}

/** One meeting struck as a medal: the two planets at their true distance on a ground of fine lines. */
function medal(r: number, weight: number, meeting: PlanetMeeting, scale: number): Plate {
  const plate = new Plate();
  const middle = (meeting.jupiterLat + meeting.saturnLat) / 2;
  const jupiter = -(meeting.jupiterLat - middle) * scale;
  const saturn = -(meeting.saturnLat - middle) * scale;
  const field = r * (r > 14 ? 0.8 : 0.84);
  plate.cover(ring(r, 40));
  plate.hatch(ring(field, 36), -0.62, Math.max(1.9, r * 0.1), weight * 0.55, {
    tone: (x, y) => 0.5 + (x * 0.55 + y * 0.6) / field,
    holes: [ring(r * 0.3, 14, 0, jupiter), ring(r * 0.24, 12, 0, saturn)],
  });
  plate.contour(ring(r, 48), weight * 0.9, weight * 2.3);
  plate.contour(ring(field, 40).reverse(), weight * 0.6, weight * 1.3);
  if (r > 14) {
    const pearls = Math.round((TAU * r * 0.9) / 4.6);
    for (let pearl = 0; pearl < pearls; pearl += 1) {
      const angle = ((pearl + 0.5) / pearls) * TAU;
      const [x, y] = [Math.cos(angle) * r * 0.9, Math.sin(angle) * r * 0.9];
      plate.cut([[x - 0.4, y], [x + 0.4, y]], () => Math.min(1.5, r * 0.055), 'shade');
    }
  }
  /* Jupiter above as a star with rays, Saturn below as a small disc */
  const long = Math.max(3, r * 0.24);
  for (let ray = 0; ray < 8; ray += 1) {
    const angle = (ray / 8) * TAU;
    const reach = ray % 2 ? long * 0.55 : long;
    plate.cut([[0, jupiter], [Math.cos(angle) * reach, jupiter + Math.sin(angle) * reach]], (t) => weight * (1.7 * (1 - t) + 0.3), 'accent');
  }
  plate.form(ring(Math.max(1.6, r * 0.1), 12, 0, saturn), weight * 0.8, weight * 1.5);
  return plate;
}

export interface Companions {
  company: Company;
  /** The scale of the chart for which the plates were cut. */
  scale: number;
  king: Figure;
  elder: Figure;
  medals: Plate[];
}

const LAG_DAYS = 6;

/** How far Jupiter stands east of Saturn, in degrees. */
const lead = (day: number): number => {
  const now = planetsOnDay(day);
  return now.jupiter[0] - now.saturn[0];
};

export function drawCompanions(ctx: CanvasRenderingContext2D, made: Companions, frame: Frame, state: SceneState, alpha: number): void {
  const { company } = made;
  const k = frame.scale / made.scale;
  const spots = meetingSpots(frame);
  spots.forEach((spot, index) => {
    const reached = state.day >= PLANET_MEETINGS[index].day - 0.5;
    put(ctx, made.medals[index], spot.x, spot.y, reached ? IVORY : QUIET, { scale: k, alpha });
  });
  const now = planetsOnDay(state.day);
  /* each stands on the outer side of his planet and turns round a few days after they have passed */
  const east = smooth(-0.12, 0.12, lead(Math.max(0, state.day - LAG_DAYS)));
  const middle = (spots[0].y + spots[1].y + spots[2].y) / 3;
  const feet = middle + company.tall * 0.7 * k;
  const reach = company.reach * k;
  const elderScale = ((company.tall * 0.9) / (ELDER_HEADS * BUILD)) * k;
  const kingScale = (company.tall / (KING_HEADS * BUILD)) * k;
  const saturnX = frame.px(now.saturn[0]);
  const jupiterX = frame.px(now.jupiter[0]);
  put(ctx, made.elder.plate, saturnX - reach, feet, IVORY, { scale: elderScale, alpha: alpha * (1 - east) });
  put(ctx, made.elder.plate, saturnX + reach, feet, IVORY, { scale: elderScale, mirror: true, alpha: alpha * east });
  put(ctx, made.king.plate, jupiterX + reach, feet, GILT, { scale: kingScale, mirror: true, alpha: alpha * (1 - east) });
  put(ctx, made.king.plate, jupiterX - reach, feet, GILT, { scale: kingScale, alpha: alpha * east });
}

drawCompanions.build = (frame: Frame): Companions => {
  const company = companyOf(frame);
  const weight = frame.weight;
  return {
    company,
    scale: frame.scale,
    king: king(company.tall / (KING_HEADS * BUILD), weight),
    elder: elder((company.tall * 0.9) / (ELDER_HEADS * BUILD), weight),
    medals: PLANET_MEETINGS.map((meeting) => medal(company.r, weight, meeting, frame.scale)),
  };
};
