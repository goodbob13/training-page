// Разминка под каждый день программ и кардиотренировки.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cardioNames } from '../js/base.js';
import { KINDS, mainPart, maxPulse, minutesOf, pulseRange } from '../js/cardio.js';
import { Catalog } from '../js/catalog.js';
import { VIEWS } from '../js/poses.js';
import { index, search } from '../js/search.js';
import { GENERAL, exercisesOf, warmupFor } from '../js/warmup.js';

const read = name => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url)));
const cards = read('base-exercises'), cardios = read('base-cardio'), catalog = new Catalog();
const shelf = { get: id => cards.find(x => x.id === id), named: name => cards.find(x => x.plan.includes(name)) ?? cards.find(x => x.name === name) };
const lift = (name, more) => ({ name, sets: 3, reps: '5', kind: '', ...more });
const ids = list => list.map(m => m.x.id);

test('у каждого дня всех программ есть разминка под его упражнения', () => {
  let count = 0;
  for (const sport of ['pl', 'bb', 'up', 'cf', 'hm']) {
    for (const p of catalog.add(sport, read(sport)).programs) for (const week of p.weeks) for (const day of week.days) {
      if (!day.items.length) continue;
      const plan = warmupFor(day, shelf), name = `${p.key}: ${day.title}`;
      assert.equal(plan.general.length, GENERAL.length);
      assert.ok(plan.special.length >= 4 && plan.special.length <= 5, name);
      assert.ok([...plan.general, ...plan.special].every(m => m.x && m.dose && m.brief), name);
      assert.equal(new Set(ids([...plan.general, ...plan.special])).size, plan.general.length + plan.special.length, name);
      assert.ok(sport === 'hm' || plan.leads.length || plan.mixed || day.items.every(x => !x.base), name);
      count++;
    }
  }
  assert.ok(count > 5000);
});

test('движения подобраны под день: ноги, жим, тяга', () => {
  const special = (...names) => ids(warmupFor({ items: names.map(name => lift(name)) }, shelf).special);
  assert.ok(special('Присед').includes('wu_squat_deep') && special('Присед').includes('squat_air'));
  assert.ok(special('Становая тяга').includes('wu_hinge'));
  assert.ok(special('Жим лёжа').includes('wu_scap_push'));
  assert.ok(special('Подтягивания').includes('wu_scap_pull'));
  const mixed = special('Присед', 'Жим лёжа', 'Становая тяга');
  for (const id of ['squat_air', 'wu_scap_push', 'wu_hinge']) assert.ok(mixed.includes(id), id);
});

test('подводящие подходы ведут к первому рабочему весу, без максимумов даны доли', () => {
  const day = { items: [lift('Присед', { base: 'squat', pct: 0.8 }), lift('Присед', { base: 'squat', pct: 0.7 })] };
  const [lead] = warmupFor(day, shelf, { maxes: { squat: 125 }, step: 2.5 }).leads;
  assert.equal(lead.weight, 100);
  assert.deepEqual(lead.sets, [[20, 8], [50, 5], [70, 3], [85, 1]]);
  assert.ok(warmupFor(day, shelf).leads[0].share.length);
});

test('дома нет чужих снарядов и подводки со штангой, упражнения из круга видны по пометке', () => {
  const day = { items: [{ metcon: { work: ['{@Подтягивания} 5 раз', '{@Отжимания от пола} 10 раз и {@Приседания без веса} 15 раз'] } }] };
  assert.deepEqual(exercisesOf(day, shelf).map(x => x.id), ['pullup', 'pushup', 'squat_air']);
  const bare = warmupFor(day, shelf, { home: true }), withBar = warmupFor(day, shelf, { home: true, gear: 'bar' });
  for (const id of ['wu_stick', 'wu_pull_apart', 'wu_scap_pull']) assert.ok(!ids(bare.special).includes(id), id);
  assert.ok(ids(withBar.special).includes('wu_scap_pull'));
  assert.deepEqual(bare.leads, []);
  assert.equal(bare.raise.length, 2);
});

test('кардио заполнено, время и пульс считаются', () => {
  assert.equal(maxPulse(30), 187);
  assert.equal(pulseRange([4, 90, 95, ''], 30), '168–178');
  const walk = cardios.find(x => x.id === 'walk');
  assert.equal(pulseRange(mainPart(walk.plan), 25), '111–130');
  for (const x of cardios) {
    assert.ok(VIEWS[x.view] && KINDS[x.kind], x.id);
    assert.ok(x.steps.length > 1 && x.src.length && x.goal && x.who && x.week && x.mix && x.grow && x.sense, x.id);
    for (const [, url] of x.src) assert.match(url, /^https:\/\//);
    assert.ok(x.time || minutesOf(x.plan) >= 10, x.id);
    for (const [times, parts] of x.plan) for (const [minutes, low, high, name] of parts) assert.ok(times > 0 && minutes > 0 && (low === null || low < high) && high <= 100 && name, x.id);
  }
});

test('кардио находится по обычным словам и с опечатками', () => {
  const entries = index(cardios, cardioNames);
  for (const [query, id] of [['ходьба', 'walk'], ['хадьба', 'walk'], ['табата', 'tabata'], ['тобата', 'tabata'], ['4x4', 'four'], ['скокалка', 'rope'], ['зона 2', 'easy_bike'], ['плавание', 'swim'], ['12-3-30', 'incline'], ['лестница', 'stairs'], ['трусца', 'easy_run'], ['шаги', 'steps']]) {
    assert.equal(search(entries, query).items[0]?.id, id, `«${query}»`);
  }
  for (const x of cardios) assert.equal(search(entries, x.name).items[0]?.id, x.id, x.name);
});
