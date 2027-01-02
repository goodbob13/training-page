// Кирпичики экранов: слова, числа, штанга с блинами, таблица дня, поля.
import { BAR, REP_LIFTS, STRENGTH, isTimed, targetReps, usesMax, workingWeight } from './domain.js';
import { canSwap } from './swap.js';
import { DERIVED, ESTIMATED, TESTED, PLANNED, CALIBRATED } from './coach.js';
import { DIRECTIONS } from './directions.js';
import { plural } from './words.js';

export { plural };

// ---------- Слова ----------
export const SPORT = { bb: ['Бодибилдинг', '58 программ'], up: ['Только верх', '27 программ', 'тренировки верха'],
  pl: ['Пауэрлифтинг', '79 программ'], cf: ['Кроссфит', '20 программ'],
  hm: ['Дома', 'снаряды или свой вес', 'домашние тренировки'] };
/** Кто из героев стоит за направлением. */
const PORTRAIT = { bb: 'bodibilder', up: 'brusya', pl: 'paver', cf: 'krossfit', hm: 'turnik' };
export const LEVEL = { beginner: 'Начинающий, до года', intermediate: 'Средний, 1–5 лет', advanced: 'Продвинутый, от 5 лет' };
export const LEVEL_SHORT = { beginner: 'начинающий', intermediate: 'средний', advanced: 'продвинутый' };
export const FOCUS = {
  pl: { general: 'Общая сила', squat: 'Присед', bench: 'Жим лёжа', deadlift: 'Становая тяга' },
  bb: { general: 'Всё тело', chest: 'Грудь', back: 'Спина', shoulders: 'Плечи', arms: 'Руки', legs: 'Ноги', glutes: 'Ягодицы' },
  up: { general: 'Весь верх', vshape: 'Широкие плечи и спина', chestarms: 'Грудь и руки', strength: 'Сила' },
  cf: { base: 'Основы', general: 'Общая форма', fatloss: 'Снижение жира', strength: 'Сила', engine: 'Выносливость',
    gymnastics: 'Турник и кольца', body: 'Крепкое тело', competition: 'Соревнования' },
  hm: { relief: 'Рельеф', strength: 'Сила', endurance: 'Выносливость' },
};
export const LIFT = {
  squat: 'Присед', bench: 'Жим лёжа', deadlift: 'Становая тяга', ohp: 'Жим стоя', front_squat: 'Фронтальный присед',
  clean: 'Взятие на грудь', snatch: 'Рывок', pushup: 'Отжимания', pullup: 'Подтягивания', dip: 'Отжимания на брусьях', row: 'Гребля 2 км', run: 'Бег 5 км',
};
const OF_REPS = { pushup: 'отжиманий', pullup: 'подтягиваний', dip: 'отжиманий на брусьях' };
export const OF_LIFT = {
  squat: 'максимума в приседе', bench: 'максимума в жиме лёжа', deadlift: 'максимума в становой', ohp: 'максимума в жиме стоя',
  front_squat: 'максимума во фронтальном приседе', clean: 'максимума во взятии', snatch: 'максимума в рывке',
};
export const SOURCE = {
  [ESTIMATED]: 'это моя оценка по анкете', [DERIVED]: 'это моя оценка по похожему упражнению', [TESTED]: 'проверено на тренировке',
  [PLANNED]: 'пересчитано после прошлой недели', [CALIBRATED]: 'уточнено по твоему подходу', entered: 'это твоя цифра', sample: 'это пример',
};

export const esc = text => String(text).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const num = value => String(+(+value).toFixed(2)).replace('.', ',');
export const kg = value => `${num(value)}\u00a0кг`;
export const half = value => Math.round(value * 2) / 2;
export const pct = value => num(+(value * 100).toFixed(1));
export const lower = text => text[0].toLowerCase() + text.slice(1);

