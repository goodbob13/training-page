// Справочник по питанию: список подкатегорий, подкатегория, карточка. И личная норма для вкладки «Питание».
import { foods } from '../base.js';
import { ACTIVITY, ADULT, GOALS, GOAL_NOTES, PROOF, TOPICS, shares, tooYoung } from '../food.js';
import { dietByCard } from '../diets.js';
import { dishByCard } from '../dishes.js';
import { plate } from '../menu.js';
import { ALLERGENS, FOODS, PRODUCTS } from '../products.js';
import { button, esc, header, linkify, lower, num } from '../ui.js';
import { ageOf } from './cardio.js';
import { chooseDiet, dietAction } from './eat.js';
import { goalFields, goalText, splitSwitch, splitTable } from './diet.js';

const SAFETY = 'komu-nelzya', START = ['racion-s-nulya', 'tarelka', 'komu-nelzya', 't-grechka'];
export const picture = (name, cls = '') => `<img${cls && ` class="${cls}"`} src="img/food/${name}.svg" alt="" loading="lazy" width="${name.startsWith('s-') ? 340 : 160}" height="${name.startsWith('s-') ? 200 : 140}">`;
/** Название. Длинные составные слова можно перенести в стыке. */
const title = x => esc(x.name).replace(/([Сс]редиземно)(мор)/, '$1&shy;$2');
const plain = art => !art.startsWith('s-'); // одиночный предмет, а не натюрморт
export const proof = x => x.proof ? `<i class="proof ${PROOF[x.proof][1]}">${PROOF[x.proof][0]}</i>` : '';
const list = items => `<div class="cards tiled food">${items.map(foodButton).join('')}</div>`;

export const foodButton = x => button('food', x.id, `<span class="thumb">${picture(x.art)}</span><span><b>${title(x)}</b>${x.proof ? proof(x) : x.dish ? `<small>${x.dish.kcal} ккал, белка ${x.dish.p} г</small>` : ''}</span>`, { cls: 'card' });

/** Белки, жиры и углеводы полоской: доли калорий. */
const macroBar = ([p, f, c]) => `<div class="macros"><div aria-hidden="true"><i class="p" style="flex:${p}"></i><i class="f" style="flex:${f}"></i><i class="c" style="flex:${c}"></i></div>
  <p><span class="p">Белки ${p}%</span><span class="f">Жиры ${f}%</span><span class="c">Углеводы ${c}%</span></p></div>`;

// ---------- Содержимое справочника ----------
export function foodList() {
  return `<div class="cards tiled food topics">${Object.entries(TOPICS).map(([key, [name, note, art]]) =>
    button('topic', key, `<span class="thumb">${picture(art)}</span><span><b>${name}</b><small>${note}</small></span>`, { cls: 'card' })).join('')}</div>
    <h3>С чего начать</h3>${list(START.map(id => foods.get(id)))}
    <p class="note">Это справочник на основе исследований, а не назначение врача. Болеешь, пьёшь лекарства, ждёшь ребёнка или тебе нет 18? Диеты и добавки сначала обсуди с врачом.</p>`;
}

// ---------- Подкатегория ----------
export const foodTopic = {
  tab: 'eat',
  ready: () => foods.load(),

  render({ app, params }) {
    const [name, , art, lead] = TOPICS[params.topic], items = foods.items.filter(x => x.topic === params.topic), groups = [...new Set(items.map(x => x.group))];
    const rated = items.some(x => x.proof), icons = [...new Set(items.map(x => x.art).filter(plain))];
    return `${header(`${app.backButton()}<div class="food-head"><div><h1 tabindex="-1">${name}</h1><p>${lead}</p></div>${picture(art)}</div>`)}<main data-art="${icons.join(' ')}">
      ${groups.map((group, i) => `<section class="band${i % 2 ? ' soft' : ''}"><div class="in">${group ? `<h2>${group}</h2>` : ''}${list(items.filter(x => x.group === group))}
        ${rated && i === groups.length - 1 ? '<p class="mut">Оценка под названием это наше прочтение исследований: сколько их, насколько они большие и сходятся ли выводы.</p>' : ''}</div></section>`).join('')}</main>`;
  },

  actions: { food: ({ app }, id) => app.push('food', { id }) },
};

