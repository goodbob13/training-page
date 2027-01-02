// Правила тренировок: уровень, подбор, проценты, пересчёт максимумов.
// Здесь нет ни экрана, ни хранилища, поэтому правила легко читать и проверять.

export const LEVELS = ['beginner', 'intermediate', 'advanced'];
export const STRENGTH = ['squat', 'bench', 'deadlift', 'ohp', 'front_squat', 'clean', 'snatch'];
export const REP_LIFTS = ['pushup', 'pullup', 'dip']; // максимум в повторах
export const BENCHMARKS = [...REP_LIFTS, 'row', 'run'];
export const LIMITS = { age: [5, 100], weight: [15, 250], height: [120, 230], max: [10, 600], pushup: [1, 200], pullup: [1, 100], dip: [1, 200], row: [300, 1200], run: [780, 4500] };
export const BAR = 20;
export const MAX_REPS = 12; // дальше формула Эпли заметно ошибается
const DAY = 864e5;

const clamp = (x, low, high) => Math.min(Math.max(x, low), high);
export const roundTo = (weight, step) => Math.floor(weight / step + 0.5 + 1e-9) * step;

// ---------- Спортсмен ----------
// Порог «средний / продвинутый»: максимум, делённый на вес тела. Пороги наши, это не норматив.
const STRENGTH_LEVELS = {
  male: { squat: [1.25, 1.75], bench: [0.9, 1.25], deadlift: [1.5, 2.1] },
  female: { squat: [0.9, 1.35], bench: [0.55, 0.85], deadlift: [1.15, 1.7] },
};

/** Младше этого возраста тренировки советуем осторожнее. У питания свой порог: ADULT в js/food.js. */
export const CHILD = 13;

// Дату рождения не спрашиваем, поэтому возраст считаем от дня, когда человек его назвал: 31 декабря 17 лет, и 1 января тоже 17
const FIRST_DAY = Date.UTC(2026, 11, 26); // день не записан: анкета из первых дней приложения
/** Поля анкеты по названному возрасту. */
export const born = (age, now = Date.now()) => ({ birth: new Date(now).getUTCFullYear() - age, asked: now });
function ageOf({ birth, asked = FIRST_DAY }, now) {
  return new Date(asked).getUTCFullYear() - birth + Math.max(0, Math.floor((now - asked) / DAY / 365.25));
}

/** Анкета с посчитанными возрастом и стажем. user: {sex, birth, asked, since, weight, step}. */
export function athlete(user, now = Date.now()) {
  const age = ageOf(user, now);
  return {
    ...user, age,
    years: (now - user.since) / DAY / 365.25,
    child: age < CHILD,
    // Вес, при котором бег и прыжки заметно нагружают суставы
    heavy: user.weight >= (user.sex === 'male' ? 110 : 90),
  };
}

/** Поправка силовых ориентиров на возраст. */
export function ageFactor(age) {
  if (age < CHILD) return 0.85;
  for (const [limit, factor] of [[40, 1], [50, 0.93], [60, 0.85], [70, 0.75]]) if (age < limit) return factor;
  return 0.65;
}

export function levelByExperience(a) {
  const level = a.years < 1 ? 'beginner' : a.years < 5 ? 'intermediate' : 'advanced';
  return a.child && level === 'advanced' ? 'intermediate' : level;
}

/** Уровень по силе относительно веса тела. null, если максимумы неизвестны. */
export function levelByStrength(a, maxes) {
  const marks = STRENGTH_LEVELS[a.sex];
  const known = Object.keys(marks).filter(lift => maxes[lift]);
  if (!known.length) return null;
  const factor = ageFactor(a.age);
  const score = rank => known.reduce((sum, x) => sum + maxes[x] / a.weight / (marks[x][rank] * factor), 0) / known.length;
  return score(1) >= 1 ? 'advanced' : score(0) >= 1 ? 'intermediate' : 'beginner';
}

/** Стаж задаёт уровень, сила его уточняет: выше стажа не поднимаем, ниже можем опустить на ступень. */
export function trainingLevel(a, maxes) {
  const experience = LEVELS.indexOf(levelByExperience(a));
  const strength = levelByStrength(a, maxes);
  if (strength === null) return LEVELS[experience];
  return LEVELS[Math.max(Math.min(experience, LEVELS.indexOf(strength)), experience - 1)];
}

// ---------- Веса ----------
/** Если движение не проверяли, считаем его от соседнего. */
export const DERIVED = { front_squat: ['squat', 0.8], ohp: ['bench', 0.6], clean: ['squat', 0.65], snatch: ['clean', 0.78] };

