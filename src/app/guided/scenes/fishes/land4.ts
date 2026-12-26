/*
 * The land of the fourth step: a terrace above the bay of Naples, and on it
 * the Farnese Atlas with the globe of the sky. He is the one thing in ivory;
 * the garden and the bay wait behind him in gray. His globe rises into the
 * sky, below the name of the second fish.
 */
import type { Box } from '../../sceneKit';
import { Body, Plate, lerp, profile, type Pt } from '../skyAndSea/engrave';
import { ATLAS_REACH, ATLAS_TALL, BASE_TALL, PEDESTAL_TALL, atlas, plinth } from './atlasStatue';
import type { Frame } from './chart';
import { IVORY, MIDDLE, QUIET } from './ink';
import { groundOf, type LandPlan } from './land';
import { baluster } from './land3';
import { boat, cypress, face, lines, masonry, paving, pine, rect, ridge, sea } from './landKit';

interface Stand {
  /** Pixels for one head of the statue. */
  q: number;
  cx: number;
  /** Where the statue stands: the top of its round base. */
  ground: number;
  pedestal: boolean;
}

function standOf(frame: Frame): Stand {
  const size = frame.labelSize();
  const pedestal = !frame.narrow;
  const below = BASE_TALL + (pedestal ? PEDESTAL_TALL : 0);
  const foot = frame.height - 2;
  /* the globe stays under the name of the second fish */
  const ceiling = frame.py(0) + (frame.narrow ? 2 * size + 18 : size + 18);
  const q = (foot - ceiling) / (ATLAS_TALL + below);
  return { q, cx: frame.width * (frame.narrow ? 0.5 : 0.52), ground: foot - below * q, pedestal };
}

/** A stone urn on its foot. */
function urn(plate: Plate, w: number, x: number, base: number, k: number): void {
  const block = rect(x - 20 * k, base - 14 * k, x + 20 * k, base);
  plate.cover(block);
  lines(plate, block, Math.PI / 2, 2.5, w * 0.5, { tone: (px) => 0.1 + 0.7 * ((px - x) / (20 * k)) });
  plate.contour(block, w * 0.8, w * 1.7);
  const body = new Body([[x, base - 14 * k], [x, base - 44 * k], [x, base - 74 * k]], profile([0.34, 0.2, 0.5, 0.92, 1, 0.86, 0.5, 0.62, 0.72].map((part) => part * 19 * k)), undefined, 30);
  const outline = body.outline(0, 1, 26);
  for (const side of [-1, 1]) {
    const grip: Pt[] = [[x + side * 17 * k, base - 50 * k], [x + side * 27 * k, base - 56 * k], [x + side * 25 * k, base - 66 * k], [x + side * 13 * k, base - 66 * k]];
    plate.cut(grip, () => w * (side > 0 ? 1.7 : 1.1));
  }
  plate.cover(outline);
  plate.round(body, 2.4, w * 0.55, { bulge: 0.5, lift: 0.05 });
  plate.contour(outline, w * 0.85, w * 1.8);
}

