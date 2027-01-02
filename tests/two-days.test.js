// Программы на 2 дня в неделю: есть везде, каждая мышца работает дважды, продвинутых честно предупреждаем.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LEVELS, options, repRange, reserveAt, usesMax } from '../js/domain.js';
import { GEAR_SETS, HOME_GOALS, homeKey } from '../js/home.js';
import { paceNote, paceOf } from '../js/ui.js';
import { catalog, homePrograms, newCoach, programs } from './helpers.js';

const two = programs.filter(p => p.dpw === 2), cards = JSON.parse(readFileSync(new URL('../data/base-exercises.json', import.meta.url)));
const cardOf = name => cards.find(x => x.plan.includes(name)) ?? cards.find(x => x.name === name);

test('два дня в неделю есть в каждом направлении и на каждом уровне', () => {
  for (const sport of ['bb', 'up', 'pl']) for (const level of LEVELS) assert.ok(two.some(p => p.sport === sport && p.level === level), `${sport} ${level}`);
  for (const level of ['beginner', 'intermediate']) assert.ok(two.some(p => p.sport === 'cf' && p.level === level), level);
  for (const sport of ['bb', 'up', 'pl', 'cf']) assert.ok(options(catalog.sport(sport).programs).dayCounts.includes(2), sport);
  for (const goal of HOME_GOALS) for (const level of LEVELS) for (const gear of GEAR_SETS) assert.equal(catalog.get(homeKey(goal, level, gear, true)).dpw, 2);
});

test('в бодибилдинге за два дня грудь, спина, бёдра и ягодицы работают дважды', () => {
  for (const p of two.filter(x => x.sport === 'bb')) {
    const met = p.weeks[0].days.map(day => new Set(day.items.flatMap(x => { const card = cardOf(x.name); return [...card.main, ...card.help]; })));
    for (const muscle of p.focus === 'glutes' ? ['quads', 'hams', 'glutes'] : ['chest', 'quads', 'hams', 'glutes']) assert.ok(met.every(x => x.has(muscle)), `${p.key}: ${muscle}`);
    assert.ok(met.every(x => x.has('lats')), p.key);
  }
});

test('веса посильны, лёгкие недели на месте, тренировка не длиннее полутора часов', () => {
  for (const p of two) {
    assert.ok(p.minutes[1] <= 90, `${p.key}: ${p.minutes}`);
    if (p.key !== 'pl_t_chaillet') assert.ok(p.weeks.some(w => /лёгкая неделя|разгрузка/i.test(w.phase)), p.key);
    for (const { days } of p.weeks) for (const { items } of days) for (const item of items) {
      if (item.kind === 'test' || !usesMax(item)) continue;
      const reps = repRange(item)[0];
      assert.ok(reps === 1 ? item.pct <= 0.95 : reserveAt(item.pct, reps) >= 0.7, `${p.key}: ${item.name} ${item.reps} × ${item.pct}`);
    }
  }
});

test('продвинутому прямо сказано про поддержание и медленный рост, среднему про плотные тренировки', () => {
  for (const p of [...two, ...homePrograms.filter(x => x.dpw === 2)]) {
    const note = paceNote(p);
    if (p.level === 'advanced') assert.match(note, /поддержание или медленный рост.*3–5 дней/s, p.key);
    else if (p.level === 'intermediate') assert.match(note, p.traits.includes('short') ? /Короткие тренировки/ : /Тренировки плотнее обычных/, p.key);
    else assert.equal(note, '', p.key);
  }
  const middle = catalog.get('cf_two_classic');
  assert.match(paceNote(middle, 'advanced'), /медленный рост/); // программа средняя, а человек продвинутый
  assert.doesNotMatch(paceNote(middle, 'beginner'), /медленный рост/);
  for (const p of programs.filter(x => x.dpw !== 2)) assert.equal(paceOf(p, 'advanced'), null, p.key);
});

test('выбор двух дней дома запоминается и не теряется, когда меняешь снаряды', () => {
  const { coach } = newCoach();
  coach.startCycle(coach.homeProgram({ goal: 'strength', gear: ['bar'], days: 2 }));
  assert.equal(coach.current.program.dpw, 2);
  assert.deepEqual(coach.state.wishes.home, { goal: 'strength', gear: ['bar'], days: 2 });
  assert.equal(coach.homeProgram(coach.state.wishes.home).key, 'hm_strength_intermediate_bar_2');
  assert.equal(coach.homeProgram({ goal: 'strength', gear: ['bar'] }).key, 'hm_strength_intermediate_bar');
});
