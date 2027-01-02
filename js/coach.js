// Тренер: соединяет правила (domain.js) с дневником (store.js). Об экране ничего не знает.
import * as d from './domain.js';
import { sportOf, strengthLifts } from './catalog.js';
import { Care } from './care.js';
import { Diet } from './diet.js';
import { homeFits, homeKey } from './home.js';
import { recover } from './recover.js';
import { Schedule } from './schedule.js';
import { choices, swapDay, swapsAt } from './swap.js';

// Откуда взялся максимум
export const ENTERED = 'entered', TESTED = 'tested', ESTIMATED = 'estimated', DERIVED = 'derived',
  PLANNED = 'planned', CALIBRATED = 'calibrated';
// Отметки в отчёте и как прошла тренировка целиком
export const MISSED = 1, SKIPPED = 2, EASY = 'easy', HARD = 'hard';
const GUESSED = [ESTIMATED, DERIVED];
const NOISE = 0.02; // такой спад максимума ещё ничего не значит
const HISTORY_LIMIT = 120;
const RETYPE = 10 * 60e3; // исправление цифры за это время не считаем новой записью в истории
const DAY = 864e5;

// Соревновательное движение каждого максимума: по нему уточняем прикидку
const MAIN_EXERCISES = {
  squat: ['Присед', 'Присед со штангой', 'Приседания со штангой'],
  bench: ['Жим лёжа'],
  deadlift: ['Становая тяга'],
  ohp: ['Жим стоя', 'Жим штанги стоя'],
};

/** Цифры для примера, пока человек ничего о себе не рассказал. */
const SAMPLE = { squat: 100, bench: 80, deadlift: 120, ohp: 50, front_squat: 80, clean: 65, snatch: 50, pushup: 20, pullup: 10, dip: 12, row: 480, run: 1650 };

export class Coach {
  #clock;
  #event = null; // запись, которую сейчас выполняем: время, шаг веса и замены берём из неё
  #worn = null;  // замены прошедшего дня, если это тренер из before()

  constructor(store, catalog, clock = Date.now) {
    this.store = store;
    this.catalog = catalog;
    this.#clock = clock;
    this.diet = new Diet(this);
    this.schedule = new Schedule(this);
    this.care = new Care(this);
  }

