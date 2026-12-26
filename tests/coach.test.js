import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as d from '../js/domain.js';
import { EASY, HARD, MISSED, SKIPPED } from '../js/coach.js';
import { catalog, newCoach, programs } from './helpers.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);

/** Отчёт о текущем дне. miss: движения со штангой не вышли. */
function train(coach, { miss = false, ...answer } = {}) {
  const { items } = coach.current.day;
  if (!items.length) return coach.skipDay();
  const marks = miss ? Object.fromEntries(items.flatMap((x, i) => d.usesMax(x) ? [[i, MISSED]] : [])) : {};
  return coach.report({ marks, ...answer });
}

function start(key, maxes, user) {
  const { coach, clock } = newCoach(user);
  for (const [lift, value] of Object.entries(maxes)) coach.enterMax(lift, value);
  coach.startCycle(catalog.get(key));
  return { coach, clock };
}
const BIG = { squat: 150, bench: 100, deadlift: 180 };

test('каждую из 140 программ можно пройти до конца', () => {
  assert.equal(programs.length, 140);
  for (const program of programs) {
    const { coach } = start(program.key, {});
    const total = program.weeks.reduce((sum, w) => sum + w.days.length, 0);
    for (let i = 1; i <= total; i++) assert.equal(train(coach).cycleFinished, i === total, program.key);
    assert.equal(coach.current, null);
    assert.equal(coach.state.lastProgram, program.key);
  }
});

test('всё сделано: максимум растёт на процент программы', () => {
  const { coach } = start('pl_general_int_classic', BIG);
  let summary;
  for (let i = 0; i < 4; i++) summary = train(coach);
  assert.equal(summary.weekClosed, 0);
  near(coach.maxes.squat, 150 * 1.005);
});

test('не хватило повторов: держим, вторая неделя подряд: минус 5%', () => {
  const { coach } = start('pl_general_int_classic', BIG);
  for (let i = 0; i < 4; i++) train(coach, { miss: true });
  near(coach.maxes.squat, 150);
  for (let i = 0; i < 4; i++) train(coach, { miss: true });
  near(coach.maxes.squat, 142.5);
});

test('пропущенное движение не растёт, но и не считается неудачей', () => {
  const { coach } = start('pl_general_int_classic', BIG);
  for (let i = 0; i < 4; i++) train(coach, { marks: Object.fromEntries(coach.current.day.items.flatMap((x, n) => x.base === 'squat' ? [[n, SKIPPED]] : [])) });
  near(coach.maxes.squat, 150);
  near(coach.maxes.bench, 100 * 1.005);
  assert.equal(coach.state.maxes.squat.streak, 0);
});

test('шло на пределе: движение с запасом по плану держим', () => {
  const { coach } = start('pl_general_int_classic', BIG);
  for (let i = 0; i < 4; i++) train(coach, { effort: HARD });
  near(coach.maxes.squat, 150);
});

test('прикидку по анкете уточняем по отчёту, введённый максимум не трогаем', () => {
  const guess = start('pl_general_int_classic', {}).coach, known = start('pl_general_int_classic', BIG).coach, { squat } = guess.maxes;
  train(guess, { effort: EASY });
  train(known, { effort: EASY });
  near(guess.maxes.squat, squat * 1.05);
  near(known.maxes.squat, 150);
});

test('отчёт можно исправить, даже если он закрыл неделю', () => {
  const { coach } = start('pl_general_int_classic', BIG);
  for (let i = 0; i < 3; i++) train(coach);
  const before = coach.snapshot();
  assert.equal(train(coach, { id: 7 }).weekClosed, 0);
  coach.restore(before);
  assert.equal(coach.current.cycle.day, 3);
  assert.equal(coach.state.log.length, 3);
  train(coach, { id: 7, miss: true });
  assert.equal(coach.state.log.filter(w => w.id === 7).length, 1);
  assert.equal(coach.current.cycle.week, 1);
});

