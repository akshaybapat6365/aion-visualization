/*
 * The stonework of the strip, as small tiles that repeat: the rail with the
 * degrees of the wheel, unrolled, and a fluted column between two plates.
 */

const GRAY = '#a7a29a';
const DIM = '#7b766c';

const tile = (width: number, height: number, body: string, stretch = false): string =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"${stretch ? ' preserveAspectRatio="none"' : ''} fill="none" stroke-linecap="round">${body}</svg>`,
  )}")`;

const stroke = (path: string, width: number, color = GRAY): string => `<path d="${path}" stroke="${color}" stroke-width="${width}"/>`;
const round = (value: number): number => Math.round(value * 100) / 100;

/** Two lines with the marks of a scale between them: three short ones, one long one. */
function rail(up: boolean): string {
  const at = (y: number): number => (up ? y : 20 - y);
  const short = [6, 12, 18].map((x) => `M${x} ${at(13)}V${at(9.4)}`).join('');
  return tile(
    24,
    20,
    stroke(`M0 ${at(2)}H24`, 1.6) + stroke(`M0 ${at(5.6)}H24`, 0.7, DIM) + stroke(short, 0.8, DIM) + stroke(`M0 ${at(13)}V${at(5.6)}M24 ${at(13)}V${at(5.6)}`, 0.9) + stroke(`M0 ${at(13)}H24`, 0.7, DIM) + stroke(`M0 ${at(18)}H24`, 1.1),
  );
}

/** Where the edges of the flutes stand on a round shaft, seen from the front. */
const FLUTES = Array.from({ length: 11 }, (_, index) => round(15 + 10.2 * Math.sin(((index - 5) * 15.5 * Math.PI) / 180)));
/** Lines in the hollows of the side that lies in shadow. */
const SHADE = FLUTES.slice(5, -1).flatMap((x, index) => {
  const wide = FLUTES[index + 6] - x;
  return index < 2 ? [round(x + wide * 0.62)] : [round(x + wide * 0.36), round(x + wide * 0.7)];
});

function shaft(): string {
  const lines = (list: readonly number[]): string => list.map((x) => `M${x} 0V40`).join('');
  return tile(30, 40, stroke(lines(FLUTES.slice(1, -1)), 0.8) + stroke(lines(SHADE), 0.55, DIM) + stroke('M4.6 0V40', 1) + stroke('M25.4 0V40', 1.9), true);
}

/** The head of the column; the foot is the same thing upside down. */
function head(up: boolean): string {
  const y = (value: number): number => round(up ? value : 34 - value);
  const arches = FLUTES.slice(0, -1).map((x, index) => {
    const wide = FLUTES[index + 1] - x;
    return `M${x} ${y(34)}V${y(29)}Q${round(x + wide / 2)} ${y(29 - Math.min(3.4, wide))} ${round(x + wide)} ${y(29)}V${y(34)}`;
  }).join('');
  const bowl = [0, 1, 2, 3].map((row) => {
    const k = row / 4;
    const half = 13.4 - 5.2 * k ** 1.7;
    return `M${round(15 - half * 0.2)} ${y(9.4 + row * 2)}H${round(15 + half)}`;
  }).join('');
  return tile(
    30,
    34,
    stroke(arches, 0.8) +
      stroke(`M.8 ${y(1)}H29.2V${y(7)}H.8Z`, 1.2) +
      stroke(`M12 ${y(3)}H28M16 ${y(5)}H28`, 0.6, DIM) +
      stroke(`M1.8 ${y(7)}C1.8 ${y(13)} 5.4 ${y(15)} 6.4 ${y(18)}`, 0.9) +
      stroke(`M28.2 ${y(7)}C28.2 ${y(13)} 24.6 ${y(15)} 23.6 ${y(18)}`, 1.8) +
      stroke(bowl, 0.6, DIM) +
      stroke(`M5 ${y(18)}H25Q27 ${y(20)} 25 ${y(22)}H5Q3 ${y(20)} 5 ${y(18)}Z`, 1) +
      stroke(`M14 ${y(20)}H25`, 0.6, DIM),
  );
}

export const FRIEZE_TILES = {
  '--rail-top': rail(true),
  '--rail-foot': rail(false),
  '--column-head': head(true),
  '--column-shaft': shaft(),
  '--column-foot': head(false),
} as const;
