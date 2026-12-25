import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';

import MedalInHand from '../components/MedalInHand';
import { getMedals } from '../data/medals';
import type { Side } from '../data/medals';
import type { Cabinet } from '../guided/scenes/medals/cabinet';

import '../components/book.css';
import './SymbolsPage.css';

const medals = getMedals();
/** These lie with the dark side up until someone turns them. */
const DARK_UP = new Set(['lion', 'magnet-and-remora', 'circle', 'north', 'tree']);
/** How each medal lies: moved to the right and down (in hundredths of its width), turned (in degrees), and its size. */
const LYING: readonly [right: number, down: number, turn: number, size: number][] = [
  [2, 1, -5, 1], [0, 5, 3, 1.05], [-2, 0, 6, 0.98], [3, 0, 4, 1.06], [-4, 3, -6, 1.02],
  [0, 2, 5, 1.02], [2, -2, -3, 0.97], [-1, 4, -7, 1.03], [-3, 1, -4, 1.04], [4, -1, 6, 1.02],
  [1, 3, 4, 0.99], [-2, -1, -6, 1.05], [0, 4, 3, 1], [2, 0, -4, 1.05], [-3, 3, 5, 1.03],
];

/** The cabinet of medals: every great symbol with its bright and its dark side. */
export default function SymbolsPage() {
  const { hash, pathname, state } = useLocation();
  const navigate = useNavigate();
  const asked = medals.findIndex(({ id }) => `#${id}` === hash);
  /* the medal stays in front until it has gone back to its place */
  const [front, setFront] = useState(asked);
  const [sides, setSides] = useState<readonly Side[]>(() => medals.map(({ id }) => (DARK_UP.has(id) ? 'dark' : 'bright')));
  const shown = asked >= 0 ? asked : front;
  const page = useRef<HTMLDivElement>(null);
  const cabinet = useRef<Cabinet | null>(null);
  const busy = useRef(shown >= 0);

  useEffect(() => {
    if (asked >= 0) setFront(asked);
  }, [asked]);

  useEffect(() => {
    let gone = false;
    import('../guided/scenes/medals/cabinet')
      .then(({ hangMedals }) => {
        if (gone || !page.current) return;
        cabinet.current = hangMedals(page.current, medals);
        cabinet.current.pause(busy.current);
      })
      .catch(() => undefined);
    return () => {
      gone = true;
      cabinet.current?.dispose();
      cabinet.current = null;
    };
  }, []);

  useEffect(() => cabinet.current?.refresh(), [sides]);
  useEffect(() => {
    busy.current = shown >= 0;
    cabinet.current?.pause(busy.current);
  }, [shown]);

  const onSide = useCallback((index: number, side: Side) => {
    setSides((all) => (all[index] === side ? all : all.map((old, step) => (step === index ? side : old))));
  }, []);
  const onClose = (): void => {
    if ((state as { cabinet?: boolean } | null)?.cabinet) navigate(-1);
    else navigate({ pathname, hash: '' }, { replace: true });
  };
  const onGone = useCallback(() => setFront(-1), []);

  /* after the way back the focus lies on the place of the medal again */
  const last = useRef(-1);
  useEffect(() => {
    if (shown < 0 && last.current >= 0) document.getElementById(`medal-${medals[last.current].id}`)?.focus({ preventScroll: true });
    last.current = shown;
  }, [shown]);

  return (
    <div className="book symbols" ref={page}>
      <div className={asked >= 0 ? 'symbols__all is-covered' : 'symbols__all'} inert={shown >= 0}>
        <header className="symbols__head">
          <h1>Symbols</h1>
          <p className="book__note">Every great symbol has two sides, like a medal. Touch one, then turn it over.</p>
        </header>
        <ul className="cabinet">
          {medals.map((medal, index) => {
            const [right, down, turn, size] = LYING[index];
            const lies = { '--right': right, '--down': down, '--lean': turn, '--size': size } as CSSProperties;
            return (
              <li key={medal.id} style={lies}>
                <Link id={`medal-${medal.id}`} className={index === shown ? 'cabinet__medal is-away' : 'cabinet__medal'} to={{ hash: medal.id }} state={{ cabinet: true }}>
                  <span className="cabinet__place">
                    <canvas data-medal={medal.id} data-side={sides[index]} aria-hidden="true" />
                  </span>
                  <span className="sr-only">{medal.name}: </span>
                  <span className="cabinet__question">{medal.question}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
      {shown >= 0 && <MedalInHand medals={medals} index={shown} sides={sides} cabinet={cabinet} leaving={asked < 0} trail={state} onSide={onSide} onClose={onClose} onGone={onGone} />}
    </div>
  );
}
