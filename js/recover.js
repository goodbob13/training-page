// Восстанавливает записи цикла по дневнику, если цикл начат до того, как приложение стало их хранить.
import * as d from './domain.js';
import { CALIBRATED, EASY, ENTERED, ESTIMATED, HARD, MISSED, SKIPPED } from './coach.js';

/** Варианты {base, events}, от вероятного к запасному. Верный тот, по которому получается такой же дневник. */
export function recover(state, program) {
  const { cycle, log } = state;
  if (cycle.resumed !== cycle.started) return []; // был перерыв, решение о нём не сохранялось
  const workouts = log.filter(w => w.cycle === cycle.id), passed = [];
  for (let week = 0; week <= cycle.week; week++) {
    for (let day = 0; day < (week < cycle.week ? program.weeks[week].days.length : cycle.day); day++) passed.push({ week, day });
  }
  const base = { at: cycle.started, maxes: startMaxes(state), week: 0, day: 0, resumed: cycle.started };
  return [null, HARD].map(guess => {
    let at = cycle.started;
    const events = passed.map(({ week, day }) => {
      const workout = workouts.find(w => w.week === week && w.day === day), plan = program.weeks[week].days[day];
      at = Math.max(at + 1, workout?.id ?? 0);
      return { type: workout ? 'report' : 'skip', id: workout?.id ?? at, at, week, day, step: state.user.step, ...workout && answerOf(workout, plan, guess) };
    });
    for (const [lift, { value, source }] of Object.entries(state.maxes)) {
      const [time] = state.history[lift]?.at(-1) ?? [];
      if (source === ENTERED && time > cycle.started) events.push({ type: 'max', at: time, lift, value });
    }
    return { base, events: events.sort((a, b) => a.at - b.at) };
  });
}

/** Максимумы на начало цикла. */
function startMaxes({ maxes, history, cycle }) {
  return Object.fromEntries(Object.entries(maxes).flatMap(([lift, max]) => {
    const points = history[lift] ?? [], before = points.findLast(([at]) => at <= cycle.started);
    if (!points.some(([at]) => at > cycle.started)) return [[lift, { ...max, outcome: d.DONE, streak: 0 }]];
    const source = [ESTIMATED, CALIBRATED].includes(max.source) ? ESTIMATED : ENTERED;
    return before ? [[lift, { value: cycle.start[lift] ?? before[1], source, outcome: d.DONE, streak: 0 }]] : [];
  }));
}

/** Ответы отчёта по записи в дневнике. guess: как прошла тренировка, если этого не видно. */
function answerOf({ work, scores }, plan, guess) {
  const marks = {}, values = {}, entries = [...work], results = [...scores];
  let effort = guess;
  plan.items.forEach((item, i) => {
    if (item.metcon) {
      if (results[0]?.[0] !== d.signature(item.metcon)) { marks[i] = SKIPPED; return; }
      const [, score, rpe] = results.shift();
      if (score) values[i] = { score };
      if (rpe === 10) marks[i] = MISSED; else effort = { 9: HARD, 6: EASY }[rpe] ?? null;
      return;
    }
    const [, , , sets, mark, planned] = entries.shift() ?? [], [weight, reps] = sets?.at(-1) ?? [], [low, high] = d.repRange(item);
    if (mark) marks[i] = mark;
    if (planned && low !== high && reps === high) effort = EASY;
    const value = {};
    if (weight && (mark || !d.usesMax(item))) value.weight = weight;
    if (reps && (mark || (!planned && low !== high))) value.reps = reps;
    if (Object.keys(value).length) values[i] = value;
  });
  return { marks, values, effort };
}
