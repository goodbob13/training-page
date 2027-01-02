// Разряды в пауэрлифтинге: карточка в «Прогрессе» и экран с нормами. Расчёт в js/ranks.js.
import { CHILD } from '../domain.js';
import { EVENTS, ranksFor, resultOf } from '../ranks.js';
import { button, header, kg, more, num, plural } from '../ui.js';

// [коротко, родительный падеж, расшифровка]
const NAMES = {
  msmk: ['МСМК', 'МСМК', 'мастер спорта международного класса'], ms: ['МС', 'МС', 'мастер спорта'], kms: ['КМС', 'КМС', 'кандидат в мастера спорта'],
  r1: ['I разряд', 'I разряда', ''], r2: ['II разряд', 'II разряда', ''], r3: ['III разряд', 'III разряда', ''],
  y1: ['I юношеский', 'I юношеского', ''], y2: ['II юношеский', 'II юношеского', ''], y3: ['III юношеский', 'III юношеского', ''],
};
const EVENT = { total: 'Троеборье', bench: 'Жим лёжа' };
const nb = text => text.replaceAll(' ', '\u00a0');
const short = ({ id }) => nb(NAMES[id][0]), of = ({ id }) => nb(NAMES[id][1]);
const open = top => top === Infinity;
/** «до 83 кг» или «свыше 120 кг». */
const classText = (classes, top) => open(top) ? `свыше ${kg(classes.at(-2))}` : `до ${kg(top)}`;
const classShort = (classes, top) => open(top) ? `${classes.at(-2)}+` : String(top);
const remains = value => `${value === 1 ? 'остался' : 'осталось'} ${kg(value)}`;
const WHAT = { squat: 'присед', bench: 'жим лёжа', deadlift: 'становую тягу' }; // введи что
const list = lifts => lifts.map(x => WHAT[x]).join(', ').replace(/, ([^,]+)$/, ' и $1');

/** Полоска от взятой нормы до следующей. */
const track = ({ rank, next, share }) => next ? `<div class="to-rank"><div class="progress"><i style="width:${(Math.min(Math.max(share, 0.02), 1) * 100).toFixed(1)}%"></i></div>
    <div><span>${rank ? `${short(rank)}, ${kg(rank.norm)}` : '0'}</span><span>${short(next)}, ${kg(next.norm)}</span></div></div>` : '';
/** Главная строка: «До КМС осталось 12 кг». */
const headline = ({ rank, next, left }) => next ? `До ${of(next)} ${remains(left)}` : `Норма ${of(rank)} есть`;

// ---------- Карточка в «Прогрессе» ----------
/** Видна тем, кого разряды касаются: человек сам назвал или проверил присед, жим или тягу либо идёт по программе пауэрлифтинга. */
export function rankCard(coach) {
  const total = resultOf(coach, 'total'), known = total.lifts.some(x => x.value), lifter = coach.currentSport === 'pl';
  if (!known && !lifter || coach.athlete?.age < CHILD) return '';
  const card = (title, html) => `<div class="note rank"><h3>${title}</h3>${html}<div>${button('go', 'ranks', 'Разряды и нормы')}</div></div>`;
  if (!coach.athlete) return card('Какой у тебя разряд?', '<p>Расскажи, сколько весишь, и я сравню твои максимумы с нормами пауэрлифтинга.</p>');
  const whole = ranksFor(coach, 'total'), bench = ranksFor(coach, 'bench'), ask = `Введи ${list(whole.missing)}, и я посчитаю разряд по троеборью.`;
  const shown = whole.value ? whole : bench.value && bench.norms.length ? bench : null;
  if (!shown) return card('Какой у тебя разряд?', `<p>${ask}</p>`);
  const what = shown === whole ? `В сумме троеборья ${kg(shown.value)}` : `Жим лёжа ${kg(shown.value)}`;
  return card(headline(shown), `${track(shown)}<p>${what}, категория ${classText(shown.classes, shown.top)}.${shown === whole ? '' : ` ${ask}`}</p>`);
}

// ---------- Экран ----------
/** Шапка: где человек сейчас и сколько осталось. Если считать не из чего, что для этого нужно. */
function summary(ranks, event) {
  const { lifts, missing, value, norms, next, left, own, top, classes } = ranks;
  if (!value) {
    return `<p>${event === 'total' ? 'Разряд дают за сумму приседа, жима лёжа и становой тяги.' : 'За один жим лёжа тоже дают разряд, нормы у него свои.'} Введи ${list(missing)}, и я посчитаю, сколько тебе осталось.</p>
      <div>${button('go', 'maxes', 'Ввести максимумы', { cls: 'main' })}</div>`;
  }
  const sum = event === 'total' ? `${lifts.map(x => `${{ squat: 'Присед', bench: 'жим', deadlift: 'тяга' }[x.lift]} ${num(x.value)}`).join(' + ')} = ${kg(value)}` : `Твой жим лёжа: ${kg(value)}`;
  if (!norms.length) return `<p>${sum}.</p>`;
  const each = Math.ceil(left / 3 * 2) / 2;
  return `<h2 class="big">${headline(ranks)}</h2>${top === own ? '' : `<p>Если выступать в категории ${classText(classes, top)}.</p>`}${track(ranks)}
    <p>${sum}${event === 'total' && next ? `. ${left > 1.5 ? `Осталось прибавить примерно по ${kg(each)} в каждом движении` : 'Осталось совсем чуть-чуть'}` : ''}.</p>
    ${next ? '' : `<p>${ranks.rank.id === 'msmk' ? 'Это высшая норма, дальше только рекорды.' : 'Это высшая норма в этой дисциплине и категории.'}</p>`}
    <div>${button('go', 'maxes', 'Изменить максимумы', { cls: 'plain' })}</div>`;
}

