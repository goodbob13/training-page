// Кирпичики экранов: слова, числа, штанга с блинами, таблица дня, поля.
import { BAR, STRENGTH, isTimed, repRange, usesMax, workingWeight } from './domain.js';
import { DERIVED, ESTIMATED, TESTED, PLANNED, CALIBRATED } from './coach.js';

// ---------- Слова ----------
export const SPORT = { bb: ['Бодибилдинг', '51 программа'], pl: ['Пауэрлифтинг', '72 программы'], cf: ['Кроссфит', '17 программ'] };
export const LEVEL = { beginner: 'Начинающий, до года', intermediate: 'Средний, 1–5 лет', advanced: 'Продвинутый, от 5 лет' };
export const LEVEL_SHORT = { beginner: 'начинающий', intermediate: 'средний', advanced: 'продвинутый' };
export const FOCUS = {
  pl: { general: 'Общая сила', squat: 'Присед', bench: 'Жим лёжа', deadlift: 'Становая тяга' },
  bb: { general: 'Всё тело', chest: 'Грудь', back: 'Спина', shoulders: 'Плечи', arms: 'Руки', legs: 'Ноги', glutes: 'Ягодицы' },
  cf: { base: 'База', general: 'Общая форма', fatloss: 'Снижение жира', strength: 'Сила', engine: 'Выносливость',
    gymnastics: 'Гимнастика', body: 'Крепкое тело', competition: 'Соревнования' },
};
export const LIFT = {
  squat: 'Присед', bench: 'Жим лёжа', deadlift: 'Становая тяга', ohp: 'Жим стоя', front_squat: 'Фронтальный присед',
  clean: 'Взятие на грудь', snatch: 'Рывок', pullup: 'Подтягивания', row: 'Гребля 2 км', run: 'Бег 5 км',
};
export const OF_LIFT = {
  squat: 'приседа', bench: 'жима лёжа', deadlift: 'становой', ohp: 'жима стоя', front_squat: 'фронтального приседа',
  clean: 'взятия', snatch: 'рывка',
};
export const SOURCE = {
  [ESTIMATED]: 'прикидка по анкете', [DERIVED]: 'прикидка по соседнему движению', [TESTED]: 'проверен на тренировке',
  [PLANNED]: 'пересчитан по плану', [CALIBRATED]: 'уточнён по подходу', entered: 'введён тобой', sample: 'пример',
};

export const esc = text => String(text).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const num = value => String(+(+value).toFixed(2)).replace('.', ',');
export const kg = value => `${num(value)}\u00a0кг`;
export const half = value => Math.round(value * 2) / 2;
export const pct = value => num(+(value * 100).toFixed(1));
export const lower = text => text[0].toLowerCase() + text.slice(1);

/** 5, «день», «дня», «дней» → «5 дней». */
export function plural(n, one, few, many) {
  const tail = n % 100;
  return `${n}\u00a0${tail > 10 && tail < 15 ? many : tail % 10 === 1 ? one : tail % 10 > 1 && tail % 10 < 5 ? few : many}`;
}
export const days = n => plural(n, 'день', 'дня', 'дней');
export const weeks = n => plural(n, 'неделя', 'недели', 'недель');

