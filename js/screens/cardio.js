// Карточка кардиотренировки: схема по времени, пульс под возраст, как делать, честная оценка.
import { cardios, exercises } from '../base.js';
import { KINDS, level, maxPulse, minutesOf, pulseRange, pulseZones, unroll } from '../cardio.js';
import { figure } from '../figure.js';
import { VIEWS } from '../poses.js';
import { muscles, play, still, thumb } from '../shapes.js';
import { button, esc, header, linkify, minutes as minutesText, num, plural } from '../ui.js';

const AGELESS = 'Укажи возраст в профиле, и я посчитаю твой пульс.';
const profileLink = `<p>${button('go', 'profile', 'Указать возраст', { cls: 'plain' })}</p>`;
/** Откуда взялись цифры пульса, словами. */
const limitText = age => `Я посчитал это для твоего возраста: ${plural(age, 'год', 'года', 'лет')}. В этом возрасте сердце обычно разгоняется не быстрее ${plural(maxPulse(age), 'удара', 'ударов', 'ударов')} в минуту. У тебя предел может быть ударов на 10 выше или ниже, поэтому следи и за дыханием.`;
export const ageOf = ({ state }) => state.user ? new Date().getFullYear() - state.user.birth : null;

export const timeOf = x => x.time ?? minutesText(minutesOf(x.plan));
export const cardioButton = x => button('cardio', x.id, `${thumb(x)}<span><b>${esc(x.name)}</b><small>${esc(timeOf(x))}. ${esc(x.goal)}</small></span>`, { cls: 'card' });

export const cardio = {
  tab: 'base',
  ready: () => Promise.all([cardios.load(), exercises.load()]),

  render({ app, params }) {
    const x = cardios.get(params.id), age = ageOf(app.coach);
    if (!still.matches) play();
    return `${header(`${app.backButton()}<div><h1 tabindex="-1">${esc(x.name)}</h1><p>${esc(x.goal)}</p></div>
        <div class="tiles small facts"><div><b>${esc(timeOf(x))}</b><small>${x.plan.length ? 'вся тренировка' : 'без отдельной тренировки'}</small></div><div><b>${esc(x.gear)}</b><small>что нужно</small></div></div>`)}<main>
      ${x.plan.length ? `<section class="band"><div class="in"><h2>План тренировки</h2>${chart(x)}${parts(x, age)}
        ${age === null ? `<p class="mut">${AGELESS} А пока ориентируйся на дыхание.</p>${profileLink}` : `<p class="mut">Пульс указан в ударах за минуту. ${limitText(age)}</p>`}</div></section>` : ''}
      <section class="band soft"><div class="in show"><div class="stage"${still.matches ? '' : ` data-move="${x.view}"`}>${figure(VIEWS[x.view], 0, muscles(x), `Схема: ${esc(x.name)}`)}</div>
        <div class="side"><h2>Как делать</h2><ol class="steps">${x.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol></div></div></section>
      <section class="band"><div class="in"><h2>Кому и как часто</h2><dl class="terms">${[['Кому', x.who], ['Как часто', x.week], ['Если ещё тренируешься с весом', x.mix], ['Как прибавлять', x.grow]].map(([name, text]) => `<dt>${name}</dt><dd>${esc(text)}</dd>`).join('')}</dl>
        ${x.hard ? '<p class="note">Давно без тренировок? Сначала 6–8 недель ходьбы или лёгкого кардио. При болезни сердца, боли в груди, обмороках или сильной одышке сначала к врачу. Закружилась голова или давит в груди: остановись.</p>' : ''}</div></section>
      <section class="band soft"><div class="in"><h2>Насколько это работает</h2><p>${esc(x.sense)}</p><p class="mut">Источники: ${x.src.map(([name, url]) => linkify(`[${name}](${url})`)).join(', ')}.</p></div></section></main>`;
  },
};

const FEEL = { low: 'можешь говорить целыми фразами', mid: 'получается сказать только пару слов', top: 'говорить не получается' };
const effort = part => part[1] === null ? (part[2] > 95 ? 'за пульсом не следи' : level(part[2]) === 'low' ? 'отдышись' : 'по ощущениям, за пульсом не следи') : null;
const length = minutes => minutes < 1 ? `${Math.round(minutes * 60)} сек` : `${num(minutes < 5 ? minutes : Math.round(minutes))} мин`;

/** Что за чем идёт: время, название, пульс и ощущение. */
function parts({ plan }, age) {
  return `<ol class="parts">${plan.map(([times, list]) => `<li>${times > 1 ? `<b class="times">${times} ${times % 10 > 1 && times % 10 < 5 && (times < 10 || times > 20) ? 'раза' : 'раз'}</b>` : ''}<div>${list.map(part =>
    `<div class="part"><i class="${level(part[2])}"></i><span><b>${length(part[0])}. ${esc(part[3])}</b><small>${part[1] === null ? effort(part) : `${age === null ? '' : `пульс ${pulseRange(part, age)}, `}${FEEL[level(part[2])]}`}</small></span></div>`).join('')}</div></li>`).join('')}</ol>`;
}

/** Столбики: ширина это время, высота это нагрузка. */
function chart(x) {
  const list = unroll(x.plan), total = list.reduce((sum, [m]) => sum + m, 0), W = 600, H = 120;
  let at = 0;
  const bars = list.map(([minutes, , high]) => {
    const width = minutes / total * W, height = Math.max(14, (high - 40) / 60 * (H - 8)), bar = `<rect class="${level(high)}" x="${at.toFixed(1)}" y="${(H - height).toFixed(1)}" width="${Math.max(1.5, width - 1.5).toFixed(1)}" height="${height.toFixed(1)}" rx="${Math.min(3, width / 3).toFixed(1)}"/>`;
    at += width;
    return bar;
  }).join('');
  return `<figure class="load-chart"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Нагрузка по времени: ${esc(list.length > 12 ? plural(list.length, 'отрезок', 'отрезка', 'отрезков') : list.map(p => p[3]).join(', '))}">${bars}</svg><figcaption><span>0</span><span>чем выше столбик, тем тяжелее</span><span>${Math.round(total)} мин</span></figcaption></figure>`;
}

/** Содержимое раздела «Кардио» в базе. */
export function cardioList(coach) {
  const age = ageOf(coach), zones = age !== null && pulseZones(age);
  const zone = (key, name) => `<dt class="${key}">${name}<small>${FEEL[key]}</small></dt><dd>${zones ? zones[key] : ''}</dd>`;
  return `<div class="note"><p><b>С чего начать.</b> Для здоровья хватает 150 минут спокойного кардио в неделю: например, пять раз по полчаса. Начни с ходьбы. Когда 30–40 минут даются легко, попробуй интервалы: в них быстрые отрезки чередуются со спокойными.</p>
      <p><b>${zones ? 'Твой пульс, ударов в минуту' : 'Как понять, что темп верный'}</b></p>
      <dl class="zones">${zone('low', 'Легко')}${zone('mid', 'Тяжело')}${zone('top', 'Очень тяжело')}</dl>
      <p class="mut">${zones ? limitText(age) : AGELESS}</p>${zones ? '' : profileLink}</div>
    ${Object.entries(KINDS).map(([kind, name]) => `<h3>${name}</h3><div class="cards">${cardios.items.filter(x => x.kind === kind).map(cardioButton).join('')}</div>`).join('')}`;
}
