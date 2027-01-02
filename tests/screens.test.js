// Экраны, которые открываются с любой вкладки: и до анкеты, и после неё.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { emptyFood } from '../js/food.js';
import { catalog, newCoach } from './helpers.js';

// Экраны спрашивают у браузера настройку движения, следующий кадр и файлы с данными
globalThis.matchMedia = () => ({ matches: true });
globalThis.requestAnimationFrame = () => 0;
globalThis.fetch = async path => new Response(readFileSync(new URL(`../${path}`, import.meta.url)));

const { cardios, exercises, foods, people } = await import('../js/base.js');
const { base, exercise, person } = await import('../js/screens/base.js');
const { cardio } = await import('../js/screens/cardio.js');
const { food, foodTopic } = await import('../js/screens/food.js');
const { author, catalog: shop, list, program } = await Promise.all(['catalog', 'program'].map(x => import(`../js/screens/${x}.js`))).then(all => Object.assign({}, ...all));
const { advice, direction, help, quiz, welcome } = await import('../js/screens/help.js');
const { maxes } = await import('../js/screens/maxes.js');
const { profile, progress } = await import('../js/screens/me.js');
const { ranks } = await import('../js/screens/ranks.js');
const { menu, week } = await import('../js/screens/diet.js');
const { chooseDiet, diets, eat, norm } = await import('../js/screens/eat.js');
const { change, products } = await import('../js/screens/products.js');
const { DISHES } = await import('../js/dishes.js');
const { ALLERGENS } = await import('../js/products.js');
const { DIETS } = await import('../js/diets.js');
const { dayOf } = await import('../js/weight.js');
const { warmup } = await import('../js/screens/warmup.js');
const { TOPICS } = await import('../js/food.js');

const SPORTS = ['bb', 'up', 'pl', 'cf', 'hm'];
/** Новый человек без анкеты, с анкетой и с включённым расчётом еды. */
const PEOPLE = {
  'без анкеты': coach => { coach.state.user = null; },
  'с анкетой': () => {},
  'с нормой еды': coach => { coach.state.food = { ...emptyFood(), height: 180 }; },
  'с прежней записью нормы': coach => { coach.state.food = { height: 180, activity: 'mid', goal: 'cut', careful: false }; },
  'с целью и весом': coach => {
    const today = dayOf(coach.now());
    coach.state.weights = Array.from({ length: 12 }, (_, i) => [today - 33 + i * 3, 84 - i * 0.05]);
    coach.state.food = { ...emptyFood(), height: 180, goal: 'cut', target: 76, by: today + 30, split: true, since: today - 40, log: [[today - 40, 2500, 2400, -0.1]] };
  },
  'на кето': coach => { coach.state.food = { ...emptyFood(), height: 180, diet: 'keto', dietSince: dayOf(coach.now()) }; },
  'сушка с перерывом, неделя отдыха': coach => { coach.state.food = { ...emptyFood(), height: 180, goal: 'cut', diet: 'breaks', dietSince: dayOf(coach.now()) - 44, since: 0 }; },
  'с аллергиями и своими блюдами': coach => { coach.state.food = { ...emptyFood(), height: 180, avoid: ['fish'] }; coach.state.eats = { allergy: ['milk', 'gluten', 'nuts'], off: ['onion', 'tomato'], mine: { grechka: { buck: 'potato', cucumber: '' } } }; },
  'меню собрать не из чего': coach => { coach.state.food = { ...emptyFood(), height: 180, diet: 'keto', dietSince: 0 }; coach.state.eats = { allergy: ['milk', 'egg', 'fish', 'nuts'], off: [], mine: {} }; },
  'питание выключено': coach => { coach.state.food = { ...emptyFood(), height: 180 }; coach.state.prefs.foodTab = false; },
  'подросток': coach => { coach.state.user.birth = 2012; coach.state.food = { ...emptyFood(), goal: 'gain', target: 90, diet: 'med', split: true }; },
  'подросток с прежней сушкой': coach => { coach.state.user.birth = 2010; coach.state.food = { ...emptyFood(), height: 175, goal: 'cut', target: 60, diet: 'keto' }; },
  'ребёнок': coach => { coach.state.user.birth = 2016; coach.state.food = emptyFood(); },
};

