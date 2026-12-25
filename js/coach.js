// Тренер: соединяет правила (domain.js) с дневником (store.js). Об экране ничего не знает.
import * as d from './domain.js';
import { sportOf, strengthLifts } from './catalog.js';

// Откуда взялся максимум
export const ENTERED = 'entered', TESTED = 'tested', ESTIMATED = 'estimated', DERIVED = 'derived',
  PLANNED = 'planned', CALIBRATED = 'calibrated';
const GUESSED = [ESTIMATED, DERIVED];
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
const SAMPLE = { squat: 100, bench: 80, deadlift: 120, ohp: 50, front_squat: 80, clean: 65, snatch: 50, pullup: 10, row: 480, run: 1650 };

export class Coach {
  constructor(store, catalog, now = Date.now) {
    this.store = store;
    this.catalog = catalog;
    this.now = now;
  }

  get state() { return this.store.state; }
  get athlete() { return this.state.user && d.athlete(this.state.user, this.now()); }
  get step() { return this.state.user?.step ?? 2.5; }

  // ---------- Анкета и подбор ----------
  saveUser(fields) {
    this.state.user = { step: 2.5, ...this.state.user, ...fields };
    this.store.save();
  }

  saveWishes(fields) {
    Object.assign(this.state.wishes, fields);
    this.store.save();
  }

  /** Уровень человека. По силе уточняем, только если максимумы введены, а не прикинуты. */
  get level() {
    const real = Object.entries(this.state.maxes).filter(([, m]) => !GUESSED.includes(m.source)).map(([x, m]) => [x, m.value]);
    return d.trainingLevel(this.athlete, Object.fromEntries(real));
  }

  recommend() {
    const { sport, focus, days } = this.state.wishes;
    return d.select(this.catalog.sport(sport).programs, this.athlete, this.level, { focus, days, exclude: this.state.lastProgram });
  }

  // ---------- Максимумы ----------
  /** Известные максимумы: {движение: число}. */
  get maxes() {
    return Object.fromEntries(Object.entries(this.state.maxes).map(([lift, m]) => [lift, m.value]));
  }

  /** Максимум и его источник для показа. Если цифры нет: от соседнего движения, по анкете или пример. */
  maxInfo(lift) {
    const known = this.state.maxes[lift];
    if (known) return known;
    const [base, factor] = d.DERIVED[lift] ?? [];
    if (this.state.maxes[base]) return { value: this.state.maxes[base].value * factor, source: DERIVED };
    if (!this.athlete) return { value: SAMPLE[lift], source: 'sample' };
    const value = d.estimateMax(lift, this.athlete, this.level);
    return value ? { value, source: ESTIMATED } : { value: null, source: null };
  }

  /** Все максимумы для расчёта плана, включая прикидки. */
  shownMaxes() {
    const lifts = [...d.STRENGTH, ...d.BENCHMARKS];
    return Object.fromEntries(lifts.map(x => [x, this.maxInfo(x).value]).filter(([, value]) => value));
  }

  enterMax(lift, value) {
    this.#setMax(lift, value, ENTERED);
    this.store.save();
  }

