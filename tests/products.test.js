// Продукты, аллергены и замены: запретное не попадает в меню ни при каких отметках.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { DIETS } from '../js/diets.js';
import { DISHES, dishes, titleOf } from '../js/dishes.js';
import { emptyFood, foodNorm } from '../js/food.js';
import { AVOID, bannedFoods, buildDay, choices, mealCount, options, pickDay, plate, possible, shortage } from '../js/menu.js';
import { ALLERGENS, FOODS, KINDS, PRODUCTS, closest, convert, products, swapsFor, withAllergen } from '../js/products.js';
import { newCoach } from './helpers.js';

globalThis.matchMedia = () => ({ matches: true }); // экраны спрашивают у браузера настройку движения
const { findProducts } = await import('../js/screens/products.js');

const drawn = name => existsSync(new URL(`../img/food/${name}.svg`, import.meta.url)), keys = Object.keys(ALLERGENS);
const people = [[{ sex: 'male', age: 28, weight: 88, level: 'intermediate' }, 182], [{ sex: 'female', age: 30, weight: 62, level: 'beginner' }, 167]];

test('у каждого продукта есть рисунок, вид, состав и известные аллергены', () => {
  for (const x of products) {
    const [name, p, f, c, kcal] = FOODS[x.id];
    assert.ok(name && x.title && x.by && KINDS[x.kind] && drawn(x.art), x.id);
    assert.ok(Math.abs(p * 4 + f * 9 + c * 4 - kcal) <= 45, `${name}: ${kcal}`);
    for (const key of [...x.has, ...x.may]) assert.ok(ALLERGENS[key], `${x.id}: ${key}`);
    assert.ok(!x.has.some(key => x.may.includes(key)), x.id);
    for (const other of swapsFor(x.id)) assert.ok(PRODUCTS[other] && other !== x.id, `${x.id}: ${other}`);
  }
  for (const key of keys) assert.ok(drawn(ALLERGENS[key][1]) && withAllergen(key).length, key);
  const names = products.map(x => x.name);
  assert.equal(new Set(names).size, names.length);
});

test('аллерген отмечен у всего, что из него сделано', () => {
  const words = { milk: /молоко$|творог|кефир|^натуральный йогурт|сметана|сыр$|брынза|моцарелла|рикотта|сливочное/, gluten: /ржан|цельнозерн|лаваш|булгур|кускус|манка|перлов|ячнев|овсян|^макароны$|соевый соус/, soy: /соев|тофу|темпе|эдамаме/,
    egg: /^яйца$/, peanut: /арахис/, sesame: /кунжут/, citrus: /апельсин|мандарин|грейпфрут|лимон/, nuts: /грецк|миндал|фундук|кешью|фисташк|кедров/ };
  for (const [key, word] of Object.entries(words)) for (const x of products) if (word.test(x.name) && x.id !== 'cococream') assert.ok(x.has.includes(key), `${x.name}: ${key}`);
  for (const x of products) {
    if (x.kind === 'fish') assert.ok(x.has.includes('fish'), x.id);
    if (x.kind === 'sea') assert.ok(x.has.includes('shell') || x.has.includes('mollusc'), x.id);
    if (x.kind === 'nut') assert.ok(x.has.includes('nuts') || x.has.includes('peanut'), x.id);
    if (x.has.includes('lactose')) assert.ok(x.has.includes('milk'), x.id);
  }
});

test('рецепт не называет аллерген, которого нет в составе', () => {
  const words = { milk: /молок(?!ом и карри)|сметан|йогурт|брынз|творо|сыр(?!ы|н|о)/i, egg: /яйц|яиц|яичн/i, nuts: /орех/i, soy: /соев|тофу/i, citrus: /лимон/i, gluten: /хлеб(?!ц)|булгур|манк|соев\p{L}* соус/iu, mustard: /горчиц/i, celery: /сельдере/i, sesame: /кунжут/i };
  const cards = JSON.parse(readFileSync(new URL('../data/base-food.json', import.meta.url)));
  for (const dish of dishes) {
    const card = cards.find(x => x.id === dish.card), text = dish.how ?? card.parts.flatMap(x => [...x.steps ?? [], ...x.table?.rows.map(row => row[0]) ?? []]).join(' ');
    for (const [key, word] of Object.entries(words)) if (word.test(text)) assert.ok(dish.items.some(x => PRODUCTS[x.food].has.includes(key) || (key === 'nuts' && x.food === 'peanut')), `${dish.name}: ${key} в тексте «${text}»`);
  }
});

