// Питание: связность данных, поиск, цифры и безопасность личной нормы.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { ACTIVITY, GOALS, PROOF, TOPICS, emptyFood, foodNames, foodNorm, restEnergy, shares } from '../js/food.js';
import { index, search } from '../js/search.js';

const foods = JSON.parse(readFileSync(new URL('../data/base-food.json', import.meta.url)));
const drawn = name => existsSync(new URL(`../img/food/${name}.svg`, import.meta.url));
const entries = index(foods, foodNames), first = query => search(entries, query).items[0]?.id;
const energy = ({ protein, fat, carbs }) => protein * 4 + fat * 9 + carbs * 4;

test('карточки питания полные и связаны друг с другом', () => {
  const ids = new Set(foods.map(x => x.id));
  assert.equal(ids.size, foods.length);
  for (const topic in TOPICS) assert.ok(foods.some(x => x.topic === topic) && drawn(TOPICS[topic][2]), topic);
  for (const x of foods) {
    assert.ok(TOPICS[x.topic] && x.name && x.lead && x.parts.length, x.id);
    assert.ok(!x.proof || PROOF[x.proof], x.id);
    assert.ok(x.src.length && x.src.every(([name, url]) => name && /^https:\/\/[^\s)]+$/.test(url)), `${x.id}: источники`);
    for (const id of x.see) assert.ok(ids.has(id) && id !== x.id, `${x.id}: ${id}`);
    for (const art of [x.art, ...x.parts.flatMap(part => [...part.foods ?? [], ...(part.day ?? []).map(meal => [meal.art])].map(([name]) => name))]) assert.ok(drawn(art), `${x.id}: нет рисунка ${art}`);
    if (x.macros) assert.equal(x.macros.reduce((a, b) => a + b), 100, `${x.id}: доли`);
  }
});

test('калории сходятся с белками, жирами и углеводами', () => {
  const close = (kcal, p, f, c, name, limit) => assert.ok(Math.abs(p * 4 + f * 9 + c * 4 - kcal) <= limit, `${name}: ${kcal} и ${Math.round(p * 4 + f * 9 + c * 4)}`);
  for (const x of foods) {
    for (const [name, p, f, c, kcal] of x.per ?? []) close(kcal, p, f, c, name, 45); // клетчатка и какао дают меньше 4 ккал на грамм
    if (x.dish) close(x.dish.kcal, x.dish.p, x.dish.f, x.dish.c, x.id, x.dish.kcal * 0.08);
  }
});

test('поиск по питанию понимает опечатки и обычные слова', () => {
  for (const [query, id] of [['диета самурая', 'samurai'], ['каспаров', 'samurai'], ['креотин', 'kreatin'], ['сушка', 'sushka'], ['набор масы', 'nabor'], ['интервальное голодание', '16-8'],
    ['бцаа', 'bcaa'], ['гречка', 'krupy'], ['средиземноморская', 'sredizemnomorskaya'], ['минтай', 'losos-i-ryba'], ['беременная', 'beremennost'], ['анорексия', 'komu-nelzya']]) assert.equal(first(query), id, query);
});

const man = { sex: 'male', age: 25, weight: 80, level: 'intermediate' }, woman = { sex: 'female', age: 30, weight: 60, level: 'beginner' };
const set = extra => ({ ...emptyFood(), height: 180, ...extra });

test('норма взрослого считается по Миффлину и активности', () => {
  assert.equal(restEnergy(man, 180), 1805);
  assert.equal(restEnergy(woman, 165), 1320.25);
  const keep = foodNorm(man, set({ goal: 'keep' }));
  assert.equal(keep.kcal, 2890);
  assert.equal(keep.protein, 130);
  const gain = foodNorm(man, set({ goal: 'gain' })), cut = foodNorm(man, set({ goal: 'cut' }));
  assert.ok(gain.kcal > keep.kcal && gain.kcal <= keep.kcal * 1.15);
  assert.ok(cut.kcal < keep.kcal && cut.protein > keep.protein);
});

test('норма не опускается ниже безопасной границы', () => {
  for (const sex of ['male', 'female']) for (const age of [18, 30, 50, 64, 65, 80]) for (const weight of [45, 60, 80, 110, 160]) for (const height of [150, 165, 180, 200])
    for (const activity in ACTIVITY) for (const goal in GOALS) {
      const norm = foodNorm({ sex, age, weight, level: 'beginner' }, { height, activity, goal, careful: false }), name = JSON.stringify({ sex, age, weight, height, activity, goal });
      if (norm.kind === 'thin') { assert.ok(goal === 'cut' && norm.bmi < 18.5, name); continue; }
      assert.equal(norm.kind, 'norm', name);
      assert.ok(norm.kcal >= norm.rest - 5, `${name}: ниже обмена покоя`);
      if (goal === 'cut') assert.ok(norm.keep - norm.kcal <= 505 && (norm.kcal >= 1200 || norm.kcal === norm.keep), name);
      assert.ok(Math.abs(energy(norm) - norm.kcal) <= 35, `${name}: ${norm.kcal} и ${energy(norm)}`);
      assert.equal(shares(norm).reduce((a, b) => a + b), 100);
    }
});

test('с 13 до 18 лет: средняя норма возраста, набор мягкий, сушки нет', () => {
  for (const sex of ['male', 'female']) for (let age = 13; age < 18; age++) for (const level of ['beginner', 'intermediate', 'advanced']) {
    const at = extra => foodNorm({ sex, age, weight: 60, level }, set(extra)), keep = at({}), gain = at({ goal: 'gain' }), name = `${sex} ${age} ${level}`;
    assert.equal(keep.kcal, { male: { 13: 2500, 14: 2500 }, female: { 13: 2300, 14: 2300 } }[sex][age] ?? { male: 2900, female: 2500 }[sex], name);
    assert.ok(gain.kcal > keep.kcal && gain.kcal <= keep.kcal * 1.1 + 5, name);
    assert.deepEqual(at({ goal: 'cut', target: 50, by: 90 }), keep, name);
    for (const adjust of [-600, -150]) assert.equal(at({ adjust }).kcal, keep.kcal, name);
    assert.equal(at({ adjust: 150 }).kcal, keep.kcal + 150);
    for (const norm of [keep, gain]) assert.ok(Math.abs(energy(norm) - norm.kcal) <= 35, name);
  }
  assert.deepEqual(foodNorm({ ...man, age: 15 }, set({ goal: 'gain', careful: true })), { kind: 'careful' });
});

test('до 13 лет и в особых случаях целей нет', () => {
  for (const sex of ['male', 'female']) for (let age = 5; age < 13; age++) {
    const answers = Object.keys(GOALS).map(goal => foodNorm({ sex, age, weight: 60, level: 'beginner' }, set({ goal })));
    assert.ok(answers.every(x => x.kind === 'young' && x.kcal === answers[0].kcal && x.kcal >= 1800), `${sex} ${age}`);
  }
  for (const age of [12, 30]) assert.deepEqual(foodNorm({ ...man, age }, set({ goal: 'cut', careful: true })), { kind: 'careful' });
  assert.equal(foodNorm(man, emptyFood()).kind, 'empty');
  assert.equal(foodNorm({ ...man, weight: 55 }, set({ goal: 'cut' })).kind, 'thin');
});
