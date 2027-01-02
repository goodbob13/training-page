// Страница программы и страница тренера. Порядок один: что делать, сам план, а подробности внизу и свёрнуты.
import { LIMITS, STRENGTH } from '../domain.js';
import { LEVEL_SHORT, LIFT, barPanel, button, clock, dayTable, days, esc, half, header, heaviest, isReps, linkify, maxText, minutes, more, num, paceNote, plural, prose, read, readTime, tableHelp, tipBand, warmupButton, weekButtons, weeks } from '../ui.js';
import { authorsOf, sportOf } from '../catalog.js';
import { plainProgram } from '../directions.js';
import { muscleText, phaseText } from '../words.js';
import { erasedText, mistake } from './maxes.js';
import { choose } from './start.js';

const FIELD = { squat: 'Присед, кг', bench: 'Жим лёжа, кг', deadlift: 'Становая, кг', ohp: 'Жим стоя, кг', front_squat: 'Фронтальный присед, кг',
  clean: 'Взятие, кг', snatch: 'Рывок, кг', pushup: 'Отжимания, раз', pullup: 'Подтягивания, раз', dip: 'Брусья, раз', row: '2 км гребли, мин:с', run: '5 км бега, мин:с' };
const isTime = lift => lift === 'row' || lift === 'run';

export const program = {
  tab: 'catalog',
  sports: ({ params }) => [sportOf(params.key)],

  render(context) {
    const { app, params } = context, { coach } = app, p = coach.catalog.get(params.key), data = coach.catalog.sport(p.sport);
    const mine = coach.state.cycle?.program === p.key, authors = authorsOf(data, p), plain = params.plain && plainProgram(p);
    params.week ??= mine ? coach.state.cycle.week : 0;
    const title = plain ? `<div>${mine ? '' : '<p>Советую программу</p>'}<h1 tabindex="-1">${esc(plain.title)}</h1></div><p>${esc(plain.lead)}</p>`
      : `<div><h1 tabindex="-1">${esc(p.title)}</h1><p>${esc(p.goal)}</p>${authors.length ? `<p class="by">По мотивам: ${authors.map(c => button('who', c.id, esc(c.name), { cls: 'plain' })).join(', ')}</p>` : ''}</div>`;
    return `${header(`${app.backButton()}${title}${paceNote(p, coach.state.user && coach.level)}
        <div class="tiles small">${[[p.dpw, `${plain ? plural(p.dpw, 'раз', 'раза', 'раз').split('\u00a0')[1] : days(p.dpw).split('\u00a0')[1]} в неделю`], [p.weekCount, weeks(p.weekCount).split('\u00a0')[1]], [p.minutes.join('–'), minutes(...p.minutes).split('\u00a0')[1]]]
    .map(([value, name]) => `<div><span class="big">${value}</span>${name}</div>`).join('')}</div>
        ${mine ? `<p>Ты сейчас идёшь по этой программе.</p>${button('go', 'today', 'К тренировке', { cls: 'go' })}` : button('take', p.key, plain ? 'Начать заниматься' : 'Выбрать эту программу', { cls: 'go' })}`)}
      <main>${plain && !mine ? tipBand(coach) : ''}${plain ? inPlainWords(p, plain) : `<section class="band"><div class="in"><h2>Как заниматься</h2>${howTo(p)}</div></section>`}
      <section class="band soft"><div class="in"><h2>Программа тренировок</h2>
        ${weekButtons(p.weekCount, params.week)}<div id="onbar" class="on-bar">${onBar(context, p)}</div>${maxFields(coach, p)}
        <div class="days" id="days">${weekPlan(context, p)}</div></div></section>
      <section class="band"><div class="in"><h2>Подробнее</h2><div>${details(data, p)}</div></div></section></main>`;
  },

  actions: {
    week: ({ app, params }, n) => { params.week = +n; app.render(); },
    lift: ({ app, params }, i) => { params.lift = +i; app.render(); },
    take: ({ app }, key) => choose(app, key),
    author: ({ app, params }, id) => app.push('author', { sport: sportOf(params.key), id }),
    who: ({ app, params }, id) => app.push('person', { ref: `${sportOf(params.key)}:${id}` }),
  },

  on: {
    input(context, field) {
      const lift = field.dataset.max;
      if (!lift) return;
      const value = readMax(lift, field.value), erased = !field.value.trim() && field.defaultValue;
      context.params.typed = value ? { [lift]: value } : erased ? { [lift]: context.app.coach.guessMax(lift).value } : {}; // стёр свою цифру: считаем от прикидки
      redraw(context);
    },
    /** Записываем, когда человек закончил набирать: иначе от «100», стёртого до «10», остался бы максимум 10 кг. */
    blur(context, field) {
      const { app, params } = context, lift = field.dataset.max, { typed } = params;
      if (!lift || !typed) return;
      params.typed = null;
      const value = typed[lift], text = field.value.trim();
      if (text === field.defaultValue) return redraw(context); // вернул как было
      if (!text) {
        app.coach.eraseMax(lift);
        field.defaultValue = '';
        field.placeholder = hint(app.coach.maxInfo(lift).value, lift);
        app.toast(erasedText(app.coach, lift));
      } else if (value) { app.coach.enterMax(lift, value); field.defaultValue = text; } else {
        field.value = field.defaultValue;
        app.toast(mistake(lift));
      }
      redraw(context);
    },
  },
};

