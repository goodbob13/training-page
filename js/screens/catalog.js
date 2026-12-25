// Вкладка «Программы»: все 140 программ, тренеры, штанга. Работает и без анкеты.
import { LEVELS, LIMITS } from '../domain.js';
import { LEVEL, barPanel, button, clock, days, dayTable, esc, header, heaviest, lower, num, prose, linkify, read, readTime, sportButtons, weekButtons, weeks } from '../ui.js';
import { sportOf } from '../catalog.js';

const LEAD = { bb: '51 программа и разбор 32 тренеров.', pl: '72 программы и разбор 36 методик.', cf: '17 программ и разбор 42 тренеров.' };
const COACHES = { cf: 42 };
const FIELD = { squat: 'Присед, кг', bench: 'Жим лёжа, кг', deadlift: 'Становая, кг', ohp: 'Жим стоя, кг', front_squat: 'Фронтальный присед, кг',
  clean: 'Взятие, кг', snatch: 'Рывок, кг', pullup: 'Подтягивания, раз', row: '2 км гребли, мин:с', run: '5 км бега, мин:с' };
const FIRST = { bb: 'bb_t_rambod', pl: 'pl_t_sheiko', cf: 'cf_classic' };
const main = ['squat', 'bench', 'deadlift', 'ohp'];

// Что открыто в каждом направлении: способ выбора, уровень, тренер, цель, программа, неделя
const views = {};
const viewOf = sport => views[sport] ??= { by: 'coach', level: '', coach: null, focus: '', key: FIRST[sport], week: 0 };
const common = (sport, p) => sport === 'cf' || !p.coach; // программы без имени тренера; в кроссфите тренеров у программы несколько

function openProgram(data, sport, key) {
  const view = viewOf(sport), program = data.byKey.get(key), author = data.coaches.find(c => c.progs.includes(key));
  Object.assign(view, { key, week: 0, focus: '' });
  if (author && !common(sport, program)) Object.assign(view, { by: 'coach', coach: author.id, level: '' });
  else Object.assign(view, { by: 'level', level: program.level });
}

export const catalog = {
  tab: 'catalog',
  open({ app, params }) {
    if (params.key) params.sport = sportOf(params.key);
    params.sport ??= app.coach.state.wishes.sport;
  },
  sports: ({ params }) => [params.sport],

  render(context) {
    const { app, params } = context, { coach } = app, { sport } = params, data = coach.catalog.sport(sport), view = viewOf(sport);
    if (params.key) { openProgram(data, sport, params.key); delete params.key; }
    view.coach ??= data.coaches.find(c => c.progs.includes(view.key))?.id ?? data.coaches[0].id;
    const author = data.coaches.find(c => c.id === view.coach), byCoach = view.by === 'coach';
    const program = byCoach && !author.progs.length ? null : data.byKey.get(view.key);
    const lifts = sport === 'cf' && program ? Object.keys(FIELD).filter(x => program.maxes.includes(x)) : main;
    params.program = program;
    return `${header(`${app.backButton()}<h1 tabindex="-1">Программы тренировок</h1>${sportButtons('sport', sport)}
        <p>${LEAD[sport]} Выбери программу и неделю: рабочие веса посчитаются от твоих максимумов, как в СРЦ.${coach.state.user ? '' : ' Сейчас стоят цифры для примера, впиши свои.'}</p>
        ${lifts.length ? `<div class="fields">${lifts.map(x => maxField(coach, x)).join('')}</div>` : ''}<div id="onbar">${program ? onBar(context, program, view) : ''}</div>`, { festive: app.festive })}
      <main><section class="band"><div class="in"><h2>Выбери программу</h2>
        <div class="row half">${button('by', 'coach', `По тренерам: ${COACHES[sport] ?? data.coaches.length}`, { pressed: byCoach })}${button('by', 'level', `${data.lvtab}: ${data.programs.filter(p => common(sport, p)).length}`, { pressed: !byCoach })}</div>
        <div class="row half">${byCoach ? button('level', '', 'Все уровни', { pressed: !view.level }) : ''}${LEVELS.map(x => button('level', x, LEVEL[x], { pressed: view.level === x })).join('')}</div>
        ${data.focuses ? `<div class="row half">${[['', 'Любая цель'], ...data.focuses].map(([key, name]) => button('focus', key, name, { pressed: view.focus === key })).join('')}</div>` : ''}
        ${byCoach ? coachPicker(data, view, author) : programPicker(data, sport, view, program)}</div></section>
      ${byCoach ? `<section class="band">${coachCard(data, view, author)}</section>` : ''}
      ${program ? `<section class="band soft" id="about">${programCard(coach, data, program, byCoach)}</section>
        <section class="band"><div class="in">${weekButtons(program.weekCount, view.week)}<div class="days" id="days">${weekPlan(context, program, view)}</div></div></section>` : ''}
      ${reading(data)}</main>`;
  },

  actions: {
    sport: ({ app, params }, sport) => { params.sport = sport; params.lift = 0; return app.render(); },
    by: ({ app, params }, by) => {
      const { data, view } = here(app, params), program = data.byKey.get(view.key);
      Object.assign(view, { by, focus: '', level: by === 'coach' ? '' : program.level });
      if (by === 'level' && !common(params.sport, program)) pick(view, data.programs.find(p => common(params.sport, p) && p.level === program.level) ?? data.programs.find(p => common(params.sport, p)));
      if (by === 'coach') view.coach = data.coaches.find(c => c.progs.includes(view.key))?.id ?? choose(view, data.coaches.find(c => c.progs.length), data);
      app.render();
    },
    level: ({ app, params }, level) => {
      const { data, view } = here(app, params);
      view.level = level;
      if (view.by === 'level') pick(view, data.programs.find(p => common(params.sport, p) && p.level === level && (!view.focus || p.focus === view.focus)));
      app.render();
    },
    focus: ({ app, params }, focus) => {
      const { data, view } = here(app, params);
      view.focus = focus;
      if (view.by === 'level' && focus) pick(view, data.programs.find(p => common(params.sport, p) && p.level === view.level && p.focus === focus));
      app.render();
    },
    coach: ({ app, params }, id) => { const { data, view } = here(app, params); choose(view, data.coaches.find(c => c.id === id), data); app.render(); },
    program: ({ app, params }, key) => { const { data, view } = here(app, params); pick(view, data.byKey.get(key)); params.lift = 0; app.render(); },
    week: ({ app, params }, n) => { here(app, params).view.week = +n; app.render(); },
    lift: ({ app, params }, i) => { params.lift = +i; app.render(); },
    take: ({ app }, key) => app.coach.state.user ? app.push('setup', { key }) : (app.toast('Сначала пять коротких вопросов'), app.open('welcome')),
  },

  on: {
    input(context, field) {
      const { app, params } = context, lift = field.dataset.max;
      if (!lift) return;
      const value = lift === 'row' || lift === 'run' ? readTime(field.value) : read(field.value), [low, high] = LIMITS[lift] ?? LIMITS.max;
      if (!(value >= low && value <= high)) return;
      app.coach.enterMax(lift, value);
      const view = viewOf(params.sport);
      if (!params.program) return;
      document.getElementById('onbar').innerHTML = onBar(context, params.program, view);
      document.getElementById('days').innerHTML = weekPlan(context, params.program, view);
    },
  },
};

