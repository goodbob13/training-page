// Умный поиск программ: понимает живые слова, ошибки и несколько условий сразу.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { catalog, newCoach } from './helpers.js';
import { Finder } from '../js/finder.js';
import { alike, sameWord } from '../js/speech.js';

const read = name => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url)));
const SPORTS = ['bb', 'up', 'pl', 'cf', 'hm'], people = read('base-people'), exercises = read('base-exercises');
const finder = new Finder(Object.fromEntries(SPORTS.map(x => [x, catalog.sport(x)])), people, exercises);
const find = (query, me) => finder.search(query, me), keys = (query, me) => find(query, me).full.map(x => x.p.key);
const asked = query => find(query).wants.map(x => (x.against ? 'без ' : '') + x.label.replace(/\u00a0/g, ' '));

test('слова сравниваются с учётом окончаний, звучания и латиницы', () => {
  for (const [a, b] of [['груди', 'грудь'], ['начинающих', 'начинающий'], ['сарычева', 'сарычев']]) assert.ok(sameWord(a, b), `${a} ${b}`);
  for (const [a, b] of [['галавинский', 'головинский'], ['golovinsky', 'головинский'], ['жми', 'жим'], ['лжа', 'лежа'], ['гурдь', 'грудь']]) assert.ok(alike(a, b) > 0.75, `${a} ${b}`);
  for (const [a, b] of [['колеман', 'колтон'], ['пресс', 'присед'], ['пекка', 'бег'], ['спина', 'штанга']]) assert.ok(alike(a, b) < 0.74, `${a} ${b}`);
});

test('условия понимаются из живых слов, с ошибками и в чужой раскладке', () => {
  for (const [query, ...labels] of [
    ['накочать груть', 'Набрать массу', 'Грудь'], ['бицуха', 'Бицепс'], ['жм лжа', 'Жим лёжа'], [';bv kt;f', 'Жим лёжа'], ['zhim lezha', 'Жим лёжа'], ['жимлежа', 'Жим лёжа'], ['под тягивания', 'Подтягивания'],
    ['програма на масу', 'Набрать массу'], ['хочу пожать 100 кг', 'Жим лёжа'], ['присед жим тяга', 'Присед, жим и тяга'], ['без ног', 'Только верх'], ['без зала', 'Дома'], ['без становой', 'без Становая тяга'],
    ['3х дневный сплит', '3 дня в неделю', 'Сплит'], ['трехдневка', '3 дня в неделю'], ['3-4 раза в неделю', '3–4 дня в неделю'], ['не больше 3 дней', 'До 3 дней в неделю'], ['меньше 4 дней', 'До 3 дней в неделю'], ['полчаса', '30 минут'], ['на 8 недель', '8 недель'],
    ['мне 45 лет занимаюсь 2 года', '45 лет', 'Средний уровень'], ['занимаюсь полгода', 'Начинающий'], ['стаж 15 лет', 'Продвинутый'], ['мне 12 лет', '12 лет'], ['ребенку 10 лет', 'До 13 лет'], ['до 13 лет', 'До 13 лет'], ['мне 13 лет', '13 лет'], ['мне 15 лет', '15 лет'], ['подросток', 'Для подростков'], ['занимаюсь 12 лет', 'Продвинутый'],
    ['хочу похудеть дома без снарядов 3 раза в неделю', 'Рельеф и похудение', 'Дома', 'Без снарядов', '3 дня в неделю'], ['выпады', 'Выпады'], ['чёрный ящик', 'Чёрный ящик'],
  ]) assert.deepEqual(asked(query), labels, `«${query}»`);
});

test('программа находится по тренеру, спортсмену и названию системы', () => {
  for (const [query, key] of [
    ['сорычев', 'pl_t_mikheev'], ['программа сарычева на жим', 'pl_t_mikheev'], ['колтон', 'pl_t_lilley'], ['julius maddox', 'pl_t_bryant'], ['арнольд', 'up_t_arnold'], ['cbum', 'bb_t_rambod'], ['кай грин', 'bb_t_glass'], ['туми', 'cf_hybrid_race'],
    ['5/3/1', 'pl_t_wendler'], ['5×5', 'pl_t_starr'], ['fst-7', 'bb_t_rambod'], ['дориан ятц', 'bb_t_yates'], ['гловинский', 'pl_t_golovinsky'], ['чад смит', 'pl_t_juggernaut'], ['тяни толкай ноги', 'bb_adv_ppl6'], ['hyrox', 'cf_hybrid_race'], ['немецкий объем', 'bb_t_poliquin'],
  ]) assert.ok(keys(query).slice(0, 3).includes(key), `«${query}»: ${keys(query).slice(0, 3)}`);
});

test('каждый человек из базы находится по имени и фамилии, каждая программа по названию', () => {
  for (const x of people) for (const name of [x.name, x.name.split(' ').at(-1), x.latin].filter(Boolean)) assert.ok(find(name).people.includes(x.id), name);
  for (const p of SPORTS.slice(0, 4).flatMap(x => catalog.sport(x).programs)) {
    const { full, near } = find(p.title);
    assert.ok([...full, ...near].slice(0, 5).some(x => x.p.key === p.key), p.title);
  }
});

