// План дня простыми словами: «2 подхода по 10 раз», «полторы минуты», «штанга и блины 5 + 2,5 кг с каждой стороны».
import { BAR, isTimed, targetReps, usesMax, workingWeight } from './domain.js';
import { esc, kg, num, platesFor, plural, sideText } from './ui.js';

const EACH = { ногу: 'каждой ногой', руку: 'каждой рукой', сторону: 'на каждую сторону' };
const SUPERSET = /^Суперсет/;
// Для этих снарядов вес подбирать не нужно: работает своё тело
const BODY = /^(ничего|перекладина|брусья|кольца|диван|крепк|упоры|полотенце|ступень|стена|лавка|скамья, тумба|скамья для|наклонная скамья$)/;
const NOTES = { 'свой вес': 'Без веса, только своё тело', 'до жжения': 'Лёгкий. Делай, пока в мышцах не начнёт жечь', 'лёгкий, без жжения': 'Лёгкий, без жжения в мышцах', тяжёлые: 'Тяжёлый, но чтобы спина оставалась ровной' };

export const TERMS = {
  set: ['Подход', '<p>Несколько повторений подряд без отдыха. «2 подхода по 10 раз» значит: сделал 10 раз, отдохнул, сделал ещё 10.</p>'],
  rir: ['Запас сил', `<div class="dots">${'<i></i>'.repeat(10)}</div><div class="dots">${'<i class="no"></i>'.repeat(3)} эти три оставь в запасе</div>
    <p>Сколько повторений ты ещё смог бы сделать, когда остановился. Запас 3: сделал 10, а мог бы 13. Так безопаснее, а мышцы всё равно растут.</p>`],
  side: ['Блины с каждой стороны', '<p>Столько надеть с каждого края штанги. Сама штанга (гриф) весит 20 кг. Например, 20 + 5 + 5 + 2,5 + 2,5 = 35 кг.</p>'],
};
/** Слово, по нажатию на которое открывается объяснение. */
const term = (key, text) => `<button type="button" class="term" data-do="term" data-v="${key}">${text}</button>`;

const times = n => plural(n, 'раз', 'раза', 'раз');
const last = range => +range.split('–').at(-1);
const upper = text => text[0].toUpperCase() + text.slice(1);

/** Повторы словами: «10–12 на ногу» это «10–12 раз каждой ногой». many: подходов несколько, «по 1 разу». */
export function repsText(reps, many = false) {
  const count = range => `${range}\u00a0${range === '1' && many ? 'разу' : times(last(range)).split('\u00a0')[1]}`;
  const [, body, side] = /^(.*?)(?: на (ногу|руку|сторону))?$/.exec(reps), each = side ? ` ${EACH[side]}` : '';
  const unit = /^([\d–]+) (с|секунд|м)$/.exec(body);
  if (unit) return `${unit[1]}\u00a0${unit[2] === 'м' ? 'метров' : 'секунд'}${each}`;
  if (/^\d+\+$/.test(body)) return `${count(body.slice(0, -1))} или больше${each}`;
  if (/^[\d–]+ и [\d–]+$/.test(body)) { const [a, b] = body.split(' и '); return `${count(a)}, потом ${count(b)}${each}`; }
  const split = /^(\d+) \((\d+) по (\d+)\)$/.exec(body);
  if (split) return `${count(split[1])}, частями: ${split[2]}\u00a0×\u00a0${split[3]}`;
  return /^[\d–]+$/.test(body) ? count(body) + (side === 'сторону' ? ' в каждую сторону' : each) : `${body} повторов${each}`;
}

/** Отдых словами. */
export function restText(seconds) {
  if (seconds < 60) return `${seconds}\u00a0секунд`;
  const known = { 75: 'чуть больше минуты', 90: 'полторы минуты' }[seconds];
  if (known) return known;
  if (seconds % 60 === 30) return `${num(seconds / 60)}\u00a0минуты`;
  const minutes = plural(Math.floor(seconds / 60), 'минута', 'минуты', 'минут');
  return seconds % 60 ? `${minutes} ${seconds % 60}\u00a0секунд` : minutes;
}

/** Что повесить на штангу: «5 и 2,5 кг». */
export const platesWords = (weight, step) => sideText(platesFor(weight, step)).replace(/×/g, ' по ').replace(/ \+ (?=[^+]*$)/, ' и ').replace(/ \+ /g, ', ');

/** Вес штанги целой фразой. */
export function barText(weight, step) {
  if (weight < BAR) return `${kg(weight)}. Обычная штанга весит 20\u00a0кг, это легче: возьми лёгкую штангу или гантели`;
  if (weight === BAR) return `${kg(BAR)}: одна штанга, без блинов`;
  return `${kg(weight)}: штанга и блины ${platesWords(weight, step)}\u00a0кг ${term('side', 'с каждой стороны')}`;
}

