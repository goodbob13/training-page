// Календарь: раскладка программы по дням недели, сдвиги и экраны.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrange, helpful, longestRun, monthStart, suggested, weekdayOf } from '../js/schedule.js';
import { dayOf, timeOf } from '../js/weight.js';
import { emptyFood } from '../js/food.js';
import { catalog, homePrograms, newCoach, programs } from './helpers.js';
import { calendar, weekStrip, when } from '../js/screens/calendar.js';
import { summary } from '../js/screens/report.js';

const DAY = 864e5, byDpw = n => programs.find(p => p.dpw === n && p.weeks.every(w => w.days.length === n && w.days.every(d => d.items.length)));
const on = (...date) => new Date(...date, 12).getTime();
/** 4 января 2027 это понедельник. */
function begin(program, days, at = on(2027, 0, 4)) {
  const { coach, clock } = newCoach();
  clock.now = at;
  coach.startCycle(program);
  if (days) coach.schedule.choose(days);
  return { coach, clock, dates: (n = 4) => coach.schedule.plan().slice(0, n).map(x => new Date(timeOf(x.date)).getDate()) };
}
const view = (coach, params = {}) => calendar.render({ app: { coach, backButton: () => '' }, params });
const clean = html => { assert.doesNotMatch(html, /undefined|NaN|\[object|Invalid/); return html; };

test('дни недели и начало месяца считаются верно, в том числе при переводе часов', () => {
  assert.equal(weekdayOf(dayOf(on(2027, 0, 4))), 0);
  assert.equal(weekdayOf(dayOf(on(2027, 0, 10))), 6);
  for (let month = 0; month < 30; month++) {
    const start = monthStart(dayOf(on(2026, 0, 31)), month), at = new Date(timeOf(start));
    assert.deepEqual([at.getDate(), at.getMonth()], [1, month % 12]);
  }
});

test('каждой программе советуем столько дней, на сколько она рассчитана', () => {
  for (const p of [...programs, ...homePrograms]) {
    const days = suggested(p);
    assert.equal(new Set(days).size, p.dpw, p.key);
    assert.ok(days.every(x => x >= 0 && x < 7) && p.dpw <= 6, p.key);
  }
  assert.deepEqual(suggested({ dpw: 3, schedule: 'Пн / Ср / Пт или Вт / Чт / Сб' }), [0, 2, 4]);
  assert.deepEqual(suggested({ dpw: 5, schedule: 'Пн грудь / Вт спина / Ср отдых / Чт ноги / Пт плечи / Сб руки' }), [0, 1, 3, 4, 5]);
  assert.deepEqual([[0, 6], [0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 3, 4, 5, 6]].map(longestRun), [2, 1, 2, 7]);
});

test('какие бы дни ни отметили, тренировок не чаще и не больше подряд, чем в программе', () => {
  const kinds = new Map([...programs, ...homePrograms].map(p => [String([p.dpw, suggested(p)]), p]));
  for (const p of kinds.values()) for (let mask = 1; mask < 128; mask++) {
    const free = [0, 1, 2, 3, 4, 5, 6].filter(x => mask >> x & 1), days = arrange(free, p);
    assert.ok(days.length && days.length <= p.dpw && days.every(x => free.includes(x)), `${p.key}: ${free}`);
    assert.ok(longestRun(days) <= longestRun(suggested(p)), `${p.key}: ${free} → ${days}`);
    const day = helpful(free, p);
    if (days.length < p.dpw && day !== null) assert.ok(arrange([...free, day].sort(), p).length > days.length);
  }
  const three = byDpw(3), four = byDpw(4);
  assert.deepEqual(arrange([0, 1, 2, 3, 4, 5, 6], three), [0, 2, 4], 'свободна вся неделя: как советует программа');
  assert.deepEqual(arrange([0, 1, 2], three), [0, 2]);
  assert.equal(helpful([0, 1, 2], three), 4);
  assert.deepEqual(arrange([1, 3, 5], three), [1, 3, 5]);
  assert.equal(arrange([0, 1, 2, 3], four).length, 3);
});

test('отдых стоит между теми же тренировками, что и в программе', () => {
  const kinds = new Map([...programs, ...homePrograms].map(p => [String([p.dpw, suggested(p), p.weeks.map(w => w.days.length)]), p]));
  for (const p of kinds.values()) for (const free of [suggested(p), [0, 1, 2, 3, 4, 5, 6], [0, 2, 3, 5, 6], [1, 2, 4, 5], [0, 1, 2, 3, 4]]) for (let shift = 0; shift < 7; shift++) {
    const { coach } = begin(p, free, on(2027, 0, 4 + shift)), plan = coach.schedule.plan(), advice = suggested(p);
    const weeks = (plan.at(-1).date - plan[0].date) / 7, need = plan.length / coach.schedule.days.length;
    assert.ok(weeks <= need * 1.4 + 2, `${p.key}: ${free} растянулось до ${weeks} недель вместо ${need}`);
    plan.slice(1).forEach((x, i) => {
      const before = plan[i], full = p.weeks[before.week].days.length === p.dpw, last = x.week !== before.week;
      const gap = (advice[last ? 0 : (before.day + 1) % p.dpw] - advice[last ? p.dpw - 1 : before.day] + 7) % 7 || 7;
      if (full && gap > 1) assert.ok(x.date - before.date > 1, `${p.key}: ${free}, неделя ${before.week + 1}, день ${before.day + 1}`);
    });
  }
});

test('тренировался вне плана: следующая сдвигается, чтобы остался отдых', () => {
  const { coach, clock, dates } = begin(byDpw(3), [0, 2, 4]), done = () => coach.report({ marks: {}, values: {}, effort: null });
  done(); // понедельник
  clock.now += DAY;
  assert.equal(coach.schedule.rested, false);
  done(); // и вторник подряд
  assert.deepEqual(dates(), [8, 11, 13, 15], 'среда пропущена: после вторника нужен день отдыха');
});

test('любая программа целиком ложится на выбранные дни', () => {
  for (const p of programs.filter(x => x.dpw > 2)) {
    const { coach } = begin(p, [1, 3, 6]), plan = coach.schedule.plan();
    assert.equal(plan.length, p.weeks.flatMap(w => w.days).filter(d => d.items.length).length, p.key);
    assert.ok(plan.every((x, i) => [1, 3, 6].includes(weekdayOf(x.date)) && (!i || x.date > plan[i - 1].date)), p.key);
  }
});

test('сделанная, пропущенная и отменённая тренировка сдвигают остальные', () => {
  const { coach, clock, dates } = begin(byDpw(3), [0, 2, 4]);
  assert.deepEqual(dates(), [4, 6, 8, 11]);
  assert.equal(coach.schedule.training, true);
  const { id } = coach.report({ marks: {}, values: {}, effort: null });
  assert.deepEqual(dates(), [6, 8, 11, 13]);
  assert.equal(coach.schedule.training, true, 'сегодня тренировка уже была');
  coach.undo(id);
  assert.deepEqual(dates(), [4, 6, 8, 11]);
  coach.skipDay();
  assert.deepEqual(dates(), [6, 8, 11, 13], 'пропустил сегодня: следующая не сегодня');
  clock.now += DAY;
  assert.equal(coach.schedule.training, false);
  clock.now += 2 * DAY; // четверг, среда прошла
  assert.deepEqual(dates(), [8, 11, 13, 15]);
  assert.equal(new Date(timeOf(coach.schedule.missed)).getDate(), 6);
  assert.match(weekStrip(coach), /Тренировка ждёт тебя завтра\. Можно и сегодня/);
  coach.report({ marks: {}, values: {}, effort: null }); // вне расписания
  assert.deepEqual(dates(), [11, 13, 15, 18], 'на следующий день после неё не ставим');
  assert.equal(coach.schedule.missed, null);
});

test('день отдыха из программы проходит сам, даже если его не отметили', () => {
  const p = programs.find(x => x.weeks.some(w => w.days.some((d, i) => i && !d.items.length))), { coach, clock } = begin(p, [0, 1, 2, 3, 4, 5]);
  while (coach.current.day.items.length) { coach.report({ marks: {}, values: {}, effort: null }); clock.now += DAY; }
  const { next, today } = coach.schedule;
  assert.ok(next.date > today);
  clock.now = timeOf(next.date);
  assert.equal(coach.schedule.next.date, next.date, 'отдых не сдвигается вместе с сегодняшним днём');
  assert.match(weekStrip(coach), /Отдых позади/);
  coach.skipDay();
  assert.equal(coach.schedule.next.date, next.date);
});

test('снять можно все дни, кроме последнего', () => {
  const { coach } = begin(byDpw(3));
  assert.equal(coach.schedule.on, false);
  for (const day of [1, 3, 5, 6]) assert.ok(coach.schedule.toggle(day), 'до выбора меняем совет программы');
  assert.deepEqual(coach.schedule.free, [0, 1, 2, 3, 4, 5, 6]);
  assert.deepEqual(coach.schedule.days, [0, 2, 4]);
  for (const day of [0, 1, 2, 3, 4, 6]) coach.schedule.toggle(day);
  assert.equal(coach.schedule.toggle(5), false);
  assert.deepEqual(coach.schedule.days, [5]);
});

test('новая программа с другим числом тренировок: дни те же, но мы об этом говорим один раз', () => {
  const { coach } = begin(byDpw(3), [0, 2, 4]);
  coach.startCycle(byDpw(4));
  assert.ok(coach.schedule.stale);
  assert.match(weekStrip(coach), /рассчитана на 4\u00a0дня в неделю, а в отмеченные помещается 3/);
  assert.match(view(coach), /Оставить так/);
  coach.schedule.keep();
  assert.ok(!coach.schedule.stale);
  assert.doesNotMatch(weekStrip(coach), /помещается/);
});

test('норма питания берёт дни тренировок из календаря', () => {
  const { coach, clock } = begin(byDpw(4), [0, 2, 4]);
  coach.state.food = { ...emptyFood(), height: 180, split: true };
  assert.equal(coach.diet.trainings, 3);
  assert.equal(coach.diet.trains(), true);
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(x => coach.schedule.trains(coach.schedule.today + x)), [true, false, true, false, true, false, false]);
  coach.schedule.drop();
  assert.equal(coach.schedule.trains(coach.schedule.today), null);
  coach.schedule.choose([0, 2, 4]);
  clock.now += DAY;
  assert.equal(coach.diet.trains(), false);
  coach.diet.choose(true);
  assert.equal(coach.diet.trains(), true, 'ответ человека главнее');
});

