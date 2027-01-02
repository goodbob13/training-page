// «Что-то беспокоит»: мягкие замены не портят программу и правда мягче.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PLACES, gentleList, gentler, loadOf, rated, reasonFor, strained } from '../js/joints.js';
import { homePrograms, programs } from './helpers.js';

const cards = JSON.parse(readFileSync(new URL('../data/base-exercises.json', import.meta.url))), byId = new Map(cards.map(x => [x.id, x]));
const named = name => cards.find(x => x.plan.includes(name)) ?? cards.find(x => x.name === name);
// Здесь важно дыхание, а не отдельная мышца
const ENGINE = new Set(['jump_rope', 'run', 'ski_erg', 'row_erg', 'sled_push']);

test('у каждого упражнения базы, кроме разминки, есть оценка нагрузки', () => {
  for (const x of cards) if (x.group !== 'warmup') assert.ok(rated(x.id), x.id);
});

test('замена нагружает место меньше, работает на те же мышцы и объяснена', () => {
  for (const zone of PLACES) for (const x of cards) for (const id of gentleList(zone, x.id)) {
    const about = `${zone}: ${x.id} → ${id}`;
    assert.ok(byId.has(id), about);
    assert.ok(strained(x.id, [zone]).length, `${about}: менять незачем`);
    assert.ok(loadOf(id, zone) < loadOf(x.id, zone), about);
    assert.ok(reasonFor(zone, id), about);
    if (!ENGINE.has(x.id)) assert.ok(byId.get(id).main.some(m => x.main.includes(m)), `${about}: другие мышцы`);
  }
});

test('в каждой программе есть что предложить, и главное движение силовой программы сначала просто облегчаем', () => {
  for (const p of [...programs, ...homePrograms.filter((_, i) => i % 7 === 0)]) for (const day of p.weeks[0].days) for (const item of day.items) {
    if (item.metcon) continue;
    const x = named(item.name);
    for (const zone of strained(x.id, PLACES)) {
      const options = gentler(x.id, [zone], { strength: p.sport === 'pl', lock: !!item.pct && p.sport === 'pl', loaded: item.loaded, beginner: p.level === 'beginner' });
      assert.ok(options.length, `${p.key}: ${item.name}, ${zone}`);
      if (item.pct && p.sport === 'pl') assert.ok(options[0].share && options[0].id === x.id, `${p.key}: ${item.name}`);
      for (const { id, why } of options) assert.ok(byId.has(id) && why);
    }
  }
});

test('два места сразу: замена не переносит нагрузку с одного на другое', () => {
  for (const zones of [['knee', 'back'], ['knee', 'shoulder'], ['shoulder', 'back'], PLACES]) for (const x of cards) for (const { id, share } of gentler(x.id, zones)) {
    if (share) continue;
    for (const zone of zones) assert.ok(loadOf(id, zone) <= Math.max(1, loadOf(x.id, zone)), `${zones}: ${x.id} → ${id}`);
  }
});

test('не предлагаем то, что уже стоит в этот день, чего нет дома и что рано новичку', () => {
  assert.ok(gentler('squat', ['knee'], { taken: new Set(['leg_press']) }).every(x => x.id !== 'leg_press'));
  assert.deepEqual(gentler('h_pistol', ['knee'], { loaded: false, fits: () => false }), []);
  assert.ok(gentler('deadlift', ['back'], { beginner: true }).every(x => x.id !== 'deadlift_blocks'));
  assert.deepEqual(gentler('curl', PLACES), []);
});