// Осторожная прикидка максимума в долях веса тела (наше решение)
const ESTIMATE = {
  male: {
    beginner: { squat: 0.75, bench: 0.55, deadlift: 0.95, ohp: 0.35 },
    other: { squat: 1.25, bench: 0.9, deadlift: 1.5, ohp: 0.55 },
  },
  female: {
    beginner: { squat: 0.5, bench: 0.32, deadlift: 0.65, ohp: 0.22 },
    other: { squat: 0.9, bench: 0.55, deadlift: 1.1, ohp: 0.35 },
  },
};

/** Разовый максимум по подходу (формула Эпли). reserve: сколько повторов ещё оставалось. */
export function repMax(weight, reps, reserve = 0) {
  const total = reps + reserve;
  return total <= 1 ? weight : weight * (1 + total / 30);
}

/** Сколько повторов должно остаться в запасе при таком проценте. */
export const reserveAt = (pct, reps) => 30 * (1 / pct - 1) - reps;

/** Стартовая прикидка по полу, весу, возрасту и уровню. */
export function estimateMax(lift, a, level) {
  if (DERIVED[lift] && lift !== 'ohp') {
    const [base, factor] = DERIVED[lift];
    return estimateMax(base, a, level) * factor;
  }
  const share = ESTIMATE[a.sex][level === 'beginner' ? 'beginner' : 'other'][lift];
  if (!share) return null;
  // У очень тяжёлых людей сила растёт медленнее веса тела
  const weight = Math.min(a.weight, a.sex === 'male' ? 100 : 80);
  return Math.max(share * weight * ageFactor(a.age), 10);
}

/** Подводящие подходы к рабочему весу: [[вес, повторы], …]. */
export function warmupSets(weight, step) {
  if (weight <= BAR + 5) return [];
  const sets = [[BAR, 8]];
  for (const [share, reps] of [[0.5, 5], [0.7, 3], [0.85, 1]]) {
    const value = roundTo(weight * share, step);
    if (value > sets.at(-1)[0] && value < weight) sets.push([value, reps]);
  }
  return sets;
}

/** Вес считается от максимума. */
export const usesMax = item => !!(item.base && item.pct && item.kind !== 'reps_pct');

/** Процент в подходе. Когда вес растёт по подходам, последний самый тяжёлый, шаг 5%. */
export const setPct = (item, setNo) => item.kind === 'ramp' ? item.pct - 0.05 * (item.sets - setNo) : item.pct;

/** Вес на штанге в этом подходе или null, если он не считается от максимума. */
export function workingWeight(item, setNo, maxes, step) {
  if (!usesMax(item) || !maxes[item.base]) return null;
  return roundTo(maxes[item.base] * setPct(item, setNo), step);
}

/** Сколько повторов сделать, если они считаются от максимума повторов. null, если максимум неизвестен. */
export const targetReps = (item, maxes) => item.kind === 'reps_pct' && maxes[item.base] ? Math.max(1, Math.round(maxes[item.base] * item.pct)) : null;

// ---------- Упражнение ----------
export const isTimed = item => /\d\s*(с|секунд[а-яё]*|м|метров|минут[а-яё]*)(\s|$)/.test(item.reps);
export const hasPlus = item => item.reps.includes('+');

/** Нижняя и верхняя граница повторов. [0, 0], если повторы не заданы числом. */
export function repRange(item) {
  const numbers = item.reps.split(' ')[0].match(/\d+/g);
  return numbers && item.kind !== 'reps_pct' ? [+numbers[0], +numbers.at(-1)] : [0, 0];
}

/** Подпись комплекса. Одинаковые комплексы имеют одинаковую подпись, даже если веса в них выросли. */
export function signature(metcon) {
  const text = [metcon.format, metcon.minutes, metcon.scheme, ...metcon.work].join('|').replace(/\{(\w+?)[*+-]\d+\}/g, '$1');
  return hash(text);
}

/** Короткий отпечаток строки (cyrb53). Нужен для сверки, а не для защиты. */
export function hash(text) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

// ---------- Саморасчёт цикла ----------
/** Растёт ли максимум движения по правилам цикла. Повторы растут только в домашних программах: там они вместо веса. */
export const grows = (program, lift) => STRENGTH.includes(lift) || (program.sport === 'hm' && REP_LIFTS.includes(lift));

export const DONE = 0, HOLD = 1, MISSED = 2; // чем больше, тем хуже прошла неделя

/** Недельная прибавка. С 60 лет вдвое меньше: на восстановление нужно больше времени. */
export const weeklyGrowth = (program, age) => age >= 60 ? program.k / 2 : program.k;

/**
 * Правила СРЦ в конце недели. states: {движение: {value, outcome, streak}}, trained и planned: множества движений.
 * Всё сделано: максимум растёт. Не хватило повторов: без прибавки. Не хватило две недели подряд: минус 5%.
 */
