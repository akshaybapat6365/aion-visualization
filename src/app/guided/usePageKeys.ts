import { useEffect } from 'react';

/** The part of the free window by which one press moves the text. */
const SHARE = 0.9;
/** How long a smooth scroll takes at most, in milliseconds. */
const ON_THE_WAY = 700;

/** What uses the page keys itself while it has the focus: a field, a slider, an open menu. */
const FIELDS = 'input, select, textarea, nav';
/** The space bar also presses a button and opens a line that folds out. */
const PRESSED = `${FIELDS}, button, summary`;

/** Up or down for a key that turns the page, and 0 for every other key. */
function wayOf(event: KeyboardEvent): -1 | 0 | 1 {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return 0;
  const held = event.target instanceof Element ? event.target : null;
  if (event.key === ' ') return held?.closest(PRESSED) ? 0 : event.shiftKey ? -1 : 1;
  if (event.shiftKey || held?.closest(FIELDS)) return 0;
  return event.key === 'PageDown' ? 1 : event.key === 'PageUp' ? -1 : 0;
}

/**
 * Page Down, Page Up and the space bar move the text by the part of the window that a
 * picture above it leaves free. Without such a picture they stay with the browser.
 */
export function usePageKeys(edgeAbove: (settled: boolean) => number | null, reducedMotion: boolean): void {
  useEffect(() => {
    /* Quick presses count from the place to which the page is still on its way. */
    let goal = { top: 0, until: 0 };
    const onKeyDown = (event: KeyboardEvent): void => {
      const way = wayOf(event);
      if (!way) return;
      /* At the end of the text the picture leaves the window and gives its room back. */
      const covered = Math.min(edgeAbove(false) ?? 0, edgeAbove(true) ?? 0);
      if (covered <= 0) return;
      event.preventDefault();
      const now = performance.now();
      const from = now < goal.until ? goal.top : window.scrollY;
      const top = Math.max(0, from + way * SHARE * (window.innerHeight - covered));
      goal = { top, until: now + ON_THE_WAY };
      window.scrollTo({ top, left: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [edgeAbove, reducedMotion]);
}