  /** Новое значение максимума. Итог недели сбрасывается: дальше считаем уже от него. */
  #setMax(lift, value, source, streak = 0) {
    const at = this.now(), before = this.state.maxes[lift];
    this.state.maxes[lift] = { value, source, outcome: d.DONE, streak };
    const history = this.state.history[lift] ??= [];
    if (source === ENTERED && before?.source === ENTERED && history.length && at - history.at(-1)[0] < RETYPE) history.pop();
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
    this.state.wishes.sport = program.sport;
    this.store.save();
  }

  /** Останавливает цикл. Начатая тренировка с подходами остаётся в дневнике. */
  stopCycle() {
    if (this.state.workout) this.#archive();
    this.state.cycle = null;
    this.store.save();
  }

  /** Активный цикл с программой: {cycle, program} или null. Направление должно быть загружено. */
  get current() {
    const { cycle } = this.state;
    const program = cycle && this.catalog.get(cycle.program);
    return program ? { cycle, program, day: program.weeks[cycle.week].days[cycle.day] } : null;
  }

  get currentSport() { return this.state.cycle && sportOf(this.state.cycle.program); }

  /** Максимумы к указанной неделе цикла, если всё идёт по плану. */
  maxesAtWeek(program, week, fromWeek = 0) {
    const growth = (1 + d.weeklyGrowth(program, this.athlete?.age ?? 30)) ** (week - fromWeek);
    return Object.fromEntries(Object.entries(this.shownMaxes()).map(([x, v]) => [x, d.STRENGTH.includes(x) ? v * growth : v]));
  }

  /** Совет после перерыва. Считаем от последней тренировки или от прошлого такого решения. */
  get comeback() {
    if (!this.current || this.state.workout) return null;
    const { cycle, program } = this.current;
    const last = Math.max(this.state.log.at(-1)?.finished ?? 0, cycle.resumed);
    return d.comeback(program, cycle.week, Math.floor((this.now() - last) / DAY));
  }

  answerComeback(accept) {
    const plan = this.comeback, { cycle, program } = this.current;
    if (accept && plan) {
      if (plan.factor < 1) {
        for (const lift of program.maxes) {
          const max = d.STRENGTH.includes(lift) && this.state.maxes[lift];
          if (max) this.#setMax(lift, max.value * plan.factor, PLANNED);
        }
      }
      Object.assign(cycle, { week: plan.week, day: 0 });
    }
    cycle.resumed = this.now();
    this.store.save();
  }

  // ---------- Тренировка ----------
  /** Открытая тренировка с планом: {workout, program, day, items, steps, step, item} или null. */
  get session() {
    const { workout } = this.state;
    const program = workout && this.catalog.get(workout.program);
    const day = program?.weeks[workout.week]?.days[workout.day];
    if (!day) return null;
    const steps = d.buildSteps(day.items), step = steps[workout.step];
    return step ? { workout, program, day, items: day.items, steps, step, item: day.items[step.item] } : null;
  }

  startWorkout() {
    if (this.session || !this.current?.day.items.length) return;
    const { cycle } = this.current, at = this.now();
    this.state.workout = {
      id: at, cycle: cycle.id, program: cycle.program, week: cycle.week, day: cycle.day, started: at,
      step: 0, question: null, sets: [], scores: [], rest: null, timer: null,
    };
    this.store.save();
  }

  /** Вес на подход: от максимума, из прошлого подхода или по двойной прогрессии. */
  suggestedWeight({ workout, item, step }) {
    const planned = d.workingWeight(item, step.set, this.maxes, this.step);
    if (planned !== null) return planned;
    const today = workout.sets.filter(s => s.name === item.name && s.weight !== null);
    if (today.length) return today.at(-1).weight;
    const past = this.lastPerformance(item.name, true);
    if (!past.length) return null;
    const weight = Math.max(...past.filter(([w]) => w !== null).map(([w]) => w));
    if ((item.rir ?? 0) >= 4) return d.roundTo(weight * 0.85, 1); // лёгкая неделя
    return d.nextAccessoryWeight(weight, past.filter(([w]) => w === weight).map(([, r]) => r), item, this.step);
  }

  /** Повторы от максимума подтягиваний. */
  targetReps(item, maxes = this.maxes) {
    return item.kind === 'reps_pct' && maxes.pullup ? Math.max(1, Math.round(maxes.pullup * item.pct)) : null;
  }

  /** Подходы упражнения с прошлой тренировки: [[вес, повторы], …]. working пропускает лёгкие недели. */
  lastPerformance(name, working = false) {
    const suits = x => x[0] === name && x[3].some(([w, r]) => r !== null && (!working || w !== null)) && (!working || x[2] < 4);
    const entry = this.state.log.findLast(w => w.work.some(suits));
    return entry ? entry.work.filter(x => x[0] === name).flatMap(x => x[3]).filter(([, r]) => r !== null) : [];
  }

  /** Записывает подход и идёт дальше. Возвращает итог, если тренировка закончилась. */
  logSet(reps, weight) {
    const { item, step, items, workout } = this.session;
    const lift = d.usesMax(item) || ['test', 'max_reps'].includes(item.kind) ? item.base || null : null;
    let ok = true;
    if (reps !== null && lift && item.kind !== 'max_reps') {
      const planned = d.workingWeight(item, step.set, this.maxes, this.step);
      const lighter = planned !== null && weight !== null && weight < planned * 0.97;
      ok = (planned === null ? reps > 0 : d.judgeSet(item, reps) === d.DONE) && !lighter;
    }
    const set = { step: workout.step, name: item.name, lift, rir: item.rir, weight, reps, ok, reserve: null };
    workout.sets.push(set);
    workout.rest = item.rest >= 30 ? { until: this.now() + item.rest * 1000, total: item.rest } : null;
    if (reps !== null && ok && d.isLastHeavySet(items, step)) {
      workout.question = 'reserve';
      this.store.save();
      return null;
    }
    if (lift && !ok && reps) this.#calibrate(item, set, 0);
    return this.#advance();
  }

  /** Ответ «сколько повторов оставалось». null: не знаю. */
  answerReserve(reserve) {
    const { item, workout } = this.session, set = workout.sets.at(-1);
    if (reserve !== null) {
      set.reserve = reserve;
      if (set.weight && set.reps) this.#calibrate(item, set, reserve);
    }
    return this.#advance();
  }

  #calibrate(item, set, reserve) {
    const max = this.state.maxes[item.base];
    if (!MAIN_EXERCISES[item.base]?.includes(item.name) || !set.weight || max?.source !== ESTIMATED) return;
    set.undo = { ...max }; // чтобы отмена подхода вернула и прикидку
    // Пока до отказа далеко, прикидка остаётся прикидкой и уточнится ещё раз
    this.#setMax(item.base, d.calibrate(max.value, set.weight, set.reps, reserve), reserve >= 4 ? ESTIMATED : CALIBRATED);
  }

  logScore(result) {
    const { workout, item } = this.session;
    workout.scores.push({ step: workout.step, sign: d.signature(item.metcon), result: result.slice(0, 40), rpe: null });
    Object.assign(workout, { question: 'rpe', rest: null, timer: null });
    this.store.save();
  }

  answerRpe(rpe) {
    this.session.workout.scores.at(-1).rpe = rpe;
    return this.#advance();
  }

  /** Прошлый результат такого же комплекса. */
  lastScore(metcon) {
    const sign = d.signature(metcon);
    return this.state.log.flatMap(w => w.scores).findLast(([s, result]) => s === sign && result)?.[1] ?? null;
  }

  /** Два последних комплекса прошли на пределе: сегодня лучше убавить. */
  get shouldScale() {
    const rated = [...this.state.log.flatMap(w => w.scores.map(s => s[2])), ...(this.state.workout?.scores ?? []).map(s => s.rpe)]
      .filter(Boolean).slice(-2);
    return rated.length === 2 && Math.min(...rated) >= 9;
  }

  setRest(until) {
    const { workout } = this.state;
    workout.rest = until && { ...workout.rest, until };
    this.store.save();
  }

  setTimer(started) {
    this.state.workout.timer = started;
    this.store.save();
  }

  #advance(step = this.state.workout.step + 1) {
    Object.assign(this.state.workout, { step, question: null });
    if (!this.session) return this.finishWorkout();
    this.store.save();
    return null;
  }

  /** Пропускает оставшиеся подходы упражнения. В суперсете остальные упражнения остаются. */
  skipExercise() {
    const { steps, workout } = this.session, { item } = steps[workout.step];
    let next = workout.step + 1;
    while (steps[next]?.item === item) next++;
    Object.assign(workout, { rest: null, timer: null });
    return this.#advance(next);
  }

  /** Отменяет последнюю запись. */
  undo() {
    const { workout } = this.state;
    const last = [workout.sets.at(-1), workout.scores.at(-1)].filter(Boolean).sort((a, b) => b.step - a.step)[0];
    if (!last) return false;
    if (last.undo) {
      this.state.maxes[last.lift] = last.undo;
      this.state.history[last.lift].pop();
    }
    for (const list of [workout.sets, workout.scores]) if (list.at(-1) === last) list.pop();
    Object.assign(workout, { step: last.step, question: null, rest: null, timer: null });
    this.store.save();
    return true;
  }

  // ---------- Итоги ----------
  /** Закрывает тренировку и двигает цикл. Пустую просто отменяет: вернётся null. */
  finishWorkout() {
    const { workout } = this.state, { program, day } = this.#planOf(workout);
    if (!workout.sets.length && !workout.scores.length) {
      this.state.workout = null;
      this.store.save();
      return null;
    }
    const steps = d.buildSteps(day.items), itemOf = set => day.items[steps[set.step].item];
    const summary = {
      program: program.key, title: day.title, easy: [], changes: [], weekClosed: null, cycleFinished: false,
      sets: workout.sets.length, rounds: workout.scores.length, tonnage: tonnage(workout.sets.map(s => [s.weight, s.reps])),
      minutes: Math.max(1, Math.round((this.now() - workout.started) / 60e3)), tested: null,
    };
    this.#judge(workout.sets, itemOf, summary);
    summary.tested = this.#applyTests(workout.sets, itemOf);
    this.#archive();
    this.#nextDay(program, summary);
    return summary;
  }

  #planOf({ program: key, week, day }) {
    const program = this.catalog.get(key);
    return { program, day: program.weeks[week].days[day] };
  }

  /** Переносит итоги подходов в состояние движений: сделано, на пределе или не хватило. */
  #judge(sets, itemOf, summary) {
    const worsen = (lift, outcome) => {
      const max = this.state.maxes[lift];
      if (max) max.outcome = Math.max(max.outcome, outcome);
    };
    for (const set of sets) {
      const item = itemOf(set);
      if (!set.lift || !d.usesMax(item) || item.kind === 'test') continue;
      if (!set.ok) worsen(set.lift, d.MISSED);
      else if (set.reserve !== null) {
        worsen(set.lift, d.judgeEffort(item, set.reserve));
        if (d.feelsEasy(item, set.reserve) && !summary.easy.includes(set.lift)) summary.easy.push(set.lift);
      }
    }
  }

  #applyTests(sets, itemOf) {
    const attempts = {}, changes = [], before = this.maxes;
    for (const set of sets) {
      const { kind } = itemOf(set);
      if (kind === 'max_reps' && set.reps) changes.push({ lift: 'pullup', before: before.pullup ?? 0, after: set.reps, reason: 'проверка' });
      else if (kind === 'test' && set.lift && set.weight && set.reps !== null) (attempts[set.lift] ??= []).push([set.weight, set.reps, set.ok]);
    }
    for (const [lift, tries] of Object.entries(attempts)) {
      const after = d.testedMax(tries, before[lift] ?? 0);
      if (after) changes.push({ lift, before: before[lift] ?? 0, after, reason: 'проверка' });
    }
    for (const change of changes) this.#setMax(change.lift, change.after, TESTED);
    return changes;
  }

  /** Перекладывает тренировку в дневник в сжатом виде: облако не бесконечное. */
  #archive() {
    const { workout } = this.state;
    this.state.workout = null;
    if (!workout.sets.length && !workout.scores.length) return;
    const work = []; // [упражнение, движение, запас по плану, [[вес, повторы], …]]
    for (const s of workout.sets) {
      const last = work.findLast(x => x[0] === s.name && x[1] === s.lift && x[2] === s.rir);
      if (last) last[3].push([s.weight, s.reps]); else work.push([s.name, s.lift, s.rir, [[s.weight, s.reps]]]);
    }
    const title = this.catalog.get(workout.program)?.weeks[workout.week]?.days[workout.day]?.title ?? '';
    this.state.log.push({
      id: workout.id, cycle: workout.cycle, program: workout.program, week: workout.week, day: workout.day, title,
      started: workout.started, finished: this.now(), work, scores: workout.scores.map(s => [s.sign, s.result, s.rpe]),
    });
  }

  /** Переходит к следующему дню без тренировки. */
  skipDay() {
    const { program, day } = this.current;
    const summary = { program: program.key, title: day.title, sets: 0, rounds: 0, tested: [], easy: [], changes: [], weekClosed: null, cycleFinished: false };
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
        Object.assign(this.state, { cycle: null, lastProgram: program.key });
      }
    }
    this.store.save();
  }

  #closeWeek(program) {
    const { cycle, maxes, log } = this.state;
    const states = Object.fromEntries(program.maxes.filter(x => d.STRENGTH.includes(x) && maxes[x]).map(x => [x, maxes[x]]));
    const trained = new Set(log.filter(w => w.cycle === cycle.id && w.week === cycle.week && w.started >= cycle.resumed)
      .flatMap(w => w.work.map(x => x[1])).filter(Boolean));
    const planned = strengthLifts(program, cycle.week);
    if (!trained.size && planned.size) for (const lift in states) planned.add(lift); // неделю пропустили целиком
    const { next, changes } = d.closeWeek(states, d.weeklyGrowth(program, this.athlete.age), trained, planned);
    for (const [lift, { value, streak }] of Object.entries(next)) {
      this.#setMax(lift, value, maxes[lift].source === ESTIMATED ? ESTIMATED : PLANNED, streak);
    }
    return changes;
  }

  // ---------- Прогресс ----------
  countWorkouts(days = Infinity) {
    return this.state.log.filter(w => w.finished >= this.now() - days * DAY).length;
  }

  /** Насколько вырос расчётный максимум с начала цикла: [[движение, кг], …]. */
  get gains() {
    const { cycle, maxes } = this.state;
    return Object.entries(cycle?.start ?? {}).filter(([x]) => d.STRENGTH.includes(x) && maxes[x])
      .map(([x, value]) => [x, maxes[x].value - value]).filter(([, gain]) => Math.abs(gain) >= 0.05);
  }
}

/** Поднятые килограммы: [[вес, повторы], …]. */
export const tonnage = sets => sets.reduce((sum, [weight, reps]) => sum + (weight ?? 0) * (reps ?? 0), 0);
