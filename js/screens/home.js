// Домашние тренировки: цель, что есть дома и программа под это. Одни и те же вопросы стоят в подборе и во вкладке «Программы».
import { LEVELS } from '../domain.js';
import { GEAR, GEAR_NAMES, HOME_GOALS } from '../home.js';
import { FOCUS, LEVEL, LEVEL_SHORT, button, days, esc, face, facet, header, kg, plural, prose, sportButtons, weeks } from '../ui.js';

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
const facts = p => `${days(p.dpw)} в неделю, ${weeks(p.weekCount)}, тренировка ${p.minutes.join('–')} минут`;

// ---------- Подбор ----------
/** Экран подбора: сначала вопрос о цели, потом о снарядах, потом программа. */
export function homePick({ app, params }) {
  const { goal, gear } = saved(app.coach), step = params.homeStep ?? (!goal ? 'goal' : !gear ? 'gear' : 'program');
  return { goal: askGoal, gear: askGear, program: advice }[step](app, goal, gear ?? []);
}

const ask = html => header(html).replace('class="band"', 'class="band ask"');

const askGoal = app => ask(`<div class="hero">${face(app.festive)}<div><p>Тренировки дома</p><h1 tabindex="-1">Какая у тебя цель?</h1></div></div>
  <div class="answers">${HOME_GOALS.map(x => button('homeGoal', x, `${GOALS[x][0]}<small>${GOALS[x][1]}</small>`)).join('')}</div>
  <p>Занимаешься в зале? Выбери направление:</p>${sportButtons('sport', 'hm')}`);

const askGear = (app, goal, gear) => ask(`<div class="top"><span>${GOALS[goal][0]}</span>${button('homeStep', 'goal', 'Сменить цель', { cls: 'back' })}</div>
  <h1 tabindex="-1">Что есть дома?</h1><p>Отметь всё, что есть. Возьму только то, что сочетается и помогает цели. Ничего нет? Составлю программу с весом тела.</p>
  ${gearChecks(gear)}${button('homeDone', '', gear.length ? 'Подобрать программу' : 'Снарядов нет, подобрать', { cls: 'go' })}`);

function advice(app, goal, gear) {
  const { coach } = app, { athlete, level } = coach, p = coach.homeProgram({ goal, gear });
  const who = `${athlete.sex === 'male' ? 'мужчина' : 'женщина'}, ${plural(athlete.age, 'год', 'года', 'лет')}, ${kg(athlete.weight)}, уровень ${LEVEL_SHORT[level]}`;
  return `${header(`<div class="hero">${face(app.festive)}<div><p>Советую программу для дома</p><h1 tabindex="-1">${esc(p.title)}</h1></div></div>
      <p>${esc(p.goal)}. ${upper(facts(p))}.</p>${button('choose', p.key, 'Выбрать эту программу', { cls: 'go' })}
      <div>${button('details', p.key, 'Посмотреть её целиком', { cls: 'plain' })}</div>`)}<main>
    <section class="band"><div class="in"><h2>Что тебе нужно?</h2>${sportButtons('sport', 'hm')}${goalFacet(goal)}
      <div class="facet"><h3>Что есть дома</h3>${gearChecks(gear)}</div></div></section>
    <section class="band soft"><div class="in"><h2>Почему такая программа</h2>${prose(p.about)}${p.cards.filter(([title]) => title !== 'Как прибавлять').map(([title, text]) => `<div><h3>${esc(title)}</h3>${prose(text)}</div>`).join('')}
      <p>Уровень по анкете: ${who}. ${button('go', 'profile', 'Изменить анкету', { cls: 'plain' })}</p>
      <p>Хочешь легче или труднее? Уровень выбирается во вкладке ${button('go', 'catalog', '«Программы»', { cls: 'plain' })}.</p></div></section></main>`;
}

// ---------- Вкладка «Программы» ----------
export function homeFilter(coach, view) {
  const { goal, gear = [] } = saved(coach), p = goal && coach.homeProgram({ goal, gear, level: view.level });
  return `<div class="three" role="group" aria-label="Уровень">${LEVELS.map(x => { const [name, years] = LEVEL[x].split(', '); return button('level', x, `${name}<small>${years}</small>`, { pressed: x === view.level }); }).join('')}</div>
    ${goalFacet(goal)}<div class="facet"><h3>Что есть дома</h3>${gearChecks(gear)}<p class="mut">Ничего нет? Не отмечай ничего: будет программа с весом тела.</p></div>
    ${p ? `<h2>Твоя программа</h2><div class="pick">${button('program', p.key, `<b>${esc(p.title)}</b><small>${facts(p)}</small>`)}</div>` : '<p class="note">Выбери цель, и я покажу программу под твои снаряды.</p>'}`;
}

/** Действия общие для обоих экранов. */
export const homeActions = {
  homeGoal({ app, params }, goal) {
    const { gear } = saved(app.coach);
    params.homeStep = gear ? null : 'gear';
    app.coach.saveWishes({ home: { goal, gear } });
    return app.render({ top: !gear });
  },
  homeGear({ app }, name) {
    const { goal, gear = [] } = saved(app.coach);
    app.coach.saveWishes({ home: { goal, gear: GEAR.filter(x => gear.includes(x) !== (x === name)) } });
    return app.render();
  },
  homeStep: ({ app, params }, step) => { params.homeStep = step; return app.render({ top: true }); },
  homeDone({ app, params }) {
    const { goal, gear = [] } = saved(app.coach);
    params.homeStep = null;
    app.coach.saveWishes({ home: { goal, gear } });
    return app.render({ top: true });
  },
};

/** Максимумы перед стартом домашней программы. */
export const homeSetup = (lifts, fields) => lifts.length
  ? `<p>От них считаются повторы в основных движениях. Не знаешь? Сделай по одному подходу до последнего чистого повтора. Можно и оставить пустым: в конце цикла будет проверка.</p>${fields()}`
  : '<p>Повторы и вес подбираешь по запасу. Я запомню, сколько вышло, и подскажу, когда прибавить или усложнить.</p>';
