import { useEffect, useRef } from 'react';

import type { Palette } from '../guided/scenes/aion/engrave';
import { clampWeight } from './vignettes';
import type { Vignette } from './vignettes';

const INKS: Palette = { line: '#f4f0e8', shade: '#a7a29a', accent: '#d4af37', accentShade: '#a98a2f', cover: '#000', gap: '#000' };
const LETTERS = "'Aion Fraunces', serif";

function print(canvas: HTMLCanvasElement, picture: Vignette): void {
  const wide = canvas.clientWidth;
  const pen = wide ? canvas.getContext('2d') : null;
  if (!pen) return;
  const dense = Math.min(3, window.devicePixelRatio || 1);
  const scale = wide / picture.width;
  canvas.width = Math.round(wide * dense);
  canvas.height = Math.round(picture.height * scale * dense);
  pen.scale(scale * dense, scale * dense);
  picture.draw(clampWeight(scale)).draw(pen, INKS);
  const { word } = picture;
  if (!word) return;
  pen.fillStyle = INKS.accent;
  pen.font = `500 ${word.size}px ${LETTERS}`;
  pen.textAlign = 'center';
  pen.fillText(word.text, word.x, word.y);
}

/** One of the small engravings, drawn when it comes near the window. Without a label it is an ornament. */
export default function Engraving({ picture, label, className = '' }: { picture: Vignette; label?: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || typeof IntersectionObserver !== 'function') return undefined;
    let near = false;
    let printed = 0;
    let gone = false;
    const draw = (): void => {
      if (gone || !near || canvas.clientWidth === printed) return;
      printed = canvas.clientWidth;
      print(canvas, picture);
    };
    const start = (): void => {
      if (picture.word && document.fonts) document.fonts.load(`500 40px ${LETTERS}`, picture.word.text).then(draw, draw);
      else draw();
    };
    const sight = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        near = true;
        sight.disconnect();
        start();
      },
      { rootMargin: '400px' },
    );
    sight.observe(canvas);
    window.addEventListener('resize', draw);
    return () => {
      gone = true;
      sight.disconnect();
      window.removeEventListener('resize', draw);
    };
  }, [picture]);

  return (
    <canvas
      ref={ref}
      className={`engraving ${className}`.trim()}
      style={{ aspectRatio: `${picture.width} / ${picture.height}` }}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    />
  );
}
