import { lazy, Suspense } from 'react';

import AionOpening from '../components/AionOpening';

const HomeBook = lazy(() => import('../components/HomeBook'));

/** The cover of the book. What follows the first screen loads after it. */
export default function HomePage() {
  return (
    <>
      <AionOpening />
      <Suspense fallback={<div className="guided-loading" />}>
        <HomeBook />
      </Suspense>
    </>
  );
}
