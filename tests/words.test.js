// Простые слова: названия недель, жаргон в подсказках, склонения и пульс.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pulseZones } from '../js/cardio.js';
import { baseTip, minutes } from '../js/ui.js';
import { RULES, phaseText, simple } from '../js/words.js';
import { catalog, newCoach } from './helpers.js';

const raw = ['bb', 'up', 'pl', 'cf'].map(x => readFileSync(new URL(`../data/${x}.json`, import.meta.url), 'utf8'));
const strings = x => typeof x === 'string' ? [x] : x && typeof x === 'object' ? Object.values(x).flatMap(strings) : [];

test('минуты склоняются по последнему числу', () => {
  const words = Object.fromEntries([1, 2, 5, 11, 12, 21, 22, 34, 41, 43, 45].map(n => [n, minutes(n).split('\u00a0')[1]]));
  assert.deepEqual(words, { 1: 'минута', 2: 'минуты', 5: 'минут', 11: 'минут', 12: 'минут', 21: 'минута', 22: 'минуты', 34: 'минуты', 41: 'минута', 43: 'минуты', 45: 'минут' });
  assert.equal(minutes(45, 62), '45–62\u00a0минуты');
});

test('ступени пульса идут подряд, без пропусков', () => {
  for (let age = 10; age <= 90; age++) {
    const { low, mid, top } = pulseZones(age), [, lowEnd] = low.split('–').map(Number), [midStart, midEnd] = mid.split('–').map(Number);
    assert.equal(midStart, lowEnd + 1, `возраст ${age}`);
    assert.equal(+top.replace('от ', ''), midEnd + 1, `возраст ${age}`);
  }
});

test('каждая замена жаргона что-то находит в программах', () => {
  const all = raw.flatMap(x => strings(JSON.parse(x)));
  let left = all;
  const idle = RULES.filter(([from, to]) => {
    const next = left.map(x => x.replace(from, to)), used = next.some((x, i) => x !== left[i]);
    left = next;
    return !used;
  });
  assert.deepEqual(idle.map(([from]) => String(from)), []);
});

test('в плане, правилах и описаниях не осталось сокращений', () => {
  const jargon = /RPE|ПМ(?![а-яё])|МПК|GHD|undefined/;
  for (const sport of ['bb', 'up', 'pl', 'cf', 'hm']) {
    const data = catalog.sport(sport);
    for (const text of strings([data.rules, data.ev, data.tech, data.coaches.map(c => c.cards)])) assert.doesNotMatch(text, jargon);
    if (sport === 'hm') continue; // домашние программы собираются из готовых простых фраз
    for (const p of data.programs) {
      for (const text of strings([p.goal, p.about, p.after, p.cards])) assert.doesNotMatch(text, jargon, p.key);
      for (const week of p.weeks) {
        assert.ok(phaseText(week.phase), p.key);
        for (const item of week.days.flatMap(d => d.items)) assert.doesNotMatch(`${item.tip} ${item.tech} ${item.metcon?.label} ${item.metcon?.scheme}`, /RPE|ПМ(?![а-яё])/, p.key);
      }
    }
  }
  assert.equal(simple('RPE 6–7.'), 'Усилие 6–7 из 10.');
  assert.equal(phaseText('Накопление: лёгкая неделя'), 'Лёгкая неделя');
  assert.equal(phaseText('3×12'), '3\u00a0подхода по 12');
});

test('подробный план и подсказка включены каждому, кто ответил, что тренируется меньше 3 месяцев', () => {
  const { coach } = newCoach(), ago = months => Date.now() - months * 30.44 * 864e5;
  for (const [months, novice] of [[0, true], [2, true], [6, false], [42, false]]) {
    coach.saveUser({ since: ago(months) });
    assert.equal(coach.explain, novice, `${months} мес.`);
    assert.equal(baseTip(coach) !== '', novice, `${months} мес.`);
  }
  coach.state.prefs = { festive: true, explain: false }; // запись прежней версии: переключатель не трогали
  assert.equal(coach.explain, false);
  coach.state.user.since = ago(2);
  assert.equal(coach.explain, true);
  coach.state.prefs.detailed = false; // человек сам выключил
  assert.equal(coach.explain, false);
});
