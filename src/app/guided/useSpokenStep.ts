import { useEffect, useRef, useState } from 'react';

import { formatParagraphs } from '../data/chapterContent';
import type { ChapterStep } from '../data/chapterContent';

/** How long the page must rest before a step is spoken, in milliseconds. */
const REST = 500;

/** "Step 2 of 6. Seeing it takes moral effort. Paragraph 14." */
export function stepSentence(steps: readonly ChapterStep[], index: number): string {
  const { heading, paragraphs } = steps[index];
  const numbers = formatParagraphs(paragraphs).replaceAll('¶', '');
  const end = /[.?!]$/.test(heading) ? '' : '.';
  return `Step ${index + 1} of ${steps.length}. ${heading}${end} ${/\D/.test(numbers) ? 'Paragraphs' : 'Paragraph'} ${numbers}.`;
}

/**
 * What a screen reader hears of the steps: the one at which the visitor has come to rest,
 * not those that only pass by. The place where the page opens is not spoken. The place is
 * null until it has been measured, and -1 above the first step.
 */
export function useSpokenStep(steps: readonly ChapterStep[] | undefined, place: number | null): string {
  const [spoken, setSpoken] = useState('');
  const known = useRef<number | null>(null);

  useEffect(() => {
    if (!steps || place === null || known.current === null) {
      known.current = place;
      setSpoken('');
      return undefined;
    }
    if (place === known.current) return undefined;
    let timer = 0;
    const say = () => {
      window.removeEventListener('scroll', wait);
      known.current = place;
      setSpoken(place < 0 ? '' : stepSentence(steps, place));
    };
    const wait = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(say, REST);
    };
    wait();
    window.addEventListener('scroll', wait, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('scroll', wait);
    };
  }, [steps, place]);

  return spoken;
}