test('одна ошибка в фамилии почти всегда прощается', () => {
  const letters = 'абвгдеиклмнопрст';
  let seed = 7, right = 0, all = 0;
  const random = n => { seed = seed * 16807 % 2147483647; return Math.floor(seed / 2147483647 * n); };
  for (const x of people) {
    const name = x.name.split(' ').at(-1).toLowerCase();
    if (name.length < 6) continue;
    const i = 1 + random(name.length - 1), a = name.slice(0, i), b = name.slice(i + 1);
    for (const typo of [a + b, a + letters[random(16)] + b, a + name[i] + name[i] + b]) { all++; right += find(typo).people.includes(x.id); }
  }
  assert.ok(right / all > 0.95, `${right} из ${all}`);
});

test('все условия выполняются сразу, а если так не бывает, видно, что не совпало', () => {
  for (const { p } of find('жим лежа продвинутый 4 дня').full) assert.deepEqual([p.level, p.dpw], ['advanced', 4], p.key);
  for (const { p } of find('без ног').full) assert.equal(p.sport, 'up');
  for (const { p } of find('дома с гантелями и турником').full) assert.deepEqual(p.gear, ['bells', 'bar']);
  for (const { p } of find('турник дома', { gear: ['kettle'] }).full) assert.deepEqual(p.gear, ['bar']);
  for (const { p } of find('дома', { gear: ['kettle'] }).full) assert.deepEqual(p.gear, ['kettle']);
  const { full, near } = find('бодибилдинг средний 5 дней спина');
  assert.equal(full.length, 0);
  assert.deepEqual(near[0].missing.map(x => x.label.replace('\u00a0', ' ')), ['5 дней в неделю']);
  assert.deepEqual(keys('грудь или спина').sort(), [...new Set([...keys('грудь'), ...keys('спина')])].sort());
});

test('сначала программы своего уровня, неподходящие по возрасту ниже', () => {
  for (const level of ['beginner', 'intermediate', 'advanced']) assert.equal(find('набрать массу', { level }).full[0].p.level, level);
  const child = { level: 'intermediate', athlete: { child: true, age: 12 } };
  assert.ok(find('мне 15 лет').full.some(x => x.p.traits.includes('hard')) && find('мне 12 лет').full.every(x => !x.p.traits.includes('hard')));
  for (const { p } of find('грудь', child).full.slice(0, 2)) assert.ok(!p.traits.includes('hard'), p.key);
});

test('чего нет, о том говорим прямо', () => {
  const { absent, full } = find('ронни колеман спина');
  assert.deepEqual(absent.map(x => x.label), ['Ронни Колеман']);
  assert.ok(full.length);
  assert.deepEqual(find('абракадабра').unknown, ['абракадабра']);
  for (const query of ['', '  ', '???', 'программа', 'ъъъщщщ', '<b>x</b>', 'constructor', 'не', '100', 'a'.repeat(500), 'жим '.repeat(200)]) assert.ok(Array.isArray(find(query).full), query);
});

// ---------- Экран ----------
globalThis.matchMedia = () => ({ matches: true });
globalThis.requestAnimationFrame = () => 0;
globalThis.fetch = async path => new Response(readFileSync(new URL(`../${path}`, import.meta.url)));
const nodes = { find: { id: 'find', value: '', focus() {} }, hits: {} }, clear = { classList: { toggle() {} } };
globalThis.document = { getElementById: id => nodes[id], querySelector: () => clear, querySelectorAll: () => [] };
globalThis.scrollTo = () => {};
const { findActions, findOn, prepareFind } = await import('../js/screens/find.js');
const { catalog: screen } = await import('../js/screens/catalog.js');

test('экран: подсказки, уточнения и снятие условий', async () => {
  const { coach } = newCoach(), app = { coach, draft: {}, need() {} }, context = { app, params: { sport: 'bb' } };
  const type = query => { nodes.find.value = query; return findOn.input(context, nodes.find); }, buttons = action => [...nodes.hits.innerHTML.matchAll(new RegExp(`data-do="${action}" data-v="([^"]*)"`, 'g'))].map(x => x[1]);
  await prepareFind(app);
  await type('');
  const examples = buttons('say');
  assert.ok(examples.length > 10);
  for (const x of examples) {
    await findActions.say(context, x);
    assert.match(nodes.hits.innerHTML, /Нашлось: \d/, x);
    assert.doesNotMatch(nodes.hits.innerHTML, /undefined|NaN|\[object|Не понял/, x);
  }
  for (const start of ['масса', 'дома']) {
    await type(start);
    for (const x of buttons('add')) { await type(start); await findActions.add(context, x); assert.match(nodes.hits.innerHTML, /Нашлось: \d/, `${start} ${x}`); }
  }
  await type('жим лежа не больше 3 дней');
  await findActions.omit(context, '1');
  assert.equal(nodes.find.value, 'жим лежа');
  await type('<img src=x>');
  assert.doesNotMatch(nodes.hits.innerHTML, /<img/);
  assert.match(screen.render(context), /data-browse hidden/);
  findActions.findClear(context); // стирает
  findActions.findClear(context); // закрывает
  assert.doesNotMatch(screen.render(context), /data-browse hidden/);
});

test('действия поиска не совпадают с общими действиями приложения', () => {
  // «drop» во всём приложении останавливает программу
  const common = [...readFileSync(new URL('../js/app.js', import.meta.url), 'utf8').matchAll(/if \(name === '(\w+)'\)/g)].map(x => x[1]);
  assert.ok(common.includes('drop'));
  for (const name of Object.keys(findActions)) assert.ok(!common.includes(name), name);
});
