import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { getChapterRoute } from '../data/aionData';

/** A link that opens a chapter at one of its steps. */
export default function StepLink({ chapter, step, className, children }: { chapter: string; step: number; className?: string; children: ReactNode }) {
  return (
    <Link className={className} to={`${getChapterRoute(chapter)}#step-${step}`}>
      {children}
    </Link>
  );
}