for (const [who, prepare] of Object.entries(PEOPLE)) {
  const { coach } = newCoach();
  prepare(coach);
  const app = { coach, draft: {}, winter: true, festive: true, store: { status: 'local', save() {} }, backButton: () => '', fresh: () => false, need() {}, toast() {}, render() {}, redirect: name => assert.fail(`${who}: вместо экрана открывается ${name}`) };
  const show = async (name, screen, params = {}) => {
    const context = { app, params };
    screen.open?.(context);
    await screen.ready?.(context);
    const html = screen.render(context);
    assert.match(html, /<h1/, `${who}: ${name}`);
    assert.doesNotMatch(html, /undefined|NaN|\[object/, `${who}: ${name}`);
    return html;
  };

  test(`${who}: открываются все вкладки, разделы базы и карточки`, async () => {
    await Promise.all([exercises, people, cardios, foods].map(x => x.load()));
    const context = { app, params: {} };
    await show('База', base, context.params);
    for (const kind of ['people', 'cardio', 'food', 'exercises']) {
      base.actions.kind(context, kind);
      await show(`База, ${kind}`, base, context.params);
    }
    for (const topic in TOPICS) await show(topic, foodTopic, { topic });
    for (const x of foods.items) await show(x.id, food, { id: x.id });
    for (const x of cardios.items) await show(x.id, cardio, { id: x.id });
    for (const x of people.items) await show(x.id, person, { id: x.id });
    for (const x of exercises.items) await show(x.id, exercise, { name: x.name, id: x.id });
    await show('Прогресс', progress);
    await show('Еда на сегодня', menu);
    for (const day of [undefined, ...coach.diet.days]) await show(`Еда, день ${day}`, menu, { day });
    await show('Меню на неделю', week);
    if (coach.diet.shown) await show('Питание', eat);
    if (coach.diet.food) await show('Моя норма', norm);
    if (coach.diet.on) await show('Диеты', diets);
    await show('Продукты и аллергены', products);
    for (const { id, items } of Object.values(DISHES)) for (const { food: x } of items) await show(`${id}: ${x}`, change, { dish: id, food: x });
    await show('Максимумы', maxes);
    for (const event of ['total', 'bench']) for (const top of [undefined, '53', '84', 'open']) await show(`Разряды, ${event}`, ranks, { event, top });
    assert.match(await show('Профиль', profile), />Профиль</);
  });

  test(`${who}: открываются программы и помощь с выбором`, async () => {
    await show('Первый экран', welcome);
    await show('Помощь', help);
    await show('Вопросы', quiz, { answers: [] });
    for (const sport of SPORTS) {
      await show(sport, shop, { sport });
      await show(sport, list, { sport });
      if (sport !== 'hm') await show(sport, direction, { sport }); // о домашних объяснять нечего, такой страницы нет
      const data = catalog.sport(sport);
      const some = sport === 'hm' ? data.programs.filter((_, i) => i % 24 === 0) : data.programs;
      for (const p of some) {
        for (const plain of [false, true]) await show(p.key, program, { key: p.key, plain, week: 0 });
        await show(p.key, warmup, { key: p.key, week: 0, day: p.weeks[0].days.findIndex(d => d.items.length) });
      }
      for (const c of data.coaches.filter(x => x.progs.length)) await show(c.id, author, { sport, id: c.id });
    }
  });
}

test('анкету можно заполнить прямо в профиле', () => {
  const { coach } = newCoach(), said = [], drawn = [];
  coach.state.user = null;
  const app = { coach, draft: {}, winter: false, store: { status: 'local', save() {} }, render: x => { drawn.push(!!x?.top); }, toast: x => { said.push(x); }, open() {} }, context = { app, params: {} };
  const { actions, on } = profile, type = (about, value) => on.input(context, { dataset: { about }, value });
  actions.save(context);
  assert.match(said.at(-1), /пол/);
  actions.sex(context, 'female');
  type('age', '30');
  type('weight', '61,5');
  actions.save(context);
  assert.match(said.at(-1), /сколько тренируешься/);
  assert.equal(coach.state.user, null);
  actions.since(context, '0');
  actions.save(context);
  assert.equal(drawn.at(-1), true); // остаёмся в профиле, «Назад» вернёт туда, откуда пришли
  assert.deepEqual(app.draft, {});
  assert.equal(coach.state.user.weight, 61.5);
  assert.equal(coach.level, 'beginner');
  assert.equal(coach.explain, true);
});

test('вкладку «Питание» можно скрыть, а подсказка об этом видна только при первых трёх входах', () => {
  const { coach } = newCoach(), app = { coach, draft: {}, store: { status: 'local', save() {} }, backButton: () => '', toast() {}, render() {} };
  coach.state.food = { ...emptyFood(), height: 180 };
  const seen = [1, 2, 3, 4].map(() => {
    const context = { app, params: {} };
    eat.open(context);
    eat.open(context); // возврат с другого экрана не считается входом
    return eat.render(context).includes('выключить в любой момент');
  });
  assert.deepEqual(seen, [true, true, true, false]);
  assert.doesNotMatch(base.render({ app, params: {} }), /рацион и диеты/);
  profile.actions.foodTab({ app });
  assert.equal(coach.diet.on, false);
  assert.match(base.render({ app, params: {} }), /рацион и диеты/);
  profile.actions.foodTab({ app });
  assert.equal(coach.diet.food.height, 180); // настройки на месте
});

test('диету с предупреждением включаем только после согласия', async () => {
  const { coach } = newCoach(), said = [], app = { coach, toast: x => said.push(x), open() {}, ask: async () => false };
  coach.state.food = { ...emptyFood(), height: 180 };
  for (const key in DIETS) if (DIETS[key].ask) await chooseDiet(app, key);
  assert.equal(coach.diet.food.diet, null);
  await chooseDiet(app, 'breaks');
  assert.match(said.at(-1), /только для сушки/);
  app.ask = async () => true;
  await chooseDiet(app, 'keto');
  assert.equal(coach.diet.food.diet, 'keto');
  await chooseDiet(app, '');
  assert.equal(coach.diet.diet, null);
});

test('праздничная плашка в «Прогрессе» только для роста, о спаде говорим спокойно', () => {
  const show = (...gains) => {
    const { coach } = newCoach();
    Object.defineProperty(coach, 'gains', { value: gains });
    return progress.render({ app: { coach, backButton: () => '' }, params: {} });
  };
  assert.doesNotMatch(show(), /class="win/);
  assert.match(show(['squat', 5, false]), /class="win"><p>[^<]*вырос: присед \+5/);
  const down = show(['squat', -10.6, false]);
  assert.doesNotMatch(down, /class="win"|lev\.svg/);
  assert.match(down, /Максимумы снизились.*присед −10,6/s);
  assert.match(show(['squat', -10.6, true]), /Максимумы уточнились/);
  const both = show(['squat', 5, false], ['bench', -4, false]);
  assert.match(both, /class="win"><p>[^<]*присед \+5\u00a0кг\.<.*win calm.*жим лёжа −4/s);
});
