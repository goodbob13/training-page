// Прогресс по каждому упражнению: что попадает в график и рекорды, поиск, вес, вписанный позже.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { catalog, newCoach, programs } from './helpers.js';

globalThis.matchMedia = () => ({ matches: true });
globalThis.fetch = async path => new Response(readFileSync(new URL(`../${path}`, import.meta.url)));

const { exerciseOf, exercises } = await import('../js/base.js');
const { MISSED, SKIPPED } = await import('../js/coach.js');
const { findTracks, freshRecord, mainKind, tracks } = await import('../js/track.js');
const { track } = await import('../js/screens/track.js');
const { progress } = await import('../js/screens/me.js');
await exercises.load();

const DAY = 864e5;
/** Дневник, в котором каждая строка это отдельная тренировка. */
const diary = (...days) => days.map((work, i) => ({ id: i + 1, finished: (i + 1) * DAY, week: 0, day: i, title: 'День', work, scores: [] }));
const only = (...days) => tracks(diary(...days), exerciseOf)[0];

test('рекорд: больший вес, при равном весе больше повторов, дата первого раза', () => {
  const x = only([['Жим гантелей лёжа', null, 2, [[20, 10], [22, 8]]]], [['Жим гантелей лёжа', null, 2, [[22, 10]]]], [['Жим гантелей лёжа', null, 2, [[22, 10]]]]);
  assert.deepEqual([x.records.weight.value, x.records.weight.reps, x.records.weight.at], [22, 10, 2 * DAY]);
  assert.equal(x.points.weight.length, 3);
  assert.equal(freshRecord(x), false);
  assert.equal(freshRecord(only([['Жим гантелей лёжа', null, 2, [[20, 10]]]], [['Жим гантелей лёжа', null, 2, [[20, 12]]]])), true);
});

test('пропущенное и вес без повторов в неудачном подходе рекордом не становятся', () => {
  const x = only([['Жим гантелей лёжа', null, 2, [[20, 10]]]], [['Жим гантелей лёжа', null, 2, [[40, null]], MISSED]], [['Жим гантелей лёжа', null, 2, [], SKIPPED]]);
  assert.equal(x.records.weight.value, 20);
  assert.equal(x.sessions.length, 2);
});

test('расчётный максимум не считаем в лёгкую неделю, на многих повторах и у движений со своим максимумом', () => {
  assert.equal(only([['Жим гантелей лёжа', null, 4, [[20, 10]]]]).points.max, undefined);
  assert.equal(only([['Жим гантелей лёжа', null, 2, [[20, 20]]]]).points.max, undefined);
  assert.equal(only([['Жим лёжа', 'bench', null, [[80, 5]]]]).points.max, undefined);
  assert.equal(only([['Жим гантелей лёжа', null, 2, [[30, 10]]]]).records.max.value, 40);
});

test('разные названия одного упражнения вместе, а варианты с резинкой отдельно', () => {
  const list = tracks(diary([['Присед', 'squat', null, [[100, 5]]]], [['Приседания со штангой', 'squat', null, [[105, 5]]]],
    [['Подтягивания', null, 2, [[null, 8]]], ['Подтягивания строгие (с резинкой)', null, 2, [[null, 15]]]]), exerciseOf);
  assert.equal(list.length, 3);
  assert.equal(list.find(x => x.lift === 'squat').points.weight.length, 2);
  assert.equal(list.find(x => x.lift === 'pullup').records.reps.value, 8);
});

test('без записанного веса повторы показываем только там, где работает свой вес', () => {
  assert.equal(mainKind(only([['Жим гантелей лёжа', null, 2, [[null, 10]]]])), undefined);
  assert.equal(mainKind(only([['Подтягивания', null, 2, [[null, 10]]]])), 'reps');
  assert.equal(mainKind(only([['Подтягивания с весом', null, 2, [[null, 10]]]])), undefined);
});

test('поиск прощает ошибки и понимает мышцы', () => {
  const list = tracks(diary([['Жим гантелей лёжа', null, 2, [[20, 10]]], ['Тяга штанги в наклоне', null, 2, [[50, 10]]], ['Присед', 'squat', null, [[100, 5]]]]), exerciseOf);
  const found = query => findTracks(list, query).items.map(x => x.name);
  assert.deepEqual(found('жм гантлей'), ['Жим гантелей лёжа']);
  assert.deepEqual(found('спина'), ['Тяга штанги в наклоне']);
  assert.deepEqual(found('ноги'), ['Присед со штангой']);
  assert.equal(found('плавание').length, 0);
});

const appOf = coach => ({ coach, said: [], toast(text) { this.said.push(text); }, render() {}, backButton: () => '', redirect: name => assert.fail(`открылся ${name}`) });

test('экран открывается для каждого упражнения из начала всех программ', () => {
  for (const p of programs) {
    const { coach, clock } = newCoach();
    coach.startCycle(p);
    for (let i = 0; i < 3; i++) { clock.now += 2 * DAY; if (coach.current.day.items.length) coach.report({ marks: i === 2 ? { 0: MISSED } : {} }); else coach.skipDay(); }
    const app = appOf(coach), list = tracks(coach.state.log, exerciseOf);
    for (const { key } of list) assert.doesNotMatch(track.render({ app, params: { key } }), /undefined|NaN|\[object|null/, `${p.key}: ${key}`);
    assert.doesNotMatch(progress.render({ app, params: { every: true } }), /undefined|NaN|\[object/, p.key);
  }
});

test('вес можно вписать с экрана упражнения, остальной отчёт не меняется', async () => {
  const { coach } = newCoach(), name = 'Тяга штанги в наклоне';
  coach.startCycle(catalog.get('bb_int_upper_lower'));
  while (!coach.current.day.items.some(x => x.name === name)) coach.report();
  coach.report();
  const before = coach.state.log.at(-1), { key } = tracks(coach.state.log, exerciseOf).find(x => x.name === name);
  const app = appOf(coach), context = { app, params: { key } };
  assert.match(track.render(context), /Какой был вес/);
  for (const [typed, said] of [['-5', /Нужно число/], ['52,5', /Вес записан/]]) {
    globalThis.document = { getElementById: () => ({ value: typed }) };
    await track.actions.weightSave(context);
    assert.match(app.said.at(-1), said);
  }
  delete globalThis.document;
  const after = coach.state.log.at(-1), others = log => log.work.filter(x => x[0] !== name);
  assert.ok(after.work.find(x => x[0] === name)[3].every(([weight]) => weight === 52.5));
  assert.deepEqual(others(after), others(before));
  assert.equal(tracks(coach.state.log, exerciseOf).find(x => x.name === name).records.weight.value, 52.5);
  assert.doesNotMatch(track.render(context), /Какой был вес/);
});
