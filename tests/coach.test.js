import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as d from '../js/domain.js';
import { catalog, newCoach, programs } from './helpers.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);

/** Делает один шаг тренировки так, как это сделал бы человек. */
function answer(coach, { reserve = 2, miss = false } = {}) {
  const { session } = coach, { item, workout } = session;
  if (workout.question === 'reserve') return coach.answerReserve(reserve);
  if (workout.question === 'rpe') return coach.answerRpe(7);
  if (item.metcon) return coach.logScore('5+3');
  const [low] = d.repRange(item), free = ['test', 'heavy'].includes(item.kind) && !item.pct;
  const reps = d.isTimed(item) ? null : miss && d.usesMax(item) ? Math.max(0, low - 1) : coach.targetReps(item) ?? (low || 10);
  return coach.logSet(reps, free ? 80 : coach.suggestedWeight(session));
}

function train(coach, how) {
  if (!coach.current.day.items.length) return coach.skipDay();
  coach.startWorkout();
  for (let i = 0; i < 300; i++) { const summary = answer(coach, how); if (summary) return summary; }
  throw new Error('тренировка не заканчивается');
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

test('отмена подхода возвращает и запись, и прикидку максимума', () => {
  const { coach } = start('pl_general_int_classic', {});
  const before = structuredClone(coach.state.maxes), { step } = coach.session ?? (coach.startWorkout(), coach.session.workout);
  coach.logSet(1, 200);
  assert.notDeepEqual(coach.state.maxes, before);
  coach.undo();
  assert.deepEqual(coach.state.maxes, before);
  assert.equal(coach.session.workout.step, step);
  assert.equal(coach.undo(), false);
});

test('пустая тренировка отменяется, план не двигается', () => {
  const { coach } = start('pl_general_int_classic', BIG);
  coach.startWorkout();
  assert.equal(coach.finishWorkout(), null);
  assert.deepEqual([coach.state.workout, coach.state.log.length, coach.current.cycle.day], [null, 0, 0]);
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
  assert.ok(coach.recommend().every(m => !m.program.traits.includes('failure') && !m.program.traits.includes('hard')));
  coach.enterMax('squat', 90);
  assert.equal(coach.maxes.squat, 90);
});

test('подсобка: верх диапазона во всех подходах прибавляет вес', () => {
  const item = { sets: 3, reps: '8–12' };
  assert.equal(d.nextAccessoryWeight(40, [12, 12, 12], item, 2.5), 42.5);
  assert.equal(d.nextAccessoryWeight(40, [12, 11, 12], item, 2.5), 40);
});
