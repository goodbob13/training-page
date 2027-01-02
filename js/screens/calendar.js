// Календарь: неделя на вкладке «Сегодня», месяц с тренировками и выбор дней недели.
import { plainDayTitle } from '../directions.js';
import { MAX_DAYS, inRow, monday, monthStart, suggested, weekdayOf } from '../schedule.js';
import { timeOf } from '../weight.js';
import { button, date, dayName, days as daysText, esc, header, plural } from '../ui.js';
import { outcome } from './past.js';

const SHORT = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const FULL = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];
const ON = ['понедельник', 'вторник', 'среду', 'четверг', 'пятницу', 'субботу', 'воскресенье'];
const TIMES = ['', 'одним днём', 'двумя днями', 'тремя днями', 'четырьмя днями', 'пятью днями', 'шестью днями'];

const dateOf = day => date(timeOf(day)).replace(' ', '\u00a0');
const nameOf = day => `${FULL[weekdayOf(day)]}, ${dateOf(day)}`;
/** Когда кончится программа. Если ходить раз в неделю, это может быть и через год: тогда добавляем год. */
const endOf = (plan, today) => { const day = plan.at(-1).date; return `${dateOf(day)}${day - today > 300 ? ` ${new Date(timeOf(day)).getFullYear()} года` : ''}`; };
const shortList = days => days.map(x => SHORT[x].toLowerCase()).join(', ');
/** «сегодня», «завтра», «пятницу, 8 января»: после слова «на». */
export const forDay = (day, today) => day === today ? 'сегодня' : day === today + 1 ? 'завтра' : `${ON[weekdayOf(day)]}, ${dateOf(day)}`;
/** «сегодня», «завтра», «в пятницу, 8 января». */
export const when = (day, today) => day <= today + 1 ? forDay(day, today) : `${weekdayOf(day) === 1 ? 'во' : 'в'} ${forDay(day, today)}`;

const titleOf = (coach, program, day) => program && coach.explain ? plainDayTitle(program, day) : day.title;

const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 2.8v4M16 2.8v4"/></svg>';
const CHECK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 8.5 3.4 3.4L13 5"/></svg>', BELL = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 6.5v3M4 4.5v7M12 4.5v7M14.5 6.5v3M4 8h8"/></svg>';

/** Вид дня: сделано, по плану или отдых. Не только цветом: у сделанного галочка, у будущего гантель. */
const look = (day, { done, planned, today }) => {
  const kind = done.has(day) ? 'done' : planned.has(day) ? 'plan' : '';
  return { cls: `${kind}${day === today ? ' today' : ''}`, mark: `<i>${kind === 'done' ? CHECK : kind ? BELL : ''}</i>`, text: kind === 'done' ? 'тренировка сделана' : kind ? 'тренировка по плану' : 'отдых' };
};

// ---------- Неделя на «Сегодня» ----------
/** Что сегодня и когда следующая тренировка, одной фразой. */
function statusText({ schedule, current }) {
  const { next, today, missed } = schedule;
  if (!next) return 'Осталось отметить последний день отдыха, и программа пройдена.';
  if (!current.day.items.length && next.date === today) return 'Отдых позади, сегодня снова тренировка.';
  if (next.date === today) return missed ? `Сегодня тренировка. Она была намечена на ${forDay(missed, today)}, остальные сдвинулись вместе с ней.` : 'Сегодня тренировка.';
  const later = `Следующая тренировка ${when(next.date, today)}.`;
  if (schedule.done.has(today)) return `На сегодня всё. ${later}`;
  return missed ? `Тренировка ждёт тебя ${when(next.date, today)}. Можно и сегодня.` : `Сегодня отдых. ${later}`;
}

/** Неделя с отметками. Пока дни не выбраны, приглашение их выбрать. */
export function weekStrip(coach) {
  const { schedule } = coach;
  if (!coach.current) return '';
  if (!schedule.on) {
    return coach.state.prefs.calendar === false ? '' : `<div class="invite">${button('go', 'calendar', `${ICON}<span><b>В какие дни тренируешься?</b><small>Расставлю тренировки по датам</small></span>`)}${button('hideCalendar', '', '<svg viewBox="0 0 16 16" role="img" aria-label="Скрыть"><path d="m4 4 8 8M12 4l-8 8"/></svg>', { cls: 'x' })}</div>`;
  }
  const start = monday(schedule.today), facts = factsOf(schedule, schedule.plan());
  const text = statusText(coach), cells = SHORT.map((name, i) => { const { cls, mark } = look(start + i, facts); return `<span class="cell ${cls}"><small>${name}</small><b>${numberOf(start + i)}</b>${mark}</span>`; });
  return `<div class="weekly"><p>${text}</p><button type="button" class="strip" data-do="go" data-v="calendar" aria-label="Открыть календарь. ${text}">${cells.join('')}</button>
    ${schedule.stale ? `<p>${mismatch(coach, schedule.days)} ${button('go', 'calendar', 'Поменять дни', { cls: 'plain' })}</p>` : ''}</div>`;
}

