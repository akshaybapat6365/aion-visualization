/* The parts of the page that the picture is made of: the panel with its canvas and its words, and the control below it. */

import { LABEL_FONT, Layer, SVG_NS } from '../../sceneKit';
import { PLANET_STEP, STEP_COUNT } from './chart';
import type { SceneState } from './chart';
import { PLANET_MEETINGS } from './skyData';
import { FIRST_YEAR, LAST_DAY, LAST_YEAR, dateOnDay, formatYear, planetsOnDay, regionOfSpringPoint } from './skyMath';

export const STEP_SUMMARIES = [
  'A page of an old star atlas with the constellation of the Fishes: an upright first fish and a heavier, level second fish, tied by a braided cord to a knot. The Ram and the Water Carrier lie in gray at the edges. Below lies the harbor of Alexandria at night, where a kneeling figure has scratched the sign of the fish into the quay in gold. A gold spring point stands on the Sun’s yearly path at AD 1.',
  'The same sky with the dashed equator of the sky, which crosses the Sun’s path at the gold spring point. Below, the Earth is drawn as a globe on a slanting axis whose tip runs along a circle. When the year changes, the axis turns, the equator slides and the gold point wanders along the Sun’s path.',
  'A close view of the cord between the fishes with the paths of Jupiter and Saturn through 7 BC. A small king goes with Jupiter and an old man with a sickle goes with Saturn. Three medals mark their meetings of May 29, October 1 and December 5. Below, a scholar of the fifteenth century stands at his window with an open book and an instrument for the stars.',
  'The whole constellation with the equator of the sky for AD 1. A gold line along the upright first fish meets the equator at a right angle, a pale line runs along the level second fish. Below, the Farnese Atlas kneels and carries the globe of the sky, on which the two fishes appear mirrored, as seen from outside.',
  'The gold spring point has moved west along the cord, and dated marks stand on the Sun’s path from St Benedict to the followers of Joachim. Below lies a mountain land with a monastery and the abbot Joachim writing. The ground between its two sides opens into a gulf while the year runs through the eleventh century.',
  'A close view of the heavy second fish with the Water Carrier as a whole figure at the right. Dated marks on the Sun’s path show the Reformation, Jung’s dates for the Water Carrier and its border. On the ground stand a church door with a sheet nailed to it, a telescope and a person of today who looks up. What the year has reached is drawn bright, the rest waits in gray.',
];

export interface Controls {
  root: HTMLDivElement;
  chart: HTMLDivElement;
  canvas: HTMLCanvasElement;
  svg: SVGSVGElement;
  stepLayers: Layer[];
  markerLayer: Layer;
  playButton: HTMLButtonElement;
  slider: HTMLInputElement;
  /** Sets the control to the step: years, or the months of 7 BC. */
  sync(step: number, reducedMotion: boolean): void;
  /** Writes the line under the picture. */
  report(state: SceneState, step: number, playing: boolean): void;
}

export function buildControls(host: HTMLElement): Controls {
  const root = document.createElement('div');
  root.className = 'fishes';

  const chart = document.createElement('div');
  chart.className = 'fishes__chart';
  const canvas = document.createElement('canvas');
  canvas.className = 'fishes__canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('xmlns', SVG_NS);
  svg.setAttribute('role', 'img');
  svg.setAttribute('class', 'fishes__svg');
  svg.setAttribute('font-family', LABEL_FONT);
  chart.append(canvas, svg);

  const stepLayers = Array.from({ length: STEP_COUNT }, (_, index) => new Layer(svg, `step-${index + 1}`));
  const markerLayer = new Layer(svg, 'spring-point');

  const controls = document.createElement('div');
  controls.className = 'fishes__controls';
  const readout = document.createElement('p');
  readout.className = 'fishes__readout';
  const readoutValue = document.createElement('strong');
  const readoutText = document.createElement('span');
  readout.append(readoutValue, readoutText);

  const row = document.createElement('div');
  row.className = 'fishes__row';
  const playButton = document.createElement('button');
  playButton.type = 'button';
  playButton.className = 'fishes__play';
  const sliderId = `fishes-control-${Math.random().toString(36).slice(2, 8)}`;
  const sliderLabel = document.createElement('label');
  sliderLabel.className = 'fishes__slider-label';
  sliderLabel.htmlFor = sliderId;
  const slider = document.createElement('input');
  slider.type = 'range';
  slider.id = sliderId;
  slider.className = 'fishes__slider';

  row.append(playButton, sliderLabel, slider);
  controls.append(readout, row);
  root.append(chart, controls);
  host.appendChild(root);

  function sync(step: number, reducedMotion: boolean): void {
    const planets = step === PLANET_STEP;
    slider.min = String(planets ? 0 : FIRST_YEAR);
    slider.max = String(planets ? LAST_DAY : LAST_YEAR);
    slider.step = planets ? '1' : '10';
    sliderLabel.textContent = planets ? 'Months of 7 BC' : 'Year';
    slider.setAttribute('aria-label', planets ? 'Day in the year 7 BC' : 'Year of the spring point');
    playButton.hidden = reducedMotion;
    svg.setAttribute('aria-label', STEP_SUMMARIES[step]);
    root.setAttribute('data-step', String(step + 1));
  }

  function report(state: SceneState, step: number, playing: boolean): void {
    if (step === PLANET_STEP) {
      const date = dateOnDay(state.day);
      const meeting = PLANET_MEETINGS.find((entry) => Math.abs(entry.day - state.day) <= 2.5);
      const apart = (meeting ? meeting.separation : planetsOnDay(state.day).separation).toFixed(2);
      readoutValue.textContent = date;
      readoutText.textContent = meeting ? `Jupiter passes Saturn, ${apart}° apart.` : `Jupiter and Saturn stand ${apart}° apart.`;
      slider.value = String(Math.round(state.day));
      slider.setAttribute('aria-valuetext', `${date}, Jupiter and Saturn ${apart} degrees apart`);
    } else {
      const year = Math.round(state.year);
      const region = regionOfSpringPoint(year);
      readoutValue.textContent = formatYear(year);
      readoutText.textContent = `The spring point stands in ${region}.`;
      slider.value = String(year);
      slider.setAttribute('aria-valuetext', `${formatYear(year)}, spring point in ${region}`);
    }
    playButton.textContent = playing ? 'Pause' : 'Play';
    playButton.setAttribute('aria-pressed', playing ? 'true' : 'false');
  }

  return { root, chart, canvas, svg, stepLayers, markerLayer, playButton, slider, sync, report };
}