// ---------- Карточка ----------
export const food = {
  tab: 'eat',
  ready: () => foods.load(),

  render({ app, params }) {
    const x = foods.get(params.id), age = ageOf(app.coach), young = x.adult && age !== null && age < ADULT, strict = young && dietByCard(x.id).map(key => tooYoung(key, age)).find(Boolean);
    const icons = [...new Set(x.parts.flatMap(part => [...part.tone === 'no' ? [] : part.foods ?? [], ...(part.day ?? []).map(meal => [meal.art])].map(([art]) => art)).filter(plain))];
    const [blocks, notes] = [x.parts.filter(part => part.h || !part.note), x.parts.filter(part => part.note)];
    let soft = false;
    const band = html => `<section class="band${(soft = !soft) ? ' soft' : ''}"><div class="in">${html}</div></section>`;
    return `${header(`${app.backButton()}<div><h1 tabindex="-1">${title(x)}</h1><p>${esc(x.lead)}</p></div>`)}<main class="food-card" data-art="${icons.join(' ')}">
      <section class="band"><div class="in">${young ? `<div class="note warn"><p><b>Тебе ещё нет 18.</b> ${x.topic === 'sportpit' ? 'Добавки тебе не нужны: сначала обычная еда, а любую банку обсуди с врачом и родителями.' : strict || 'Диеты с дефицитом калорий сейчас не для тебя: они мешают росту. Почитай для интереса, но не пробуй.'}</p><p>${button('food', SAFETY, 'Почему и что делать вместо этого', { cls: 'plain' })}</p></div>` : ''}
        <div class="show food-top"><div class="stage">${picture(x.art)}</div><div class="side">
          ${proof(x)}${x.facts ? `<dl class="four">${x.facts.map(([value, name]) => `<div><dt>${esc(name)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>` : ''}${x.macros ? macroBar(x.macros) : ''}</div></div></div></section>
      ${!young && dietAction(app.coach.diet, x.id) ? band(dietAction(app.coach.diet, x.id)) : ''}
      ${inDish(app.coach.diet, x.id, band)}
      ${x.per ? band(`<h2>Что внутри, на 100 г</h2>${per100(x.per)}`) : ''}
      ${blocks.map(part => band(block(part))).join('')}
      ${notes.length || (x.adult && !young) ? band(`<h2>Важно</h2>${notes.map(part => `<p class="note">${esc(part.note)}</p>`).join('')}
        ${x.adult && !young && x.id !== SAFETY ? `<p>Это для взрослых и здоровых. ${button('food', SAFETY, 'Кому это не подходит', { cls: 'plain' })}</p>` : ''}`) : ''}
      ${x.see.length ? band(`<h2>Смотри ещё</h2>${list(x.see.map(id => foods.get(id)))}`) : ''}
      ${band(`<p class="mut">Источники: ${x.src.map(([name, url]) => linkify(`[${name}](${url})`)).join(', ')}.</p>`)}</main>`;
  },

  actions: { food: ({ app }, id) => app.push('food', { id }), follow: ({ app }, key) => chooseDiet(app, key) },
};

/** Аллергены рецепта и то, что из него человеку нельзя. */
function inDish(diet, card, band) {
  const dish = dishByCard(card);
  if (!dish) return '';
  const keys = Object.keys(ALLERGENS).filter(key => dish.items.some(x => PRODUCTS[x.food].has.includes(key))), { allergy, removed } = diet;
  const bad = dish.items.filter(x => removed.includes(x.food) || PRODUCTS[x.food].has.some(key => allergy.includes(key))).map(x => x.food), ready = plate(dish, diet.taste);
  const swaps = ready?.swaps.filter(([food]) => bad.includes(food)) ?? [];
  return band(`<h2>Аллергены</h2><p>${keys.length ? `В обычном составе: ${keys.map(key => lower(ALLERGENS[key][0])).join(', ')}.` : 'Частых аллергенов в составе нет.'}</p>
    ${bad.length ? `<div class="note warn"><p><b>Тебе это не подходит: ${bad.map(food => FOODS[food][0]).join(', ')}.</b> Рецепт ниже написан для обычного состава. ${swaps.length ? `Замена: ${swaps.map(([from, to]) => `${FOODS[from][0]} → ${FOODS[to][0]}`).join('; ')}.` : ready ? 'Просто не клади.' : 'Заменить нечем, лучше выбери другое блюдо.'}</p></div>` : ''}<div>${button('go', 'products', 'Мои аллергии и продукты')}</div>`);
}

const items = (tag, cls, list) => `<${tag} class="${cls}">${list.map(text => `<li>${esc(text)}</li>`).join('')}</${tag}>`;

/** Кусочек карточки: заголовок, текст, список, шаги, продукты картинками, таблица или меню дня. */
const block = x => [x.h && `<h2>${esc(x.h)}</h2>`, x.p && `<p>${esc(x.p)}</p>`, x.steps && items('ol', 'steps', x.steps), x.list && items('ul', '', x.list),
  x.foods && `<ul class="plates ${x.tone}">${x.foods.map(([art, text]) => `<li>${picture(art)}<span>${esc(text)}</span></li>`).join('')}</ul>`, x.table && table(x.table), x.day && day(x)].filter(Boolean).join('');

const table = ({ head, rows }) => `<table class="sheet">${head ? `<thead><tr>${head.map(x => `<th scope="col">${esc(x)}</th>`).join('')}</tr></thead>` : ''}
  <tbody>${rows.map(row => `<tr>${row.map((x, i) => i ? `<td>${esc(x)}</td>` : `<th scope="row">${esc(x)}</th>`).join('')}</tr>`).join('')}</tbody></table>`;

const per100 = rows => `<table class="sheet per"><thead><tr><th scope="col">Продукт</th>${['Белки', 'Жиры', 'Углев.', 'Ккал'].map(x => `<th scope="col">${x}</th>`).join('')}</tr></thead>
  <tbody>${rows.map(([name, p, f, c, kcal]) => `<tr><th scope="row">${esc(name)}<span class="macros" aria-hidden="true"><i class="p" style="width:${p}%"></i><i class="f" style="width:${f}%"></i><i class="c" style="width:${c}%"></i></span></th>${[p, f, c, kcal].map(x => `<td>${num(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>
  <p class="mut">Крупы, макароны и бобовые взвешены сухими, мясо и рыба сырыми. Полоска показывает граммы белков, жиров и углеводов.${rows.some(([name]) => name.endsWith('*')) ? ' Звёздочка: примерная цифра, у разных марок она отличается.' : ''}</p>`;

const day = ({ day: meals, total }) => `<ol class="menu">${meals.map(x => `<li>${picture(x.art)}<div><b>${esc(x.meal)}</b><p>${esc(x.text)}</p><small>${x.kcal} ккал, белка ${x.p} г</small></div></li>`).join('')}</ol>
  ${meals.length > 1 ? `<p><b>За день около ${Math.round(total.kcal / 50) * 50} ккал:</b> белков ${total.p} г, жиров ${total.f} г, углеводов ${total.c} г. Граммы сырых продуктов. Порции меняй под себя.</p>` : ''}`;

// ---------- Личная норма: ответ для профиля и базы ----------
export const numbers = norm => `<dl class="four">${[[norm.kcal, 'ккал в день'], [`${norm.protein} г`, 'белки'], [`${norm.fat} г`, 'жиры'], [`${norm.carbs} г`, 'углеводы']].map(([value, name]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join('')}</dl>${macroBar(shares(norm))}`;

const ADVICE = {
  gain: 'Вес должен расти медленно: 1–2% в месяц у новичка, меньше у опытных. Растёт быстрее? Убери 150 ккал.',
  keep: 'Через две недели сравни средний вес. Стоит на месте: цифра верная.',
  cut: 'Цель: 0,5–1% веса в неделю. Уходит быстрее или нет сил на тренировках? Прибавь 150 ккал.',
};

/** Предупреждение до 18 лет: стоит на экранах нормы и диет всё время. */
export const teenNote = () => `<div class="note warn"><p><b>Тебе ещё нет 18.</b> Сначала обсуди питание с родителями и врачом. Сушки и цели похудеть здесь нет: нехватка еды мешает росту и повышает риск расстройств питания.</p>
  <p>${button('food', SAFETY, 'Кому диеты не подходят', { cls: 'plain' })}</p></div>`;
const TEEN_ADVICE = {
  gain: 'Небольшой избыток, чтобы росли мышцы. Набирай обычной едой, без гейнеров, и не торопись.',
  keep: 'Столько в среднем нужно, чтобы расти, учиться и тренироваться.',
};

export function normResult({ diet }) {
  const { norm } = diet;
  if (norm.kind === 'careful') return '<p class="note">Здесь формулы не подходят, поэтому цифр не будет. Сколько и чего есть, реши вместе с врачом. В справочнике есть спокойные советы без подсчёта: метод тарелки и питание по возрасту.</p>';
  if (norm.kind === 'empty') return '<p>Впиши рост, и здесь появятся цифры.</p>';
  if (norm.kind === 'thin') return '<p class="note">Твой вес уже ниже нормы для роста, поэтому сушку не считаю: она навредит. Выбери поддержание или набор. Если вес уходит сам, покажись врачу.</p>';
  if (norm.kind === 'young') {
    return `<div class="note"><p><b>В среднем в твоём возрасте</b></p>${numbers(norm)}<p>Это средняя цифра из норм питания, а не цель: у тебя может быть больше или меньше, особенно если много спорта. В твоём возрасте считать калории и худеть диетами не нужно. Ешь досыта обычную еду.</p></div>`;
  }
  const { food } = diet;
  if (norm.teen) {
    return `<div class="note">${numbers(norm)}<p>${TEEN_ADVICE[food.goal]}</p>${goalText(diet)}${splitTable(diet)}
      <div class="row">${button('go', 'menu', 'Еда на сегодня', { cls: 'main' })}${button('go', 'progress', 'Записать вес')}</div>
      <p class="mut">Это средняя норма для твоего возраста${food.adjust > 0 ? `, по весам прибавлено ${food.adjust} ккал` : ''}. Кто выше ростом или много тренируется, тому нужно больше: голоден, значит, ешь ещё. Ниже средней нормы не опущу. Взвешиваться не обязательно, раз в неделю хватит: если вес падает, предложу прибавить еды.</p></div>`;
  }
  return `<div class="note">${numbers(norm)}${goalText(diet) || `<p>${ADVICE[food.goal]}</p>`}${splitTable(diet)}
    <div class="row">${button('go', 'menu', 'Еда на сегодня', { cls: 'main' })}${button('go', 'progress', 'Записать вес')}</div>
    <p class="mut">За день у тебя уходит около ${norm.keep} ккал${food.adjust ? `: формула поправлена по весам на ${Math.abs(food.adjust)} ккал` : ', это пока по формуле'}. Она может ошибаться на 10% и больше, поэтому раз в неделю записывай вес: через две-три недели проверю цифру и предложу поправку.${food.goal === 'cut' ? ` Меньше ${norm.rest} ккал не предложу: столько тело тратит, даже если весь день лежать.` : ''}</p></div>`;
}

/** Настройки нормы: рост, цель, активность и ответ. */
export function normSection(coach) {
  const { food } = coach.diet;
  const { teen } = coach.diet, adult = coach.athlete.age >= ADULT;
  const pick = Object.entries(GOALS).filter(([key]) => adult || key !== 'cut');
  const goals = `<h3>Цель</h3><div class="${adult ? 'three' : 'pair'}" role="group" aria-label="Цель">${pick.map(([key, name]) => button('goal', key, `${name}<small>${GOAL_NOTES[key]}</small>`, { pressed: key === food.goal })).join('')}</div>`;
  const wishes = food.careful ? '' : `${goalFields(coach.diet)}${splitSwitch(coach.diet)}`;
  const special = `<div class="check">${button('careful', '', '<span>Особый случай</span><small>беременность, кормление, болезнь или было расстройство питания</small>', { pressed: food.careful })}</div>`;
  return `${adult ? `<div class="fields"><label>Рост, см<input data-field="height" inputmode="numeric" autocomplete="off" value="${food.height ?? ''}"></label></div>
      ${goals}
      <h3>Активность</h3><div class="pair" role="group" aria-label="Активность">${Object.entries(ACTIVITY).map(([key, [, name, note]]) => button('activity', key, `${name}<small>${note}</small>`, { pressed: key === food.activity })).join('')}</div>
      ${wishes}${special}` : teen ? `${teenNote()}${goals}${wishes}${special}` : ''}
    <div id="norm">${normResult(coach)}</div><div>${button('foodOff', '', 'Выключить расчёт')}</div>`;
}
