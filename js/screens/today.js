// Вкладка «Сегодня»: день перед тренировкой, план цикла и итоги.
import { exerciseOf, exercises } from '../base.js';
import { body, circuitHero, workOf } from '../body.js';
import { plainDayTitle } from '../directions.js';
import { thumb } from '../shapes.js';
import { barPanel, button, dayTable, days, esc, explainSwitch, header, heaviest, picture, tableHelp, tipBand, warmupButton, weekButtons, weeks } from '../ui.js';
import { forDay, weekStrip } from './calendar.js';
import { advised, care, careBand, careButton } from './care.js';
import { todayFood } from './diet.js';
import { outcome } from './past.js';
import { phaseText } from '../words.js';
import { plainDay } from './plain.js';
import { recommend } from './start.js';

const share = ({ cycle, program }) => {
  const total = program.weeks.reduce((sum, w) => sum + w.days.length, 0);
  return (program.weeks.slice(0, cycle.week).reduce((sum, w) => sum + w.days.length, 0) + cycle.day) / total;
};
/** Какая это тренировка по счёту, без дней отдыха. */
const place = ({ cycle, program }) => {
  const all = program.weeks.flatMap((w, week) => w.days.filter(d => d.items.length).map(d => ({ week, i: w.days.indexOf(d) })));
  return `Тренировка ${all.filter(x => x.week < cycle.week || (x.week === cycle.week && x.i <= cycle.day)).length} из ${all.length}`;
};
const progressBar = part => `<div class="progress" role="img" aria-label="Пройдено ${Math.round(part * 100)}%"><i style="width:${part * 100}%"></i></div>`;

const PICTURES = 400; // мс
const LONG = 20;      // букв в названии дня, после которых шрифт мельче: рядом стоит рисунок
const pictures = () => Promise.all([exercises.load(), body.load()]);
/** Картинка упражнения. Пока не загрузилась или её нет, место остаётся пустым, чтобы строки не прыгали. */
const pictureOf = item => { const x = exerciseOf(item.name); return x ? thumb(x) : '<span class="thumb"></span>'; };
/** Рисунок дня: карта мышц или герой, нажатие меняет одно на другое. Мышцы дня неизвестны (например, день старта)? Просто герой. */
const look = (work, hero, unknown, turn) => work && body.sides
  ? button('look', '', `${hero ? picture(work.hero, work.hero === 'turnik' ? 'hang' : '') : body.map(work.muscles)}<span class="hint">${hero ? 'Показать мышцы' : 'Показать героя'}</span>`, { cls: `look${hero ? ' on' : ''}` })
  : `<span class="look">${unknown ? picture(circuitHero(turn)) : ''}</span>`;

