// Ошибки, найденные при проверке всего приложения: чтобы не вернулись.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { athlete, born } from '../js/domain.js';
import { catalog, newCoach } from './helpers.js';

globalThis.matchMedia = () => ({ matches: true });
globalThis.requestAnimationFrame = () => 0;
globalThis.fetch = async path => new Response(readFileSync(new URL(`../${path}`, import.meta.url)));
const page = new Map(), place = id => page.get(id) ?? page.set(id, { innerHTML: '', textContent: '' }).get(id);
globalThis.document = { getElementById: place };

const { choose, setup } = await import('../js/screens/start.js');
const { catalog: shop } = await import('../js/screens/catalog.js');
const { program } = await import('../js/screens/program.js');
const { summary } = await import('../js/screens/report.js');
const { liftFields, maxes } = await import('../js/screens/maxes.js');

/** Приложение без экрана: помнит, что открыли и что сказали. */
function newApp(coach) {
  const app = { coach, draft: {}, said: [], opened: [], telegram: { success() {} }, winter: false, festive: false, backButton: () => '', fresh: () => false,
    need() {}, render() {}, toast: x => { app.said.push(x); }, push: (...x) => { app.opened.push(x); }, open: (...x) => { app.opened.push(x); }, ask: async () => true };
  return app;
}

test('возраст прибавляется через год после ответа, а не 1 января', () => {
  const asked = Date.UTC(2026, 11, 31, 20), user = { sex: 'male', since: asked, weight: 70, ...born(17, asked) };
  assert.equal(athlete(user, asked).age, 17);
  assert.equal(athlete(user, Date.UTC(2027, 0, 1, 8)).age, 17);
  assert.equal(athlete(user, Date.UTC(2027, 11, 30)).age, 17);
  assert.equal(athlete(user, Date.UTC(2028, 0, 2)).age, 18);
  const old = { sex: 'male', since: asked, weight: 70, birth: 1996 }; // анкета прежней версии, без дня ответа
  assert.equal(athlete(old, Date.UTC(2027, 0, 1)).age, 30);
  assert.equal(athlete(old, Date.UTC(2028, 0, 1)).age, 31);
});

test('на странице программы максимум записывается, только когда его дописали', () => {
  const { coach } = newCoach(), app = newApp(coach), key = 'pl_general_int_classic';
  coach.enterMax('squat', 150);
  const context = { app, params: { key, week: 0 } }, field = { dataset: { max: 'squat' }, value: '150', defaultValue: '150' };
  const type = value => { field.value = value; program.on.input(context, field); };
  for (const text of ['15', '', '1']) type(text);
  program.on.blur(context, field);
  assert.equal(coach.maxes.squat, 150);
  assert.equal(field.value, '150');
  type('16');
  assert.match(place('known').textContent, /присед 16/);
  assert.equal(coach.maxes.squat, 150);
  type('160');
  program.on.blur(context, field);
  assert.equal(coach.maxes.squat, 160);
  type('1000');
  program.on.blur(context, field);
  assert.equal(coach.maxes.squat, 160);
  assert.match(app.said.at(-1), /от 10 до 600/);
});

test('вес, вписанный в итогах, сохраняется и без кнопки «Сохранить»', () => {
  const { coach, clock } = newCoach(), app = newApp(coach);
  coach.startCycle(catalog.get('bb_int_upper_lower'));
  const { items } = coach.current.day, i = items.findIndex(x => x.loaded && !x.pct && !x.kind && !x.metcon);
  const answer = { marks: {}, values: {}, effort: null }, result = coach.report({ ...answer, id: clock.now });
  const context = { app, params: { summary: result, answer: { ...answer, id: result.id }, items } };
  summary.on.input(context, { dataset: { item: String(i), name: 'weight' }, value: '42' });
  summary.leave(context);
  assert.equal(coach.state.log.at(-1).work[i][3][0][0], 42);
  coach.state.cycle = null; // дневник пришёл с другого устройства, этого дня в нём нет
  context.params.dirty = true;
  summary.leave(context);
});

test('с итогов исправленного последнего дня есть куда идти', () => {
  const { coach } = newCoach(), app = newApp(coach);
  coach.startCycle(catalog.get('pl_general_beg_wave'));
  while (coach.state.cycle) coach.report();
  const day = coach.pastDays.at(-1), fixed = coach.amend(day.id, {});
  assert.match(summary.render({ app, params: { summary: fixed, edited: true, answer: { marks: {}, values: {}, id: day.id }, items: day.plan.items } }), /data-v="today"/);
});

