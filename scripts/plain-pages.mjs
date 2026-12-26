// Every page once more for readers without JavaScript: one column with the words of that page, in the
// order in which the page tells them. route-heads.mjs writes it into the <noscript> of each address.

/** The names in the header. */
export const NAMES = [
  ['/', 'Home'],
  ['/chapters', 'Chapters'],
  ['/atlas', 'Ideas'],
  ['/timeline', 'Timeline'],
  ['/symbols', 'Symbols'],
  ['/about', 'About'],
];

export const escape = (text) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** "¶127 to 128 and ¶145 to 147" */
export function places(ranges) {
  const parts = ranges.map(([from, to = from]) => (to === from ? `¶${from}` : `¶${from} to ${to}`));
  return parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
}

/* The typefaces and the black paper come from the style sheet of the site, which needs no scripts. */
const STYLE = `
.plain { max-width: 40.5rem; margin: auto; padding: 0.75rem 1.25rem 6rem; color: #cfc8ba; font: 1.1875rem/1.65 var(--font-body); }
.plain nav, .plain summary, .plain .over, .plain .small { font: 1rem/1.5 var(--font-ui); }
.plain nav { display: flex; flex-wrap: wrap; gap: 0 1.5rem; }
.plain main nav { justify-content: space-between; margin-top: 3.5rem; padding-top: 1rem; border-top: 1px solid rgba(212, 175, 55, 0.38); }
.plain nav a { padding-block: 0.5rem; }
.plain nav [aria-current] { color: #f4f0e8; text-decoration-color: #d4af37; }
.plain h1, .plain h2, .plain h3 { margin: 3.5rem 0 0.75rem; color: #f4f0e8; font: 500 1.875rem/1.15 var(--font-display); }
.plain h1 { margin-top: 3rem; font-size: clamp(2.5rem, 2rem + 2.4vw, 3.25rem); }
.plain h3 { margin-top: 2.25rem; font-size: 1.375rem; }
.plain p { margin: 0 0 1rem; }
.plain .over { margin: 3.5rem 0 0.375rem; color: #d4af37; }
.plain .over + * { margin-top: 0; }
.plain .lead { color: #f4f0e8; font-size: 1.3125rem; line-height: 1.5; }
.plain a { color: #ffe39c; text-decoration-thickness: 1px; text-underline-offset: 0.25em; }
.plain h2 a { text-decoration-color: rgba(212, 175, 55, 0.55); }
.plain img { display: block; width: 100%; height: auto; margin: 2rem 0; }
.plain summary { padding-block: 0.5rem; text-decoration: underline; text-decoration-color: #d4af37; text-underline-offset: 0.35em; cursor: pointer; }
.plain ul, .plain ol { margin: 0 0 1rem; padding: 0; list-style: none; }
.plain ul li { padding-left: 1rem; text-indent: -1rem; }
.plain dt { color: #f4f0e8; font-weight: 600; }
.plain dd { margin: 0 0 1rem; }
`;

/**
 * The words of every address, ready for its <noscript>.
 * @returns {Record<string, string>}
 */
