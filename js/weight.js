// Вес тела: сглаживание, скорость, сверка с целью и прогноз. Чистый расчёт, без экрана.
// Записи: [[номер дня, кг], …], старые первыми, одна на день.
import { ADULT, KCAL_PER_KG, foodNorm } from './food.js';

const DAY = 864e5, WEEK = 7;
const LAG = 7;             // дней: за это время сглаженная линия проходит две трети пути к новому весу
const JUMP = 0.07;         // такой скачок за месяц и меньше похож на опечатку
const NOISE = 0.5;         // кг: обычный разброс от воды и еды, меньше не бывает
const SETTLE = 7;          // первую неделю на новой цели уходит или приходит вода, её не считаем
const WINDOW = 28, SPAN = 14, SPAN_CYCLE = 21; // дней. У женщин до 50 вес держит воду по циклу, ждём дольше
const STEP = 50, MAX_STEP = 150, MAX_SHIFT = 600; // ккал
const DAMPING = 0.7;       // исправляем не всю разницу сразу: часть её случайная
const SURE = 1.6;          // разница должна быть во столько раз больше погрешности, иначе норма дёргалась бы попусту
const CLOSE = 0.15;        // кг в неделю: такая разница с планом не важна
const FAST = 0.01;         // терять больше 1% веса в неделю не стоит
const HORIZON = 156;       // недель прогноза
const LOW_BMI = 18.5;

/** Номер дня по местному времени: взвешивание в полночь и утром не путаются. */
export const dayOf = at => Math.floor((at - new Date(at).getTimezoneOffset() * 60e3) / DAY);
/** Полдень этого дня: для показа даты. */
export const timeOf = day => day * DAY + new Date(day * DAY).getTimezoneOffset() * 60e3 + DAY / 2;

/** Новая запись. За один день остаётся последняя. */
export const record = (weights, day, kg) => [...weights.filter(([d]) => d !== day), [day, kg]].sort((a, b) => a[0] - b[0]);
export const suspicious = (weights, day, kg) => { const last = weights.findLast(([d]) => d !== day); return !!last && day - last[0] <= 31 && Math.abs(kg / last[1] - 1) > JUMP; };

/** Сглаженный вес на каждый день записи. Большой скачок принимаем сразу: человек исправил вес или долго не взвешивался. */
export function smooth(weights) {
  let value, before;
  return weights.map(([day, kg]) => {
    value = value === undefined || Math.abs(kg / value - 1) > JUMP ? kg : value + (1 - Math.exp(-(day - before) / LAG)) * (kg - value);
    before = day;
    return [day, value];
  });
}
export const trendWeight = weights => smooth(weights).at(-1)?.[1] ?? null;

/** Скорость, кг в неделю, с погрешностью: прямая через записи. null, если записей мало. */
export function pace(weights) {
  const n = weights.length;
  if (n < 3) return null;
  const x = weights.reduce((sum, w) => sum + w[0], 0) / n, y = weights.reduce((sum, w) => sum + w[1], 0) / n;
  const sxx = weights.reduce((sum, w) => sum + (w[0] - x) ** 2, 0), slope = weights.reduce((sum, w) => sum + (w[0] - x) * (w[1] - y), 0) / sxx;
  const rest = weights.reduce((sum, w) => sum + (w[1] - y - slope * (w[0] - x)) ** 2, 0);
  return { rate: slope * WEEK, error: Math.max(NOISE, Math.sqrt(rest / (n - 2))) / Math.sqrt(sxx) * WEEK };
}

/**
 * Сверка веса с целью. kind:
 * wait: данных мало, need это сколько ещё дней ждать, left сколько ещё записей;
 * pause: неделя на поддержании, вес не сверяем; ok: всё по плану; unsure: похоже на расхождение, но записей пока мало, чтобы менять норму; change: предложение прибавить или убрать step ккал; grow: подросток растёт, убавлять нечего; stuck: дальше менять цифру нечестно.
 */
