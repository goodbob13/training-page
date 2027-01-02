// Веса сразу после тренировки: что подставлено, что записано и о чём предупреждаем.
import assert from 'node:assert/strict';
import test from 'node:test';
import { catalog, newCoach } from './helpers.js';
import { EASY } from '../js/coach.js';
import { summary } from '../js/screens/report.js';

const DAY = 864e5, WARNING = /Веса взяты из прошлой тренировки\. Если сегодня были другие, впиши новые\./;
const item = (name, reps = '8–12', fields = {}) => ({ name, sets: 3, reps, rir: 2, rest: 90, loaded: true, base: null, pct: null, kind: null, note: '', tip: '', ...fields });

/** Тренер с программой из одинаковых дней. rirs: запас по неделям, 4 это лёгкая. */
function start(items, rirs = [2, 2, 2, 2]) {
  const { coach, clock } = newCoach(), real = catalog.get('bb_int_upper_lower');
  const program = { ...real, maxes: [], weekCount: rirs.length, weeks: rirs.map(rir => ({ phase: '', days: [{ title: 'День', items: items.map(x => ({ ...x, rir })) }] })) };
  coach.catalog = { get: () => program, sport: () => ({}) };
  coach.startCycle(program);
  const went = [], app = { coach, render() {}, toast: x => went.push(x), open: x => { summary.leave(context); went.push(x); }, push() {} }, context = { app, params: {} };
  const train = (answer = {}) => {
    const { day } = coach.current;
    clock.now += 3 * DAY;
    const result = coach.report({ ...answer, id: clock.now });
    context.params = { summary: result, items: day.items, answer: { marks: {}, values: {}, effort: null, ...answer, id: result.id } };
    return summary.render(context);
  };
  const type = (i, name, value) => summary.on.input(context, { dataset: { item: String(i), name }, value });
  const sets = (i = 0) => coach.state.log.at(-1).work[i][3];
  return { coach, app, context, train, type, sets, went, clock };
}
const input = (html, i, name) => html.match(new RegExp(`<input data-item="${i}" data-name="${name}"[^>]*>`))[0];
const value = (...args) => input(...args).match(/ value="([^"]*)"/)[1];

test('прошлые вес и повторы уже стоят в полях, и об этом сказано', () => {
  const x = start([item('Жим гантелей'), item('Сгибание рук')]);
  const first = x.train();
  assert.doesNotMatch(first, WARNING);
  assert.equal(value(first, 0, 'weight'), '');
  x.type(0, 'weight', '22,5');
  x.type(0, 'reps', '10');
  summary.actions.done(x.context);
  assert.deepEqual(x.went, ['today', 'Записано']);
  const second = x.train();
  assert.match(second, WARNING);
  assert.equal(value(second, 0, 'weight'), '22,5');
  assert.equal(value(second, 0, 'reps'), '10');
  assert.match(input(second, 0, 'weight'), /kept/);
  assert.equal(value(second, 1, 'weight'), ''); // это упражнение не записывали
  assert.deepEqual(x.sets(), [[22.5, 10], [22.5, 10], [22.5, 10]]); // в дневнике то же, что на экране, даже если закрыть приложение
  assert.doesNotMatch(second, /details|data-v="today"/);
});

test('новый вес заменяет прошлый, а показанные повторы остаются', () => {
  const x = start([item('Жим гантелей')]);
  x.train({ values: { 0: { weight: 20, reps: 10 } } });
  x.train();
  x.type(0, 'weight', '25');
  summary.actions.done(x.context);
  assert.deepEqual(x.sets(), [[25, 10], [25, 10], [25, 10]]);
  assert.equal(value(x.train(), 0, 'weight'), '25');
});

test('стёртая цифра не возвращается, а в следующий раз берётся последняя известная', () => {
  const x = start([item('Жим гантелей')]);
  x.train({ values: { 0: { weight: 20, reps: 10 } } });
  x.train();
  x.type(0, 'weight', '');
  x.type(0, 'reps', '');
  const html = (summary.actions.effort(x.context, ''), summary.render(x.context));
  assert.deepEqual([value(html, 0, 'weight'), value(html, 0, 'reps')], ['', '']);
  assert.equal(x.sets()[0][0], null);
  assert.equal(value(x.train(), 0, 'weight'), '20');
  x.type(0, 'weight', '0'); // делал без веса
  summary.leave(x.context);
  assert.equal(x.sets()[0][0], null);
});

test('вес прибавлен по плану: говорим, сколько было, и старые повторы не подставляем', () => {
  const x = start([item('Жим гантелей')]);
  x.train({ values: { 0: { weight: 20, reps: 12 } } });
  const html = x.train();
  assert.equal(value(html, 0, 'weight'), '22,5');
  assert.equal(value(html, 0, 'reps'), '');
  assert.match(html, /Было 20\u00a0кг, план 22,5\u00a0кг/);
  assert.match(html, /Веса посчитаны от прошлой тренировки/);
});

test('лёгкая неделя не сбивает ни вес, ни повторы следующих', () => {
  const x = start([item('Жим гантелей')], [2, 5, 2]);
  x.train({ values: { 0: { weight: 20, reps: 10 } } });
  assert.match(x.train(), /Было 20\u00a0кг, план 17\u00a0кг/);
  const html = x.train();
  assert.deepEqual([value(html, 0, 'weight'), value(html, 0, 'reps')], ['20', '10']);
});

test('повторы не подставляем, если план другой', () => {
  const x = start([item('Жим гантелей', '8–12'), item('Жим гантелей', '15–20'), item('Отжимания', '10+', { loaded: false }), item('Планка', '30 с')]);
  x.train({ values: { 0: { weight: 20, reps: 10 }, 1: { weight: 20, reps: 16 }, 2: { reps: 14 } } });
  const html = x.train();
  assert.deepEqual([value(html, 0, 'reps'), value(html, 1, 'reps'), value(html, 2, 'reps')], ['10', '16', '']);
  assert.doesNotMatch(html, /Планка/);
});

test('«Легко» по-прежнему ведёт к прибавке веса', () => {
  const x = start([item('Жим гантелей')]);
  x.train({ values: { 0: { weight: 20, reps: 10 } } });
  x.train();
  summary.actions.effort(x.context, EASY);
  assert.equal(value(x.train(), 0, 'weight'), '22,5');
});

test('дневник прежней версии при исправлении не меняется', () => {
  const x = start([item('Жим гантелей')]);
  x.train({ values: { 0: { weight: 20, reps: 10 } } });
  x.train();
  for (const event of x.coach.state.cycle.events) delete event.keep; // так записи выглядели раньше
  const [first, second] = x.coach.pastDays;
  x.coach.amend(first.id, first);
  assert.deepEqual(x.coach.state.log.at(-1).work[0], ['Жим гантелей', null, 2, [[20, 8], [20, 8], [20, 8]], 0, '8–12']);
  assert.equal(second.keep, undefined);
});

test('исправленный день меняет и те, где цифры просто подставились', () => {
  const x = start([item('Жим гантелей')]);
  x.train({ values: { 0: { weight: 200, reps: 10 } } }); // опечатка
  x.train();
  const day = x.coach.pastDays[0];
  x.coach.amend(day.id, { ...day, values: { 0: { weight: 20, reps: 9 } } });
  assert.deepEqual(x.sets()[0], [20, 9]);
});
