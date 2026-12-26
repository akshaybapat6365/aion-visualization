// @vitest-environment jsdom
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';

import { NAMES, escape, places, plainPages, withPlain } from '../../scripts/plain-pages.mjs';
import { readWords, writeRouteHeads } from '../../scripts/route-heads.mjs';
import { getChapterRoute, getChapters } from '../../src/app/data/aionData';
import { formatParagraphs, getChapterContent } from '../../src/app/data/chapterContent';
import { getIdea, getIdeas } from '../../src/app/data/ideas';
import { getMedals } from '../../src/app/data/medals';
import { APP_ROUTES } from '../../src/app/routes';
import about from '../../src/data/aion-core/about.json';
import timeline from '../../src/data/aion-core/timeline.json';

const html = readFileSync('index.html', 'utf8');
const GITHUB = '/aion-visualization/';

/** What a browser without scripts makes of the words in the noscript of a page. */
function read(page: string): HTMLElement {
  const parts = page.match(/<noscript>[\s\S]*?<\/noscript>/g) ?? [];
  expect(parts).toHaveLength(1);
  const sheet = document.createElement('div');
  sheet.innerHTML = String(parts[0]).replace(/<\/?noscript>/g, '');
  return sheet;
}
const textOf = (node: Element | null | undefined): string => (node?.textContent ?? '').replace(/\s+/g, ' ').trim();

type Words = Awaited<ReturnType<typeof readWords>>;
let words: Words;
let pages: Record<string, HTMLElement>;

beforeAll(async () => {
  words = await readWords('.');
  pages = Object.fromEntries(Object.entries(plainPages(words)).map(([route, page]) => [route, read(withPlain(html, page as string))]));
});

