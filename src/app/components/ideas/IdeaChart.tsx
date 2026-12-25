import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { Ref } from 'react';

import type { IdeaGroupId } from '../../data/ideas';
import type { IdeasSceneHandle, IdeasSceneOptions } from '../../guided/scenes/ideas/ideasScene';

export type ChartHandle = Pick<IdeasSceneHandle, 'light' | 'find' | 'hint' | 'focus'>;

interface Props extends Required<Pick<IdeasSceneOptions, 'onChoose' | 'onRest' | 'onGroup'>> {
  way: readonly string[];
  chosen: string | null;
  /** A search or a constellation that was picked before the chart was there. */
  lit: IdeaGroupId | null;
  ref: Ref<ChartHandle>;
}

/** The star chart. It is loaded when the page opens and taken away again when the visitor leaves. */
export default function IdeaChart({ way, chosen, lit, onChoose, onRest, onGroup, ref }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<IdeasSceneHandle | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const latest = useRef({ way, chosen, lit, onChoose, onRest, onGroup });
  useEffect(() => {
    latest.current = { way, chosen, lit, onChoose, onRest, onGroup };
  });

  useEffect(() => {
    let left = false;
    const calm = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    import('../../guided/scenes/ideas/ideasScene')
      .then(({ default: open }) => {
        if (left || !host.current) return;
        scene.current = open(host.current, {
          reducedMotion: calm?.matches ?? false,
          way: latest.current.way,
          chosen: latest.current.chosen,
          onChoose: (id) => latest.current.onChoose(id),
          onRest: () => latest.current.onRest(),
          onGroup: (id, how) => latest.current.onGroup(id, how),
        });
        if (latest.current.lit) scene.current.light(latest.current.lit);
        setState('ready');
      })
      .catch(() => {
        if (!left) setState('failed');
      });
    const change = (): void => scene.current?.setReducedMotion(calm?.matches ?? false);
    calm?.addEventListener('change', change);
    return () => {
      left = true;
      calm?.removeEventListener('change', change);
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  useEffect(() => scene.current?.show(way, chosen), [way, chosen]);
  useImperativeHandle(
    ref,
    () => ({
      light: (group) => scene.current?.light(group),
      find: (ids) => scene.current?.find(ids),
      hint: (id) => scene.current?.hint(id),
      focus: (id) => scene.current?.focus(id),
    }),
    [],
  );

  return (
    <div className="ideas__chart" data-state={state}>
      <div className="ideas__sky" ref={host} />
      {state === 'failed' && (
        <p className="ideas__failed" role="status">
          The star chart did not load. The list below holds every idea.
        </p>
      )}
    </div>
  );
}
