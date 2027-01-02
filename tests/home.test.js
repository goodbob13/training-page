// Домашние программы: снаряды, цели, рост повторов.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as d from '../js/domain.js';
import { HARD, MISSED, SKIPPED } from '../js/coach.js';
import { GEAR_SETS, HOME_GOALS, has, homeKey } from '../js/home.js';
import { catalog, homePrograms, newCoach } from './helpers.js';

const daysOf = p => p.weeks.flatMap(w => w.days);
const names = p => new Set(daysOf(p).flatMap(day => day.items).flatMap(x => x.metcon ? [...x.metcon.work.join(' ').matchAll(/\{@([^}]+)\}/g)].map(m => m[1]) : [x.name]));

function start({ goal = 'relief', level = 'intermediate', gear = [], maxes = {} } = {}) {
  const { coach, clock } = newCoach();
  for (const [lift, value] of Object.entries(maxes)) coach.enterMax(lift, value);
  coach.startCycle(coach.homeProgram({ goal, gear, level }));
  return { coach, clock };
}
/** Проходит неделю и возвращает день с тем же номером в следующей. */
const week = (coach, answer = () => ({})) => { for (let i = coach.current.program.dpw; i; i--) coach.report(answer(coach.current.day)); };

test('программа есть для каждой цели, уровня и набора снарядов, не дольше 4 недель', () => {
  assert.equal(GEAR_SETS.length, 32);
  assert.equal(homePrograms.length, 2 * 32 * HOME_GOALS.length * d.LEVELS.length);
  for (const goal of HOME_GOALS) for (const level of d.LEVELS) for (const gear of GEAR_SETS) for (const two of [false, true]) {
    const p = catalog.get(homeKey(goal, level, [...gear].reverse(), two));
    assert.deepEqual([goal, p.level, p.weekCount], [goal, level, 4], p.key);
    assert.deepEqual(p.gear, gear);
    assert.ok((two ? p.dpw === 2 : p.dpw >= 3 && p.dpw <= 4) && p.minutes[0] <= p.minutes[1] && p.minutes[1] <= (two ? 85 : 75), `${p.key}: ${p.minutes}`);
  }
});

test('в программе нет упражнений со снарядом, которого нет, а лишний снаряд объяснён', () => {
  const needs = [[/гир/i, 'kettle|bells'], [/гантел/i, 'bells'], [/резинк|эспандер/i, 'bands'], [/подтягиван|в висе|вис на/i, 'bar'], [/на брусьях/i, 'dips']];
  for (const p of homePrograms) {
    for (const name of names(p)) for (const [word, rule] of needs) if (word.test(name)) assert.ok(has(rule, p.gear) || /под столом|австралийск/i.test(name), `${p.key}: ${name}`);
    assert.deepEqual([...p.used, ...p.idle].sort(), [...p.gear].sort(), p.key);
    if (p.gear.length) assert.ok(p.used.length, p.key);
  }
});

test('каждую домашнюю программу можно пройти до конца', () => {
  for (const program of homePrograms) {
    const { coach } = newCoach();
    coach.startCycle(program);
    const total = daysOf(program).length;
    for (let i = 1; i <= total; i++) assert.equal(coach.report({}).cycleFinished, i === total, program.key);
    assert.equal(coach.state.log.length, total);
  }
});

test('повторы прибавляются с каждой тренировкой, с верхней границы движение усложняется', () => {
  const { coach } = start(), first = coach.current.day.items.find(x => !x.kind), [low, high] = d.repRange(first);
  assert.equal(coach.aim(first), null);
  const times = coach.current.program.weeks[0].days.filter(day => day.items.some(x => x.name === first.name)).length;
  week(coach);
  const again = coach.current.day.items.find(x => x.name === first.name);
  assert.deepEqual(coach.aim(again), { reps: low + times, harder: false });
  week(coach, day => ({ values: Object.fromEntries(day.items.flatMap((x, i) => x.name === first.name ? [[i, { reps: high }]] : [])) }));
  assert.deepEqual(coach.aim(coach.current.day.items.find(x => x.name === first.name)), { reps: low, harder: true });
});

test('не вышло или шло на пределе: цель не растёт, в лёгкую неделю её нет', () => {
  for (const answer of [day => ({ marks: Object.fromEntries(day.items.map((x, i) => [i, MISSED])), values: Object.fromEntries(day.items.map((x, i) => [i, { reps: 10 }])) }), () => ({ effort: HARD })]) {
    const { coach } = start(), { name } = coach.current.day.items.find(x => !x.kind);
    week(coach, answer);
    const item = coach.current.day.items.find(x => x.name === name), [low] = d.repRange(item);
    assert.equal(coach.aim(item).harder, false);
    assert.ok(coach.aim(item).reps <= Math.max(low, 10));
    week(coach); week(coach);
    assert.equal(coach.aim(coach.current.day.items.find(x => !x.kind)), null);
  }
});

test('максимум повторов: подходы считаются от него, проверка в конце его обновляет', () => {
  const { coach } = start({ goal: 'strength', gear: ['bar'], maxes: { pullup: 10, pushup: 30 } });
  const main = coach.current.day.items.find(x => x.base === 'pullup');
  assert.equal(coach.targetReps(main), Math.round(10 * main.pct));
  let tested = [];
  while (coach.current) {
    const values = Object.fromEntries(coach.tests.map(x => [x.index, { reps: x.lift === 'pullup' ? 13 : 36 }]));
    tested = [...tested, ...coach.report({ values }).tested];
  }
  assert.ok(tested.length);
  assert.equal(Math.round(coach.maxes.pullup), 13);
});

test('пропущенное упражнение не двигает цель', () => {
  const { coach } = start(), { name } = coach.current.day.items.find(x => !x.kind);
  week(coach, day => ({ marks: Object.fromEntries(day.items.map((x, i) => [i, SKIPPED])) }));
  assert.equal(coach.aim(coach.current.day.items.find(x => x.name === name)), null);
});