/** Упражнение без веса на штанге и в руках. card: карточка из базы, по ней видно, какой нужен снаряд. */
const ownBody = (item, card) => card ? BODY.test(card.gear) && !/с весом/.test(item.name) : !item.loaded;

/** Сколько делать: «2 подхода по 10 раз». */
export function setsWords(item, maxes) {
  if (item.kind === 'max_reps') return `1 ${term('set', 'подход')}, сколько сможешь чисто`;
  const sets = plural(item.sets, 'подход', 'подхода', 'подходов').split('\u00a0'), target = targetReps(item, maxes);
  const many = item.sets > 1, reps = esc(repsText(target ? String(target) : item.reps, many)).replace(/–/g, '–\u2060'); // «10–12» не рвём по строкам
  if (item.kind === 'heavy' || (item.kind === 'test' && !item.pct)) return `Дойди до тяжёлого ${term('set', 'подхода')} на ${reps}`;
  return `${sets[0]}\u00a0${term('set', sets[1])}${many ? ' по' : ','} ${reps}`;
}

/** С каким весом или усилием: [подпись, текст]. coach помнит прошлые веса, maxes это максимумы на сегодня. */
export function loadWords(item, { maxes, step, coach, card, final = true }) {
  const weight = workingWeight(item, item.sets, maxes, step), body = ownBody(item, card), left = item.rir === null ? '' : times(item.rir);
  const check = item.kind === 'test' && final ? '. Это проверка: запомни, сколько раз вышло' : '';
  if (item.kind === 'max_reps') return ['Усилие', 'Это проверка: считай только чистые повторы и запомни, сколько вышло'];
  if (item.kind === 'reps_pct') return ['Усилие', targetReps(item, maxes) ? 'Без веса. Число посчитано от твоего максимума' : `Остановись, когда ${term('rir', 'остаётся сил на 2 раза')}`];
  if (item.kind === 'heavy' || (item.kind === 'test' && !weight)) return ['Вес', `Прибавляй понемногу от подхода к подходу. В самом тяжёлом должно ${term('rir', `остаться сил ещё на ${left}`)}${check}`];
  if (weight) return ['Вес', (item.kind === 'ramp' ? `Каждый подход тяжелее: от ${num(workingWeight(item, 1, maxes, step))} до ${kg(weight)}` : barText(weight, step)) + check];
  if (usesMax(item)) return ['Вес', 'Введи свой максимум, и я посчитаю вес'];
  if (item.kind === 'ramp') return ['Вес', `Каждый подход чуть тяжелее. В последнем должно ${term('rir', `остаться сил ещё на ${left}`)}`];
  const name = body ? 'Усилие' : 'Вес', own = coach?.accessoryWeight(item);
  if (item.rir === null) return [name, NOTES[item.note] ?? (item.note ? esc(upper(item.note)) : 'Без веса, только своё тело')];
  if (isTimed(item)) return [name, body ? 'Остановись чуть раньше, чем устанешь совсем' : 'Подбери такой, чтобы хватило сил до конца и ещё немного осталось'];
  if (body) return [name, item.rir ? `Остановись, когда ${term('rir', `остаётся сил на ${left}`)}` : 'Делай, пока получается чисто'];
  const end = item.rir ? `в конце должно ${term('rir', `остаться сил ещё на ${left}`)}` : 'в конце сил не должно остаться даже на один чистый повтор';
  return [name, own ? `Сегодня возьми ${kg(own)}: ${end}` : `Подбери сам: ${end}`];
}

/** Второе упражнение пары, которую делают без долгого отдыха, или null. */
function partner(items, i, home) {
  const item = items[i], letter = item.group?.[0];
  if (!letter || !(home || SUPERSET.test(item.tech))) return null;
  const pair = items.filter(x => x.group?.[0] === letter);
  return pair.length === 2 ? { other: pair[item === pair[0] ? 1 : 0], first: item === pair[0] } : null;
}

/** Отдых после подхода с учётом пар. */
export function restWords(items, i, home) {
  const item = items[i], pair = partner(items, i, home), name = pair && `«${esc(pair.other.name)}»`;
  if (!pair) return upper(restText(item.rest));
  if (pair.first) return home ? `${upper(restText(item.rest))}, и сразу ${name}` : `Без отдыха, сразу ${name}`;
  return `${upper(restText(item.rest))}, потом снова ${name}`;
}

/** Совет к упражнению без шкалы RPE. */
export const tipWords = tip => upper(tip.replace(/RPE ([\d–]+)/g, 'усилие $1 из 10'));

/** Приём, если он есть. Пару уже объясняет строка «Отдых». */
export const techWords = (items, i, home) => partner(items, i, home) ? '' : items[i].tech;
