import { Link } from 'react-router';

import { getChapterById, getChapterRoute } from '../data/aionData';
import about from '../../data/aion-core/about.json';
import Engraving from '../engravings/Engraving';
import { emblem } from '../engravings/vignettes';

import '../components/book.css';
import './AboutPage.css';

interface Part {
  heading: string;
  paragraphs: string[];
}

function Words({ part }: { part: Part }) {
  return (
    <section>
      <h2>{part.heading}</h2>
      {part.paragraphs.map((text) => (
        <p key={text}>{text}</p>
      ))}
    </section>
  );
}

/** The last page of the book: what it is about, how it was checked, and where others see things otherwise. */
export default function AboutPage() {
  const { book, jung, howToRead, howChecked, disagreements, readOn } = about;
  return (
    <div className="book about">
      <header>
        <Engraving picture={emblem} className="about__emblem" />
        <h1>About</h1>
      </header>
      {[book, jung, howToRead, howChecked].map((part) => (
        <Words part={part} key={part.heading} />
      ))}
      <section>
        <h2>{disagreements.heading}</h2>
        <ul>
          {disagreements.items.map(({ title, text, chapter }) => {
            const id = `ch${chapter}`;
            return (
              <li key={title}>
                <h3>{title}</h3>
                <p>{text}</p>
                <p className="about__link">
                  <Link to={getChapterRoute(id)}>
                    Chapter {chapter}: {getChapterById(id)?.title}
                  </Link>
                </p>
              </li>
            );
          })}
        </ul>
      </section>
      <Words part={readOn} />
    </div>
  );
}
