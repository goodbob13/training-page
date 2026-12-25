// Вкладка «Сегодня»: день перед тренировкой, план цикла и итоги.
import { usesMax, warmupSets, workingWeight } from '../domain.js';
import { LIFT, barPanel, button, dayTable, days, esc, face, header, heaviest, lower, maxText, num, plural, weekButtons, weeks } from '../ui.js';
import { recommend } from './start.js';

const share = ({ cycle, program }) => {
  const total = program.weeks.reduce((sum, w) => sum + w.days.length, 0);
  return (program.weeks.slice(0, cycle.week).reduce((sum, w) => sum + w.days.length, 0) + cycle.day) / total;
};
const progressBar = part => `<div class="progress" role="img" aria-label="Пройдено ${Math.round(part * 100)}%"><i style="width:${part * 100}%"></i></div>`;

export const today = {
  tab: 'today',
  sports: ({ app }) => app.coach.currentSport ? [app.coach.currentSport] : recommend.sports({ app }),

  render(context) {
    const { app, params } = context, { coach } = app, { current } = coach;
    if (!current) return recommend.render(context);
    const { cycle, program, day } = current, week = program.weeks[cycle.week];
    const place = `Неделя ${cycle.week + 1} из ${program.weeks.length}, день ${cycle.day + 1}. ${esc(week.phase)}`;
    const back = coach.comeback, lifts = heaviest(day.items, coach.maxes, coach.step), running = !!coach.session;
    const start = !day.items.length ? button('skip', '', 'Отдых засчитан', { cls: 'go' })
      : button('begin', '', running ? 'Продолжить тренировку' : 'Начать тренировку', { cls: 'go' });
    return `${header(`<div><p>${place}</p><h1 tabindex="-1">${esc(day.items.length ? day.title : 'День отдыха')}</h1></div>${progressBar(share(current))}
        ${day.items.length ? `<div id="onbar">${barPanel(lifts, params.lift ?? 0, coach.step, '', app.fresh(params, lifts))}</div>` : `<div class="hero">${face(app.festive)}<p>Сегодня восстановление: сон, прогулка, вода. Мышцы растут именно сейчас.</p></div>`}
        ${back ? '' : start}`, { festive: app.festive })}
      <main>${back ? comebackNote(back, cycle.week, start) : ''}
      ${day.items.length ? `<section class="band"><div class="in"><h2>План на сегодня</h2>${warmup(coach, day)}${dayTable(day, coach.shownMaxes(), coach.step)}</div></section>` : ''}
      <section class="band soft"><div class="in"><h2>${esc(program.title)}</h2>
        <p>${esc(program.goal)}. ${weeks(program.weeks.length)}, ${days(program.dpw)} в неделю.</p>
        <div class="row">${button('go', 'plan', 'Весь план')}${button('details', program.key, 'О программе')}
        ${running || !day.items.length ? '' : button('skip', '', 'Пропустить день')}${button('change', '', 'Сменить программу')}</div></div></section></main>`;
  },

  actions: {
    ...recommend.actions,
    lift: ({ app, params }, i) => { params.lift = +i; app.render(); },
    begin: ({ app }) => { app.coach.startWorkout(); app.open('workout'); },
    details: ({ app }, key) => app.showProgram(key),
    change: async ({ app }) => {
      if (!await app.ask('Остановить цикл?', 'Подберу другую программу. Максимумы и дневник сохранятся.', 'Подобрать другую', 'Оставить эту')) return;
      app.coach.stopCycle();
      app.open('today');
    },
    skip: async ({ app }) => {
      const { day } = app.coach.current;
      if (day.items.length && !await app.ask('Пропустить этот день?', 'План перейдёт к следующему дню. Если просто нет времени сегодня, ничего не нажимай: тренировка дождётся тебя.', 'Пропустить', 'Оставить')) return;
      const summary = app.coach.skipDay();
      if (summary.weekClosed === null) { app.open('today'); app.toast('Готово, план перешёл к следующему дню'); } else app.open('summary', { summary });
    },
    comeback: ({ app }, accept) => { app.coach.answerComeback(accept === 'yes'); app.render({ top: true }); },
  },
};

function warmup(coach, day) {
  const first = day.items.find(usesMax), weight = first && workingWeight(first, 1, coach.maxes, coach.step);
  const sets = weight ? warmupSets(weight, coach.step) : [];
  return sets.length ? `<p>Подводка к движению «${esc(lower(first.name))}»: ${sets.map(([w, r]) => `<b>${num(w)}</b>\u00a0×\u00a0${r}`).join(', ')}.</p>` : '';
}

function comebackNote({ daysOff, week, factor }, now, start) {
  const advice = [week === now ? 'начать эту неделю заново' : `вернуться на неделю ${week + 1}`];
  if (factor < 1) advice.push(`снизить максимумы на ${Math.round((1 - factor) * 100)}%`);
  return `<section class="band"><div class="in"><div class="note"><h2>С возвращением!</h2><p>Перерыв: ${days(daysOff)}. Советую ${advice.join(' и ')}: вес снова будет по силам, а форма вернётся быстро.</p>
    ${button('comeback', 'yes', 'Сделать так', { cls: 'go' })}${button('comeback', 'no', 'Продолжить как было', { cls: 'wide' })}</div></div></section>`;
}