/** Максимум из поля или null, если там пусто или ошибка. */
function readMax(lift, text) {
  const value = isTime(lift) ? readTime(text) : read(text), [low, high] = LIMITS[lift] ?? LIMITS.max;
  return value >= low && value <= high ? isReps(lift) ? Math.round(value) : value : null;
}

const drawn = new WeakMap();
/** Меняет только веса: поле, в котором человек пишет, остаётся на месте. */
function redraw(context) {
  const { app: { coach }, params } = context, p = coach.catalog.get(params.key);
  document.getElementById('onbar').innerHTML = onBar(context, p);
  const days = document.getElementById('days'), plan = weekPlan(context, p);
  if (drawn.get(days) !== plan) days.innerHTML = plan; // то же самое не перерисовываем: человек мог как раз нажимать там кнопку
  drawn.set(days, plan);
  document.getElementById('known').textContent = knownText(coach, p, params.typed);
}

// ---------- Простыми словами ----------
const ICONS = {
  bar: '<path d="M4 17h26M9 10v14M25 10v14M5 13v8M29 13v8"/>', move: '<circle cx="17" cy="7" r="3.5"/><path d="M17 11v9M17 13l-8 4M17 13l8 4M17 20l-5 9M17 20l5 9"/>',
  ask: '<path d="M5 6h24v17H16l-6 6v-6H5z"/><path d="m12 14 4 4 7-8"/>', warm: '<path d="M17 4c1 6 8 8 8 16a8 8 0 0 1-16 0c0-4 3-5 4-9 2 1 3 3 3 5 2-3 2-8 1-12z"/>',
};

function inPlainWords(p, { road }) {
  const load = p.sport === 'hm' ? ['Скажу, сколько раз', 'и когда упражнение пора усложнить'] : p.maxes.some(x => STRENGTH.includes(x)) ? ['Посчитаю вес', 'и покажу, какие блины надеть на штангу']
    : ['Подскажу вес', 'запиши его после тренировки, и в следующий раз я скажу, пора ли прибавить'];
  const does = [['bar', ...load], ['move', 'Покажу каждое упражнение', 'движущейся картинкой, с частыми ошибками'], ['warm', 'Соберу разминку', 'под упражнения этого дня'], ['ask', 'Спрошу, получилось ли', 'и подстрою следующие тренировки']];
  return `<section class="band"><div class="in"><h2>Что я сделаю за тебя</h2><div class="does">${does.map(([icon, title, text]) =>
    `<div><svg viewBox="0 0 34 34" aria-hidden="true">${ICONS[icon]}</svg><p><b>${title}</b><small>${text}</small></p></div>`).join('')}</div></div></section>
    <section class="band"><div class="in"><h2>Как пройдут ${weeks(p.weekCount)}</h2><div class="road">${road.map(([number, text]) =>
    `<div><b>${number}<small>${number.includes('–') ? 'недели' : 'неделя'}</small></b><p>${text}</p></div>`).join('')}</div>
      <p class="mut">В каталоге эта программа называется «${esc(p.title)}». План по дням и подробности ниже, читать их сейчас не обязательно.</p></div></section>`;
}

