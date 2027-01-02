// «Что-то беспокоит»: отметить место, увидеть мягкие замены на сегодня и понять, когда пора к врачу.
import { exerciseOf, exercises } from '../base.js';
import { body } from '../body.js';
import { MILD, PAIN, placesText } from '../care.js';
import { PLACES, SHARE, ZONES } from '../joints.js';
import { thumb } from '../shapes.js';
import { button, days, esc, header, linkify, lower, more, plural } from '../ui.js';

const shelf = { get: id => exercises.get(id), named: exerciseOf };
// Кусок рисунка тела из data/body.json: сторона, окно и где болит
const SPOTS = { knee: ['front', '20 262 112 112', 76, 322, 17, 17], shoulder: ['front', '96 52 112 112', 160, 110, 20, 20], back: ['back', '54 138 112 112', 110, 194, 22, 20] };
const spot = zone => {
  const [side, box, x, y, a, b] = SPOTS[zone];
  return body.sides ? `<svg viewBox="${box}" aria-hidden="true">${body.sides[side].base}<g class="sore"><ellipse cx="${x}" cy="${y}" rx="${a * 1.7}" ry="${b * 1.7}"/><ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}"/></g></svg>` : '';
};

const FEEL = [[MILD, 'Неприятно, но терпимо', 'Тянет или ноет, двигаться не мешает'], [PAIN, 'Болит', 'Сильно, резко, отекло или мешает двигаться']];
// Когда нужен врач. Списки по страницам NHS о боли в колене, плече и спине
const DOCTOR = {
  knee: ['колено сильно болит, отекло или изменило форму', 'на ногу не встать или колено не сгибается', 'колено заклинивает или подкашивается', 'оно горячее и красное, а тебя знобит'],
  shoulder: ['боль сильная и появилась внезапно либо после падения', 'рукой не пошевелить, плечо отекло или изменило форму', 'рука немеет или не проходят мурашки', 'плечо горячее на ощупь, а тебя знобит'],
  back: ['боль сильная, началась внезапно или быстро растёт', 'тебя знобит или ты плохо себя чувствуешь', 'спина болит сильнее ночью, при кашле или чихании', 'боль в верхней части спины, между лопатками'],
};
const AMBULANCE = {
  shoulder: 'боль в плече или руке идёт вместе с давлением в груди, одышкой или холодным потом',
  back: 'немеют или слабеют обе ноги, пропала чувствительность в паху, трудно сходить в туалет или не получается удержаться, болит грудь, спина заболела после аварии или падения',
};
const SOURCES = {
  all: [['Упражнения с терпимой болью не хуже упражнений совсем без боли. Врачи в таких опытах разрешали до 5 из 10. Здесь порог ниже, потому что рядом нет врача.', 'Smith, 2017', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5739826/'],
    ['Бросать тренировки не нужно: сила держится, если упражнений меньше, а вес остаётся серьёзным. Поэтому меняется только то, что задевает больное место.', 'Spiering, 2021', 'https://pubmed.ncbi.nlm.nih.gov/33629972'],
    ['Так делают и сами пауэрлифтеры: в опросе 104 спортсменов 8 из 10 с травмой меняли тренировки, чаще всего убирали часть веса, подходов или упражнений.', 'Strömbäck, 2018', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5954586/']],
  knee: [['Нагрузка на колено в 35 упражнениях: приседание до 60 градусов нагружает его почти вдвое меньше полного, низкая ступень меньше выпада.', 'Song, 2023', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10315869/'],
    ['В приседе колену легче в верхней части, а в разгибании ног в нижней.', 'Powers, 2014', 'https://scholar.usuhs.edu/en/publications/patellofemoral-joint-stress-during-weight-bearing-and-non-weight-/'],
    ['Когда идти к врачу с коленом.', 'NHS', 'https://www.nhs.uk/symptoms/knee-pain/']],
  shoulder: [['В жиме лёжа узкий хват и сведённые лопатки уменьшают нагрузку на плечо. Это расчёт на 10 спортсменах, а не опыт с травмами.', 'Noteboom, 2024', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11224528/'],
    ['На брусьях внизу плечо уходит назад почти до предела.', 'McKenzie, 2022', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9603242/'],
    ['Разведения и протяжка выше уровня плеча чаще встречались у тех, у кого плечо защемляет.', 'Kolber, 2014', 'https://pubmed.ncbi.nlm.nih.gov/24077379/'],
    ['Когда идти к врачу с плечом.', 'NHS', 'https://www.nhs.uk/symptoms/shoulder-pain']],
  back: [['Тяга с наклоном нагружает поясницу в полтора раза сильнее, чем тяга к перекладине лёжа или на блоке.', 'Fenwick, 2009', 'https://pubmed.ncbi.nlm.nih.gov/19197209/'],
    ['В приседе на ящик нагрузка на позвоночник меньше, чем в обычном.', 'Swinton, 2012', 'https://research.bond.edu.au/en/publications/a-biomechanical-comparison-of-the-traditional-squat-powerlifting-/'],
    ['Тяги не враг спине: программы с ними уменьшали боль, но лучше подходили тем, у кого она слабая.', 'обзор, 2021', 'https://pubmed.ncbi.nlm.nih.gov/33626500/'],
    ['Когда идти к врачу со спиной.', 'NHS', 'https://www.nhs.uk/conditions/Back-pain']],
};

const list = items => `<ul>${items.map(x => `<li>${x}</li>`).join('')}</ul>`;
/** Кому обратиться и когда. */
function doctor(zones, athlete) {
  const urgent = zones.filter(zone => AMBULANCE[zone]);
  return `${athlete?.age < 18 ? '<p><b>Скажи родителям и тренеру,</b> что болит: одному с этим разбираться не нужно.</p>' : ''}
    ${zones.map(zone => `${zones.length > 1 ? `<h3>${ZONES[zone].name}</h3>` : ''}<p>К врачу как можно скорее, если:</p>${list(DOCTOR[zone])}`).join('')}
    ${urgent.length ? `<div class="note warn"><p><b>Сразу звони 103 или 112,</b> если ${urgent.map(zone => AMBULANCE[zone]).join('; либо ')}.</p></div>` : ''}
    <p>${zones.includes('shoulder') && zones.length === 1 ? 'Не стало легче за 2 недели? Тоже иди к врачу.' : 'Не проходит за 2–3 недели? Тоже иди к врачу.'}</p>`;
}
const sources = zones => more('На чём это основано', `<ul>${[...SOURCES.all, ...zones.flatMap(zone => SOURCES[zone])].map(([text, name, url]) => `<li>${esc(text)} ${linkify(`[${name}](${url})`)}</li>`).join('')}</ul>
  <p>Где точных замеров нет, нагрузку на сустав мы оценили сами по движению. Это подсказка для тренировок, а не лечение и не диагноз.</p>`);

const loadText = `вес меньше на ${Math.round((1 - SHARE) * 100)}%`;
/** Карточка одной замены. */
function swapCard({ index, item, x, options }, pick) {
  const off = pick === null, now = off ? null : options[pick];
  const title = off ? esc(item.name) : now.share ? `${esc(item.name)}, ${loadText}` : esc(now.name);
  return `<div class="swap${off ? ' off' : ''}"><div class="t">${thumb(off ? x : now.x)}<div><small>${off ? 'Остаётся как в плане' : now.share ? 'То же упражнение, но легче' : `Вместо: ${esc(lower(item.name))}`}</small><h3>${title}</h3><p>${off ? 'Если станет неприятнее, сразу остановись.' : now.why}</p></div></div>
    <div class="row">${off ? button('keep', index, 'Всё-таки заменить') : `${options.length > 1 ? button('next', index, `Другое <span class="mut">(${pick + 1} из ${options.length})</span>`) : ''}${button('keep', index, 'Как в плане')}`}</div></div>`;
}

/** Движения в комплексах: что поменяем сами, а что человек меняет по подсказке. */
function circuitNote(found, pain) {
  if (!found.length) return '';
  const self = found.some(x => !x.swap), line = ({ x, to, swap, why, tip }) => pain ? '' : swap ? ` Поставлю вместо него: ${esc(lower(to.name))}. ${why}` : to ? ` Лучше ${esc(lower(to.name))}, столько же раз или минут.` : ` ${tip}`;
  return `<div class="note"><h3>В комплексе</h3>${pain ? '<p>Пропусти эти движения:</p>' : self ? '<p>Где написано «лучше», поменяй движение сам.</p>' : ''}<ul>${found.map(one => `<li><b>${esc(one.x.name)}.</b>${line(one)}</li>`).join('')}</ul></div>`;
}
/** Проверку максимума не заменяем: план подождёт. */
const testNote = tests => tests.length ? `<div class="note warn"><p><b>Сегодня проверка максимума, и она нагружает больное место.</b> Отложи её: план подождёт, сколько нужно. Пройдёт, вернёшься к этому дню.</p></div>` : '';

export const care = {
  tab: 'today',
  sports: ({ app }) => [app.coach.currentSport].filter(Boolean),
  ready: () => Promise.all([exercises.load(), body.load()]),

  open({ app, params }) {
    const { record } = app.coach.care;
    Object.assign(params, { zones: [...record?.zones ?? []], feel: record?.feel ?? null, until: record?.until ?? false, picks: {} });
  },

  render({ app, params }) {
    const { coach } = app, { zones, feel } = params;
    if (!coach.current) return app.redirect('today');
    return `${header(`${app.backButton()}<div><h1 tabindex="-1">Что беспокоит?</h1><p>Отметь место. Сменю только то, что его нагружает, остальная программа останется прежней.</p></div>
        <div class="spots" role="group" aria-label="Место">${PLACES.map(zone => button('zone', zone, `${spot(zone)}<b>${ZONES[zone].name}</b>`, { pressed: zones.includes(zone), cls: 'spot' })).join('')}</div>`)}
      <main>${!zones.length ? '<section class="band"><div class="in"><p class="mut">Беспокоит что-то другое? Пропусти упражнение, в котором неприятно, а если болит, покажись врачу.</p></div></section>'
    : `<section class="band"><div class="in"><h2>Как ощущается?</h2><div class="answers feel">${FEEL.map(([key, name, about]) => button('feel', key, `<b>${name}</b><small>${about}</small>`, { pressed: feel === key })).join('')}</div></div></section>
      ${feel === PAIN ? painView(coach, params) : feel === MILD ? mildView(coach, params) : ''}`}</main>`;
  },

  actions: {
    zone: ({ app, params }, zone) => { params.zones = PLACES.filter(x => (x === zone) !== params.zones.includes(x)); params.picks = {}; app.render(); },
    feel: ({ app, params }, feel) => { params.feel = feel; app.render(); },
    next: ({ app, params }, i) => { params.picks[i] = pickFree(app.coach, params, +i, pickOf(params, i) + 1); app.render(); },
    keep: ({ app, params }, i) => { params.picks[i] = pickOf(params, i) === null ? pickFree(app.coach, params, +i, 0) : null; app.render(); },
    until: ({ app, params }, value) => { params.until = value === 'yes'; app.render(); },
    async save({ app, params }) {
      const { coach } = app, { zones, feel, until } = params, plan = found(coach, params);
      const picks = Object.fromEntries(plan.map(({ index, options }) => [index, pickOf(params, index) === null ? null : options[pickOf(params, index)] ?? null]));
      const today = plan.filter(({ index, test }) => !test && (feel === PAIN || picks[index])).length + (feel === PAIN ? 0 : coach.care.circuits(zones, shelf).filter(x => x.swap).length);
      coach.care.start({ zones, feel, until, picks }, shelf);
      await app.open('today');
      app.toast(feel === PAIN ? today ? 'Убрал из сегодняшнего плана то, что нагружает больное место' : 'Запомнил. Береги себя' : today ? `Готово, изменил ${plural(today, 'упражнение', 'упражнения', 'упражнений')}` : 'Запомнил. Сегодня план без изменений');
    },
    finish: async ({ app }) => { app.coach.care.finish(); await app.open('today'); app.toast('Отлично! План снова прежний'); },
  },
};

const pickOf = ({ picks }, i) => picks[i] === undefined ? 0 : picks[i];
/** Следующий вариант по кругу, которого ещё нет в других карточках. */
function pickFree(coach, params, i, from) {
  const plan = found(coach, params), { options } = plan.find(x => x.index === i);
  const taken = new Set(plan.filter(x => x.index !== i && x.options.length && pickOf(params, x.index) !== null).map(x => x.options[pickOf(params, x.index)]).filter(x => !x.share).map(x => x.id));
  return options.map((_, n) => (from + n) % options.length).find(n => options[n].share || !taken.has(options[n].id)) ?? null;
}
const found = (coach, { zones }) => coach.care.plan(zones, shelf);

function mildView(coach, params) {
  const { zones, until } = params, plan = found(coach, params), ready = plan.filter(x => x.options.length), tests = plan.filter(x => x.test), rest = plan.filter(x => !x.options.length && !x.test), circuits = coach.care.circuits(zones, shelf);
  const count = ready.filter(x => pickOf(params, x.index) !== null).length + circuits.filter(x => x.swap).length, what = placesText(zones);
  const empty = !plan.length && !circuits.length;
  return `<section class="band soft"><div class="in"><h2>${empty ? 'Сегодня менять нечего' : tests.length && !ready.length && !rest.length && !circuits.length ? 'Сегодня лучше подождать' : 'Сегодня сделаем мягче'}</h2>
      ${empty ? `<p>В этой тренировке нет упражнений, которые заметно нагружают ${what}.</p>` : ''}
      ${testNote(tests)}
      ${ready.length ? `<div class="swaps">${ready.map(x => swapCard(x, pickOf(params, x.index))).join('')}</div>` : ''}
      ${rest.length ? `<div class="note"><p>Без подходящей замены: ${[...new Set(rest.map(x => esc(lower(x.item.name))))].join(', ')}. Делай медленно и неглубоко, а если неприятно, пропусти.</p></div>` : ''}
      ${circuitNote(circuits)}
      <div class="facet"><h3>Надолго?</h3><div class="pair" role="group" aria-label="На сколько">${button('until', 'no', 'Только сегодня', { pressed: !until })}${button('until', 'yes', 'Пока не пройдёт', { pressed: until })}</div>
        <p class="mut">${until ? 'Такие же замены поставлю и в следующих тренировках. Пройдёт, нажмёшь «Прошло», и план станет прежним.' : 'Перед следующей тренировкой спрошу, как дела.'}</p></div>
      ${button('save', '', count ? `Поменять ${plural(count, 'упражнение', 'упражнения', 'упражнений')}` : 'Запомнить', { cls: 'go' })}
      ${ready.some(x => x.item.pct && pickOf(params, x.index) !== null) ? '<p class="mut">Пока вместо главного упражнения стоит замена, его максимум не растёт и не падает.</p>' : ''}</div></section>
    <section class="band"><div class="in"><h2>Как понять, что всё в порядке</h2><p>Оцени ощущения от 0 до 10, где 0 это ничего, а 10 это самая сильная боль.</p>
      <div class="scale"><div class="ok"><b>0–2</b><span>Можно продолжать</span></div><div class="mid"><b>3–4</b><span>Сбавь вес или закончи упражнение</span></div><div class="bad"><b>5+</b><span>Закончи тренировку</span></div></div>
      <p>Проверь себя и на следующее утро: если стало хуже, чем до тренировки, в следующий раз делай меньше.</p></div></section>
    <section class="band soft"><div class="in"><div><h2>Когда к врачу</h2></div>${doctor(zones, coach.athlete)}${sources(zones)}</div></section>`;
}

// Заголовки о враче в обёртке: праздничные рисунки рядом с ними не нужны, decor.js такие пропускает
function painView(coach, params) {
  const { zones } = params, all = found(coach, params), tests = all.filter(x => x.test), plan = all.filter(x => !x.test), circuits = coach.care.circuits(zones, shelf), { items } = coach.current.day;
  const sore = new Set(all.map(x => x.item.name)), whole = items.every(x => sore.has(x.name));
  return `<section class="band soft"><div class="in"><div><h2>Лучше показаться врачу</h2></div><p>Через боль не тренируйся: я не вижу, что случилось, и замена упражнения тут не поможет.</p>${doctor(zones, coach.athlete)}</div></section>
    <section class="band"><div class="in"><div><h2>Что с тренировкой</h2></div>
      ${testNote(tests)}
      ${plan.length || whole ? `<p>${whole ? 'Сегодня все упражнения нагружают больное место. Лучше отдохни.' : 'Эти упражнения сегодня уберу:'}</p>${whole ? '' : `<ul class="list out">${plan.map(({ item, x }) => `<li>${thumb(x)}<b>${esc(item.name)}</b></li>`).join('')}</ul>`}` : circuits.length || tests.length ? '' : '<p>Упражнений, которые сильно нагружают это место, сегодня нет.</p>'}
      ${circuitNote(circuits, true)}
      ${whole ? '' : '<p>Остальное делай, только если в нём не болит совсем. Не уверен? Отдохни сегодня.</p>'}
      ${whole ? '' : button('save', '', plan.length ? `Убрать ${plural(plan.length, 'упражнение', 'упражнения', 'упражнений')} на сегодня` : 'Понятно', { cls: 'go' })}
      ${button('rest', '', whole ? 'Пропустить этот день' : 'Пропустить весь день', { cls: whole ? 'go' : 'wide' })}
      ${sources(zones)}</div></section>`;
}

care.actions.rest = async ({ app, params }) => {
  const { coach } = app;
  if (!await app.ask('Пропустить этот день?', 'План перейдёт к следующему дню. Перед ним я спрошу, как ты себя чувствуешь.', 'Пропустить', 'Оставить')) return;
  coach.care.start({ zones: params.zones, feel: PAIN }, shelf);
  const summary = coach.skipDay();
  if (summary.weekClosed === null) { await app.open('today'); app.toast('День пропущен. Поправляйся'); } else await app.open('summary', { summary });
};

// ---------- На экране «Сегодня» ----------
/** План дня с советами под мягкими заменами. */
export const advised = ({ care }, day) => exercises.items.length ? care.advise(day, shelf) : day;
/** Неброская кнопка рядом с разминкой. Пока что-то отмечено, вместо неё стоит плашка. */
export const careButton = ({ care: { record } }) => record ? '' : button('care', '', 'Что-то беспокоит');

/** Плашка: что бережём сейчас или вопрос, как дела, если тренировка уже другая. */
export function careBand(coach) {
  const { record, active, days: n, long } = coach.care;
  if (!record) return '';
  const { zones, feel } = record, what = placesText(zones), late = long ? `<p>Это длится уже ${days(n)}. Пора показаться врачу.</p>` : '';
  const wait = active && exercises.items.length && coach.care.plan(zones, shelf).some(x => x.test) ? '<p><b>Проверку максимума отложи:</b> план подождёт, пока не пройдёт.</p>' : '';
  const html = !active ? `<h3>Как ${zones.length > 1 ? 'себя чувствуют' : 'сейчас'} ${placesText(zones, 'who')}?</h3><p>В прошлый раз ${feel === PAIN ? 'болело' : 'было неприятно'}. ${feel === PAIN ? 'Если ещё болит, сегодня это место не нагружай.' : 'Сейчас план обычный, без мягких замен.'}</p>${late}
      <div class="row">${button('careOver', '', 'Прошло', { cls: 'main' })}${button('care', '', 'Ещё беспокоит')}</div>`
    : `<h3>${feel === PAIN ? `Сегодня без нагрузки на ${what}` : `Бережём ${what}`}</h3><p>${feel === PAIN ? 'Остальное делай, только если не болит совсем.' : 'Держи ощущения не выше 2 из 10. Стало хуже, остановись.'}</p>${wait}${late}
      <div class="row">${button('careOver', '', 'Прошло')}${button('care', '', feel === PAIN ? 'Когда к врачу' : 'Изменить')}</div>`;
  return `<div class="note care">${html}</div>`;
}
