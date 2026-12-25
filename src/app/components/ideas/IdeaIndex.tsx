import { Link } from 'react-router';

import { getIdeasFromAToZ } from '../../data/ideas';
import type { LinkTo } from './IdeaText';

/** The whole sky as plain text, for everybody who prefers to read. */
export default function IdeaIndex({ chosen, linkTo }: { chosen: string | null; linkTo: LinkTo }) {
  const ideas = getIdeasFromAToZ();
  return (
    <section className="ideas__index" aria-labelledby="ideas-index">
      <h2 id="ideas-index">All ideas from A to Z</h2>
      <ul>
        {ideas.map((idea, index) => (
          <li key={idea.id} data-letter={idea.name[0] === ideas[index - 1]?.name[0] ? undefined : idea.name[0]}>
            <Link {...linkTo(idea.id)} aria-current={idea.id === chosen ? 'true' : undefined}>
              {idea.name}
            </Link>
            <p>{idea.short}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
