/* The neighbours of the Fishes on the Sun's path: the Ram before them, the Water Carrier after them. */

import { Body, Plate, curve, ellipse, lerp, profile } from '../skyAndSea/engrave';
import type { Pt } from '../skyAndSea/engrave';
import { ram } from '../skyAndSea/flock';
import { arm, belt, cloth, head, leg } from '../skyAndSea/people';
import type { Hand } from '../skyAndSea/people';
import type { Frame } from './chart';

/** The Ram lies with its head on its three bright stars and looks back toward the Fishes. */
export function skyRam(frame: Frame): Plate {
  const size = 10.83 * frame.scale;
  const beast = ram({ size, weight: frame.weight * 0.8, curl: Math.max(3.4, size * 0.058), pose: 'walk', seed: 3 });
  return new Plate().add(beast, frame.px(42.6), frame.py(-3.6), -1, 1);
}

/** Degrees of sky for one head of the Water Carrier. */
const HEAD = 3.6;
const HOME: Pt = [-29.5, -8.2];

/** Points along the body of the Water Carrier, in degrees: names keep off them where they can. */
export const CARRIER_MARKS: readonly Pt[] = [
  [-29.6, 12.6], [-29.6, 9.4], [-29.6, 7.4], [-28.2, 8.4], [-31.2, 8.4], [-29.5, 5.4], [-28, 3.4], [-31, 3.4], [-29.5, 1.6],
  [-26.2, 0.9], [-24.6, -0.6], [-23.2, -2.2], [-22.6, -4.4], [-22, -6.6], [-32.2, 0.4], [-33.6, -2.2], [-35.4, -4.4], [-37, -5.6],
  [-34.4, 8.8], [-36.4, 8.4], [-38.4, 10.2], [-25.6, 8.2], [-24, 7.2], [-23.6, 10.4], [-21.8, 9.2],
];

/** The course of the water through its stars, from the mouth of the jar down to the horizon. */
export const STREAM: readonly Pt[] = [
  [-19.75, 7.9], [-20.5, 4.2], [-18.5, -0.3], [-15.6, -1.5], [-12.9, -1.1], [-12.6, -2.9], [-13.3, -4.4], [-14.7, -8.3], [-14.4, -10.2], [-11.2, -12.4], [-10.4, -15.2],
];

function stream(frame: Frame): Plate {
  const plate = new Plate();
  const weight = frame.weight * 0.8;
  const s = frame.scale;
  const course = STREAM.map(([lon, lat]) => [frame.px(lon), frame.py(lat)] as Pt);
  const body = new Body(course, profile([0.3, 0.5, 0.66, 0.78, 0.9, 1.0, 1.12, 1.26, 1.45].map((w) => w * s)), undefined, 120);
  const strands = s < 7.5 ? 4 : 7;
  for (let strand = 0; strand < strands; strand += 1) {
    const home = lerp(-0.9, 0.9, strand / (strands - 1));
    const waves = 9 + ((strand * 5) % 7);
    const phase = strand * 2.4;
    plate.broken(170, (t) => {
      const sway = 0.3 * Math.sin(t * waves * Math.PI + phase) + 0.12 * Math.sin(t * 31 + phase * 2);
      const rest = Math.sin(t * (17 + strand * 3) + phase) + 0.8 * Math.sin(t * 43 + strand);
      return [body.at(t, Math.max(-1.1, Math.min(1.1, home * (0.55 + 0.45 * t) + sway))), rest > 0.9 ? -1 : 0.3 + 0.35 * Math.abs(Math.sin(t * 9 + phase))];
    }, weight * 1.45, strand % 3 === 1 ? 'shade' : 'line');
  }
  /* drops that leave the stream where it turns */
  if (s >= 7.5) {
    for (const [u, v] of [[0.1, 1.5], [0.24, -1.6], [0.36, 1.5], [0.5, -1.5], [0.6, 1.6], [0.74, -1.5], [0.86, 1.5]] as Pt[]) {
      const [x, y] = body.at(u, v);
      plate.cut(ellipse(x, y, 0.1 * s, 0.16 * s, 0.3, 0, Math.PI * 2, 10), weight * 0.8, 'shade');
    }
  }
  return plate;
}

