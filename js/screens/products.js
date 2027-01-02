// Продукты и аллергены: что нельзя, что не нравится, поиск. И экран замены продукта в блюде.
import { DISHES, titleOf } from '../dishes.js';
import { AVOID, bannedFoods, plate } from '../menu.js';
import { ALLERGENS, FOODS, KINDS, PRODUCTS, products as all, withAllergen } from '../products.js';
import { index, search } from '../search.js';
import { button, esc, header, lower, num } from '../ui.js';
import { picture } from './food.js';

const LIMIT = 30;
let query = ''; // что искали, пока открыто приложение

// ---------- Поиск ----------
const shelf = index([...Object.keys(ALLERGENS).map(key => ({ allergen: key })), ...all],
  x => x.allergen ? [[ALLERGENS[x.allergen][0], 1], [ALLERGENS[x.allergen][3], 0.97]] : [[x.name, 1], [x.title, 0.99], [x.aka, 0.97], [KINDS[x.kind], 0.9]]);
/** Что нашлось: {allergens: [ключи], foods: [продукты], without: [продукты], typo}. К аллергену добавляем всё, в чём он есть, а «хлеб без глютена» отделяем. */
export function findProducts(text) {
  const { items, typo } = search(shelf, text), allergens = items.filter(x => x.allergen).map(x => x.allergen), own = items.filter(x => !x.allergen);
  if (!allergens.length) return { allergens, foods: own, without: [], typo };
  const inside = new Set(withAllergen(...allergens)), first = own.filter(x => inside.has(x.id));
  return { allergens, foods: [...new Set([...first, ...[...inside].map(id => PRODUCTS[id])])], without: own.filter(x => !inside.has(x.id)), typo };
}
/** Открывает список сразу с этим запросом. */
export const searchFor = text => { query = text; };

// ---------- Подписи ----------
export const allergenNames = keys => keys.map(key => lower(ALLERGENS[key][0])).join(', ');
/** Коротко о том, чего у человека в меню нет. Пусто, если ограничений нет. */
export function limitsText(diet) {
  const { allergy, removed } = diet, groups = (diet.food?.avoid ?? []).filter(key => AVOID[key]).map(key => lower(AVOID[key][0]));
  return [allergy.length && `<b>Нельзя:</b> ${allergenNames(allergy)}.`, groups.length && `<b>Не ешь:</b> ${groups.join(', ')}.`, removed.length && `<b>Убрано:</b> ${removed.map(id => FOODS[id][0]).join(', ')}.`].filter(Boolean).join(' ');
}
/** Когда меню собрать не из чего. */
export const noMenu = diet => `<div class="note warn"><p><b>Меню собрать не из чего.</b> ${diet.diet ? `С диетой «${diet.diet.name}» и твоим списком «нельзя»` : 'С твоим списком «нельзя»'} осталось слишком мало блюд. То, что тебе нельзя, я не предложу. ${diet.diet ? 'Попробуй другую диету или верни нелюбимые продукты.' : 'Верни нелюбимые продукты, если это не аллергия.'}</p>
  <div class="row">${button('go', 'products', 'Открыть список')}${diet.diet ? button('go', 'diets', 'Сменить диету') : ''}</div></div>`;

// ---------- Экран «Продукты и аллергены» ----------
function row(x, diet, off) {
  const { allergy, removed } = diet, bad = x.has.filter(key => allergy.includes(key)), trace = x.may.filter(key => allergy.includes(key)), [name, p, f, c, kcal] = FOODS[x.id], mine = removed.includes(x.id);
  const tags = x.has.map(key => `<i class="tag${allergy.includes(key) ? ' bad' : ''}">${ALLERGENS[key][0]}</i>`).join('');
  const why = bad.length ? 'Нельзя' : !mine && off.has(x.id) ? 'Нет в меню' : '';
  return `<li${bad.length || off.has(x.id) ? ' class="out"' : ''}><span class="thumb">${picture(x.art)}</span><span><b>${esc(name)}</b>${tags ? `<span class="tags">${tags}</span>` : ''}
    <small>${num(kcal)} ккал, белки ${num(p)}, жиры ${num(f)}, углеводы ${num(c)}</small>${trace.length && !bad.length ? `<small class="trace">Возможны следы, проверь упаковку: ${allergenNames(trace)}</small>` : ''}</span>
    ${why ? `<em>${why}</em>` : button('food', x.id, mine ? 'Вернуть' : 'Убрать', { pressed: mine })}</li>`;
}
const rows = (items, diet) => { const off = bannedFoods(diet.taste); return `<ul class="prods">${items.map(x => row(x, diet, off)).join('')}</ul>`; };