const numberOf = day => new Date(timeOf(day)).getDate();
const factsOf = ({ done, today }, plan) => ({ done, today, planned: new Map(plan.map(x => [x.date, x])) });
const mismatch = ({ current }, days) => `Программа рассчитана на ${daysText(current.program.dpw)} в неделю, а отмечено ${days.length}.`;

// ---------- Экран ----------
export const calendar = {
  tab: 'today',
  sports: ({ app }) => [app.coach.currentSport, app.coach.pastSport].filter(Boolean),

  render({ app, params }) {
    const { coach } = app, { schedule, current } = coach, days = schedule.days ?? schedule.advice, plan = schedule.plan(days), { today } = schedule;
    const setup = params.setup ??= !schedule.on; // пока человек выбирает дни впервые, они стоят первыми и не прыгают от нажатий
    const lead = !current ? 'Здесь видно, в какие дни были тренировки.' : !setup ? statusText(coach) : 'Отметь дни, когда тебе удобно тренироваться, и я расставлю тренировки по датам.';
    const month = monthBand(coach, params, plan);
    return `${header(`${app.backButton()}<h1 tabindex="-1">Календарь</h1><p>${lead}</p>${current && !setup && plan.length ? `<p>Последняя тренировка программы: ${endOf(plan, today)}.</p>` : ''}
        ${current ? '' : button('go', 'today', coach.state.user ? 'Подобрать программу' : 'Выбрать программу', { cls: 'go' })}`)}
      <main>${!current ? month : setup ? daysBand(coach, days, plan, setup) + month : month + daysBand(coach, days, plan, setup)}</main>`;
  },

  actions: {
    weekday: ({ app }, day) => {
      const { schedule } = app.coach, had = (schedule.days ?? schedule.advice).includes(+day);
      if (!schedule.toggle(+day)) return app.toast(had ? 'Оставь хотя бы один день' : 'Один день в неделе оставь для отдыха');
      return app.render();
    },
    accept: ({ app, params }) => {
      const { schedule } = app.coach;
      if (!schedule.on) schedule.choose(schedule.advice);
      params.setup = false;
      app.toast('Готово, тренировки стоят в календаре');
      return app.render({ top: true });
    },
    advice: ({ app }) => { const { schedule } = app.coach; schedule.choose(schedule.advice); return app.render(); },
    keep: ({ app }) => { app.coach.schedule.keep(); return app.render(); },
    drop: async ({ app }) => {
      if (!await app.ask('Убрать календарь?', 'Дни недели забуду. Программа, максимумы и дневник останутся.', 'Убрать', 'Оставить')) return;
      app.coach.schedule.drop();
      app.coach.state.prefs.calendar = false; // человек отказался: на «Сегодня» больше не предлагаем
      app.store.save();
      app.open('today');
      app.toast('Календарь убран. Вернуть его можно кнопкой под планом');
    },
    month: ({ app, params }, start) => { params.month = +start; return app.render(); },
    day: ({ app, params }, day) => { params.day = +day; return app.render(); },
    week: ({ app }, week) => app.push('plan', { week: +week }),
    fix: ({ app }, id) => app.push('report', { edit: +id }),
  },
};

// ---------- Дни недели ----------
function daysBand(coach, days, plan, setup) {
  const { current: { program } } = coach, advice = suggested(program);
  const row = SHORT.map((name, i) => button('weekday', i, name, { pressed: days.includes(i) })).join('');
  return `<section class="band${setup ? '' : ' soft'}"><div class="in"><h2>${setup ? 'Выбери дни' : 'Дни тренировок'}</h2>
    <p>Программа рассчитана на ${daysText(program.dpw)} в неделю${setup ? `. Советую ${shortList(advice)}` : ''}.</p>
    <div class="weekdays" role="group" aria-label="Дни тренировок">${row}</div>${adviceNote(coach, days, plan)}
    ${setup ? button('accept', '', 'Поставить в календарь', { cls: 'go' }) : `${String(days) === String(advice) ? '' : `<div>${button('advice', '', `Как советует программа: ${shortList(advice)}`)}</div>`}
    <p class="mut">Не вышло в свой день? Тренируйся в любой другой или дождись следующего: остальные тренировки сдвинутся сами.</p><div>${button('drop', '', 'Убрать календарь', { cls: 'plain' })}</div>`}</div></section>`;
}