export const today = {
  tab: 'today',
  sports: ({ app }) => app.coach.currentSport ? [app.coach.currentSport] : recommend.sports({ app }),

  /** Картинки немного ждём, а подробному плану без них нельзя. Не успели? Экран откроется и дорисует их сам. */
  ready: ({ app }) => app.coach.state.cycle && (app.coach.explain ? exercises.load().catch(console.warn) : Promise.race([pictures().catch(console.warn), new Promise(late => setTimeout(late, PICTURES))])),

  render(context) {
    const { app, params } = context, { coach } = app, { current } = coach, { prefs } = coach.state, { explain } = coach;
    if (!current) return recommend.render(context);
    const { cycle, program, day } = current, week = program.weeks[cycle.week];
    const where = explain && day.items.length ? place(current) : `Неделя ${cycle.week + 1} из ${program.weeks.length}, день ${cycle.day + 1}. ${esc(phaseText(week.phase))}`;
    if (day.items.length && !(body.sides && exercises.items.length)) pictures().then(() => app.refresh('today'), console.warn);
    const turn = cycle.week + cycle.day; // и на соседней неделе, и в соседний день герой другой
    const work = day.items.length && exercises.items.length ? workOf(day, { get: id => exercises.get(id), named: exerciseOf }, turn) : null;
    const { next } = coach.schedule, back = coach.comeback, lifts = heaviest(day.items, coach.maxes, coach.step);
    const start = day.items.length ? button('report', '', 'Тренировка закончена', { cls: 'go' }) : button('skip', '', 'День отдыха прошёл', { cls: 'go' });
    const title = !day.items.length ? 'День отдыха' : explain ? plainDayTitle(program, day) : day.title;
    return `${header(`<div class="day-top"><div><p>${where}</p><h1 tabindex="-1"${title.length > LONG ? ' class="long"' : ''}>${esc(title)}</h1>${progressBar(share(current))}
          ${work ? `<p class="works">${work.names.join(', ')}</p>` : ''}</div>${day.items.length ? look(work, prefs.hero, exercises.items.length && !work, turn) : ''}</div>
        ${day.items.length ? '' : `<div class="hero">${picture('yoga', 'guest')}<p>Сегодня восстановление: сон, прогулка, вода. Мышцы растут именно сейчас.</p></div>`}
        ${back ? '' : weekStrip(coach)}${back ? '' : start}${coach.pastDays.length ? `<div>${button('go', 'past', 'Исправить прошлый день', { cls: 'plain' })}</div>` : ''}`)}
      <main>${back ? comebackNote(back, cycle.week, start) : ''}
      ${day.items.length ? `<section class="band"><div class="in"><h2>План на ${next ? forDay(next.date, coach.schedule.today) : 'сегодня'}</h2>${!explain && lifts.length ? `<div id="onbar" class="on-bar">${barPanel(lifts, params.lift ?? 0, coach.step, '', app.fresh(params, lifts))}</div>` : ''}${explain ? explainSwitch(coach) : ''}${careBand(coach)}<div class="row">${warmupButton(program, cycle.week, cycle.day, explain ? 'Сначала разминка' : 'Разминка')}${careButton(coach)}</div>${coach.shouldScale && day.items.some(x => x.metcon) ? '<p class="note">Два последних комплекса дались очень тяжело. Сегодня убери примерно пятую часть повторов или веса.</p>' : ''}${explain ? plainDay(program, advised(coach, day), coach) : dayTable(advised(coach, day), coach.shownMaxes(), coach.step, coach, pictureOf) + tableHelp([day]) + explainSwitch(coach)}</div></section>` : ''}
      ${tipBand(coach)}
      <section class="band soft"><div class="in"><h2>${esc(program.title)}</h2>
        <p>${esc(program.goal)}. ${weeks(program.weeks.length)}, ${days(program.dpw)} в неделю.</p>
        <div class="row">${button('go', 'plan', 'Весь план')}${button('go', 'calendar', 'Календарь')}${button('details', program.key, 'О программе')}
        ${button('go', 'maxes', 'Мои максимумы')}${!day.items.length ? '' : button('skip', '', 'Пропустить день')}${button('change', '', 'Сменить программу')}</div></div></section>${todayFood(coach)}</main>`;
  },

  actions: {
    ...recommend.actions,
    lift: ({ app, params }, i) => { params.lift = +i; app.render(); },
    look: ({ app }) => { const { prefs } = app.coach.state; prefs.hero = !prefs.hero; app.store.save(); return app.render(); },
    report: ({ app }) => app.push('report'),
    care: ({ app }) => app.push('care'),
    careOver: care.actions.finish,
    swap: ({ app }, i) => app.push('swap', { index: +i }),
    details: ({ app }, key) => app.push('program', { key, plain: app.coach.explain }),
    change: async ({ app }) => {
      if (!await app.ask('Остановить программу?', 'Подберу другую. Максимумы и дневник сохранятся.', 'Подобрать другую', 'Оставить эту')) return;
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

function comebackNote({ daysOff, week, factor }, now, start) {
  const advice = [week === now ? 'начать эту неделю заново' : `вернуться на неделю ${week + 1}`];
  if (factor < 1) advice.push(`уменьшить веса на ${Math.round((1 - factor) * 100)}%`);
  return `<section class="band"><div class="in"><div class="note"><h2>С возвращением!</h2><p>Перерыв: ${days(daysOff)}. Советую ${advice.join(' и ')}: так вес будет по силам, а прежняя форма вернётся быстро.</p>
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
    const list = program.weeks[week].days.map((_, i) => coach.dayAt(week, i)), maxes = coach.maxesAtWeek(program, week, cycle.week), lifts = heaviest(list.flatMap(d => d.items), maxes, coach.step);
    return `${header(`${app.backButton()}<h1 tabindex="-1">${esc(program.title)}</h1>${weekButtons(program.weeks.length, week)}
        ${barPanel(lifts, params.lift ?? 0, coach.step, `, неделя ${week + 1}`, app.fresh(params, lifts))}`)}
      <main><section class="band"><div class="in"><h2>Неделя ${week + 1}. ${esc(phaseText(program.weeks[week].phase))}</h2>
      ${week > cycle.week ? '<p>Такие веса будут, если до этой недели всё сделать по плану.</p>' : ''}
      <div class="days">${list.map((day, i) => `<div class="day"><h3>День ${i + 1}. ${esc(day.title)}${week === cycle.week && i === cycle.day ? ' <span class="now">сейчас</span>' : ''}</h3>${past.has(i) ? `<p>${outcome(past.get(i))}. ${button('fix', past.get(i).id, 'Исправить', { cls: 'plain' })}</p>` : ''}${warmupButton(program, week, i)}${dayTable(day, maxes, coach.step)}</div>`).join('')}</div>${tableHelp(list)}</div></section></main>`;
  },

  actions: {
    fix: ({ app }, id) => app.push('report', { edit: +id }),
    week: ({ app, params }, n) => { params.week = +n; app.render(); },
    lift: ({ app, params }, i) => { params.lift = +i; app.render(); },
  },
};