describe('the pages for readers without scripts', () => {
  it('has words for every address, below the names of the header', () => {
    const shell = APP_ROUTES.filter(({ name }) => name !== 'chapter');
    expect(NAMES).toEqual(shell.map(({ path, label }) => [path, label]));
    expect(Object.keys(pages).sort()).toEqual([...shell.map(({ path }) => path), ...getChapters().map(({ id }) => getChapterRoute(id))].sort());
    for (const [route, page] of Object.entries(pages)) {
      const names = Array.from(page.querySelectorAll('nav[aria-label="Pages"] a'));
      expect(names.map((link) => [link.getAttribute('href'), link.textContent])).toEqual(NAMES);
      expect(names.filter((link) => link.hasAttribute('aria-current')).map((link) => link.getAttribute('href'))).toEqual(NAMES.filter(([to]) => to === route).map(([to]) => to));
      expect(page.querySelectorAll('main h1'), route).toHaveLength(1);
      expect(textOf(page), route).not.toMatch(/undefined|null|\[object|NaN/);
      expect(page.querySelector('script'), route).toBeNull();
    }
  });

  it('tells a whole chapter in its order, with its plate and the ways on', () => {
    const all = getChapters();
    all.forEach(({ id, order, title }, index) => {
      const content = getChapterContent(id)!;
      const main = pages[getChapterRoute(id)].querySelector('main')!;
      const plate = main.querySelector('img')!;
      expect(plate.getAttribute('src')).toBe(`/plates/${id}-small.webp`);
      expect(readFileSync(`public${plate.getAttribute('src')}`).length).toBeGreaterThan(10_000);
      expect(content.steps.map(({ picture }) => picture)).toContain(plate.getAttribute('alt'));

      const told = [
        `Chapter ${order} · Aion, ${formatParagraphs([content.paragraphs])}`, title, content.question,
        'The short answer', ...content.answer.split(/\n{2,}/),
        ...content.steps.flatMap(({ heading, text, picture, paragraphs }, step) => [`Step ${step + 1}`, heading, text, 'What the picture shows', picture, `Aion, ${formatParagraphs(paragraphs)}`]),
        'Key terms', ...content.terms.flatMap(({ term, meaning }) => [term, meaning]),
        'Seen differently', content.seenDifferently, ...content.seenDifferentlySources.map(({ title: name }) => name),
      ];
      let at = 0;
      const text = textOf(main);
      for (const part of told) {
        const found = text.indexOf(part.replace(/\s+/g, ' ').trim(), at);
        expect(found, `${id}: ${part}`).toBeGreaterThanOrEqual(at);
        at = found + 1;
      }
      content.steps.forEach(({ heading }, step) => expect(textOf(main.querySelector(`#step-${step + 1} h2`))).toBe(heading));
      for (const { title: name, url } of content.seenDifferentlySources) {
        expect(Array.from(main.querySelectorAll('a')).find((link) => link.textContent === name)?.getAttribute('href')).toBe(url);
      }
      const near = Array.from(main.querySelectorAll('nav a'), (link) => [link.getAttribute('href'), link.textContent]);
      expect(near).toEqual([
        ...(index ? [[getChapterRoute(all[index - 1].id), `Previous chapter: ${all[index - 1].title}`]] : []),
        ...(all[index + 1] ? [[getChapterRoute(all[index + 1].id), `Next chapter: ${all[index + 1].title}`]] : []),
      ]);
    });
  });

  it('keeps notes for the editors to itself', () => {
    const all = Object.values(pages).map(textOf).join(' ');
    for (const { unconfirmed } of words.contents as { unconfirmed: unknown }[]) {
      for (const note of [unconfirmed].flat(2)) if (typeof note === 'string' && note.length > 20) expect(all).not.toContain(note);
    }
  });

  it('lists the fourteen chapters with their questions on the first two pages', () => {
    for (const route of ['/', '/chapters']) {
      const entries = Array.from(pages[route].querySelectorAll('main ol > li'));
      expect(entries.map((entry) => entry.querySelector('a')?.getAttribute('href'))).toEqual(getChapters().map(({ id }) => getChapterRoute(id)));
      expect(entries.map(textOf)).toEqual(getChapters().map(({ id, order, title }) => `Chapter ${order}${title}${getChapterContent(id)?.question}`));
    }
    expect(html).toContain(`content="${textOf(pages['/'].querySelector('.lead'))}"`);
  });

  it('tells every idea, event, symbol and every part of the last page', () => {
    for (const { id, name, short, meaning, inAion, paragraphs, neighbours, chapters } of getIdeas()) {
      const idea = pages['/atlas'].querySelector(`#${id}`)!;
      expect(textOf(idea.querySelector('h3'))).toBe(name);
      for (const part of [short, meaning, inAion, `Aion, ${formatParagraphs(paragraphs.map((place) => [place]))}`]) expect(textOf(idea)).toContain(part);
      expect(Array.from(idea.querySelectorAll('li'), textOf)).toEqual(expect.arrayContaining(neighbours.map(({ id: other, words: how }) => `${how} ${getIdea(other)?.name}`)));
      expect(Array.from(idea.querySelectorAll('a[href^="#"]'), (link) => link.getAttribute('href'))).toEqual(neighbours.map(({ id: other }) => `#${other}`));
      expect(idea.querySelectorAll('a[href^="/journey/"]')).toHaveLength(chapters.length);
    }
    for (const { id, date, title, what, why, chapter, step, general } of timeline.events) {
      const event = textOf(pages['/timeline'].querySelector(`#${id}`));
      for (const part of [date, title, what, why, getChapterContent(`ch${chapter}`)!.steps[step - 1].heading]) expect(event).toContain(part);
      expect(event.includes('This event is general knowledge')).toBe(general);
    }
    for (const { id, name, question, bright, dark, forJung } of getMedals()) {
      const symbol = textOf(pages['/symbols'].querySelector(`#${id}`));
      for (const part of [name, question, 'The bright side', bright.title, bright.text, 'The dark side', dark.title, dark.text, forJung]) expect(symbol).toContain(part);
    }
    const last = textOf(pages['/about'].querySelector('main'));
    const { disagreements, ...parts } = about;
    for (const { heading, paragraphs } of Object.values(parts)) for (const part of [heading, ...paragraphs]) expect(last).toContain(part);
    for (const { title, text } of disagreements.items) expect(last).toContain(title + text);
  });

  it('writes the numbers of paragraphs as the site does', () => {
    for (const ranges of [[[1]], [[127, 128], [145, 147]], [[136], [142], [149]], [[5, 5]]]) expect(places(ranges)).toBe(formatParagraphs(ranges as [number, number][]));
  });

  it('leads to pages and pictures below the address of a copy', () => {
    for (const page of Object.values(plainPages(words, GITHUB))) {
      const sheet = read(withPlain(html, page as string));
      const links = Array.from(sheet.querySelectorAll('a[href]'), (link) => link.getAttribute('href')!).filter((href) => !/^(#|https?:)/.test(href));
      expect(links.length).toBeGreaterThan(5);
      for (const href of links) expect(href.startsWith(GITHUB)).toBe(true);
      for (const file of sheet.querySelectorAll('img')) expect(`${file.getAttribute('src')} ${file.getAttribute('srcset')}`.match(/\/plates\//g)?.length).toBe(`${file.getAttribute('src')} ${file.getAttribute('srcset')}`.split(`${GITHUB}plates/`).length - 1);
    }
  });

  it('lets no sign in a text become a part of the page', () => {
    expect(escape('"A" & <b>')).toBe('&quot;A&quot; &amp; &lt;b&gt;');
    const sign = '</noscript><script>alert("$&")</script> & "$1"';
    const contents = words.contents.map((content: Record<string, unknown>) => ({ ...content, question: sign, seenDifferently: sign, seenDifferentlySources: [{ title: sign, url: 'https://example.org/?a=1&b="2"' }] }));
    const page = withPlain(html, plainPages({ ...words, contents })['/journey/chapter/ch2']);
    const sheet = read(page);
    expect(textOf(sheet.querySelector('.lead'))).toBe(sign);
    expect(sheet.querySelector('script')).toBeNull();
    expect(sheet.querySelector('main .small a')?.getAttribute('href')).toBe('https://example.org/?a=1&b="2"');
  });

  it('stands behind the place of the living page, once, and stays light', () => {
    const page = plainPages(words)['/about'];
    const once = withPlain(html, page);
    expect(once).toContain('<div id="root"></div>\n    <noscript><style>');
    expect(withPlain(once, page)).toBe(once);
    expect(once.replace(/\s*<noscript>[\s\S]*<\/noscript>/, '')).toBe(html);
    expect(() => withPlain('<body></body>', page)).toThrow('#root');
    for (const [route, text] of Object.entries(plainPages(words))) expect((text as string).length, route).toBeLessThan(route === '/atlas' ? 60_000 : 30_000);
  });

  it('is written into the file of every address at the end of a build', async () => {
    const dist = path.join(tmpdir(), 'aion-plain-pages');
    mkdirSync(dist, { recursive: true });
    copyFileSync('index.html', path.join(dist, 'index.html'));
    await writeRouteHeads('.', dist, GITHUB);
    for (const [route, text] of Object.entries(plainPages(words, GITHUB))) {
      expect(readFileSync(path.join(dist, route, 'index.html'), 'utf8').includes(`<noscript>${text}</noscript>`), route).toBe(true);
    }
  });
});
