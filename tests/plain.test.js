// Слова для начинающих: направления, подсказка с выбором, план дня без таблицы.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SPORTS } from '../js/catalog.js';
import { ENTERED } from '../js/coach.js';
import { DIRECTIONS, MONTHS, QUESTIONS, advise, enough, plainDayTitle, plainProgram } from '../js/directions.js';
import { levelByExperience, LEVELS } from '../js/domain.js';
import { barText, loadWords, repsText, restText, restWords, setsWords, tipWords } from '../js/plain.js';
import { catalog, homePrograms, newCoach } from './helpers.js';

const cards = JSON.parse(readFileSync(new URL('../data/base-exercises.json', import.meta.url)));
const cardOf = name => cards.find(x => x.plan.includes(name)) ?? cards.find(x => x.name === name);
const text = html => html.replace(/<[^>]+>/g, '').replace(/\u00a0/g, ' ');
const every = programs => programs.flatMap(p => p.weeks.flatMap(w => w.days.map(day => ({ p, day }))));

test('у каждого направления есть описание и цель', () => {
  assert.deepEqual(Object.keys(DIRECTIONS).sort(), [...SPORTS].sort());
  for (const [sport, x] of Object.entries(DIRECTIONS)) assert.ok(x.short && x.what && x.goal.length === 2, sport);
});

test('подсказка с выбором отвечает на любые ответы и слушает главный', () => {
  const [, wants, paces] = QUESTIONS.map(([, , list]) => list.map(([key]) => key));
  const best = { look: 'bb', strong: 'pl', fit: 'cf' };
  for (const want of wants) for (const pace of paces) {
    const answers = ['gym', want, pace], found = advise(answers);
    assert.ok(enough(answers));
    assert.ok(DIRECTIONS[found.best] && DIRECTIONS[found.next] && found.best !== found.next, answers.join());
    assert.equal(found.reasons.length, 2);
    if (best[want]) assert.equal(found.best, best[want], answers.join());
  }
  assert.ok(enough(['home']) && !enough(['gym', 'look']));
  assert.equal(advise(['home']).best, 'hm');
});

test('выбранный уровень превращается в стаж того же уровня', () => {
  for (const level of LEVELS) assert.equal(levelByExperience({ years: MONTHS[level] / 12, child: false }), level);
  assert.equal(levelByExperience({ years: MONTHS.new, child: false }), 'beginner');
});

test('всё, что советуем новичку, описано простыми словами, недели сходятся с циклом', () => {
  const advised = new Set(homePrograms.filter(p => p.level === 'beginner'));
  for (const sport of ['bb', 'up', 'pl', 'cf']) for (const sex of ['male', 'female']) for (let age = 6; age <= 90; age += 4) for (const weight of [30, 55, 75, 95, 130]) {
    const { coach, clock } = newCoach({ sex, birth: 2026 - age, weight });
    coach.saveUser({ since: clock.now });
    coach.saveWishes({ sport, focus: null, days: null });
    advised.add(coach.recommend().matches[0].program);
  }
  for (const p of advised) {
    const plain = plainProgram(p);
    assert.ok(plain, p.key);
    const weeks = plain.road.flatMap(([range]) => { const [from, to = from] = range.split('–').map(Number); return Array.from({ length: to - from + 1 }, (_, i) => from + i); });
    assert.deepEqual(weeks, Array.from({ length: p.weekCount }, (_, i) => i + 1), p.key);
    for (const day of p.weeks[0].days) assert.doesNotMatch(plainDayTitle(p, day), /^(Тренировка|День) \S$/, p.key);
  }
});

