import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { useLocation } from 'react-router';

import { getChapterById } from '../data/aionData';
import { pageTitle, resolveRoute } from '../routes';
import Header from './Header';

import '../guided/guided-shell.css';
/* what the pages share comes before their own styles, which arrive later */
import './book.css';

export default function Shell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const route = resolveRoute(pathname);
  const chapter = route.name === 'chapter' ? getChapterById(route.params?.chapterId) : null;
  const title = pageTitle(route);

  useEffect(() => {
    document.title = title;
  }, [title]);

  return (
    <div className={chapter ? 'app-shell app-shell--guided' : 'app-shell'}>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <Header page={route.name} chapter={chapter} />
      <main id="main-content" className="app-main">
        {children}
      </main>
    </div>
  );
}
