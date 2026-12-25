import { Link } from 'react-router';

import Engraving from '../engravings/Engraving';
import { book, centuries, emblem, lens } from '../engravings/vignettes';
import Frieze from './Frieze';

import './book.css';
import './HomeBook.css';

const WAYS = [
  { to: '/atlas', name: 'Ideas', text: 'Every term of the book in plain words.', picture: lens },
  { to: '/timeline', name: 'Timeline', text: 'From 7 B.C. to the year of the book.', picture: centuries },
  { to: '/symbols', name: 'Symbols', text: 'The pictures that return: fish, serpent, stone, circle.', picture: emblem },
];

/** The home page below its first screen: the strip of plates, what the book is about, and three other ways in. */
export default function HomeBook() {
  return (
    <div className="book">
      <Frieze />

      <section className="about-book" aria-labelledby="about-book-title">
        <h2 id="about-book-title">What the book is about</h2>
        <Engraving className="about-book__picture" picture={book} label="An open book. A golden fish leaps out of one of its pages, and rings run over the page as over water." />
        <div className="about-book__text">
          <p>Aion is a book by the Swiss psychiatrist C. G. Jung, published in 1951. The Greek word aion means an age of the world.</p>
          <p>Jung asks how the inner life of people changed during the two thousand years of the Christian age, the time that astrology calls the age of the Fishes.</p>
          <p>
            He looks for pictures of the self, his name for the whole person, and finds them in the figure of Christ, in the fish, in alchemy and among the
            Gnostics, religious teachers of the first centuries.
          </p>
          <p>He writes as a physician, he says: his book is no confession of faith but an attempt to understand what such pictures say about the soul.</p>
        </div>
      </section>

      <section className="ways" aria-labelledby="ways-title">
        <h2 id="ways-title">Three other ways in</h2>
        <ul>
          {WAYS.map(({ to, name, text, picture }) => (
            <li key={to}>
              <Engraving picture={picture} />
              <div>
                <h3>
                  <Link to={to}>{name}</Link>
                </h3>
                <p>{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
