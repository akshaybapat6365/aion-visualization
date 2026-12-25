import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, RefObject } from 'react';
import { Link } from 'react-router';

import { getChapterRoute } from '../data/aionData';
import { chaptersOf, otherSide } from '../data/medals';
import type { MedalRecord, Side } from '../data/medals';
import type { Cabinet } from '../guided/scenes/medals/cabinet';
import type { MedalsSceneHandle } from '../guided/scenes/medals/medalsScene';
import Plate from './Plate';

import './MedalInHand.css';

const REDUCED = '(prefers-reduced-motion: reduce)';
const wantsStillness = (): boolean => typeof window.matchMedia === 'function' && window.matchMedia(REDUCED).matches;

interface Props {
  medals: readonly MedalRecord[];
  index: number;
  sides: readonly Side[];
  cabinet: RefObject<Cabinet | null>;
  /** The address no longer names a medal: it goes back to its place. */
  leaving: boolean;
  /** What the address remembers of the way that led here. */
  trail: unknown;
  onSide: (index: number, side: Side) => void;
  onClose: () => void;
  onGone: () => void;
}

/** One medal in front, large, with the words of the side that one sees. */
export default function MedalInHand({ medals, index, sides, cabinet, leaving, trail, onSide, onClose, onGone }: Props) {
  const layer = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLDivElement>(null);
  const scene = useRef<MedalsSceneHandle | null>(null);
  const now = useRef({ index, sides, onSide, onGone });
  const [said, setSaid] = useState('');
  const medal = medals[index];
  const side = sides[index];
  const near = (way: 1 | -1): MedalRecord => medals[(index + way + medals.length) % medals.length];

  useEffect(() => {
    now.current = { index, sides, onSide, onGone };
  });

  /* the scene starts with the first medal and stays until the view is closed */
  useEffect(() => {
    const host = stage.current;
    if (!host) return undefined;
    let gone = false;
    const query = typeof window.matchMedia === 'function' ? window.matchMedia(REDUCED) : null;
    const follow = (): void => scene.current?.setReducedMotion(wantsStillness());
    const places = cabinet;
    import('../guided/scenes/medals/medalsScene')
      .then(({ default: create }) => {
        if (gone) return;
        const first = now.current.index;
        const id = medals[first].id;
        scene.current = create(host, {
          reducedMotion: wantsStillness(),
          initialStep: first,
          sideOf: (step) => now.current.sides[step],
          from: places.current?.printOf(id, now.current.sides[first]) ? places.current.placeOf(id) : null,
          sketch: (step, face) => places.current?.printOf(medals[step].id, face) ?? null,
          onTurn: (facing) => {
            words.current?.style.setProperty('--facing', facing.toFixed(3));
            words.current?.toggleAttribute('data-edge', Math.abs(facing) < 0.42);
          },
          onSide: (face) => now.current.onSide(now.current.index, face),
        });
        host.classList.add('is-there');
      })
      .catch(() => undefined);
    query?.addEventListener?.('change', follow);
    return () => {
      gone = true;
      query?.removeEventListener?.('change', follow);
      scene.current?.dispose();
      scene.current = null;
    };
  }, [medals, cabinet]);

  useEffect(() => {
    scene.current?.setStep(index);
    setSaid('');
    layer.current?.scrollTo?.({ top: 0, behavior: 'instant' });
    if (!layer.current?.contains(document.activeElement)) layer.current?.focus({ preventScroll: true });
  }, [index]);

  /* back into the cabinet: the page first shows the place in which the medal belongs */
  useEffect(() => {
    if (!leaving) return;
    const done = (): void => now.current.onGone();
    const { id } = medals[now.current.index];
    const place = document.getElementById(`medal-${id}`);
    const box = place?.getBoundingClientRect();
    if (place && box && (box.top < 60 || box.bottom > window.innerHeight)) place.scrollIntoView?.({ block: 'center', behavior: 'instant' });
    if (scene.current) scene.current.leave(cabinet.current?.placeOf(id) ?? null, done);
    else done();
  }, [leaving, medals, cabinet]);

  const turn = useCallback((way: 1 | -1): void => {
    const { index: step, sides: all } = now.current;
    if (scene.current) scene.current.turnOver(way);
    else {
      const face = otherSide(all[step]);
      words.current?.style.setProperty('--facing', face === 'bright' ? '1' : '-1');
      now.current.onSide(step, face);
    }
  }, []);

  /* what a screen reader hears when the medal has been turned */
  const heard = useRef({ index, side });
  useEffect(() => {
    if (heard.current.index === index && heard.current.side !== side) setSaid(`The ${side} side: ${medal[side].title}`);
    heard.current = { index, side };
  }, [index, side, medal]);

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === 'Escape') onClose();
    else if (event.key === 'ArrowLeft') turn(-1);
    else if (event.key === 'ArrowRight') turn(1);
    else return;
    event.preventDefault();
  };

  return (
    <div className={leaving ? 'hand is-leaving' : 'hand'} role="dialog" aria-labelledby="medal-name" tabIndex={-1} ref={layer} onKeyDown={onKeyDown}>
      <button type="button" className="hand__close round-button" onClick={onClose} aria-label="Back to all medals">
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
          <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" />
        </svg>
      </button>
      <div className="hand__sheet">
        <div className="hand__medal">
          <div className="hand__stage" ref={stage} />
          <div className="hand__controls">
            <Way to={near(-1)} way={-1} trail={trail} />
            <button type="button" className="hand__turn" onClick={() => turn(1)}>
              Turn it over
            </button>
            <Way to={near(1)} way={1} trail={trail} />
          </div>
        </div>
        <Words key={medal.id} medal={medal} side={side} sheet={words} />
      </div>
      <p className="sr-only" role="status">
        {said}
      </p>
    </div>
  );
}

