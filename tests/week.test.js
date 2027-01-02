// Меню на неделю: стабильность, разнообразие, замены и запреты.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DIETS } from '../js/diets.js';
import { DISHES } from '../js/dishes.js';
import { emptyFood } from '../js/food.js';
import { bannedFoods, mealChoices, options, pickDay, pickDays, plate } from '../js/menu.js';
import { PRODUCTS } from '../js/products.js';
import { timeOf } from '../js/weight.js';
import { newCoach } from './helpers.js';

const START = 20450, week = (count, from = START) => Array.from({ length: 7 }, (_, i) => [from + i, count]);
const eater = (food = {}, user = {}) => { const { coach, clock } = newCoach({ weight: 82, ...user }); coach.state.food = { ...emptyFood(), height: 182, ...food }; return { coach, clock, diet: coach.diet }; };
const all = diet => diet.week.map(x => x.picks);

test('день один и тот же, с какого бы дня ни смотреть', () => {
  for (const diet of [null, ...Object.keys(DIETS)]) for (const count of mealChoices(diet)) {
    const days = pickDays(week(count), { diet });
    days.forEach((picks, i) => assert.deepEqual(pickDay(count, { diet }, START + i), picks, `${diet} ${count} ${i}`));
  }
});

test('блюда не надоедают: за неделю не чаще двух раз и никогда два дня подряд', () => {
  for (const count of [3, 4, 5]) for (let from = START; from < START + 60; from++) {
    const days = pickDays(week(count, from), {}), often = new Map();
    for (const id of days.flat()) often.set(id, (often.get(id) ?? 0) + 1);
    assert.ok(Math.max(...often.values()) <= 2, `${count} ${from}`);
    days.forEach((picks, i) => assert.ok(new Set(picks).size === picks.length && !days[i - 1]?.some(id => picks.includes(id))));
    const fish = days.flat().filter(id => DISHES[id].slot === 'main' && DISHES[id].items.some(x => ['fish', 'sea'].includes(PRODUCTS[x.food].kind)));
    assert.ok(fish.length >= 2, `рыбы мало: ${count} ${from}`);
  }
});

test('наутро неделя остаётся на месте и добавляется новый день', () => {
  const { diet, clock } = eater();
  diet.swap(1, diet.today + 2);
  const before = all(diet);
  clock.now += 864e5;
  assert.deepEqual(all(diet).slice(0, 6), before.slice(1));
  assert.equal(diet.week.length, 7);
});

test('замена меняет одно блюдо одного дня и даёт то, чего на неделе нет', () => {
  const { diet } = eater(), day = diet.today + 3, before = all(diet);
  diet.swap(1, day);
  const after = all(diet);
  before.forEach((picks, d) => picks.forEach((id, i) => assert.equal(after[d][i] !== id, d === 3 && i === 1)));
  assert.ok(!before.flat().includes(after[3][1]));
  diet.shuffle(day);
  const other = all(diet);
  assert.ok(other[3].every((id, i) => id !== after[3][i]));
  assert.deepEqual(other.toSpliced(3, 1), after.toSpliced(3, 1));
});

test('другим блюдом можно дойти до любого, даже когда выбор мал', () => {
  for (const diet of ['vegan', 'keto', 'vegetarian']) {
    const { diet: eats } = eater({ diet, dietSince: 0, meals: 4 }), seen = new Set();
    for (let n = 0; n < 40; n++) { seen.add(eats.picks[1]); eats.swap(1); }
    assert.ok(seen.size >= options('main', eats.taste).length - 1, `${diet}: ${seen.size}`);
  }
});

test('новая неделя целиком другая, а свои замены в ней не остаются', () => {
  const { diet } = eater();
  assert.equal(diet.touched, false);
  diet.swap(0, diet.today + 1);
  assert.equal(diet.touched, true);
  const before = all(diet);
  diet.shuffleWeek();
  assert.equal(diet.touched, false);
  assert.ok(all(diet).every((picks, d) => picks.every((id, i) => id !== before[d][i])));
});

test('запрет меняет только блюда, которые не подходят', () => {
  const { diet } = eater(), before = all(diet);
  for (const ban of [() => diet.toggleAllergy('fish'), () => diet.toggleFood('beef'), () => diet.toggle('egg')]) {
    const was = all(diet);
    ban();
    const off = bannedFoods(diet.taste), now = all(diet);
    for (const id of now.flat()) assert.ok(!plate(DISHES[id], diet.taste).items.some(x => off.has(x.food)), id);
    was.forEach((picks, d) => picks.forEach((id, i) => plate(DISHES[id], diet.taste) && assert.equal(now[d][i], id)));
    for (const picks of now) assert.equal(new Set(picks).size, picks.length);
  }
  assert.notDeepEqual(all(diet), before);
});

test('другое число приёмов пищи оставляет выбранные блюда', () => {
  const { diet } = eater({ meals: 4 });
  diet.swap(1, diet.today + 1);
  const [, [morning, lunch, , dinner]] = all(diet);
  diet.set({ meals: 3 });
  assert.deepEqual(all(diet)[1], [morning, lunch, dinner]);
  diet.set({ meals: 5 });
  const five = all(diet)[1];
  assert.deepEqual([five[0], five[2], five[4]], [morning, lunch, dinner]);
  assert.ok(five.every(id => DISHES[id]));
});

test('разные дни: тренировок в неделю столько, сколько в плане, и любой день можно поправить', () => {
  const { diet } = eater({ split: true, activity: 'mid' }), { split } = diet;
  for (const { goal, training } of diet.week) assert.equal(goal.kcal, split[training ? 'train' : 'rest'].kcal);
  assert.equal(diet.week.slice(1).filter(x => x.training).length, diet.week.slice(1).filter(x => [1, 3, 5].includes(new Date(timeOf(x.day)).getDay())).length);
  const day = diet.today + 2, was = diet.trains(day);
  diet.choose(!was, day);
  assert.equal(diet.trains(day), !was);
  assert.equal(diet.mealsOn(day).goal.kcal, split[was ? 'rest' : 'train'].kcal);
});

test('перерыв в сушке попадает на свои дни, а срок цели не раздувает норму следующих дней', () => {
  const { diet } = eater({ goal: 'cut', diet: 'breaks' });
  diet.coach.state.food.dietSince = diet.today - 40; // через два дня неделя поддержания
  const kcal = diet.week.map(x => x.goal.kcal);
  assert.ok(kcal[0] === kcal[1] && kcal[2] > kcal[1] && kcal[6] === kcal[2]);
  const { diet: soon } = eater({ goal: 'cut', target: 81.5 });
  soon.set({ by: soon.today + 20 });
  assert.equal(new Set(soon.week.map(x => x.goal.kcal)).size, 1);
});

test('прошедшие дни не копятся, испорченная запись меню не ломает', () => {
  const { diet, clock, coach } = eater();
  for (let i = 0; i < 20; i++) { diet.shuffle(diet.today + 6); diet.choose(true, diet.today + 6); clock.now += 864e5; }
  assert.ok(Object.keys(coach.state.food.week.days).length <= 7 && Object.keys(coach.state.food.gym).length <= 7);
  coach.state.food.week = { turn: 2, days: { [diet.today]: ['нет такого', 'losos', 'losos'], [diet.today + 1]: [] } };
  assert.equal(diet.week.length, 7);
  assert.ok(diet.picks.includes('losos') && new Set(diet.picks).size === diet.picks.length);
  coach.state.eats = { allergy: ['milk', 'egg', 'fish', 'nuts'], off: [], mine: {} };
  diet.follow('keto');
  assert.deepEqual([diet.week, diet.meals], [null, null]);
});
