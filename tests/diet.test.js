// Поправка нормы по весам, желаемый вес, разные дни и готовое меню.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { born } from '../js/domain.js';
import { ACTIVITY, emptyFood, foodNorm, tooYoung } from '../js/food.js';
import { AVOID, another, buildDay, mealCount, options, pickDay, plate, shortage, splitNorm } from '../js/menu.js';
import { dishes } from '../js/dishes.js';
import { PRODUCTS } from '../js/products.js';
import { check, dayOf, forecast, record, smooth, suspicious, targetFault, timeOf } from '../js/weight.js';
import { DIETS, GROUPS, REFUSED } from '../js/diets.js';
import { newCoach } from './helpers.js';

const man = { sex: 'male', age: 28, weight: 88, level: 'intermediate' }, woman = { sex: 'female', age: 30, weight: 62, level: 'beginner' };
const set = extra => ({ ...emptyFood(), height: 180, since: 0, ...extra });
/** Вес раз в три дня с ровным изменением, кг в неделю. */
const scale = (from, rate, days = 28) => Array.from({ length: Math.floor(days / 3) + 1 }, (_, i) => [i * 3, from + rate / 7 * i * 3]);

test('поправка идёт в нужную сторону и небольшими шагами', () => {
  const slow = check(man, set({ goal: 'cut' }), scale(88, 0), 28);
  assert.equal(slow.kind, 'change');
  assert.ok(slow.step < 0 && slow.step >= -160);
  assert.equal(check(man, set({ goal: 'gain' }), scale(88, 0), 28).kind, 'unsure');
  const gain = check(man, set({ goal: 'gain', fresh: false }), scale(88, 0), 28);
  assert.ok(gain.kind === 'change' && gain.step > 0 && gain.step <= 180);
  const fast = check(man, set({ goal: 'cut' }), scale(88, -1.4), 28);
  assert.ok(fast.kind === 'change' && fast.step > 0 && fast.fast);
  assert.equal(check(man, set({ goal: 'keep' }), scale(88, 0), 28).kind, 'ok');
  const { pace } = foodNorm(man, set({ goal: 'cut' }));
  assert.equal(check(man, set({ goal: 'cut' }), scale(88, pace), 28).kind, 'ok');
});

test('пока данных мало, норму не трогаем', () => {
  const food = set({ goal: 'cut' });
  assert.equal(check(man, food, [], 0).kind, 'wait');
  assert.equal(check(man, food, scale(88, 0, 12), 12).kind, 'wait');
  assert.equal(check(man, food, [[8, 88], [27, 88]], 28).kind, 'wait');
  assert.equal(check(man, food, scale(88, 0, 24), 24).kind, 'change');
  assert.equal(check(woman, { ...food, height: 168 }, scale(62, 0, 24), 24).kind, 'wait'); // цикл держит воду, ждём дольше
  assert.equal(check(man, { ...food, careful: true }, scale(88, 0), 28), null);
  assert.equal(check({ ...man, age: 12 }, food, scale(88, 0), 28), null);
});

test('поправки никогда не уводят норму ниже безопасной границы', () => {
  for (const sex of ['male', 'female']) for (const age of [18, 40, 70]) for (const weight of [48, 65, 90, 130]) for (const height of [155, 175, 195]) for (const activity in ACTIVITY) for (const goal of ['cut', 'keep', 'gain']) {
    const person = { sex, age, weight, level: 'beginner' };
    let food = set({ height, activity, goal });
    for (let turn = 0; turn < 8; turn++) { // вес стоит или растёт, сколько ни убавляй
      const answer = check(person, food, scale(weight, 0.4), 28);
      if (answer?.kind !== 'change') break;
      food = { ...food, adjust: food.adjust + answer.shift, fresh: false };
    }
    const norm = foodNorm(person, food);
    if (norm.kind !== 'norm') continue;
    assert.ok(norm.kcal >= norm.rest - 5, JSON.stringify({ person, food, norm }));
    if (goal === 'cut') assert.ok(norm.kcal >= 1200 || norm.kcal >= norm.keep - 5);
  }
});

