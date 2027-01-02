// Замена упражнения: чем можно заменить в каждой программе и что после этого с весами и дневником.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isTimed, usesMax } from '../js/domain.js';
import { canSwap, choices, moveOf, swapDay } from '../js/swap.js';
import { LEVEL } from '../js/ui.js';
import { catalog, homePrograms, newCoach, programs } from './helpers.js';

const cards = JSON.parse(readFileSync(new URL('../data/base-exercises.json', import.meta.url)));
const plans = new Set((cards.items ?? cards).flatMap(x => [x.name, ...x.plan]));
const gym = programs;
const start = (key, maxes = { squat: 120, bench: 90, deadlift: 150, press: 60 }) => { const { coach } = newCoach(); Object.entries(maxes).forEach(([lift, kg]) => coach.enterMax(lift, kg)); coach.startCycle(catalog.get(key)); return coach; };
/** Первое место в программе, которое подходит под условие. */
function place(key, fits) {
  const program = catalog.get(key);
  for (const [w, week] of program.weeks.entries()) for (const [d, day] of week.days.entries()) for (const [index, item] of day.items.entries()) {
    const found = choices(program, { week: w, day: d, index });
    if (fits(item, found, w, d)) return { program, week: w, day: d, index, item, found };
  }
  throw new Error(`в ${key} такого места нет`);
}

test('во всех программах замена есть в базе, не повторяет соседей и не труднее уровня', () => {
  const rank = { beginner: 2, intermediate: 3, advanced: 4 };
  let places = 0, empty = 0;
  for (const program of gym) {
    assert.ok(program.level in LEVEL);
    const seen = new Set();
    program.weeks.forEach((week, w) => week.days.forEach((day, d) => day.items.forEach((item, index) => {
      const found = choices(program, { week: w, day: d, index }), where = `${program.key}, ${w + 1}/${d + 1}, ${item.name}`;
      if (item.metcon) return;
      places++;
      if (!found.options.length) { if (!found.lock) { empty++; assert.ok(!canSwap(found), where); } return; }
      if (found.lock === 'test') assert.equal(found.options.length, 0, where);
      if (found.lock) assert.ok(found.options.every(x => x.always), `${where}: главное движение нельзя менять надолго`);
      for (const x of found.options) {
        const key = `${item.name}>${x.name}`;
        assert.notEqual(x.name, item.name, where);
        assert.ok(!day.items.some(other => other.name === x.name), `${where}: ${x.name} уже есть в этом дне`);
        assert.ok(x.next.sets === item.sets || (x.next.sets === 4 && x.next.reps !== item.reps), `${where}: подходов ${x.next.sets}`); // повторов стало больше, подходов чуть меньше
        assert.ok(!isTimed(item) || isTimed(x.next), `${where}: удержание заменено на ${x.name}`);
        if (seen.has(key)) continue;
        seen.add(key);
        assert.ok(plans.has(x.name), `${where}: «${x.name}» нет в базе`);
        const from = moveOf(item.name), to = moveOf(x.name);
        assert.ok(to.skill <= Math.max(rank[program.level], from.skill), `${where}: ${x.name} труднее уровня`);
      }
    })));
  }
  assert.ok(empty / places < 0.02, `без замены ${empty} из ${places}`);
});

test('замена трогает только своё место в дне', () => {
  for (const program of gym) for (const [w, week] of program.weeks.entries()) for (const [d, day] of week.days.entries()) {
    const index = day.items.findIndex(x => !x.metcon && choices(program, { week: w, day: d, index: day.items.indexOf(x) }).options.length);
    if (index < 0) continue;
    const [x] = choices(program, { week: w, day: d, index }).options, next = swapDay(program, day, [{ from: day.items[index].name, to: x.name, at: [w, d] }]);
    assert.equal(next.items.length, day.items.length);
    assert.deepEqual(next.items.filter(i => !i.swapped), day.items.filter(i => i.name !== day.items[index].name));
    assert.deepEqual(next.items.map(i => i.group), day.items.map(i => i.group));
    assert.equal(next.items[index].swapped, day.items[index].name);
  }
});

test('проверку максимума заменить нельзя', () => {
  const { program, week, day, item } = place('pl_general_int_classic', (x, found) => found.lock === 'test');
  const same = swapDay(program, program.weeks[week].days[day], [{ from: item.name, to: 'Жим ногами', at: [week, day] }]);
  assert.equal(same.items.find(x => x.name === item.name)?.swapped, undefined);
});

test('замена на сегодня живёт один день, постоянная до конца программы, и её можно вернуть', () => {
  const key = gym.find(p => p.sport === 'bb' && p.level === 'intermediate').key, coach = start(key);
  const index = coach.plainDay.items.findIndex((x, i) => coach.choices(i).options.some(o => !o.always)), item = coach.plainDay.items[index], x = coach.choices(index).options.find(o => !o.always);
  coach.swap({ from: item.name, to: x.name, once: false });
  assert.equal(coach.current.day.items[index].name, x.name);
  assert.equal(coach.dayAt(1, coach.current.cycle.day).items.some(i => i.name === x.name), true);
  coach.unswap({ from: item.name });
  assert.equal(coach.current.day.items[index].name, item.name);
  assert.equal(coach.swaps.length, 0);
  coach.swap({ from: item.name, to: x.name, once: true });
  assert.equal(coach.current.day.items[index].name, x.name);
  const week = coach.current.cycle.week, day = coach.current.cycle.day;
  assert.ok(coach.dayAt(week + 1, day).items.every(i => !i.swapped));
});