/** Лесенка норм сверху вниз: взятые отмечены, следующая в рамке. */
function ladder({ norms, value, next, age }) {
  return `<ol class="norms">${norms.map(x => {
    const done = value >= x.norm, early = age < x.from ? `присваивают с ${plural(x.from, 'года', 'лет', 'лет')}` : '';
    const about = [NAMES[x.id][2], early].filter(Boolean).join(', ');
    const state = !value ? '' : done ? '<small class="up">норма есть</small>' : `<small>ещё ${kg(x.norm - value)}</small>`;
    return `<li class="${[value && done && 'done', x === next && 'next'].filter(Boolean).join(' ')}"><i aria-hidden="true"></i><span><b>${short(x)}</b>${about ? `<small>${about}</small>` : ''}</span><span><b>${kg(x.norm)}</b>${state}</span></li>`;
  }).join('')}</ol>`;
}

const FPR = 'https://fpr-info.ru/ru/standards', TABLES = 'https://www.powerliftingfed.spb.ru/standards';
const how = `<section class="band soft"><div class="in"><h2>Как получить разряд</h2>
    <p>Здесь видно, дотягиваешь ли ты до нормы по своим максимумам. Сам разряд дают только за результат на официальных соревнованиях, при судьях.</p>
    <ul><li><b>II, III и юношеские:</b> подойдут любые официальные соревнования, в том числе местные.</li><li><b>I разряд:</b> региональные соревнования или выше.</li>
      <li><b>КМС:</b> межрегиональные или выше, с 14 лет.</li><li><b>МС:</b> всероссийские, с 16 лет. <b>МСМК:</b> международные, с 17 лет.</li></ul>
    <div>${more('Чем помост отличается от зала', `<ul><li>На каждое движение даётся три попытки, в зачёт идёт лучшая.</li><li>Присед нужен ниже параллели, в жиме штангу останавливают на груди и ждут команды судьи, в тяге выпрямляются до конца.</li>
      <li>Вес на штанге меняется шагом 2,5 кг, поэтому планируй результат с небольшим запасом.</li><li>Тяга идёт последней, на уставшие ноги и спину. Сумма на помосте часто чуть меньше, чем сумма максимумов из зала.</li></ul>`)}
    ${more('Откуда эти нормы', `<p>Это российские нормы для классического пауэрлифтинга, то есть без специальных костюмов и жимовых маек. Они утверждены приказом Минспорта № 299 от 9 апреля 2026 года.</p>
      <p>Таблицы: <a href="${FPR}">Федерация пауэрлифтинга России</a> и <a href="${TABLES}">федерация Санкт-Петербурга</a>. У других федераций, например WRPF и СПР, нормы свои.</p>`)}</div></div></section>`;

export const ranks = {
  tab: 'progress',

  render({ app, params }) {
    const { coach } = app, event = params.event in EVENTS ? params.event : 'total';
    const found = ranksFor(coach, event, params.top === 'open' ? Infinity : +params.top), page = (top, main = '') => `${header(`${app.backButton()}<h1 tabindex="-1">Разряды</h1>${top}`)}<main>${main}${how}</main>`;
    if (!coach.athlete) return page(`<p>Нормы зависят от пола и веса тела. Расскажи о себе, и я покажу твою категорию.</p><div>${button('go', 'profile', 'Заполнить анкету', { cls: 'main' })}</div>`);
    if (!found) return page(`<p>До ${CHILD} лет не проверяй, сколько поднимешь один раз. Сейчас важнее научиться делать движения чисто, а разряды подождут.</p>`);
    const { classes, own, top, norms, age } = found, { weight } = coach.athlete;
    return page(`<div class="pair" role="group" aria-label="Дисциплина">${Object.keys(EVENTS).map(x => button('event', x, EVENT[x], { pressed: x === event })).join('')}</div>${summary(found, event)}`,
      `<section class="band"><div class="in"><h2>Категория ${classText(classes, top)}</h2>
        <p>${top === own ? `Твоя категория: ты весишь ${kg(weight)}.` : `Категория не твоя: ты весишь ${kg(weight)}.`}</p>
        ${norms.length ? ladder(found) : `<p class="note">В этой категории разряды за один жим лёжа не присваивают. Нормы есть в троеборье.</p>`}
        ${norms.length && age >= 18 ? '<p class="mut">Ниже есть ещё три юношеских разряда, их я показываю до 18 лет.</p>' : ''}
        <div class="facet"><h3>Другая категория, кг</h3><div class="row cats" role="group" aria-label="Весовая категория">${classes.map(x => button('top', open(x) ? 'open' : x, `${classShort(classes, x)}${x === own ? '<small>твоя</small>' : ''}`, { pressed: x === top })).join('')}</div></div></div></section>`);
  },

  actions: {
    event: ({ app, params }, event) => { params.event = event; app.render(); },
    top: ({ app, params }, top) => { params.top = top; app.render(); },
  },
};
