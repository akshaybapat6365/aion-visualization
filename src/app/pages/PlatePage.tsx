import { useEffect, useRef } from 'react';
import { useParams } from 'react-router';

import { normalizeChapterId } from '../data/aionData';
import { openPlate } from '../guided/plateScene';
import type { GuidedSceneHandle } from '../guided/types';

/** One picture of a chapter in a window of any size: only the drawing. In a tall window it is as high as a plate and stands in the middle. */
export default function PlatePage() {
  const params = useParams();
  const chapter = normalizeChapterId(params.chapterId);
  const step = Math.max(1, Math.round(Number(params.step)) || 1);
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    const gone = new AbortController();
    let scene: GuidedSceneHandle | null = null;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMotion = () => scene?.setReducedMotion(still.matches);
    still.addEventListener('change', onMotion);
    openPlate(host, chapter, step, { pixelRatio: window.devicePixelRatio || 1, signal: gone.signal }).then((handle) => {
      if (gone.signal.aborted) return handle?.dispose();
      scene = handle;
      if (!still.matches) handle?.setReducedMotion(false);
      host.dataset.state = 'ready';
    });
    return () => {
      still.removeEventListener('change', onMotion);
      gone.abort();
      scene?.dispose();
    };
  }, [chapter, step]);

  return <div className="plate-page" ref={hostRef} style={{ position: 'fixed', inset: 0, maxHeight: '75vw', margin: 'auto', background: '#000' }} />;
}
