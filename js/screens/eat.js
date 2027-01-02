// Вкладка «Питание»: меню и норма на сегодня, диета, цель и справочник. Экраны «Моя норма» и «Диеты» открываются поверх неё.
import { foods } from '../base.js';
import { DIETS, GROUPS, REFUSED, dietByCard } from '../diets.js';
import { GOALS } from '../food.js';
import { LIMITS } from '../domain.js';
import { button, esc, header, plural, read } from '../ui.js';
import { dayOf } from '../weight.js';
import { dayText, dayButtons, goalText } from './diet.js';
import { findProducts, limitsText, noMenu, searchFor } from './products.js';
import { foodButton, foodList, normResult, normSection, numbers, picture, proof, teenNote } from './food.js';

const TIPS = 3; // столько первых открытий вкладки висит подсказка, что её можно выключить
let query = '';  // что искали в справочнике, пока открыто приложение

// ---------- Вкладка ----------
export const eat = {
  tab: 'eat',
  ready: () => foods.load(),
  sports: ({ app }) => app.coach.currentSport ? [app.coach.currentSport] : [],
  open({ app, params }) {
    if (params.tip !== undefined) return; // вернулись с другого экрана, это не новый вход
    const { prefs } = app.coach.state, seen = prefs.foodSeen ?? 0;
    params.tip = seen < TIPS;
    if (params.tip) { prefs.foodSeen = seen + 1; app.store.save(); }
  },

  render({ app, params }) {
    const { coach } = app, { diet } = coach;
    if (!diet.shown) return app.redirect('today'); // вкладку только что скрыли на другом устройстве
    return `${header(`${app.backButton()}<h1 tabindex="-1">Питание</h1>${diet.on ? `${dayButtons(diet)}${numbers(diet.goal)}` : '<p>Сколько есть, что приготовить и какую диету выбрать.</p>'}`)}<main>
      ${params.tip ? `<section class="band"><div class="in"><div class="note tip"><p><b>Не нужна эта вкладка?</b> Её можно выключить в любой момент в «Профиле», его значок вверху справа.</p><div class="row">${button('go', 'profile', 'Открыть профиль')}${button('gotIt', '', 'Понятно')}</div></div></div></section>` : ''}
      ${diet.on ? today(diet) + chosen(diet) + goal(diet) : start(coach)}
      ${limits(diet)}
      <section class="band soft"><div class="in"><h2>Справочник</h2>
        <div class="find"><input id="food-query" type="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Поиск по питанию" placeholder="Например, гречка" value="${esc(query)}">${button('clear', '', 'Стереть', { cls: query ? '' : 'gone' })}</div>
        <div id="food-found" class="found">${found()}</div></div></section></main>`;
  },

  on: {
    input(context, field) {
      if (field.id !== 'food-query') return;
      query = field.value;
      refresh();
    },
  },

  actions: {
    gotIt: ({ app, params }) => { params.tip = false; app.coach.state.prefs.foodSeen = TIPS; app.store.save(); return app.render(); },
    foodOn: async ({ app }) => {
      const { diet } = app.coach;
      if (diet.teen && !await app.ask('Тебе ещё нет 18', 'Обсуди питание с родителями и врачом. Я покажу норму для твоего возраста, меню и обычные диеты. Сушки не будет: она мешает росту. Если было расстройство питания, лучше не считай калории совсем.', 'Понятно, посчитать', 'Не сейчас')) return;
      diet.turn(true);
      return app.push('norm');
    },
    kind: ({ app }, kind) => { app.coach.diet.choose(kind === 'train'); return app.render(); },
    clear: () => { const field = document.getElementById('food-query'); query = field.value = ''; refresh(); field.focus(); },
    food: ({ app }, id) => app.push('food', { id }),
    topic: ({ app }, topic) => app.push('foodTopic', { topic }),
    products: ({ app }) => { searchFor(query); return app.push('products'); },
  },
};

function refresh() {
  document.getElementById('food-found').innerHTML = found();
  document.querySelector('.find button').classList.toggle('gone', !query);
}

function found() {
  if (!query.trim()) return foodList();
  const { items, typo } = foods.find(query), { allergens, foods: own } = findProducts(query);
  const more = allergens.length || own.length ? `<div>${button('products', '', allergens.length ? 'Где этот аллерген и чем заменить' : 'Состав и аллергены этого продукта')}</div>` : '';
  if (!items.length) return more ? `<p role="status">В справочнике такой статьи нет, но есть в списке продуктов.</p>${more}` : '<p>Ничего не нашлось. Попробуй другое слово: продукт, блюдо или диету.</p>';
  return `${more}<p role="status">${typo ? `Похоже, ты ищешь «${esc(items[0].name)}».` : `Нашлось: ${items.length}`}</p><div class="cards tiled food">${items.slice(0, 24).map(foodButton).join('')}</div>`;
}