/** The jar: a two handled water jar held mouth down, on its four stars. */
function jar(frame: Frame): Plate {
  const plate = new Plate();
  const weight = frame.weight * 0.85;
  const s = frame.scale;
  const base: Pt = [frame.px(-24.7), frame.py(11.5)];
  const mouth: Pt = [frame.px(-19.7), frame.py(8.05)];
  const axis: Pt[] = [base, [lerp(base[0], mouth[0], 0.5), lerp(base[1], mouth[1], 0.5) - 0.12 * s], mouth];
  const body = new Body(axis, profile([0.5, 0.42, 0.9, 1.42, 1.62, 1.55, 1.18, 0.66, 0.5, 0.52, 0.78].map((w) => w * s)), undefined, 60);
  const outline = body.outline(0, 1, 56);
  plate.cover(outline);
  plate.round(body, Math.max(2.1, 0.24 * s), weight * 0.66, { from: 0.1, to: 0.93, bulge: 0.55, tone: (u, v) => body.shade(u, v) + 0.1 });
  plate.contour(outline, weight * 0.9, weight * 2);
  /* foot ring, shoulder band and lip */
  for (const u of [0.07, 0.3, 0.34, 0.68, 0.93]) plate.cut([-1, -0.6, -0.2, 0.2, 0.6, 1].map((v) => body.at(u + 0.025 * (1 - v * v), v)), weight * 1.05);
  /* handles from the shoulder to the neck */
  for (const side of [-1, 1]) {
    const grip = curve([body.at(0.6, side), body.at(0.66, side * 1.9), body.at(0.8, side * 2.6), body.at(0.86, side * 1.3)], false, 8);
    plate.cut(grip, weight * 2.2);
  }
  return plate;
}

/**
 * The Water Carrier: a youth in a short tunic who strides toward the Fishes
 * and pours his jar. His right shoulder, his hip and his right foot lie on
 * their stars, the jar on its four, and the water runs down its own long row.
 */
export function waterCarrier(frame: Frame): Plate {
  const s = HEAD * frame.scale;
  const figure = new Plate();
  const hand: Hand = { plate: figure, s, weight: frame.weight * 0.82 };
  const at = (lon: number, lat: number): Pt => [(HOME[0] - lon) / HEAD, (HOME[1] - lat) / HEAD];
  arm(hand, [at(-33.0, 9.4), at(-36.3, 8.1), at(-38.6, 10.4)], { bare: true, wide: 1.25 });
  leg(hand, [at(-31.2, 2.0), at(-33.8, -3.2), at(-37.2, -5.6)], 1);
  leg(hand, [at(-27.2, 2.2), at(-23.2, -1.9), at(-21.9, -6.9)], -1);
  cloth(
    hand,
    [at(-29.2, 11.0), at(-27.0, 9.9), at(-27.2, 7.6), at(-27.6, 4.9), at(-26.2, 2.2), at(-24.4, -0.5)],
    [at(-30.6, 11.0), at(-32.9, 9.5), at(-32.4, 7.2), at(-31.5, 4.7), at(-32.5, 1.8), at(-34.0, -0.9)],
    { folds: 5, seed: 5, hem: 0.1, start: [0.3, 0.56], dark: 0.16 },
  );
  belt(hand, at(-27.6, 4.95), at(-31.5, 4.7));
  /* the head is cut small and set on enlarged, so that the face stays without features */
  const face = new Plate();
  const grown = s / 12.5;
  head({ plate: face, s: 12.5, weight: hand.weight / Math.sqrt(Math.max(0.4, grown)) }, { x: 0, y: 0, look: -1, wear: 'hair', turn: -0.2 });
  figure.add(face, at(-29.6, 10.8)[0] * s, at(-29.6, 10.8)[1] * s, grown);
  const plate = new Plate();
  plate.add(stream(frame));
  plate.add(figure, frame.px(HOME[0]), frame.py(HOME[1]));
  plate.add(jar(frame));
  const front = new Plate();
  arm({ plate: front, s, weight: frame.weight * 0.82 }, [at(-26.9, 9.7), at(-24.6, 6.7), at(-22.3, 7.6)], { bare: true, wide: 1.25, turn: -0.5 });
  plate.add(front, frame.px(HOME[0]), frame.py(HOME[1]));
  return plate;
}
