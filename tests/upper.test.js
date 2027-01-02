// Программы «Только верх»: ног нет, веса посильны, цикл заканчивается проверкой.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as d from '../js/domain.js';
import { catalog, newCoach } from './helpers.js';

const { programs } = catalog.sport('up');
const cards = JSON.parse(readFileSync(new URL('../data/base-exercises.json', import.meta.url)));
const LEGS = ['quads', 'hams', 'glutes', 'calves', 'adductors'];
const itemsOf = week => week.days.flatMap(day => day.items);

test('в программах на верх нет упражнений на ноги', () => {
  assert.equal(programs.length, 27);
  for (const [name] of catalog.sport('up').ex) {
    const card = cards.find(x => x.plan.includes(name));
    assert.ok(!card.main.some(m => LEGS.includes(m)), name);
  }
  for (const p of programs) assert.ok(p.maxes.every(x => ['bench', 'ohp', 'pullup'].includes(x)), p.key);
});

test('в каждом цикле есть лёгкая неделя и контроль, вес в жимах посилен', () => {
  for (const p of programs) {
    assert.ok([8, 12].includes(p.weekCount), p.key);
    assert.ok(p.weeks.some(w => w.phase === 'Лёгкая неделя'), p.key);
    assert.equal(p.weeks.at(-1).phase, 'Контроль', p.key);
    for (const week of p.weeks) for (const item of itemsOf(week)) {
      if (item.kind === 'test' || !d.usesMax(item)) continue;
      const reps = d.repRange(item)[0];
      assert.ok(reps === 1 ? item.pct <= 0.95 : d.reserveAt(item.pct, reps) >= 0.7, `${p.key}: ${item.name} ${item.reps} × ${item.pct}`);
    }
  }
});

test('в последнюю неделю есть проверка, она обновляет максимум', () => {
  const p = catalog.get('up_beg_three'), { coach } = newCoach({ since: Date.UTC(2026, 6, 1) });
  coach.enterMax('bench', 60);
  coach.startCycle(p);
  while (coach.current?.cycle.week < p.weekCount - 1) coach.report({ marks: {} });
  assert.ok(coach.tests.length);
  const { index } = coach.tests[0];
  const summary = coach.report({ marks: {}, values: { [index]: { weight: 60, reps: 5 } } });
  assert.equal(summary.tested[0].lift, 'bench');
});

test('помощь гравитрона не принимаем за вес, который надо прибавлять', () => {
  const items = programs.flatMap(p => p.weeks.flatMap(itemsOf)).filter(x => x.name === 'Подтягивания в гравитроне');
  assert.ok(items.length && items.every(x => !x.loaded && x.harder));

  const { coach } = newCoach({ since: Date.UTC(2026, 6, 1) });
  coach.startCycle(catalog.get('up_beg_strength'));
  const spot = () => coach.current.day.items.findIndex(x => x.name === 'Подтягивания в гравитроне');
  assert.equal(coach.aim(coach.current.day.items[spot()]), null);
  coach.report({ marks: {}, values: { [spot()]: { reps: 8 } } });
  coach.skipDay();
  assert.deepEqual(coach.aim(coach.current.day.items[spot()]), { reps: 5, harder: true });
});
