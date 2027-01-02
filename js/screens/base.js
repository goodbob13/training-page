// Вкладка «База»: поиск по упражнениям и людям, карточка упражнения со схемой и карточка спортсмена или тренера. Кардио в cardio.js, питание в food.js.
import { GROUPS, MUSCLES, cardios, exerciseOf, exercises, foods, people, personOf } from '../base.js';
import { authorsOf, sportOf } from '../catalog.js';
import { figure } from '../figure.js';
import { VIEWS } from '../poses.js';
import { cardioButton, cardioList } from './cardio.js';
import { foodButton, foodList } from './food.js';
import { exerciseButton, muscles, play, still, thumb } from '../shapes.js';
import { trackLink } from './track.js';
import { SPORT, button, esc, header, linkify, plural, programCard } from '../ui.js';

const KINDS = { exercises: ['Упражнения', 'и техника'], people: ['Спортсмены', 'и их тренеры'], cardio: ['Кардио', 'пульс и планы'], food: ['Питание', 'рацион и диеты'] };
const HINT = { exercises: 'Например, жим лёжа', people: 'Например, Сарычев', cardio: 'Например, ходьба', food: 'Например, сушка' };
const SHOWN = 24;
/** Питание здесь только тогда, когда его вкладка выключена. */
const kindsOf = ({ app }) => Object.entries(KINDS).filter(([key]) => key !== 'food' || !app.coach.diet.shown);
// Что искали в последний раз. Живёт, пока открыто приложение
const view = { kind: 'exercises', query: '', group: null, sport: null, all: false };

// ---------- Кирпичики ----------
const disc = (x, cls = '') => `<span class="disc ${x.sports[0]} ${cls}" aria-hidden="true">${esc(x.name.split(' ').map(w => w[0]).slice(0, 2).join(''))}</span>`;
const role = x => x.role.map(r => r === 'coach' ? 'тренер' : x.woman ? 'спортсменка' : 'спортсмен').join(' и ');
const sportsOf = x => x.sports.map(s => SPORT[s][2] ?? SPORT[s][0].toLowerCase()).join(', ');
export const personButton = x => button('person', x.id, `${disc(x)}<span><b>${esc(x.name)}</b><small>${esc(role(x))}, ${sportsOf(x)}</small></span>`, { cls: 'card' });

// ---------- Поиск ----------
export const base = {
  tab: 'base',
  ready: () => Promise.all([exercises.load(), people.load(), cardios.load(), foods.load()]),
  open({ app, params }) {
    view.sport ??= app.coach.state.wishes.sport;
    if (params.kind) Object.assign(view, { kind: params.kind, query: '', group: null, all: false }); // пришли по ссылке на раздел
    if (view.kind === 'food' && app.coach.diet.shown) view.kind = 'exercises';
    delete params.kind; // а после возврата с карточки раздел тот, что был
  },

  render(context) {
    const [title, html] = results(context);
    return `${header(`${context.app.backButton()}<h1 tabindex="-1">База</h1>
        <div class="three sports" role="group" aria-label="Что искать">${kindsOf(context).map(([key, [name, note]]) =>
    button('kind', key, `<b>${name}</b><small>${note}</small>`, { pressed: key === view.kind })).join('')}</div>
        <div class="find"><input id="query" type="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Поиск"
          placeholder="${HINT[view.kind]}" value="${esc(view.query)}">${button('clear', '', 'Стереть', { cls: view.query ? '' : 'gone' })}</div>`)}
      <main><section class="band"><div class="in"><h2><span id="title" role="status">${title}</span></h2><div id="found" class="found">${html}</div></div></section></main>`;
  },

  on: {
    input(context, field) {
      if (field.id !== 'query') return;
      Object.assign(view, { query: field.value, all: false });
      refresh(context);
    },
  },

  actions: {
    kind: ({ app }, kind) => { Object.assign(view, { kind, all: false }); return app.render(); },
    clear(context) { view.query = document.getElementById('query').value = ''; refresh(context); document.getElementById('query').focus(); },
    group: ({ app }, group) => { Object.assign(view, { group: group || null, all: false }); return app.render({ top: true }); },
    sport: ({ app }, sport) => { Object.assign(view, { sport, all: false }); return app.render(); },
    all: context => { view.all = true; refresh(context); },
    open: ({ app }, id) => app.push('exercise', { id }),
    person: ({ app }, id) => app.push('person', { id }),
    cardio: ({ app }, id) => app.push('cardio', { id }),
    food: ({ app }, id) => app.push('food', { id }),
    topic: ({ app }, topic) => app.push('foodTopic', { topic }),
  },
};

/** Меняет только ответ, чтобы клавиатура и курсор в строке поиска остались на месте. */
function refresh(context) {
  const [title, html] = results(context);
  document.getElementById('title').textContent = title;
  document.getElementById('found').innerHTML = html;
  document.querySelector('.find button').classList.toggle('gone', !view.query);
}

