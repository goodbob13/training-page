import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as d from '../js/domain.js';
import { EASY, HARD, MISSED, SKIPPED } from '../js/coach.js';
import { catalog, homePrograms, newCoach, programs } from './helpers.js';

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

test('каждую из 164 программ можно пройти до конца', () => {
  assert.equal(programs.length, 164);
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

/** Дневник без времени и записей: только то, что видит человек. */
const diary = ({ maxes, log, history, cycle }) => ({ maxes, log, history, place: cycle && [cycle.week, cycle.day] });

/** Случайный, но повторимый отчёт. */
function answerFor(coach, random) {
  const marks = {}, values = {}, { items } = coach.current.day;
  items.forEach((item, i) => {
    if (random() < 0.15) marks[i] = random() < 0.5 ? MISSED : SKIPPED;
    else if (!d.usesMax(item) && !item.kind && !item.metcon && random() < 0.4) values[i] = { weight: 20 + Math.round(random() * 40), reps: 8 };
  });
  for (const { index, lift } of coach.tests) if (random() < 0.5) values[index] = d.REP_LIFTS.includes(lift) ? { reps: 9 } : { weight: 90, reps: 2 };
  return { marks, values, effort: [null, null, EASY, HARD][Math.floor(random() * 4)] };
}
function dice(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }

test('исправленный день даёт тот же дневник, что и верный отчёт сразу', () => {
  [...programs.filter((_, i) => i % 4 === 0), ...homePrograms.filter((_, i) => i % 9 === 0)].forEach((program, n) => {
    const random = dice(n + 7), wrong = start(program.key, n % 2 ? BIG : {}), right = start(program.key, n % 2 ? BIG : {});
    const total = Math.min(14, program.weeks.flatMap(w => w.days).length - 1), at = Math.floor(random() * total);
    let id, answer;
    for (let i = 0; i < total; i++) {
      for (const x of [wrong, right]) x.clock.now += 36e5 * 30;
      const { coach } = right;
      if (!coach.current.day.items.length) { coach.skipDay(); wrong.coach.skipDay(); continue; }
      const good = answerFor(coach, random), key = right.clock.now;
      if (i === at) { [id, answer] = [key, good]; wrong.coach.report({ ...answerFor(wrong.coach, random), id }); } else wrong.coach.report({ ...good, id: key });
      coach.report({ ...good, id: key });
      if (i === at + 1) for (const x of [wrong, right]) x.coach.enterMax('bench', 95);
    }
    if (!id) return;
    const { base } = wrong.coach.state.cycle, before = structuredClone(base);
    for (const other of [{ effort: HARD }, { marks: { 0: MISSED } }, answer]) wrong.coach.amend(id, other); // правок может быть несколько
    assert.deepEqual(wrong.coach.state.cycle.base, before);
    assert.deepEqual(diary(wrong.coach.state), diary(right.coach.state), program.key);
  });
});

test('перед прошедшим днём видны те веса, что стояли тогда', () => {
  const { coach } = start('pl_general_int_classic', BIG);
  for (let i = 0; i < 10; i++) train(coach);
  const [first] = coach.pastDays, then = coach.before(first.id);
  near(then.maxes.squat, 150);
  assert.deepEqual([then.current.cycle.week, then.current.cycle.day, coach.pastDays.length], [0, 0, 10]);
});

test('исправление старого дня сдвигает максимумы, а место в плане остаётся', () => {
  const { coach } = start('pl_general_int_classic', BIG);
  for (let i = 0; i < 6; i++) train(coach);
  const { id, plan } = coach.pastDays[0], marks = Object.fromEntries(plan.items.flatMap((x, i) => d.usesMax(x) ? [[i, MISSED]] : []));
  const { shifts } = coach.amend(id, { marks });
  assert.ok(shifts.length && shifts.every(x => x.after < x.before));
  assert.deepEqual([coach.current.cycle.week, coach.current.cycle.day, coach.state.log.length], [1, 2, 6]);
});

test('пропущенный по ошибке день можно записать, а последний отчёт отменить', () => {
  const { coach } = start('pl_general_int_classic', BIG);
  coach.skipDay();
  train(coach);
  const [skipped, last] = coach.pastDays;
  assert.equal(skipped.type, 'skip');
  coach.amend(skipped.id, {});
  assert.deepEqual([coach.state.log.length, coach.canUndo(skipped.id), coach.canUndo(last.id)], [2, false, true]);
  coach.undo(last.id);
  assert.deepEqual([coach.state.log.length, coach.current.cycle.day, coach.pastDays.length], [1, 1, 1]);
});

test('последний день цикла можно исправить, пока не начат новый', () => {
  const { coach } = start('pl_general_int_classic', BIG);
  while (coach.current) train(coach);
  const last = coach.pastDays.at(-1);
  coach.undo(last.id);
  assert.equal(coach.current.cycle.day, last.day);
  train(coach);
  assert.equal(coach.current, null);
  coach.startCycle(catalog.get('pl_general_int_classic'));
  assert.deepEqual(coach.pastDays, []);
});

test('цикл, начатый в прежней версии, тоже можно исправить', () => {
  let recovered = 0;
  for (const program of programs) {
    const random = dice(program.key.length + 3), { coach, clock } = start(program.key, BIG);
    for (let i = 0; i < 5; i++) {
      clock.now += 36e5 * 30;
      if (coach.current.day.items.length) coach.report({ marks: random() < 0.3 ? { 0: MISSED } : {} }); else coach.skipDay();
    }
    const { cycle } = coach.state, before = structuredClone(diary(coach.state));
    delete cycle.base;
    delete cycle.events;
    if (coach.pastDays.length) recovered++;
    assert.deepEqual(diary(coach.state), before);
    const first = coach.pastDays.find(x => x.plan.items.length);
    if (first) { coach.amend(first.id, first); assert.deepEqual(diary(coach.state).maxes, before.maxes, program.key); }
  }
  assert.ok(recovered > 120, `восстановлено ${recovered}`);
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
  clock.now += 10 * 864e5 + 1000;
  assert.deepEqual(coach.comeback, { daysOff: 10, week: 1, factor: 1 });
  clock.now += 10 * 864e5;
  assert.equal(coach.comeback.factor, 0.95);
  coach.answerComeback(true);
  near(coach.maxes.squat, squat * 0.95);
  assert.equal(coach.comeback, null);
});

test('с 13 лет советы и веса как у взрослого', () => {
  for (const age of [13, 15, 17]) {
    const teen = newCoach({ birth: 2026 - age }).coach, adult = newCoach({ birth: 2026 - 25 }).coach;
    for (const sport of ['bb', 'up', 'pl', 'cf']) {
      for (const coach of [teen, adult]) { coach.saveUser({ since: Date.UTC(2016, 0, 1) }); coach.saveWishes({ sport }); }
      assert.equal(teen.level, 'advanced');
      assert.deepEqual(teen.recommend().matches.map(m => m.program.key), adult.recommend().matches.map(m => m.program.key), `${age} ${sport}`);
    }
    assert.equal(d.ageFactor(age), 1);
  }
});

test('ограничения по возрасту: до 13 лет нет программ до отказа, но максимум вводить можно', () => {
  const { coach } = newCoach({ birth: 2026 - 12 });
  assert.equal(d.ageFactor(12), 0.85);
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
  for (const sport of ['pl', 'bb', 'up', 'cf']) for (const years of [0.3, 3, 8]) for (const age of [16, 30, 65]) for (const sex of ['male', 'female']) {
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

test('стёртый посреди цикла максимум заменяет прикидка, и прошлые дни исправляются как раньше', () => {
  const { coach, clock } = start('pl_general_int_classic', BIG), day = () => { clock.now += 2 * 864e5; }, last = () => coach.state.history.squat.at(-1)[1];
  coach.report({ id: clock.now });
  day();
  coach.eraseMax('squat');
  const { value, source } = coach.state.maxes.squat;
  assert.equal(source, 'estimated');
  assert.ok(value < 150);
  assert.ok(Math.abs(last() - value) < 0.01);
  assert.ok(!coach.gains.some(([lift]) => lift === 'squat'));
  coach.report({ id: clock.now });
  const before = structuredClone(diary(coach.state)), [first] = coach.pastDays;
  coach.amend(first.id, first);
  assert.deepEqual(diary(coach.state), before);
  day();
  coach.eraseMax('bench'); // стёр и сразу ввёл: прикидка в истории не нужна
  coach.enterMax('bench', 105);
  assert.equal(coach.state.history.bench.filter(([at]) => at >= clock.now).length, 1);
  const typed = structuredClone(diary(coach.state));
  coach.amend(first.id, first);
  assert.deepEqual(diary(coach.state), typed);
});

test('спад максимума: прикидка уточнилась, сила снизилась или человек сам поправил цифру', () => {
  const drop = (coach, part) => { coach.state.maxes.squat.value *= part; return coach.gains.find(([lift]) => lift === 'squat'); };
  const { coach } = start('pl_general_int_classic', BIG);
  assert.equal(drop(coach, 0.99), undefined); // обычный разброс
  const [, gain, guess] = drop(coach, 0.9);
  assert.ok(gain < -15 && !guess);
  const { coach: fixed } = start('pl_general_int_classic', BIG);
  fixed.enterMax('squat', 120); // опечатка на старте: это не спад
  assert.equal(drop(fixed, 1), undefined);
  near(drop(fixed, 0.9)[1], -12);
  const { coach: fresh } = start('pl_general_int_classic', {});
  assert.equal(drop(fresh, 0.9)[2], true);
});