const tile = (key, on) => button('allergy', key, `${picture(ALLERGENS[key][1])}<b>${ALLERGENS[key][0]}</b><small>${on ? 'нельзя' : 'можно'}</small>`, { pressed: on, cls: 'alg' });

function found(diet) {
  if (!query.trim()) return '';
  const { allergens, foods, without, typo } = findProducts(query);
  if (!allergens.length && !foods.length) return '<p role="status">Такого продукта у меня нет. Попробуй другое слово, например «сыр» или «глютен».</p>';
  return `${typo ? `<p role="status">Похоже, ты ищешь «${esc(lower(allergens.length ? ALLERGENS[allergens[0]][0] : foods[0].name))}».</p>` : ''}
    ${allergens.map(key => `<div class="note"><div class="algs one">${tile(key, diet.allergy.includes(key))}<p>${ALLERGENS[key][2]}</p></div></div>`).join('')}
    ${foods.length ? `<h3>${allergens.length ? 'Где это есть' : 'Продукты'}: ${foods.length}</h3>${rows(foods.slice(0, LIMIT), diet)}` : ''}${without.length ? `<h3>А здесь этого нет</h3>${rows(without.slice(0, LIMIT), diet)}` : ''}`;
}

export const products = {
  tab: 'eat',

  render({ app }) {
    const { diet } = app.coach, { allergy, removed, food } = diet, kinds = Object.entries(KINDS);
    return `${header(`${app.backButton()}<h1 tabindex="-1">Продукты и аллергены</h1><p>Отметь, что тебе нельзя или не нравится. В меню на день я это заменю, а если заменить нечем, блюдо не предложу.</p>`)}<main data-art="hleb orehi syr">
      <section class="band"><div class="in"><div class="find"><input id="product-query" type="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Поиск продукта или аллергена" placeholder="Например, глютен или сыр" value="${esc(query)}">${button('clear', '', 'Стереть', { cls: query ? '' : 'gone' })}</div>
        <div id="product-found" class="found">${found(diet)}</div></div></section>
      <section class="band soft"><div class="in"><h2>Что тебе нельзя</h2><div class="algs" role="group" aria-label="Аллергены">${Object.keys(ALLERGENS).map(key => tile(key, allergy.includes(key))).join('')}</div>
        ${allergy.length ? `<ul class="list">${allergy.map(key => `<li><b>${ALLERGENS[key][0]}.</b> ${ALLERGENS[key][2]}</li>`).join('')}</ul>` : ''}
        <p class="note">Я убираю сами продукты, но следы аллергена с завода не вижу: читай упаковку. При тяжёлой аллергии покажи меню врачу.</p></div></section>
      <section class="band"><div class="in"><h2>Чего не ешь</h2>${food ? `<p>Можно убрать сразу всю группу.</p><div class="row" role="group" aria-label="Чего не ешь">${Object.entries(AVOID).map(([key, [name]]) => button('avoid', key, name, { pressed: food.avoid.includes(key) })).join('')}</div>` : ''}
        ${removed.length ? `<h3>Убрано тобой</h3>${rows(removed.map(id => PRODUCTS[id]), diet)}` : '<p class="mut">Не любишь что-то одно, например лук? Найди его в списке и нажми «Убрать».</p>'}</div></section>
      <section class="band soft"><div class="in"><h2>Все продукты</h2><p>Состав на 100 г сырого или сухого продукта. Под названием аллергены.</p><div>${kinds.map(([kind, name]) => `<details class="more" data-open="${kind}"><summary>${name}</summary><div class="inside">${rows(all.filter(x => x.kind === kind), diet)}</div></details>`).join('')}</div></div></section></main>`;
  },

  on: {
    input({ app }, field) {
      if (field.id !== 'product-query') return;
      query = field.value;
      refresh(app);
    },
  },

  actions: {
    clear: ({ app }) => { const field = document.getElementById('product-query'); query = field.value = ''; refresh(app); field.focus(); },
    allergy: ({ app }, key) => { app.coach.diet.toggleAllergy(key); return done(app, app.coach.diet.allergy.includes(key) ? `${ALLERGENS[key][0]}: нельзя. Меню уже без этого` : `${ALLERGENS[key][0]}: снова можно`); },
    food: ({ app }, id) => { app.coach.diet.toggleFood(id); return done(app, app.coach.diet.removed.includes(id) ? `Больше не кладу: ${FOODS[id][0]}` : `Снова в меню: ${FOODS[id][0]}`); },
    avoid: ({ app }, key) => app.coach.diet.toggle(key) ? app.render() : app.toast('Без этого день собрать не из чего. Верни что-нибудь из списка'),
  },
};

