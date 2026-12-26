// Знакомство, подбор программы и ввод максимумов перед стартом.
import { LEVELS, LIMITS } from '../domain.js';
import { LEVEL_SHORT, SPORT, barbell, button, days, esc, face, facet, header, kg, plural, read, sportButtons, weeks } from '../ui.js';
import { dayChoices, goalChoices, programButton } from './catalog.js';
import { homeActions, homePick, homeSetup } from './home.js';
import { commitLifts, liftEvents, liftFields, liftHeader } from './maxes.js';

const MONTH = 30.44 * 864e5;
export const EXPERIENCE = { 0: 'Меньше 3 месяцев', 6: 'От 3 до 12 месяцев', 18: '1–2 года', 42: '2–5 лет', 84: 'Больше 5 лет' };
export const sinceMonths = months => Date.now() - months * MONTH;
const STEPS = ['sex', 'age', 'experience', 'weight', 'sport'];
const WEIGHT_ON_BAR = [20, 70, 120, 170, 220]; // с каждым ответом на штанге прибавляется по блину

// ---------- Анкета ----------
export const welcome = {
  focus: true,
  open: ({ params }) => { params.answers ??= {}; params.step ??= 0; },

  render({ app, params }) {
    const { step } = params, name = STEPS[step];
    const question = {
      sex: ['Твой пол?', '', button('answer', 'male', 'Мужской') + button('answer', 'female', 'Женский')],
      age: ['Сколько тебе лет?', '', numberField('Полных лет', 'numeric', params.answers.age)],
      experience: ['Сколько ты тренируешься?', 'Считай только регулярные тренировки с весами, без больших перерывов.',
        Object.entries(EXPERIENCE).map(([months, text]) => button('answer', months, text)).join('')],
      weight: ['Сколько ты весишь?', '', numberField('Вес, кг', 'decimal', params.answers.weight)],
      sport: ['Чем займёмся?', 'Направление можно сменить в любой момент.',
        Object.entries(SPORT).map(([key, [title, count]]) => button('answer', key, `${title}<small>${count}</small>`)).join('')],
    }[name];
    const intro = step ? '' : `<div class="hero">${face(app.festive)}<h1 tabindex="-1">Привет! Я Блин Блиныч</h1></div>
      <p>Подберу программу по полу, возрасту, стажу и весу, посчитаю рабочие веса от твоих максимумов и буду пересчитывать их каждую неделю.</p>`;
    return header(`${intro}
      <div class="top"><span>Вопрос ${step + 1} из ${STEPS.length}</span>${step && !app.nativeBack ? button('back', '', 'Назад', { cls: 'back' }) : ''}</div>
      ${step ? `<h1 tabindex="-1">${question[0]}</h1>` : `<h2>${question[0]}</h2>`}${question[1] ? `<p>${question[1]}</p>` : ''}
      <div class="answers">${question[2]}</div>
      ${step ? barbell(WEIGHT_ON_BAR[step], 2.5) : `<p><small>Травма, беременность, болезнь сердца или давление? Сначала поговори с врачом. Острая боль на тренировке значит «стоп».</small></p>
      <div>${button('look', '', 'Сначала посмотреть программы', { cls: 'plain' })}</div>`}`)
      .replace('class="band"', 'class="band ask"');
  },

  back: ({ app, params }) => { if (!params.step) return false; params.step--; app.render(); return true; },

  actions: {
    look: ({ app }) => app.open('catalog'),
    next: ({ app, params }) => {
      const name = STEPS[params.step], value = read(document.querySelector('#answer').value), [low, high] = LIMITS[name];
      if (!(value >= low && value <= high) || (name === 'age' && value % 1)) {
        return app.toast(name === 'age' ? `Нужен возраст от ${low} до ${high}` : `Нужен вес от ${low} до ${high} кг`);
      }
      welcome.actions.answer({ app, params }, value);
    },
    answer: ({ app, params }, value) => {
      params.answers[STEPS[params.step]] = value;
      if (params.step < STEPS.length - 1) { params.step++; return app.render({ top: true }); }
      const { sex, age, experience, weight, sport } = params.answers;
      app.coach.saveUser({ sex, birth: new Date().getFullYear() - age, since: sinceMonths(+experience), weight });
      app.coach.saveWishes({ sport, focus: null, days: null });
      return app.open('today');
    },
  },
};

