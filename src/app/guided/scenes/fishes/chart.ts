import { PLANET_MEETINGS, FISHES_STARS } from './skyData';
import type { StarRow } from './skyData';
import { equatorLatitude, springPoint } from './skyMath';

export const DEG = Math.PI / 180;

export const STEP_COUNT = 6;
export const PLANET_STEP = 2;
export const LATE_STEP = 5;
export const TWEEN_MS = 900;

/** Sky box of a view: east edge, west edge, south edge, north edge, in degrees. */
export type View = readonly [east: number, west: number, south: number, north: number];

export const WHOLE_SKY: View = [38, -24, -10.5, 24.5];
export const PLANET_SKY: View = [31, 10.4, -6.3, 3];
/** The close view of the second fish reaches far enough west to hold the whole Water Carrier. */
export const LATE_SKY: View = [14, -39, -10.5, 16];

export const STEP_VIEWS: readonly View[] = [WHOLE_SKY, WHOLE_SKY, PLANET_SKY, WHOLE_SKY, WHOLE_SKY, LATE_SKY];
export const STEP_YEARS: readonly number[] = [1, 1, -6, 1, 1100, 1500];
export const FIRST_MEETING_DAY = PLANET_MEETINGS[0].day;

export interface Fish {
  lon: number;
  lat: number;
  /** Direction of the head, counted from west towards north, in degrees. */
  angle: number;
  length: number;
  halfWidth: number;
}

export const FIRST_FISH: Fish = { lon: 26.2, lat: 16.9, angle: 114.4, length: 14.2, halfWidth: 3.5 };
export const SECOND_FISH: Fish = { lon: -4.9, lat: 6.4, angle: 15.9, length: 16.2, halfWidth: 3.7 };

export const NORTH_CORD = ['alpha', 'omicron', 'pi', 'eta', 'rho'];
export const WEST_CORD = ['alpha', 'xi', 'nu', 'mu', 'zeta', 'epsilon', 'delta'];

/** Points on the outline of a fish (along its length, across its width) that names keep clear of. */
export const FISH_RIM: readonly (readonly [number, number])[] = [
  [0.5, 0],
  [0.36, 0.72],
  [0.36, -0.72],
  [0.18, 0.98],
  [0.18, -0.98],
  [0, 0.94],
  [0, -0.94],
  [-0.16, 0.6],
  [-0.16, -0.6],
  [-0.3, 0],
  [-0.4, 0.41],
  [-0.4, -0.41],
  [-0.5, 0.82],
  [-0.5, -0.82],
  [-0.465, 0.41],
  [-0.465, -0.41],
  [-0.43, 0],
];
export const CORD_STARS = new Set<string>([...NORTH_CORD, ...WEST_CORD]);
export const STAR_BY_ID = new Map<string, StarRow>();
for (const star of FISHES_STARS) {
  if (star[0] && !STAR_BY_ID.has(star[0])) STAR_BY_ID.set(star[0], star);
}

export function fishPoint(fish: Fish, along: number, across: number): [number, number] {
  const cos = Math.cos(fish.angle * DEG);
  const sin = Math.sin(fish.angle * DEG);
  return [fish.lon - (along * cos - across * sin), fish.lat + along * sin + across * cos];
}

/** True when a point of the sky lies on the body or the tail of a fish. */
export function onFish(lon: number, lat: number, pad = 0.5): boolean {
  for (const fish of [FIRST_FISH, SECOND_FISH]) {
    const cos = Math.cos(fish.angle * DEG);
    const sin = Math.sin(fish.angle * DEG);
    const dLon = fish.lon - lon;
    const dLat = lat - fish.lat;
    const along = dLon * cos + dLat * sin;
    const across = dLat * cos - dLon * sin;
    if (Math.abs(along) <= fish.length / 2 + pad && Math.abs(across) <= fish.halfWidth + pad) return true;
  }
  return false;
}

export function cordPoints(ids: readonly string[], fish: Fish): [number, number][] {
  const points: [number, number][] = [];
  for (const id of ids) {
    const star = STAR_BY_ID.get(id);
    if (star) points.push([star[1], star[2]]);
  }
  points.push(fishPoint(fish, -0.43 * fish.length, 0));
  return points;
}

/** Distance along the line of the first fish at which it meets the equator of AD 1. */
export function footOfFirstFish(): number {
  const pole = springPoint(1).pole;
  let low = -25;
  let high = 0;
  for (let round = 0; round < 32; round += 1) {
    const middle = (low + high) / 2;
    const point = fishPoint(FIRST_FISH, middle, 0);
    if (point[1] - equatorLatitude(pole, point[0]) > 0) high = middle;
    else low = middle;
  }
  return (low + high) / 2;
}

export const FIRST_FISH_FOOT = footOfFirstFish();
export const NORTH_CORD_POINTS = cordPoints(NORTH_CORD, FIRST_FISH);
export const WEST_CORD_POINTS = cordPoints(WEST_CORD, SECOND_FISH);
export const KNOT = STAR_BY_ID.get('alpha') ?? (['alpha', 29.379, -9.061, 4.33, -111] as StarRow);

export interface SceneState {
  view: [number, number, number, number];
  year: number;
  day: number;
  mix: number[];
}

/** The share of the panel's height that the sky takes; the land lies below it. */
export const SKY_SHARE = 0.7;

/**
 * The frame of the picture: its size, the line where the land begins and the
 * straight map from degrees on the sky to pixels.
 */
export class Frame {
  width = 640;
  height = 400;
  narrow = false;
  scale = 10;
  originX = 0;
  originY = 0;
  /** Where the land begins, in pixels from the top. */
  horizon = 280;

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.narrow = width < 560;
    this.horizon = Math.round(height * SKY_SHARE);
  }

  /** Lays a view of the sky into the room above the land. */
  fit(view: readonly number[]): void {
    const [east, west, south, north] = view;
    const padX = this.narrow ? 8 : 16;
    const padY = this.narrow ? 8 : 14;
    const room = this.horizon - 2 * padY;
    this.scale = Math.min((this.width - 2 * padX) / (east - west), room / (north - south));
    this.originX = this.width / 2 + ((east + west) / 2) * this.scale;
    this.originY = padY + room / 2 + ((north + south) / 2) * this.scale;
  }

  px = (lon: number): number => this.originX - lon * this.scale;
  py = (lat: number): number => this.originY - lat * this.scale;
  lonAt = (x: number): number => (this.originX - x) / this.scale;
  latAt = (y: number): number => (this.originY - y) / this.scale;

  /** Line weight of the engraving: lighter on a small panel. */
  get weight(): number {
    return this.narrow ? 0.72 : this.width < 760 ? 0.9 : 1.05;
  }

  /** Radius of a star of the given magnitude, in pixels. */
  starRadius(magnitude: number): number {
    const zoom = Math.min(1.7, Math.max(0.95, 0.72 + this.scale / 26));
    return Math.max(1.05, (6.7 - magnitude) * 0.78) * zoom;
  }

  labelSize(): number {
    return this.narrow ? 13 : this.width < 760 ? 14 : 16;
  }

  rightEdge(): number {
    return this.width - (this.narrow ? 6 : 14);
  }

  /** A copy that keeps its own fit, for a sheet that is drawn once and then moved. */
  copy(): Frame {
    const twin = new Frame();
    twin.resize(this.width, this.height);
    twin.scale = this.scale;
    twin.originX = this.originX;
    twin.originY = this.originY;
    return twin;
  }
}
