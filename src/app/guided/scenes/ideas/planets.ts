/*
 * Sun, moon, Jupiter and Saturn wander along the ring, each at its own pace.
 * For two ideas they come to a certain place: Jupiter and Saturn meet over the
 * Fishes, and the sun stands in the Fishes.
 */

import { ease } from '../../sceneKit';
import { Plate, TAU, clamp, curve, ellipse } from '../aion/engrave';
import type { Palette, Pt } from '../aion/engrave';

type PlanetId = 'sun' | 'moon' | 'jupiter' | 'saturn';

/** Half the width of the paper on which a planet is drawn. */
const HALF = 18;

const disc = (r: number, x = 0, y = 0, count = 30): Pt[] => ellipse(x, y, r, r, 0, 0, TAU, count).slice(0, -1);

const DRAW: Record<PlanetId, (plate: Plate) => void> = {
  sun(plate) {
    plate.cover(disc(15));
    for (let ray = 0; ray < 16; ray += 1) {
      const angle = (ray / 16) * TAU;
      const [dx, dy] = [Math.sin(angle), -Math.cos(angle)];
      if (ray % 2) {
        plate.cut(curve([[dx * 7.4, dy * 7.4], [dx * 9.2 - dy * 0.9, dy * 9.2 + dx * 0.9], [dx * 11 + dy * 0.8, dy * 11 - dx * 0.8], [dx * 13, dy * 13]]), (t) => 1.3 * (1 - 0.7 * t));
      } else {
        plate.cut([[dx * 7.4, dy * 7.4], [dx * 14.6, dy * 14.6]], (t) => 2.6 * (1 - t) + 0.3);
      }
    }
    plate.form(disc(6.4), 0.9, 1.5);
    plate.hatch(disc(6.2), 0.8, 1.5, 0.7, { tone: (x, y) => clamp((x + y) / 8) });
  },
  moon(plate) {
    plate.cover(disc(12));
    const from = -2.1;
    const outer = Array.from({ length: 24 }, (_, index) => {
      const angle = from + (index / 23) * 4.2;
      return [Math.cos(angle) * 10, Math.sin(angle) * 10] as Pt;
    });
    const inner = Array.from({ length: 24 }, (_, index) => {
      const angle = 1.83 - (index / 23) * 3.66;
      return [Math.cos(angle) * 8.9 - 2.75, Math.sin(angle) * 8.9] as Pt;
    });
    plate.contour(disc(10), 0.5, 0.5, 'shade');
    plate.hatch(disc(9.8), 0.12, 1.9, 0.55, { tone: (x) => clamp((3 - x) / 8) });
    plate.form([...outer, ...inner], 0.9, 1.4);
    plate.hatch([...outer, ...inner], 0.9, 1.5, 0.7, { tone: (x, y) => clamp((x + y - 6) / 8) });
  },
  jupiter(plate) {
    plate.cover(disc(11.5));
    plate.form(disc(9.4), 0.9, 1.6);
    for (const [y, dark] of [[-4.6, 1], [-1.5, 1.8], [2.4, 1.8], [5.6, 1]] as const) {
      const half = Math.sqrt(9 ** 2 - y ** 2);
      for (let row = 0; row < dark * 2; row += 1) plate.cut(curve([[-half, y + row * 0.85], [0, y + 1 + row * 0.85], [half, y + row * 0.85]]), () => 0.75, 'shade');
    }
    plate.cut(ellipse(3.4, 0.9, 1.9, 1, 0, 0, TAU, 14), () => 0.8);
  },
  saturn(plate) {
    plate.cover(disc(9));
    const hoop = (rx: number, from: number, to: number): Pt[] => ellipse(0, 0, rx, rx * 0.3, -0.36, from, to, 30);
    for (const rx of [15.6, 13.6, 11.6]) plate.cut(hoop(rx, Math.PI, TAU), () => (rx > 15 ? 1.1 : 0.7), rx > 15 ? 'line' : 'shade');
    plate.form(disc(6.9), 0.9, 1.5);
    plate.hatch(disc(6.7), -0.36, 1.6, 0.7, { tone: (x, y) => clamp((x + y + 1) / 8) });
    const front = [...hoop(16.4, 0, Math.PI), ...hoop(10.6, 0, Math.PI).reverse()];
    plate.cover(front);
    for (const rx of [15.6, 13.6, 11.6]) plate.cut(hoop(rx, 0, Math.PI), () => (rx > 15 ? 1.2 : 0.7), rx > 15 ? 'line' : 'shade');
  },
};

