import fs from 'node:fs';
import path from 'node:path';

const repoRoot = process.cwd();
const violations = [];

function read(relativePath) {
  const absolutePath = path.join(repoRoot, relativePath);
  if (!fs.existsSync(absolutePath)) {
    violations.push(`${relativePath} (missing)`);
    return '';
  }
  return fs.readFileSync(absolutePath, 'utf8');
}

function readChapters(relativePath) {
  const content = read(relativePath);
  return content ? JSON.parse(content).chapters : [];
}

function requireIncludes(relativePath, requiredSnippets) {
  const content = read(relativePath);
  for (const snippet of requiredSnippets) {
    if (!content.includes(snippet)) {
      violations.push(`${relativePath} (missing ${snippet})`);
    }
  }
}

for (let chapterNumber = 1; chapterNumber <= 14; chapterNumber += 1) {
  const chapterPath = `chapters/chapter-${chapterNumber}.html`;
  requireIncludes(chapterPath, [
    'data-compat-redirect="chapter-shell"',
    `var chapterId = 'ch${chapterNumber}'`,
    "sessionStorage.setItem('aion-spa-redirect', target)",
    "var target = '/journey/chapter/' + chapterId",
    "window.location.replace('../')",
  ]);
}

const appShellRedirects = new Map([
  ['chapters/index.html', '/chapters'],
  ['src/atlas/index.html', '/atlas'],
  ['src/timeline.html', '/timeline'],
  ['src/symbols.html', '/symbols'],
  ['about.html', '/about'],
  ['journey/chapter/index.html', '/journey/chapter/'],
]);

for (const [relativePath, target] of appShellRedirects) {
  requireIncludes(relativePath, [
    'data-compat-redirect="app-shell"',
    "sessionStorage.setItem('aion-spa-redirect'",
    target,
  ]);
}

requireIncludes('src/app/App.tsx', [
  '<Shell>',
  "path={routePath('chapter')}",
  '<GuidedChapterPage',
  'LegacyChapterRedirect',
]);

requireIncludes('src/app/routes.ts', [
  "name: 'chapter', path: '/journey/chapter/:chapterId'",
  'const legacyRedirect',
]);

// Every chapter has its entry in the reading order, its text and its scene.
const registryPath = 'src/app/guided/registry.ts';
const registry = read(registryPath);
const chaptersPath = 'src/data/aion-core/chapters.json';
const chapters = readChapters(chaptersPath);
const contentPath = 'src/data/aion-core/chapter-content.json';
const contents = readChapters(contentPath);

for (let chapterNumber = 1; chapterNumber <= 14; chapterNumber += 1) {
  const id = `ch${chapterNumber}`;
  if (!chapters.some((chapter) => chapter.id === id && chapter.order === chapterNumber)) {
    violations.push(`${chaptersPath} (missing ${id})`);
  }
  if (!contents.find((chapter) => chapter.id === id)?.steps?.length) {
    violations.push(`${contentPath} (missing the steps of ${id})`);
  }
  const scene = registry.match(new RegExp(`\\b${id}: \\(\\) => import\\('\\./(.+)'\\)`))?.[1];
  if (!scene) violations.push(`${registryPath} (missing ${id} scene registration)`);
  else if (!fs.existsSync(path.join(repoRoot, 'src/app/guided', `${scene}.ts`))) {
    violations.push(`src/app/guided/${scene}.ts (missing, scene of ${id})`);
  }
}

if (violations.length > 0) {
  console.error('Chapter shell CI check failed. Legacy or canonical routes are inconsistent:\n' + violations.join('\n'));
  process.exit(1);
}

console.log('Chapter shell CI check passed. Legacy entrypoints route into the canonical React chapter shell.');