  now() { return this.#event?.at ?? this.#clock(); }

  get state() { return this.store.state; }
  get athlete() { return this.state.user && d.athlete(this.state.user, this.now()); }
  get step() { return this.#event?.step ?? this.state.user?.step ?? 2.5; }

  // ---------- Анкета и подбор ----------
  /** Вместе с ответом, сколько человек тренируется, меняется и подробность плана: новичку словами и с картинками, остальным таблица. */
  saveUser(fields) {
    this.state.user = { step: 2.5, ...this.state.user, ...fields };
    if ('since' in fields) this.state.prefs.detailed = this.novice;
    if (fields.weight) return this.diet.weigh(fields.weight);
    this.store.save();
  }

  /** Новичок: сам ответил, что тренируется меньше 3 месяцев. Уровень «начинающий» шире, он до года. */
  get novice() { return !!this.athlete && this.athlete.years < 0.25; }

  /** Объяснять ли план подробно. Пока человек не ответил и не трогал переключатель, решает стаж. explain писали прежние версии. */
  get explain() {
    const { detailed, explain } = this.state.prefs;
    return detailed ?? (explain || this.novice);
  }

  saveWishes(fields) {
    Object.assign(this.state.wishes, fields);
    this.store.save();
  }

  /** Уровень человека. По силе уточняем, только если максимумы введены, а не прикинуты. Без анкеты: начинающий. */
  get level() { return this.#levelWith(this.state.maxes); }

  #levelWith(maxes) {
    if (!this.athlete) return 'beginner';
    const real = Object.entries(maxes).filter(([, m]) => !GUESSED.includes(m.source)).map(([x, m]) => [x, m.value]);
    return d.trainingLevel(this.athlete, Object.fromEntries(real));
  }

  /** Программы, которые подходят человеку по уровню и возрасту. */
  get suitable() {
    const { athlete, level } = this;
    return this.catalog.sport(this.state.wishes.sport).programs.filter(p => d.allowed(p, athlete, level));
  }

  /** Подбор по пожеланиям: {matches, focus, days, focuses, dayCounts}. */
  recommend() {
    const { suitable } = this, choice = d.options(suitable, this.state.wishes);
    return { ...choice, matches: d.select(suitable, this.athlete, this.level, { ...choice, last: this.state.lastProgram }) };
  }

  /** Домашняя программа под цель и снаряды. Уровень по анкете, если не выбран другой. days: 2, если человек просит два дня в неделю. */
  homeProgram({ goal, gear, days, level = this.level }) { return this.catalog.get(homeKey(goal, level, gear ?? [], days === 2)); }

  // ---------- Максимумы ----------
  /** Известные максимумы: {движение: число}. */
  get maxes() {
    return Object.fromEntries(Object.entries(this.state.maxes).map(([lift, m]) => [lift, m.value]));
  }

  /** Максимум и его источник для показа. Если цифры нет: от соседнего движения, по анкете или пример. */
  maxInfo(lift) { return this.state.maxes[lift] ?? this.guessMax(lift); }

  /** Каким был бы максимум, если бы человек его не вводил. */
  guessMax(lift) {
    const { [lift]: _, ...others } = this.state.maxes, [base, factor] = d.DERIVED[lift] ?? [];
    if (this.state.maxes[base]) return { value: this.state.maxes[base].value * factor, source: DERIVED };
    if (!this.athlete) return { value: SAMPLE[lift], source: 'sample' };
    const value = d.estimateMax(lift, this.athlete, this.#levelWith(others));
    return value ? { value, source: ESTIMATED } : { value: null, source: null };
  }

  /** Все силовые максимумы программы человек ввёл или проверил сам, прикидывать нечего. */
  knowsMaxes(program) {
    const lifts = program.maxes.filter(x => d.STRENGTH.includes(x));
    return lifts.length > 0 && lifts.every(x => this.state.maxes[x] && !GUESSED.includes(this.state.maxes[x].source));
  }

  /** Все максимумы для расчёта плана, включая прикидки. */
  shownMaxes() {
    const lifts = [...d.STRENGTH, ...d.BENCHMARKS];
    return Object.fromEntries(lifts.map(x => [x, this.maxInfo(x).value]).filter(([, value]) => value));
  }

  enterMax(lift, value) { this.#retype({ lift, value }); }

  /** Человек стёр свой максимум. Идущей программе вес нужен, поэтому в ней остаётся прикидка, как на старте. */
  eraseMax(lift) {
    const known = this.state.maxes[lift], { cycle } = this.state;
    if (!known || GUESSED.includes(known.source)) return;
    const program = cycle && this.catalog.get(cycle.program); // нет, если направление не загружено: тогда прикидка не помешает
    const { value, source } = this.guessMax(lift), needed = cycle && d.STRENGTH.includes(lift) && (!program || program.maxes.includes(lift));
    this.#retype(needed && value && source !== 'sample' ? { lift, value, source } : { lift, value: null });
  }

  #retype(fields) {
    const { events } = this.#book() ?? {}, last = events?.at(-1);
    if (last?.type === 'max' && last.lift === fields.lift && this.now() - last.at < RETYPE) { // человек ещё набирает
      events.pop();
      if (last.source) this.state.history[last.lift].pop(); // и прикидка вместо стёртой цифры тоже не понадобилась
    }
    this.#perform('max', fields);
  }

  /** Человек ввёл максимум или стёр его: тогда вместо цифры прикидка с её источником или ничего. */
  #typeMax({ lift, value, source = ENTERED }) {
    const before = this.state.maxes[lift], history = this.state.history[lift];
    if (before?.source === ENTERED && history?.length && this.now() - history.at(-1)[0] < RETYPE) history.pop();
    if (value) this.#setMax(lift, value, source); else delete this.state.maxes[lift];
  }

  /** Новое значение максимума. Итог недели сбрасывается: дальше считаем уже от него. */
  #setMax(lift, value, source, streak = 0) {
    const at = this.now();
    this.state.maxes[lift] = { value, source, outcome: d.DONE, streak };
    const history = this.state.history[lift] ??= [];
    history.push([at, Math.round(value * 100) / 100]);
    if (history.length > HISTORY_LIMIT) history.splice(0, history.length - HISTORY_LIMIT);
  }

  /** Недостающие силовые максимумы программы: от соседнего движения, иначе прикидка по анкете. */
  #fillMaxes(program) {
    for (const lift of program.maxes) {
      if (!d.STRENGTH.includes(lift) || this.state.maxes[lift]) continue;
      const { value, source } = this.maxInfo(lift);
      if (value) this.#setMax(lift, value, source);
    }
  }

