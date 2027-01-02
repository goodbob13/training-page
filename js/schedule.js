// Календарь: в какие дни недели человек тренируется и на какие даты приходятся тренировки. Чистый расчёт, без экрана.
// Человек отмечает дни, когда может прийти, а тренировки из них выбираем мы: не чаще, чем рассчитана программа,
// не больше дней подряд, чем в ней задумано, и с отдыхом между теми же тренировками. Поэтому перегрузить себя календарём нельзя.
// Программа это очередь тренировок. Даты не хранятся: каждый раз раскладываем остаток очереди по выбранным дням,
// поэтому пропуск, лишняя тренировка или исправленный отчёт сдвигают всё остальное сами.
import { dayOf, timeOf } from './weight.js';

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

/** Сколько тренировок идёт подряд. Воскресенье и понедельник тоже соседи. */
export function longestRun(days) {
  const from = x => { let n = 0; while (n < 7 && days.includes((x + n) % 7)) n++; return n; };
  return Math.max(0, ...days.map(from));
}

const FRESH = 2; // через столько дней, 48 часов, сил на те же мышцы обычно снова хватает; источники в js/screens/calendar.js
/** Через сколько дней после каждой тренировки недели можно следующую: там, где программа ставит отдых, он останется. */
const gapsOf = advice => advice.map((x, i) => Math.min(FRESH, (advice[(i + 1) % advice.length] - x + 7) % 7 || 7));
/** То же для тренировки номер day недели week. Последняя на неделе: отдых как перед новой неделей. */
function gapAfter(program, week, day) {
  const gaps = gapsOf(suggested(program)), all = program.weeks[week].days.flatMap((x, i) => x.items.length ? [i] : []), i = all.indexOf(day);
  return (i === all.length - 1 ? gaps.at(-1) : gaps[i]) ?? 1;
}

/** Насколько неровно разложены дни: сумма квадратов промежутков. */
const unevenness = days => days.reduce((sum, x, i) => sum + ((days[(i + 1) % days.length] - x + 7) % 7 || 7) ** 2, 0);
/** Все наборы из этих дней. */
const subsets = days => Array.from({ length: 2 ** days.length - 1 }, (_, i) => days.filter((_, n) => (i + 1) >> n & 1));

/** Дни тренировок из тех, когда человек может: как советует программа, а если нельзя, то как можно ровнее. */
export function arrange(free, program) {
  const advice = suggested(program), most = longestRun(advice);
  if (advice.every(x => free.includes(x))) return advice;
  const need = gapsOf(advice), fits = days => days.some((_, shift) => need.every((gap, i) => gapsOf(days)[(i + shift) % days.length] >= gap)); // отдых приходится туда же, куда в программе
  return subsets(free).filter(x => x.length <= program.dpw && longestRun(x) <= most && (x.length < program.dpw || fits(x)))
    .reduce((best, x) => x.length > best.length || (x.length === best.length && unevenness(x) < unevenness(best)) ? x : best);
}

/** Какой день добавить, чтобы тренировок поместилось больше. null, если не поможет. */
export function helpful(free, program) {
  const now = arrange(free, program).length;
  const better = [0, 1, 2, 3, 4, 5, 6].filter(x => !free.includes(x)).map(x => ({ x, days: arrange([...free, x].sort(), program) })).filter(({ days }) => days.length > now);
  return better.sort((a, b) => unevenness(a.days) - unevenness(b.days))[0]?.x ?? null;
}

/** Все тренировки программы по порядку, начиная с указанного места: [{week, day, plan}]. Дни отдыха тоже здесь, у них нет упражнений. */
const queue = (program, week, day) => program.weeks.flatMap((w, i) => w.days.map((plan, n) => ({ week: i, day: n, plan })))
  .filter(x => x.week > week || (x.week === week && x.day >= day));

export class Schedule {
  constructor(coach) { this.coach = coach; }

