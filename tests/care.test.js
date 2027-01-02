// «Что-то беспокоит»: замены на один день и до выздоровления во всех программах, возврат к прежнему плану, экран.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PLACES, loadOf, strained } from '../js/joints.js';
import { catalog, homePrograms, newCoach, programs } from './helpers.js';

globalThis.matchMedia = () => ({ matches: true });
globalThis.requestAnimationFrame = () => 0;
globalThis.fetch = async path => new Response(readFileSync(new URL(`../${path}`, import.meta.url)));
const { exerciseOf, exercises } = await import('../js/base.js');
const { MILD, PAIN } = await import('../js/care.js');
const { care, careBand } = await import('../js/screens/care.js');
await care.ready();

const named = new Map(), shelf = { get: id => exercises.get(id), named: name => { if (!named.has(name)) named.set(name, exerciseOf(name)); return named.get(name); } };
const DAY = 864e5, isTest = item => ['test', 'max_reps'].includes(item.kind), idOf = item => shelf.named(item.name)?.id ?? item.name;
const everyone = [...programs, ...homePrograms.filter((_, i) => i % 11 === 0)], ZONES = [['knee'], ['shoulder'], ['back'], PLACES];
/** Тренер на нужном дне программы. */
const standing = (program, week, day) => {
  const { coach, clock } = newCoach();
  for (const [lift, value] of Object.entries({ squat: 140, bench: 100, deadlift: 170, ohp: 60 })) coach.enterMax(lift, value);
  coach.startCycle(program);
  Object.assign(coach.state.cycle, { week, day });
  return { coach, clock };
};
const firstDays = program => program.weeks[0].days.flatMap((day, i) => day.items.length ? [i] : []);
const twice = day => { const ids = day.items.filter(x => !x.metcon && !x.skip).map(idOf); return ids.filter((id, i) => ids.indexOf(id) !== i); };
const findDay = check => { for (const program of programs) for (const [week, x] of program.weeks.entries()) for (const [day, y] of x.days.entries()) if (check(program, y)) return [program, week, day]; };
const lift = name => (program, day) => program.sport === 'pl' && day.items.some(x => x.name === name && x.pct && !isTest(x));

test('мягкие замены на сегодня встают в план, нагружают место меньше и уходят без следа', () => {
  for (const program of everyone) for (const day of firstDays(program)) for (const zones of ZONES) {
    const { coach } = standing(program, 0, day), before = coach.current.day, where = `${program.key}, день ${day + 1}, ${zones}`;
    const plan = coach.care.plan(zones, shelf);
    coach.care.start({ zones, feel: MILD }, shelf);
    const now = coach.current.day;
    assert.equal(now.items.length, before.items.length, where);
    for (const { index, item, hit, options, test: max } of plan) {
      const next = now.items[index];
      if (max) { assert.deepEqual(next, item, `${where}: проверку максимума не трогаем`); continue; }
      if (!options.length) { assert.equal(next.name, item.name); continue; }
      if (options[0].share) assert.equal(next.share, options[0].share, `${where}: ${item.name}`);
      else for (const zone of hit) assert.ok(loadOf(idOf(next), zone) < loadOf(idOf(item), zone), `${where}: ${item.name} → ${next.name}`);
    }
    assert.ok(twice(now).length <= twice(before).length, `${where}: одно упражнение дважды: ${twice(now)}`);
    before.items.forEach((item, i) => { if (!item.metcon && !plan.some(x => x.item.name === item.name)) assert.deepEqual(now.items[i], item, where); });
    coach.care.finish();
    assert.deepEqual(coach.current.day, before, where);
    assert.deepEqual(coach.swaps, []);
  }
});

test('«Пока не пройдёт» меняет и следующие тренировки, но не проверки максимума', () => {
  for (const program of everyone) for (const zones of ZONES) {
    const { coach } = standing(program, 0, firstDays(program)[0]);
    coach.care.start({ zones, feel: MILD, until: true }, shelf);
    program.weeks.forEach((week, w) => week.days.forEach((plan, d) => {
      const day = coach.dayAt(w, d), where = `${program.key}, неделя ${w + 1}, день ${d + 1}, ${zones}`;
      if (w || d >= firstDays(program)[0]) assert.ok(twice(day).length <= twice(plan).length, `${where}: одно упражнение дважды: ${twice(day)}`);
      plan.items.forEach((item, i) => { if (isTest(item)) assert.deepEqual(day.items[i], item, where); });
    }));
  }
});

