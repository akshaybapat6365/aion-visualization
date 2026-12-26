import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

interface Rule {
  selector: string;
  /** The conditions around it, such as "@media (max-height: 560px)". */
  inside: string;
  text: string;
}

const SCENES = 'src/app/guided/scenes';

function rulesOf(file: string): Rule[] {
  const css = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const rules: Rule[] = [];
  const open: string[] = [];
  let at = 0;
  for (const sign of css.matchAll(/[{}]/g)) {
    const text = css.slice(at, sign.index).trim();
    at = sign.index + 1;
    if (sign[0] === '{') open.push(text.replace(/\s+/g, ' '));
    else {
      const selector = String(open.pop());
      if (text) rules.push({ selector, inside: open.join(' '), text });
    }
  }
  return rules;
}

const page = rulesOf('src/app/guided/guided.css');
const LOW = '(max-height: 560px)';
const number = (text: string, pattern: RegExp): number => Number(text.match(pattern)?.[1]);

describe('room for a finger', () => {
  test('"What the picture shows" is 40 pixels high and leaves the words around it where they were', () => {
    const [rule] = page.filter(({ selector }) => selector === '.guided__picture summary');
    const line = number(rule.text, /font: \d+ ([\d.]+)rem/) * number(rule.text, /font: \d+ [\d.]+rem\/([\d.]+)/);
    const padding = number(rule.text, /padding: ([\d.]+)rem 0/);
    expect((line + 2 * padding) * 16).toBeGreaterThanOrEqual(40);
    expect(padding + number(rule.text, /margin: (-[\d.]+)rem 0/)).toBeCloseTo(0.35, 2);
  });

  test('the two switches of chapter 3 are 40 pixels high at every size', () => {
    const heights = rulesOf(`${SCENES}/thread/thread.css`)
      .filter(({ selector }) => selector === '.thread-scene__switch button')
      .flatMap(({ text }) => text.match(/min-height: [^;]+/g) ?? []);
    expect(heights).toEqual(['min-height: 2.5rem']);
  });
});

describe('phones on their side', () => {
  const low = page.filter(({ inside }) => inside.includes(LOW));
  const rule = (selector: string): string => low.filter((each) => each.selector === selector).map(({ text }) => text).join(' ');

  test('a heading beside the arrows may take two lines and is never cut in the first', () => {
    const strip = page.filter(({ selector }) => /\.guided__strip-(text|heading)$/.test(selector));
    expect(strip.map(({ text }) => text).join(' ')).not.toMatch(/nowrap|ellipsis/);
    expect(strip.find(({ selector, inside }) => selector === '.guided__strip-text' && !inside)?.text).toContain('-webkit-line-clamp: 2');
    expect(rule('.guided__strip-text')).toContain('display: -webkit-box');
  });

  test('the figure is as high as the window, and the picture takes what its words and controls leave free', () => {
    expect(rule('.guided__figure')).toMatch(/grid-template-rows: auto minmax\(0, 1fr\);[\s\S]*min-height: 100svh/);
    expect(rule('.guided__scene-host')).toContain('height: 100%');
    expect(rule('.guided .guided__scene-host > *')).toMatch(/grid-template-rows: minmax\(0, 1fr\) auto;\s*height: 100%/);
    expect(rule('.guided .guided__scene-host > * > :first-child')).toMatch(/contain: size;\s*height: auto/);
  });

  test('no picture has rows of its own that are stronger than those of the page', () => {
    const pictures = readdirSync(SCENES, { recursive: true }).map(String).filter((file) => file.endsWith('.css'));
    expect(pictures.length).toBeGreaterThan(13);
    for (const file of pictures) {
      for (const { selector, text } of rulesOf(`${SCENES}/${file}`)) {
        if (/grid-template-rows: auto auto/.test(text)) expect(selector, file).toMatch(/^\.[\w-]+$/);
      }
    }
  });
});

describe('the Tab key and a picture that stays at the top of the window', () => {
  /* the room that the browser keeps free for the header */
  const [html] = rulesOf('src/app/styles.css').filter(({ selector }) => selector === 'html');
  const room = 3.25 + number(html.text, /scroll-padding-top: calc\(var\(--guided-header, 3\.25rem\) \+ ([\d.]+)rem\)/);

  test('a control in the picture does not move the page, although the browser keeps room for a header there', () => {
    const strip = page.filter(({ selector }) => selector.includes('.guided__strip-button, .guided a.skip-link'));
    const [, up, down] = strip[0].text.match(/scroll-margin-block: (-[\d.]+)rem ([\d.]+)rem/)!.map(Number);
    /* the arrows stand 0.25rem under the edge of the window */
    expect(0.25 - up).toBeGreaterThanOrEqual(room);
    expect(down).toBe(-up);
    const inside = page.find(({ selector }) => selector === '.guided__scene-host :is(button, input, [tabindex])');
    expect(2.75 - number(String(inside?.text), /scroll-margin-top: (-[\d.]+)rem/)).toBeGreaterThanOrEqual(room - 0.01);
  });

  test('a line of the text stops below the picture, and only where the picture stands above the text', () => {
    expect(page.find(({ selector }) => selector === '.guided__picture summary')?.text).toContain('scroll-margin-top: var(--guided-above)');
    const rooms = page.filter(({ text }) => text.includes('--guided-above:')).map(({ inside, text }) => [inside, text.match(/--guided-above: ([^;]+);/)?.[1]]);
    expect(rooms).toEqual([
      ['', 'calc(var(--guided-chart-height) + 11rem)'],
      ['@container guided (min-width: 960px)', '0rem'],
      [expect.stringContaining(LOW), '0rem'],
      ['@media (max-height: 479.98px) and (max-width: 639.98px)', '0rem'],
    ]);
  });

  test('the header of a chapter leaves the upper edge to the picture until there is room beside the text', () => {
    const places = rulesOf('src/app/components/Header.css')
      .filter(({ selector, text }) => selector.includes('.app-nav--chapter') && /position:/.test(text))
      .map(({ inside, text }) => `${text.match(/position: (\w+)/)?.[1]} ${inside}`.trim());
    expect(places).toEqual(['relative', 'sticky @media (min-width: 61rem)', expect.stringContaining(`relative @media ${LOW}`)]);
  });
});
