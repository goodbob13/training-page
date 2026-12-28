// Вкладка «Программы»: поиск (find.js), направление, фильтры и список. Сама программа открывается отдельной страницей.
import { options } from '../domain.js';
import { authorsOf } from '../catalog.js';
import { DIRECTIONS } from '../directions.js';
import { closeFind, findActions, findBox, findOn, findResults, finding, prepareFind } from './find.js';
import { homeActions, homeFilter } from './home.js';
import { FOCUS, SPORT, ask, button, days, esc, facet, header, levelButtons, portrait, programCard, sportButtons } from '../ui.js';

const SHOWN = 12;
// Что выбрано в каждом направлении. Живёт, пока открыто приложение
const views = {};
const viewOf = (coach, sport) => views[sport] ??= { by: 'goal', level: coach.state.user ? coach.level : 'beginner', focus: null, days: null, all: false };

export const programButton = (p, data, action = 'program') => {
  const author = p.coach && data && authorsOf(data, p)[0];
  return programCard(action, p, author && !p.title.includes(author.name) ? author.name : '');
};
export const goalChoices = (sport, focuses) => Object.entries(FOCUS[sport]).filter(([key]) => focuses.includes(key));
export const dayChoices = counts => counts.map(n => [n, days(n)]);

export const catalog = {
  tab: 'catalog',
  open: ({ app, params }) => {
    if (!params.sport) closeFind(); // пришли по кнопке меню, а не «Назад» из программы
    params.sport ??= app.coach.state.wishes.sport;
    prepareFind(app);
  },
  sports: ({ params }) => [params.sport],

  render({ app, params }) {
    const { coach } = app, { sport } = params, data = coach.catalog.sport(sport);
    const view = viewOf(coach, sport);
    // Пока ищут, направления и фильтры спрятаны, а не убраны: строка поиска остаётся на месте вместе с клавиатурой
    const browse = finding() ? 'data-browse hidden' : 'data-browse';
    return `${header(`<h1 tabindex="-1">Программы</h1>${findBox()}<div class="browse" ${browse}>${sportButtons('sport', sport)}<p>${DIRECTIONS[sport].short}</p></div>`)}<main><section class="band"><div class="in" id="hits">${findResults({ app, params })}</div><div class="in" ${browse}>
      <div class="pair" role="group" aria-label="Как искать">${button('by', 'goal', 'По цели', { pressed: view.by === 'goal' })}${button('by', 'coach', 'По тренеру', { pressed: view.by === 'coach' })}</div>
      ${view.by === 'coach' ? byCoach(data) : sport === 'hm' ? homeFilter(coach, view) : levelButtons(view.level) + byGoal(data, sport, view)}</div></section></main>`;
  },

  on: findOn,

  actions: {
    ...homeActions,
    ...findActions,
    sport: ({ app, params }, sport) => { params.sport = sport; return app.render(); },
    by: (context, by) => change(context, { by }),
    level: (context, level) => change(context, { level, all: false }),
    focus: (context, focus) => change(context, { focus: focus || null, all: false }),
    days: (context, n) => change(context, { days: +n || null, all: false }),
    all: context => change(context, { all: true }),
    person: ({ app }, id) => app.push('person', { id }),
    program: ({ app }, key) => app.push('program', { key }),
    author: ({ app, params }, id) => app.push('author', { sport: params.sport, id }),
  },
};

function change({ app, params }, fields) {
  Object.assign(viewOf(app.coach, params.sport), fields);
  return app.render();
}

function byGoal(data, sport, view) {
  const found = options(data.programs.filter(p => p.level === view.level), view);
  Object.assign(view, { focus: found.focus, days: found.days });
  const list = view.all ? found.programs : found.programs.slice(0, SHOWN), hidden = found.programs.length - list.length;
  return `${facet('Цель', 'focus', goalChoices(sport, found.focuses), found.focus, 'Любая')}
    ${facet('Тренировок в неделю', 'days', dayChoices(found.dayCounts), found.days, 'Сколько угодно')}
    <h2>Подходит: ${found.programs.length}</h2><div class="pick">${list.map(p => programButton(p, data)).join('')}</div>
    ${hidden > 0 ? `<div>${button('all', '', `Показать ещё ${hidden}`)}</div>` : ''}`;
}

// ---------- Программы направления для нового человека ----------
/** Сначала опыт, потом цель, дни и список. Без анкеты: о себе спросим, когда программа выбрана. */
export const list = {
  tab: 'catalog',
  sports: ({ params }) => [params.sport],

  render({ app, params }) {
    const { sport } = params, { coach, draft } = app, view = viewOf(coach, sport), level = draft.level === 'new' ? 'beginner' : draft.level;
    const top = `${app.backButton()}<div class="hero">${portrait(sport)}<h1 tabindex="-1">${SPORT[sport][0]}</h1></div><h3>Опыт тренировок</h3>${levelButtons(level)}`;
    if (!level) return ask(`${top}<p>${DIRECTIONS[sport].what}</p>`);
    Object.assign(view, { level });
    return `${header(top)}<main><section class="band"><div class="in">${sport === 'hm' ? homeFilter(coach, view, false) : byGoal(coach.catalog.sport(sport), sport, view)}</div></section></main>`;
  },

  actions: {
    ...catalog.actions,
    level: (context, level) => { Object.assign(context.app.draft, { level, guess: false }); return change(context, { level, all: false }); },
  },
};

const byCoach = data => `<div class="pick c">${data.coaches.filter(c => c.progs.length)
  .map(c => button('author', c.id, `<b>${esc(c.name)}</b><small>${esc(c.small)}</small>`)).join('')}</div>`;
