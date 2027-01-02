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
    const { swaps, gone } = ready[i], dish = DISHES[picks[i]], eaten = items.filter(x => x.amount > 0);
    return { name: names[i][0], dish, ...faceOf(dish, items), swaps, gone, traces: tracesOf(eaten, taste), items: eaten.map(x => ({ food: x.food, from: x.from ?? x.food, core: x.core, name: FOODS[x.food][0], amount: amountText(x) })), ...facts(eaten) };
  });
  return { meals, total: facts(all) };
}

/** Название и рисунок блюда с учётом замен. */
function faceOf(dish, items) {
  const main = items[0], now = new Map(items.map(x => [x.from ?? x.food, x.food]));
  return { title: titleOf(dish, food => now.get(food)) || dish.name, art: main.from === dish.items[0].food ? PRODUCTS[main.food].art : dish.art };
}
/** День коротко, без граммов: [{name, title, art}]. */
export function outline(picks, taste) {
  const off = bannedFoods(taste), names = planOf(taste.diet)[picks.length];
  return picks.map((id, i) => ({ name: names[i][0], ...faceOf(DISHES[id], plate(DISHES[id], taste, off).items) }));
}

/** Где на упаковке надо проверить следы того, что человеку нельзя: [[продукт, [аллергены]]]. */
const tracesOf = (items, { allergy = [] }) => items.map(x => [x.food, PRODUCTS[x.food].may.filter(key => allergy.includes(key) && ALLERGENS[key])]).filter(([, keys]) => keys.length);

const amountText = ({ food, amount }) => food === 'egg' ? `${amount / EGG} шт.` : PRODUCTS[food].kind === 'milk' || food === 'kefir' ? `${amount} мл` : `${amount} г`;

/** Хватает ли в дне белка и калорий: на сколько не дотянули, если заметно. */
export function shortage(total, goal) {
  const kcal = goal.kcal - total.kcal, protein = goal.protein - total.protein;
  return { kcal: kcal > goal.kcal * 0.05 ? Math.round(kcal / 10) * 10 : 0, protein: protein > goal.protein * 0.08 ? Math.round(protein / 5) * 5 : 0 };
}

// ---------- Блюда по дням ----------
const WEEK = 7, GAP = 6; // дней; характерные блюда диеты повторяем примерно раз в GAP дней
const PROTEIN = { red: 'red', bird: 'bird', fish: 'fish', sea: 'fish' };
/** На чём держится блюдо: [мясо, птица, рыба или что-то ещё, сам продукт]. По этому чередуем дни. */
function baseOf({ slot, items }) {
  const main = items.find(x => PROTEIN[PRODUCTS[x.food].kind])?.food, { kind } = PRODUCTS[main ?? items[0].food];
  return [PROTEIN[kind] ?? (slot === 'main' ? 'plant' : kind), main ?? items[0].food];
}
/** Складывает списки в один так, чтобы каждый растянулся на всю длину. Списки начинаются с разных мест, иначе короткие сбились бы в кучу. */
const spread = lists => lists.flatMap((list, i) => list.map((x, n) => [(n + (i + 1) * 0.618 % 1) / list.length, x])).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
const group = (list, by) => { const groups = new Map(); for (const x of list) groups.set(by(x), [...groups.get(by(x)) ?? [], x]); return [...groups.values()]; };

/**
 * Круг блюд для одного приёма: дни идут по нему подряд, поэтому блюдо вернётся, только когда пройдут остальные.
 * Мясо, рыба, птица и остальное стоят вперемешку. Характерные для диеты блюда встречаются на круге несколько раз. perDay: сколько таких приёмов в дне.
 */
function circle(slot, taste, perDay) {
  const all = options(slot, taste), first = best(taste?.diet), own = all.filter(x => first.includes(x.id)), wanted = GAP * perDay;
  const often = own.length && own.length < wanted ? Math.max(1, Math.floor((all.length - own.length) / (wanted - own.length))) : 1;
  const families = group(own.length >= wanted ? own : all, x => baseOf(x)[0]).map(family => spread(group(family, x => baseOf(x)[1]).map(same => spread(same.map(x => Array(own.includes(x) ? often : 1).fill(x.id))))));
  return spread(families);
}

// Сытный ли день: белка должно хватить и на сушке, где его доля выше всего, а калорий на столько приёмов
const SHARE = 0.3, RICH_SHARE = 0.32, ENERGY = { 3: 1900, 4: 3000, 5: 3600 };
/** Что даёт блюдо, если налечь на белковые продукты, [ккал из белка, все ккал], и сколько в нём калорий самое большее. */
function powerOf({ items }) {
  const part = (i, take) => items.reduce((total, x) => total + FOODS[x.food][i] * take(x) / 100, 0), lean = x => FOODS[x.food][1] * 4 > FOODS[x.food][4] * 0.3 ? x.high : x.low;
  return [part(1, lean) * 4, part(4, lean), part(4, x => x.high)];
}

