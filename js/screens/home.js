// Домашние тренировки: цель, что есть дома и программа под это. Одни и те же вопросы стоят в подборе и во вкладке «Программы».
import { GEAR, GEAR_NAMES, HOME_GOALS, usualDays } from '../home.js';
import { FOCUS, LEVEL_SHORT, ask, button, days, esc, face, facet, header, kg, levelButtons, minutes, paceNote, plural, programCard, prose, sportAbout, sportButtons, weeks } from '../ui.js';

const GOALS = {
  relief: ['Рельеф', 'меньше жира, заметнее мышцы'],
  strength: ['Сила', 'больше подтягиваний, отжиманий, тяжелее веса'],
  endurance: ['Выносливость', 'дольше работать без одышки'],
};
const ICONS = {
  kettle: '<path d="M17 20c-3-9-1-13 7-13s10 4 7 13"/><circle cx="24" cy="29" r="12"/>',
  bells: '<path d="M16 24h16M12 14v20M7 18v12M36 14v20M41 18v12"/>',
  bar: '<path d="M5 9h38M10 9v32M38 9v32M19 9v5M29 9v5"/>',
  dips: '<path d="M5 17h24M19 25h24M9 17v24M25 17v24M23 25v16M39 25v16"/>',
  bands: '<path d="M10 24c0-8 6-12 14-12s14 4 14 12-6 12-14 12-14-4-14-12z"/><path d="M15 24c0-5 4-7 9-7s9 2 9 7-4 7-9 7-9-2-9-7z"/>',
};
const saved = coach => coach.state.wishes.home ?? {};
const upper = text => text[0].toUpperCase() + text.slice(1);

/** Галочки «что есть дома». */
const gearChecks = own => `<div class="gear" role="group" aria-label="Что есть дома">${GEAR.map(x => button('homeGear', x,
  `<svg viewBox="0 0 48 48" aria-hidden="true">${ICONS[x]}</svg><b>${upper(GEAR_NAMES[x])}</b>`, { pressed: own.includes(x) })).join('')}</div>`;
const goalFacet = goal => facet('Цель', 'homeGoal', HOME_GOALS.map(x => [x, FOCUS.hm[x]]), goal);
/** Обычная программа на 3 или 4 дня, как задумано для этого уровня, или вариант на два. */
const dayFacet = (goal, level, wanted) => goal ? facet('Тренировок в неделю', 'homeDays', [[2, days(2)], ['', days(usualDays(goal, level))]], wanted ?? '') : '';
const facts = p => `${days(p.dpw)} в неделю, ${weeks(p.weekCount)}, тренировка ${minutes(...p.minutes)}`;

// ---------- Подбор ----------
/** Экран подбора: сначала вопрос о цели, потом о снарядах, потом программа. */
export function homePick({ app, params }) {
  const { goal, gear, days: wanted } = saved(app.coach), step = params.homeStep ?? (!goal ? 'goal' : !gear ? 'gear' : 'program');
  return { goal: askGoal, gear: askGear, program: advice }[step](app, goal, gear ?? [], wanted);
}

const askGoal = app => ask(`<div class="hero">${face(app.festive)}<div><p>Тренировки дома</p><h1 tabindex="-1">Какая у тебя цель?</h1></div></div>
  <div class="answers">${HOME_GOALS.map(x => button('homeGoal', x, `${GOALS[x][0]}<small>${GOALS[x][1]}</small>`)).join('')}</div>
  <p>Занимаешься в зале? Выбери направление:</p>${sportButtons('sport', 'hm')}`);

const askGear = (app, goal, gear) => ask(`<div class="top"><span>${GOALS[goal][0]}</span>${button('homeStep', 'goal', 'Сменить цель', { cls: 'back' })}</div>
  <h1 tabindex="-1">Что есть дома?</h1><p>Отметь всё, что есть. Возьму только то, что сочетается и помогает цели. Ничего нет? Составлю программу с весом тела.</p>
  ${gearChecks(gear)}${button('homeDone', '', gear.length ? 'Подобрать программу' : 'Снарядов нет, подобрать', { cls: 'go' })}`);