export function clock(seconds) {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function maxText(lift, value) {
  if (lift === 'pullup') return plural(Math.round(value), 'повтор', 'повтора', 'повторов');
  return lift === 'row' || lift === 'run' ? clock(value) : kg(half(value));
}

export const reserveText = rir => rir === 0 ? 'до отказа' : `запас ${rir}`;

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
export const sportButtons = (action, active) => `<div class="three" role="group" aria-label="Направление">${
  Object.entries(SPORT).map(([key, [name, count]]) => button(action, key, `${name}<small>${count}</small>`, { pressed: key === active })).join('')}</div>`;
export const face = festive => `<img class="face" src="img/blin-blinych${festive ? '-novogodniy' : ''}.svg" width="132" height="132" alt="">`;

export function header(html, { festive } = {}) {
  return `<header class="band">${festive ? GARLAND : ''}<div class="in">${html}</div></header>`;
}
const GARLAND = (() => {
  const colors = ['#ff5a67', '#ffc400', '#2fcf7f', '#fff'];
  let wire = 'M0 4', lamps = '';
  for (let i = 0; i < 28; i++) {
    wire += ` q30 14 60 0`;
    lamps += `<circle cx="${i * 60 + 30}" cy="14" r="4.5" fill="${colors[i % 4]}"/>`;
  }
  return `<div class="garland" aria-hidden="true"><svg viewBox="0 0 1680 20"><path d="${wire}" fill="none" stroke="#ffffff80" stroke-width="1.5"/>${lamps}</svg></div>`;
})();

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

/** «25 + 10 на сторону», «пустой гриф» или «легче грифа 20 кг». */
export function platesText(weight, step) {
  if (weight < BAR) return 'легче грифа 20 кг: возьми лёгкий гриф или гантели';
  return weight === BAR ? 'пустой гриф 20 кг' : `гриф 20 кг и ${sideText(platesFor(weight, step))} на сторону`;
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
  if (weight < BAR) return '<small>легче грифа 20 кг</small>';
  if (weight === BAR) return '<small>пустой гриф</small>';
  const plates = platesFor(weight, step);
  let x = 8, rects = '';
  for (const [, height, thick, color] of plates) {
    rects += `<rect x="${x.toFixed(1)}" y="${(20 - height / 11.5).toFixed(1)}" width="${(thick / 3).toFixed(1)}" height="${(height / 5.75).toFixed(1)}" rx="1.5" fill="${color}" stroke="#7f8da3" stroke-width=".7"/>`;
    x += thick / 3 + 1;
  }
  const width = Math.ceil(x + 9);
  return `<span class="ps"><svg viewBox="0 0 ${width} 40" height="34" aria-hidden="true"><rect x="0" y="18.5" width="${width}" height="3" fill="#9aa7ba"/>`
    + `<rect x="5" y="13" width="2.5" height="14" fill="#9aa7ba"/>${rects}</svg><small>${sideText(plates)} на сторону</small></span>`;
}

/** Самые тяжёлые подходы со штангой, по одному на упражнение: [{item, weight}]. */
export function heaviest(items, maxes, step) {
  const top = new Map();
  for (const item of items) if (usesMax(item) && maxes[item.base] && !(top.get(item.name)?.pct >= item.pct)) top.set(item.name, item);
  return [...top.values()].slice(0, 8).map(item => ({ item, weight: workingWeight(item, item.sets, maxes, step) }));
}

/** Вес, штанга и кнопки движений в синей шапке. */
export function barPanel(lifts, chosen, step, caption, put) {
  if (!lifts.length) return '';
  const { item, weight } = lifts[Math.min(chosen, lifts.length - 1)];
  return `<div class="load"><span class="big">${kg(weight)}</span><span>${esc(item.name)}, ${item.sets} × ${esc(item.reps)}${caption}</span></div>`
    + barbell(weight, step, put)
    + (lifts.length > 1 ? `<div class="chips" data-keep="lifts" role="group" aria-label="Что повесить на штангу">${
      lifts.map((x, i) => button('lift', i, `${esc(x.item.name)}, ${num(x.weight)}`, { pressed: x.item === item })).join('')}</div>` : '');
}

// ---------- План дня ----------
/** Подставляет вес и темп: {clean*55} → «65 кг», {row+6} → «2:06 на 500 м». */
export function fill(text, maxes, step) {
  return esc(text)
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

function row(item, previous, first, maxes, step) {
  if (item.metcon) {
    return `<tr><td colspan="4" class="mc"><b>Комплекс${item.metcon.label ? `. ${esc(item.metcon.label)}` : ''}</b>`
      + `${metconHtml(item.metcon, maxes, step)}${item.tip ? `<small>${esc(item.tip)}</small>` : ''}</td></tr>`;
  }
  const reps = esc(item.reps), weight = workingWeight(item, item.sets, maxes, step);
  let sets = `${item.sets} × ${reps}`, load;
  if (item.kind === 'reps_pct') {
    sets = `${item.sets} × ${maxes.pullup ? Math.max(1, Math.round(maxes.pullup * item.pct)) : reps}`;
    load = `${pct(item.pct)}% от максимума подтягиваний`;
  } else if (item.kind === 'max_reps') {
    [sets, load] = ['1 × максимум', 'тест, только чистые повторы'];
  } else if (item.kind === 'heavy' || (item.kind === 'test' && !item.pct)) {
    sets = `до тяжёлого на ${reps}`;
    load = `${item.kind === 'test' ? 'тест, ' : ''}запас ${item.rir ?? 0}`;
  } else if (weight) {
    const share = `${pct(item.pct)}% от ${OF_LIFT[item.base]}`;
    load = item.kind === 'ramp'
      ? `<span class="kg">${num(workingWeight(item, 1, maxes, step))} → ${kg(weight)}</span><small>вес растёт, в последнем подходе ${share}</small>`
      : `<span class="kg">${kg(weight)}</span><small>${share}${item.kind === 'test' ? ', проверка' : item.note ? `, ${esc(item.note)}` : ''}</small>`;
    load += miniBar(weight, step);
  } else if (usesMax(item)) {
    load = `${pct(item.pct)}% от ${OF_LIFT[item.base]}`;
  } else {
    load = item.rir === null ? esc(item.note) : item.kind === 'ramp' ? `вес растёт, ${reserveText(item.rir)}` : reserveText(item.rir);
  }
  const tip = previous?.name === item.name || !item.tip ? '' : `<small>${esc(item.tip)}</small>`;
  const tech = item.tech ? `<small><b>${first ? esc(item.tech) : 'Приём тот же, что выше.'}</b></small>` : '';
  return `<tr><td>${item.group ? `<b class="g">${esc(item.group)}</b> ` : ''}${esc(item.name)}${tip}${tech}</td><td data-l="Подходы">${sets}</td>`
    + `<td class="w" data-l="Нагрузка">${load}</td><td data-l="Отдых">${item.rest} с</td></tr>`;
}

export function dayTable(day, maxes, step) {
  if (!day.items.length) return '<p>Без тренировки: сон, прогулка, вода.</p>';
  const rows = day.items.map((item, i) => row(item, day.items[i - 1], day.items.find(x => x.tech === item.tech) === item, maxes, step));
  return (day.warmup ? `<p>Разминка: ${esc(day.warmup)}.</p>` : '')
    + `<table class="stack"><thead><tr><th>Упражнение</th><th>Подходы × повторы</th><th>Вес или запас</th><th>Отдых</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
}

export const weekButtons = (count, active) => `<div class="row" role="group" aria-label="Недели">${
  Array.from({ length: count }, (_, i) => button('week', i, i + 1, { pressed: i === active })).join('')}</div>`;

/** Повторы на кнопках под подходом: {main, less}. main пишется одним нажатием, less на случай неудачи. */
export function repChoices(item, target) {
  let [low, high] = repRange(item);
  if (target) low = high = target;
  if (isTimed(item) || !low || (['test', 'heavy'].includes(item.kind) && !item.pct)) return { main: [], less: [] };
  const range = (from, to) => Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i);
  if (item.reps.includes('+')) return { main: range(low, low + 8), less: range(Math.max(0, low - 3), low) };
  if (low === high) return { main: [low], less: range(Math.max(0, low - 4), low) };
  const stride = Math.max(1, Math.ceil((high - low) / 4)), main = [];
  for (let n = low; n < high; n += stride) main.push(n);
  return { main: [...main, high], less: low > 1 ? [Math.max(1, low - 2)] : [] };
}
export const isStrength = lift => STRENGTH.includes(lift);