function howTo(p) {
  const steps = p.sport === 'hm' ? [p.about, `Расписание: ${p.schedule}.`, p.maxes.length ? 'Повторы в главных упражнениях я уже посчитал от твоего лучшего подхода.' : '',
    'Буквы А1 и А2 это пара: сделай первое упражнение, коротко отдохни и сразу второе.', '«Запас 2 повтора» значит: остановись, когда смог бы сделать ещё 2 чистых повтора.',
    'После тренировки отметь, удалось ли выполнить план. В следующий раз я прибавлю повтор, а когда их станет достаточно, подскажу, как сделать упражнение труднее.'] : [p.about, p.schedule && `Расписание: ${p.schedule}.`,
    p.maxes.length ? 'Веса на штанге я уже посчитал от твоих максимумов. Максимум это самый большой вес, который ты можешь поднять один раз.' : '',
    '«Запас 2 повтора» значит: бери такой вес, с которым ты сделал бы ещё 2 повтора.',
    'После тренировки отметь, удалось ли выполнить план. По ответам я пересчитаю веса следующей недели.'];
  return `<ul>${steps.filter(Boolean).map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
}

// ---------- План и веса ----------
/** Максимумы к этой неделе: в идущем цикле от сегодняшних, в остальных программах с первой недели. */
function maxesFor({ app: { coach }, params }, p) {
  const { cycle } = coach.state;
  return coach.maxesAtWeek(p, params.week, cycle?.program === p.key ? cycle.week : 0, params.typed ?? {});
}

function onBar(context, p) {
  const { app, params } = context, { coach } = app, lifts = heaviest(p.weeks[params.week].days.flatMap(d => d.items), maxesFor(context, p), coach.step);
  return barPanel(lifts, params.lift ?? 0, coach.step, `, неделя ${params.week + 1}`, app.fresh(params, lifts));
}

function weekPlan(context, p) {
  const { coach } = context.app, { week: number } = context.params, maxes = maxesFor(context, p), week = p.weeks[number];
  return `<p class="mut">Неделя ${number + 1}. ${esc(phaseText(week.phase))}</p>` + week.days.map((day, i) => `<div class="day"><h3>День ${i + 1}. ${esc(day.title)}</h3>${warmupButton(p, number, i)}${dayTable(day, maxes, coach.step)}</div>`).join('') + tableHelp(week.days);
}

const knownText = (coach, p, typed) => p.maxes.map(x => [x, typed && x in typed ? typed[x] : coach.maxInfo(x).value]).filter(([, value]) => value)
  .map(([x, value]) => `${LIFT[x].toLowerCase()} ${maxText(x, value)}`).join(', ') || 'пока не введены';

const maxField = (lift, value) => !value ? '' : isTime(lift) ? clock(value) : num(isReps(lift) ? Math.round(value) : half(value));
const hint = (value, lift) => value ? `≈ ${maxField(lift, value)}` : '';

function maxFields(coach, p) {
  if (!p.maxes.length) return '';
  const field = lift => {
    const known = coach.state.maxes[lift], { value } = coach.maxInfo(lift);
    const mine = known && !['estimated', 'derived'].includes(known.source);
    return `<label>${FIELD[lift]}<input data-max="${lift}" inputmode="${isTime(lift) ? 'text' : 'decimal'}" autocomplete="off" value="${mine ? maxField(lift, value) : ''}" placeholder="${hint(value, lift)}"></label>`;
  };
  return `<details class="more" data-open="maxes"><summary><span>${p.sport === 'hm' ? 'Повторы' : 'Веса'} посчитаны от максимумов: <span id="known">${esc(knownText(coach, p))}</span>. Изменить</span></summary>
    <div class="inside"><div class="fields">${p.maxes.map(field).join('')}</div></div></details>`;
}

// ---------- Подробности ----------
const list = items => `<ul>${items.map(x => `<li>${linkify(x)}</li>`).join('')}</ul>`;
const sources = items => list(items.map(([title, url]) => `[${title}](${url})`));
const cards = items => `<div class="cx">${items.map(([title, text]) => `<div>${title ? `<h3>${esc(title)}</h3>` : ''}${prose(text)}</div>`).join('')}</div>`;

function details(data, p) {
  const most = Math.max(...p.vol.map(v => v[1])), authors = authorsOf(data, p);
  const parts = [
    p.cards.length && ['Особенности программы', cards(p.cards)],
    data.versions && ['Три версии комплекса', versions(data)],
    ['Правила программы', list(data.rules)],
    ['Сколько работы на каждую мышцу', `<div class="vol">${p.vol.map(([name, n, accent]) => `<div class="${accent ? 'e' : ''}"><span>${muscleText(name)}</span><i style="width:${n / most * 100}%"></i><b>${num(n)}</b></div>`).join('')}</div>
      <p>Подходов в неделю, в среднем. ${data.volnote}</p>`],
    p.after && ['Что делать после программы', `<p>${esc(p.after)}</p>`],
    authors.length && [authors.length > 1 ? 'Чьи это приёмы' : `Чей это подход: ${esc(authors[0].name)}`,
      `${p.own ? '<p>Программа наша, по мотивам подхода, а не копия авторской.</p>' : ''}<div class="row">${authors.map(c => button('author', c.id, esc(c.name))).join('')}</div>`],
    ['Источники и исследования', `${p.src.length ? sources(p.src) : ''}${cards(data.ev.map(([title, text, source, url]) => [title, `${text} [${source}](${url})`]))}
      <h3>Что взято у тренеров для основных программ</h3>${list(data.base)}<h3>Где доказательств мало</h3>${list(data.gaps)}`],
  ];
  return parts.filter(Boolean).map(([title, html]) => more(title, html)).join('');
}

const versions = data => `<p>В плане записана версия «Стандарт». Выбери версию и не меняй её четыре недели.</p>
  <table class="stack"><thead><tr><th>Движение</th><th>Лайт</th><th>Стандарт</th><th>Про</th></tr></thead><tbody>${data.versions
  .map(r => `<tr><td>${esc(r[0])}</td><td data-l="Лайт">${esc(r[1])}</td><td data-l="Стандарт">${esc(r[2])}</td><td data-l="Про">${esc(r[3])}</td></tr>`).join('')}</tbody></table>`;

// ---------- Тренер ----------
export const author = {
  tab: 'catalog',
  sports: ({ params }) => [params.sport],

  render({ app, params }) {
    const data = app.coach.catalog.sport(params.sport), who = data.coaches.find(c => c.id === params.id);
    const programs = who.progs.map(key => data.byKey.get(key));
    return `${header(`${app.backButton()}<div><h1 tabindex="-1">${esc(who.name)}</h1>${who.who ? `<p>${esc(who.who)}</p>` : ''}<p>${button('who', who.id, 'Кто это', { cls: 'plain' })}</p></div>`)}<main>
      <section class="band"><div class="in"><h2>${programs.length > 1 ? 'Программы' : 'Программа'}</h2>
        <div class="pick">${programs.map(p => button('program', p.key, `<b>${esc(p.title)}</b><small>${days(p.dpw)} в неделю, ${weeks(p.weekCount)}, уровень ${LEVEL_SHORT[p.level]}</small>`)).join('')}</div></div></section>
      <section class="band soft"><div class="in"><h2>Чем интересен</h2>${cards(who.cards.slice(0, 2))}
        ${who.cards.length > 2 ? more('Исследования и что изменили мы', cards(who.cards.slice(2))) : ''}${more('Источники', sources(who.src))}</div></section></main>`;
  },

  actions: {
    program: ({ app }, key) => app.push('program', { key }),
    who: ({ app, params }, id) => app.push('person', { ref: `${params.sport}:${id}` }),
  },
};