test('желаемый вес: срок не заставляет худеть быстрее, а дальний срок смягчает норму', () => {
  const plain = foodNorm(man, set({ goal: 'cut', target: 80 })), rush = foodNorm(man, set({ goal: 'cut', target: 80, by: 20 })), slow = foodNorm(man, set({ goal: 'cut', target: 80, by: 300 }));
  assert.equal(rush.kcal, plain.kcal);
  assert.ok(slow.kcal > plain.kcal && slow.kcal < slow.keep);
  const free = forecast(man, set({ goal: 'cut', target: 80 }), 0), late = forecast(man, set({ goal: 'cut', target: 80, by: 300 }), 0);
  assert.ok(free.day > 90 && free.day < 200, String(free.day));
  assert.ok(Math.abs(late.day - 300) < 15, String(late.day));
  assert.ok(forecast(man, set({ goal: 'gain', target: 92 }), 0).day > 60);
  assert.equal(targetFault(man, set({ goal: 'cut', target: 90 })), 'side');
  assert.equal(targetFault(man, set({ goal: 'cut', target: 55 })), 'thin');
  assert.equal(targetFault(man, set({ goal: 'gain', target: 80 })), 'side');
  assert.equal(forecast(man, set({ goal: 'cut', target: 55 }), 0), null);
});

test('записи веса: одна на день, опечатка заметна, линия без скачков', () => {
  assert.deepEqual(record([[1, 80], [3, 81]], 3, 80.5), [[1, 80], [3, 80.5]]);
  assert.ok(suspicious([[1, 82.5]], 5, 28.5) && !suspicious([[1, 82.5]], 5, 81));
  assert.ok(Math.abs(smooth([[0, 80], [1, 82]])[1][1] - 80) < 0.4);
  assert.equal(dayOf(timeOf(20000)), 20000);
});

test('разные дни за неделю дают ту же норму', () => {
  for (const goal of ['cut', 'keep', 'gain']) for (let n = 1; n <= 6; n++) {
    const norm = foodNorm(man, set({ goal })), days = splitNorm(norm, n);
    assert.ok(days.train.kcal > norm.kcal && days.rest.kcal < norm.kcal && days.rest.kcal >= norm.rest);
    assert.ok(Math.abs(days.train.kcal * n + days.rest.kcal * (7 - n) - norm.kcal * 7) <= 7 * 25, `${goal} ${n}`);
    assert.equal(days.train.protein, days.rest.protein);
  }
  assert.equal(splitNorm(foodNorm(man, set({})), 7), null);
});

test('блюда нарисованы, а рецепты есть в базе', () => {
  const cards = new Set(JSON.parse(readFileSync(new URL('../data/base-food.json', import.meta.url))).map(x => x.id));
  for (const x of dishes) {
    assert.ok(existsSync(new URL(`../img/food/${x.art}.svg`, import.meta.url)), x.id);
    assert.ok(x.card ? cards.has(x.card) : x.how, x.id);
  }
});

test('день сходится с нормой, что бы человек ни исключил', () => {
  const people = [[man, 'cut'], [man, 'gain'], [woman, 'cut'], [woman, 'keep'], [{ ...man, weight: 98, level: 'beginner' }, 'gain']], keys = Object.keys(AVOID);
  let days = 0, short = 0;
  for (const avoid of [[], ...keys.map(x => [x]), ['meat', 'bird'], ['meat', 'bird', 'fish'], ['dairy', 'egg'], ['fish', 'nuts']]) for (const [person, goal] of people) for (let seed = 0; seed < 5; seed++) {
    const norm = foodNorm(person, set({ goal, height: person.sex === 'male' ? 182 : 167 })), picks = pickDay(mealCount(norm.kcal), { avoid }, seed), { meals, total } = buildDay(norm, picks, { avoid });
    assert.equal(new Set(picks).size, picks.length);
    const banned = avoid.flatMap(x => AVOID[x][1]);
    for (const { dish, items } of meals) assert.ok(items.every(x => !banned.includes(x.food)), dish.id);
    assert.ok(Math.abs(total.kcal / norm.kcal - 1) < 0.08, `${avoid} ${goal} ${seed}: ${Math.round(total.kcal)} из ${norm.kcal}`);
    days++;
    if (shortage(total, norm).protein) short++;
  }
  assert.ok(short / days < 0.05, `белка мало в ${short} днях из ${days}`);
  const picks = pickDay(4, {}, 1), next = another(picks, 1, {});
  assert.ok(!picks.includes(next) && options('main', {}).some(x => x.id === next));
});