test('с любым аллергеном и с любой парой запретного нет ни в одном блюде, а день сходится с нормой', () => {
  const lists = [...keys.map(x => [x]), ...keys.flatMap((a, i) => keys.slice(i + 1).map(b => [a, b])), keys];
  for (const allergy of lists) {
    const taste = { allergy }, off = bannedFoods(taste);
    assert.ok(possible(taste), allergy.join());
    for (const dish of dishes) assert.ok(!plate(dish, taste)?.items.some(x => off.has(x.food)), `${allergy}: ${dish.id}`);
    for (const slot of ['morning', 'main', 'snack']) assert.ok(options(slot, taste).length >= 6, `${allergy}: ${slot}`);
    const [person, height] = people[allergy.length % 2], norm = foodNorm(person, { ...emptyFood(), height, goal: 'cut' });
    const { total, meals } = buildDay(norm, pickDay(mealCount(norm.kcal), taste, allergy.length + keys.indexOf(allergy[0])), taste);
    assert.ok(Math.abs(total.kcal / norm.kcal - 1) < 0.06 && !shortage(total, norm).protein, `${allergy}: ${Math.round(total.kcal)} из ${norm.kcal}`);
    assert.ok(!meals.some(meal => meal.items.some(x => off.has(x.food))), allergy.join());
  }
});

test('диета и аллергия вместе: либо безопасное меню, либо честное «собрать не из чего»', () => {
  for (const diet in DIETS) for (const key of keys) {
    const taste = { allergy: [key], diet }, off = bannedFoods(taste);
    if (!possible(taste)) { assert.equal(`${diet} ${key}`, 'keto milk'); continue; }
    for (const slot of ['morning', 'main', 'snack']) for (const dish of options(slot, taste)) assert.ok(!plate(dish, taste).items.some(x => off.has(x.food)), `${diet} ${key} ${dish.id}`);
  }
});

test('замены разумные: мясо по белку, крупы по калориям, овощи по весу', () => {
  assert.equal(convert('rice', 'potato', 80), 350);
  assert.equal(convert('tomato', 'cucumber', 150), 150);
  assert.equal(convert('milk', 'soymilk', 250), 250);
  assert.ok(Math.abs(convert('chicken', 'cod', 170) - 225) <= 10);
  assert.equal(convert('tofu', 'egg', 200) % 55, 0);
  for (const dish of dishes) for (const item of dish.items) if (!item.core) for (const x of choices(dish, item.food, {})) assert.match(x.amount, /^[1-9]\d* (г|мл|шт\.)$/, `${dish.id}: ${item.food} ${x.food}`);
  for (const x of products) for (const other of closest(x.id)) assert.ok(PRODUCTS[other], `${x.id}: ${other}`);
});

test('название блюда меняется вместе с составом', () => {
  const title = (id, mine, allergy = []) => { const dish = DISHES[id], ready = plate(dish, { mine: { [id]: mine }, allergy }); return titleOf(dish, food => ready.items.find(x => (x.from ?? x.food) === food)?.food); };
  assert.equal(title('grechka', {}), 'Гречка с курицей и салатом');
  assert.equal(title('grechka', { buck: 'rice', chicken: 'pork' }), 'Рис со свининой и салатом');
  assert.equal(title('steyk', { beef: 'salmon' }), 'Рис с лососем');
  assert.equal(title('indeyka', {}, ['gluten']), 'Индейка с киноа');
  assert.equal(title('frukty', { almond: '' }), 'Апельсин');
  assert.equal(title('vecher', { straw: '' }), 'Кефир и орехи');
  assert.equal(title('steykris', { pepper: '' }), 'Рис с говядиной и шпинатом');
  assert.equal(title('steykris', { beef: '' }), 'Рис со шпинатом и перцем');
  assert.equal(title('losos', { salmon: '' }), 'Блюдо с картофелем');
  for (const dish of dishes) assert.doesNotMatch(dish.name, /[{}|\u0001]|undefined/);
});