// ---------- Весь план ----------
export const plan = {
  tab: 'today',
  sports: ({ app }) => app.coach.currentSport ? [app.coach.currentSport] : [],

  render({ app, params }) {
    const { coach } = app;
    if (!coach.current) return app.redirect('today');
    const { cycle, program } = coach.current, week = params.week ??= cycle.week;
    const maxes = coach.maxesAtWeek(program, week, cycle.week), lifts = heaviest(program.weeks[week].days.flatMap(d => d.items), maxes, coach.step);
    return `${header(`${app.backButton()}<h1 tabindex="-1">${esc(program.title)}</h1>${weekButtons(program.weeks.length, week)}
        ${barPanel(lifts, params.lift ?? 0, coach.step, `, неделя ${week + 1}`, app.fresh(params, lifts))}`, { festive: app.festive })}
      <main><section class="band"><div class="in"><h2>Неделя ${week + 1}. ${esc(program.weeks[week].phase)}</h2>
      ${week > cycle.week ? '<p>Такие веса будут, если до этой недели всё сделать по плану.</p>' : ''}
      <div class="days">${program.weeks[week].days.map((day, i) => `<div class="day"><h3>День ${i + 1}. ${esc(day.title)}${week === cycle.week && i === cycle.day ? ' <span class="now">сейчас</span>' : ''}</h3>${dayTable(day, maxes, coach.step)}</div>`).join('')}</div></div></section></main>`;
  },

  actions: {
    week: ({ app, params }, n) => { params.week = +n; app.render(); },
    lift: ({ app, params }, i) => { params.lift = +i; app.render(); },
  },
};

// ---------- Итоги ----------
function changeLine({ lift, before, after, reason }) {
  const [a, b] = [maxText(lift, before), maxText(lift, after)];
  if (!before) return `<li>${LIFT[lift]}: <b class="up">${b}</b></li>`;
  if (a === b) return `<li>${LIFT[lift]}: <b>${b}</b>, ${reason}</li>`;
  return `<li>${LIFT[lift]}: ${a} → <b class="${after > before ? 'up' : 'down'}">${b}</b>, ${reason}</li>`;
}

export const summary = {
  tab: 'today',
  sports: ({ app, params }) => [params.summary.program.slice(0, 2), ...(app.coach.currentSport ? [app.coach.currentSport] : [])],

  render({ app, params }) {
    const { coach } = app, s = params.summary, program = coach.catalog.get(s.program), next = coach.current;
    const title = s.cycleFinished ? 'Цикл пройден!' : s.sets || s.rounds ? 'Тренировка записана' : `Неделя ${s.weekClosed + 1} закрыта`;
    const tonnes = Number((s.tonnage / 1000).toFixed(1));
    const tiles = [[s.sets, plural(s.sets, 'подход', 'подхода', 'подходов').split('\u00a0')[1]], [s.rounds, plural(s.rounds, 'комплекс', 'комплекса', 'комплексов').split('\u00a0')[1]],
      [tonnes && num(tonnes), Number.isInteger(tonnes) ? `${plural(tonnes, 'тонна', 'тонны', 'тонн').split('\u00a0')[1]} поднято` : 'тонны поднято'], [s.minutes, 'мин в зале']].filter(([value]) => value);
    const block = (heading, html) => `<section class="band"><div class="in"><h2>${heading}</h2>${html}</div></section>`;
    return `${header(`<div class="hero">${face(app.festive)}<h1 tabindex="-1">${title}</h1></div>
        ${tiles.length ? `<div class="tiles">${tiles.map(([value, name]) => `<div><span class="big">${value}</span>${name}</div>`).join('')}</div>` : ''}
        ${s.sets || s.rounds ? `<p>Это ${coach.state.log.length}-я тренировка в дневнике.</p>` : ''}`, { festive: app.festive })}<main>
      ${s.tested.length ? block('Новые максимумы', `<ul class="list">${s.tested.map(changeLine).join('')}</ul>`) : ''}
      ${s.changes.length ? block(`Неделя ${s.weekClosed + 1} закрыта, максимумы пересчитаны`, `<ul class="list">${s.changes.map(changeLine).join('')}</ul>`) : ''}
      ${s.easy.length ? block('Шло слишком легко', `<p>${s.easy.map(x => LIFT[x]).join(', ')}: запас намного больше расчётного. Проверь этот максимум, возможно, он занижен.</p><div>${button('go', 'maxes', 'Открыть максимумы')}</div>`) : ''}
      ${s.cycleFinished ? block('Что дальше', `<p>${esc(program.after)}</p>${button('go', 'today', 'Подобрать следующую', { cls: 'go' })}<div class="row">${button('go', 'maxes', 'Обновить максимумы')}${button('again', program.key, 'Пройти ещё раз')}</div>`)
        : next ? block('Дальше', `<p>Неделя ${next.cycle.week + 1}, день ${next.cycle.day + 1}. <b>${esc(next.day.title)}</b></p>${button('go', 'today', 'Готово', { cls: 'go' })}`) : ''}</main>`;
  },
  actions: { again: ({ app }, key) => app.push('setup', { key }) },
};