test('совет, чем замена мягче, остаётся в плане дня', () => {
  const [program, week, day] = findDay(lift('Присед')), { coach } = standing(program, week, day), before = coach.current.day;
  const { index, options } = coach.care.plan(['knee'], shelf).find(x => x.from === 'Присед');
  for (const option of options) {
    coach.care.start({ zones: ['knee'], feel: MILD, picks: { [index]: option } }, shelf);
    assert.equal(coach.care.advise(coach.current.day, shelf).items[index].tip, option.why);
  }
  coach.care.finish();
  assert.equal(coach.care.advise(before, shelf), before);
});

test('«Болит» убирает упражнения только сегодня', () => {
  const [program, week, day] = findDay(lift('Присед')), { coach } = standing(program, week, day);
  coach.care.start({ zones: ['knee'], feel: PAIN, until: true }, shelf);
  for (const [i, item] of coach.current.day.items.entries()) assert.equal(!!item.skip, strained(idOf(coach.plainDay.items[i]), ['knee']).length > 0, item.name);
  assert.ok(coach.swaps.every(x => x.at));
});

test('замены самого человека возвращаются, когда всё прошло', () => {
  const [program, week, day] = findDay((p, d) => p.sport === 'bb' && d.items.some(x => shelf.named(x.name)?.id === 'rdl')), { coach } = standing(program, week, day);
  const index = coach.plainDay.items.findIndex(x => shelf.named(x.name)?.id === 'rdl'), from = coach.plainDay.items[index].name;
  for (const once of [true, false]) for (const until of [true, false]) {
    coach.unswap({ from });
    coach.swap({ from, to: 'Румынская тяга с гантелями', once });
    const mine = coach.swaps, shown = coach.current.day;
    coach.care.start({ zones: ['back'], feel: MILD, until }, shelf);
    assert.notDeepEqual(coach.current.day, shown);
    coach.care.start({ zones: ['back'], feel: PAIN }, shelf); // передумал
    assert.ok(coach.current.day.items[index].skip);
    coach.care.finish();
    assert.deepEqual(coach.swaps, mine, `once ${once}, until ${until}`);
  }
});

test('на следующий день спрашиваем, как дела, через две недели напоминаем о враче', () => {
  const [program, week, day] = findDay(lift('Присед')), { coach, clock } = standing(program, week, day);
  coach.care.start({ zones: ['knee'], feel: MILD }, shelf);
  assert.ok(coach.care.active);
  assert.match(careBand(coach), /Бережём колено/);
  coach.skipDay();
  assert.ok(!coach.care.active);
  assert.match(careBand(coach), /Как сейчас колено\?/);
  clock.now += 15 * DAY;
  coach.care.start({ zones: ['knee', 'back'], feel: MILD, until: true }, shelf);
  assert.equal(coach.care.days, 15);
  assert.match(careBand(coach), /Пора показаться врачу/);
  coach.startCycle(program);
  assert.ok(!coach.care.active, 'новая программа начинается без прежних замен');
  coach.care.finish();
  assert.equal(careBand(coach), '');
});

test('в комплексах кроссфита бег и прыжки меняем сами, объём пересчитан', () => {
  const [program, week, day] = findDay((p, d) => p.sport === 'cf' && d.items.some(x => x.metcon?.work.some(line => /\d+ м бега/.test(line)))), { coach } = standing(program, week, day);
  const before = coach.current.day;
  coach.care.start({ zones: ['knee'], feel: MILD }, shelf);
  assert.ok(!coach.current.day.items.some(x => x.metcon?.work.some(line => /бега/.test(line))));
  coach.care.finish();
  assert.deepEqual(coach.current.day, before);
});

test('экран открывается в любой программе и на любом дне', () => {
  for (const program of everyone) for (const day of firstDays(program)) {
    const { coach } = standing(program, 0, day), app = { coach, backButton: () => '', redirect: () => 'redirect', render() {} };
    for (const feel of [null, MILD, PAIN]) for (const zones of [[], ['knee'], PLACES]) {
      const html = care.render({ app, params: { zones, feel, until: false, picks: {} } });
      assert.doesNotMatch(html, /undefined|null|NaN|\[object/, `${program.key} ${feel} ${zones}`);
    }
  }
  const { coach } = newCoach();
  coach.state.user = null;
  assert.equal(care.render({ app: { coach, redirect: () => 'redirect' }, params: { zones: [], picks: {} } }), 'redirect');
});
