// Пара слов о человеке, подбор программы и ввод максимумов перед стартом. Первый экран и помощь с выбором лежат в help.js.
import { BAR, CHILD, LEVELS, LIMITS, born } from '../domain.js';
import { sportOf } from '../catalog.js';
import { MONTHS, needsWords } from '../directions.js';
import { platesWords } from '../plain.js';
import { LEVEL_SHORT, ask, barbell, button, days, esc, face, facet, header, heaviest, kg, minutes, paceNote, plural, read, sexButtons, sportAbout, sportButtons, tipBand, weeks } from '../ui.js';
import { dayChoices, goalChoices, programButton } from './catalog.js';
import { homeActions, homePick, homeSetup } from './home.js';
import { commitLifts, firstMistake, liftEvents, liftFields, liftHeader } from './maxes.js';

const MONTH = 30.44 * 864e5;
export const EXPERIENCE = { 0: 'Меньше 3 месяцев', 6: 'От 3 до 12 месяцев', 18: '1–2 года', 42: '2–5 лет', 84: 'Больше 5 лет' };
export const sinceMonths = months => Date.now() - months * MONTH;
const CAREFUL = '<p><small>Травма, беременность, болезнь сердца или давление? Сначала поговори с врачом. Острая боль на тренировке значит «стоп».</small></p>';

// ---------- О себе ----------
// Ответы нового человека копятся в app.draft: {level, guess, start, sex, age, weight}. В дневник они уходят, когда известно всё.
export const aboutFields = draft => `${sexButtons(draft.sex)}<div class="fields">
  <label>Возраст, лет<input data-about="age" inputmode="numeric" autocomplete="off" value="${esc(draft.age ?? '')}"></label>
  <label>Вес, кг<input data-about="weight" inputmode="decimal" autocomplete="off" value="${esc(draft.weight ?? '')}"></label></div>`;

export const aboutEvents = {
  sex: ({ app }, sex) => { app.draft.sex = sex; return app.render(); },
  input({ app }, field) { if (field.dataset.about) app.draft[field.dataset.about] = field.value; },
};

/** Чего не хватает в ответах о себе. Пустая строка, если всё на месте. */
export function missing({ sex, age, weight }) {
  const [years, mass] = [read(age ?? ''), read(weight ?? '')], fits = (value, [low, high]) => value >= low && value <= high;
  if (!sex) return 'Выбери пол: от него зависит нагрузка';
  if (!fits(years, LIMITS.age) || years % 1) return `Нужен возраст от ${LIMITS.age[0]} до ${LIMITS.age[1]}`;
  return fits(mass, LIMITS.weight) ? '' : `Нужен вес от ${LIMITS.weight[0]} до ${LIMITS.weight[1]} кг`;
}

/** Начинающий это до года. Подробно объясняем только первые 3 месяца, поэтому уточняем. */
const asksStart = (draft, sport) => !sport && draft.level === 'beginner';
/** Стаж по уровню, а для начинающего по уточнению. */
const monthsOf = ({ level, start }) => MONTHS[level === 'beginner' ? start ?? level : level];

/** Записывает анкету. Стаж в месяцах по ответу об опыте или точнее. false, если чего-то не хватает. */
export function saveAbout(app, months = monthsOf(app.draft)) {
  const { coach, draft } = app, problem = missing(draft);
  if (problem) { app.toast(problem); return false; }
  coach.saveUser({ sex: draft.sex, ...born(read(draft.age)), since: sinceMonths(months), weight: read(draft.weight) });
  return true;
}

/**
 * «Пара слов о тебе». params.sport: человек пришёл через «Не знаю, что выбрать», спрашиваем и про опыт.
 * params.key: начинающий уже выбрал программу из списка.
 */
