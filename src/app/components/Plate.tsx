import { useId, useState } from 'react';

import { PLATE_HEIGHT, PLATE_WIDTH, plateFile } from '../guided/plates';
import type { ChapterRecord } from '../types';

import './Plate.css';

/** Half circles that grow outward: one single line from the middle to the corners of the plate. */
const SPIRAL = (() => {
  const gap = 7;
  const halves = Math.ceil(Math.hypot(PLATE_WIDTH, PLATE_HEIGHT) / gap);
  let path = 'M0 0';
  for (let half = 1; half <= halves; half += 1) {
    const radius = ((2 * half - 1) * gap) / 4;
    path += `A${radius} ${radius} 0 0 1 ${((half % 2 ? 1 : -1) * half * gap) / 2} 0`;
  }
  return path;
})();

/**
 * Stands in for a picture that does not arrive: the number of the chapter, cut
 * as in the old engravings that are made of one spiral line, which only swells
 * where the form is.
 */
function PlateNumber({ number }: { number: number }) {
  const id = useId();
  return (
    <svg className="plate__number" viewBox={`${-PLATE_WIDTH / 2} ${-PLATE_HEIGHT / 2} ${PLATE_WIDTH} ${PLATE_HEIGHT}`} aria-hidden="true" focusable="false">
      <defs>
        <path id={`${id}line`} d={SPIRAL} fill="none" />
        <clipPath id={`${id}form`}>
          <text className="plate__digits" y="118">{number}</text>
        </clipPath>
        <clipPath id={`${id}shadow`}>
          <text className="plate__digits" x="9" y="125">{number}</text>
        </clipPath>
      </defs>
      <use href={`#${id}line`} className="plate__ground" />
      <use href={`#${id}line`} className="plate__shadow" clipPath={`url(#${id}shadow)`} />
      <use href={`#${id}line`} className="plate__form" clipPath={`url(#${id}form)`} />
    </svg>
  );
}

/** One picture of a chapter without words. `sizes` says how wide it stands on the page. */
export default function Plate({ chapter, sizes, eager = false }: { chapter: ChapterRecord; sizes: string; eager?: boolean }) {
  const [missing, setMissing] = useState(false);
  const file = plateFile(chapter.id);

  return (
    <div className="plate" data-plate={missing ? undefined : chapter.id}>
      {missing ? (
        <PlateNumber number={chapter.order} />
      ) : (
        <img
          src={file.small}
          srcSet={`${file.small} 960w, ${file.large} 1600w`}
          sizes={sizes}
          width={PLATE_WIDTH}
          height={PLATE_HEIGHT}
          alt={file.description}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          draggable={false}
          onError={() => setMissing(true)}
        />
      )}
    </div>
  );
}