export function closeWeek(states, growth, trained, planned) {
  const next = {}, changes = [];
  for (const [lift, state] of Object.entries(states)) {
    let { value } = state, streak = 0, reason;
    if (state.outcome === MISSED) {
      streak = state.streak + 1;
      reason = 'не хватило повторов, вес оставляем прежним';
      if (streak >= 2) [value, streak, reason] = [value * 0.95, 0, 'повторов не хватило две недели подряд, вес снижаем на 5%'];
    } else if (planned.has(lift) && !trained.has(lift)) {
      [streak, reason] = [state.streak, 'упражнение пропущено, вес оставляем прежним'];
    } else if (state.outcome === HOLD) {
      reason = 'было очень тяжело, вес оставляем прежним';
    } else {
      [value, reason] = [value * (1 + growth), 'всё сделано'];
    }
    next[lift] = { value, outcome: DONE, streak };
    changes.push({ lift, before: state.value, after: value, reason });
  }
  return { next, changes };
}

/** Повторы вышли, но запаса не осталось там, где он должен был быть. */
export function judgeEffort(item, reserve) {
  if (hasPlus(item) || item.kind === 'test') return DONE;
  if (item.kind === 'reps_pct') return reserve === 0 ? HOLD : DONE;
  return reserve === 0 && reserveAt(item.pct, repRange(item)[0]) >= 1.5 ? HOLD : DONE;
}

/** Запас намного больше расчётного: максимум, скорее всего, занижен. */
export const feelsEasy = (item, reserve) => reserve >= 4 && (item.kind === 'reps_pct' ? item.pct >= 0.7 : reserveAt(item.pct, repRange(item)[0]) <= 2);

/** Уточняет прикидку максимума по рабочему подходу, не больше чем на 15% за раз. */
export function calibrate(estimate, weight, reps, reserve) {
  if (reserve >= 4) return estimate * 1.05; // до отказа далеко, формула неточна
  return clamp(repMax(weight, reps, reserve), estimate * 0.85, estimate * 1.15);
}

/** Новый максимум после проверки. attempts: [[вес, повторы, удачно], …]. null, если менять нечего. */
export function testedMax(attempts, current) {
  // На нескольких повторах оставляем один в запасе, поэтому он входит в расчёт
  const good = attempts.filter(([w, r, ok]) => ok && w && r).map(([w, r]) => repMax(w, r, r > 1 ? 1 : 0));
  if (!good.length) return null;
  const best = Math.max(...good);
  return best >= current * 0.99 || attempts.some(([, , ok]) => !ok) ? best : null;
}

/** Первая неделя после последней разгрузки. */
export function blockStart(program, week) {
  for (let i = week - 1; i >= 0; i--) if (/разгрузка|лёгкая неделя/i.test(program.weeks[i].phase)) return i + 1;
  return 0;
}

/** Совет после перерыва. До 7 дней: продолжаем. 8–14: повтор прошлой недели. Больше: блок заново и минус 5–10%. */
export function comeback(program, week, daysOff) {
  if (daysOff <= 7) return null;
  if (daysOff <= 14) return { daysOff, week: Math.max(week - 1, 0), factor: 1 };
  return { daysOff, week: blockStart(program, week), factor: daysOff <= 28 ? 0.95 : 0.9 };
}

/** Двойная прогрессия подсобки: верх диапазона во всех подходах, значит, добавляем вес. */
export function nextAccessoryWeight(weight, reps, item, step) {
  const high = repRange(item)[1];
  return reps.length >= item.sets && high && Math.min(...reps) >= high ? weight + (weight >= 20 ? step : 1) : weight;
}

// ---------- Подбор ----------
// С чего начинать, если остальное равно: самые простые и проверенные схемы
export const FIRST_CHOICE = new Set([
  'pl_general_beg_wave', 'pl_squat_beg_wave', 'pl_bench_beg_wave', 'pl_deadlift_beg_wave',
  'pl_general_int_classic', 'pl_squat_int_classic', 'pl_bench_int_classic', 'pl_deadlift_int_classic',
  'pl_general_adv_top', 'pl_squat_adv_top', 'pl_bench_adv_top', 'pl_deadlift_adv_top',
  'bb_beg_fullbody', 'bb_int_upper_lower', 'bb_adv_power', 'up_beg_three', 'up_int_four', 'bb_two_beg', 'bb_two_int', 'bb_two_adv', 'pl_two_beg', 'pl_two_int', 'up_beg_two', 'up_two_int', 'up_two_adv', 'cf_two_start', 'cf_two_classic', 'up_adv_three', 'cf_start', 'cf_classic', 'cf_competition',
]);
const DEFAULT_FOCUS = { pl: ['general'], bb: ['general'], up: ['general'], cf: ['general', 'base', 'competition'] };
const LEVEL_REASON = {
  beginner: 'рассчитана на стаж до года', intermediate: 'рассчитана на стаж 1–5 лет', advanced: 'рассчитана на стаж от 5 лет',
};

