import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const read = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const HOME = 'https://site.test/app/';

/** Телефон с копией приложения и сайт, который можно менять и отключать. */
function phone() {
  const stores = new Map(), site = { files: {}, time: 'Mon, 28 Dec 2026 01:00:00 GMT', stale: {}, online: true };
  const open = async name => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name);
    return { match: async url => store.get(url)?.clone(), put: async (url, response) => void store.set(url, response.clone()),
      keys: async () => [...store.keys()].map(url => ({ url })) };
  };
  const caches = { open, keys: async () => [...stores.keys()], delete: async name => stores.delete(name) };
  const fetch = async request => {
    if (!site.online) throw new TypeError('нет связи');
    const path = new URL(request.url ?? request).pathname.replace('/app/', ''), body = site.files[path];
    return new Response(body ?? '', { status: body === undefined ? 404 : 200, headers: { 'last-modified': site.stale[path] ?? site.time } });
  };
  /** Браузер в любой момент выгружает sw.js, поэтому каждый запуск начинается с чистой памяти. */
  const boot = () => {
    const handlers = {}, self = { registration: { scope: HOME }, skipWaiting() {}, clients: { claim: async () => {} }, addEventListener: (type, action) => { handlers[type] = action; } };
    runInNewContext(read('sw.js'), { self, caches, fetch, URL, Response, Request, Date, console: { warn() {} } });
    return async (type, data = {}) => {
      const waits = []; let answer;
      handlers[type]({ ...data, waitUntil: x => waits.push(x), respondWith: x => { answer = x; } });
      const response = await answer?.catch(() => null);
      await Promise.all(waits);
      return response && response.text();
    };
  };
  const get = (fire, path, mode = 'cors') => fire('fetch', { request: { url: HOME + path, method: 'GET', mode } });
  return { site, stores, boot, get, launch: async () => { const fire = boot(); return { page: await get(fire, '?a=1', 'navigate'), file: path => get(fire, path), fire }; } };
}
const files = v => ({ '': `${v}<link href="css/a.css"><script src="js/a.js"></script>`, 'css/a.css': 'url(../img/x.svg)', 'img/x.svg': v, 'js/a.js': "import { b } from './deep/b.js';", 'js/deep/b.js': v, 'data/pl.json': v });

test('после первого запуска приложение открывается без связи', async () => {
  const { site, boot, launch } = phone();
  site.files = files('1');
  const first = boot();
  await first('install');
  await first('message', { data: { keep: [`${HOME}data/pl.json`, 'https://other.test/x', `${HOME}sw.js`] } });
  site.online = false;
  const app = await launch();
  assert.match(app.page, /^1/);
  for (const path of ['css/a.css', 'img/x.svg', 'js/a.js', 'js/deep/b.js', 'data/pl.json']) assert.ok(await app.file(path), path);
});

test('новая версия приходит целиком и со следующего запуска', async () => {
  const { site, stores, boot, launch } = phone();
  site.files = files('1');
  await boot()('install');
  await (await launch()).file('data/pl.json');
  site.files = files('2');
  site.time = 'Mon, 28 Dec 2026 02:00:00 GMT';
  const old = await launch();
  assert.match(old.page, /^1/);
  assert.equal(await old.file('js/deep/b.js'), '1');
  site.online = false;
  const fresh = await launch();
  assert.match(fresh.page, /^2/);
  for (const path of ['js/deep/b.js', 'img/x.svg', 'data/pl.json']) assert.equal(await fresh.file(path), '2', path);
  site.online = true;
  await launch();
  assert.equal([...stores.keys()].filter(x => x.startsWith('blinych-app')).length, 1); // прежняя копия убрана
});

test('оборванное обновление не ломает прежнюю копию', async () => {
  const { site, boot, launch } = phone();
  site.files = files('1');
  await boot()('install');
  site.files = files('2');
  site.time = new Date().toUTCString();
  site.stale = { 'js/deep/b.js': 'Mon, 28 Dec 2026 01:00:00 GMT' }; // публикация ещё идёт, один файл старый
  if (Math.abs(Date.now() - Date.parse(site.stale['js/deep/b.js'])) < 120e3) site.stale['js/deep/b.js'] = 'Sun, 27 Dec 2026 01:00:00 GMT';
  await launch();
  const same = await launch();
  assert.match(same.page, /^1/);
  assert.equal(await same.file('js/deep/b.js'), '1');
  site.stale = {};
  await launch();
  assert.match((await launch()).page, /^2/);
});

test('без копии приложение работает как обычный сайт', async () => {
  const { site, launch } = phone();
  site.files = files('1');
  const app = await launch();
  assert.match(app.page, /^1/);
  assert.equal(await app.file('img/x.svg'), '1');
});

test('страница заранее называет все модули приложения', () => {
  const graph = new Set();
  const walk = file => {
    if (graph.has(file)) return;
    graph.add(file);
    for (const [, path] of read(file).matchAll(/\bfrom\s*'(\.[^']+)'/g)) walk(posix.join(posix.dirname(file), path));
  };
  walk('js/app.js');
  graph.delete('js/app.js');
  const html = read('index.html'), listed = [...html.matchAll(/modulepreload" href="([^"]+)"/g)].map(x => x[1]);
  assert.deepEqual(listed.toSorted(), [...graph].toSorted());
  for (const [, file] of html.matchAll(/(?:src|href)="([^"]+)"/g)) assert.ok(existsSync(new URL(`../${file}`, import.meta.url)), file);
});
