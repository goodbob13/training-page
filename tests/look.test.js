// Оформление: верхний баннер дня, герои и рисунки, на которые ссылается код.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { circuitHero, workOf, zones } from '../js/body.js';
import { Catalog } from '../js/catalog.js';

const root = new URL('../', import.meta.url), text = file => readFileSync(new URL(file, root), 'utf8');
const read = name => JSON.parse(text(`data/${name}.json`));
const cards = read('base-exercises'), body = read('body'), catalog = new Catalog();
const shelf = { get: id => cards.find(x => x.id === id), named: name => cards.find(x => x.plan.includes(name)) ?? cards.find(x => x.name === name) };
const drawn = name => existsSync(new URL(`img/art/${name}.svg`, root));
const lift = (name, more) => ({ name, sets: 3, reps: '5', kind: '', ...more });
const work = (...items) => workOf({ items }, shelf);

test('у каждого дня всех программ есть мышцы на карте и нарисованный герой', () => {
  let count = 0;
  for (const sport of ['pl', 'bb', 'up', 'cf', 'hm']) {
    for (const p of catalog.add(sport, read(sport)).programs) for (const week of p.weeks) for (const day of week.days) {
      if (!day.items.length) continue;
      const today = workOf(day, shelf), name = `${p.key}: ${day.title}`;
      if (!today) { // комплекс описан словами: прикидка, день старта, «любой тренажёр»
        assert.ok(sport === 'cf' && day.items.every(x => x.metcon), name);
        continue;
      }
      assert.ok(today.names.length >= 1 && today.names.length <= 4, name);
      const front = zones(today.muscles, false), back = zones(today.muscles, true);
      assert.ok(front.length + back.length, name);
      assert.ok(front.every(zone => body.front[zone]) && back.every(zone => body.back[zone]), name);
      assert.ok(drawn(today.hero), `${name}: нет рисунка ${today.hero}`);
      count++;
    }
  }
  assert.ok(count > 5000);
});

test('герои дня чередуются, и каждый нарисован', () => {
  const met = new Set();
  for (const name of ['Жим лёжа', 'Подтягивания', 'Присед', 'Жим стоя']) {
    const heroes = [0, 1, 2, 3, 4, 5].map(turn => workOf({ items: [lift(name)] }, shelf, turn)?.hero);
    assert.ok(new Set(heroes).size > 1, name);
    heroes.forEach(x => met.add(x));
  }
  for (const hero of [...met, circuitHero(0), circuitHero(1)]) assert.ok(drawn(hero), hero);
  const own = text('js/decor.js').match(/const OWN = \{.*\};/)[0];
  for (const file of ['js/screens/today.js', 'js/screens/report.js', 'js/screens/help.js', 'js/screens/me.js', 'js/screens/find.js']) for (const [, name] of text(file).matchAll(/picture\('([a-z-]+)'/g)) assert.ok(drawn(name), `${file}: ${name}`);
  assert.ok(drawn('bogatyr') && drawn('yoga')); // поздравляют в конце недели и программы (report.js)
  for (const [, name] of own.matchAll(/'([a-z-]+)'/g)) assert.ok(drawn(name), name);
});

test('баннер показывает работу дня: жим, тягу, ноги', () => {
  assert.deepEqual(zones(work(lift('Жим лёжа')).muscles, false), ['chest']);
  assert.equal(work(lift('Подтягивания')).hero, 'turnik');
  assert.equal(work(lift('Становая тяга', { base: 'deadlift' })).hero, 'paver');
  assert.ok(zones(work(lift('Присед')).muscles, false).includes('quads'));
  assert.equal(work(), null);
  assert.equal(work(lift('Нет такого упражнения')), null);
});

test('у «Только верх» ноги на карте не подсвечены', () => {
  for (const p of catalog.sport('up').programs) for (const week of p.weeks) for (const day of week.days) {
    if (!day.items.length) continue;
    const { muscles } = workOf(day, shelf);
    assert.ok(!muscles.some(m => ['quads', 'hams', 'glutes', 'calves', 'adductors'].includes(m)), `${p.key}: ${day.title}`);
  }
});

test('все рисунки из кода и стилей лежат на месте', () => {
  const files = ['index.html', ...['css', 'js', 'js/screens'].flatMap(dir => readdirSync(new URL(dir, root)).filter(x => /\.(js|css)$/.test(x)).map(x => `${dir}/${x}`))];
  let count = 0;
  for (const file of files) for (const [, path] of text(file).matchAll(/(?:\.\.\/)?(img\/[\w/-]+\.(?:svg|png|jpg|webp))/g)) {
    assert.ok(existsSync(new URL(path, root)), `${file}: нет ${path}`);
    count++;
  }
  const [, heroes] = text('js/decor.js').match(/const THEMES = (\{[\s\S]*?\n\});/);
  for (const [, name] of heroes.matchAll(/'([a-z-]+)'/g)) assert.ok(drawn(name), name);
  assert.ok(count > 5);
});

test('штанга на экране загрузки ничего не догружает: она нужна как раз при плохой связи', () => {
  const html = readFileSync(new URL('index.html', root), 'utf8'), roll = html.match(/<div class="roll"[\s\S]*?<\/div>\n<h1>/)?.[0];
  assert.ok(roll, 'штанги нет в index.html');
  assert.doesNotMatch(roll, /<img|<image|url\(|src=|href="[^#]/);
  const css = readFileSync(new URL('css/app.css', root), 'utf8');
  for (const [rule] of css.matchAll(/^\.(roll|wait|mini)[^{]*\{[^}]*\}/gm)) assert.doesNotMatch(rule, /url\((?!"data:)/);
  for (const name of ['turn', 'floor', 'appear', 'breathe']) assert.ok(css.includes(`@keyframes ${name} `), name);
});
