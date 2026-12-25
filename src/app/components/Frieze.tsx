import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { Link, useNavigationType } from 'react-router';

import { getChapterRoute, getChapters } from '../data/aionData';
import { getChapterContent } from '../data/chapterContent';
import Engraving from '../engravings/Engraving';
import { FRIEZE_TILES } from '../engravings/frieze';
import { firstFish, secondFish } from '../engravings/vignettes';
import { moveFrieze } from './friezeMotion';
import type { Frieze as Motion } from './friezeMotion';
import { watchPlates } from './livingPlates';
import Plate from './Plate';

import './Frieze.css';

/** How far the thread hangs down between two columns, in pixels. */
const SAG = 32;
/** How far a number swings to the side, in pixels. */
const SWING = 17;

/** The thread from one column to the next: two slack halves with a weight between them. The width counts as 100. */
function threadPath(x: number, y: number): string {
  const low = (3 + y) / 2 + 5;
  return `M0 3Q${(x / 2).toFixed(2)} ${low.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)}Q${((x + 100) / 2).toFixed(2)} ${low.toFixed(2)} 100 3`;
}

function bend(field: HTMLElement, swing: number, wide: number): void {
  const x = 50 + ((swing * SWING) / (wide || 1)) * 100;
  const y = SAG - Math.abs(swing) * 3;
  field.querySelector('.frieze__thread path')?.setAttribute('d', threadPath(x, y));
  const number = field.querySelector<HTMLElement>('.frieze__number');
  if (number) number.style.transform = `translate(calc(-50% + ${(swing * SWING).toFixed(1)}px), ${(y - SAG).toFixed(1)}px) rotate(${(-swing * 9).toFixed(1)}deg)`;
}

function Arrow({ way, off, onClick }: { way: -1 | 1; off: boolean; onClick: () => void }) {
  return (
    <button type="button" className="round-button" aria-label={way < 0 ? 'Earlier plates' : 'Later plates'} aria-disabled={off} onClick={onClick}>
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
        <path d={way < 0 ? 'M10 3 5 8l5 5' : 'M6 3l5 5-5 5'} />
      </svg>
    </button>
  );
}

/** Where the strip stood when the visitor left the page. */
let kept = 0;

/** The chapters as one long engraved strip that is pulled sideways. The cord of the two Fishes runs through all of it. */
export default function Frieze() {
  const strip = useRef<HTMLDivElement>(null);
  const motion = useRef<Motion | null>(null);
  const [ends, setEnds] = useState({ first: true, last: false });
  const back = useRef(useNavigationType() === 'POP');

  useEffect(() => {
    const node = strip.current;
    if (!node) return undefined;
    if (back.current) node.scrollLeft = kept;
    motion.current = moveFrieze(node, bend, (left, end) => {
      kept = left;
      const [first, last] = [left <= 2, left >= end - 2];
      setEnds((now) => (now.first === first && now.last === last ? now : { first, last }));
    });
    const rest = watchPlates(node);
    return () => {
      motion.current?.dispose();
      motion.current = null;
      rest();
    };
  }, []);

  return (
    <section className="frieze" aria-labelledby="frieze-title" style={FRIEZE_TILES as CSSProperties}>
      <div className="frieze__head">
        <div>
          <h2 id="frieze-title">Fourteen plates</h2>
          <p className="book__note">Pull the strip sideways and follow the gold thread. In the sky it ties the two Fishes together.</p>
        </div>
        <div className="frieze__buttons">
          <Arrow way={-1} off={ends.first} onClick={() => motion.current?.step(-1)} />
          <Arrow way={1} off={ends.last} onClick={() => motion.current?.step(1)} />
        </div>
      </div>

      <div className="frieze__strip" ref={strip}>
        <div className="frieze__end frieze__end--first" aria-hidden="true">
          <Engraving picture={firstFish} />
          <svg className="frieze__cord" viewBox="0 0 100 100" preserveAspectRatio="none">
            <path d="M0 0C4 26 28 38 10 62C-12 92 40 114 100 100" />
          </svg>
        </div>
        <ol className="frieze__fields">
          {getChapters().map((chapter) => (
            <li className="frieze__field" data-card key={chapter.id}>
              <div className="frieze__frame">
                <Plate chapter={chapter} sizes="(min-width: 60rem) min(44vw, 45rem), (min-width: 40rem) 62vw, 78vw" />
              </div>
              <svg className="frieze__thread" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
                <path d={threadPath(50, SAG)} />
              </svg>
              <span className="frieze__number">{chapter.order}</span>
              <h3>
                <Link to={getChapterRoute(chapter.id)} draggable={false}>
                  {chapter.title}
                </Link>
              </h3>
              <p>{getChapterContent(chapter.id)?.question}</p>
            </li>
          ))}
        </ol>
        <div className="frieze__end frieze__end--last" aria-hidden="true">
          <Engraving picture={secondFish} />
          <svg className="frieze__cord" viewBox="0 0 100 100" preserveAspectRatio="none">
            <path d="M0 100C34 112 66 108 70 82C75 54 34 46 52 20C62 5 84 4 100 0" />
          </svg>
        </div>
      </div>
    </section>
  );
}