  // ---------- Цикл ----------
  startCycle(program) {
    this.stopCycle();
    this.#fillMaxes(program);
    const at = this.now(), maxes = this.maxes;
    const start = Object.fromEntries(program.maxes.filter(x => maxes[x]).map(x => [x, maxes[x]]));
    this.state.cycle = { id: at, program: program.key, week: 0, day: 0, start, started: at, resumed: at };
    Object.assign(this.state.cycle, { base: this.#base(), events: [] });
    this.state.wishes.sport = program.sport;
    if (program.sport === 'hm') this.state.wishes.home = { goal: program.focus, gear: program.gear, days: program.dpw === 2 ? 2 : null };
    this.store.save();
  }

  stopCycle() {
    this.state.cycle = this.state.finished = null;
    this.store.save();
  }

  /** Активный цикл с программой: {cycle, program} или null. Направление должно быть загружено. */
  get current() {
    const { cycle } = this.state;
    const program = cycle && this.catalog.get(cycle.program);
    return program ? { cycle, program, day: swapDay(program, program.weeks[cycle.week].days[cycle.day], this.#swapsToday) } : null;
  }

  // ---------- Замены упражнений ----------
  /** Выбранные замены: [{from, to, at, why, share}]. at: [неделя, день] разовой замены или null, если она до конца программы. */
  get swaps() { return this.state.cycle?.swaps ?? []; }

  get #swapsToday() {
    const { cycle } = this.state;
    return this.#event?.id ? this.#event.swaps : this.#worn ?? swapsAt(cycle.swaps, cycle.week, cycle.day);
  }

  /** Сегодняшний день, каким он был в программе до замен. */
  get plainDay() { const { cycle, program } = this.current ?? {}; return program ? program.weeks[cycle.week].days[cycle.day] : null; }

  /** День идущей программы: прошедший с заменами, которые были тогда, остальные с нынешними. */
  dayAt(week, day) {
    const { cycle, program } = this.current, past = this.#book().events.findLast(x => x.id && x.week === week && x.day === day);
    const open = week > cycle.week || (week === cycle.week && day >= cycle.day);
    return swapDay(program, program.weeks[week].days[day], open || !past ? swapsAt(cycle.swaps, week, day) : past.swaps);
  }

  /** Чем заменить упражнение сегодняшнего дня: см. choices в js/swap.js. */
  choices(index) { const { cycle, program } = this.current; return choices(program, { week: cycle.week, day: cycle.day, index }, this.swaps); }

  /** Есть ли у человека снаряд для домашнего упражнения. В зале считаем, что есть всё. */
  fits(program, name) { return program.sport !== 'hm' || homeFits(program, name); }

  /**
   * Ставит замены: {from, to, once, why, share}. from это название в программе, to название замены.
   * once: только в этот день. share: доля обычного веса, с ней to может быть тем же упражнением. to: null, если сегодня его не делаем.
   */
  swap(list) {
    const { cycle } = this.state, at = [cycle.week, cycle.day], same = (x, y) => x.from === y.from && String(x.at) === String(y.at);
    const fresh = [list].flat().map(({ from, to, once = false, why, share }) => ({ from, to, at: once ? at : null, ...why && { why }, ...share && { share } }));
    const today = x => !!x.at && String(x.at) === String(at);
    cycle.swaps = [...this.swaps.filter(x => !fresh.some(y => same(x, y) || (!y.at && x.from === y.from && today(x)))), ...fresh]; // «до конца» отменяет и сегодняшнюю разовую
    this.store.save();
  }

  /** Возвращает упражнение из программы: {from} одно, {why} все с этой причиной. Прошедшие дни не меняются. */
  unswap({ from, why }) {
    const { cycle } = this.state;
    cycle.swaps = this.swaps.filter(x => from ? x.from !== from : x.why !== why);
    this.store.save();
  }

  /** Сколько раз за цикл это упражнение уже заменяли. */
  swapCount(from) { return (this.#book()?.events ?? []).filter(x => x.type === 'report' && x.swaps?.some(y => y.from === from)).length; }

  get currentSport() { return this.state.cycle && sportOf(this.state.cycle.program); }

  /** Максимумы к указанной неделе цикла, если всё идёт по плану. typed: цифры, которые человек набирает прямо сейчас. */
  maxesAtWeek(program, week, fromWeek = 0, typed = {}) {
    const growth = (1 + d.weeklyGrowth(program, this.athlete?.age ?? 30)) ** (week - fromWeek);
    return Object.fromEntries(Object.entries({ ...this.shownMaxes(), ...typed }).map(([x, v]) => [x, d.grows(program, x) ? v * growth : v]));
  }

  /** Совет после перерыва. Считаем от последней тренировки или от прошлого такого решения. */
  get comeback() {
    if (!this.current) return null;
    const { cycle, program } = this.current;
    const last = Math.max(this.state.log.at(-1)?.finished ?? 0, cycle.resumed);
    return d.comeback(program, cycle.week, Math.floor((this.now() - last) / DAY));
  }

  answerComeback(accept) {
    this.#perform('comeback', { plan: accept ? this.comeback : null });
    if (accept && this.swaps.some(x => x.at)) this.#keepSwaps(x => !x.at); // неделя начинается заново, разовые замены остались в прошлом
  }

  #keepSwaps(check) { this.state.cycle.swaps = this.swaps.filter(check); this.store.save(); }

  #resume({ plan }) {
    const { cycle, program } = this.current;
    if (plan) {
      if (plan.factor < 1) {
        for (const lift of program.maxes) {
          const max = d.grows(program, lift) && this.state.maxes[lift];
          if (max) this.#setMax(lift, max.value * plan.factor, max.source === ESTIMATED ? ESTIMATED : PLANNED);
        }
      }
      Object.assign(cycle, { week: plan.week, day: 0 });
    }
    cycle.resumed = this.now();
  }

  // ---------- Записи цикла и исправления ----------
  // Отчёты, пропуски, ввод максимумов и решения после перерыва лежат в цикле по порядку.
  // Чтобы исправить любой прошедший день, меняем его запись и проходим цикл заново от начала.

  /** Цикл, дни которого можно исправить: идущий или только что законченный. */
  #book() {
    const { cycle, finished } = this.state;
    if (!cycle || cycle.events) return cycle ?? finished;
    if (!this.catalog.get(cycle.program)) return null; // направление ещё не загружено
    for (const book of recover(this.state, this.catalog.get(cycle.program))) { // цикл начат, когда записей ещё не было
      Object.assign(cycle, book);
      try { if (sameDiary(this.#rerun().coach.state, this.state)) return cycle; } catch { /* не восстановился */ }
    }
    return Object.assign(cycle, { base: this.#base(), events: [] });
  }

  /** Откуда проходить цикл заново. */
  #base() {
    const { maxes, cycle: { week, day, resumed } } = this.state;
    return { at: this.now(), maxes: structuredClone(maxes), week, day, resumed };
  }

  #perform(type, fields = {}) {
    const book = this.#book(), last = book?.events.at(-1)?.at ?? book?.base.at ?? 0;
    const result = this.#run({ type, at: Math.max(this.now(), last + 1), ...fields }, book);
    this.store.save();
    return result;
  }

  #run(event, book) {
    this.#event = event;
    try {
      const result = { report: () => this.#report(event), skip: () => this.#skip(), comeback: () => this.#resume(event),
        max: () => this.#typeMax(event) }[event.type]();
      book?.events.push(event);
      return result;
    } finally { this.#event = null; }
  }

  /** Проходит записи цикла заново на копии дневника: {coach, results}. */
  #rerun(events = this.#book().events) {
    const { state } = this, { base, events: all, ...book } = this.#book(), ids = new Set(all.map(x => x.id));
    const copy = structuredClone({
      ...state, finished: null, maxes: structuredClone(base.maxes), log: state.log.filter(w => !ids.has(w.id)),
      history: Object.fromEntries(Object.entries(state.history).map(([lift, points]) => [lift, points.filter(([at]) => at <= base.at)])),
      cycle: { ...book, week: base.week, day: base.day, resumed: base.resumed, base, events: [] },
    });
    const coach = new Coach({ state: copy, save() {} }, this.catalog, this.#clock), { cycle } = copy;
    return { coach, results: new Map(events.map(event => [event.id, coach.#run(event, cycle)])) };
  }

  /** Прошедшие дни цикла по порядку: [{id, type, at, week, day, plan, marks, values, effort}]. plan: что стояло в плане, уже с заменами того дня. */
  get pastDays() {
    const book = this.#book(), program = book && this.catalog.get(book.program);
    return program ? book.events.filter(x => x.id).map(x => ({ ...x, plan: swapDay(program, program.weeks[x.week].days[x.day], x.swaps) })) : [];
  }

  get pastSport() { const book = this.state.cycle ?? this.state.finished; return book && sportOf(book.program); }

  /** Тренер, каким он был перед этим днём: с теми весами и максимумами. */
  before(id) {
    const { events } = this.#book(), i = events.findIndex(x => x.id === id), { coach } = this.#rerun(events.slice(0, i));
    coach.#worn = events[i].swaps ?? [];
    return coach;
  }

  /** Меняет отчёт о прошедшем дне и пересчитывает всё, что было после. shifts: какие максимумы теперь другие. */
  amend(id, { marks = {}, values = {}, effort = null }) {
    const { coach, results } = this.#rerun(this.#book().events.map(x => x.id === id ? { ...x, type: 'report', keep: x.keep ?? x.type === 'skip', ...structuredClone({ marks, values, effort }) } : x));
    return { id, ...results.get(id), shifts: this.#adopt(coach) };
  }

  /** Отменить можно последний день, если после него не было решения о перерыве. */
  canUndo(id) {
    const { events } = this.#book(), i = events.findIndex(x => x.id === id);
    return i >= 0 && events.slice(i + 1).every(x => x.type === 'max');
  }

  /** Убирает последний отчёт: этот день снова впереди. */
  undo(id) {
    if (this.canUndo(id)) this.#adopt(this.#rerun(this.#book().events.filter(x => x.id !== id)).coach);
  }

  #adopt({ state }) {
    const was = this.maxes;
    Object.assign(this.state, state);
    this.store.save();
    return Object.entries(this.maxes).filter(([lift, value]) => was[lift] && Math.abs(value - was[lift]) > 0.01)
      .map(([lift, after]) => ({ lift, before: was[lift], after }));
  }

  // ---------- Веса подсобки ----------
  /** Вес упражнения без процента: из прошлых тренировок, с прибавкой по двойной прогрессии. null, если его не записывали. */
  accessoryWeight(item) {
    if (d.usesMax(item) || item.metcon || item.kind || d.isTimed(item)) return null;
    const past = this.lastPerformance(item.name, true).filter(([w]) => w !== null);
    if (!past.length) { // замену основного движения часто делают с большим запасом: тогда прошлый вес и есть ориентир
      const light = item.swapped ? this.lastPerformance(item.name).map(([w]) => w).filter(w => w !== null) : [];
      return light.length ? Math.max(...light) : null;
    }
    const weight = Math.max(...past.map(([w]) => w));
    if (item.share) return d.roundTo(weight * item.share, 1); // сегодня бережёмся
    if (item.harder) return weight; // дома гантели часто одни: прибавляем повторы, а вес человек меняет сам
    if ((item.rir ?? 0) >= 4) return d.roundTo(weight * 0.85, 1); // лёгкая неделя
    return d.nextAccessoryWeight(weight, past.filter(([w]) => w === weight).map(([, r]) => r), item, this.step);
  }

  /** Подходы упражнения с прошлой тренировки: [[вес, повторы], …]. working пропускает лёгкие недели. */
  lastPerformance(name, working = false, log = this.state.log) {
    const suits = x => x[0] === name && x[3].some(([w, r]) => r !== null && (!working || w !== null)) && (!working || x[2] < 4);
    const entry = log.findLast(w => w.work.some(suits));
    return entry ? entry.work.filter(x => x[0] === name).flatMap(x => x[3]).filter(([, r]) => r !== null) : [];
  }

  /** Повторы подсобки с прошлой тренировки, если вес тот же и они подходят к сегодняшнему плану. Иначе null: тогда считаем по плану. */
  #keptReps(item) {
    const [low, high] = d.repRange(item), light = x => (x ?? 0) >= 4;
    if (d.usesMax(item) || item.kind || item.harder || d.isTimed(item) || light(item.rir) || low === high || item.reps.includes('+')) return null;
    const weight = this.accessoryWeight(item), own = x => x[0] === item.name && x[4] !== SKIPPED && !light(x[2]);
    const kept = this.state.log.findLast(w => w.work.some(own))?.work.findLast(x => own(x) && !x[4] && !x[5] && x[3].every(([w, r]) => w === weight && r >= low && r <= high));
    return kept?.[3][0]?.[1] ?? null;
  }

  /**
   * Что записано за день, по номерам упражнений плана: {weight, reps, before}. reps: null, если повторы не называли, их посчитали по плану.
   * before: вес того же упражнения в прошлый раз. Комплексов здесь нет.
   */
  written(id, items) {
    const { log } = this.state, at = log.findIndex(w => w.id === id), work = [...log[at]?.work ?? []];
    return items.map(item => {
      const [name, , , sets, , planned] = (!item.metcon && work.shift()) || [];
      if (!sets) return null;
      const past = this.lastPerformance(name, true, log.slice(0, at)).map(([w]) => w).filter(w => w !== null);
      return { weight: sets.at(-1)?.[0] ?? null, reps: planned ? null : sets.at(-1)?.[1] ?? null, before: past.length ? Math.max(...past) : null };
    });
  }

  /**
   * Цель в упражнении, где вместо веса растут повторы (дома, гравитрон): {reps, harder}. Каждый раз на повтор больше, а с верхней границы
   * возвращаемся к нижней, но уже с движением потруднее. null, если его ещё не делали или неделя лёгкая.
   */
  aim(item) {
    const { program, cycle } = this.current ?? {};
    if (!item.harder || item.kind || cycle?.week === program?.weekCount - 1 || /лёгкая/i.test(program?.weeks[cycle.week].phase ?? '')) return null;
    const past = this.state.log.filter(w => sportOf(w.program) === program?.sport && w.week < program.weekCount - 1)
      .flatMap(w => w.work.filter(x => x[0] === item.name && x[4] !== SKIPPED).map(([, , , sets, mark]) => ({ sets, held: !!(mark || w.hard) })));
    if (!past.length) return null;
    const [low, high] = d.repRange(item), last = past.at(-1);
    if (d.isTimed(item) || low === high) return { reps: null, harder: past.length > 1 && !last.held };
    const reps = past.findLast(x => x.sets.some(([, r]) => r))?.sets.map(([, r]) => r).filter(Boolean) ?? [low - 1], best = Math.min(...reps);
    if (best >= high && !last.held) return { reps: low, harder: true };
    return { reps: Math.min(Math.max(last.held ? best : best + 1, low), high), harder: false };
  }

  /** Прошлый результат такого же комплекса. */
  lastScore(metcon) {
    const sign = d.signature(metcon);
    return this.state.log.flatMap(w => w.scores).findLast(([s, result]) => s === sign && result)?.[1] ?? null;
  }

  /** Два последних комплекса прошли на пределе: сегодня лучше убавить. */
  get shouldScale() {
    const rated = this.state.log.flatMap(w => w.scores.map(s => s[2])).filter(Boolean).slice(-2);
    return rated.length === 2 && Math.min(...rated) >= 9;
  }

  // ---------- Отчёт о тренировке ----------
  /** Упражнения дня с проверкой максимума: о них спрашиваем результат. Одно на движение: [{item, index, lift}]. */
  get tests() {
    const found = new Map();
    this.current?.day.items.forEach((item, index) => {
      if ((item.kind === 'max_reps' || item.kind === 'test') && item.base) found.set(item.base, { item, index, lift: item.base });
    });
    return [...found.values()];
  }

  /**
   * Записывает тренировку по отчёту, пересчитывает максимумы и двигает план.
   * marks: {номер упражнения: MISSED или SKIPPED}, остальное сделано по плану.
   * values: {номер упражнения: {weight, reps, score}}, если человек назвал точные цифры. null: стёр подставленную цифру.
   * keep в записи: не названные повторы подсобки берём с прошлой тренировки. В записях прежних версий его нет, их дневник не меняется.
   * effort: EASY, HARD или null, если всё как обычно.
   */
  report({ marks = {}, values = {}, effort = null, id = this.now() } = {}) {
    const place = this.#place(id);
    return { id: place.id, ...this.#perform('report', { ...place, marks: { ...marks }, values: structuredClone(values), effort, keep: true }) };
  }

  #report({ id, marks, values, effort, keep }) {
    const { cycle, program, day } = this.current;
    const summary = {
      program: program.key, title: day.title, sets: 0, rounds: 0, tonnage: 0, missed: [],
      tested: [], easy: [], changes: [], weekClosed: null, cycleFinished: false,
    };
    const work = [], scores = [], done = [], home = program.sport === 'hm';
    day.items.forEach((item, index) => {
      const mark = item.skip ? SKIPPED : marks[index] ?? 0, value = values[index] ?? {};
      if (mark && !item.skip) summary.missed.push(item.name);
      if (item.metcon) {
        if (mark !== SKIPPED) scores.push([d.signature(item.metcon), (value.score ?? '').slice(0, 40), mark ? 10 : effort === HARD ? 9 : effort === EASY ? 6 : null]);
        return;
      }
      const lift = !item.share && (d.usesMax(item) || ['test', 'max_reps', home && 'reps_pct'].includes(item.kind)) ? item.base || null : null; // облегчённое движение о максимуме не говорит
      const entry = this.#record(item, lift, mark, value, effort, keep);
      work.push(entry);
      if (mark !== SKIPPED) done.push({ item, lift, mark, value, sets: entry[3] });
    });
    const sets = work.flatMap(x => x[3]);
    Object.assign(summary, { sets: sets.length, rounds: scores.length, tonnage: tonnage(sets) });

    this.#judge(done, effort, summary);
    summary.tested = this.#applyTests(done);
    if (done.length || scores.length) {
      this.state.log.push({ id, cycle: cycle.id, program: program.key, week: cycle.week, day: cycle.day, title: day.title, started: id, finished: id, work, scores, ...home && effort === HARD && { hard: true } });
    }
    this.#nextDay(program, summary);
    return summary;
  }

  /** Запись упражнения для дневника: [название, движение, запас по плану, [[вес, повторы], …], отметка, повторы по плану]. */
  #record(item, lift, mark, value, effort, keep) {
    const [low, high] = d.repRange(item), entry = [item.name, lift, item.rir, []];
    const exact = value.reps ?? (keep && !mark && effort !== EASY && value.reps !== null ? this.#keptReps(item) : null), named = value.weight ?? null;
    if (mark) {
      if (mark === MISSED && (named || exact)) entry[3].push([named, exact]);
      return [...entry, mark];
    }
    const aim = this.aim(item)?.reps, timed = d.isTimed(item);
    const assumed = this.targetReps(item) ?? (aim ? Math.min(aim + (effort === EASY ? Math.ceil((high - low) / 2) : 0), high) : effort === EASY ? high : low);
    for (let set = 1; set <= item.sets; set++) {
      const weight = value.weight === null ? null : named ?? d.workingWeight(item, set, this.maxes, this.step) ?? this.accessoryWeight(item);
      entry[3].push([weight, timed ? null : exact ?? (assumed || null)]);
    }
    return exact === null && !aim && low !== high ? [...entry, 0, item.reps] : entry;
  }

  /** Повторы от максимума подтягиваний, отжиманий или брусьев. */
  targetReps(item, maxes = this.maxes) { return d.targetReps(item, maxes); }

  /** Переносит итог в состояние движений: сделано, на пределе или не хватило. Прикидки максимумов заодно уточняет. */
  #judge(done, effort, summary) {
    const lifts = done.filter(x => x.lift && x.item.pct && x.item.kind !== 'test');
    const main = new Map(); // по одному соревновательному подходу на движение, неудачный важнее
    for (const x of lifts) if (MAIN_EXERCISES[x.lift]?.includes(x.item.name) && !main.get(x.lift)?.mark) main.set(x.lift, x);
    for (const x of main.values()) this.#calibrate(x, effort);
    for (const { item, lift, mark } of lifts) {
      const max = this.state.maxes[lift];
      if (!max) continue;
      const outcome = mark === MISSED ? d.MISSED : effort === HARD ? d.judgeEffort(item, 0) : d.DONE;
      max.outcome = Math.max(max.outcome, outcome);
      if (!mark && effort === EASY && d.feelsEasy(item, 4) && !summary.easy.includes(lift)) summary.easy.push(lift);
    }
  }

  /** Максимум, который мы прикинули по анкете, уточняем по соревновательному движению. Введённый человеком не трогаем. */
  #calibrate({ lift, mark, value, sets }, effort) {
    const max = this.state.maxes[lift];
    if (max?.source !== ESTIMATED) return;
    const [weight, reps] = sets.at(-1) ?? [];
    if (mark && !(value.weight && value.reps)) return this.#setMax(lift, max.value * 0.95, ESTIMATED); // не вышло, а насколько, не знаем
    if (mark || effort === HARD) return this.#setMax(lift, d.calibrate(max.value, weight, reps, 0), CALIBRATED);
    if (effort === EASY) this.#setMax(lift, d.calibrate(max.value, weight, reps, 4), ESTIMATED); // уточнится ещё раз
  }

  #applyTests(done) {
    const attempts = {}, changes = [], before = this.maxes;
    const named = new Set(done.filter(x => x.item.kind === 'test' && x.value.weight).map(x => x.lift)); // цифру назвал сам человек
    for (const { item, lift, mark, value, sets } of done) {
      if (item.kind === 'max_reps') {
        if (value.reps) changes.push({ lift, before: before[lift] ?? 0, after: value.reps, reason: 'проверка' });
      } else if (item.kind === 'test' && lift) {
        const tries = attempts[lift] ??= [];
        // Названный результат точен, даже если он ниже прежнего максимума
        if (value.weight) tries.push([value.weight, Math.min(value.reps ?? d.repRange(item)[0], d.MAX_REPS), true], [0, 0, false]);
        else if (!named.has(lift)) for (const [weight, reps] of mark ? [[0, 0]] : sets) tries.push([weight, reps, !mark]);
      }
    }
    for (const [lift, tries] of Object.entries(attempts)) {
      const after = d.testedMax(tries, before[lift] ?? 0);
      if (after) changes.push({ lift, before: before[lift] ?? 0, after, reason: 'проверка' });
    }
    for (const change of changes) this.#setMax(change.lift, change.after, TESTED);
    return changes;
  }

  /** Переходит к следующему дню без тренировки. */
  skipDay() {
    return this.#perform('skip', this.#place(this.now()));
  }

  /** Где мы в плане. id у каждого дня свой, даже если две записи сделаны в одну миллисекунду. */
  #place(id) {
    const { week, day } = this.state.cycle, taken = new Set(this.#book().events.map(x => x.id));
    while (taken.has(id)) id++;
    const swaps = this.#worn ?? swapsAt(this.swaps, week, day);
    return { id, week, day, step: this.step, ...swaps.length && { swaps } };
  }

  #skip() {
    const { program, day } = this.current;
    const summary = { program: program.key, title: day.title, sets: 0, rounds: 0, tonnage: 0, missed: [], tested: [], easy: [], changes: [], weekClosed: null, cycleFinished: false };
    this.#nextDay(program, summary);
    return summary;
  }

  #nextDay(program, summary) {
    const { cycle } = this.state;
    if (cycle.day + 1 < program.weeks[cycle.week].days.length) {
      cycle.day++;
    } else {
      summary.weekClosed = cycle.week;
      if (cycle.week + 1 < program.weeks.length) {
        summary.changes = this.#closeWeek(program);
        Object.assign(cycle, { week: cycle.week + 1, day: 0 });
      } else {
        summary.cycleFinished = true;
        Object.assign(this.state, { cycle: null, finished: cycle, lastProgram: program.key });
      }
    }
  }

  #closeWeek(program) {
    const { cycle, maxes, log } = this.state;
    const states = Object.fromEntries(program.maxes.filter(x => d.grows(program, x) && maxes[x]).map(x => [x, maxes[x]]));
    const trained = new Set(log.filter(w => w.cycle === cycle.id && w.week === cycle.week && w.started >= cycle.resumed)
      .flatMap(w => w.work.filter(x => x[4] !== SKIPPED).map(x => x[1])).filter(Boolean));
    const planned = strengthLifts(program, cycle.week);
    if (!trained.size && planned.size) for (const lift in states) planned.add(lift); // неделю пропустили целиком
    const { next, changes } = d.closeWeek(states, d.weeklyGrowth(program, this.athlete.age), trained, planned);
    const replaced = this.#replaced(program, cycle.week);
    for (const change of changes) if (!trained.has(change.lift) && replaced.has(change.lift)) change.reason = 'упражнение заменено, вес оставляем прежним';
    for (const [lift, { value, streak }] of Object.entries(next)) {
      this.#setMax(lift, value, maxes[lift].source === ESTIMATED ? ESTIMATED : PLANNED, streak);
    }
    return changes;
  }

  /** Максимумы, движения которых на этой неделе заменили. */
  #replaced(program, week) {
    const days = [...this.#book().events, this.#event].filter(x => x?.swaps && x.week === week);
    return new Set(days.flatMap(x => program.weeks[week].days[x.day].items.filter(item => item.pct && x.swaps.some(y => y.from === item.name)).map(item => item.base)));
  }

  // ---------- Прогресс ----------
  countWorkouts(days = Infinity) {
    return this.state.log.filter(w => w.finished >= this.now() - days * DAY).length;
  }

  /**
   * Насколько изменился расчётный максимум с начала цикла: [[движение, кг, прикидка ли была на старте], …].
   * Спад меньше 2% это обычный разброс, о нём молчим. Меньшую цифру ввёл сам человек? Это поправка, а не спад.
   */
  get gains() {
    const { cycle, maxes } = this.state, typed = lift => cycle.events?.findLast(x => x.type === 'max' && x.lift === lift);
    return Object.entries(cycle?.start ?? {}).filter(([x]) => d.STRENGTH.includes(x) && maxes[x] && !typed(x)?.source) // стёр цифру: сравнивать не с чем
      .map(([x, value]) => {
        const now = maxes[x].value, own = typed(x)?.value, from = now < value ? Math.min(value, own ?? value) : value;
        return [x, now - from, !own && GUESSED.includes(cycle.base?.maxes[x]?.source), from];
      })
      .filter(([, gain, , from]) => gain >= 0.05 || gain <= -from * NOISE).map(([x, gain, guess]) => [x, gain, guess]);
  }
}

/** Поднятые килограммы: [[вес, повторы], …]. */
export const tonnage = sets => sets.reduce((sum, [weight, reps]) => sum + (weight ?? 0) * (reps ?? 0), 0);

/** Восстановленные записи верны, если по ним получается ровно тот же дневник. */
function sameDiary(a, b) {
  const facts = ({ cycle, maxes, log }) => JSON.stringify([cycle?.week, cycle?.day, log,
    Object.entries(maxes).map(([lift, m]) => [lift, m.value.toFixed(6), m.source, m.outcome, m.streak]).sort()]);
  return facts(a) === facts(b);
}
