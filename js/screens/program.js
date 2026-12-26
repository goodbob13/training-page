// Страница программы и страница тренера. Порядок один: что делать, сам план, а подробности внизу и свёрнуты.
import { LIMITS } from '../domain.js';
import { LEVEL_SHORT, LIFT, barPanel, button, clock, dayTable, days, esc, half, header, heaviest, isReps, linkify, maxText, more, num, prose, read, readTime, warmupButton, weekButtons, weeks } from '../ui.js';
import { authorsOf, sportOf } from '../catalog.js';

const FIELD = { squat: 'Присед, кг', bench: 'Жим лёжа, кг', deadlift: 'Становая, кг', ohp: 'Жим стоя, кг', front_squat: 'Фронтальный присед, кг',
  clean: 'Взятие, кг', snatch: 'Рывок, кг', pushup: 'Отжимания, раз', pullup: 'Подтягивания, раз', dip: 'Брусья, раз', row: '2 км гребли, мин:с', run: '5 км бега, мин:с' };
const isTime = lift => lift === 'row' || lift === 'run';

export const program = {
  tab: 'catalog',
  sports: ({ params }) => [sportOf(params.key)],

  render(context) {
    const { app, params } = context, { coach } = app, p = coach.catalog.get(params.key), data = coach.catalog.sport(p.sport);
    const mine = coach.state.cycle?.program === p.key, authors = authorsOf(data, p);
    params.week ??= mine ? coach.state.cycle.week : 0;
    return `${header(`${app.backButton()}<div><h1 tabindex="-1">${esc(p.title)}</h1><p>${esc(p.goal)}</p>${authors.length ? `<p class="by">По мотивам: ${authors.map(c => button('who', c.id, esc(c.name), { cls: 'plain' })).join(', ')}</p>` : ''}</div>
        <div class="tiles small">${[[p.dpw, days(p.dpw).split('\u00a0')[1] + ' в неделю'], [p.weekCount, weeks(p.weekCount).split('\u00a0')[1]], [p.minutes.join('–'), 'минут']]
    .map(([value, name]) => `<div><span class="big">${value}</span>${name}</div>`).join('')}</div>
        ${mine ? `<p>Ты сейчас идёшь по этой программе.</p>${button('go', 'today', 'К тренировке', { cls: 'go' })}` : button('take', p.key, 'Выбрать эту программу', { cls: 'go' })}`)}
      <main><section class="band"><div class="in"><h2>Как заниматься</h2>${howTo(p)}</div></section>
      <section class="band soft"><div class="in"><h2>Программа тренировок</h2>
        ${weekButtons(p.weekCount, params.week)}<div id="onbar" class="blue">${onBar(context, p)}</div>${maxFields(coach, p)}
        <div class="days" id="days">${weekPlan(coach, p, params.week)}</div></div></section>
      <section class="band"><div class="in"><h2>Подробнее</h2><div>${details(data, p)}</div></div></section></main>`;
  },

  actions: {
    week: ({ app, params }, n) => { params.week = +n; app.render(); },
    lift: ({ app, params }, i) => { params.lift = +i; app.render(); },
    take: ({ app }, key) => app.coach.state.user ? app.push('setup', { key }) : (app.toast('Сначала пять коротких вопросов'), app.open('welcome')),
    author: ({ app, params }, id) => app.push('author', { sport: sportOf(params.key), id }),
    who: ({ app, params }, id) => app.push('person', { ref: `${sportOf(params.key)}:${id}` }),
  },

  on: {
    input(context, field) {
      const { app, params } = context, lift = field.dataset.max;
      if (!lift) return;
      const value = isTime(lift) ? readTime(field.value) : read(field.value), [low, high] = LIMITS[lift] ?? LIMITS.max;
      if (!(value >= low && value <= high)) return;
      app.coach.enterMax(lift, value);
      const p = app.coach.catalog.get(params.key);
      document.getElementById('onbar').innerHTML = onBar(context, p);
      document.getElementById('days').innerHTML = weekPlan(app.coach, p, params.week);
      document.getElementById('known').textContent = knownText(app.coach, p);
    },
  },
};

