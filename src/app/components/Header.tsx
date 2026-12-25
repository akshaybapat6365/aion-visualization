import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, RefObject } from 'react';
import { Link, NavLink, useLocation } from 'react-router';

import { getChapterRoute, getChapters, getParts } from '../data/aionData';
import { APP_ROUTES } from '../routes';
import type { AppRoute } from '../routes';
import type { ChapterRecord } from '../types';

import './Header.css';

type Panel = 'pages' | 'chapters';

const PAGES = APP_ROUTES.filter((route) => route.name !== 'chapter');

/** The links of an open panel: the arrow keys go through them, Home and End jump to the ends. */
function walk(event: KeyboardEvent<HTMLElement>): void {
  const links = Array.from(event.currentTarget.querySelectorAll<HTMLAnchorElement>('a[href]'));
  const here = links.indexOf(document.activeElement as HTMLAnchorElement);
  const goal = {
    ArrowDown: here + 1,
    ArrowRight: here + 1,
    ArrowUp: here - 1,
    ArrowLeft: here - 1,
    Home: 0,
    End: links.length - 1,
  }[event.key];
  if (goal === undefined || !links.length) return;
  event.preventDefault();
  links[(goal + links.length) % links.length].focus();
}

export default function Header({ page, chapter }: { page: AppRoute['name']; chapter: ChapterRecord | null }) {
  const { pathname } = useLocation();
  const [open, setOpen] = useState<Panel | null>(null);
  const pagesButton = useRef<HTMLButtonElement>(null);
  const pagesPanel = useRef<HTMLElement>(null);
  const chaptersButton = useRef<HTMLButtonElement>(null);
  const chaptersPanel = useRef<HTMLElement>(null);

  const where = chapter ? `Chapter ${chapter.order} of ${getChapters().length}` : page === 'home' ? '' : PAGES.find((route) => route.name === page)?.label;

  useEffect(() => setOpen(null), [pathname]);

  /* An open panel takes the keyboard to the place where the visitor is, and gives it back when it closes. */
  useEffect(() => {
    if (!open) return undefined;
    const [button, panel]: [RefObject<HTMLButtonElement | null>, RefObject<HTMLElement | null>] =
      open === 'pages' ? [pagesButton, pagesPanel] : [chaptersButton, chaptersPanel];
    const list = panel.current;
    const link = list?.querySelector<HTMLElement>('[aria-current]') ?? list?.querySelector<HTMLElement>('a');
    if (list && link) {
      link.focus({ preventScroll: true });
      list.scrollTop = link.offsetTop - list.clientHeight / 2;
    }
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(null);
      button.current?.focus();
    };
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!list?.contains(target) && !button.current?.contains(target)) setOpen(null);
    };
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target as Node | null;
      if (!list?.contains(target) && !button.current?.contains(target)) setOpen(null);
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('focusin', onFocusIn);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('focusin', onFocusIn);
    };
  }, [open]);

  const toggle = (panel: Panel) => setOpen((now) => (now === panel ? null : panel));
  const openByKey = (panel: Panel) => (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== 'ArrowDown') return;
    event.preventDefault();
    setOpen(panel);
  };

  return (
    <header className={`app-nav app-nav--${page}`}>
      <div className="app-nav__identity">
        <Link to="/" className="app-nav__brand" aria-label="Aion, home">
          Aion
        </Link>
        {where && <p className="app-nav__where">{where}</p>}
      </div>

      <button
        type="button"
        className="app-nav__button app-nav__menu"
        aria-expanded={open === 'pages'}
        aria-controls="app-nav-links"
        ref={pagesButton}
        onClick={() => toggle('pages')}
        onKeyDown={openByKey('pages')}
      >
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
          <path d="M2 4.5h12M2 8h12M2 11.5h12" />
        </svg>
        <span className="app-nav__menu-text">Menu</span>
      </button>
      <nav
        id="app-nav-links"
        className={open === 'pages' ? 'app-nav__links is-open' : 'app-nav__links'}
        aria-label="Pages"
        ref={pagesPanel}
        onKeyDown={open === 'pages' ? walk : undefined}
      >
        {PAGES.map((route) => {
          const here = route.name === page || (route.name === 'chapters' && Boolean(chapter));
          return (
            <Link
              key={route.path}
              to={route.path}
              className={here ? 'app-nav__link is-here' : 'app-nav__link'}
              aria-current={route.name === page ? 'page' : here || undefined}
              onClick={() => setOpen(null)}
            >
              {route.label}
            </Link>
          );
        })}
      </nav>

      <button
        type="button"
        className="app-nav__button chapter-jump"
        aria-expanded={open === 'chapters'}
        aria-controls="chapter-list"
        ref={chaptersButton}
        onClick={() => toggle('chapters')}
        onKeyDown={openByKey('chapters')}
      >
        <span className="chapter-jump__long">Go to chapter</span>
        <span className="chapter-jump__short">Chapters</span>
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
          <path d="M3.5 6 8 10.5 12.5 6" />
        </svg>
      </button>
      <nav id="chapter-list" className="chapter-list" aria-label="Chapters" ref={chaptersPanel} hidden={open !== 'chapters'} onKeyDown={walk}>
        {getParts().map((part) => (
          <div className="chapter-list__part" key={part.title}>
            <h2>{part.title}</h2>
            <ol>
              {part.chapters.map((entry) => (
                <li key={entry.id}>
                  <NavLink to={getChapterRoute(entry.id)} onClick={() => setOpen(null)}>
                    <span className="chapter-list__number">{entry.order}</span>
                    <span className="chapter-list__title">{entry.title}</span>
                  </NavLink>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </nav>
      {open && <div className="app-nav__shade" />}
    </header>
  );
}
