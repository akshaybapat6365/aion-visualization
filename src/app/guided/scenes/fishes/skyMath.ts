import {
  PLANET_TRACK,
  PLANET_TRACK_FIRST_JD,
  PLANET_TRACK_STEP_DAYS,
  PRECESSION,
  PRECESSION_FIRST_YEAR,
  PRECESSION_STEP_YEARS,
} from './skyData';

const DEG = Math.PI / 180;

export const FIRST_YEAR = -199;
export const LAST_YEAR = 2700;
export const LAST_DAY = (PLANET_TRACK.length - 1) * PLANET_TRACK_STEP_DAYS;

export interface SpringPoint {
  lon: number;
  lat: number;
  pole: readonly [number, number, number];
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Spring point and pole of the equator for a year, in the chart's coordinates. */
export function springPoint(year: number): SpringPoint {
  const last = PRECESSION.length - 1;
  const position = Math.min(last, Math.max(0, (year - PRECESSION_FIRST_YEAR) / PRECESSION_STEP_YEARS));
  const index = Math.min(last - 1, Math.floor(position));
  const t = position - index;
  const a = PRECESSION[index];
  const b = PRECESSION[index + 1];
  return {
    lon: lerp(a[0], b[0], t),
    lat: lerp(a[1], b[1], t),
    pole: [lerp(a[2], b[2], t), lerp(a[3], b[3], t), lerp(a[4], b[4], t)],
  };
}

/** Year in which the spring point stood at a longitude of the chart. */
export function yearAtLongitude(lon: number): number {
  const last = PRECESSION.length - 1;
  if (lon >= PRECESSION[0][0]) return PRECESSION_FIRST_YEAR;
  if (lon <= PRECESSION[last][0]) return PRECESSION_FIRST_YEAR + last * PRECESSION_STEP_YEARS;
  for (let index = 0; index < last; index += 1) {
    const east = PRECESSION[index][0];
    const west = PRECESSION[index + 1][0];
    if (lon <= east && lon >= west) {
      const t = (east - lon) / (east - west);
      return PRECESSION_FIRST_YEAR + (index + t) * PRECESSION_STEP_YEARS;
    }
  }
  return PRECESSION_FIRST_YEAR;
}

/** Latitude of the equator of a year at a longitude of the chart. */
export function equatorLatitude(pole: readonly [number, number, number], lon: number): number {
  const along = pole[0] * Math.cos(lon * DEG) + pole[1] * Math.sin(lon * DEG);
  return Math.atan(-along / pole[2]) / DEG;
}

export function clampYear(year: number): number {
  return Math.min(LAST_YEAR, Math.max(FIRST_YEAR, Math.round(year)));
}

/** Years are counted as astronomers count them: 0 is 1 BC. */
export function formatYear(year: number): string {
  const rounded = Math.round(year);
  return rounded <= 0 ? `${1 - rounded} BC` : `AD ${rounded}`;
}

export function regionOfSpringPoint(year: number): string {
  if (year < -111) return 'the Ram, at its end';
  if (year < 315) return 'the first fish';
  if (year < 1500) return 'the cord between the fishes';
  if (year < 2595) return 'the second fish';
  return 'the Water Carrier';
}

export interface PlanetPositions {
  jupiter: readonly [number, number];
  saturn: readonly [number, number];
  separation: number;
}

/** Jupiter and Saturn on a day counted from February 1 of 7 BC. */
export function planetsOnDay(day: number): PlanetPositions {
  const last = PLANET_TRACK.length - 1;
  const position = Math.min(last, Math.max(0, day / PLANET_TRACK_STEP_DAYS));
  const index = Math.min(last - 1, Math.floor(position));
  const t = position - index;
  const a = PLANET_TRACK[index];
  const b = PLANET_TRACK[index + 1];
  return {
    jupiter: [lerp(a[0], b[0], t), lerp(a[1], b[1], t)],
    saturn: [lerp(a[2], b[2], t), lerp(a[3], b[3], t)],
    separation: lerp(a[4], b[4], t),
  };
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** Date in the Julian calendar for a day counted from February 1 of 7 BC. */
export function dateOnDay(day: number): string {
  const z = Math.floor(PLANET_TRACK_FIRST_JD + day + 0.5);
  const b = z + 1524;
  const c = Math.floor((b - 122.1) / 365.25);
  const d = Math.floor(365.25 * c);
  const e = Math.floor((b - d) / 30.6001);
  const dayOfMonth = b - d - Math.floor(30.6001 * e);
  const month = e < 14 ? e - 1 : e - 13;
  const year = month > 2 ? c - 4716 : c - 4715;
  return `${MONTHS[month - 1]} ${dayOfMonth}, ${formatYear(year)}`;
}