/** [заголовок, HTML] под строкой поиска. */
function results(context) {
  if (view.query.trim()) return found();
  if (view.kind === 'cardio') return ['Кардио', cardioList(context.app.coach)];
  if (view.kind === 'food') return ['Питание', foodList()];
  return view.kind === 'people' ? everyone(context) : view.group ? group() : groups();
}

const list = (items, one, cls = '') => `<div class="cards${cls}">${items.map(one).join('')}</div>`;
function shortList(items, one) {
  const shown = view.all ? items : items.slice(0, SHOWN), hidden = items.length - shown.length;
  return list(shown, one) + (hidden ? `<div>${button('all', '', `Показать ещё ${hidden}`)}</div>` : '');
}

function found() {
  const shelves = { exercises: [exercises, exerciseButton], people: [people, personButton], cardio: [cardios, cardioButton], food: [foods, foodButton] };
  const [own, one] = shelves[view.kind], { items, typo } = own.find(view.query);
  // Другие разделы показываем, когда здесь пусто или когда там совпало точнее
  const aside = Object.keys(KINDS).filter(kind => kind !== view.kind).map(kind => {
    const [shelf, card] = shelves[kind], also = shelf.find(view.query);
    return also.items.length && (!items.length || (typo && !also.typo)) ? `<h3>${items.length ? 'Ещё есть' : 'Есть'} в разделе «${KINDS[kind][0]}»</h3>${list(also.items.slice(0, 4), card)}` : '';
  }).join('');
  if (!items.length) {
    return ['Ничего не нашлось', `<p>${aside ? 'Зато нашлось в соседнем разделе.' : 'Попробуй другое слово: название, мышцу попроще или фамилию.'}</p>${aside}`];
  }
  const hint = typo ? `<p>Похоже, ты ищешь «${esc(items[0].name)}».</p>` : '';
  return [typo ? 'Вот что похоже' : `Нашлось: ${items.length}`, hint + shortList(items, one) + aside];
}

function groups() {
  const covers = { legs: 'squat', glutes: 'hip_thrust', back: 'deadlift', chest: 'bench', shoulders: 'ohp', arms: 'curl', core: 'plank', oly: 'clean', cf: 'swing' };
  return ['Что тренируем', list(Object.entries(GROUPS), ([key, name]) => {
    const own = exercises.items.filter(x => x.group === key);
    return button('group', key, `${thumb(exercises.get(covers[key]) ?? own[0])}<span><b>${name}</b><small>${plural(own.length, 'упражнение', 'упражнения', 'упражнений')}</small></span>`, { cls: 'card' });
  }, ' tiled')];
}

const group = () => [GROUPS[view.group], `<div>${button('group', '', 'Все группы')}</div>${list(exercises.items.filter(x => x.group === view.group), exerciseButton)}`];

function everyone({ app }) {
  const own = people.items.filter(x => x.sports.includes(view.sport)), lead = x => x.refs.length ? x.role.length : 0; // сначала те, кого знают по рекордам и титулам
  const athletes = own.filter(x => x.role.includes('athlete')).sort((a, b) => lead(a) - lead(b)), coaches = own.filter(x => !x.role.includes('athlete'));
  return ['Кто стоит за программами', `${mine(app)}<div class="three sports" role="group" aria-label="Направление">${Object.entries(SPORT).map(([key, [name]]) => button('sport', key, name, { pressed: key === view.sport })).join('')}</div>
    <h3>Спортсмены</h3>${list(athletes, personButton)}<h3>Тренеры</h3>${list(coaches, personButton)}`];
}

/** Чей подход в программе, по которой человек идёт сейчас. */
function mine({ coach }) {
  const key = coach.state.cycle?.program, data = key && coach.catalog.sport(sportOf(key));
  if (!data) return '';
  const own = authorsOf(data, data.byKey.get(key)).map(c => personOf(`${sportOf(key)}:${c.id}`)).filter(Boolean);
  return `<div class="note"><p>Твоя программа сейчас: «${esc(data.byKey.get(key).title)}». ${own.length ? 'Она составлена по мотивам:' : 'Она составлена по исследованиям и общим принципам, без одного автора.'}</p>${own.length ? list(own, personButton) : ''}</div>`;
}

