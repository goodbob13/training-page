// План дня для тех, кто только начинает: карточки с картинками вместо таблицы. Слова собирает js/plain.js.
import { exerciseOf } from '../base.js';
import { loadWords, restWords, setsWords, techWords, tipWords } from '../plain.js';
import { thumb } from '../shapes.js';
import { aimText, button, esc, metconHtml, swapLine } from '../ui.js';

export function plainDay(program, day, coach) {
  const maxes = coach.shownMaxes(), home = program.sport === 'hm';
  return `<div class="exs">${day.items.map((item, i) => item.metcon ? circuit(item, i, maxes, coach) : card(day.items, i, { home, maxes, step: coach.step, coach })).join('')}</div>`;
}

function card(items, i, { home, maxes, step, coach }) {
  const item = items[i], x = exerciseOf(item.name), tech = techWords(items, i, home), aim = coach.aim(item);
  const final = !items.slice(i + 1).some(next => next.kind === 'test' && next.base === item.base); // проверка в несколько подходов
  const [name, load] = loadWords(item, { maxes, step, coach, card: x, final });
  return `<div class="ex"><div class="t">${x ? thumb(x) : ''}<div><h3>${i + 1}. ${esc(item.name)}</h3><p class="do">${item.skip ? 'Сегодня не делаем' : setsWords(item, maxes)}</p>${swapLine(item, i, coach)}</div></div>${item.skip ? '' : `
    <dl><dt>${name}</dt><dd>${load}</dd><dt>Отдых</dt><dd>${restWords(items, i, home)}</dd>${tech ? `<dt>Приём</dt><dd>${esc(tech)}</dd>` : ''}${item.tip ? `<dt>Важно</dt><dd>${esc(tipWords(item.tip))}</dd>` : ''}</dl>
    ${aim ? aimText(item, aim) : ''}`}${button('exercise', item.name, 'Как делать', { cls: 'how' })}</div>`;
}

function circuit(item, i, maxes, coach) {
  const { metcon, tip } = item;
  const several = metcon.work.length > 1, title = several ? 'Комплекс: движения по кругу' : metcon.label || 'Комплекс'; // «Быстрая ходьба, 20 минут» это не круг
  return `<div class="ex mc"><div class="t"><div><h3>${i + 1}. ${esc(title)}</h3>${several && metcon.label ? `<p class="do">${esc(metcon.label)}</p>` : ''}</div></div>
    <div class="work">${metconHtml(metcon, maxes, coach.step)}${tip ? `<p>${esc(tipWords(tip))}</p>` : ''}${swapLine(item, i, coach)}</div></div>`;
}