  get #saved() { return this.coach.state.schedule; }
  get today() { return dayOf(this.coach.now()); }
  /** Дни недели, когда человек может прийти, или null, если календарь не включён. */
  get free() { return this.#saved?.days ?? null; }
  /** Дни недели, на которые поставлены тренировки, или null, если расставлять нечего. */
  get days() { return this.on ? arrange(this.free, this.coach.current.program) : null; }
  /** Календарь включён, и есть что по нему расставлять. */
  get on() { return !!(this.free && this.coach.current); }

  /** Какие дни отметить, пока человек не выбрал свои. */
  get advice() { const { current } = this.coach; return current && suggested(current.program); }
  /** Сколько тренировок подряд допускает программа. */
  get most() { return longestRun(this.advice); }

  choose(days) {
    const { current } = this.coach;
    this.#save({ days: [...days].sort((a, b) => a - b), since: this.today, dpw: current?.program.dpw ?? null });
  }
  /** Отмечает день или снимает отметку. false, если не останется ни одного. */
  toggle(day, from = this.free ?? this.advice) {
    const next = from.includes(day) ? from.filter(x => x !== day) : [...from, day];
    if (next.length) this.choose(next);
    return next.length > 0;
  }
  /** Тренировок помещается меньше, чем в программе, и человека это устраивает. */
  keep() { this.#save({ ...this.#saved, dpw: this.coach.current.program.dpw }); }
  drop() { this.#save(null); }
  #save(schedule) { this.coach.state.schedule = schedule; this.coach.store.save(); }

  /** Начата программа, которой отмеченных дней мало, а выбирали их для прежней. */
  get stale() { return this.on && this.days.length < this.coach.current.program.dpw && this.#saved.dpw !== this.coach.current.program.dpw; }

  /** Последний день, когда человек тренировался или сам пропустил тренировку: в этот день следующую уже не ставим. */
  get #last() {
    const { log } = this.coach.state, skipped = this.coach.pastDays.filter(x => x.type === 'skip' && x.plan.items.length);
    return Math.min(this.today, Math.max(0, ...[log.at(-1)?.finished, skipped.at(-1)?.at].filter(Boolean).map(dayOf)));
  }

  /** Первый день, на который можно ставить следующую тренировку. */
  get #from() { return Math.max(this.#last + 1, dayOf(Math.max(this.coach.state.cycle.started, this.coach.state.cycle.resumed ?? 0))); }

  /** С какого дня хватит сил на следующую тренировку после последней сделанной. */
  get #ready() {
    const { log, cycle } = this.coach.state, last = log.at(-1);
    if (!last) return 0;
    return Math.min(this.today, dayOf(last.finished)) + (last.cycle === cycle.id ? gapAfter(this.coach.current.program, last.week, last.day) : 1);
  }

  /** Сколько дней подряд человек тренируется к этому дню, не считая его самого. */
  #streak(day, trained) { let n = 0; while (trained.has(day - n - 1)) n++; return n; }

  /** Ближайший день, куда можно поставить тренировку: человек свободен и успел отдохнуть, даже если тренировался вне плана. */
  #slot(days, from, trained) {
    while (!days.includes(weekdayOf(from)) || this.#streak(from, trained) >= this.most) from++;
    return from;
  }

  /** Раскладывает остаток программы по дням недели: [{date, week, day, plan}], только тренировки. free: когда человек может. */
  plan(free = this.free) {
    const { current } = this.coach;
    if (!current || !free) return [];
    const days = arrange(free, current.program), trained = new Set(this.done.keys()), result = [];
    let from = this.#from, ready = this.#ready;
    for (const x of queue(current.program, current.cycle.week, current.cycle.day)) {
      if (!x.plan.items.length) { from++; continue; } // день отдыха занимает сутки сразу после тренировки
      const date = this.#slot(days, Math.max(from, ready, this.today), trained);
      result.push({ ...x, date });
      trained.add(date);
      from = date + 1;
      ready = date + gapAfter(current.program, x.week, x.day);
    }
    return result;
  }

  /** Можно ли тренироваться сегодня вне плана: сил уже хватит. */
  get rested() { const trained = this.done; return !trained.has(this.today) && this.today >= this.#ready && this.#streak(this.today, trained) < this.most; }

  /** Ближайшая тренировка: {date, week, day, plan} или null. */
  get next() { return this.on ? this.plan()[0] ?? null : null; }

  /** Тренировка ли в этот день: по плану или уже сделана. null, если календарь не включён. */
  trains(day) { return this.on ? this.done.has(day) || this.plan().some(x => x.date === day) : null; }
  get training() { return this.trains(this.today); }

  /** На какой день приходилась тренировка, если он прошёл, а её не было. Иначе null. */
  get missed() {
    const { current } = this.coach;
    if (!this.on || !current.day.items.length) return null;
    const date = this.#slot(this.days, Math.max(this.#from, this.#ready, this.#saved.since), this.done);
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