test('тренер ведёт вес, поправку и меню в дневнике', () => {
  const { coach, clock } = newCoach({ weight: 88 }), { diet } = coach;
  assert.equal(diet.on, false);
  diet.turn(true);
  assert.equal(diet.on, false);
  diet.set({ height: 182, activity: 'mid' });
  diet.set({ goal: 'cut' });
  diet.set({ target: 80 });
  const before = diet.norm.kcal;
  for (let i = 0; i < 9; i++) { diet.weigh(88); clock.now += 3 * 864e5; }
  assert.equal(diet.check.kind, 'change');
  diet.answer(true);
  assert.ok(diet.norm.kcal < before);
  assert.equal(diet.food.log.length, 1);
  assert.equal(diet.check.kind, 'wait');
  assert.equal(coach.state.user.weight, 88);
  const { picks } = diet;
  diet.swap(1);
  assert.notDeepEqual(diet.picks, picks);
  assert.ok(diet.toggle('fish') && diet.toggle('bird') && diet.toggle('meat'));
  assert.ok(diet.toggle('beans'));
  assert.equal(diet.toggle('egg'), false);
  diet.set({ activity: 'high' });
  assert.equal(diet.food.adjust, 0);
  coach.saveUser({ weight: 87 });
  assert.equal(diet.weights.at(-1)[1], 87);
});

test('каждая диета: калории под цель, белка не меньше, запретного нет, день собирается', () => {
  const cards = new Map(JSON.parse(readFileSync(new URL('../data/base-food.json', import.meta.url))).map(x => [x.id, x]));
  assert.deepEqual(GROUPS.flatMap(x => x[1]).sort(), Object.keys(DIETS).sort());
  for (const [id] of REFUSED) assert.ok(cards.has(id), id);
  for (const [key, x] of Object.entries(DIETS)) {
    assert.ok(cards.has(x.card), x.card);
    const own = ['morning', 'main', 'snack'].flatMap(slot => options(slot, { diet: key }));
    for (const id of x.best.split(' ').filter(Boolean)) assert.ok(own.some(d => d.id === id), `${key}: ${id}`);
    for (const dish of own) assert.ok(!plate(dish, { diet: key }).items.some(part => x.ban.includes(part.food)), `${key}: ${dish.id}`);
    for (const person of [man, woman]) for (const goal of x.goal ? [x.goal] : ['cut', 'keep', 'gain']) {
      const usual = foodNorm(person, set({ goal })), norm = foodNorm(person, set({ goal, diet: key, dietSince: 0 }), 0);
      assert.equal(norm.kcal, usual.kcal);
      assert.ok(norm.protein >= usual.protein, key);
      assert.ok(Math.abs(norm.protein * 4 + norm.fat * 9 + norm.carbs * 4 - norm.kcal) < 45, key);
      if (key !== 'keto') assert.ok(norm.carbs >= 95, `${key}: ${norm.carbs}`);
      for (const seed of [0, 5]) {
        const { total, meals } = buildDay(norm, pickDay(mealCount(norm.kcal, null, key), { diet: key }, seed), { diet: key }), lack = shortage(total, norm);
        assert.ok(!meals.some(meal => meal.items.some(({ food }) => x.ban.includes(food))), key);
        assert.ok(Math.abs(total.kcal / norm.kcal - 1) < 0.05 && !lack.protein, `${key} ${goal} ${total.kcal} из ${norm.kcal}`);
      }
    }
  }
});

test('сушка с перерывами: шесть недель дефицита, неделя поддержания, вес в это время не сверяем', () => {
  const food = set({ goal: 'cut', diet: 'breaks', dietSince: 0 }), at = day => foodNorm(man, food, day);
  assert.ok(at(41).kcal < at(42).kcal && at(42).kcal === at(48).kcal && at(49).kcal === at(0).kcal);
  assert.equal(at(42).pause.end, 48);
  assert.equal(check(man, food, scale(88, -0.5, 45), 45).kind, 'pause');
  assert.equal(check(man, food, scale(88, -0.5, 50), 50).kind, 'wait');
});