async function done(app, text) {
  const { diet } = app.coach;
  await app.render();
  app.toast(diet.on && !diet.meals ? 'Отметил. Но с таким списком меню собрать не из чего' : diet.on ? text : text.replace(' Меню уже без этого', ''));
}

function refresh(app) {
  document.getElementById('product-found').innerHTML = found(app.coach.diet);
  document.querySelector('.find button').classList.toggle('gone', !query);
}

// ---------- Экран «Заменить продукт» ----------
const choice = ({ food, amount }) => button('to', food, `<span class="thumb">${picture(PRODUCTS[food].art)}</span><span><b>${esc(FOODS[food][0])}</b><small>около ${amount}</small></span>`, { cls: 'card' });

export const change = {
  tab: 'eat',

  render({ app, params }) {
    const { diet } = app.coach, dish = DISHES[params.dish], item = dish?.items.find(x => x.food === params.food);
    if (!item) return app.redirect('eat');
    const ready = plate(dish, diet.taste), now = ready?.items.find(x => (x.from ?? x.food) === item.food)?.food, name = food => esc(FOODS[food][0]), own = diet.isMine(dish.id, item.food);
    const title = titleOf(dish, food => ready?.items.find(x => (x.from ?? x.food) === food)?.food), list = item.core ? [] : diet.choices(dish.id, item.food), near = list.filter(x => x.near), rest = list.filter(x => !x.near);
    const shown = now ?? item.food, state = !now ? 'Сейчас этого в блюде нет.' : now === item.food ? '' : `В обычном рецепте здесь ${name(item.food)}.`;
    return `${header(`${app.backButton()}<p>${esc(title)}</p><h1 tabindex="-1">${name(shown)[0].toUpperCase()}${name(shown).slice(1)}</h1>${state ? `<p>${state}</p>` : ''}`)}<main data-art="${PRODUCTS[shown].art}">
      <section class="band"><div class="in"><h2>Убрать</h2>${item.core ? '<p>На этом продукте держится всё блюдо. Если он не подходит, замени блюдо целиком кнопкой «Другое блюдо».</p>' : `<p>Запомню для этого блюда, а граммы остального подгоню под норму.</p>`}
        <div class="row">${own || (!now && !item.core && !bannedFoods(diet.taste).has(item.food)) ? button('to', '*', `Вернуть как было: ${name(item.food)}`, { cls: 'main' }) : ''}${now && !item.core ? button('to', '', 'Убрать из этого блюда') : ''}${now ? button('never', now, 'Не класть никуда') : ''}</div></div></section>
      ${near.length ? `<section class="band soft"><div class="in"><h2>Заменить на</h2><div class="cards tiled food">${near.map(choice).join('')}</div></div></section>` : ''}
      ${rest.length ? `<section class="band"><div class="in">${near.length ? '<h2>Ещё варианты</h2>' : '<h2>Заменить на</h2>'}<div class="cards tiled food">${rest.map(choice).join('')}</div></div></section>` : ''}</main>`;
  },

  actions: {
    async to({ app, params }, food) {
      if (!app.coach.diet.change(params.dish, params.food, food === '*' ? null : food)) return app.toast('Тогда в блюде ничего не останется. Лучше замени его целиком');
      await app.back();
      app.toast(food === '*' ? 'Вернул как было' : food ? `Теперь в блюде: ${FOODS[food][0]}` : 'Убрал. Так и запомню для этого блюда');
    },
    async never({ app }, food) {
      app.coach.diet.toggleFood(food);
      await app.back();
      app.toast(`Больше не кладу: ${FOODS[food][0]}. Вернуть можно в «Продуктах и аллергенах»`);
    },
  },
};
