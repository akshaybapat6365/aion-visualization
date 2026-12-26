import { useEffect, useRef } from 'react';
import { Link } from 'react-router';

import Plate from '../components/Plate';
import { watchPlates } from '../components/livingPlates';
import { getChapterRoute, getParts } from '../data/aionData';
import { getChapterContent } from '../data/chapterContent';
import { firstSentences } from '../guided/plates';

import '../components/book.css';
import './ChaptersPage.css';

/** The table of contents: all fourteen plates in the three parts of the book. */
export default function ChaptersPage() {
  const page = useRef<HTMLDivElement>(null);
  useEffect(() => (page.current ? watchPlates(page.current) : undefined), []);

  return (
    <div className="book contents" ref={page}>
      <header className="contents__head">
        <h1>The fourteen chapters</h1>
        <p className="book__note">One picture for each chapter. Open the one that draws you. The book’s short Conclusion is told at the end of chapter 14.</p>
      </header>

      {getParts().map(({ title, chapters }, part) => (
        <section className="contents__part" key={title} aria-labelledby={`part-${part + 1}`}>
          <div className="contents__title">
            <h2 id={`part-${part + 1}`}>{title}</h2>
            <p>
              Chapters {chapters[0].order} to {chapters[chapters.length - 1].order}
            </p>
          </div>
          <ol className={chapters.length % 2 ? 'contents__list contents__list--led' : 'contents__list'}>
            {chapters.map((chapter, index) => {
              const content = getChapterContent(chapter.id);
              return (
                <li className="contents__entry" data-card key={chapter.id}>
                  <div className="contents__frame">
                    <Plate
                      chapter={chapter}
                      sizes={chapters.length % 2 && index === 0 ? '(min-width: 44rem) 54vw, 90vw' : '(min-width: 44rem) 42vw, 90vw'}
                      eager={part === 0 && index === 0}
                    />
                  </div>
                  <div className="contents__words">
                    <h3>
                      <span className="contents__number">{chapter.order}</span>
                      <Link to={getChapterRoute(chapter.id)}>{chapter.title}</Link>
                    </h3>
                    <p className="contents__question">{content?.question}</p>
                    <p className="contents__answer">{firstSentences(content?.answer ?? '')}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