/** Сколько дней в неделю советуем, если человек не выбрал сам. */
export function recommendedDays(a, level) {
  const days = level === 'beginner' ? 3 : 4;
  return a.age >= 50 || a.child ? Math.min(days, 3) : days;
}

/** Подходит ли программа по уровню и возрасту. */
export function allowed(program, a, level) {
  const gap = LEVELS.indexOf(level) - LEVELS.indexOf(program.level);
  const has = trait => program.traits.includes(trait);
  if (a.child && (has('failure') || has('hard'))) return false;
  if (has('masters') && a.age < 40) return false;
  // В кроссфите многие программы написаны сразу для среднего и продвинутого уровня
  return gap === 0 || (program.sport === 'cf' && level === 'advanced' && gap === 1);
}

/**
 * Какие цели и сколько дней в неделю есть у этих программ. Показываем только их, чтобы выбор не вёл в пустоту.
 * Цель главнее: дни считаем уже внутри неё, а неподходящее число дней сбрасываем.
 */
export function options(programs, { focus = null, days = null } = {}) {
  const focuses = [...new Set(programs.map(p => p.focus))];
  if (!focuses.includes(focus)) focus = null;
  const suitable = programs.filter(p => !focus || p.focus === focus);
  const dayCounts = [...new Set(suitable.map(p => p.dpw))].sort((a, b) => a - b);
  if (!dayCounts.includes(days)) days = null;
  return { focus, days, focuses, dayCounts, programs: suitable.filter(p => !days || p.dpw === days) };
}

/** Подходящие программы, лучшая первой: [{program, score, reasons}]. Только что пройденная (last) идёт последней. */
export function select(programs, a, level, { focus = null, days = null, last = null } = {}) {
  return options(programs.filter(p => allowed(p, a, level)), { focus, days }).programs
    .map(p => score(p, a, level, focus, days))
    .sort((x, y) => (x.program.key === last) - (y.program.key === last) || y.score - x.score);
}

/** Каждое правило добавляет или снимает баллы и объясняет себя одной фразой: её видит человек. */
function score(program, a, level, focus, days) {
  let total = 0;
  const reasons = [];
  const rule = (points, reason) => { total += points; if (reason) reasons.push(reason); };
  const has = trait => program.traits.includes(trait);
  const count = (...traits) => traits.filter(has).length;

  if (program.level === level) rule(3, LEVEL_REASON[level]);
  if (!focus && DEFAULT_FOCUS[program.sport].includes(program.focus)) rule(3);
  if (FIRST_CHOICE.has(program.key)) rule(2);
  if (has('hard')) rule(-1);

  // Частота: своя или рекомендуемая
  const target = days || recommendedDays(a, level);
  const gap = Math.abs(program.dpw - target);
  rule(-1.5 * gap * (days ? 2 : 1));
  if (!gap) {
    rule(0, `${target} ${target < 5 ? 'дня' : 'дней'} в неделю: `
      + (days ? 'как ты просишь' : a.age >= 50 || a.child ? 'хватает времени восстановиться' : 'для твоего уровня это лучше всего'));
  }

  // Возраст
  if (a.age >= 40) {
    if (has('masters')) rule(8, 'написана для тех, кому за сорок');
    if (count('hard', 'failure')) rule(-1);
    if (a.age >= 50) rule(-1.5 * count('hard', 'failure', 'heavy'));
    if (a.age >= 50 && !count('hard', 'failure', 'heavy')) rule(1, 'без самых тяжёлых весов и подходов через силу');
  }
  if (a.child && !has('heavy')) rule(1, 'без самых тяжёлых весов, главное техника');

  // Вес тела
  if (a.heavy && program.sport === 'cf') {
    if (count('run', 'gymnastics')) rule(-5);
    if (has('gentle')) rule(3, 'мало прыжков и бега: бережёт суставы');
  } else if (a.heavy && program.sport === 'pl' && program.dpw <= 3) {
    rule(1, 'между тяжёлыми тренировками есть время восстановиться');
  }

  // Пол: проценты и формулы у мужчин и женщин одинаковы, меняется только акцент
  if (program.sport === 'bb' && !focus && program.lower) {
    if (a.sex === 'female') {
      if (program.focus === 'glutes' && a.age < 50) rule(level === 'beginner' ? 4.5 : 3);
      rule((program.lower - 0.33) * 8);
      if (program.lower >= 0.4) rule(0, 'больше работы на ноги и ягодицы');
    } else if (program.lower <= 0.35) {
      rule(0.5, 'больше работы на верх тела');
    }
  }
  return { program, score: total, reasons };
}