const here = (app, params) => ({ data: app.coach.catalog.sport(params.sport), view: viewOf(params.sport) });
const pick = (view, program) => { if (program) Object.assign(view, { key: program.key, week: 0 }); };
function choose(view, author, data) {
  view.coach = author.id;
  const key = author.progs.find(k => !view.level || data.byKey.get(k).level === view.level) ?? author.progs[0];
  if (key) pick(view, data.byKey.get(key));
  return author.id;
}

function maxField(coach, lift) {
  const known = coach.state.maxes[lift], shown = coach.maxInfo(lift).value;
  const text = !shown ? '' : lift === 'row' || lift === 'run' ? clock(shown) : num(Math.round(shown * 2) / 2);
  const mine = known && !['estimated', 'derived'].includes(known.source);
  return `<label>${FIELD[lift]}<input data-max="${lift}" inputmode="${lift === 'row' || lift === 'run' ? 'text' : 'decimal'}" autocomplete="off" value="${mine ? text : ''}" placeholder="${text ? `≈ ${text}` : ''}"></label>`;
}

/** Максимумы к этой неделе: в идущем цикле от сегодняшних, в остальных программах с первой недели. */
function maxesFor(coach, program, week) {
  const { cycle } = coach.state;
  return coach.maxesAtWeek(program, week, cycle?.program === program.key ? cycle.week : 0);
}

function onBar({ app, params }, program, view) {
  const { coach } = app, lifts = heaviest(program.weeks[view.week].days.flatMap(d => d.items), maxesFor(coach, program, view.week), coach.step);
  return barPanel(lifts, params.lift ?? 0, coach.step, `, неделя ${view.week + 1}`, app.fresh(params, lifts))
    || '<p>На этой неделе программы нет движений с расчётом от максимума. Вес подбирай по запасу повторов.</p>';
}

function weekPlan({ app }, program, view) {
  const { coach } = app, maxes = maxesFor(coach, program, view.week), week = program.weeks[view.week];
  return `<h2>Неделя ${view.week + 1}. ${esc(week.phase)}</h2>` + week.days.map((day, i) => `<div class="day"><h3>День ${i + 1}. ${esc(day.title)}</h3>${dayTable(day, maxes, coach.step)}</div>`).join('');
}