// ---------- Карточка упражнения ----------
export const exercise = {
  tab: 'base',
  ready: () => Promise.all([exercises.load(), people.load()]),
  open: ({ params }) => { params.phase ??= still.matches ? 0 : null; }, // null: движение идёт само

  render({ app, params }) {
    const x = exercises.get(params.id) ?? exerciseOf(params.name), shape = VIEWS[x.view], work = muscles(x), moving = params.phase === null && shape.poses.length > 1;
    if (moving) play();
    return `${header(`${app.backButton()}<div><h1 tabindex="-1">${esc(x.name)}</h1><p>${GROUPS[x.group]}. Нужно: ${esc(x.gear)}</p></div>${trackLink(app.coach, x, 'Мой прогресс')}`)}<main>
      <section class="band"><div class="in show">
        <div class="stage"${moving ? ` data-move="${x.view}"` : ''}>${figure(shape, moving ? 0 : params.phase, work, `Схема: ${esc(x.name)}`)}</div>
        <div class="side">
          ${shape.poses.length > 1 ? `<div class="phases" role="group" aria-label="Фазы движения">${shape.caps.map((cap, i) =>
    button('phase', i, `<span class="thumb" aria-hidden="true">${figure(shape, i, work, '')}</span><small>${i + 1}. ${esc(cap)}</small>`, { pressed: params.phase === i })).join('')}</div>
          ${button('play', '', moving ? 'Остановить' : 'Показать движение', { cls: 'wide' })}` : ''}
          <p class="key"><i class="k1"></i><span><b>Работают больше всего:</b> ${x.main.map(m => MUSCLES[m]).join(', ')}</span></p>
          ${x.help.length ? `<p class="key"><i class="k2"></i><span><b>Помогают:</b> ${x.help.map(m => MUSCLES[m]).join(', ')}</span></p>` : ''}
        </div></div></section>
      <section class="band"><div class="in"><h2>Как делать</h2><ol class="steps">${x.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>${x.note ? `<p class="note">${esc(x.note)}</p>` : ''}</div></section>
      <section class="band soft"><div class="in"><h2>Частые ошибки</h2><ul class="errors">${x.errors.map(s => `<li>${esc(s)}</li>`).join('')}</ul></div></section>
      ${x.swap.length ? `<section class="band"><div class="in"><h2>Чем заменить</h2>${list(x.swap.map(id => exercises.get(id)), exerciseButton)}</div></section>` : ''}</main>`;
  },

  actions: {
    phase: ({ app, params }, i) => { params.phase = +i; return app.render(); },
    play: ({ app, params }) => { params.phase = params.phase === null ? 0 : null; return app.render(); },
    open: ({ app }, id) => app.push('exercise', { id }),
    track: ({ app }, key) => app.push('track', { key }),
  },
};

// ---------- Карточка спортсмена ----------
const whoIs = params => people.get(params.id) ?? personOf(params.ref);
const refsOf = x => x.refs.length ? x.refs : x.ties.flatMap(id => people.get(id).refs);

export const person = {
  tab: 'base',
  ready: base.ready,
  sports: ({ params }) => [...new Set(refsOf(whoIs(params)).map(sportOf))],

  render({ app, params }) {
    const x = whoIs(params), own = x.refs.length > 0;
    const methods = refsOf(x).map(ref => {
      const sport = sportOf(ref), data = app.coach.catalog.sport(sport);
      return { ref, sport, data, coach: data.coaches.find(c => c.id === ref.slice(3)) };
    });
    const programs = methods.flatMap(({ data, coach }) => coach.progs.map(key => data.byKey.get(key)));
    return `${header(`${app.backButton()}<div class="hero">${disc(x, 'big')}<div><h1 tabindex="-1">${esc(x.name)}</h1><p>${x.latin ? `${esc(x.latin)}. ` : ''}${esc(role(x)[0].toUpperCase() + role(x).slice(1))}, ${sportsOf(x)}</p></div></div>`)}<main>
      <section class="band"><div class="in"><h2>Кто это</h2><p>${esc(x.bio)}</p>${x.src ? `<p class="mut">Источник: ${linkify(`[${x.src[0]}](${x.src[1]})`)}</p>` : ''}</div></section>
      <section class="band soft"><div class="in"><h2>${own ? 'В чём подход' : 'Как тренирует тренер'}</h2><div class="cx">${methods.map(m => `<div>${methods.length > 1 || !own ? `<h3>${own ? SPORT[m.sport][0] : esc(m.coach.name)}</h3>` : ''}
        <p>${esc(m.coach.cards[0][1])}</p><p>${button('method', m.ref, 'Подробный разбор', { cls: 'plain' })}</p></div>`).join('')}</div></div></section>
      <section class="band"><div class="in"><h2>Программы по мотивам</h2>${programs.length
    ? `<div class="pick">${programs.map(p => programCard('program', p)).join('')}</div>
        <p class="mut">Программы составили мы по открытым материалам. Это не копия авторских планов.</p>`
    : '<p>Отдельной программы пока нет: открытых сведений о методике мало.</p>'}</div></section>
      ${x.ties.length ? `<section class="band"><div class="in"><h2>С кем связан этот человек</h2>${list(x.ties.map(id => people.get(id)), personButton)}</div></section>` : ''}</main>`;
  },

  actions: {
    person: ({ app }, id) => app.push('person', { id }),
    program: ({ app }, key) => app.push('program', { key }),
    method: ({ app }, ref) => app.push('author', { sport: sportOf(ref), id: ref.slice(3) }),
  },
};
