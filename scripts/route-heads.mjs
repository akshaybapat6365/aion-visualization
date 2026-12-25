// Gives every address of the site its own title, description and picture, so that a shared link
// (in a message, in a search result) shows the page it leads to. Runs at the end of every build.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const SITE = 'https://aion-jung.vercel.app';
export const PAGES = [
  ['/chapters', 'The Fourteen Chapters', "One engraved plate and one question for each chapter of C. G. Jung’s Aion."],
  ['/atlas', 'Ideas', 'Every term of the book in plain words, as a star chart that one can walk through.'],
  ['/timeline', 'Timeline', 'Two thousand years of the age of the Fishes, from the birth of Christ to the year of the book.'],
  ['/symbols', 'Symbols', 'Fish, serpent, lion, stone: the great symbols of the book and the two sides of each.'],
  ['/about', 'About', 'What this book says, how these pages tell it, and where others disagree with Jung.'],
];

const escape = (text) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * Writes the words of one page into the head of index.html.
 * @param {string} html
 * @param {{ route: string, title: string, text: string, picture?: string, alt?: string }} page
 */
export function headFor(html, { route, title, text, picture, alt }) {
  const put = (page, name, value) => {
    const tag = new RegExp(`(<meta (?:name|property)="${name}" content=")[^"]*(")`);
    if (!tag.test(page)) throw new Error(`index.html has no ${name}`);
    return page.replace(tag, (_, before, after) => before + escape(value) + after);
  };
  let page = html.replace(/<title>[^<]*<\/title>/, `<title>${escape(`Aion: ${title}`)}</title>`);
  for (const name of ['og:title', 'twitter:title']) page = put(page, name, `Aion: ${title}`);
  for (const name of ['description', 'og:description', 'twitter:description']) page = put(page, name, text);
  page = put(page, 'og:url', SITE + route);
  if (picture) {
    for (const name of ['og:image', 'twitter:image']) page = put(page, name, SITE + picture);
    page = put(page, 'og:image:alt', alt);
  }
  return page;
}

export async function writeRouteHeads(root, dist) {
  const read = async (name) => JSON.parse(await readFile(path.join(root, 'src/data/aion-core', name), 'utf8')).chapters;
  const [chapters, contents] = await Promise.all([read('chapters.json'), read('chapter-content.json')]);
  const html = await readFile(path.join(dist, 'index.html'), 'utf8');
  const pages = PAGES.map(([route, title, text]) => ({ route, title, text }));
  for (const chapter of chapters) {
    pages.push({
      route: `/journey/chapter/${chapter.id}`,
      title: chapter.title,
      text: contents.find((content) => content.id === chapter.id)?.question ?? chapter.summary,
      picture: `/share/${chapter.id}.jpg`,
      alt: `The engraved plate of chapter ${chapter.order}, ${chapter.title}.`,
    });
  }
  for (const page of pages) {
    const file = path.join(dist, page.route, 'index.html');
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, headFor(html, page));
  }
  return pages.length;
}

export function routeHeads() {
  let config;
  return {
    name: 'aion-route-heads',
    apply: 'build',
    configResolved(resolved) {
      config = resolved;
    },
    async closeBundle() {
      await writeRouteHeads(config.root, path.resolve(config.root, config.build.outDir));
    },
  };
}