test('неизвестное упражнение, пропуск и облегчённый вес не ломают день', () => {
  const coach = start(gym.find(p => p.sport === 'bb').key), [a, b, c] = coach.plainDay.items;
  coach.swap([{ from: a.name, to: 'Что-то новое', once: true }, { from: b.name, to: null, once: true, why: 'care:knee' }, { from: c.name, to: c.name, share: 0.7, once: true, why: 'care:knee' }]);
  const { items } = coach.current.day;
  assert.equal(items[0].name, 'Что-то новое');
  assert.equal(items[1].skip, true);
  assert.equal(items[2].share, 0.7);
  coach.unswap({ why: 'care:knee' });
  assert.equal(coach.swaps.length, 1);
});

test('максимум заменённого движения не растёт и не падает', () => {
  const found = place('pl_general_int_classic', (item, x) => usesMax(item) && x.options.some(o => !o.next.pct));
  const coach = start('pl_general_int_classic');
  Object.assign(coach.current.cycle, { week: found.week, day: found.day });
  const before = { ...coach.maxes }, x = found.found.options.find(o => !o.next.pct);
  coach.swap({ from: found.item.name, to: x.name, once: true });
  const item = coach.current.day.items[found.index];
  assert.equal(item.name, x.name);
  assert.ok(!usesMax(item));
  coach.report();
  assert.equal(coach.maxes[found.item.base], before[found.item.base]);
});

test('прошлый день помнит свою замену: его видно и можно исправить после возврата', () => {
  const coach = start(programs.find(p => p.sport === 'bb' && p.level === 'intermediate').key);
  const index = coach.plainDay.items.findIndex((_, i) => coach.choices(i).options.length), from = coach.plainDay.items[index].name, to = coach.choices(index).options[0].name;
  coach.swap({ from, to, once: true });
  coach.report({ values: { [index]: 40 } });
  const [past] = coach.pastDays;
  assert.ok(past.plan.items.some(x => x.name === to && x.swapped === from));
  assert.equal(coach.lastPerformance(to) != null, true);
  coach.amend(past.id, { values: { [index]: 45 } });
  assert.ok(coach.pastDays[0].plan.items.some(x => x.name === to));
  coach.undo(coach.pastDays[0].id);
  assert.equal(coach.pastDays.length, 0);
});

test('в комплексе меняется только выбранное движение', () => {
  let circuits = 0;
  for (const program of [...programs.filter(p => p.sport === 'cf'), ...homePrograms.filter((_, i) => i % 9 === 0)]) program.weeks.forEach((week, w) => week.days.forEach((day, d) => day.items.forEach((item, index) => {
    if (!item.metcon) return;
    for (const { from, options } of choices(program, { week: w, day: d, index }).moves) for (const x of options) {
      circuits++;
      assert.notDeepEqual(x.lines, item.metcon.work, `${program.key}: ${from} > ${x.id}`);
      assert.equal(x.lines.length > 0, true);
      assert.ok(x.lines.every(line => !/undefined|NaN|\{row/.test(line)), x.lines.join(' / '));
    }
  })));
  assert.ok(circuits > 500);
});

test('дома предлагаем только то, на что есть снаряды', () => {
  const program = homePrograms.find(p => p.focus === 'muscle' && p.level === 'intermediate') ?? homePrograms[0], { coach } = newCoach();
  coach.startCycle(program);
  let options = 0;
  program.weeks[0].days.forEach((day, d) => day.items.forEach((_, index) => { for (const x of choices(program, { week: 0, day: d, index }).options) { options++; assert.ok(coach.fits(program, x.name), x.name); } }));
  assert.ok(options > 5);
});

test('вес замены подсказывает прошлая тренировка, даже если запас большой', () => {
  const key = 'pl_general_int_classic', { item, index, day } = place(key, (x, found) => usesMax(x) && found.options.some(o => o.next.rir === 4 && o.next.loaded)), coach = start(key);
  Object.assign(coach.current.cycle, { week: 0, day });
  const x = coach.choices(index).options.find(o => o.next.rir === 4 && o.next.loaded);
  coach.swap({ from: item.name, to: x.name, once: true });
  assert.equal(coach.accessoryWeight(coach.current.day.items[index]), null);
  coach.report({ values: { [index]: { weight: 60, reps: 5 } } });
  assert.equal(coach.accessoryWeight(x.next), 60);
});

test('пропущенное и облегчённое упражнение не спрашивает лишнего и не портит подсказку веса', () => {
  const coach = start(programs.find(p => p.sport === 'bb' && p.level === 'intermediate').key), index = coach.plainDay.items.findIndex(x => !usesMax(x) && x.loaded && !x.kind), { name } = coach.plainDay.items[index];
  coach.swap([{ from: name, to: name, share: 0.7, once: true }]);
  coach.report({ values: { [index]: { weight: 30, reps: 10 } } });
  assert.deepEqual(coach.lastPerformance(name, true), []);
});