function howTo(p) {
  const steps = p.sport === 'hm' ? [p.about, `Расписание: ${p.schedule}.`, p.maxes.length ? 'Повторы в основных движениях уже посчитаны от твоих максимумов.' : '',
    'Буквы А1 и А2 это пара: сделай первое упражнение, коротко отдохни и сразу второе.', '«Запас 2» значит: остановись, когда смог бы сделать ещё 2 чистых повтора.',
    'После тренировки отметь, удалось ли выполнить план. В следующий раз я прибавлю повтор, а на верхней границе подскажу, как усложнить движение.'] : [p.about, p.schedule && `Расписание: ${p.schedule}.`,
    p.maxes.length ? 'Веса на штанге уже посчитаны от твоих максимумов.' : '',
    '«Запас 2» значит: бери такой вес, с которым ты сделал бы ещё 2 повтора.',
    'После тренировки отметь, удалось ли выполнить план. По ответам я пересчитаю веса следующей недели.'];
  return `<ul>${steps.filter(Boolean).map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
}

// ---------- План и веса ----------
/** Максимумы к этой неделе: в идущем цикле от сегодняшних, в остальных программах с первой недели. */
function maxesFor(coach, p, week) {
  const { cycle } = coach.state;
  return coach.maxesAtWeek(p, week, cycle?.program === p.key ? cycle.week : 0);
}

function onBar({ app, params }, p) {
  const { coach } = app, lifts = heaviest(p.weeks[params.week].days.flatMap(d => d.items), maxesFor(coach, p, params.week), coach.step);
  return barPanel(lifts, params.lift ?? 0, coach.step, `, неделя ${params.week + 1}`, app.fresh(params, lifts));
}

function weekPlan(coach, p, number) {
  const maxes = maxesFor(coach, p, number), week = p.weeks[number];
  return `<p class="mut">Неделя ${number + 1}. ${esc(week.phase)}</p>` + week.days.map((day, i) => `<div class="day"><h3>День ${i + 1}. ${esc(day.title)}</h3>${warmupButton(p, number, i)}${dayTable(day, maxes, coach.step)}</div>`).join('');
}

const knownText = (coach, p) => p.maxes.map(x => [x, coach.maxInfo(x).value]).filter(([, value]) => value)
  .map(([x, value]) => `${LIFT[x].toLowerCase()} ${maxText(x, value)}`).join(', ') || 'пока не введены';

function maxFields(coach, p) {
  if (!p.maxes.length) return '';
  const field = lift => {
    const known = coach.state.maxes[lift], { value } = coach.maxInfo(lift);
    const text = !value ? '' : isTime(lift) ? clock(value) : num(isReps(lift) ? Math.round(value) : half(value));
    const mine = known && !['estimated', 'derived'].includes(known.source);
    return `<label>${FIELD[lift]}<input data-max="${lift}" inputmode="${isTime(lift) ? 'text' : 'decimal'}" autocomplete="off" value="${mine ? text : ''}" placeholder="${text ? `≈ ${text}` : ''}"></label>`;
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
    ['Правила цикла', list(data.rules)],
    ['Сколько работы на каждую мышцу', `<div class="vol">${p.vol.map(([name, n, accent]) => `<div class="${accent ? 'e' : ''}"><span>${name}</span><i style="width:${n / most * 100}%"></i><b>${num(n)}</b></div>`).join('')}</div>
      <p>Подходов в неделю, в среднем. ${data.volnote}</p>`],
    p.after && ['Что делать после цикла', `<p>${esc(p.after)}</p>`],
    authors.length && [authors.length > 1 ? 'Чьи это приёмы' : `Чей это подход: ${esc(authors[0].name)}`,
      `${p.own ? '<p>Программа наша, по мотивам подхода, а не копия авторской.</p>' : ''}<div class="row">${authors.map(c => button('author', c.id, esc(c.name))).join('')}</div>`],
    ['Источники и исследования', `${p.src.length ? sources(p.src) : ''}${cards(data.ev.map(([title, text, source, url]) => [title, `${text} [${source}](${url})`]))}
      <h3>Что взято у тренеров для основных программ</h3>${list(data.base)}<h3>Где доказательств мало</h3>${list(data.gaps)}`],
  ];
  return parts.filter(Boolean).map(([title, html]) => more(title, html)).join('');
}

const versions = data => `<p>В плане записана версия «Стандарт». Выбери версию в начале четырёхнедельного блока и не меняй её внутри блока.</p>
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
