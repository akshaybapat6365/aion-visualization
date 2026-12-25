import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';

import { getChapterRoute } from '../data/aionData';
import type { GuidedSceneHandle } from '../guided/types';

import './AionOpening.css';

const REDUCED = '(prefers-reduced-motion: reduce)';

const prefersStillness = (): boolean =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(REDUCED).matches;

/** The first screen of the site: title, one sentence, two ways in, and the plate of the god Aion. */
export default function AionOpening() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');

  /* The words stand first; the picture follows and takes the room that is kept for it. */
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    let cancelled = false;
    let scene: GuidedSceneHandle | null = null;
    const query = typeof window.matchMedia === 'function' ? window.matchMedia(REDUCED) : null;
    const onChange = () => scene?.setReducedMotion(Boolean(query?.matches));
    import('../guided/scenes/aion/aionScene')
      .then((module) => {
        if (cancelled) return;
        scene = module.default(host, { reducedMotion: prefersStillness() });
        setState('ready');
      })
      .catch(() => {
        if (!cancelled) setState('failed');
      });
    query?.addEventListener?.('change', onChange);
    return () => {
      cancelled = true;
      query?.removeEventListener?.('change', onChange);
      scene?.dispose();
    };
  }, []);

  return (
    <section className="opening" aria-labelledby="opening-title">
      <div className="opening__picture" ref={hostRef} data-state={state} />
      <div className="opening__words">
        <h1 id="opening-title">Aion</h1>
        <p className="opening__sentence">
          A living picture book of <span className="opening__name">C. G. Jung’s</span> work on the self and the age of the Fishes.
        </p>
        <p className="opening__links">
          <Link className="opening__start" to={getChapterRoute('ch1')}>
            Start with chapter 1
          </Link>
          <Link className="opening__all" to="/chapters">
            All fourteen chapters
          </Link>
        </p>
      </div>
    </section>
  );
}
