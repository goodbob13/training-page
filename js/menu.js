// Готовый день под норму: блюда, подбор граммов, разные дни недели. Чистый расчёт, без экрана.
import { DIETS } from './diets.js';
import { DISHES, dishes, titleOf } from './dishes.js';
import { ALLERGENS, EGG, FOODS, PRODUCTS, closest, convert, ofKind, stepOf, swapsFor, withAllergen } from './products.js';

/** Группы, которые человек не ест: [подпись, продукты]. */
export const AVOID = {
  meat: ['Красное мясо', ofKind('red')], bird: ['Птица', ofKind('bird')], fish: ['Рыба и морепродукты', ofKind('fish', 'sea')], dairy: ['Молочное', withAllergen('milk')],
  egg: ['Яйца', ['egg']], nuts: ['Орехи', [...ofKind('nut'), 'almondmilk']], beans: ['Бобовые и соя', [...ofKind('bean', 'soy'), ...withAllergen('soy')]],
};

/**
 * Вкусы человека: avoid группы из AVOID, allergy аллергены из ALLERGENS, off отдельные продукты, diet ключ диеты,
 * mine его варианты блюд: {блюдо: {продукт: чем заменил или '' если убрал}}.
 */
const filled = taste => ({ avoid: [], allergy: [], off: [], mine: {}, diet: null, ...taste });
/** Чего в меню быть не должно. Незнакомый ключ мог записать более новый выпуск приложения. */
export function bannedFoods(taste) {
  const { avoid, allergy, off, diet } = filled(taste);
  return new Set([...avoid.flatMap(key => AVOID[key]?.[1] ?? []), ...withAllergen(...allergy), ...off, ...DIETS[diet]?.ban ?? []]);
}

/**
 * Что на самом деле лежит в блюде у этого человека: {items, swaps: [[было, стало]], gone: [продукты]}.
 * Запретное меняем на ближайшее подходящее. Замены нет, а без продукта блюда не будет: null, такое блюдо не предлагаем.
 */
export function plate(dish, taste, off = bannedFoods(taste)) {
  const mine = filled(taste).mine[dish.id] ?? {}, items = [], swaps = [], gone = [];
  const here = new Set(dish.items.filter(x => !off.has(x.food) && mine[x.food] === undefined).map(x => x.food));
  for (const x of dish.items) {
    const wish = x.core ? undefined : mine[x.food];
    if (wish === '') { gone.push(x.food); continue; }
    const fits = food => PRODUCTS[food] && !off.has(food) && !here.has(food);
    let food = wish && fits(wish) ? wish : !off.has(x.food) ? x.food : null;
    // Добавку, без которой блюдо тоже получится, меняем только на похожую: сыр на сыр, но не на авокадо
    if (!food && !x.core) food = closest(x.food).find(y => fits(y) && (x.low > 0 || PRODUCTS[y].kind === PRODUCTS[x.food].kind));
    if (!food) {
      if (x.core || x.low > 0) return null;
      if (x.base) gone.push(x.food);
      continue;
    }
    here.add(food);
    if (food === x.food) { items.push({ ...x }); continue; }
    swaps.push([x.food, food]);
    items.push({ ...x, food, from: x.food, base: convert(x.food, food, x.base), low: convert(x.food, food, x.low), high: convert(x.food, food, x.high) });
  }
  return items.some(x => x.base) ? { items, swaps, gone } : null;
}

/** Чем человек может заменить продукт в этом блюде: [{food, amount, near}]. near: ближайшие замены, они первые. */
export function choices(dish, food, taste) {
  const off = bannedFoods(taste), now = plate(dish, taste, off), { base, high } = dish.items.find(x => x.food === food), here = new Set([...dish.items.map(x => x.food), ...now?.items.map(x => x.food) ?? []]), near = closest(food);
  return swapsFor(food).filter(x => !off.has(x) && !here.has(x)).map(x => ({ food: x, amount: amountText({ food: x, amount: convert(food, x, base || high) }), near: near.includes(x) }));
}

const MEALS = { 3: [['Завтрак', 'morning'], ['Обед', 'main'], ['Ужин', 'main']], 4: [['Завтрак', 'morning'], ['Обед', 'main'], ['Перекус', 'snack'], ['Ужин', 'main']],
  5: [['Завтрак', 'morning'], ['Перекус', 'snack'], ['Обед', 'main'], ['Второй перекус', 'snack'], ['Ужин', 'main']] };