export const about = {
  focus: true,

  render({ app, params }) {
    const { draft } = app, { sport } = params;
    return ask(`${app.backButton()}<h1 tabindex="-1">Пара слов о тебе</h1><p>Нужно, чтобы подобрать нагрузку по силам.</p>
      <div class="answers">${sport ? `<h3>Опыт тренировок</h3><div class="pair" role="group" aria-label="Опыт тренировок">${button('experience', 'new', 'Начинаю с нуля', { pressed: draft.level === 'new' })}${
    button('experience', 'old', 'Уже тренируюсь', { pressed: !!draft.trained })}</div>` : ''}
      ${asksStart(draft, sport) ? `<h3>Сколько тренируешься</h3><div class="pair" role="group" aria-label="Сколько тренируешься">${['new', 'beginner'].map(x => button('start', x, EXPERIENCE[MONTHS[x]], { pressed: draft.start === x })).join('')}</div>` : ''}
      <h3>Пол, возраст и вес</h3>${aboutFields(draft)}${button('ready', '', sport && !draft.trained ? 'Показать программу' : 'Дальше', { cls: 'go' })}</div>${CAREFUL}`);
  },

  actions: {
    sex: aboutEvents.sex,
    experience: ({ app }, answer) => {
      Object.assign(app.draft, answer === 'new' ? { level: 'new', trained: false, guess: false } : { level: null, trained: true, guess: false });
      return app.render();
    },
    start: ({ app }, answer) => { app.draft.start = answer; return app.render(); },
    ready: async ({ app, params }) => {
      const { coach, draft } = app, { sport, key } = params;
      const problem = sport && draft.level !== 'new' && !draft.trained ? 'Отметь, есть ли опыт тренировок' : asksStart(draft, sport) && !draft.start ? 'Отметь, сколько тренируешься' : missing(draft);
      if (problem) return app.toast(problem);
      if (sport && draft.trained) return app.push('list', { sport }); // сколько именно тренируется, спросит список
      if (!saveAbout(app)) return;
      if (key) return choose(app, key);
      coach.saveWishes({ sport, focus: null, days: null });
      if (sport === 'hm') return app.push('homeGear');
      await app.need(sport);
      return app.push('program', { key: coach.recommend().matches[0].program.key, plain: true });
    },
  },

  on: { input: aboutEvents.input },
};

// ---------- Выбор программы ----------
/** Человек нажал «Выбрать эту программу»: спрашиваем только то, чего ещё не знаем. */
export async function choose(app, key) {
  const { coach, draft } = app;
  await app.need(sportOf(key));
  const program = coach.catalog.get(key);
  if (!coach.state.user || draft.level) { // человек ещё знакомится: он мог вернуться и ответить иначе
    if (!draft.level || draft.guess) Object.assign(draft, { level: program.level, guess: true }); // опыт не называл: судим по программе, на которой остановился
    if (missing(draft) || (draft.level === 'beginner' && !draft.start)) return app.push(needsWords(draft.level) ? 'about' : 'setup', { key });
    saveAbout(app);
  }
  if (!coach.explain || coach.knowsMaxes(program)) return app.push('setup', { key });
  return firstLifts(coach, program).length ? app.push('weights', { key }) : begin(app, program);
}

/** Начинает программу. Если уже идёт другой, сначала спрашивает. */
async function begin(app, program) {
  const { coach } = app, running = coach.state.cycle;
  if (running) {
    await app.need(coach.currentSport);
    const old = coach.catalog.get(running.program)?.title ?? 'прежняя программа';
    const sure = await app.ask(`Сейчас идёт «${old}»`, `Новая программа начнётся с первой недели, а эта остановится. Максимумы и дневник сохранятся.`, 'Сменить программу', 'Оставить прежнюю');
    if (!sure) return;
  }
  coach.startCycle(program);
  app.telegram.success();
  app.open('today');
}

const firstLifts = (coach, program) => heaviest(program.weeks[0].days[0].items, coach.shownMaxes(), coach.step);

