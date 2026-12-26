// Схемы на экранах: картинка в списке, кнопка упражнения и движение.
import { VIEWS } from './poses.js';
import { draw, figure, phaseAt } from './figure.js';
import { button, esc } from './ui.js';

export const muscles = x => Object.fromEntries([...x.main.map(m => [m, 1]), ...x.help.map(m => [m, 2])]);
/** Самая показательная фаза, для неподвижной картинки. */
const best = view => Math.min(1, view.poses.length - 1);
/** Картинка для списка. moving: движется, пока видна на экране. */
export const thumb = (x, moving = false) => `<span class="thumb"${moving && !still.matches ? ` data-move="${x.view}"` : ''} aria-hidden="true">${figure(VIEWS[x.view], best(VIEWS[x.view]), muscles(x), '')}</span>`;
export const exerciseButton = x => button('open', x.id, `${thumb(x)}<span><b>${esc(x.name)}</b><small>${esc(x.gear)}</small></span>`, { cls: 'card' });

export const still = matchMedia('(prefers-reduced-motion: reduce)');
const FRAME = 40; // мс между кадрами, когда на экране много схем
let started = 0;

/** Двигает все схемы с пометкой data-move, пока они есть на экране. Вызывается при отрисовке экрана. */
export function play() {
  const turn = ++started, from = performance.now(), shown = new WeakMap();
  let last = 0;
  const step = now => {
    const places = turn === started ? document.querySelectorAll('[data-move]') : [];
    if (!places.length) return;
    if (places.length === 1 || now - last >= FRAME) {
      last = now;
      for (const place of places) {
        const box = place.getBoundingClientRect(), view = VIEWS[place.dataset.move], phase = phaseAt(view, now - from);
        if (box.bottom < 0 || box.top > innerHeight || phase === shown.get(place)) continue;
        place.querySelector('.fig g').innerHTML = draw(view, phase);
        shown.set(place, phase);
      }
    }
    requestAnimationFrame(step);
  };
  setTimeout(() => requestAnimationFrame(step), 60); // экран сначала должен появиться
}