test('стаж нового человека берём по программе, на которой он остановился', async () => {
  const { coach } = newCoach(), app = newApp(coach), of = level => catalog.sport('pl').programs.find(p => p.level === level).key;
  coach.state.user = null;
  await choose(app, of('advanced'));
  await choose(app, of('intermediate'));
  assert.equal(app.draft.level, 'intermediate');
  Object.assign(app.draft, { level: 'advanced', guess: false }); // а это он выбрал сам
  await choose(app, of('intermediate'));
  assert.equal(app.draft.level, 'advanced');
});

test('с ошибкой в максимуме программа не начинается молча', async () => {
  const { coach } = newCoach(), app = newApp(coach), params = { key: 'pl_general_int_classic', drafts: { squat: { w: '1000', r: '' } } };
  await setup.actions.start({ app, params });
  assert.equal(coach.state.cycle, null);
  assert.match(app.said.at(-1), /^Присед\. Нужен вес/);
  params.drafts.squat.w = '100';
  await setup.actions.start({ app, params });
  assert.equal(coach.maxes.squat, 100);
  assert.ok(coach.state.cycle);
});

test('фильтр можно нажать раньше, чем программы загрузились', () => {
  const { coach } = newCoach();
  shop.actions.level({ app: newApp(coach), params: { sport: 'cf' } }, 'beginner');
});

/** Поля одного движения на экране максимумов: набирает и уходит из них, как человек. */
function typist(context, lift) {
  const w = { dataset: { lift, part: 'w' }, value: '', placeholder: '' }, r = { dataset: { lift, part: 'r' }, value: '1' };
  const box = { querySelector: x => x.includes('=w') ? w : r };
  w.closest = r.closest = () => box;
  page.set(`${lift}-w`, w);
  document.querySelectorAll = () => [];
  return { w, out: () => place(`${lift}-out`).textContent,
    type(value) { w.value = value; maxes.on.input(context, w); }, blur() { maxes.on.blur(context, w, null); } };
}

test('стёртый максимум не остаётся прежним', () => {
  const { coach } = newCoach(), app = newApp(coach), context = { app, params: {} }, { w, out, type, blur } = typist(context, 'squat');
  const guess = coach.maxInfo('squat').value;
  for (let i = 0; i < 2; i++) { // та же цифра второй раз тоже записывается
    type('100');
    blur();
    assert.equal(coach.maxes.squat, 100);
    type('');
    assert.match(out(), /моя оценка по анкете/);
    assert.equal(coach.maxes.squat, 100); // ещё набирает
    blur();
    assert.equal(coach.maxes.squat, undefined);
    assert.equal(coach.maxInfo('squat').value, guess);
    assert.deepEqual(coach.state.history.squat, []);
  }
  assert.match(app.said.at(-1), /Присед: твоя цифра убрана/);
  assert.match(w.placeholder, /^\d/);
  coach.enterMax('squat', 120); // на другом экране
  assert.match(liftFields(context, ['squat']), /id="squat-w"[^>]*value="120"/);
  maxes.leave(context);
  assert.equal(coach.maxes.squat, 120);
});

test('без анкеты стёртый максимум становится невведённым', () => {
  const { coach } = newCoach(), context = { app: newApp(coach), params: {} }, { out, type, blur } = typist(context, 'squat');
  coach.state.user = null;
  type('100');
  blur();
  type('');
  blur();
  assert.match(out(), /Не введён/);
  assert.deepEqual(coach.state.maxes, {});
});

test('на странице программы максимум тоже стирается', () => {
  const { coach } = newCoach(), app = newApp(coach), context = { app, params: { key: 'pl_general_int_classic', week: 0 } };
  const guess = coach.maxInfo('squat').value, field = { dataset: { max: 'squat' }, value: '', defaultValue: '150' };
  coach.enterMax('squat', 150);
  program.on.input(context, field);
  assert.doesNotMatch(place('known').textContent, /150/);
  program.on.blur(context, field);
  assert.equal(coach.maxes.squat, undefined);
  assert.equal(coach.maxInfo('squat').value, guess);
  assert.equal(field.defaultValue, '');
  assert.match(field.placeholder, /^≈ /);
});