/** Первые веса для начинающего: вводить ничего не нужно. */
export const weights = {
  focus: true,
  sports: ({ params }) => [sportOf(params.key)],

  render({ app, params }) {
    const { coach } = app, program = coach.catalog.get(params.key);
    return `${header(`${app.backButton()}<div><h1 tabindex="-1">Начнём с лёгких весов</h1><p>Я прикинул их по твоему возрасту, весу и опыту. Вводить ничего не нужно.</p></div>`)}
      <main><section class="band"><div class="in">${firstLifts(coach, program).map(({ item, weight }) => `<div class="w1"><h3>${esc(item.name)}</h3><span class="big">${kg(weight)}</span>
        ${weight < BAR ? '' : barbell(weight, coach.step)}<p>${weight < BAR ? 'Обычная штанга весит 20 кг, это легче: возьми лёгкую штангу или гантели' : weight === BAR ? 'Это одна штанга, без блинов' : `Штанга весит 20 кг, с каждой стороны надень ${platesWords(weight, coach.step)} кг`}</p></div>`).join('')}
      <p>Не получится? Отметь это после тренировки, и я пересчитаю веса.</p>${button('start', '', 'Понятно, начать', { cls: 'go' })}
      <div>${button('own', '', 'Я знаю свои максимумы, ввести', { cls: 'plain' })}</div></div></section></main>`;
  },

  actions: {
    start: ({ app, params }) => begin(app, app.coach.catalog.get(params.key)),
    own: ({ app, params }) => app.push('setup', { key: params.key }),
  },
};

// ---------- Подбор ----------
export const recommend = {
  sports: ({ app }) => [app.coach.state.wishes.sport],

  render({ app, params }) {
    const { coach } = app, { sport } = coach.state.wishes, { level, athlete } = coach;
    if (sport === 'hm') return homePick({ app, params });
    const { matches: [best, ...others], focus, days: wanted, focuses, dayCounts } = coach.recommend(), p = best.program;
    const who = `${athlete.sex === 'male' ? 'мужчина' : 'женщина'}, ${plural(athlete.age, 'год', 'года', 'лет')}, ${kg(athlete.weight)}, уровень ${LEVEL_SHORT[level]}`;
    const shown = params.more ? others : others.slice(0, 4);
    return `${header(`<div class="hero">${face(app.festive)}<div><p>Советую программу</p><h1 tabindex="-1">${esc(p.title)}</h1></div></div>
      <p>${esc(p.goal)}. ${days(p.dpw)} в неделю, ${weeks(p.weekCount)}, тренировка ${minutes(...p.minutes)}.</p>${paceNote(p, level)}
      ${button('choose', p.key, 'Выбрать эту программу', { cls: 'go' })}
      <div>${button('details', p.key, 'Посмотреть её целиком', { cls: 'plain' })}</div>`)}<main>
      ${tipBand(coach)}<section class="band"><div class="in"><h2>Что тебе нужно?</h2>${sportButtons('sport', sport)}${sportAbout(sport)}<div>${button('go', 'help', 'Не знаю, что выбрать', { cls: 'plain' })}</div>
        ${facet('Цель', 'focus', goalChoices(sport, focuses), focus, 'Любая')}
        ${facet('Тренировок в неделю', 'days', dayChoices(dayCounts), wanted, 'Как советуешь')}
        ${dayCounts.length === 1 ? `<p class="mut">${focus ? 'Под эту цель' : 'На твоём уровне'} все программы на ${days(dayCounts[0])} в неделю.</p>` : ''}</div></section>
      ${others.length ? `<section class="band"><div class="in"><h2>Тоже подходят</h2><div class="pick">${shown.map(x => programButton(x.program, coach.catalog.sport(sport), 'details')).join('')}</div>
        ${others.length > shown.length ? `<div>${button('more', '', `Показать ещё ${others.length - shown.length}`)}</div>` : ''}</div></section>` : ''}
      <section class="band soft"><div class="in"><h2>Почему такая программа</h2>
        <ul>${best.reasons.map(r => `<li>${esc(r[0].toUpperCase() + r.slice(1))}</li>`).join('')}</ul>
        <p>По анкете: ${who}. ${button('go', 'profile', 'Изменить анкету', { cls: 'plain' })}</p></div></section></main>`;
  },

  actions: {
    ...homeActions,
    choose: ({ app }, key) => choose(app, key),
    details: ({ app }, key) => app.push('program', { key }),
    more: ({ app, params }) => { params.more = true; app.render(); },
    sport: (context, sport) => wish(context, { sport, focus: null, days: null }),
    focus: (context, focus) => wish(context, { focus: focus || null }),
    days: (context, n) => wish(context, { days: +n || null }),
  },
};