test('всё пропущено: в дневнике пусто, план идёт дальше', () => {
  const { coach } = start('pl_general_int_classic', BIG);
  coach.report({ marks: Object.fromEntries(coach.current.day.items.map((_, i) => [i, SKIPPED])) });
  assert.deepEqual([coach.state.log.length, coach.current.cycle.day], [0, 1]);
});

test('проверка: названный результат становится максимумом, даже если он ниже', () => {
  const program = programs.find(p => p.weeks.some(w => w.days.some(x => x.items.some(i => i.kind === 'test' && i.base === 'squat'))));
  const { coach } = start(program.key, BIG);
  while (!coach.tests.some(x => x.lift === 'squat')) train(coach);
  const { index } = coach.tests.find(x => x.lift === 'squat');
  train(coach, { values: { [index]: { weight: 120, reps: 1 } } });
  assert.equal(coach.state.history.squat.some(([, value]) => value === 120), true);
});

test('вес подсобки запоминаем и подсказываем с прибавкой', () => {
  const { coach } = start('bb_beg_fullbody', BIG);
  const index = coach.current.day.items.findIndex(x => !x.base && !x.kind && !d.isTimed(x)), item = coach.current.day.items[index];
  assert.equal(coach.accessoryWeight(item), null);
  train(coach, { values: { [index]: { weight: 40, reps: d.repRange(item)[1] } } });
  assert.equal(coach.accessoryWeight({ ...item, rir: 2 }), 42.5);
});

test('после перерыва советуем вернуться и снизить максимумы', () => {
  const { coach, clock } = start('pl_general_int_classic', BIG);
  for (let i = 0; i < 9; i++) train(coach);
  const { squat } = coach.maxes;
  clock.now += 10 * 864e5;
  assert.deepEqual(coach.comeback, { daysOff: 10, week: 1, factor: 1 });
  clock.now += 10 * 864e5;
  assert.equal(coach.comeback.factor, 0.95);
  coach.answerComeback(true);
  near(coach.maxes.squat, squat * 0.95);
  assert.equal(coach.comeback, null);
});

test('ограничения по возрасту: до 18 лет нет программ до отказа, но максимум вводить можно', () => {
  const { coach } = newCoach({ birth: 2026 - 15 });
  coach.saveWishes({ sport: 'bb' });
  assert.ok(coach.recommend().matches.every(m => !m.program.traits.includes('failure') && !m.program.traits.includes('hard')));
  coach.enterMax('squat', 90);
  assert.equal(coach.maxes.squat, 90);
});

test('подсобка: верх диапазона во всех подходах прибавляет вес', () => {
  const item = { sets: 3, reps: '8–12' };
  assert.equal(d.nextAccessoryWeight(40, [12, 12, 12], item, 2.5), 42.5);
  assert.equal(d.nextAccessoryWeight(40, [12, 11, 12], item, 2.5), 40);
});

test('выбор целей и дней всегда ведёт к программе ровно с этими условиями', () => {
  const year = 365.25 * 864e5;
  for (const sport of ['pl', 'bb', 'cf']) for (const years of [0.3, 3, 8]) for (const age of [16, 30, 65]) for (const sex of ['male', 'female']) {
    const { coach, clock } = newCoach({ sex, birth: 2026 - age });
    coach.saveUser({ since: clock.now - years * year });
    coach.saveWishes({ sport, focus: null, days: null });
    for (const focus of [null, ...coach.recommend().focuses]) {
      coach.saveWishes({ focus, days: null });
      for (const days of [null, ...coach.recommend().dayCounts]) {
        coach.saveWishes({ focus, days });
        const { matches } = coach.recommend();
        assert.ok(matches.length, `${sport} ${years} ${age} ${focus} ${days}`);
        assert.ok(matches.every(m => (!focus || m.program.focus === focus) && (!days || m.program.dpw === days)));
      }
    }
  }
});

test('число дней, под которое у цели нет программ, сбрасывается', () => {
  const { coach } = newCoach();
  coach.saveWishes({ sport: 'bb', focus: 'chest', days: 2 });
  const { days, dayCounts, matches } = coach.recommend();
  assert.deepEqual([days, dayCounts, matches.length > 0], [null, [4], true]);
});