test('поиск понимает аллергены, опечатки и обычные слова', () => {
  const first = text => { const { allergens, foods } = findProducts(text); return allergens[0] ?? foods[0]?.id; };
  for (const [text, want] of [['глютен', 'gluten'], ['глутен', 'gluten'], ['клейковина', 'gluten'], ['лактоза', 'lactose'], ['арахис', 'peanut'], ['цитрусовые', 'citrus'], ['соя', 'soy'], ['гречка', 'buck'], ['картошка', 'potato'], ['сёмга', 'salmon'], ['геркулес', 'oats'], ['фета', 'feta'], ['uhtxrf', 'buck']]) assert.equal(first(text), want, text);
  const { foods, without } = findProducts('глютен');
  assert.ok(foods.every(x => x.has.includes('gluten')) && foods.length === withAllergen('gluten').length);
  assert.ok(without.some(x => x.id === 'gfbread'));
  assert.deepEqual(findProducts('ъъъъъъ').foods, []);
});

test('тренер помнит аллергии и свои блюда, даже если норму выключить', () => {
  const { coach } = newCoach({ weight: 82 }), { diet } = coach;
  diet.turn(true);
  diet.set({ height: 182 });
  diet.toggleAllergy('milk');
  diet.toggleFood('onion');
  const [first] = diet.picks, item = DISHES[first].items.find(x => !x.core && x.base), picks = diet.picks;
  const { food } = diet.choices(first, item.food)[0];
  assert.ok(diet.change(first, item.food, food));
  assert.deepEqual(diet.picks, picks); // остальной день на месте
  assert.ok(diet.meals.meals[0].items.some(x => x.food === food && x.from === item.food));
  assert.ok(diet.isMine(first, item.food));
  diet.turn(false);
  diet.turn(true);
  diet.set({ height: 182 });
  assert.deepEqual([diet.allergy, diet.removed], [['milk'], ['onion']]);
  assert.ok(diet.isMine(first));
  diet.change(first, item.food, null);
  assert.ok(!diet.isMine(first));
  diet.toggleAllergy('milk');
  assert.deepEqual(diet.allergy, []);
});

test('своя замена, которая стала запретной, в меню не попадает', () => {
  const { coach } = newCoach({ weight: 82 }), { diet } = coach, mine = { buck: 'pasta' };
  coach.state.eats = { allergy: [], off: [], mine: { grechka: mine } };
  assert.ok(plate(DISHES.grechka, diet.taste).items.some(x => x.food === 'pasta'));
  diet.toggleAllergy('gluten');
  assert.ok(plate(DISHES.grechka, diet.taste).items.some(x => x.food === 'buck'));
});

test('сохранённое меню с запретным блюдом пересобирается', () => {
  const { coach } = newCoach({ weight: 82 }), { diet } = coach;
  coach.state.food = { ...emptyFood(), height: 182, week: { turn: 0, days: { [diet.today]: ['omlet', 'losos', 'tost', 'nut'] } }, meals: 4 };
  assert.deepEqual(diet.picks, ['omlet', 'losos', 'tost', 'nut']);
  diet.toggleAllergy('egg');
  const off = bannedFoods(diet.taste);
  assert.ok(!diet.meals.meals.some(meal => meal.items.some(x => off.has(x.food))));
  coach.state.food.week.days[diet.today] = ['нет такого', 'losos', 'tost', 'nut'];
  assert.equal(diet.meals.meals.length, 4);
  coach.state.eats = { allergy: ['неизвестный'], off: ['неизвестный'], mine: { losos: { potato: 'неизвестный' } } };
  assert.equal(diet.meals.meals.length, 4);
  assert.deepEqual([diet.allergy, diet.removed], [[], []]);
  coach.state.eats = { allergy: ['milk', 'egg', 'fish', 'nuts'], off: [], mine: {} };
  diet.follow('keto');
  assert.equal(diet.meals, null);
  assert.ok(Object.keys(AVOID).length);
});