/** Новое пожелание. Число дней, под которое у новой цели нет программ, забываем. */
async function wish({ app, params }, fields) {
  await app.need(fields.sport ?? app.coach.state.wishes.sport);
  Object.assign(params, { more: false, homeStep: null });
  app.coach.saveWishes(fields);
  if (app.coach.state.wishes.sport === 'hm') return app.render({ top: true });
  const { focus, days: wanted } = app.coach.recommend();
  app.coach.saveWishes({ focus, days: wanted });
  return app.render();
}

// ---------- Максимумы перед стартом ----------
export const setup = {
  sports: ({ params }) => [params.key.slice(0, 2)],

  render({ app, params }) {
    const { coach } = app, program = coach.catalog.get(params.key), lifts = program.maxes, { athlete } = coach, level = athlete && coach.level;
    const low = athlete && LEVELS.indexOf(level) < LEVELS.indexOf(program.level), child = athlete?.child;
    const top = athlete ? liftHeader({ app, params }, lifts, lifts.length ? 'Введи свои максимумы' : 'Максимумы здесь не нужны', esc(program.title))
      : header(`${app.backButton()}<div><h1 tabindex="-1">Твои цифры</h1><p>Один экран, и программа готова.</p></div>`);
    return `${top}
      <main><section class="band"><div class="in">
      ${athlete ? '' : `${aboutFields(app.draft)}${lifts.length ? '<h2>Максимумы</h2>' : ''}`}
      ${low ? `<p class="note">Судя по твоему опыту и максимумам, твой уровень «${LEVEL_SHORT[level]}», а программа рассчитана на уровень «${LEVEL_SHORT[program.level]}». Начать можно, но с программой попроще результат, скорее всего, придёт быстрее.</p>` : ''}
      ${program.sport === 'hm' ? homeSetup(lifts, () => liftFields({ app, params }, lifts)) : lifts.length ? `<p>Максимум это самый большой вес, который ты можешь поднять один раз. От него я посчитаю все веса программы. ${athlete ? 'Не знаешь? Оставь как есть: я прикинул его по анкете и уточню по твоим отчётам.'
    : 'Можно ввести любой подход: 100 кг на 5 раз я сам пересчитаю в максимум. Не знаешь? Оставь пустым: прикину сам и уточню по твоим отчётам.'}${child ? ` Тебе нет ${CHILD}: не проверяй, сколько поднимешь один раз. Лучше введи вес, который чисто поднимаешь 3–8 раз.` : ''}</p>
        ${liftFields({ app, params }, lifts)}` : '<p>Вводить ничего не нужно. Вес подберёшь на тренировке: такой, чтобы в конце подхода оставались силы ещё на пару повторов. Я запомню его и подскажу, когда прибавить.</p>'}
      ${button('start', '', 'Начать программу', { cls: 'go' })}${athlete ? '' : CAREFUL}</div></section></main>`;
  },

  leave: context => commitLifts(context),
  on: { ...liftEvents, input(context, field) { aboutEvents.input(context, field); liftEvents.input(context, field); } },
  actions: {
    sex: aboutEvents.sex,
    show: (context, lift) => liftEvents.show(context, lift),
    start: async context => {
      const { app, params } = context, { coach } = app, program = coach.catalog.get(params.key), fresh = !coach.state.user;
      const wrong = firstMistake(params);
      if (wrong) return app.toast(wrong);
      if (fresh && !saveAbout(app)) return;
      commitLifts(context);
      // Прежде подбор сам прятал такие программы от детей. Теперь программу выбирают раньше, чем называют возраст
      if (fresh && coach.athlete.child && program.traits.some(x => x === 'failure' || x === 'hard')
        && !await app.ask('Это тяжёлая программа', `В ней есть подходы до отказа или очень много работы. До ${CHILD} лет лучше взять программу легче.`, 'Всё равно начать', 'Выбрать другую')) {
        coach.saveWishes({ sport: program.sport, focus: null, days: null });
        return app.open('today');
      }
      return begin(app, program);
    },
  },
};