const limits = diet => `<section class="band soft"><div class="in"><h2>Аллергии и продукты</h2><p>${limitsText(diet) || 'Отметь аллергию или нелюбимый продукт: заменю их в меню. Здесь же состав и аллергены каждого продукта.'}</p><div>${button('go', 'products', 'Продукты и аллергены')}</div></div></section>`;

/** Нормы ещё нет: что мешает и что нажать. */
function start(coach) {
  const { food } = coach.diet, band = html => `<section class="band"><div class="in">${html}</div></section>`;
  if (!coach.state.user) return band(`<h2>Сколько мне есть</h2><p>Посчитаю калории, соберу меню на день и подстрою его под диету. Сначала нужны пол, возраст и вес.</p><div>${button('go', 'profile', 'Рассказать о себе', { cls: 'main' })}</div>`);
  if (!food) return band(`<h2>Сколько мне есть</h2><p>Посчитаю калории, белки, жиры и углеводы под твою цель, соберу меню на день и подстрою его под диету.</p><div>${button('foodOn', '', 'Посчитать', { cls: 'main' })}</div><p class="mut">Это по желанию: тренировки работают и без подсчёта.</p>`);
  return band(`<h2>Сколько мне есть</h2>${normResult(coach)}<div>${button('go', 'norm', coach.diet.norm.kind === 'empty' ? 'Указать рост' : 'Настройки расчёта')}</div>`);
}

function today(diet) {
  const day = diet.meals;
  if (!day) return `<section class="band"><div class="in"><h2>Меню на сегодня</h2>${noMenu(diet)}</div></section>`;
  return `<section class="band"><div class="in"><h2>Меню на сегодня</h2><ul class="list brief">${day.meals.map(({ name, art, title, kcal }) =>
    `<li><span class="thumb">${picture(art)}</span><span><small class="mut">${name}</small><b>${esc(title)}</b></span><small>${Math.round(kcal / 10) * 10} ккал</small></li>`).join('')}</ul>
  <div class="row">${button('go', 'menu', 'Граммы и замены', { cls: 'main' })}${button('go', 'week', 'Меню на неделю', { cls: 'main' })}</div></div></section>`;
}

function chosen(diet) {
  const x = diet.diet, { norm: { pause } } = diet;
  return `<section class="band soft"><div class="in"><h2>Диета: ${x ? x.name : 'обычная'}</h2><p>${x ? x.what : 'Никаких запретов: калории под цель, хватает белка, много простой еды.'}</p>
    ${pause ? `<p class="note">${pause.on ? `<b>Неделя на поддержании.</b> Ешь больше до ${dayText(pause.end)}, потом снова сушка.` : `Перерыв начнётся ${dayText(pause.start)}: неделю будешь есть на поддержании.`}</p>` : ''}
    ${x?.note ? `<p class="note">${x.note}</p>` : ''}
    <div class="row">${button('go', 'diets', x ? 'Сменить диету' : 'Выбрать диету')}${x ? button('food', x.card, 'Подробнее о ней') : ''}</div></div></section>`;
}

const goal = diet => `<section class="band"><div class="in"><h2>Цель: ${GOALS[diet.food.goal].toLowerCase()}</h2>${goalText(diet) || `<p>${diet.teen ? 'Вес записывать не обязательно. Если делать это раз в неделю, я замечу, что еды не хватает.' : 'Записывай вес раз в неделю: через две-три недели я проверю, верная ли норма.'}</p>`}
  <div class="row">${button('go', 'norm', 'Цель и настройки')}${button('go', 'progress', 'Вес и график')}</div></div></section>`;

// ---------- Экран «Моя норма» ----------
function setFood(app, fields) {
  app.coach.diet.set(fields);
  return app.render();
}

/** Желаемый вес и срок: меняем только ответ, поля остаются на месте. */
function saveGoal(app, fields) {
  const { food } = app.coach.diet;
  if (Object.keys(fields).every(key => fields[key] === food[key])) return;
  app.coach.diet.set(fields);
  document.getElementById('norm').innerHTML = normResult(app.coach);
}
const saveDay = (app, text) => saveGoal(app, { by: /^\d{4}-\d\d-\d\d$/.test(text) ? dayOf(new Date(`${text}T12:00`).getTime()) : null });

