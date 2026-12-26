import { lazy, Suspense, useEffect, useRef } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate, useNavigationType, useParams } from 'react-router';

import Shell from './components/Shell';
import { getChapterRoute, normalizeChapterId } from './data/aionData';
import HomePage from './pages/HomePage';
import PlatePage from './pages/PlatePage';
import { APP_ROUTES } from './routes';

const AboutPage = lazy(() => import('./pages/AboutPage'));
const AtlasPage = lazy(() => import('./pages/AtlasPage'));
const ChaptersPage = lazy(() => import('./pages/ChaptersPage'));
const GuidedChapterPage = lazy(() => import('./pages/GuidedChapterPage'));
const SymbolsPage = lazy(() => import('./pages/SymbolsPage'));
const TimelinePage = lazy(() => import('./pages/TimelinePage'));

function routePath(name: (typeof APP_ROUTES)[number]['name']) {
  const route = APP_ROUTES.find((candidate) => candidate.name === name);
  if (!route) throw new Error(`Missing app route: ${name}`);
  return route.path;
}

function LegacyChapterRedirect() {
  const { legacyChapter } = useParams();
  const match = legacyChapter?.match(/^chapter-(\d+)\.html$/);
  if (!match) return <Navigate to="/chapters" replace />;
  const id = normalizeChapterId(match?.[1]);
  return <Navigate to={getChapterRoute(id)} replace />;
}

function ChapterRoute() {
  const { chapterId } = useParams();
  return <GuidedChapterPage chapterId={normalizeChapterId(chapterId)} />;
}

function StoredRedirect() {
  const navigate = useNavigate();

  useEffect(() => {
    const target = sessionStorage.getItem('aion-spa-redirect');
    if (!target) return;
    sessionStorage.removeItem('aion-spa-redirect');
    navigate(target, { replace: true });
  }, [navigate]);

  return null;
}

/** How far each page was scrolled when the visitor left it. */
const places = new Map<string, number>();

/** A new page starts at its top. Going back leads to the place from which one left. */
function ScrollPlace() {
  const { pathname, hash, key } = useLocation();
  const back = useNavigationType() === 'POP';

  useEffect(() => {
    if (hash) return undefined;
    const place = (back && places.get(key)) || 0;
    const until = performance.now() + 1500;
    let frame = 0;
    /* a page that is still loading may be too short at first */
    const go = () => {
      window.scrollTo({ top: place, left: 0, behavior: 'instant' });
      if (place && window.scrollY < place - 2 && performance.now() < until) frame = requestAnimationFrame(go);
    };
    const stop = () => cancelAnimationFrame(frame);
    const keep = () => places.set(key, window.scrollY);
    go();
    window.addEventListener('scroll', keep, { passive: true });
    for (const name of ['wheel', 'touchstart', 'keydown']) window.addEventListener(name, stop, { passive: true });
    return () => {
      stop();
      window.removeEventListener('scroll', keep);
      for (const name of ['wheel', 'touchstart', 'keydown']) window.removeEventListener(name, stop);
    };
  }, [pathname, hash, key, back]);

  return null;
}

/** After a click that leads to another page the keyboard goes on at its name, and a screen reader says it. */
function PageFocus() {
  const { pathname } = useLocation();
  const clicked = useNavigationType() === 'PUSH';
  const last = useRef(pathname);

  useEffect(() => {
    if (last.current === pathname) return;
    last.current = pathname;
    const name = clicked ? document.querySelector<HTMLElement>('main h1') : null;
    if (!name) return;
    name.tabIndex = -1;
    name.focus({ preventScroll: true });
  }, [pathname, clicked]);

  return null;
}

export default function App() {
  const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/';

  return (
    <BrowserRouter basename={basename === '/' ? undefined : basename}>
      <StoredRedirect />
      <ScrollPlace />
      <PageFocus />
      <Routes>
        <Route path="/plate/:chapterId/:step" element={<PlatePage />} />
        <Route path="*" element={<Pages />} />
      </Routes>
    </BrowserRouter>
  );
}

/** Every page with the header above it. */
function Pages() {
  return (
    <Shell>
      <Suspense fallback={<div className="guided-loading" />}>
        <Routes>
          <Route path={routePath('home')} element={<HomePage />} />
          <Route path={routePath('chapters')} element={<ChaptersPage />} />
          <Route path={routePath('atlas')} element={<AtlasPage />} />
          <Route path={routePath('timeline')} element={<TimelinePage />} />
          <Route path={routePath('symbols')} element={<SymbolsPage />} />
          <Route path={routePath('about')} element={<AboutPage />} />
          <Route path={routePath('chapter')} element={<ChapterRoute />} />
          <Route path="/chapters/:legacyChapter" element={<LegacyChapterRedirect />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </Shell>
  );
}