function coachPicker(data, view, author) {
  const suits = key => { const p = data.byKey.get(key); return (!view.focus || p.focus === view.focus) && (!view.level || p.level === view.level); };
  const list = data.coaches.filter(c => c.progs.length ? c.progs.some(suits) : !view.level && !view.focus);
  return `<div class="pick c">${list.map(c => button('coach', c.id, `${esc(c.name)}<small>${esc(c.small)}${c.progs.length === 1 ? `, ${days(data.byKey.get(c.progs[0]).dpw)}` : ''}</small>`, { pressed: c === author })).join('')
    || '<p>На этом уровне с такой целью программ по тренерам нет. Посмотри соседнюю вкладку.</p>'}</div>`;
}

const programPicker = (data, sport, view, program) => `<div class="pick">${data.programs.filter(p => common(sport, p) && p.level === view.level && (!view.focus || p.focus === view.focus))
  .map(p => button('program', p.key, `${esc(p.title)}<small>${days(p.dpw)} в неделю, ${p.kind ? `${p.kind}, ` : ''}${weeks(p.weekCount)}</small>`, { pressed: p === program })).join('')}</div>`;

const sources = list => list.map(([title, url]) => `<a href="${esc(url)}">${esc(title)}</a>`).join(', ');
const cards = list => `<div class="cx">${list.map(([title, text]) => `<div>${title ? `<h3>${esc(title)}</h3>` : ''}${prose(text)}</div>`).join('')}</div>`;

function coachCard(data, view, author) {
  return `<div class="in"><h2>${esc(author.name)}</h2>${author.who ? `<p>${esc(author.who)}.</p>` : ''}${cards(author.cards)}<p>Источники: ${sources(author.src)}</p>
    ${author.progs.length > 1 ? `<h3>Программы с его приёмами</h3><div class="row">${author.progs.map(k => button('program', k, esc(data.byKey.get(k).title), { pressed: k === view.key })).join('')}</div>`
      : author.progs.length ? '' : '<p>Отдельной программы по этому подходу нет.</p>'}</div>`;
}

function programCard(coach, data, p, byCoach) {
  const most = Math.max(...p.vol.map(v => v[1])), mine = coach.state.cycle?.program === p.key;
  const facts = [['Цель', p.goal], ['Уровень', `${lower(LEVEL[p.level])}, ${weeks(p.weekCount)}, ${days(p.dpw)} в неделю`], ['Расписание', p.schedule],
    ['Одна тренировка', `примерно ${p.minutes.join('–')} минут`], ['После цикла', p.after]].filter(f => f[1]);
  return `<div class="in"><h2>${byCoach ? 'Программа: ' : ''}${esc(p.title)}</h2><p>${esc(p.about)}</p>
    ${mine ? `<p><b>Ты сейчас идёшь по этой программе.</b></p><div>${button('go', 'today', 'К тренировке')}</div>` : button('take', p.key, 'Начать эту программу', { cls: 'go' })}
    <dl>${facts.map(([name, text]) => `<div><dt>${name}</dt><dd>${esc(text)}</dd></div>`).join('')}</dl>
    ${p.own ? '<p>Программа наша, по мотивам подхода, а не копия авторской.</p>' : ''}${cards(p.cards)}
    <h3>Работа в неделю, подходов</h3><div class="vol">${p.vol.map(([name, n, accent]) => `<div class="${accent ? 'e' : ''}"><span>${name}</span><i style="width:${n / most * 100}%"></i><b>${num(n)}</b></div>`).join('')}</div>
    <p>В среднем за неделю. ${data.volnote}</p>${p.src.length ? `<p>Источники: ${sources(p.src)}.</p>` : ''}</div>`;
}

function reading(data) {
  const list = items => `<ul>${items.map(x => `<li>${linkify(x)}</li>`).join('')}</ul>`;
  const part = (title, html, soft) => `<section class="band${soft ? ' soft' : ''}"><div class="in"><h2>${title}</h2>${html}</div></section>`;
  const versions = data.versions && part('Три версии комплекса', `<p>В плане записана версия «Стандарт». Выбери версию в начале четырёхнедельного блока и не меняй её внутри блока.</p>
    <table class="stack"><thead><tr><th>Движение</th><th>Лайт</th><th>Стандарт</th><th>Про</th></tr></thead><tbody>${data.versions.map(r => `<tr><td>${esc(r[0])}</td><td data-l="Лайт">${esc(r[1])}</td><td data-l="Стандарт">${esc(r[2])}</td><td data-l="Про">${esc(r[3])}</td></tr>`).join('')}</tbody></table>`);
  return (versions || '') + part('Как вести цикл', list(data.rules), true)
    + part('На чём это основано', `<div class="cx">${data.ev.map(([title, text, source, url]) => `<div><h3>${esc(title)}</h3><p>${esc(text)}</p><a href="${esc(url)}">${esc(source)}</a></div>`).join('')}</div>`)
    + part('Что взято у тренеров для основных программ', `${list(data.base)}<h2>Где доказательств мало</h2>${list(data.gaps)}`, true);
}
