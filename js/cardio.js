// Пульс и время кардиотренировок из data/base-cardio.json.
// plan: [[сколько раз, [[минуты, нижний %, верхний %, название], …]], …]. Проценты от максимального пульса.
// Нижний null: пульс не успевает за нагрузкой, ориентир это усилие.

export const KINDS = { easy: 'Спокойные', steady: 'Потяжелее', hard: 'Интервалы: то быстро, то спокойно', short: 'Короткие, в течение дня' };

/** Средний максимальный пульс в этом возрасте (Tanaka, 2001). */
export const maxPulse = age => Math.round(208 - 0.7 * age);

/** «114–133» или null, если пульс здесь не ориентир. */
export const pulseRange = ([, low, high], age) => low === null ? null : [low, high].map(part => Math.round(maxPulse(age) * part / 100)).join('–');

/** Три ступени без пропусков между ними: {low: «107–146», mid: «147–174», top: «от 175»}. */
export function pulseZones(age) {
  const [low, mid, top] = [0.55, 0.76, 0.9].map(part => Math.round(maxPulse(age) * part));
  return { low: `${low}–${mid - 1}`, mid: `${mid}–${top - 1}`, top: `от ${top}` };
}

export const minutesOf = plan => Math.round(plan.reduce((sum, [times, parts]) => sum + times * parts.reduce((all, [minutes]) => all + minutes, 0), 0));

/** Все отрезки по порядку: [[минуты, нижний, верхний, название], …]. */
export const unroll = plan => plan.flatMap(([times, parts]) => Array.from({ length: times }, () => parts).flat());

/** Главная работа: отрезок с самой высокой нагрузкой, при равной самый длинный. */
export const mainPart = plan => unroll(plan).sort((a, b) => b[2] - a[2] || b[0] - a[0])[0];

export const level = high => high <= 76 ? 'low' : high <= 89 ? 'mid' : 'top';