test('подросток: сушки и строгих диет нет, меню собирается, ниже нормы возраста не уходим', async () => {
  const strict = Object.keys(DIETS).filter(key => tooYoung(key, 15)), open = Object.keys(DIETS).filter(key => !strict.includes(key));
  assert.deepEqual(open.sort(), ['dash', 'japan', 'med', 'north']);
  assert.ok(Object.keys(DIETS).every(key => !tooYoung(key, 18)));
  for (const sex of ['male', 'female']) for (const age of [13, 15, 17]) {
    const { coach, clock } = newCoach({ sex, weight: 58, birth: 2026 - age }), { diet } = coach;
    assert.ok(!diet.watches);
    diet.turn(true);
    assert.ok(diet.on && diet.watches && !diet.overdue);
    for (const goal of ['keep', 'gain']) for (const key of [null, ...open]) {
      diet.set({ goal });
      if (key) assert.equal(diet.refusal(key), null);
      diet.follow(key);
      for (let turn = 0; turn < 5; turn++, diet.shuffle()) {
        const { total, goal: day } = diet.meals;
        assert.ok(Math.abs(total.kcal / day.kcal - 1) < 0.05 && !shortage(total, day).protein, `${sex} ${age} ${goal} ${key}: ${total.kcal} из ${day.kcal}`);
      }
    }
    diet.follow(null);
    diet.set({ goal: 'keep', split: true });
    assert.ok(diet.split.rest.kcal >= diet.norm.kcal * 0.89);
    for (const key of strict) {
      assert.equal(diet.refusal(key), 'age');
      diet.follow(key);
      assert.equal(diet.food.diet, null, key);
    }
    diet.set({ goal: 'cut' });
    assert.equal(diet.food.goal, 'keep');
    // Растёт: норму не снижаем. Худеет: предлагаем прибавить
    const { kcal } = diet.norm;
    for (let i = 0; i < 9; i++) { diet.weigh(58 + i * 0.4); clock.now += 4 * 864e5; }
    assert.equal(diet.check.kind, 'grow');
    diet.answer(true);
    assert.equal(diet.norm.kcal, kcal);
    diet.turn(true);
    for (let i = 0; i < 9; i++) { diet.weigh(61 - i * 0.4); clock.now += 4 * 864e5; }
    assert.ok(diet.check.kind === 'change' && diet.check.step > 0);
    diet.answer(true);
    assert.ok(diet.norm.kcal > kcal);
  }
});

test('взрослому на сушке поправили возраст на 15 лет: сушка и кето пропадают', () => {
  const { coach } = newCoach({ weight: 70 }), { diet } = coach;
  diet.turn(true);
  diet.set({ height: 175, goal: 'cut', target: 60 });
  diet.follow('keto');
  coach.saveUser(born(15, coach.now()));
  assert.deepEqual([diet.food.goal, diet.food.diet, diet.food.target, diet.norm.kcal, diet.fault, diet.forecast], ['keep', null, null, 2900, null, null]);
});

test('всё, что названо в блюде, в нём есть, а диеты знают только настоящие продукты', () => {
  const words = { орех: ['walnut', 'almond', 'peanut', 'hazel', 'cashew'], сыр: ['cheese', 'curd'], хлеб: ['rye', 'whole', 'ricecake'], яйц: ['egg'], протеин: ['whey', 'soyprot'], авокадо: ['avocado'], тофу: ['tofu'], творог: ['curd', 'curd0'], картоф: ['potato'], банан: ['banana'], яблок: ['apple'], маслин: ['olives'], миндал: ['almond'], хлопь: ['oats'] };
  for (const dish of dishes) for (const [word, ids] of Object.entries(words)) {
    if (dish.name.toLowerCase().includes(word)) assert.ok(dish.items.some(x => ids.includes(x.food) && x.low > 0), `${dish.name}: ${word}`);
  }
  for (const [key, x] of Object.entries(DIETS)) for (const id of x.ban) assert.ok(PRODUCTS[id], `${key}: ${id}`);
});