export const norm = {
  tab: 'eat',

  render({ app }) {
    const { coach } = app, { athlete } = coach;
    if (!coach.diet.food || !athlete) return app.redirect('eat');
    return `${header(`${app.backButton()}<h1 tabindex="-1">Моя норма</h1><p>Считаю на ${plural(athlete.age, 'год', 'года', 'лет')} и ${String(athlete.weight).replace('.', ',')} кг. ${button('go', 'profile', 'Изменить в профиле', { cls: 'plain' })}</p>`)}<main>
      <section class="band"><div class="in">${normSection(coach)}</div></section></main>`;
  },

  actions: {
    food: ({ app }, id) => app.push('food', { id }),
    foodOff: ({ app }) => { app.coach.diet.turn(false); return app.open('eat'); },
    goal: ({ app }, value) => setFood(app, { goal: value }),
    activity: ({ app }, activity) => setFood(app, { activity }),
    split: ({ app }) => setFood(app, { split: !app.coach.diet.food.split }),
    careful: ({ app }) => setFood(app, { careful: !app.coach.diet.food.careful }),
  },

  on: {
    input: ({ app }, field) => { if (field.dataset.field === 'by') saveDay(app, field.value); }, // календарь телефона не уводит из поля
    blur({ app }, field) {
      const name = field.dataset.field, text = field.value.trim();
      if (name !== 'height' && name !== 'target') return;
      if (!text) { if (name === 'target') saveGoal(app, { target: null }); return; }
      const value = read(text), [low, high] = LIMITS[name === 'target' ? 'weight' : 'height'];
      if (!(value >= low && value <= high)) { app.toast(`Нужно число от ${low} до ${high}`); app.render(); return; }
      if (value === app.coach.diet.food[name]) return;
      saveGoal(app, { [name]: value });
      if (name === 'height') app.toast('Сохранено');
    },
  },
};

// ---------- Экран «Диеты» ----------
/** Включает диету: спрашивает, если есть о чём, и объясняет, если нельзя. key пустой: обычная еда. */
export async function chooseDiet(app, key) {
  const { diet } = app.coach, x = DIETS[key];
  const refusal = x && diet.refusal(key);
  if (refusal === 'age') return app.toast(diet.tooYoung(key));
  if (refusal) return app.toast(refusal === 'goal' ? 'Эта диета только для сушки. Сначала выбери такую цель' : 'С твоими аллергиями и нелюбимыми продуктами эту диету не собрать. Загляни в «Продукты и аллергены»');
  if (x?.ask && diet.food.diet !== key && !await app.ask(...x.ask, 'Мне подходит', 'Не буду')) return;
  diet.follow(key || null);
  app.open('eat');
  app.toast(x ? `Диета: ${x.name}. Норма и меню уже под неё` : 'Обычная еда, без диеты');
}

const card = (key, x, current, closed) => { const about = foods.get(x.card), on = key === current; return `<article class="diet${on ? ' on' : ''}"><span class="thumb">${picture(about.art)}</span><div><h3>${x.name}</h3>${proof(about)}</div>
  <p>${x.what}</p>${closed ? `<p class="note">До 18 лет не предлагаю. ${closed}</p>` : ''}<div class="row">${closed ? '' : button('pick', key, on ? 'Выбрана' : 'Выбрать', { pressed: on })}${button('food', x.card, 'Подробнее')}</div></article>`; };

export const diets = {
  tab: 'eat',
  ready: () => foods.load(),

  render({ app }) {
    const { diet } = app.coach;
    if (!diet.on) return app.redirect('eat');
    const { diet: current } = diet.food;
    return `${header(`${app.backButton()}<h1 tabindex="-1">Диеты</h1><p>Диета меняет белки, жиры, углеводы и блюда. Калории остаются под твою цель: вес меняют они, а не название диеты.</p>`)}<main>
      <section class="band"><div class="in">${diet.teen ? teenNote() : ''}<div class="diets"><article class="diet${current ? '' : ' on'}"><span class="thumb">${picture('s-tarelki')}</span><div><h3>Обычная еда</h3></div><p>Без запретов и правил. Подойдёт почти всем.</p><div class="row">${button('pick', '', current ? 'Выбрать' : 'Выбрана', { pressed: !current })}</div></article></div></div></section>
      ${GROUPS.map(([name, keys], i) => `<section class="band${i % 2 ? '' : ' soft'}"><div class="in"><h2>${name}</h2><div class="diets">${keys.map(key => card(key, DIETS[key], current, diet.tooYoung(key))).join('')}</div></div></section>`).join('')}
      <section class="band"><div class="in"><h2>Чего не предложу</h2><ul class="list">${REFUSED.map(([id, name, why]) => `<li>${button('food', id, name, { cls: 'plain' })}: ${why}.</li>`).join('')}</ul>
        <p class="note">Болеешь, пьёшь лекарства, ждёшь ребёнка или было расстройство питания? ${button('food', 'komu-nelzya', 'Сначала прочитай, кому диеты не подходят', { cls: 'plain' })}</p></div></section></main>`;
  },

  actions: { pick: ({ app }, key) => chooseDiet(app, key), food: ({ app }, id) => app.push('food', { id }) },
};

/** Кнопка на карточке диеты в справочнике. */
export const dietAction = (diet, card) => {
  if (!diet.on) return '';
  const keys = dietByCard(card).filter(key => !diet.tooYoung(key));
  if (!keys.length) return '';
  return keys.length > 1 ? button('go', 'diets', 'Выбрать для меню') : diet.food.diet === keys[0] ? '<p><b>Это твоя диета.</b></p>' : button('follow', keys[0], 'Есть по этой диете', { cls: 'main' });
};
