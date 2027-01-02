// Разряды: таблицы норм, весовая категория, остаток до следующей нормы и что видно на экране.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RANKS, classOf, classesOf, normsOf, ranksFor, standing } from '../js/ranks.js';
import { rankCard, ranks } from '../js/screens/ranks.js';
import { catalog, newCoach } from './helpers.js';

const plain = html => html.replace(/<[^>]+>/g, ' ').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ');
const lifter = (maxes = {}, user = {}) => {
  const { coach, clock } = newCoach(user);
  for (const [lift, value] of Object.entries(maxes)) coach.enterMax(lift, value);
  return { coach, clock };
};
const screen = (coach, params = {}) => plain(ranks.render({ app: { coach, backButton: () => '' }, params }));

test('нормы растут с разрядом и с весовой категорией', () => {
  for (const sex of ['male', 'female']) for (const event of ['total', 'bench']) {
    let lighter = null;
    for (const top of classesOf({ sex, age: 16 })) {
      const norms = normsOf({ sex, age: 16 }, event, top);
      assert.ok(norms.every((x, i) => !i || x.norm < norms[i - 1].norm), `${sex} ${event} ${top}`);
      assert.ok(norms.every(x => x.norm % 2.5 === 0), 'шаг 2,5 кг');
      if (!norms.length) { assert.ok(event === 'bench' && [43, 53, 84].includes(top)); continue; }
      for (const { id, norm } of norms) assert.ok(!(norm <= lighter?.[id]), `${sex} ${event} ${top} ${id}`);
      lighter = Object.fromEntries(norms.map(x => [x.id, x.norm]));
    }
  }
  const get = (person, event, top, id) => normsOf(person, event, top).find(x => x.id === id)?.norm;
  assert.equal(get({ sex: 'male', age: 30 }, 'total', 83, 'kms'), 515);
  assert.equal(get({ sex: 'female', age: 30 }, 'total', 63, 'ms'), 365);
  assert.equal(get({ sex: 'male', age: 30 }, 'bench', Infinity, 'kms'), 200);
  assert.equal(get({ sex: 'male', age: 30 }, 'bench', 83, 'msmk'), undefined);
});

test('категория по весу тела, самая лёгкая только до 23 лет', () => {
  const top = (sex, weight, age = 30) => classOf({ sex, weight, age });
  assert.deepEqual([top('male', 83), top('male', 83.1), top('male', 120), top('male', 250)], [83, 93, 120, Infinity]);
  assert.deepEqual([top('female', 84), top('female', 84.5), top('female', 40)], [84, Infinity, 47]);
  assert.deepEqual([top('male', 50, 23), top('male', 50, 24), top('female', 43, 18)], [53, 59, 43]);
});

test('остаток до следующей нормы: ровно на границе норма взята', () => {
  const norms = normsOf({ sex: 'male', age: 30 }, 'total', 83), at = value => standing(norms, value);
  assert.deepEqual([at(503).rank.id, at(503).next.id, at(503).left], ['r1', 'kms', 12]);
  assert.deepEqual([at(515).rank.id, at(515).next.id, at(515).share], ['kms', 'ms', 0]);
  assert.deepEqual([at(100).rank, at(100).next.id, at(100).left], [null, 'r3', 250]);
  assert.deepEqual([at(900).rank.id, at(900).next, at(900).left], ['msmk', null, null]);
  assert.equal(normsOf({ sex: 'male', age: 17 }, 'total', 83).length, RANKS.length);
  assert.equal(normsOf({ sex: 'male', age: 18 }, 'total', 83).at(-1).id, 'r3');
});

test('карточка говорит, сколько осталось до разряда', () => {
  const { coach } = lifter({ squat: 180, bench: 120, deadlift: 203 });
  assert.match(plain(rankCard(coach)), /До КМС осталось 12 кг .*В сумме троеборья 503 кг, категория до 83 кг\./);
  assert.match(screen(coach), /Присед 180 \+ жим 120 \+ тяга 203 = 503 кг\. Осталось прибавить примерно по 4 кг/);
  assert.match(screen(coach, { event: 'bench' }), /До II разряда осталось 5 кг/);
  assert.match(screen(coach, { top: '93' }), /До КМС осталось 47 кг.*Категория не твоя/);
  assert.match(screen(coach, { top: 'open' }), /Категория свыше 120 кг/);
});

test('сумма складывается из тех же цифр, что на экране максимумов', () => {
  const { coach } = lifter({ squat: 150.24, bench: 100.26, deadlift: 180.3 });
  assert.equal(ranksFor(coach, 'total').value, 150 + 100.5 + 180.5);
});

test('по прикидке из анкеты разряд не называем', () => {
  const { coach, clock } = lifter(), program = catalog.sport('pl').programs.find(p => p.level === 'beginner' && p.maxes.includes('deadlift'));
  coach.startCycle(program);
  assert.ok(coach.maxes.squat);
  assert.equal(ranksFor(coach, 'total').value, null);
  assert.match(plain(rankCard(coach)), /Какой у тебя разряд\? Введи присед, жим лёжа и становую тягу/);
  for (let i = 0; i < 2; i++) { coach.report({}); clock.now += 864e5; }
  clock.now += 40 * 864e5;
  const guessed = Object.entries(coach.state.maxes).filter(([, m]) => m.source === 'estimated').map(([x]) => x);
  coach.answerComeback(true); // веса снизились, но остались прикидкой
  for (const lift of guessed) assert.equal(coach.state.maxes[lift].source, 'estimated', lift);
});

test('карточки нет у тех, кого разряды не касаются', () => {
  assert.equal(rankCard(lifter().coach), '');
  assert.equal(rankCard(lifter({ pullup: 12 }).coach), '');
  const { coach: child } = lifter({ squat: 40, bench: 30, deadlift: 50 }, { birth: 2016 });
  assert.equal(rankCard(child), '');
  assert.match(screen(child), /До 13 лет не проверяй/);
  const { coach: stranger } = lifter({ bench: 100 });
  stranger.state.user = null;
  assert.match(plain(rankCard(stranger)), /сколько весишь/);
  assert.match(screen(stranger), /Заполнить анкету/);
});

test('известен только жим: разряд за жим, а где его не дают, зовём ввести остальное', () => {
  assert.match(plain(rankCard(lifter({ bench: 130 }).coach)), /До I разряда осталось 10 кг .*Жим лёжа 130 кг.*Введи присед и становую тягу/);
  const { coach } = lifter({ bench: 60 }, { sex: 'female', weight: 80 });
  assert.match(plain(rankCard(coach)), /Какой у тебя разряд/);
  assert.match(screen(coach, { event: 'bench' }), /разряды за один жим лёжа не присваивают/);
});

test('подростку видны юношеские разряды и возраст, с которого присваивают', () => {
  const { coach } = lifter({ squat: 90, bench: 60, deadlift: 110 }, { birth: 2013, weight: 64 });
  const text = screen(coach);
  assert.match(text, /II юношеский/);
  assert.match(text, /кандидат в мастера спорта, присваивают с 14 лет/);
  assert.match(text, /мастер спорта, присваивают с 16 лет/);
});