// Окно 12–20 часов: завтрака нет
const WINDOW = { 3: [['Первый приём, 12:00', 'main'], ['Перекус, 16:00', 'snack'], ['Ужин, 19:30', 'main']], 4: [['Первый приём, 12:00', 'main'], ['Перекус, 14:30', 'snack'], ['Обед, 17:00', 'main'], ['Ужин, 19:30', 'main']] };
const planOf = diet => DIETS[diet]?.window ? WINDOW : MEALS;
/** Сколько раз в день можно есть при этой диете. */
export const mealChoices = diet => Object.keys(planOf(diet)).map(Number);
export const mealCount = (kcal, wanted, diet) => { const usual = kcal < 1700 ? 3 : kcal < 2600 ? 4 : 5, list = mealChoices(diet); return list.includes(wanted) ? wanted : Math.min(DIETS[diet]?.window ? (kcal < 2400 ? 3 : 4) : usual, list.at(-1)); };

const best = diet => (DIETS[diet]?.best ?? '').split(' ');
/** Подходящие блюда, сначала самые характерные для диеты. */
export function options(slot, taste) {
  const off = bannedFoods(taste), first = best(taste?.diet), list = dishes.filter(x => x.slot === slot && (!x.lean || first.includes(x.id)) && plate(x, taste, off));
  return [...list.filter(x => first.includes(x.id)), ...list.filter(x => !first.includes(x.id))];
}
/** Можно ли собрать день: в каждый приём есть из чего выбрать. */
export const possible = taste => [...new Set(Object.values(planOf(taste?.diet)).flat().map(([, slot]) => slot))].every(slot => options(slot, taste).length > 1);
/** Можно ли ещё показывать эти блюда: список мог измениться на другом устройстве или в новой версии. */
export const fits = (picks, taste) => { const off = bannedFoods(taste); return picks.every(id => DISHES[id] && plate(DISHES[id], taste, off)); };

const sum = (items, i) => items.reduce((total, x) => total + FOODS[x.food][i] * x.amount / 100, 0);
const facts = items => ({ protein: sum(items, 1), fat: sum(items, 2), carbs: sum(items, 3), kcal: sum(items, 4) });

/**
 * День из блюд picks под цель {kcal, protein, fat, carbs}. Граммы меняем по одному шагу, пока день приближается к цели,
 * и следим, чтобы порции не уходили далеко от обычных. Ответ: {meals: [{name, dish, title, items, swaps, gone, traces, ...}], total}.
 */
export function buildDay(goal, picks, taste = {}) {
  const off = bannedFoods(taste), names = planOf(taste.diet)[picks.length], ready = picks.map(id => plate(DISHES[id], taste, off)), plates = ready.map(({ items }) => items.map(x => ({ ...x, amount: x.base })));
  const all = plates.flat(), loose = all.filter(x => x.high > x.low), usual = goal.kcal / Math.max(1, sum(all, 4));
  for (const x of loose) if (!['banana', 'egg'].includes(x.food)) x.high *= Math.min(1.7, Math.max(1, usual * 1.15)); // большому едоку и порции большие
  const miss = () => {
    const now = facts(all), part = key => (now[key] - goal[key]) / Math.max(goal[key], key === 'carbs' ? goal.kcal * 0.04 : 1); // на кето углеводов мало, и пара граммов не должна решать всё
    // Белок ниже цели хуже, чем выше. Калории важнее всего. У подростков норма белка это нижняя граница: ради неё калории не урезаем
    return 30 * part('kcal') ** 2 + (part('protein') < 0 ? 12 : goal.teen ? 0.3 : 3) * part('protein') ** 2 + 4 * part('fat') ** 2 + 4 * part('carbs') ** 2
      + 0.08 * loose.reduce((total, x) => total + ((x.amount - x.base * usual) / (x.high - x.low)) ** 2, 0);
  };
  let best = miss();
  for (let turn = 0; turn < 400; turn++) {
    let move = null;
    const attempt = change => { change.forEach(([x, by]) => { x.amount += by; }); const value = miss(); if (value < best - 1e-9 && change.every(([x]) => x.amount >= x.low && x.amount <= x.high)) [best, move] = [value, change]; change.forEach(([x, by]) => { x.amount -= by; }); };
    for (const x of loose) for (const sign of [1, -1]) attempt([[x, sign * stepOf(x.food)]]);
    if (!move) for (const x of loose) for (const y of loose) if (x !== y) attempt([[x, stepOf(x.food)], [y, -stepOf(y.food)]]); // замена одного другим
    if (!move) break;
    move.forEach(([x, by]) => { x.amount += by; });
  }
  const meals = plates.map((items, i) => {
    const { swaps, gone } = ready[i], dish = DISHES[picks[i]], main = items[0], eaten = items.filter(x => x.amount > 0), now = new Map(items.map(x => [x.from ?? x.food, x.food]));
    return { name: names[i][0], dish, title: titleOf(dish, food => now.get(food)) || dish.name, art: main.from === dish.items[0].food ? PRODUCTS[main.food].art : dish.art, swaps, gone, traces: tracesOf(eaten, taste), items: eaten.map(x => ({ food: x.food, from: x.from ?? x.food, core: x.core, name: FOODS[x.food][0], amount: amountText(x) })), ...facts(eaten) };
  });
  return { meals, total: facts(all) };
}