export function check(person, food, weights, today) {
  const norm = foodNorm(person, food, today);
  if (norm.kind !== 'norm') return null;
  const { pause } = norm;
  if (pause?.on) return { kind: 'pause', day: pause.end };
  const from = Math.max((food.since ?? 0) + (food.fresh ? SETTLE : 0), today - WINDOW, pause?.before ? pause.before + SETTLE : 0), used = weights.filter(([day]) => day >= from);
  const span = person.sex === 'female' && person.age < 50 ? SPAN_CYCLE : SPAN, first = used[0]?.[0] ?? Math.max(from, today);
  const ready = used.length >= 3 && used.at(-1)[0] - first >= span;
  if (!ready) return { kind: 'wait', days: Math.max(0, first + span - today), left: Math.max(1, 3 - used.length) };
  const { rate, error } = pace(used), plan = norm.pace, gap = rate - plan, facts = { rate, plan, weeks: Math.round((used.at(-1)[0] - first) / WEEK) };
  const fast = rate < -FAST * person.weight;
  if (Math.abs(gap) <= Math.max(error * SURE, CLOSE) && !fast) return { kind: Math.abs(gap) > CLOSE ? 'unsure' : 'ok', ...facts };
  const wish = -gap * KCAL_PER_KG / WEEK * DAMPING, step = Math.sign(wish) * Math.min(MAX_STEP, Math.round(Math.abs(wish) / STEP) * STEP);
  if (!step) return { kind: 'ok', ...facts };
  const next = foodNorm(person, { ...food, adjust: (food.adjust ?? 0) + step }, today);
  if (Math.abs((food.adjust ?? 0) + step) > MAX_SHIFT) return { kind: 'stuck', why: 'far', ...facts };
  if (step < 0 && next.kcal >= norm.kcal && person.age < ADULT) return { kind: 'grow', ...facts };
  if (step < 0 && next.kcal >= norm.kcal) return { kind: 'stuck', why: 'floor', ...facts };
  return { kind: 'change', step: next.kcal - norm.kcal, shift: step, to: next.kcal, fast, ...facts };
}

/** Что не так с желаемым весом: side (не в ту сторону), thin (ниже здорового) или null. */
export function targetFault({ weight }, { height, goal, target }) {
  if (!target || goal === 'keep') return null;
  if (goal === 'cut' ? target >= weight : target <= weight) return 'side';
  return height && target / (height / 100) ** 2 < LOW_BMI && goal === 'cut' ? 'thin' : null;
}

/**
 * Путь к желаемому весу по неделям, если есть по норме и сверяться с весами: {path: [[день, кг], …], day}.
 * Норма пересчитывается вместе с весом, поэтому путь к концу замедляется. day: null, если за три года не дойти.
 */
export function forecast(person, food, today) {
  if (!food.target || food.goal === 'keep' || targetFault(person, food)) return null;
  const path = [[today, person.weight]], down = food.goal === 'cut';
  let { weight } = person;
  for (let week = 1; week <= HORIZON; week++) {
    const norm = foodNorm({ ...person, weight }, food, today + (week - 1) * WEEK);
    if (norm.pause?.on) { path.push([today + week * WEEK, weight]); continue; }
    if (norm.kind !== 'norm' || Math.abs(norm.pace) < 0.01) return { path, day: null };
    const next = weight + norm.pace;
    if (down ? next <= food.target : next >= food.target) {
      const day = Math.round(today + (week - 1 + (food.target - weight) / norm.pace) * WEEK);
      return { path: [...path, [day, food.target]], day };
    }
    path.push([today + week * WEEK, weight = next]);
  }
  return { path, day: null };
}

/** Дошёл ли человек до желаемого веса: по сглаженной линии, а не по одному удачному утру. */
export const reached = (weight, { goal, target }) => !!target && (goal === 'cut' ? weight <= target + 0.2 : goal === 'gain' && weight >= target - 0.2);

/**
 * Вес и сила за последние недели вместе: {days, weight, strength, workouts, verdict}. history: {движение: [[время, кг], …]}.
 * strength: средняя прибавка силовых максимумов в процентах, null, если сравнить не с чем.
 */
export function together({ weights, history, log, lifts, goal, now, days = WINDOW }) {
  const from = now - days * DAY, line = smooth(weights), at = day => line.findLast(([d]) => d <= day)?.[1] ?? line[0]?.[1];
  const start = Math.max(dayOf(from), line[0]?.[0] ?? 0), weight = line.length > 1 && line.at(-1)[0] - start >= SPAN ? line.at(-1)[1] - at(start) : null;
  const gains = lifts.map(lift => {
    const points = history[lift] ?? [], before = points.findLast(([t]) => t <= from) ?? points[0], last = points.at(-1);
    return before && last && last[0] - before[0] >= SPAN * DAY ? last[1] / before[1] - 1 : null;
  }).filter(x => x !== null);
  const strength = gains.length ? gains.reduce((a, b) => a + b) / gains.length * 100 : null;
  const workouts = log.filter(w => w.finished >= from).length;
  return { days, weight, strength, workouts, verdict: verdict(goal, weight, strength) };
}

function verdict(goal, weight, strength) {
  if (weight === null || strength === null || !goal) return null;
  const up = strength > 0.5, down = strength < -2;
  if (goal === 'cut') return weight > -0.3 ? 'cutStill' : down ? 'cutWeak' : 'cutGood';
  if (goal === 'gain') return weight < 0.3 ? 'gainStill' : up ? 'gainGood' : 'gainSoft';
  return down ? 'keepWeak' : up ? 'keepGood' : 'keepSame';
}

/** Тренировки по неделям, последняя неделя заканчивается сегодня: [число, …]. */
export function byWeeks(log, now, count) {
  const today = dayOf(now), result = Array(count).fill(0);
  for (const { finished } of log) { const ago = Math.floor((today - dayOf(finished)) / WEEK); if (ago >= 0 && ago < count) result[count - 1 - ago]++; }
  return result;
}
