import { useCallback, useEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { Link, useLocation } from 'react-router';

import { getAdjacentChapters, getChapterById, getChapterRoute } from '../data/aionData';
import { formatParagraphs, getChapterContent, getWorkNotes, paragraphInRanges } from '../data/chapterContent';
import { findIdeaByTerm, getIdeaRoute } from '../data/ideas';
import { GUIDED_SCENES } from '../guided/registry';
import type { GuidedSceneHandle, GuidedSceneNote } from '../guided/types';
import { usePageKeys } from '../guided/usePageKeys';
import { useReducedMotion } from '../guided/useReducedMotion';
import { useSpokenStep } from '../guided/useSpokenStep';
import type { ChapterId } from '../types';

import '../guided/guided.css';

type SceneStatus = 'loading' | 'ready' | 'failed';

/** How long an opened step is held in its place while the page around it still loads, in milliseconds. */
const HOLD = 1500;
/** How long a smooth scroll to a step takes at most, in milliseconds. */
const ON_THE_WAY = 700;

/** An arrow that leads nowhere stays a button, so that it keeps the focus. */
function Arrow({ way, name, off, onClick }: { way: -1 | 1; name: string; off: boolean; onClick: () => void }) {
  return (
    <button type="button" className="guided__strip-button" aria-label={name} aria-disabled={off} onClick={off ? undefined : onClick}>
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
        <path
          d={way < 0 ? 'M10 3 5 8l5 5' : 'M6 3l5 5-5 5'}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}

export default function GuidedChapterPage({ chapterId }: { chapterId: ChapterId }) {
  const chapter = getChapterById(chapterId);
  const content = getChapterContent(chapterId);
  const reducedMotion = useReducedMotion();
  const { hash } = useLocation();

  /** The step at which the visitor is: null until the page has been measured, -1 above the first step. */
  const [place, setPlace] = useState<number | null>(null);
  /** The step that the picture shows. */
  const active = Math.max(place ?? 0, 0);
  const [sceneStatus, setSceneStatus] = useState<SceneStatus>('loading');
  const [sceneNotes, setSceneNotes] = useState<readonly GuidedSceneNote[]>([]);

  const hostRef = useRef<HTMLDivElement>(null);
  const figureRef = useRef<HTMLElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const stepRefs = useRef<(HTMLLIElement | null)[]>([]);
  const sceneRef = useRef<GuidedSceneHandle | null>(null);
  const activeRef = useRef(0);
  const reducedRef = useRef(reducedMotion);

  const stepCount = content?.steps.length ?? 0;

  /* A new chapter starts at its first step. */
  useEffect(() => {
    activeRef.current = 0;
    setPlace(null);
  }, [chapterId]);

  /* Load the scene of this chapter, and take it away again when the visitor leaves. */
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    let cancelled = false;
    let scene: GuidedSceneHandle | null = null;
    setSceneStatus('loading');
    setSceneNotes([]);
    GUIDED_SCENES[chapterId]()
      .then((module) => {
        if (cancelled) return;
        scene = module.default(host, { reducedMotion: reducedRef.current, initialStep: activeRef.current });
        sceneRef.current = scene;
        /* A caption has two parts. Without a space between them a screen reader joins their words. */
        for (const text of host.querySelectorAll('strong + span')) {
          if (text.previousSibling === text.previousElementSibling) text.before(' ');
        }
        setSceneNotes(module.notes ?? []);
        setSceneStatus('ready');
      })
      .catch(() => {
        if (!cancelled) setSceneStatus('failed');
      });
    return () => {
      cancelled = true;
      if (scene) scene.dispose();
      sceneRef.current = null;
    };
  }, [chapterId]);

  useEffect(() => {
    activeRef.current = active;
    sceneRef.current?.setStep(active);
  }, [active]);

  useEffect(() => {
    reducedRef.current = reducedMotion;
    sceneRef.current?.setReducedMotion(reducedMotion);
  }, [reducedMotion]);

  /**
   * Lower edge in the window of a picture that stands above the text, and null
   * for one beside it. With `settled`, the answer holds for the moment after a
   * jump to a step, when the picture has come to rest at the top of the window.
   */
  const edgeAbove = useCallback((settled: boolean): number | null => {
    const figureElement = figureRef.current;
    const figure = figureElement?.getBoundingClientRect();
    const text = textRef.current?.getBoundingClientRect();
    if (!figureElement || !figure || !text || text.left >= figure.right - 1) return null;
    if (!settled) return figure.bottom;
    const style = window.getComputedStyle(figureElement);
    const stays = style.position !== 'static' && style.position !== 'relative';
    return stays ? (Number.parseFloat(style.top) || 0) + figure.height : 0;
  }, []);

  /**
   * Height in the window at which a step takes over the picture. Beside the
   * picture the line sits a little above the middle of the window. Under the
   * picture it sits in the upper part of the text that remains visible.
   */
  const readingLine = useCallback(
    (settled = false): { line: number; landing: number } => {
      const windowHeight = window.innerHeight || 800;
      const bottom = edgeAbove(settled);
      if (bottom === null) {
        const line = windowHeight * 0.45;
        return { line, landing: line - 48 };
      }
      const top = Math.min(Math.max(bottom, 0), windowHeight * 0.7);
      return { line: top + (windowHeight - top) * 0.4, landing: Math.max(bottom, 0) + 14 };
    },
    [edgeAbove],
  );

  /* The step that the visitor is reading drives the picture. */
  useEffect(() => {
    if (!stepCount) return undefined;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const { line } = readingLine();
      let next = -1;
      stepRefs.current.forEach((element, index) => {
        if (element && index < stepCount && element.getBoundingClientRect().top <= line) next = index;
      });
      setPlace(next);
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(measure);
    };
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    schedule();
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [chapterId, stepCount, readingLine]);

  const goToStep = useCallback(
    (index: number, behavior: ScrollBehavior = reducedRef.current ? 'auto' : 'smooth') => {
      const element = stepRefs.current[index];
      if (!element) return;
      const { landing } = readingLine(true);
      const top = element.getBoundingClientRect().top + window.scrollY - landing;
      window.scrollTo({ top: Math.max(0, top), left: 0, behavior });
    },
    [readingLine],
  );

  /* The buttons count from the step on the way to which the page still is, so that quick presses are not lost. */
  const heading = useRef({ step: 0, until: 0 });
  const turnStep = (way: 1 | -1): void => {
    const now = performance.now();
    const from = now < heading.current.until ? heading.current.step : (place ?? -1);
    const step = Math.min(Math.max(from + way, 0), stepCount - 1);
    heading.current = { step, until: now + ON_THE_WAY };
    goToStep(step);
  };

  /* From the picture the keyboard goes on at the words of the step that it shows. */
  const readStep = (event: MouseEvent): void => {
    event.preventDefault();
    goToStep(active);
    stepRefs.current[active]?.querySelector('h2')?.focus({ preventScroll: true });
  };

  usePageKeys(edgeAbove, reducedMotion);
  const spoken = useSpokenStep(content?.steps, place);

  /* On a narrow phone the words under the picture can need one line more at the next step. The picture then grows, and the page aims once more. */
  useEffect(() => {
    if (!figureRef.current || typeof ResizeObserver === 'undefined') return undefined;
    const watcher = new ResizeObserver(() => {
      if (performance.now() < heading.current.until) goToStep(heading.current.step);
    });
    watcher.observe(figureRef.current);
    return () => watcher.disconnect();
  }, [chapterId, goToStep]);

  /* An address that ends in #step-3 opens the chapter at that step, and leaves a visitor who moves alone. */
  useEffect(() => {
    const index = Number(/^#step-(\d)$/.exec(hash)?.[1] ?? 0) - 1;
    if (index < 0 || index >= stepCount) return undefined;
    const until = performance.now() + HOLD;
    let frame = 0;
    const hold = () => {
      goToStep(index, 'instant');
      if (performance.now() < until) frame = window.requestAnimationFrame(hold);
    };
    const stop = () => window.cancelAnimationFrame(frame);
    const moves = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
    for (const name of moves) window.addEventListener(name, stop, { passive: true });
    hold();
    return () => {
      stop();
      for (const name of moves) window.removeEventListener(name, stop);
    };
  }, [chapterId, hash, stepCount, goToStep]);

  if (!chapter || !content) return null;

  const adjacent = getAdjacentChapters(chapter.id);
  const work = getWorkNotes();
  const activeStep = content.steps[Math.min(active, stepCount - 1)];
  const answerParagraphs = content.answer.split(/\n{2,}/).filter(Boolean);
  const quotation = content.quotation;
  const quotationStep = quotation
    ? Math.max(
        0,
        content.steps.findIndex((step) => paragraphInRanges(quotation.paragraph, step.paragraphs)),
      )
    : -1;
  const tryStep = content.interaction.prompt ? content.interaction.step - 1 : -1;

  return (
    <article className="guided" aria-labelledby="guided-title" data-chapter={chapter.id}>
      <div className="guided__grid">
        <header className="guided__head">
          <p className="guided__kicker">
            Chapter {content.number}
            <span aria-hidden="true"> · </span>
            <span className="guided__kicker-ref">Aion, {formatParagraphs([content.paragraphs])}</span>
          </p>
          <h1 id="guided-title">{content.title}</h1>
          <p className="guided__question">{content.question}</p>
        </header>

        <figure className="guided__figure" ref={figureRef} aria-label={`Picture for chapter ${content.number}, ${content.title}`}>
          <div className="guided__strip">
            <p className="guided__strip-text">
              <span className="guided__strip-count">
                Step {active + 1} of {stepCount}
              </span>{' '}
              <span className="guided__strip-heading">{activeStep.heading}</span>
            </p>
            <div className="guided__strip-buttons">
              <Arrow way={-1} name="Previous step" off={active <= 0} onClick={() => turnStep(-1)} />
              <Arrow way={1} name={(place ?? -1) < 0 ? 'Read step 1' : 'Next step'} off={active >= stepCount - 1} onClick={() => turnStep(1)} />
            </div>
          </div>
          <div className="guided__scene" data-state={sceneStatus}>
            <div className="guided__scene-host" ref={hostRef} />
            {sceneStatus === 'loading' && <p className="guided__scene-status">Loading the picture</p>}
            {sceneStatus === 'failed' && (
              <p className="guided__scene-status" role="status">
                The picture did not load. The text explains every step in words.
              </p>
            )}
          </div>
          <a className="skip-link" href={`#step-${active + 1}`} onClick={readStep}>
            Read step {active + 1}
          </a>
          <p className="sr-only" role="status">
            {spoken}
          </p>
        </figure>

        <div className="guided__text" ref={textRef}>
          <section className="guided__answer" aria-labelledby="guided-answer-title">
            <h2 id="guided-answer-title">The short answer</h2>
            {answerParagraphs.map((paragraph) => (
              <p key={paragraph.slice(0, 48)}>{paragraph}</p>
            ))}
          </section>

          <ol className="guided__steps" aria-label="The argument in steps">
            {content.steps.map((step, index) => (
              <li
                key={step.heading}
                id={`step-${index + 1}`}
                className={index === active ? 'guided__step is-active' : 'guided__step'}
                aria-current={index === active ? 'step' : undefined}
                ref={(element) => {
                  stepRefs.current[index] = element;
                }}
              >
                <p className="guided__step-number">Step {index + 1}</p>
                <h2 className="guided__step-heading" tabIndex={-1}>
                  {step.heading}
                </h2>
                <p className="guided__step-text">{step.text}</p>

                {index === tryStep && (
                  <aside className="guided__try" aria-label="Try it in the picture">
                    <h3>Try it</h3>
                    <p>{content.interaction.prompt}</p>
                  </aside>
                )}

                {quotation && index === quotationStep && (
                  <blockquote className="guided__quote">
                    <p>“{quotation.text}”</p>
                    <footer>
                      {work.author}, <cite>Aion</cite>, ¶{quotation.paragraph}
                    </footer>
                  </blockquote>
                )}

                {step.figures.length > 0 && (
                  <div className="guided__figures" role="group" aria-label="Figures and their sources">
                    {step.figures.map((figure) => (
                      <div className="guided__figure-card" key={figure.label}>
                        <h3>{figure.label}</h3>
                        <dl>
                          <div>
                            <dt>Jung</dt>
                            <dd>{figure.jung}</dd>
                          </div>
                          <div>
                            <dt>His source</dt>
                            <dd>{figure.source}</dd>
                          </div>
                          <div>
                            <dt>Today</dt>
                            <dd>{figure.today}</dd>
                          </div>
                        </dl>
                      </div>
                    ))}
                  </div>
                )}

                <details className="guided__picture">
                  <summary>What the picture shows</summary>
                  <p>{step.picture}</p>
                </details>

                <p className="guided__refs">Aion, {formatParagraphs(step.paragraphs)}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className="guided__after">
        <div className="guided__after-column">
          <section className="guided__section" aria-labelledby="guided-terms-title">
            <h2 id="guided-terms-title">Key terms</h2>
            <dl className="guided__terms">
              {content.terms.map((entry) => {
                const idea = findIdeaByTerm(entry.term);
                return (
                  <div key={entry.term}>
                    <dt>{idea ? <Link to={getIdeaRoute(idea.id)}>{entry.term}</Link> : entry.term}</dt>
                    <dd>{entry.meaning}</dd>
                  </div>
                );
              })}
            </dl>
          </section>

          <section className="guided__section" aria-labelledby="guided-questions-title">
            <h2 id="guided-questions-title">Check your understanding</h2>
            <div className="guided__questions">
              {content.questions.map((entry) => (
                <details key={entry.question}>
                  <summary>{entry.question}</summary>
                  <p>{entry.answer}</p>
                </details>
              ))}
            </div>
          </section>
        </div>

        <div className="guided__after-column">
          <section className="guided__section" aria-labelledby="guided-differently-title">
            <h2 id="guided-differently-title">Seen differently</h2>
            <p>{content.seenDifferently}</p>
            {content.seenDifferentlySources.length > 0 && (
              <ul className="guided__sources">
                {content.seenDifferentlySources.map((source) => (
                  <li key={source.url}>
                    <a href={source.url} target="_blank" rel="noreferrer noopener">
                      {source.title}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="guided__section" aria-labelledby="guided-links-title">
            <h2 id="guided-links-title">Links to other chapters</h2>
            <ul className="guided__links">
              {content.links.map((link) => {
                const target = getChapterById(link.chapter);
                if (!target) return null;
                return (
                  <li key={link.chapter}>
                    <Link to={getChapterRoute(target.id)}>
                      <span className="guided__links-number">{String(target.order).padStart(2, '0')}</span>
                      <span className="guided__links-title">{target.title}</span>
                    </Link>
                    <p>{link.reason}</p>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>

        {content.borrowed.length > 0 && (
          <section className="guided__section guided__section--wide" aria-labelledby="guided-borrowed-title">
            <h2 id="guided-borrowed-title">What Jung takes from others</h2>
            <ul className="guided__borrowed">
              {content.borrowed.map((entry) => (
                <li key={entry.claim}>
                  <p className="guided__borrowed-claim">{entry.claim}</p>
                  <p className="guided__borrowed-from">
                    {entry.from} <span className="guided__borrowed-ref">¶{entry.paragraph}</span>
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="guided__section guided__section--notes" aria-labelledby="guided-notes-title">
          <h2 id="guided-notes-title">Sources</h2>
          <dl className="guided__notes">
            <div>
              <dt>Text</dt>
              <dd>
                {work.author}, {work.title}. {work.edition}. {work.paragraphNote}
              </dd>
            </div>
            {sceneNotes.map((note) => (
              <div key={note.label}>
                <dt>{note.label}</dt>
                <dd>{note.text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <nav className="guided__pager" aria-label="Previous and next chapter">
          {adjacent.previous ? (
            <Link to={getChapterRoute(adjacent.previous.id)} rel="prev">
              <span>Previous chapter</span>
              <strong>{adjacent.previous.title}</strong>
            </Link>
          ) : (
            <span aria-hidden="true" />
          )}
          {adjacent.next ? (
            <Link to={getChapterRoute(adjacent.next.id)} rel="next" className="guided__pager-next">
              <span>Next chapter</span>
              <strong>{adjacent.next.title}</strong>
            </Link>
          ) : (
            <span aria-hidden="true" />
          )}
        </nav>
      </div>
    </article>
  );
}