const GRAY: Palette = { line: '#e6e0d3', shade: '#a39d91', accent: '#d4af37', accentShade: '#a98a2f', cover: '#000', gap: '#000' };
const GILT: Palette = { ...GRAY, line: '#d4af37', shade: '#b99530' };

/** Degrees from the top at the start, and degrees in a second. */
const COURSE: Record<PlanetId, readonly [number, number]> = { saturn: [207, 0.035], jupiter: [96, 0.07], sun: [332, 0.16], moon: [148, 0.42] };
const ORDER: readonly PlanetId[] = ['saturn', 'jupiter', 'sun', 'moon'];

/** Where they gather for an idea, in degrees from the top. */
const MEETINGS: Readonly<Record<string, Partial<Record<PlanetId, number>>>> = {
  'great-conjunction': { jupiter: -2.1, saturn: 2.1 },
  'spring-point': { sun: 0 },
};
const TRAVEL = 1700;

export interface Planets {
  /** Lays the ring anew round a middle, `reach` pixels wide. */
  lay(hub: number, reach: number): void;
  /** Sends the planets to the place they have for this idea, or lets them wander on. */
  meet(idea: string | null, still: boolean): void;
  /** Moves everything to where it belongs `now` and tells whether something is on its way to a meeting. */
  move(now: number): boolean;
}

export function planetsIn(sheet: HTMLElement, contextOf: (canvas: HTMLCanvasElement) => CanvasRenderingContext2D | null): Planets {
  let hub = 0;
  let reach = 1;
  let clock = 0;
  let last = 0;
  const bodies = ORDER.map((id) => {
    const canvas = document.createElement('canvas');
    canvas.className = 'ideas-scene__planet';
    canvas.setAttribute('aria-hidden', 'true');
    sheet.appendChild(canvas);
    return { id, canvas, gilt: false, from: 0, start: -TRAVEL, goal: null as number | null, angle: COURSE[id][0] };
  });
  const paint = ({ id, canvas, gilt }: (typeof bodies)[number]): void => {
    const pen = contextOf(canvas);
    if (!pen) return;
    const dense = clamp(window.devicePixelRatio || 1, 2, 3);
    canvas.width = HALF * 2 * dense;
    canvas.height = HALF * 2 * dense;
    pen.setTransform(dense, 0, 0, dense, HALF * dense, HALF * dense);
    const plate = new Plate();
    DRAW[id](plate);
    plate.draw(pen, gilt ? GILT : GRAY);
  };
  bodies.forEach(paint);
  const wander = (id: PlanetId): number => COURSE[id][0] + (COURSE[id][1] * clock) / 1000;

  return {
    lay(middle, size) {
      hub = middle;
      reach = size;
      this.move(last);
    },
    meet(idea, still) {
      const places = (idea && MEETINGS[idea]) || {};
      for (const body of bodies) {
        const place = places[body.id] ?? null;
        if ((place === null) === (body.goal === null) && place === body.goal) continue;
        body.from = body.angle;
        body.start = still ? last - TRAVEL : last;
        body.goal = place;
        if (body.gilt !== (place !== null)) {
          body.gilt = place !== null;
          paint(body);
        }
      }
      if (still) this.move(last);
    },
    move(now) {
      clock += clamp(now - last, 0, 200);
      last = now;
      let busy = false;
      for (const body of bodies) {
        const goal = body.goal ?? wander(body.id);
        const way = clamp((now - body.start) / TRAVEL);
        /* the shorter way round the ring */
        const turn = ((((goal - body.from) % 360) + 540) % 360) - 180;
        body.angle = way >= 1 ? goal : body.from + turn * ease(way);
        if (way < 1) busy = true;
        const angle = (body.angle / 360) * TAU;
        body.canvas.style.transform = `translate(${(hub + Math.sin(angle) * reach - HALF).toFixed(2)}px, ${(hub - Math.cos(angle) * reach - HALF).toFixed(2)}px)`;
      }
      return busy;
    },
  };
}