export function plainPages({ chapters, contents, plates, ideas, events, symbols, about }, base = '/') {
  const root = base.replace(/\/$/, '');
  const link = (route, words, more = '') => `<a href="${escape(root + route)}"${more}>${escape(words)}</a>`;
  const route = (number) => `/journey/chapter/ch${number}`;
  const p = (text, look = '') => `<p${look && ` class="${look}"`}>${escape(text)}</p>`;
  const inOrder = [...chapters].sort((a, b) => a.order - b.order);
  const toChapter = (number) => link(route(number), `Chapter ${number}: ${inOrder[number - 1].title}`);
  const toChapters = (numbers) => `<ul class="small">${[...numbers].sort((a, b) => a - b).map((number) => `<li>${toChapter(number)}</li>`).join('')}</ul>`;
  const textOf = (number) => contents.find(({ id }) => id === `ch${number}`);

  const list = inOrder
    .map(({ order, title }) => `<li><p class="over">Chapter ${order}</p><h2>${link(route(order), title)}</h2>${p(textOf(order).question)}</li>`)
    .join('');

  const mains = {
    '/': `<h1>Aion</h1>${p('A living picture book of C. G. Jung’s work on the self and the age of the Fishes.', 'lead')}<ol>${list}</ol>`,
    '/chapters': `<h1>The fourteen chapters</h1><ol>${list}</ol>`,
    '/atlas': `<h1>Ideas</h1>${ideas.groups.map(ideaGroup).join('')}`,
    '/timeline': `<h1>Two thousand years</h1><ol>${[...events].sort((a, b) => a.year - b.year).map(event).join('')}</ol>`,
    '/symbols': `<h1>Symbols</h1>${symbols.map(symbol).join('')}`,
    '/about': `<h1>About</h1>${['book', 'jung', 'howToRead', 'howChecked'].map((part) => section(about[part])).join('')}${disagreements()}${section(about.readOn)}`,
  };
  for (const { order } of inOrder) mains[route(order)] = chapter(textOf(order));

  function chapter({ id, number, title, paragraphs, question, answer, steps, terms, seenDifferently, seenDifferentlySources }) {
    const plate = `${escape(root)}/plates/${id}`;
    const step = ({ heading, text, picture, paragraphs: from }, index) =>
      `<section id="step-${index + 1}"><p class="over">Step ${index + 1}</p><h2>${escape(heading)}</h2>${p(text)}<details><summary>What the picture shows</summary>${p(picture)}</details>${p(`Aion, ${places(from)}`, 'small')}</section>`;
    const near = [['Previous', number - 1, 'prev'], ['Next', number + 1, 'next']].filter(([, to]) => inOrder[to - 1]);
    return [
      p(`Chapter ${number} · Aion, ${places([paragraphs])}`, 'over'),
      `<h1>${escape(title)}</h1>`,
      p(question, 'lead'),
      `<img src="${plate}-small.webp" srcset="${plate}-small.webp 960w, ${plate}.webp 1600w" sizes="(min-width: 40.5rem) 38rem, 92vw" width="640" height="480" alt="${escape(steps[plates[id] - 1].picture)}">`,
      `<h2>The short answer</h2>${answer.split(/\n{2,}/).filter(Boolean).map((text) => p(text)).join('')}`,
      steps.map(step).join(''),
      `<h2>Key terms</h2><dl>${terms.map(({ term, meaning }) => `<dt>${escape(term)}</dt><dd>${escape(meaning)}</dd>`).join('')}</dl>`,
      `<h2>Seen differently</h2>${p(seenDifferently)}`,
      `<ul class="small">${seenDifferentlySources.map(({ title: name, url }) => `<li><a href="${escape(url)}">${escape(name)}</a></li>`).join('')}</ul>`,
      `<nav aria-label="Previous and next chapter">${near.map(([way, to, rel]) => link(route(to), `${way} chapter: ${inOrder[to - 1].title}`, ` rel="${rel}"`)).join('')}</nav>`,
    ].join('');
  }

  function ideaGroup({ id: group, name, sentence }) {
    return `<h2>${escape(name)}</h2>${p(sentence)}${ideas.ideas.filter((idea) => idea.group === group).map(idea).join('')}`;
  }

  function idea({ id, name, short, meaning, inAion, paragraphs, neighbours, chapters: numbers }) {
    const next = neighbours.map(({ id: other, words }) => `<li>${escape(words)} <a href="#${other}">${escape(ideas.ideas.find((each) => each.id === other).name)}</a></li>`);
    return `<section id="${id}"><h3>${escape(name)}</h3>${p(short, 'lead')}${p(meaning)}${p(inAion)}${p(`Aion, ${places(paragraphs.map((number) => [number]))}`, 'small')}${p(`${name} …`)}<ul>${next.join('')}</ul>${toChapters(numbers)}</section>`;
  }

  function event({ id, date, title, what, why, chapter: number, step, paragraphs, general }) {
    const from = link(`${route(number)}#step-${step}`, `Chapter ${number}, step ${step}: ${textOf(number).steps[step - 1].heading}`);
    return `<li id="${id}"><p class="over">${escape(date)}</p><h2>${escape(title)}</h2>${p(what)}${p(why)}<p class="small">${from}<br>Aion, ${places(paragraphs.map((place) => [place]))}${general ? '<br>This event is general knowledge' : ''}</p></li>`;
  }

  function symbol({ id, name, question, bright, dark, forJung, chapters: numbers }) {
    const side = (label, { title, text }) => `<p class="over">${label}</p><h3>${escape(title)}</h3>${p(text)}`;
    return `<section id="${id}"><h2>${escape(name)}</h2>${p(question, 'lead')}${side('The bright side', bright)}${side('The dark side', dark)}${p(forJung)}${toChapters(numbers)}</section>`;
  }

  function section({ heading, paragraphs }) {
    return `<h2>${escape(heading)}</h2>${paragraphs.map((text) => p(text)).join('')}`;
  }

  function disagreements() {
    const { heading, items } = about.disagreements;
    return `<h2>${escape(heading)}</h2>${items.map(({ title, text, chapter: number }) => `<h3>${escape(title)}</h3>${p(text)}<p class="small">${toChapter(number)}</p>`).join('')}`;
  }

  const names = (here) => NAMES.map(([to, name]) => link(to, name, to === here ? ' aria-current="page"' : '')).join('');
  return Object.fromEntries(Object.entries(mains).map(([here, main]) => [
    here,
    `<style>${STYLE}</style><div class="plain"><nav aria-label="Pages">${names(here)}</nav><main>${main}</main></div>`,
  ]));
}

/** Puts the words of a page behind the place where the scripts build it. A browser with scripts never shows them. */
export function withPlain(html, words) {
  const place = /(<div id="root"><\/div>)(\s*<noscript>[\s\S]*<\/noscript>)?/;
  if (!place.test(html)) throw new Error('index.html has no #root');
  return html.replace(place, (_, target) => `${target}\n    <noscript>${words}</noscript>`);
}
