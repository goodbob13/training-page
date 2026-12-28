import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Store, split } from '../js/store.js';

function memory() {
  const data = new Map();
  return { data, getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
}
function cloud() {
  const data = new Map(), all = { data, writes: 0, broken: false };
  const work = async action => { await null; if (all.broken) throw new Error('нет связи'); return action(); };
  return Object.assign(all, {
    get: keys => work(() => Object.fromEntries(keys.map(k => [k, data.get(k) ?? '']))),
    set: (key, value) => work(() => { assert.ok(value.length <= 4096 && /^[\w-]{1,128}$/.test(key)); all.writes++; data.set(key, value); }),
    remove: keys => work(() => keys.forEach(k => data.delete(k))),
    keys: () => work(() => [...data.keys()]),
  });
}
async function device(cloud, local = memory(), owner = '1') {
  const store = new Store({ local, cloud, owner });
  await store.open();
  return store;
}
const workout = id => ({ id, title: 'Низ: присед', work: [['Присед', 'squat', null, Array(8).fill([105, 5])], ['Жим ногами', null, 2, Array(4).fill([140, 12])]], scores: [] });
const wait = ms => new Promise(done => setTimeout(done, ms));

test('дневник доезжает до второго устройства', async () => {
  const sky = cloud(), a = await device(sky);
  a.state.user = { sex: 'male' };
  for (let i = 1; i <= 300; i++) a.state.log.push(workout(i));
  a.save();
  await a.flush();
  assert.equal(a.status, 'saved');
  const b = await device(sky);
  assert.deepEqual(b.state, a.state);
});

test('новая тренировка переписывает только последнюю часть дневника', async () => {
  const sky = cloud(), a = await device(sky);
  for (let i = 1; i <= 300; i++) a.state.log.push(workout(i));
  a.save();
  await a.flush();
  sky.writes = 0;
  a.state.log.push(workout(301));
  a.save();
  await a.flush();
  assert.ok(sky.writes <= 3, `записей: ${sky.writes}`);
  const { parts } = JSON.parse(sky.data.get('meta'));
  assert.equal(sky.data.size, new Set(parts.flat()).size + 1, 'старые части убраны');
});

test('без связи всё остаётся на телефоне и уходит позже', async () => {
  const sky = cloud(), local = memory(), a = await device(sky, local);
  sky.broken = true;
  a.state.user = { sex: 'female' };
  a.save();
  await a.flush();
  assert.equal(a.status, 'error');
  assert.equal(sky.data.size, 0);
  sky.broken = false;
  const again = await device(sky, local);
  assert.equal(again.state.user.sex, 'female');
  assert.equal(again.status, 'saved');
  assert.ok(sky.data.size > 1);
});

test('тренировки, записанные на двух устройствах, складываются', async () => {
  const sky = cloud(), a = await device(sky);
  a.state.log.push(workout(1));
  a.save();
  await a.flush();
  const b = await device(sky);
  a.state.log.push(workout(2));
  a.save();
  await a.flush();
  await wait(2);
  b.state.log.push(workout(3));
  b.save();
  await b.flush();
  await a.pull();
  assert.deepEqual(a.state.log.map(x => x.id), [1, 2, 3]);
});

test('новое устройство не затирает облако пустой анкетой', async () => {
  const sky = cloud(), a = await device(sky);
  a.state.user = { sex: 'male', weight: 90 };
  a.save();
  await a.flush();
  sky.broken = true;
  const b = await device(sky);
  b.state.user = { sex: 'male', weight: 70 };
  b.save();
  sky.broken = false;
  await b.flush();
  assert.equal(b.state.user.weight, 90);
});

test('удаление стирает дневник и в облаке, и на другом устройстве', async () => {
  const sky = cloud(), a = await device(sky);
  a.state.user = { sex: 'male' };
  a.state.log.push(workout(1));
  a.save();
  await a.flush();
  const b = await device(sky);
  await wait(2);
  await a.erase();
  await b.pull();
  assert.equal(b.state.user, null);
  assert.equal(b.state.log.length, 0);
  assert.ok(![...sky.data.values()].some(v => v.includes('Присед')));
});

test('удалённое не возвращается с устройства, которое было без связи', async () => {
  for (const late of [false, true]) { // правка на втором устройстве до удаления и после него
    const sky = cloud(), a = await device(sky), start = Date.now() - 1000;
    a.state.user = { sex: 'male' };
    a.state.log.push(workout(start));
    a.save();
    await a.flush();
    const b = await device(sky), offline = () => { b.state.log.push(workout(start + 1)); b.save(); };
    if (!late) offline();
    await wait(3);
    assert.equal(await a.erase(), true);
    await wait(3);
    if (late) offline();
    await b.pull();
    assert.equal(b.state.user, null, `late: ${late}`);
    assert.equal(b.state.log.length, 0, `late: ${late}`);
    await b.flush();
    assert.ok(![...sky.data.values()].some(v => v.includes('Присед')));
  }
});

test('удаление без связи доходит до облака после перезапуска', async () => {
  const sky = cloud(), a = await device(sky), local = memory();
  a.state.user = { sex: 'male' };
  a.state.log.push(workout(1));
  a.save();
  await a.flush();
  sky.broken = true;
  const b = await device(sky, local); // облако ни разу не ответило
  assert.equal(await b.erase(), false);
  sky.broken = false;
  const again = await device(sky, local);
  assert.equal(again.state.user, null);
  assert.ok(![...sky.data.values()].some(v => v.includes('Присед')));
});

test('после удаления новые тренировки сохраняются как обычно', async () => {
  const sky = cloud(), a = await device(sky);
  await a.erase();
  await wait(2);
  a.state.log.push(workout(Date.now()));
  a.save();
  await a.flush();
  assert.equal((await device(sky)).state.log.length, 1);
});

test('два аккаунта на одном телефоне не видят дневники друг друга', async () => {
  const local = memory(), a = await device(null, local, '1');
  a.state.user = { sex: 'male' };
  a.save();
  assert.equal((await device(null, local, '2')).state.user, null);
  assert.equal((await device(null, local, '1')).state.user.sex, 'male');
});

test('части не длиннее 4000 байт и склеиваются без потерь', () => {
  const text = `${'я'.repeat(9000)}\n${'строка\n'.repeat(2000)}хвост`, parts = split(text);
  assert.equal(parts.join(''), text);
  assert.ok(parts.every(p => Buffer.byteLength(p) <= 4000));
});