/** Где на упаковке надо проверить следы того, что человеку нельзя: [[продукт, [аллергены]]]. */
const tracesOf = (items, { allergy = [] }) => items.map(x => [x.food, PRODUCTS[x.food].may.filter(key => allergy.includes(key) && ALLERGENS[key])]).filter(([, keys]) => keys.length);

const amountText = ({ food, amount }) => food === 'egg' ? `${amount / EGG} шт.` : PRODUCTS[food].kind === 'milk' || food === 'kefir' ? `${amount} мл` : `${amount} г`;

/** Хватает ли в дне белка и калорий: на сколько не дотянули, если заметно. */
export function shortage(total, goal) {
  const kcal = goal.kcal - total.kcal, protein = goal.protein - total.protein;
  return { kcal: kcal > goal.kcal * 0.05 ? Math.round(kcal / 10) * 10 : 0, protein: protein > goal.protein * 0.08 ? Math.round(protein / 5) * 5 : 0 };
}

/** Блюда на день: каждый день другие, без повторов. turn сдвигает выбор, если человек попросил другой день. */
export function pickDay(count, taste, seed) {
  const diet = taste?.diet, used = new Set(), first = best(diet), plan = planOf(diet)[count];
  return plan.map(([, slot], i) => {
    const all = options(slot, taste), own = all.filter(x => first.includes(x.id)), list = own.length > plan.filter(x => x[1] === slot).length ? own : all;
    for (let n = 0; n < list.length; n++) { const { id } = list[(seed * (slot === 'main' ? 3 : 1) + i * 5 + n) % list.length]; if (!used.has(id)) { used.add(id); return id; } }
    return list[0].id;
  });
}

/** Следующее блюдо для замены: то, чего сегодня ещё нет. */
export function another(picks, i, taste) {
  const list = options(DISHES[picks[i]].slot, taste), at = list.findIndex(x => x.id === picks[i]);
  for (let n = 1; n < list.length; n++) { const { id } = list[(at + n) % list.length]; if (!picks.includes(id)) return id; }
  return picks[i];
}

// ---------- Разные дни ----------
const SWING = 0.14, MIN_CARBS = 100; // разница между днями: доля калорий; меньше 100 г углеводов в день отдыха не оставляем
/** trade: в день отдыха часть углеводов заменяют жиры. Делит недельную норму: в тренировочный день больше углеводов, в день отдыха меньше, за неделю выходит столько же. null, если делить нечего. */
export function splitNorm(norm, trainings, swing = SWING, trade = false) {
  if (!(trainings >= 1 && trainings <= 6)) return null;
  const rest = 7 - trainings, floor = Math.max(norm.rest, 1200), room = Math.max(0, Math.min(norm.kcal - floor, (norm.carbs - MIN_CARBS) * 4));
  const wide = Math.min(norm.kcal * swing, room * 7 / trainings), less = Math.round(wide * trainings / 7 / 20) * 5; // г углеводов
  if (less < 10) return null;
  const more = Math.round(less * rest / trainings / 5) * 5, extra = trade ? Math.round(less * 4 / 9 / 2 / 5) * 5 : 0, spare = Math.min(norm.fat * 0.2, extra * rest / trainings);
  const day = (carbs, fat) => ({ ...norm, carbs: norm.carbs + carbs, fat: norm.fat + fat, kcal: Math.round((norm.kcal + carbs * 4 + fat * 9) / 10) * 10 });
  return { train: day(more, -Math.round(spare / 5) * 5), rest: day(-less, Math.round(spare * trainings / rest / 5) * 5), trainings };
}