export const days = n => plural(n, 'день', 'дня', 'дней');
export const dayName = ({ week, day }) => `Неделя ${week + 1}, день ${day + 1}`;
export const date = at => new Date(at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
export const weeks = n => plural(n, 'неделя', 'недели', 'недель');
/** «22 минуты», «45–60 минут»: слово согласуем с последним числом. */
export const minutes = (...range) => { const word = plural(range.at(-1), 'минута', 'минуты', 'минут').split('\u00a0')[1]; return `${range.join('–')}\u00a0${word}`; };

export function clock(seconds) {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function maxText(lift, value) {
  if (isReps(lift)) return plural(Math.round(value), 'повтор', 'повтора', 'повторов');
  return lift === 'row' || lift === 'run' ? clock(value) : kg(half(value));
}

/** Отдых в таблице: «45 сек», «1,5 мин». */
const restText = rest => rest < 60 || rest % 30 ? `${rest}\u00a0сек` : `${num(rest / 60)}\u00a0мин`;
export const reserveText = rir => rir === 0 ? 'до отказа' : `запас ${plural(rir, 'повтор', 'повтора', 'повторов')}`;

/** Число из поля: «82,5» и «82.5» одинаковы. NaN, если не число. */
export const read = text => /^\s*\d+([.,]\d+)?\s*$/.test(text) ? parseFloat(text.replace(',', '.')) : NaN;

export function readTime(text) {
  const match = /^\s*(\d{1,2})[:.,\s](\d{2})\s*$/.exec(text);
  return match && +match[2] < 60 ? match[1] * 60 + +match[2] : NaN;
}

const link = text => esc(text).replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2">$1</a>');
/** Абзац или список из текста с пунктами «• » и ссылками [слова](адрес). */
export function prose(text) {
  if (!text.includes('\n') && !text.startsWith('• ')) return `<p>${link(text)}</p>`;
  return `<ul>${text.split('\n').map(x => `<li>${link(x.replace(/^• /, ''))}</li>`).join('')}</ul>`;
}
export const linkify = link;

// ---------- Кнопки ----------
/** Кнопка с действием. pressed: true или false делает её переключателем. */
export function button(action, value, html, { pressed, cls = '' } = {}) {
  return `<button type="button" data-do="${action}" data-v="${esc(value ?? '')}"${cls ? ` class="${cls}"` : ''}`
    + `${pressed === undefined ? '' : ` aria-pressed="${!!pressed}"`}>${html}</button>`;
}
/** Уровни рядом, в каждом стаж. */
export const levelButtons = active => `<div class="three" role="group" aria-label="Опыт тренировок">${Object.entries(LEVEL).map(([key, text]) => {
  const [name, years] = text.split(', ');
  return button('level', key, `${name}<small>${years}</small>`, { pressed: key === active });
}).join('')}</div>`;
export const sexButtons = active => `<div class="pair" role="group" aria-label="Пол">${button('sex', 'male', 'Мужчина', { pressed: active === 'male' })}${button('sex', 'female', 'Женщина', { pressed: active === 'female' })}</div>`;
/** Ряд переключателей. Если выбирать не из чего, ряда нет: лишние кнопки только мешают. choices: [[ключ, подпись], …]. */
export function facet(title, action, choices, active, any) {
  if (choices.length < 2) return '';
  const all = any ? [['', any], ...choices] : choices;
  return `<div class="facet"><h3>${title}</h3><div class="row" role="group" aria-label="${title}">${
    all.map(([key, name]) => button(action, key, name, { pressed: String(key) === String(active ?? '') })).join('')}</div></div>`;
}
export const more = (title, html) => `<details class="more" data-open="${esc(title)}"><summary>${title}</summary><div class="inside">${html}</div></details>`;
export const picture = (name, cls = '') => `<img${cls && ` class="${cls}"`} src="img/art/${name}.svg" alt="">`;
export const portrait = sport => `<span class="portrait ${sport}">${picture(PORTRAIT[sport])}</span>`;
export const sportButtons = (action, active) => `<div class="sports" role="group" aria-label="Направление">${
  Object.entries(SPORT).map(([key, [name, count]]) => button(action, key, `${picture(PORTRAIT[key])}<b>${name}</b><small>${count}</small>`, { pressed: key === active, cls: `tile ${key}` })).join('')}</div>`;
// ---------- Два дня в неделю: чего ждать ----------
/** [метка в списке, заголовок, пояснение] или null. level: уровень человека, если он известен и выше уровня программы, верим ему. */
export function paceOf(p, level) {
  if (p.dpw !== 2) return null;
  const rank = Math.max(...[p.level, level].map(x => Object.keys(LEVEL).indexOf(x)));
  if (rank === 2) {
    return ['Поддержание или медленный рост', 'Два дня: поддержание или медленный рост',
      'Когда за плечами больше пяти лет тренировок, двух дней в неделю обычно хватает, чтобы сохранить форму или прибавлять понемногу. Хочешь максимум, выбирай программу на 3–5 дней.'];
  }
  if (!rank) return null;
  return p.traits.includes('short') ? ['Короткие тренировки, мало подходов', 'Короткие тренировки, мало подходов',
    'Расти можно и на двух днях. Эта программа нарочно короткая: только главное. Прибавлять будешь спокойнее, чем в насыщенных программах на два дня.']
    : ['Плотные тренировки', 'Тренировки плотнее обычных',
      `Расти можно и на двух днях. Но вся работа недели помещается в две тренировки, поэтому они насыщенные: ${minutes(...p.minutes)} без лишних пауз. Старайся не пропускать: один пропуск это половина недели.`];
}
/** Заметная плашка на странице программы и в совете. */
export function paceNote(p, level) {
  const pace = paceOf(p, level);
  return pace ? `<div class="note pace" role="note"><h3>${pace[1]}</h3><p>${pace[2]}</p></div>` : '';
}
/** Программа в списке: название, цель и сколько раз в неделю. more: строки внизу карточки. */
export const programCard = (action, p, author, more = '') => button(action, p.key, `<span><b>${esc(p.title)}</b><small>${esc(p.goal)}</small><small>${weeks(p.weekCount)}${author ? `. ${esc(author)}` : ''}</small>${paceOf(p) ? `<small class="pace-tag">${paceOf(p)[0]}</small>` : ''}${more}</span>`
  + `<span class="dd"><strong>${p.dpw}</strong>${days(p.dpw).split('\u00a0')[1]}<br>в неделю</span>`, { cls: 'prog' });
export const sportAbout = sport => `<p class="mut">${DIRECTIONS[sport].short}</p>`; // кратко о направлении под кнопками
export const face = festive => `<img class="face" src="img/blin-blinych-${festive ? 'novogodniy' : 'lico'}.svg" width="132" height="132" alt="">`;

/** Шапка экрана. Новогодние украшения добавляет decor.js, уже после отрисовки. */
export const header = html => `<header class="band"><div class="in">${html}</div></header>`;
/** Экран-вопрос: одна шапка на всю высоту. */
export const ask = html => header(html).replace('class="band"', 'class="band ask"');

/** Подсказка тем, кто ответил, что только начинает: где прочитать про технику и питание. Её можно скрыть. */
export const baseTip = ({ novice, state, diet }) => !novice || state.prefs.tip === false ? '' : `<div class="note tip"><h3>Загляни в «Базу»${diet.shown ? ' и «Питание»' : ''}</h3><p>Там ты найдёшь полезную информацию: как правильно делать упражнения и как питаться, чтобы видеть результат.</p>
    <div class="row">${button('base', 'exercises', 'Техника упражнений')}${button('base', 'food', 'Питание')}</div><div>${button('hideTip', '', 'Скрыть подсказку', { cls: 'plain' })}</div></div>`;
export const tipBand = coach => { const tip = baseTip(coach); return tip && `<section class="band"><div class="in">${tip}</div></section>`; };

/** Переключатель «Объяснять подробно»: план словами и с картинками или таблицей. Действие explain общее для всех экранов. */
export const explainSwitch = ({ explain }) => `<button type="button" class="switch" role="switch" aria-checked="${!!explain}" data-do="explain"><span><b>Объяснять подробно</b><small>${
  explain ? 'План словами и с картинками' : 'Сейчас план коротко, таблицей'}</small></span><i></i></button>`;

// ---------- Штанга ----------
// [кг, высота, толщина, цвет]
const PLATES = [[25, 214, 28, '#e02536'], [20, 214, 24, '#0a1f44'], [15, 186, 22, '#ffc400'], [10, 156, 20, '#17a05a'],
  [5, 118, 16, '#fff'], [2.5, 96, 12, '#e02536'], [1.25, 80, 9, '#b9c3d0'], [1, 72, 8, '#17a05a'], [0.5, 62, 7, '#fff'], [0.25, 54, 6, '#b9c3d0']];

/** Блины на одну сторону. При шаге 1 кг и меньше берём микроблины вместо 1,25. */
export function platesFor(weight, step) {
  const suits = size => step <= 1 ? size !== 1.25 && size >= step / 2 : size >= 1.25;
  const result = [];
  let rest = (weight - BAR) / 2;
  for (const plate of PLATES) if (suits(plate[0])) while (rest >= plate[0] - 1e-6) { rest -= plate[0]; result.push(plate); }
  return result;
}

export function sideText(plates) {
  const count = new Map();
  for (const [size] of plates) count.set(size, (count.get(size) ?? 0) + 1);
  return [...count].map(([size, n]) => (n > 1 ? `${n}×` : '') + num(size)).join(' + ');
}

/** Что надеть на штангу, одной фразой. */
export function platesText(weight, step) {
  if (weight < BAR) return 'легче обычной штанги, она весит 20 кг: возьми лёгкую штангу или гантели';
  return weight === BAR ? 'штанга без блинов, 20 кг' : `штанга 20 кг и блины ${sideText(platesFor(weight, step))} кг с каждой стороны`;
}

/** Большая штанга. put: блины въезжают на гриф. */
export function barbell(weight, step, put = true) {
  const plates = platesFor(Math.max(BAR, weight), step);
  const scale = Math.min(1, 185 / plates.reduce((sum, p) => sum + p[2] + 2, 1));
  let left = '', right = '', x = 233;
  for (const [, height, thick, color] of plates) {
    const width = thick * scale;
    x -= width + 2;
    const plate = at => `<rect x="${at}" y="${114 - height / 2}" width="${width}" height="${height}" rx="${Math.min(5, width / 3)}" fill="${color}" stroke="#ffffff59"/>`
      + `<rect x="${at + 3 * scale}" y="${120 - height / 2}" width="${3 * scale}" height="${height - 12}" fill="#fff" opacity=".35"/>`;
    left += plate(x);
    right += plate(1000 - x - width);
  }
  return `<svg class="bar${put ? ' put' : ''}" viewBox="0 0 1000 230" role="img" aria-label="Штанга ${num(weight)} кг. ${esc(platesText(weight, step))}">`
    + '<rect x="20" y="108" width="960" height="12" rx="5" fill="#cfd8e4"/><rect x="20" y="100" width="215" height="28" rx="4" fill="#eef2f7"/>'
    + '<rect x="765" y="100" width="215" height="28" rx="4" fill="#eef2f7"/><rect x="235" y="84" width="14" height="60" rx="3" fill="#fff"/>'
    + `<rect x="751" y="84" width="14" height="60" rx="3" fill="#fff"/><g style="--dx:-70px">${left}</g><g style="--dx:70px">${right}</g></svg>`;
}

/** Маленькая половина штанги для таблицы. */
function miniBar(weight, step) {
  if (weight < BAR) return '<small>легче обычной штанги</small>';
  if (weight === BAR) return '<small>штанга без блинов</small>';
  const plates = platesFor(weight, step);
  let x = 8, rects = '';
  for (const [, height, thick, color] of plates) {
    rects += `<rect x="${x.toFixed(1)}" y="${(20 - height / 11.5).toFixed(1)}" width="${(thick / 3).toFixed(1)}" height="${(height / 5.75).toFixed(1)}" rx="1.5" fill="${color}" stroke="#7f8da3" stroke-width=".7"/>`;
    x += thick / 3 + 1;
  }
  const width = Math.ceil(x + 9);
  return `<span class="ps"><svg viewBox="0 0 ${width} 40" height="34" aria-hidden="true"><rect x="0" y="18.5" width="${width}" height="3" fill="#9aa7ba"/>`
    + `<rect x="5" y="13" width="2.5" height="14" fill="#9aa7ba"/>${rects}</svg><small>${sideText(plates)} с каждой стороны</small></span>`;
}

/** Самые тяжёлые подходы со штангой, по одному на упражнение: [{item, weight}]. */
export function heaviest(items, maxes, step) {
  const top = new Map();
  for (const item of items) if (!item.skip && usesMax(item) && maxes[item.base] && !(top.get(item.name)?.pct >= item.pct)) top.set(item.name, item);
  return [...top.values()].slice(0, 8).map(item => ({ item, weight: workingWeight(item, item.sets, maxes, step) }));
}

/** Вес, штанга и кнопки движений. */
export function barPanel(lifts, chosen, step, caption, put) {
  if (!lifts.length) return '';
  const { item, weight } = lifts[Math.min(chosen, lifts.length - 1)];
  return `<div class="load"><span class="big">${kg(weight)}</span><span>${esc(item.name)}, ${item.sets} × ${esc(item.reps)}${caption}</span></div>`
    + barbell(weight, step, put)
    + (lifts.length > 1 ? `<div class="chips" data-keep="lifts" role="group" aria-label="Что повесить на штангу">${
      lifts.map((x, i) => button('lift', i, `${esc(x.item.name)}, ${num(x.weight)}`, { pressed: x.item === item })).join('')}</div>` : '');
}

// ---------- План дня ----------
/** Кнопка «Разминка» перед планом дня. Разминку под этот день собирает экран warmup. */
export const warmupButton = (program, week, day, text = 'Разминка') => program.weeks[week].days[day].items.length
  ? `<div>${button('warmup', `${program.key}/${week}/${day}`, text)}</div>` : '';

/** Подставляет вес и темп: {clean*55} → «65 кг», {row+6} → «2:06 на 500 м». {@Название} становится кнопкой с техникой. */
export function fill(text, maxes, step) {
  return esc(text)
    .replace(/\{@([^}]+)\}/g, (_, name) => button('exercise', name, name, { cls: 'plain name' }))
    .replace(/\{(\w+)\*(\d+)\}/g, (_, lift, value) => maxes[lift]
      ? `<span class="n">${kg(workingWeight({ base: lift, pct: value / 100 }, 1, maxes, step))}</span>` : `${value}% от ${OF_LIFT[lift]}`)
    .replace(/\{(row|run)([+-]\d+)\}/g, (_, lift, shift) => {
      const [parts, unit, distance] = lift === 'row' ? [4, '500 м', '2 км'] : [5, '1 км', '5 км'];
      return maxes[lift] ? `<span class="n">${clock(maxes[lift] / parts + +shift)} на ${unit}</span>` : `темп ${distance}${+shift ? ` ${shift} с` : ''}`;
    });
}

export function metconHtml(metcon, maxes, step) {
  return (metcon.scheme ? `<p>${fill(metcon.scheme, maxes, step)}</p>` : '')
    + `<ul>${metcon.work.map(w => `<li>${fill(w, maxes, step)}</li>`).join('')}</ul>`;
}

/** Кнопка «Заменить» и напоминание, что стояло в программе. Только в сегодняшнем плане. */
export function swapLine(item, i, coach) {
  if (!coach || !(item.swapped || canSwap(coach.choices(i)))) return '';
  const was = !item.swapped || item.metcon ? '' : item.skip ? 'Сегодня пропускаем' : item.swapped === item.name ? 'Сегодня легче обычного' : `Вместо: ${esc(lower(item.swapped))}`;
  return `<div class="change">${was ? `<small>${was}</small>` : ''}${button('swap', i, item.metcon ? 'Заменить движение' : item.swapped ? 'Изменить' : 'Заменить', { cls: 'plain' })}</div>`;
}

function row(item, i, previous, first, maxes, step, coach, pictureOf) {
  if (item.metcon) {
    return `<tr><td colspan="4" class="mc"><b>Комплекс${item.metcon.label ? `. ${esc(item.metcon.label)}` : ''}</b>`
      + `${metconHtml(item.metcon, maxes, step)}${item.tip ? `<small>${esc(item.tip)}</small>` : ''}${swapLine(item, i, coach)}</td></tr>`;
  }
  const reps = esc(item.reps), weight = workingWeight(item, item.sets, maxes, step);
  let sets = `${item.sets} × ${reps}`, load;
  if (item.kind === 'reps_pct') {
    const target = targetReps(item, maxes);
    if (target) sets = `${item.sets} × ${target}`;
    load = `${pct(item.pct)}% от максимума ${OF_REPS[item.base]}`;
    if (!target && item.harder) load = `${reserveText(2)}<small>Введи максимум, и я посчитаю повторы точнее</small>`;
  } else if (item.kind === 'max_reps') {
    [sets, load] = ['1 подход, сколько сможешь', 'проверка, считай только чистые повторы'];
  } else if (item.kind === 'heavy' || (item.kind === 'test' && !item.pct)) {
    sets = `до тяжёлого подхода на ${reps}`;
    load = `${item.kind === 'test' ? 'проверка, ' : ''}${reserveText(item.rir ?? 0)}`;
  } else if (weight) {
    const share = `${pct(item.pct)}% от ${OF_LIFT[item.base]}`;
    load = item.kind === 'ramp'
      ? `<span class="kg">${num(workingWeight(item, 1, maxes, step))} → ${kg(weight)}</span><small>вес растёт, в последнем подходе ${share}</small>`
      : `<span class="kg">${kg(weight)}</span><small>${share}${item.kind === 'test' ? ', проверка' : item.note ? `, ${esc(item.note)}` : ''}</small>`;
    load += miniBar(weight, step);
  } else if (usesMax(item)) {
    load = `${pct(item.pct)}% от ${OF_LIFT[item.base]}`;
  } else {
    load = item.rir === null ? esc(item.note) : item.kind === 'ramp' ? `вес растёт, ${reserveText(item.rir)}` : isTimed(item) && item.rir > 0 ? 'не до предела' : reserveText(item.rir);
    const usual = coach?.accessoryWeight(item), aim = coach?.aim(item);
    if (usual) load = `<span class="kg">${kg(usual)}</span><small>${load}</small>`;
    if (aim) load += aimText(item, aim);
  }
  const tip = previous?.name === item.name || !item.tip ? '' : `<small>${esc(item.tip)}</small>`;
  const tech = item.tech ? `<small><b>${first ? esc(item.tech) : 'Приём тот же, что выше.'}</b></small>` : '';
  const about = `${item.group ? `<b class="g">${esc(item.group)}</b> ` : ''}${button('exercise', item.name, esc(item.name), { cls: 'plain name' })}${tip}${tech}${swapLine(item, i, coach)}`;
  if (item.skip) return `<tr class="skip"><td>${pictureOf ? `<div class="who">${pictureOf(item)}<div>${about}</div></div>` : about}</td><td colspan="3">не делаем</td></tr>`;
  return `<tr><td>${pictureOf ? `<div class="who">${pictureOf(item)}<div>${about}</div></div>` : about}</td><td class="s" data-l="Подходы">${sets}</td>`
    + `<td class="w" data-l="Нагрузка">${load}</td><td data-l="Отдых">${restText(item.rest)}</td></tr>`;
}

/** Чего добиваться сегодня в домашнем упражнении и когда пора его усложнить. */
export function aimText(item, { reps, harder }) {
  if (harder) return `<small class="aim">${reps ? `В прошлый раз вышел верх. Теперь труднее, начни с ${reps}` : 'Стало легко? Сделай труднее'}. ${esc(item.harder)}</small>`;
  return reps ? `<small class="aim">Цель сегодня: ${reps} или больше</small>` : '';
}

/** Расшифровка таблиц этих дней: только то, что в них действительно есть. */
export function tableHelp(days) {
  const lifts = days.flatMap(day => day.items).filter(x => !x.metcon), has = check => lifts.some(check);
  if (!lifts.length) return '';
  const lines = [
    '<b>3 × 10</b> это 3 подхода по 10 повторов. Подход это повторы подряд, без отдыха.',
    has(x => usesMax(x) && x.kind !== 'reps_pct') && '<b>75% от максимума</b> это три четверти веса, который ты можешь поднять один раз.',
    has(x => x.rir > 0 && !isTimed(x)) && '<b>Запас 2 повтора</b>: остановись, когда сил хватило бы ещё на 2 повтора.',
    has(x => x.rir === 0) && '<b>До отказа</b>: пока получается сделать ещё один повтор без ошибок.',
    has(x => x.kind === 'ramp') && '<b>Вес растёт</b>: каждый следующий подход чуть тяжелее.',
    has(x => /^[A-ZА-Я]\d/.test(x.group ?? '')) && '<b>А1 и А2</b> это пара: делай эти упражнения по очереди.',
  ].filter(Boolean);
  return more('Как читать таблицу', `<ul>${lines.map(x => `<li>${x}</li>`).join('')}</ul>`);
}

/** coach и pictureOf нужны для сегодняшнего дня: тренер помнит прошлые веса и повторы, а картинка показывает упражнение. */
export function dayTable(day, maxes, step, coach, pictureOf) {
  if (!day.items.length) return '<p>Без тренировки: сон, прогулка, вода.</p>';
  const rows = day.items.map((item, i) => row(item, i, day.items[i - 1], day.items.find(x => x.tech === item.tech) === item, maxes, step, coach, pictureOf));
  return `<table class="stack plan"><thead><tr><th>Упражнение</th><th>Подходы × повторы</th><th>Вес или запас сил</th><th>Отдых</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
}

/** Цикл как штанга: за каждую пройденную неделю блин, остальные ещё пустые. */
export function weekBar(done, total) {
  const COLORS = ['#e02536', '#2f6fce', '#ffc21a', '#1f9d5b'], gap = Math.min(36, 292 / total), width = gap * 0.67;
  const plates = Array.from({ length: total }, (_, i) => {
    const height = 62 - 28 * i / Math.max(total - 1, 1), color = COLORS[i % 4];
    const at = `x="${num(64 + i * gap)}" y="${num(35 - height / 2)}" width="${num(width)}" height="${num(height)}" rx="${num(Math.min(5, width / 4))}"`.replaceAll(',', '.');
    return i < done ? `<rect ${at} fill="${color}" stroke="#0e1826" stroke-width="2"/>` : `<rect ${at} fill="#1b2431" stroke="${i === done ? color : '#5b6c88'}" stroke-width="1.8"${i === done ? '' : ' stroke-dasharray="4 4"'}/>`;
  }).join('');
  return `<figure class="weeks"><figcaption>Пройдено недель: ${done} из ${total}</figcaption><svg viewBox="0 0 364 70" aria-hidden="true"><rect x="0" y="32" width="364" height="6" rx="3" fill="#b9c5d6"/><rect x="38" y="22" width="13" height="26" rx="3" fill="#b9c5d6"/>${plates}</svg></figure>`;
}

export const weekButtons = (count, active) => `<div class="row" role="group" aria-label="Недели">${
  Array.from({ length: count }, (_, i) => button('week', i, i + 1, { pressed: i === active })).join('')}</div>`;

export const isStrength = lift => STRENGTH.includes(lift);
/** Максимум считается в повторах. */
export const isReps = lift => REP_LIFTS.includes(lift);
