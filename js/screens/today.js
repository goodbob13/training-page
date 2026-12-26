// Вкладка «Сегодня»: день перед тренировкой, план цикла и итоги.
import { usesMax, warmupSets, workingWeight } from '../domain.js';
import { barPanel, button, dayTable, days, esc, face, header, heaviest, lower, num, weekButtons, weeks } from '../ui.js';
import { outcome } from './past.js';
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
    const back = coach.comeback, lifts = heaviest(day.items, coach.maxes, coach.step);
    const start = day.items.length ? button('report', '', 'Тренировка закончена', { cls: 'go' }) : button('skip', '', 'Отдых засчитан', { cls: 'go' });
    return `${header(`<div><p>${place}</p><h1 tabindex="-1">${esc(day.items.length ? day.title : 'День отдыха')}</h1></div>${progressBar(share(current))}
        ${day.items.length ? `<div id="onbar">${barPanel(lifts, params.lift ?? 0, coach.step, '', app.fresh(params, lifts))}</div>` : `<div class="hero">${face(app.festive)}<p>Сегодня восстановление: сон, прогулка, вода. Мышцы растут именно сейчас.</p></div>`}
        ${back ? '' : start}${coach.pastDays.length ? `<div>${button('go', 'past', 'Исправить прошлый день', { cls: 'plain' })}</div>` : ''}`)}
      <main>${back ? comebackNote(back, cycle.week, start) : ''}
      ${day.items.length ? `<section class="band"><div class="in"><h2>План на сегодня</h2>${warmup(coach, day)}${coach.shouldScale && day.items.some(x => x.metcon) ? '<p class="note">Два последних комплекса были на пределе. Сегодня убери примерно пятую часть повторов или веса.</p>' : ''}${dayTable(day, coach.shownMaxes(), coach.step, x => coach.accessoryWeight(x))}</div></section>` : ''}
      <section class="band soft"><div class="in"><h2>${esc(program.title)}</h2>
        <p>${esc(program.goal)}. ${weeks(program.weeks.length)}, ${days(program.dpw)} в неделю.</p>
        <div class="row">${button('go', 'plan', 'Весь план')}${button('details', program.key, 'О программе')}
        ${button('go', 'maxes', 'Мои максимумы')}${!day.items.length ? '' : button('skip', '', 'Пропустить день')}${button('change', '', 'Сменить программу')}</div></div></section></main>`;
  },

  actions: {
    ...recommend.actions,
    lift: ({ app, params }, i) => { params.lift = +i; app.render(); },
    report: ({ app }) => app.push('report'),
    details: ({ app }, key) => app.push('program', { key }),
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
    const past = new Map(coach.pastDays.filter(x => x.week === week && x.plan.items.length).map(x => [x.day, x]));
    const maxes = coach.maxesAtWeek(program, week, cycle.week), lifts = heaviest(program.weeks[week].days.flatMap(d => d.items), maxes, coach.step);
    return `${header(`${app.backButton()}<h1 tabindex="-1">${esc(program.title)}</h1>${weekButtons(program.weeks.length, week)}
        ${barPanel(lifts, params.lift ?? 0, coach.step, `, неделя ${week + 1}`, app.fresh(params, lifts))}`)}
      <main><section class="band"><div class="in"><h2>Неделя ${week + 1}. ${esc(program.weeks[week].phase)}</h2>
      ${week > cycle.week ? '<p>Такие веса будут, если до этой недели всё сделать по плану.</p>' : ''}
      <div class="days">${program.weeks[week].days.map((day, i) => `<div class="day"><h3>День ${i + 1}. ${esc(day.title)}${week === cycle.week && i === cycle.day ? ' <span class="now">сейчас</span>' : ''}</h3>${past.has(i) ? `<p>${outcome(past.get(i))}. ${button('fix', past.get(i).id, 'Исправить', { cls: 'plain' })}</p>` : ''}${dayTable(day, maxes, coach.step)}</div>`).join('')}</div></div></section></main>`;
  },

  actions: {
    fix: ({ app }, id) => app.push('report', { edit: +id }),
    week: ({ app, params }, n) => { params.week = +n; app.render(); },
    lift: ({ app, params }, i) => { params.lift = +i; app.render(); },
  },
};