const numberField = (label, mode, value = '') => `<label>${label}<input id="answer" inputmode="${mode}" autocomplete="off" data-enter="next" value="${value}"></label>`
  + button('next', '', 'Дальше', { cls: 'go' });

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
      <p>${esc(p.goal)}. ${days(p.dpw)} в неделю, ${weeks(p.weekCount)}, тренировка ${p.minutes.join('–')} минут.</p>
      ${button('choose', p.key, 'Выбрать эту программу', { cls: 'go' })}
      <div>${button('details', p.key, 'Посмотреть её целиком', { cls: 'plain' })}</div>`)}<main>
      <section class="band"><div class="in"><h2>Что тебе нужно?</h2>${sportButtons('sport', sport)}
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
    choose: ({ app }, key) => app.push('setup', { key }),
    details: ({ app }, key) => app.push('program', { key }),
    more: ({ app, params }) => { params.more = true; app.render(); },
    sport: (context, sport) => wish(context, { sport, focus: null, days: null }),
    focus: (context, focus) => wish(context, { focus: focus || null }),
    days: (context, n) => wish(context, { days: +n || null }),
  },
};

/** Новое пожелание. Число дней, под которое у новой цели нет программ, забываем. */
async function wish({ app, params }, fields) {
  Object.assign(params, { more: false, homeStep: null });
  app.coach.saveWishes(fields);
  await app.need(app.coach.state.wishes.sport);
  if (app.coach.state.wishes.sport === 'hm') return app.render({ top: true });
  const { focus, days: wanted } = app.coach.recommend();
  app.coach.saveWishes({ focus, days: wanted });
  return app.render();
}

// ---------- Максимумы перед стартом ----------
export const setup = {
  sports: ({ params }) => [params.key.slice(0, 2)],

  render({ app, params }) {
    const { coach } = app, program = coach.catalog.get(params.key), lifts = program.maxes, { level } = coach;
    const low = LEVELS.indexOf(level) < LEVELS.indexOf(program.level);
    return `${liftHeader({ app, params }, lifts, lifts.length ? 'Введи свои максимумы' : 'Максимумы здесь не нужны', esc(program.title))}
      <main><section class="band"><div class="in">
      ${low ? `<p class="note">По весу тела, стажу и максимумам тебе ближе уровень «${LEVEL_SHORT[level]}», а программа рассчитана на уровень «${LEVEL_SHORT[program.level]}». Начать можно, но на ступень ниже прогресс, скорее всего, пойдёт быстрее.</p>` : ''}
      ${program.sport === 'hm' ? homeSetup(lifts, () => liftFields({ app, params }, lifts)) : lifts.length ? `<p>От них считаются все веса цикла. Не знаешь какой-то максимум? Оставь как есть: я прикинул его по анкете и уточню по твоим отчётам.${coach.athlete.minor ? ' Тебе нет 18: вместо разового максимума лучше ввести чистый подход на 3–8 повторов.' : ''}</p>
        ${liftFields({ app, params }, lifts)}` : '<p>Рабочий вес подбираешь по запасу повторов. Я запомню его и подскажу, когда прибавить.</p>'}
      ${button('start', '', 'Начать цикл', { cls: 'go' })}</div></section></main>`;
  },

  leave: context => commitLifts(context),
  on: liftEvents,
  actions: {
    show: (context, lift) => liftEvents.show(context, lift),
    start: async context => {
      const { app, params } = context, { coach } = app, program = coach.catalog.get(params.key), running = coach.state.cycle;
      commitLifts(context);
      if (running) {
        await app.need(coach.currentSport);
        const old = coach.catalog.get(running.program)?.title ?? 'прежний цикл';
        const sure = await app.ask(`Сейчас идёт «${old}»`, `Новый цикл начнётся с первой недели, а этот остановится. Максимумы и дневник сохранятся.`, 'Сменить программу', 'Оставить прежнюю');
        if (!sure) return;
      }
      coach.startCycle(program);
      app.telegram.success();
      app.open('today');
    },
  },
};
