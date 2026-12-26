import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router';

import IdeaChart from '../components/ideas/IdeaChart';
import type { ChartHandle } from '../components/ideas/IdeaChart';
import IdeaIndex from '../components/ideas/IdeaIndex';
import IdeaSearch from '../components/ideas/IdeaSearch';
import IdeaText from '../components/ideas/IdeaText';
import type { LinkTo } from '../components/ideas/IdeaText';
import { getIdea, getIdeaGroups } from '../data/ideas';
import type { IdeaGroupId } from '../data/ideas';

import '../components/book.css';
import './AtlasPage.css';

/** The ideas somebody has walked through. They travel with the address, so that the back button knows them too. */
function readWay(state: unknown, chosen: string | null): string[] {
  const kept = (state as { way?: unknown } | null)?.way;
  const way = Array.isArray(kept) ? kept.filter((id): id is string => typeof id === 'string' && getIdea(id) !== null).slice(-80) : [];
  return chosen && way[way.length - 1] !== chosen ? [...way, chosen] : way;
}

const pace = (): ScrollBehavior => (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

/** The ideas of the book as an old star chart: every idea a star, every family of ideas a constellation. */
export default function AtlasPage() {
  const { pathname, hash, state, key } = useLocation();
  const navigate = useNavigate();
  const arrived = useRef(useNavigationType());
  const chart = useRef<ChartHandle>(null);
  const stage = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLDivElement>(null);
  /** The next idea was picked in the search, in the text or in the list, not in the chart. */
  const fromText = useRef(false);

  const idea = getIdea(hash.slice(1));
  const chosen = idea?.id ?? null;
  const way = useMemo(() => readWay(state, chosen), [state, chosen]);
  /** The constellation that is lit, or on a small screen the one in the middle. */
  const [group, setGroup] = useState<IdeaGroupId | null>(null);

  const choose = useCallback((id: string) => navigate({ hash: id }, { state: { way: [...way, id] } }), [navigate, way]);
  const read = useCallback(
    (id: string) => {
      fromText.current = true;
      choose(id);
    },
    [choose],
  );
  const rest = useCallback(() => navigate(pathname, { state: { way } }), [navigate, pathname, way]);
  const find = useCallback((ids: readonly string[] | null) => chart.current?.find(ids), []);
  const hint = useCallback((id: string | null) => chart.current?.hint(id), []);
  const linkTo: LinkTo = (id) => ({
    to: `#${id}`,
    state: { way: [...way, id] },
    onClick: (event) => {
      if (!event.metaKey && !event.ctrlKey && !event.shiftKey) fromText.current = true;
    },
  });
  /** Closes the idea; its star keeps the keyboard. */
  const close = useCallback(() => {
    rest();
    if (chosen) chart.current?.focus(chosen);
  }, [rest, chosen]);
  const light = (id: IdeaGroupId | null): void => {
    setGroup(id);
    if (chosen) rest();
    chart.current?.light(id);
  };

  /* Whoever comes from another page starts at the top. */
  useEffect(() => {
    if (arrived.current !== 'POP') window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, []);

  /* A choice in the text brings back the chart, and the reading goes on at the new name. Where the
     window has no room for the first sentence under the chart, the words come to its top instead. */
  useEffect(() => {
    if (!fromText.current) return;
    fromText.current = false;
    const [picture, text, first] = [stage.current, words.current, words.current?.querySelector('.idea__short')].map((part) => part?.getBoundingClientRect());
    if (!picture || !text || !first) return;
    const header = Number.parseFloat(getComputedStyle(stage.current as HTMLElement).scrollMarginTop) || 0;
    const beside = text.right <= picture.left + 1;
    const toWords = text.top - header * (beside ? 1.5 : 1);
    const toChart = picture.top - header;
    const top = beside || first.bottom - toChart > window.innerHeight ? toWords : toChart;
    if (top < 0 || picture.top > window.innerHeight * 0.5 || first.bottom > window.innerHeight) {
      window.scrollTo({ top: Math.max(0, window.scrollY + top), left: 0, behavior: pace() });
    }
    words.current?.querySelector('h2')?.focus({ preventScroll: true });
  }, [chosen, key]);

  /* Escape leads back to the whole sky, wherever the keyboard is on this page. */
  useEffect(() => {
    if (!chosen) return undefined;
    const leave = (event: KeyboardEvent): void => {
      const { target } = event;
      if (event.key !== 'Escape' || event.defaultPrevented || target instanceof HTMLInputElement) return;
      if (target === document.body || (target instanceof Element && target.closest('.ideas'))) close();
    };
    window.addEventListener('keydown', leave);
    return () => window.removeEventListener('keydown', leave);
  }, [chosen, close]);

  /* The button of the constellation in the middle stays in sight. */
  const current = idea?.group ?? group;
  useEffect(() => {
    const row = strip.current;
    const button = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (row && button && typeof row.scrollTo === 'function') row.scrollTo({ left: button.offsetLeft - (row.clientWidth - button.offsetWidth) / 2, behavior: pace() });
  }, [current]);

  return (
    <div className="book ideas" data-open={chosen ?? undefined}>
      <section className="ideas__top" aria-labelledby="ideas-title">
        <header className="ideas__head">
          <h1 id="ideas-title">Ideas</h1>
          <IdeaSearch onFind={find} onChoose={read} />
        </header>

        <div className="ideas__stage" ref={stage}>
          <div className="ideas__chips" ref={strip} role="group" aria-label="Constellations">
            {getIdeaGroups().map(({ id, name }) => (
              <button type="button" key={id} aria-pressed={id === current} onClick={() => light(id)}>
                {name}
              </button>
            ))}
          </div>
          <IdeaChart
            ref={chart}
            way={way}
            chosen={chosen}
            lit={group}
            onChoose={choose}
            onRest={() => (chosen ? rest() : light(null))}
            onGroup={(id, how) => (how === 'pulled' ? setGroup(id) : light(id === group ? null : id))}
          />
        </div>

        <div className="ideas__words" ref={words}>
          <p className="sr-only" role="status">
            {idea ? `${idea.name}. ${idea.short}` : ''}
          </p>
          {idea ? (
            <IdeaText key={idea.id} idea={idea} linkTo={linkTo} onHint={hint} onClose={close} />
          ) : (
            <div className="ideas__rest">
              <p className="book__note">Every star is an idea from the book, and the larger it is, the more depends on it. Touch one and read along its gold threads.</p>
              <button type="button" className="ideas__start" onClick={() => read('self')}>
                Start with the brightest star
              </button>
              <ul className="ideas__groups" aria-label="Constellations and what they are about">
                {getIdeaGroups().map(({ id, name, sentence }) => (
                  <li key={id} className={id === (group ?? 'whole') ? 'is-here' : undefined}>
                    <button type="button" aria-pressed={id === group} onClick={() => light(id === group ? null : id)}>
                      {name}
                    </button>
                    <p>{sentence}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {way.length > 1 && (
            <p className="ideas__way">
              Your gold line joins {new Set(way).size} ideas.{' '}
              <button type="button" onClick={() => navigate({ hash }, { replace: true, state: { way: chosen ? [chosen] : [] } })}>
                Begin a new one
              </button>
            </p>
          )}
        </div>
      </section>

      <IdeaIndex chosen={chosen} linkTo={linkTo} />
    </div>
  );
}