function advice(app, goal, gear, wanted) {
  const { coach } = app, { athlete, level } = coach, p = coach.homeProgram({ goal, gear, days: wanted });
  const who = `${athlete.sex === 'male' ? 'мужчина' : 'женщина'}, ${plural(athlete.age, 'год', 'года', 'лет')}, ${kg(athlete.weight)}, уровень ${LEVEL_SHORT[level]}`;
  return `${header(`<div class="hero">${face(app.festive)}<div><p>Советую программу для дома</p><h1 tabindex="-1">${esc(p.title)}</h1></div></div>
      <p>${esc(p.goal)}. ${upper(facts(p))}.</p>${paceNote(p, level)}${button('choose', p.key, 'Выбрать эту программу', { cls: 'go' })}
      <div>${button('details', p.key, 'Посмотреть её целиком', { cls: 'plain' })}</div>`)}<main>
    <section class="band"><div class="in"><h2>Что тебе нужно?</h2>${sportButtons('sport', 'hm')}${sportAbout('hm')}${goalFacet(goal)}${dayFacet(goal, level, wanted)}
      <div class="facet"><h3>Что есть дома</h3>${gearChecks(gear)}</div></div></section>
    <section class="band soft"><div class="in"><h2>Почему такая программа</h2>${prose(p.about)}${p.cards.filter(([title]) => title !== 'Как прибавлять').map(([title, text]) => `<div><h3>${esc(title)}</h3>${prose(text)}</div>`).join('')}
      <p>Уровень по анкете: ${who}. ${button('go', 'profile', 'Изменить анкету', { cls: 'plain' })}</p>
      <p>Хочешь легче или труднее? Уровень выбирается во вкладке ${button('go', 'catalog', '«Программы»', { cls: 'plain' })}.</p></div></section></main>`;
}

// ---------- Вкладка «Программы» ----------
/** levels: показать выбор уровня, если его нет выше на экране. */
export function homeFilter(coach, view, levels = true) {
  const { goal, gear = [], days: wanted } = saved(coach), p = goal && coach.homeProgram({ goal, gear, days: wanted, level: view.level });
  return `${levels ? levelButtons(view.level) : ''}
    ${goalFacet(goal)}${dayFacet(goal, view.level, wanted)}<div class="facet"><h3>Что есть дома</h3>${gearChecks(gear)}<p class="mut">Ничего нет? Не отмечай ничего: будет программа с весом тела.</p></div>
    ${p ? `<h2>Твоя программа</h2><div class="pick">${programCard('program', p, `Тренировка ${minutes(...p.minutes)}`)}</div>` : '<p class="note">Выбери цель, и я покажу программу под твои снаряды.</p>'}`;
}

/** Действия общие для обоих экранов. */
export const homeActions = {
  homeGoal({ app, params }, goal) {
    const own = saved(app.coach), { gear } = own;
    params.homeStep = gear ? null : 'gear';
    app.coach.saveWishes({ home: { ...own, goal } });
    return app.render({ top: !gear });
  },
  homeGear({ app }, name) {
    const own = saved(app.coach), { gear = [] } = own;
    app.coach.saveWishes({ home: { ...own, gear: GEAR.filter(x => gear.includes(x) !== (x === name)) } });
    return app.render();
  },
  homeDays({ app }, n) {
    app.coach.saveWishes({ home: { ...saved(app.coach), days: +n || null } });
    return app.render();
  },
  homeStep: ({ app, params }, step) => { params.homeStep = step; return app.render({ top: true }); },
  homeDone({ app, params }) {
    const own = saved(app.coach);
    params.homeStep = null;
    app.coach.saveWishes({ home: { ...own, gear: own.gear ?? [] } });
    return app.render({ top: true });
  },
};

/** «Не знаю, что выбрать», дальше дома: что есть и что важнее, одним экраном. Рельеф отмечен заранее. */
export const homeGear = {
  focus: true,
  open: ({ app }) => { const own = saved(app.coach); app.coach.saveWishes({ home: { ...own, goal: own.goal ?? 'relief', gear: own.gear ?? [] } }); },

  render({ app }) {
    const { goal, gear } = saved(app.coach);
    return ask(`${app.backButton()}<h1 tabindex="-1">Что есть дома?</h1><p>Отметь всё, что есть. Ничего нет? Составлю программу с весом тела.</p>${gearChecks(gear)}
      <h3>Что важнее?</h3><div class="answers">${HOME_GOALS.map(x => button('homeGoal', x, `<b>${GOALS[x][0]}</b><small>${GOALS[x][1]}</small>`, { pressed: x === goal })).join('')}</div>
      ${button('homeShow', '', 'Показать программу', { cls: 'go' })}`);
  },

  actions: {
    homeGear: (context, name) => homeActions.homeGear(context, name),
    homeGoal: ({ app }, goal) => { app.coach.saveWishes({ home: { ...saved(app.coach), goal } }); return app.render(); },
    homeShow: async ({ app }) => {
      await app.need('hm');
      return app.push('program', { key: app.coach.homeProgram(saved(app.coach)).key, plain: true });
    },
  },
};

/** Максимумы перед стартом домашней программы. */
export const homeSetup = (lifts, fields) => lifts.length
  ? `<p>Сколько раз ты можешь сделать подряд? От этого числа я посчитаю повторы. Не знаешь? Оставь пустым: в конце программы будет проверка.</p>${fields()}`
  : '<p>Вводить ничего не нужно. На тренировке останавливайся, когда остаётся сил ещё на пару повторов. Я запомню, сколько вышло, и подскажу, когда прибавить.</p>';