/**
 * Блюда на несколько дней: days это [[номер дня, сколько приёмов]], ответ: список блюд на каждый день.
 * День всегда выходит один и тот же, с какого бы дня ни смотреть. turn: какой по счёту вариант недели попросил человек.
 * kept: {день: блюда}, которые уже выбраны. Что из них теперь нельзя или не подходит по числу приёмов, меняем, остальное не трогаем.
 */
export function pickDays(days, taste = {}, kept = {}, turn = 0) {
  const off = bannedFoods(taste), share = DIETS[taste.diet]?.protein > 2 ? RICH_SHARE : SHARE, circles = new Map(), powers = new Map(), busy = new Set(), ready = new Map();
  const fits = id => DISHES[id] && plate(DISHES[id], taste, off), slotsOf = count => planOf(taste.diet)[count].map(([, slot]) => slot);
  const power = id => powers.get(id) ?? powers.set(id, powerOf(fits(id))).get(id);
  const hearty = picks => { const [protein, all, most] = [0, 1, 2].map(i => picks.reduce((total, id) => total + power(id)[i], 0)); return protein >= all * share && most >= ENERGY[picks.length]; };
  /** Весь круг для приёма i, начиная с места этого дня. */
  const from = (day, slots, i) => {
    const slot = slots[i], perDay = slots.filter(x => x === slot).length, key = slot + perDay, list = circles.get(key) ?? circles.set(key, circle(slot, taste, perDay)).get(key);
    const start = day * perDay + slots.slice(0, i).filter(x => x === slot).length + turn * (list.length > WEEK * perDay ? WEEK * perDay : 1);
    return list.map((_, n) => list[(start + n) % list.length]);
  };
  const first = (day, slots) => slots.reduce((picks, _, i) => { const list = from(day, slots, i); return [...picks, list.find(id => !picks.includes(id)) ?? list[0]]; }, []);
  /** День, которого человек не касался. Если он выходит не сытным, меняем одно блюдо, начиная с ужина, на то, чего нет в соседних днях. */
  const fresh = (day, slots) => {
    const picks = first(day, slots);
    if (hearty(picks)) return picks;
    const near = new Set([day - 1, day, day + 1].flatMap(x => first(x, slots)));
    return slots.map((_, i) => i).reverse().flatMap(i => from(day, slots, i).filter(id => !near.has(id)).map(id => picks.map((old, n) => n === i ? id : old))).find(hearty) ?? picks;
  };
  /** День, который человек менял: его блюда остаются на своих местах, на свободные ставим то, чего на неделе ещё нет. */
  const mended = (day, slots, was) => {
    const left = [...new Set(was)].filter(fits), take = (slot, i) => { const at = left.findIndex(id => DISHES[id].slot === slot && (was.length !== slots.length || id === was[i])); return at < 0 ? null : left.splice(at, 1)[0]; };
    const picks = slots.map(take);
    picks.forEach((id, i) => { if (!id) { const list = from(day, slots, i); picks[i] = list.find(x => !busy.has(x) && !picks.includes(x)) ?? list.find(x => !picks.includes(x)) ?? list[0]; } });
    return picks;
  };
  // Сначала дни, которые ни от чего не зависят, потом остальные: так блюда повторяются реже
  const saved = new Map(days.map(([day]) => [day, (kept[day] ?? []).filter(fits)])), put = (day, picks) => { ready.set(day, picks); picks.forEach(id => busy.add(id)); };
  saved.forEach(list => list.forEach(id => busy.add(id)));
  for (const [day, count] of days) if (!saved.get(day).length) put(day, fresh(day, slotsOf(count)));
  for (const [day, count] of days) if (saved.get(day).length) put(day, mended(day, slotsOf(count), kept[day]));
  return days.map(([day]) => ready.get(day));
}
export const pickDay = (count, taste, day) => pickDays([[day, count]], taste)[0];

const ENOUGH = 5; // столько свободных блюд хватает, чтобы не предлагать то, что уже есть на неделе
/** Следующее блюдо для замены: то, чего нет в этом дне, а если есть из чего выбрать, то и на всей неделе (busy). */
export function another(picks, i, taste, busy = []) {
  const list = options(DISHES[picks[i]].slot, taste).map(x => x.id), at = list.indexOf(picks[i]), next = list.map((_, n) => list[(at + 1 + n) % list.length]).filter(id => !picks.includes(id)), free = next.filter(id => !busy.includes(id));
  return (free.length >= ENOUGH ? free : next)[0] ?? picks[i];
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
