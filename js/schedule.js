// Календарь: в какие дни недели человек тренируется и на какие даты приходятся тренировки. Чистый расчёт, без экрана.
// Программа это очередь тренировок. Даты не хранятся: каждый раз раскладываем остаток очереди по выбранным дням,
// поэтому пропуск, лишняя тренировка или исправленный отчёт сдвигают всё остальное сами.
import { dayOf, timeOf } from './weight.js';

export const MAX_DAYS = 6; // хотя бы один день в неделе отдых: чаще не тренирует ни одна программа
const NAMES = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
const USUAL = [, [0], [0, 3], [0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 4, 5], [0, 1, 2, 3, 4, 5]];

/** День недели по номеру дня: понедельник 0, воскресенье 6. */
export const weekdayOf = day => (day + 3) % 7;
/** Понедельник той же недели. */
export const monday = day => day - weekdayOf(day);

/** Какие дни советует сама программа: «Пн / Ср / Пт или через день» → [0, 2, 4]. Расписания нет или оно непонятно? Обычные дни. */
export function suggested({ dpw, schedule }) {
  const text = (schedule ?? '').toLowerCase().split(' или ')[0].replace(/(пн|вт|ср|чт|пт|сб|вс) отдых/g, '');
  const found = [...new Set(text.match(/(?<![а-яё])(пн|вт|ср|чт|пт|сб|вс)(?![а-яё])/g))].map(x => NAMES.indexOf(x)).sort((a, b) => a - b);
  return found.length === dpw ? found : USUAL[dpw];
}

/** Ближайший день не раньше этого, который человек отметил. */
function nextOf(days, from) {
  while (!days.includes(weekdayOf(from))) from++;
  return from;
}

/** Есть ли две тренировки подряд. Воскресенье и понедельник тоже соседи. */
export const inRow = days => days.some(x => days.includes((x + 1) % 7));

/** Все тренировки программы по порядку, начиная с указанного места: [{week, day, plan}]. Дни отдыха тоже здесь, у них нет упражнений. */
const queue = (program, week, day) => program.weeks.flatMap((w, i) => w.days.map((plan, n) => ({ week: i, day: n, plan })))
  .filter(x => x.week > week || (x.week === week && x.day >= day));

export class Schedule {
  constructor(coach) { this.coach = coach; }

  get #saved() { return this.coach.state.schedule; }
  get today() { return dayOf(this.coach.now()); }
  /** Выбранные дни недели или null, если календарь не включён. */
  get days() { return this.#saved?.days ?? null; }
  /** Календарь включён, и есть что по нему расставлять. */
  get on() { return !!(this.days && this.coach.current); }

  /** Какие дни показать, пока человек не выбрал свои. */
  get advice() { const { current } = this.coach; return current && suggested(current.program); }

  choose(days) {
    const { current } = this.coach;
    this.#save({ days: [...days].sort((a, b) => a - b), since: this.today, dpw: current?.program.dpw ?? null });
  }
  /** Добавляет или убирает день. false, если тогда не останется тренировок или отдыха. */
  toggle(day, from = this.days ?? this.advice) {
    const next = from.includes(day) ? from.filter(x => x !== day) : [...from, day];
    if (!next.length || next.length > MAX_DAYS) return false;
    this.choose(next);
    return true;
  }
  /** Число дней не совпадает с программой, и человека это устраивает. */
  keep() { this.#save({ ...this.#saved, dpw: this.coach.current.program.dpw }); }
  drop() { this.#save(null); }
  #save(schedule) { this.coach.state.schedule = schedule; this.coach.store.save(); }

  /** Начата программа с другим числом тренировок, а дни остались от прошлой. */
  get stale() { return this.on && this.days.length !== this.coach.current.program.dpw && this.#saved.dpw !== this.coach.current.program.dpw; }

  /** Последний день, когда человек тренировался или сам пропустил тренировку: в этот день следующую уже не ставим. */
  get #last() {
    const { log } = this.coach.state, skipped = this.coach.pastDays.filter(x => x.type === 'skip' && x.plan.items.length);
    return Math.min(this.today, Math.max(0, ...[log.at(-1)?.finished, skipped.at(-1)?.at].filter(Boolean).map(dayOf)));
  }

  /** Первый день, на который можно ставить следующую тренировку. */
  get #from() { return Math.max(this.#last + 1, dayOf(Math.max(this.coach.state.cycle.started, this.coach.state.cycle.resumed ?? 0))); }

  /** Раскладывает остаток программы по дням недели: [{date, week, day, plan}], только тренировки. */
  plan(days = this.days) {
    const { current } = this.coach;
    if (!current || !days) return [];
    const result = [];
    let free = this.#from;
    for (const x of queue(current.program, current.cycle.week, current.cycle.day)) {
      if (!x.plan.items.length) { free++; continue; } // день отдыха занимает сутки сразу после тренировки
      const date = nextOf(days, Math.max(free, this.today));
      result.push({ ...x, date });
      free = date + 1;
    }
    return result;
  }

  /** Ближайшая тренировка: {date, week, day, plan} или null. */
  get next() { return this.on ? this.plan()[0] ?? null : null; }

  /** Тренировка ли в этот день: по плану или уже сделана. null, если календарь не включён. */
  trains(day) { return this.on ? this.done.has(day) || this.plan().some(x => x.date === day) : null; }
  get training() { return this.trains(this.today); }

  /** На какой день приходилась тренировка, если он прошёл, а её не было. Иначе null. */
  get missed() {
    const { current } = this.coach;
    if (!this.on || !current.day.items.length) return null;
    const date = nextOf(this.days, Math.max(this.#from, this.#saved.since));
    return date < this.today ? date : null;
  }

  /** Законченные тренировки по дням: Map(номер дня → [записи дневника]). */
  get done() {
    const days = new Map();
    for (const w of this.coach.state.log) {
      const day = dayOf(w.finished);
      days.set(day, [...days.get(day) ?? [], w]);
    }
    return days;
  }
}

/** Первый день месяца через shift месяцев от месяца, в который попадает день. */
export function monthStart(day, shift = 0) {
  const at = new Date(timeOf(day));
  return dayOf(new Date(at.getFullYear(), at.getMonth() + shift, 1, 12));
}