/** Что значит такой выбор дней. Одно замечание за раз, самое важное. */
function adviceNote(coach, days, plan) {
  const { schedule, current: { program } } = coach, { dpw } = program, n = days.length;
  const text = n < dpw ? `С ${TIMES[n]} программа займёт больше времени${plan.length ? `, последняя тренировка ${endOf(plan, schedule.today)}` : ''}. Сами тренировки не изменятся.`
    : n > dpw ? `С ${TIMES[n]} на отдых останется меньше, чем задумано в программе. Мышцы растут, когда отдыхаешь, поэтому лучше ${dpw}.`
      : n <= 3 && inRow(days) ? 'Здесь две тренировки подряд. Лучше, когда между ними есть день отдыха: на второй день сил обычно меньше.' : '';
  return !text ? '' : `<div class="note"><p>${schedule.stale ? `${mismatch(coach, days)} ` : ''}${text}</p>${schedule.stale ? `<div>${button('keep', '', 'Оставить так')}</div>` : ''}</div>`;
}

// ---------- Месяц ----------
function monthBand(coach, params, plan) {
  const { schedule } = coach, facts = factsOf(schedule, plan), { today } = facts, all = [...facts.done.keys(), ...facts.planned.keys(), today];
  const usual = plan[0]?.date ?? (Math.max(0, ...facts.done.keys()) || today); // ближайшая тренировка, а без программы последняя сделанная
  const start = params.month ??= monthStart(plan.length ? today : usual), end = monthStart(start, 1), first = Math.min(...all), last = Math.max(...all);
  const at = new Date(timeOf(start)), name = at.toLocaleDateString('ru-RU', { month: 'long' });
  const picked = params.day ?? usual;
  const arrow = (to, text, open, path) => `<button type="button" data-do="month" data-v="${to}" aria-label="${text}"${open ? '' : ' disabled'}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="${path}"/></svg></button>`;
  const cells = Array.from({ length: end - start }, (_, i) => {
    const day = start + i, { cls, mark, text } = look(day, facts);
    return `<button type="button" class="cell ${cls}" data-do="day" data-v="${day}" aria-pressed="${day === picked}" aria-label="${nameOf(day)}, ${day === today ? 'сегодня, ' : ''}${text}"><b>${i + 1}</b>${mark}</button>`;
  });
  return `<section class="band"><div class="in"><div class="month"><div class="turn">${arrow(monthStart(start, -1), 'Прошлый месяц', start > first, 'M10 3 5 8l5 5')}<h2>${name[0].toUpperCase()}${name.slice(1)} ${at.getFullYear()}</h2>${arrow(end, 'Следующий месяц', end <= last, 'm6 3 5 5-5 5')}</div>
    <div class="grid"><div class="heads" aria-hidden="true">${SHORT.map(x => `<small>${x}</small>`).join('')}</div>${'<span></span>'.repeat(weekdayOf(start))}${cells.join('')}</div>
    <p class="legend"><span><i class="cell done">${CHECK}</i>сделано</span>${coach.current ? `<span><i class="cell plan">${BELL}</i>по плану</span>` : ''}<span><i class="cell today"></i>сегодня</span></p></div>
    ${picked >= start && picked < end ? dayCard(coach, picked, facts) : '<p class="mut">Нажми на день, чтобы увидеть тренировку.</p>'}</div></section>`;
}

/** Что в выбранный день: сделанные тренировки, тренировка по плану или отдых. */
function dayCard(coach, day, { done, planned, today }) {
  const past = new Map(coach.pastDays.map(x => [x.id, x])), made = done.get(day) ?? [], plan = planned.get(day);
  const lines = made.map(w => `<p><b>${esc(titleOf(coach, coach.catalog.get(w.program), w))}</b><br>${dayName(w)}. ${past.has(w.id) ? outcome(past.get(w.id)) : sizeOf(w)}</p>${past.has(w.id) ? `<div>${button('fix', w.id, 'Исправить отчёт')}</div>` : ''}`);
  if (plan) lines.push(`<p><b>${esc(titleOf(coach, coach.current.program, plan.plan))}</b><br>${dayName(plan)}. ${plural(plan.plan.items.length, 'упражнение', 'упражнения', 'упражнений')}</p><div>${day === today ? button('go', 'today', 'К тренировке') : button('week', plan.week, 'План этой недели')}</div>`);
  if (!lines.length) lines.push(`<p>${day < today ? 'В этот день тренировки не было.' : 'День отдыха.'}</p>`);
  return `<div class="note picked" aria-live="polite"><h3>${nameOf(day)}</h3>${lines.join('')}</div>`;
}

const sizeOf = ({ work, scores }) => [work.length && plural(work.length, 'упражнение', 'упражнения', 'упражнений'), scores.length && plural(scores.length, 'комплекс', 'комплекса', 'комплексов')].filter(Boolean).join(', ');
