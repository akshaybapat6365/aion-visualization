// @vitest-environment jsdom
import { existsSync } from 'node:fs';
import { describe, expect, test, vi } from 'vitest';

import {
  getAdjacentChapters,
  getChapterRoute,
  getChapters,
  getLegacyChapterRedirect,
} from '../../src/app/data/aionData';
import { getChapterContent } from '../../src/app/data/chapterContent';
import { GUIDED_SCENES } from '../../src/app/guided/registry';
import { APP_ROUTES, resolveRoute } from '../../src/app/routes';
import { VIZ_MANIFEST } from '../../src/features/viz-platform/viz-manifest-v3';

describe('Aion framework data contract', () => {
  test('exposes all 14 canonical chapters in reading order', () => {
    const chapters = getChapters();

    expect(chapters).toHaveLength(14);
    expect(chapters.map((chapter) => chapter.id)).toEqual(
      Array.from({ length: 14 }, (_, index) => `ch${index + 1}`),
    );
    expect(chapters[0]).toMatchObject({
      id: 'ch1',
      order: 1,
      title: 'The Ego',
    });
  });

  test('resolves route-safe chapter URLs and legacy redirects', () => {
    expect(getChapterRoute('ch14')).toBe('/journey/chapter/ch14');
    expect(getLegacyChapterRedirect('/chapters/chapter-7.html')).toBe('/journey/chapter/ch7');
    expect(getLegacyChapterRedirect('/not-a-chapter')).toBeNull();
  });

  test('exposes previous and next chapters without wrapping the book sequence', () => {
    expect(getAdjacentChapters('ch1')).toMatchObject({
      previous: null,
      next: { id: 'ch2' },
    });
    expect(getAdjacentChapters('ch14')).toMatchObject({
      previous: { id: 'ch13' },
      next: null,
    });
  });

  test('has a scene for every chapter and for nothing else', () => {
    expect(Object.keys(GUIDED_SCENES)).toEqual(getChapters().map((chapter) => chapter.id));
  });

  test.each(getChapters())('gives $id its route, its text and its scene', async ({ id, title }) => {
    expect(resolveRoute(getChapterRoute(id))).toEqual({ name: 'chapter', params: { chapterId: id } });

    const content = getChapterContent(id);
    expect(content?.title).toBe(title);
    expect(content?.steps.length).toBeGreaterThan(0);

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const { default: createScene } = await GUIDED_SCENES[id]();
    const host = document.createElement('div');
    const scene = createScene(host, { reducedMotion: true, initialStep: 1 });
    // The plates and the browser tests find the step of a picture by this mark.
    const root = host.firstElementChild as HTMLElement;
    expect(root.dataset.step).toBe('2');
    scene.setStep(2);
    expect(root.dataset.step).toBe('3');
    scene.dispose();
    expect(host.childElementCount).toBe(0);
  });

  test('keeps the pictures that the older immersive page asks for', () => {
    expect(Object.keys(VIZ_MANIFEST)).toEqual(getChapters().map((chapter) => chapter.id));
    for (const path of Object.values(VIZ_MANIFEST)) {
      expect(existsSync(`.${path}`), path).toBe(true);
    }
  });
});

describe('Aion framework route contract', () => {
  test('declares one canonical public route table', () => {
    expect(APP_ROUTES.map((route) => route.path)).toEqual([
      '/',
      '/chapters',
      '/atlas',
      '/timeline',
      '/symbols',
      '/about',
      '/journey/chapter/:chapterId',
    ]);
  });

  test('matches chapter, atlas, and fallback routes', () => {
    expect(resolveRoute('/journey/chapter/ch3')).toMatchObject({
      name: 'chapter',
      params: { chapterId: 'ch3' },
    });
    expect(resolveRoute('/journey/chapter/ch5/')).toMatchObject({
      name: 'chapter',
      params: { chapterId: 'ch5' },
    });
    expect(resolveRoute('/atlas')).toMatchObject({ name: 'atlas' });
    expect(resolveRoute('/missing')).toMatchObject({ name: 'home' });
  });

  test('normalizes legacy chapter HTML paths to canonical app routes', () => {
    expect(resolveRoute('/chapters/chapter-12.html')).toMatchObject({
      name: 'chapter',
      params: { chapterId: 'ch12' },
      redirectedFrom: '/chapters/chapter-12.html',
    });
  });
});