/** To the medal before or after this one. */
function Way({ to, way, trail }: { to: MedalRecord; way: 1 | -1; trail: unknown }) {
  return (
    <Link className={way < 0 ? 'hand__way hand__way--back' : 'hand__way'} to={{ hash: to.id }} replace state={trail} aria-label={`${way < 0 ? 'Previous' : 'Next'} medal: ${to.name}`}>
      <span className="round-button">
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
          <path d={way < 0 ? 'M10 3 5 8l5 5' : 'M6 3l5 5-5 5'} />
        </svg>
      </span>
      <span className="hand__neighbor">{to.name}</span>
    </Link>
  );
}

/** The words of both sides lie in the same place; those of the side that is up can be read. */
function Words({ medal, side, sheet }: { medal: MedalRecord; side: Side; sheet: RefObject<HTMLDivElement | null> }) {
  /* from here on the turning medal sets the value */
  const [start] = useState(() => ({ '--facing': side === 'bright' ? 1 : -1 }) as CSSProperties);
  return (
    <div className="hand__words" ref={sheet} style={start}>
      <h2 className="hand__name" id="medal-name">
        {medal.name}
      </h2>
      <p className="hand__question">{medal.question}</p>
      <div className="hand__sides">
        {(['bright', 'dark'] as const).map((face) => (
          <section className={`hand__side hand__side--${face}`} key={face} data-side={face} aria-hidden={face !== side}>
            <p className="hand__label">The {face} side</p>
            <h3>{medal[face].title}</h3>
            <p>{medal[face].text}</p>
          </section>
        ))}
      </div>
      <p className="hand__soul">{medal.forJung}</p>
      <section className="hand__chapters" aria-labelledby="medal-chapters">
        <h3 id="medal-chapters">In these chapters</h3>
        <ul>
          {chaptersOf(medal).map((chapter) => (
            <li key={chapter.id}>
              <Link to={getChapterRoute(chapter.id)}>
                <Plate chapter={chapter} sizes="9rem" />
                <span className="hand__chapter">
                  <span className="hand__number">{chapter.order}</span> {chapter.title}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
