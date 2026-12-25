import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { PAGES, headFor } from '../../scripts/route-heads.mjs';
import { APP_ROUTES, pageTitle, resolveRoute } from '../../src/app/routes';

const html = readFileSync('index.html', 'utf8');
const inHead = (page: string, name: string) => page.match(new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)"`))?.[1];

describe('titles and pictures of shared links', () => {
  it('knows every page that is not the home page or a chapter, under the title of its window', () => {
    expect(PAGES.map(([route]: string[]) => route)).toEqual(APP_ROUTES.filter(({ name }) => name !== 'home' && name !== 'chapter').map(({ path }) => path));
    for (const [route, title] of PAGES) expect(`Aion: ${title}`).toBe(pageTitle(resolveRoute(route)));
  });

  it('writes title, text, address and picture of a chapter into the page', () => {
    const page = headFor(html, { route: '/journey/chapter/ch8', title: 'Fish & "Sign"', text: 'Why a fish?', picture: '/share/ch8.jpg', alt: 'The plate.' });
    expect(page).toContain('<title>Aion: Fish &amp; &quot;Sign&quot;</title>');
    for (const name of ['og:title', 'twitter:title']) expect(inHead(page, name)).toBe('Aion: Fish &amp; &quot;Sign&quot;');
    for (const name of ['description', 'og:description', 'twitter:description']) expect(inHead(page, name)).toBe('Why a fish?');
    expect(inHead(page, 'og:url')).toBe('https://aion-jung.vercel.app/journey/chapter/ch8');
    for (const name of ['og:image', 'twitter:image']) expect(inHead(page, name)).toBe('https://aion-jung.vercel.app/share/ch8.jpg');
    expect(inHead(page, 'og:image:alt')).toBe('The plate.');
  });

  it('keeps the picture of the site for a page without its own', () => {
    const page = headFor(html, { route: '/about', title: 'About', text: 'What this is.' });
    expect(inHead(page, 'og:image')).toBe(inHead(html, 'og:image'));
  });

  it('says so when index.html has lost one of its lines', () => {
    expect(() => headFor(html.replace('name="twitter:title"', 'name="other"'), { route: '/about', title: 'About', text: 'x' })).toThrow('twitter:title');
  });
});
