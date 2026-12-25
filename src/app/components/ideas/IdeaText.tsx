import type { MouseEvent } from 'react';
import { Link } from 'react-router';

import { getChapterById, getChapterRoute } from '../../data/aionData';
import { formatParagraphs } from '../../data/chapterContent';
import { getIdea, getIdeaGroup } from '../../data/ideas';
import type { Idea } from '../../data/ideas';
import Plate from '../Plate';

/** How a link inside the page leads to another idea: with the way that has been taken so far. */
export type LinkTo = (id: string) => { to: string; state: unknown; onClick: (event: MouseEvent) => void };

export function Star() {
  return (
    <svg className="ideas__star" viewBox="-10 -10 20 20" width="20" height="20" aria-hidden="true" focusable="false">
      <path d="M0-9.5 1.3-3.1 5-5 3.1-1.3 9.5 0 3.1 1.3 5 5 1.3 3.1 0 9.5-1.3 3.1-5 5-3.1 1.3-9.5 0-3.1-1.3-5-5-1.3-3.1Z" />
    </svg>
  );
}

/** Everything about one idea: what it means, what Jung does with it, where one can go from here. */
export default function IdeaText({ idea, linkTo, onHint, onClose }: { idea: Idea; linkTo: LinkTo; onHint: (id: string | null) => void; onClose: () => void }) {
  return (
    <article className="idea" aria-labelledby="idea-name">
      <div className="idea__head">
        <p className="idea__group">{getIdeaGroup(idea.group).name}</p>
        <button type="button" className="round-button" aria-label="Back to the whole sky" onClick={onClose}>
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
            <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" />
          </svg>
        </button>
      </div>
      <h2 id="idea-name" tabIndex={-1}>
        {idea.name}
      </h2>
      <p className="idea__short">{idea.short}</p>
      <p className="idea__meaning">{idea.meaning}</p>

      <h3>What Jung does with it</h3>
      <p>{idea.inAion}</p>
      <p className="idea__refs">Aion, {formatParagraphs(idea.paragraphs.map((number) => [number]))}</p>

      <h3 id="idea-next">{idea.name} …</h3>
      <ul className="idea__next" aria-labelledby="idea-next">
        {idea.neighbours.map(({ id, words }) => (
          <li key={id}>
            <Link {...linkTo(id)} onPointerEnter={() => onHint(id)} onPointerLeave={() => onHint(null)} onFocus={() => onHint(id)} onBlur={() => onHint(null)}>
              <Star />
              <span>
                {words} <strong>{getIdea(id)?.name}</strong>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <h3 id="idea-chapters">{idea.chapters.length > 1 ? 'Chapters' : 'Chapter'}</h3>
      <ul className="idea__chapters" aria-labelledby="idea-chapters">
        {[...idea.chapters].sort((a, b) => a - b).map((number) => {
          const chapter = getChapterById(`ch${number}`);
          return chapter ? (
            <li key={number}>
              <Link to={getChapterRoute(chapter.id)}>
                <span className="idea__plate" aria-hidden="true">
                  <Plate chapter={chapter} sizes="10rem" />
                </span>
                <span>
                  <span className="idea__number">{number}</span> {chapter.title}
                </span>
              </Link>
            </li>
          ) : null;
        })}
      </ul>
    </article>
  );
}