export const ATLAS_LAND: LandPlan = {
  risers(frame): Box[] {
    const { q, cx, ground } = standOf(frame);
    return [{ x0: cx - ATLAS_REACH * q, y0: ground - (ATLAS_TALL + 0.1) * q, x1: cx + (ATLAS_REACH + 0.2) * q, y1: frame.horizon }];
  },
  build(frame) {
    const g = groundOf(frame);
    const u = g.deep / 180;
    const w = g.w;
    const wide = g.width;
    const Y = (y: number): number => g.top + y * u;
    const stand = standOf(frame);
    const [far, water, ships, garden, floor, statue] = [new Plate(), new Plate(), new Plate(), new Plate(), new Plate(), new Plate()];

    /* back: the bay, the mountain with its two heads, a headland */
    sea(water, w, { x0: 0, x1: wide, top: Y(3), foot: Y(74) }, { seed: 17, last: g.narrow ? 5 : 7.5, long: g.narrow ? 0.6 : 1 });
    const mountain: Pt[] = [[wide * 0.5, Y(31)], [wide * 0.58, Y(27)], [wide * 0.67, Y(17)], [wide * 0.725, Y(9)], [wide * 0.75, Y(12)], [wide * 0.775, Y(8)], [wide * 0.83, Y(17)], [wide * 0.92, Y(26)], [wide + 2, Y(29)]];
    ridge(far, w, mountain, Y(35), { dark: 0.3, spurs: false, gap: 2.2, mist: 0 });
    const headland: Pt[] = [[-2, Y(22)], [wide * 0.1, Y(19)], [wide * 0.2, Y(23)], [wide * 0.3, Y(30)], [wide * 0.37, Y(34)]];
    ridge(far, w, headland, Y(36), { dark: 0.36, spurs: false, gap: 2.2, mist: 0 });
    boat(ships, w, wide * (g.narrow ? 0.24 : 0.27), Y(52), (g.narrow ? 44 : 36) * u, { mast: 0.6, way: 1 });
    if (!g.narrow) boat(ships, w, wide * 0.7, Y(47), 26 * u, { mast: 0.56, way: -1 });

    /* middle: pines and cypresses of the garden, and the rail of the terrace */
    const rail = Y(74);
    pine(garden, w, wide * (g.narrow ? 0.12 : 0.085), Y(104), (g.narrow ? 92 : 88) * u, (g.narrow ? 150 : 124) * u, 4);
    if (!g.narrow) {
      pine(garden, w, wide * 0.915, Y(104), 84 * u, 116 * u, 9);
      cypress(garden, w, wide * 0.215, Y(100), 66 * u, 16 * u, 3);
      cypress(garden, w, wide * 0.8, Y(100), 58 * u, 15 * u, 6);
      cypress(garden, w, wide * 0.255, Y(100), 48 * u, 13 * u, 8);
    } else {
      cypress(garden, w, wide * 0.86, Y(100), 62 * u, 17 * u, 6);
    }
    if (g.narrow) {
      masonry(garden, w, [-2, rail + 6 * u, wide + 2, Y(100)], { course: 9 * u, seed: 4, dark: 0.3 });
    } else {
      for (let x = 6 * u; x < wide; x += 11 * u) {
        /* a pier after every eighth post */
        if (Math.round(x / (11 * u)) % 9 === 4) face(garden, w, rect(x - 6 * u, rail + 4 * u, x + 6 * u, Y(96)), { dark: 0.35, gap: 2.3, angle: Math.PI / 2 });
        else baluster(garden, w, x, rail + 4 * u, Y(95), 9 * u);
      }
      face(garden, w, rect(-2, Y(94), wide + 2, Y(100)), { dark: 0.6, gap: 2.1 });
    }
    face(garden, w, rect(-2, rail, wide + 2, rail + 5.5 * u), { dark: 0.25, gap: 2.2 });

    /* front: the paved terrace */
    const ground = rect(-2, Y(100), wide + 2, g.height + 2);
    paving(floor, w, ground, { x0: -2, x1: wide + 2, top: Y(100), foot: g.height + 2 }, { vanish: [stand.cx, Y(-70)], rows: g.narrow ? 3 : 4, every: (g.narrow ? 74 : 60) * u, dark: 0.26 });
    if (!g.narrow) {
      urn(floor, w, wide * 0.175, Y(158), u * 1.05);
      urn(floor, w, wide * 0.845, Y(158), u * 1.05);
    }
    /* the shadow the statue throws to the right */
    const [sx, sy] = [stand.cx + 3.6 * stand.q, stand.ground + (stand.pedestal ? (BASE_TALL + PEDESTAL_TALL) * stand.q - 7 * u : 0.2 * stand.q)];
    lines(floor, [[sx - 0.6 * stand.q, sy - 5 * u], [sx + 4.6 * stand.q, sy - 5 * u], [sx + 3.8 * stand.q, sy + 9 * u], [sx - 0.6 * stand.q, sy + 9 * u]], 0, 2.1, w * 0.55, { tone: (x) => 0.9 - 0.8 * ((x - sx) / (4.6 * stand.q)) });

    statue.add(plinth(stand.q, w, stand.pedestal), stand.cx, stand.ground);
    statue.add(atlas(stand.q, w * lerp(0.82, 1, Math.min(1, stand.q / 28)), stand.q > 19), stand.cx, stand.ground);

    return {
      print(ctx) {
        water.draw(ctx, QUIET);
        far.draw(ctx, QUIET);
        ships.draw(ctx, QUIET);
        garden.draw(ctx, MIDDLE);
        floor.draw(ctx, MIDDLE);
        statue.draw(ctx, IVORY);
      },
    };
  },
};
