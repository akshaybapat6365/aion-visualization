import { describe, expect, test } from 'vitest';

import { FISHES_STARS, PLANET_MEETINGS } from '../../src/app/guided/scenes/fishes/skyData';
import {
  dateOnDay,
  equatorLatitude,
  formatYear,
  planetsOnDay,
  regionOfSpringPoint,
  springPoint,
  yearAtLongitude,
} from '../../src/app/guided/scenes/fishes/skyMath';

describe('the sky of chapter 6', () => {
  test('puts the spring point of the year 2000 at the zero of the chart', () => {
    expect(Math.abs(springPoint(2000).lon)).toBeLessThan(0.05);
    expect(Math.abs(springPoint(2000).lat)).toBeLessThan(0.05);
  });

  test('moves the spring point west by one degree in about 72 years', () => {
    const atBirth = springPoint(1).lon;
    const today = springPoint(2000).lon;
    expect(atBirth).toBeGreaterThan(27.6);
    expect(atBirth).toBeLessThan(28);
    const yearsPerDegree = 1999 / (atBirth - today);
    expect(yearsPerDegree).toBeGreaterThan(71);
    expect(yearsPerDegree).toBeLessThan(72.5);
    let previous = springPoint(-199).lon;
    for (let year = -100; year <= 2700; year += 100) {
      const lon = springPoint(year).lon;
      expect(lon, String(year)).toBeLessThan(previous);
      previous = lon;
    }
  });

  test('finds the year again from the place of the spring point', () => {
    for (const year of [-111, 1, 529, 1100, 1500, 1997, 2154, 2595]) {
      expect(Math.abs(yearAtLongitude(springPoint(year).lon) - year), String(year)).toBeLessThan(0.5);
    }
  });

  test('keeps the spring point on the equator of its own year', () => {
    for (const year of [-6, 1, 1100, 1500, 2026]) {
      const point = springPoint(year);
      expect(Math.abs(equatorLatitude(point.pole, point.lon) - point.lat), String(year)).toBeLessThan(0.05);
    }
  });

  test('names the part of the sky in which the spring point stands', () => {
    expect(regionOfSpringPoint(-150)).toBe('the Ram, at its end');
    expect(regionOfSpringPoint(1)).toBe('the first fish');
    expect(regionOfSpringPoint(1100)).toBe('the cord between the fishes');
    expect(regionOfSpringPoint(1500)).toBe('the second fish');
    expect(regionOfSpringPoint(2026)).toBe('the second fish');
    expect(regionOfSpringPoint(2600)).toBe('the Water Carrier');
  });

  test('counts years as astronomers do and names them as historians do', () => {
    expect(formatYear(-6)).toBe('7 BC');
    expect(formatYear(0)).toBe('1 BC');
    expect(formatYear(1)).toBe('AD 1');
    expect(dateOnDay(0)).toBe('February 1, 7 BC');
  });

  test('lets Jupiter and Saturn meet three times in the Fishes in 7 BC, about one degree apart', () => {
    expect(PLANET_MEETINGS).toHaveLength(3);
    const dates = PLANET_MEETINGS.map((meeting) => dateOnDay(meeting.day));
    expect(dates).toEqual(['May 29, 7 BC', 'October 1, 7 BC', 'December 5, 7 BC']);
    for (const meeting of PLANET_MEETINGS) {
      expect(meeting.separation).toBeGreaterThan(0.9);
      expect(meeting.separation).toBeLessThan(1.1);
      const positions = planetsOnDay(meeting.day);
      expect(Math.abs(positions.separation - meeting.separation)).toBeLessThan(0.05);
      expect(Math.abs(positions.jupiter[0] - positions.saturn[0])).toBeLessThan(0.15);
      /* Both planets stand between the two fishes, east of the spring point of 2000. */
      expect(positions.jupiter[0]).toBeGreaterThan(12);
      expect(positions.jupiter[0]).toBeLessThan(20);
    }
  });

  test('dates every star of the Fishes by the year in which the spring point passes it', () => {
    const dated = FISHES_STARS.filter((star) => star[4] !== null);
    expect(dated.length).toBeGreaterThan(10);
    for (const [id, lon, , , year] of dated) {
      if (year === null) continue;
      /* The stored year is measured on the path of the Sun of its own date, so it may differ by a few years. */
      if (year > -650 && year < 2950) {
        expect(Math.abs(yearAtLongitude(lon) - year), id).toBeLessThan(10);
      }
    }
  });
});
