// База: поиск с опечатками, связность данных, схемы упражнений.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { figure, joints, phaseAt } from '../js/figure.js';
import { VIEWS } from '../js/poses.js';
import { index, search, switchLayout } from '../js/search.js';
import { buildHome } from '../js/home.js';
import { GROUPS, MUSCLES, cardioNames, exerciseNames, personNames } from '../js/base.js';

const read = name => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url)));
const exercises = read('base-exercises'), people = read('base-people'), cardios = read('base-cardio'), home = buildHome(read('hm'));
const sports = { ...Object.fromEntries(['pl', 'bb', 'up', 'cf'].map(x => [x, read(x)])), hm: home };
const byExercise = index(exercises, exerciseNames), byPerson = index(people, personNames), byCardio = index(cardios, cardioNames);
const first = (entries, query) => search(entries, query).items[0]?.name;

test('поиск упражнений понимает опечатки, сокращения и чужую раскладку', () => {
  for (const [query, name] of [
    ['жм лжа', 'Жим лёжа'], ['жим лежа', 'Жим лёжа'], ['ЖИМ ЛЁЖА', 'Жим лёжа'], ['лежа жим', 'Жим лёжа'], ['жимлежа', 'Жим лёжа'],
    ['жми лежа', 'Жим лёжа'], ['жим леж', 'Жим лёжа'], [';bv kt;f', 'Жим лёжа'], ['bench press', 'Жим лёжа'], ['bnech', 'Жим лёжа'],
    ['присет', 'Присед со штангой'], ['присед', 'Присед со штангой'], ['преседания', 'Присед со штангой'], ['становая', 'Становая тяга'], ['станавая тга', 'Становая тяга'],
    ['подтягивние', 'Подтягивания'], ['падтягивания', 'Подтягивания'], ['пдтгвн', 'Подтягивания'], ['планка', 'Планка'], ['бурпи', 'Бёрпи'], ['берпи', 'Бёрпи'],
  ]) assert.equal(first(byExercise, query), name, `«${query}»`);
});

test('каждое упражнение и каждый человек находятся по своему имени', () => {
  for (const x of exercises) assert.equal(first(byExercise, x.name), x.name);
  for (const x of people) assert.equal(first(byPerson, x.name), x.name);
});

test('кардио и упражнения не путаются с людьми', () => {
  assert.equal(first(byCardio, 'ходьба'), 'Ходьба в среднем темпе');
  assert.equal(first(byExercise, 'разминка шеи'), 'Наклоны головы');
});

test('поиск спортсменов понимает опечатки и латиницу', () => {
  for (const [query, name] of [
    ['сарычев', 'Кирилл Сарычев'], ['сорычев', 'Кирилл Сарычев'], ['sarychev', 'Кирилл Сарычев'], ['медокс', 'Джулиус Мэддокс'], ['колтон', 'Колтон Энгельбрехт'],
    ['шейка', 'Борис Шейко'], ['арнольд', 'Арнольд Шварценеггер'], ['шварцнегер', 'Арнольд Шварценеггер'], ['галавинский', 'Дмитрий Головинский'], ['ятс дориан', 'Дориан Ятс'], ['фрейзер мэт', 'Мэт Фрейзер'],
  ]) assert.equal(first(byPerson, query), name, `«${query}»`);
});

test('бессмыслица ничего не находит, признак опечатки ставится по делу', () => {
  assert.deepEqual(search(byExercise, 'ъъъщщщ').items, []);
  assert.deepEqual(search(byExercise, '  ').items, []);
  assert.equal(search(byExercise, 'жм лжа').typo, true);
  assert.equal(search(byExercise, 'жим лежа').typo, false);
  assert.equal(switchLayout('ghbctl'), 'присед');
});

test('у каждого упражнения из программ есть карточка', () => {
  const known = new Set(exercises.flatMap(x => x.plan));
  for (const [sport, data] of Object.entries(sports)) for (const [name] of data.ex) if (name !== 'Комплекс') assert.ok(known.has(name), `${sport}: ${name}`);
  const texts = JSON.stringify(home.programs.map(p => p.weeks));
  for (const [, name] of texts.matchAll(/\{@([^}]+)\}/g)) assert.ok(known.has(name), name);
});

test('упражнения заполнены и ссылаются только на то, что есть', () => {
  const ids = new Set(exercises.map(x => x.id));
  assert.equal(ids.size, exercises.length);
  for (const x of exercises) {
    assert.ok(VIEWS[x.view], x.id);
    assert.ok(GROUPS[x.group], x.id);
    assert.ok(x.steps.length > 1 && x.errors.length && x.main.length, x.id);
    for (const id of x.swap) assert.ok(ids.has(id), `${x.id} → ${id}`);
    for (const m of [...x.main, ...x.help]) assert.ok(MUSCLES[m], `${x.id}: ${m}`);
  }
});

test('у каждого тренера из программ есть карточка, связи взаимны', () => {
  const refs = people.flatMap(x => x.refs), ids = new Map(people.map(x => [x.id, x]));
  const all = Object.entries(sports).flatMap(([sport, data]) => data.coaches.map(c => `${sport}:${c.id}`));
  assert.deepEqual([...new Set(refs)].sort(), all.sort());
  for (const x of people) {
    assert.ok(x.bio.length > 40 && x.sports.length, x.id);
    for (const id of x.ties) assert.ok(ids.get(id)?.ties.includes(x.id), `${x.id} ↔ ${id}`);
    if (x.src) assert.match(x.src[1], /^https:\/\//);
  }
});

test('схемы рисуются без сбоев, руки и ноги дотягиваются до снарядов и опоры', () => {
  for (const [id, view] of Object.entries(VIEWS)) {
    assert.equal(view.caps.length, view.poses.length, id);
    for (let t = 0; t <= view.poses.length - 1; t += 0.25) assert.doesNotMatch(figure(view, t, {}, id), /NaN|undefined/, `${id} ${t}`);
    for (let ms = 0; ms < 20000; ms += 333) { const t = phaseAt(view, ms); assert.ok(t >= 0 && t <= view.poses.length - 1, id); }
    for (const pose of view.poses) {
      if (pose.front) continue;
      const own = joints(pose);
      for (const key of ['hand', 'hand2', 'foot', 'foot2']) if (pose[key]) assert.ok(Math.hypot(pose[key][0] - own[key][0], pose[key][1] - own[key][1]) < 4, `${id}: ${key}`);
    }
  }
});