test('повторы и отдых словами', () => {
  for (const [reps, many, words] of [['10', true, '10 раз'], ['1', true, '1 разу'], ['1', false, '1 раз'], ['3–4', true, '3–4 раза'], ['21', true, '21 раз'], ['5+', false, '5 раз или больше'], ['8–12 на ногу', true, '8–12 раз каждой ногой'],
    ['10–15 на сторону', true, '10–15 раз в каждую сторону'], ['30–45 с', true, '30–45 секунд'], ['30 секунд на сторону', true, '30 секунд на каждую сторону'], ['40 м', true, '40 метров'],
    ['6–10 и 12–20', false, '6–10 раз, потом 12–20 раз'], ['24 (6 по 4)', false, '24 раза, частями: 6 × 4'], ['60% от максимума', true, '60% от максимума повторов']]) assert.equal(text(repsText(reps, many)), words);
  for (const [seconds, words] of [[15, '15 секунд'], [60, '1 минута'], [75, 'чуть больше минуты'], [90, 'полторы минуты'], [100, '1 минута 40 секунд'], [120, '2 минуты'], [150, '2,5 минуты'], [300, '5 минут']]) assert.equal(text(restText(seconds)), words);
});

test('шкала усилия вместо RPE', () => {
  assert.equal(tipWords('RPE 6–7.'), 'Усилие 6–7 из 10.');
  assert.equal(tipWords('На качество, RPE 5.'), 'На качество, усилие 5 из 10.');
  for (const { day } of every(SPORTS.flatMap(x => catalog.sport(x).programs))) for (const { tip } of day.items) assert.doesNotMatch(tip && tipWords(tip), /RPE/);
});

test('вес на штанге словами', () => {
  assert.match(text(barText(15, 2.5)), /^15 кг\. .*лёгкую штангу или гантели$/);
  assert.equal(text(barText(20, 2.5)), '20 кг: одна штанга, без блинов');
  assert.equal(text(barText(35, 2.5)), '35 кг: штанга и блины 5 и 2,5 кг с каждой стороны');
  assert.equal(text(barText(107.5, 2.5)), '107,5 кг: штанга и блины 25, 15, 2,5 и 1,25 кг с каждой стороны');
});

test('любой день любой программы можно пересказать словами', () => {
  const { coach } = newCoach(), all = SPORTS.filter(x => x !== 'hm').flatMap(x => catalog.sport(x).programs), maxes = coach.shownMaxes();
  for (const { p, day } of every([...all, ...homePrograms])) {
    const home = p.sport === 'hm';
    day.items.forEach((item, i) => {
      if (item.metcon) return;
      const card = cardOf(item.name), words = [setsWords(item, maxes), ...loadWords(item, { maxes, step: 2.5, coach, card }), restWords(day.items, i, home)];
      for (const x of words) assert.ok(x && !/undefined|null|NaN|\[object/.test(x), `${p.key}, ${item.name}: ${x}`);
    });
  }
});

test('своё тело не просим подбирать по весу, а снаряд просим', () => {
  const { coach } = newCoach(), maxes = coach.shownMaxes(), base = { sets: 3, reps: '10', pct: 0, base: '', rir: 2, kind: '', note: '', loaded: true };
  const load = (name, extra) => loadWords({ ...base, name, ...extra }, { maxes, step: 2.5, coach, card: cardOf(name) }).map(text).join(': ');
  assert.equal(load('Подтягивания'), 'Усилие: Остановись, когда остаётся сил на 2 раза');
  assert.equal(load('Разведение гантелей в стороны'), 'Вес: Подбери сам: в конце должно остаться сил ещё на 2 раза');
  assert.equal(load('Планка', { reps: '30–45 с' }), 'Усилие: Остановись чуть раньше, чем устанешь совсем');
});

test('вводить максимумы не нужно, только если они уже свои', () => {
  const { coach } = newCoach(), program = catalog.get('bb_beg_fullbody');
  assert.equal(coach.knowsMaxes(program), false);
  coach.enterMax('squat', 100);
  assert.equal(coach.knowsMaxes(program), false);
  coach.enterMax('bench', 80);
  assert.equal(coach.state.maxes.bench.source, ENTERED);
  assert.equal(coach.knowsMaxes(program), true);
  assert.equal(coach.knowsMaxes(catalog.get('bb_t_contreras')), false); // максимумов в ней нет, спрашивать нечего
});
