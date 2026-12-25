import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigationType } from 'react-router';

import StepLink from '../components/StepLink';
import { getChapterById } from '../data/aionData';
import { formatParagraphs, getChapterContent } from '../data/chapterContent';
import { CENTURIES, EVENTS } from '../guided/scenes/timeline/years';
import type { TimelineEvent } from '../guided/scenes/timeline/years';
import type { GuidedSceneHandle } from '../guided/types';

import '../components/book.css';
import './TimelinePage.css';

function useReducedMotion(): boolean {
  const query = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const [reduced, setReduced] = useState(query?.matches ?? false);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const list = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(list.matches);
    list.addEventListener('change', update);
    return () => list.removeEventListener('change', update);
  }, []);
  return reduced;
}

function Arrow({ way, off, onClick }: { way: -1 | 1; off: boolean; onClick: () => void }) {
  return (
    <button type="button" className="round-button" aria-label={way < 0 ? 'Earlier event' : 'Later event'} aria-disabled={off} onClick={off ? undefined : onClick}>
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
        <path d={way < 0 ? 'M10 3 5 8l5 5' : 'M6 3l5 5-5 5'} />
      </svg>
    </button>
  );
}

/** The link to the step of the chapter, and the places in the book. */
function Source({ event }: { event: TimelineEvent }) {
  const chapter = `ch${event.chapter}`;
  const heading = getChapterContent(chapter)?.steps[event.step - 1]?.heading;
  return (
    <p className="years-source">
      <StepLink chapter={chapter} step={event.step}>
        Chapter {event.chapter}, step {event.step}: {heading ?? getChapterById(chapter)?.title}
      </StepLink>
      <span>
        Aion, {formatParagraphs(event.paragraphs.map((paragraph) => [paragraph]))}
      </span>
      {event.general && <span>This event is general knowledge</span>}
    </p>
  );
}

/** Where the needle stood when the visitor left the page. */
let kept = 0;

/** Two thousand years as one engraved strip that is pulled under a needle, with every event in words below it. */
export default function TimelinePage() {
  const back = useNavigationType() === 'POP';
  const [index, setIndex] = useState(back ? kept : 0);
  const [moving, setMoving] = useState(false);
  const [told, setTold] = useState('');
  const reduced = useReducedMotion();
  const picture = useRef<HTMLDivElement>(null);
  const overview = useRef<HTMLDivElement>(null);
  const scene = useRef<GuidedSceneHandle | null>(null);
  const start = useRef({ index, reduced });

  useEffect(() => {
    kept = index;
  }, [index]);

  useEffect(() => {
    let gone = false;
    import('../guided/scenes/timeline/timelineScene')
      .then(({ default: createTimeline }) => {
        if (gone || !picture.current || !overview.current) return;
        scene.current = createTimeline(picture.current, {
          reducedMotion: start.current.reduced,
          initialStep: kept,
          overview: overview.current,
          onStep: (next, atRest) => {
            setIndex(next);
            setMoving(!atRest);
            if (atRest) setTold(`${EVENTS[next].date}: ${EVENTS[next].title}`);
          },
        });
      })
      .catch(() => undefined);
    return () => {
      gone = true;
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  useEffect(() => scene.current?.setReducedMotion(reduced), [reduced]);

  const go = useCallback((next: number) => {
    if (next < 0 || next >= EVENTS.length) return;
    if (scene.current) scene.current.setStep(next);
    else setIndex(next);
  }, []);

  const event = EVENTS[index];

  return (
    <div className="book years">
      <header className="years__head">
        <div>
          <h1>Two thousand years</h1>
          <p className="book__note">Two Fishes in the sky, history on earth. Pull the strip sideways.</p>
        </div>
        <div className="years__overview" ref={overview} />
      </header>

      <div className="years__scene" ref={picture} />

      <section className={moving ? 'years-event is-moving' : 'years-event'} aria-label="The event under the needle">
        <div className="years-event__head">
          <Arrow way={-1} off={index === 0} onClick={() => go(index - 1)} />
          <div className="years-event__name">
            <p className="years-event__date">{event.date}</p>
            <h2>{event.title}</h2>
          </div>
          <Arrow way={1} off={index === EVENTS.length - 1} onClick={() => go(index + 1)} />
        </div>
        <div className="years-event__words">
          <div>
            <h3>What happened</h3>
            <p>{event.what}</p>
          </div>
          <div>
            <h3>Why it matters in this book</h3>
            <p>{event.why}</p>
          </div>
        </div>
        <Source event={event} />
      </section>
      <p className="sr-only" aria-live="polite">
        {told}
      </p>

      <section className="years-list" aria-labelledby="all-events">
        <h2 id="all-events">All events</h2>
        {CENTURIES.map(({ name, events }) => (
          <section className="years-list__century" key={name} aria-label={name}>
            <h3>{name}</h3>
            <ol>
              {events.map(({ event: entry }) => (
                <li key={entry.id}>
                  <p className="years-list__date">{entry.date}</p>
                  <h4>{entry.title}</h4>
                  <p>{entry.what}</p>
                  <p>{entry.why}</p>
                  <Source event={entry} />
                </li>
              ))}
            </ol>
          </section>
        ))}
      </section>
    </div>
  );
}