test('календарь открывается в любом состоянии', () => {
  const empty = newCoach().coach;
  empty.state.user = null;
  assert.match(clean(view(empty)), /Выбрать программу/);
  for (const p of [byDpw(2), byDpw(3), byDpw(6), catalog.get('cf_competition')]) for (const days of [null, [0], [5, 6], [0, 1, 2, 3, 4, 5]]) {
    const { coach, clock } = begin(p, days);
    for (let i = 0; coach.state.cycle; i++) {
      const s = i % 5 === 4 ? coach.skipDay() : coach.report({ marks: {}, values: {}, effort: null });
      if (i < 4 || !coach.state.cycle) {
        clean(view(coach)); clean(weekStrip(coach));
        clean(view(coach, { month: monthStart(coach.schedule.today, 1), day: coach.schedule.next?.date }));
        clean(summary.render({ app: { coach }, params: { summary: s } }));
      }
      clock.now += DAY * (1 + i % 3);
    }
    assert.equal(weekStrip(coach), '');
    assert.match(view(coach), /Подобрать программу/);
  }
});

test('выбирая дни впервые, человек видит их первыми, пока не закончит', () => {
  const { coach } = begin(byDpw(3)), app = { coach, backButton: () => '', render() {}, toast() {} }, params = {};
  const first = () => { const html = view(coach, params); return html.indexOf('weekdays') < html.indexOf('class="month"'); };
  assert.ok(first());
  calendar.actions.weekday({ app, params }, '1');
  assert.deepEqual(coach.schedule.free, [0, 1, 2, 4]);
  assert.ok(first(), 'от нажатия дни не уехали вниз');
  calendar.actions.accept({ app, params });
  assert.deepEqual(coach.schedule.free, [0, 1, 2, 4], 'выбор человека не заменён советом');
  assert.ok(!first());
});

test('даты словами', () => {
  const monday = dayOf(on(2027, 0, 4));
  assert.deepEqual([0, 1, 2, 8].map(x => when(monday + x, monday)), ['сегодня', 'завтра', 'в среду, 6\u00a0января', 'во вторник, 12\u00a0января']);
});
