/* The events of the strip, and where each year lies on it. */

import data from '../../../../data/aion-core/timeline.json';

export interface TimelineEvent {
  id: string;
  year: number;
  /** The date in words. */
  date: string;
  title: string;
  what: string;
  why: string;
  chapter: string | number;
  step: number;
  paragraphs: number[];
  /** The history of the age, or the life of Jung. */
  line: 'age' | 'jung';
  weight: number;
  /** The event itself rests on general knowledge, not on the book. */
  general: boolean;
}

export const EVENTS: readonly TimelineEvent[] = [...(data.events as TimelineEvent[])].sort((a, b) => a.year - b.year);

/** From this year on the years lie ten times wider apart. */
export const JOINT = 1875;
/** One field of the scale: ten years before the joint, one year after it. */
export const FIELD = 50;
const NARROW = FIELD / 10;

/** No year 0 lies between 1 B.C. and A.D. 1. */
const counted = (year: number): number => (year < 0 ? year + 1 : year);
const START = counted(EVENTS[0].year);
const BEND = (JOINT - START) * NARROW;

/** Place of a year on the strip, in units from the first event. */
export const xOf = (year: number): number => {
  const y = counted(year);
  return y <= JOINT ? (y - START) * NARROW : BEND + (y - JOINT) * FIELD;
};

/** The year that lies at a place, as a running number; 0 stands for 1 B.C. */
export const yearAt = (x: number): number => (x <= BEND ? START + x / NARROW : JOINT + (x - BEND) / FIELD);

export const PLACES: readonly number[] = EVENTS.map((event) => xOf(event.year));
export const LAST = PLACES[PLACES.length - 1];

export const nearestEvent = (x: number): number => PLACES.reduce((best, place, index) => (Math.abs(place - x) < Math.abs(PLACES[best] - x) ? index : best), 0);

/** A year in words, from its running number. */
export const yearName = (running: number): string => {
  const year = Math.round(running);
  if (year <= 0) return `${1 - year} B.C.`;
  return year < 1000 ? `A.D. ${year}` : String(year);
};

/** The overview gives the years after the joint a little more room, too. */
const LATE = 3;
const LAST_YEAR = EVENTS[EVENTS.length - 1].year;
const SPAN = JOINT - START + (LAST_YEAR - JOINT) * LATE;
export const shareOf = (running: number): number => (Math.min(running, JOINT) - START + Math.max(0, running - JOINT) * LATE) / SPAN;
export const yearOfShare = (share: number): number => {
  const years = START + share * SPAN;
  return years <= JOINT ? years : JOINT + (years - JOINT) / LATE;
};

const ordinal = (n: number): string => {
  const rest = n % 100;
  return `${n}${rest > 10 && rest < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;
};
export const centuryOf = (year: number): string => (year < 0 ? `${ordinal(Math.ceil(-year / 100))} century B.C.` : `${ordinal(Math.ceil(year / 100))} century`);

export interface Century {
  name: string;
  events: { event: TimelineEvent; index: number }[];
}

export const CENTURIES: readonly Century[] = EVENTS.reduce<Century[]>((all, event, index) => {
  const name = centuryOf(event.year);
  if (all[all.length - 1]?.name !== name) all.push({ name, events: [] });
  all[all.length - 1].events.push({ event, index });
  return all;
}, []);
