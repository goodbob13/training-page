// Копия приложения на телефоне: повторный запуск идёт из неё и не ждёт сайта, даже если связи нет.
// Копия всегда цельная, одной версии. При запуске коротко спрашиваем сайт, нет ли новой, и по возможности сразу открываем её.
// Связь медленная: открываем прежнюю, а когда новая скачается, страница предложит обновиться (js/ready.js).
// Номер версии вести не нужно: GitHub Pages при каждой публикации меняет Last-Modified у всех файлов.
// Данных человека здесь нет, только файлы сайта. Дневником занимается js/store.js.
// Выключить копию у всех: заменить этот файл на код, который вызывает self.registration.unregister().
const HOME = self.registration.scope;
const PREFIX = 'blinych-app ';       // дальше версия
const STATE = 'blinych-state';       // {now, next}: какая копия открыта и какая готова ей на смену
const MIXED = 60e3;                  // файлы одной публикации отличаются по времени на секунды
const ANSWER = 1000;                 // сколько при запуске ждём ответа, есть ли новая версия
const DOWNLOAD = 4000;               // и сколько ждём её саму, если она есть
const HUNG = 10e3, HUNG_FILE = 60e3; // зависший запрос бросаем, иначе он не даст проверить снова
const SETTLED = 3600e3;              // спустя час после публикации старых файлов на серверах GitHub уже нет

// ---------- Какая копия открыта ----------
let state = null;
const readState = async () => state ??= await (await (await caches.open(STATE)).match(HOME))?.json() ?? {};
async function writeState(next) {
  await (await caches.open(STATE)).put(HOME, new Response(JSON.stringify(next)));
  state = next;
}

const clean = url => { const { origin, pathname } = new URL(url, HOME); return origin + pathname; };
const ours = url => url.startsWith(HOME) && url !== clean('sw.js');

/** Ответ для копии. Сайт разрешает держать файлы в памяти 10 минут, и после обновления браузер взял бы оттуда старые, не спросив нас. */
const kept = response => new Response(response.body, { headers: { 'content-type': response.headers.get('content-type') ?? '', 'cache-control': 'no-cache' } });

// ---------- Новая версия ----------
/** Что ещё нужно файлу: страница называет стили и скрипты, модули друг друга, стили шрифты и фон. */
function links(url, text) {
  const kind = url === HOME ? /(?:src|href)="([^"]+)"/g : url.endsWith('.js') ? /\bfrom\s*'(\.[^']+)'/g : url.endsWith('.css') ? /url\(([^)]+)\)/g : null;
  return kind ? [...text.matchAll(kind)].map(x => clean(new URL(x[1], url))).filter(ours) : [];
}

const stamp = response => Date.parse(response.headers.get('last-modified')) || 0;

/** Есть ли на сайте версия, которой нет на телефоне. */
async function check() {
  const { now, next } = await readState();
  for (const name of await caches.keys()) if (name.startsWith(PREFIX) && name !== now && name !== next) await caches.delete(name);
  const page = await fetch(HOME, { cache: 'no-cache', signal: AbortSignal.timeout(HUNG) });
  if (!page.ok) return null;
  const version = PREFIX + (page.headers.get('last-modified') ?? page.headers.get('etag') ?? Date.now());
  return version === now || version === next ? null : { page, version };
}

/** Собирает копию целиком и только потом отмечает её готовой. */
async function download({ page, version }) {
  const { now } = await readState(), born = stamp(page);
  const copy = await caches.open(version), seen = new Set([HOME]);
  const save = async (url, response) => {
    const more = links(url, await response.clone().text());
    await copy.put(url, kept(response));
    await Promise.all(more.map(add));
  };
  const add = async url => {
    if (seen.has(url)) return;
    seen.add(url);
    // Метка версии обходит память браузера со старыми файлами, а прерванную загрузку даёт продолжить с того же места
    const response = await fetch(`${url}?v=${encodeURIComponent(version)}`, { signal: AbortSignal.timeout(HUNG_FILE) });
    if (response.status === 404) return; // файл убрали с сайта
    if (!response.ok) throw new Error(`${url}: ${response.status}`);
    if (Math.abs(stamp(response) - born) > MIXED && Date.now() - born < SETTLED) throw new Error(`${url}: публикация ещё идёт`);
    await save(url, response);
  };
  await save(HOME, page);
  // Всё, чем человек уже пользовался: его программы, рисунки
  if (now) await Promise.all((await (await caches.open(now)).keys()).map(x => add(x.url)));
  const opened = (await readState()).now; // пока качали, могла открыться другая копия
  await writeState(opened ? { now: opened, next: version } : { now: version });
}

let updating = null;
/** Не вышло: остаётся прежняя копия, попробуем при следующем запуске. */
function refresh() {
  if (updating) return updating;
  const found = check();
  const done = found.then(fresh => fresh && download(fresh)).catch(console.warn).finally(() => { updating = null; });
  return updating = { found: found.then(Boolean, () => false), done };
}
const within = (work, time) => Promise.race([work, new Promise(late => setTimeout(late, time))]);

// ---------- Ответы странице ----------
async function open() {
  if ((await readState()).now) {
    const { found, done } = refresh();
    if (await within(found, ANSWER)) await within(done, DOWNLOAD);
  }
  const { now, next } = await readState();
  if (next) await writeState({ now: next });
  return (next ?? now) && (await caches.open(next ?? now)).match(HOME);
}

async function file(request, url) {
  const { now } = await readState().catch(() => ({})), copy = now && await caches.open(now).catch(() => null);
  const saved = await copy?.match(url);
  if (saved) return saved;
  const response = await fetch(request);
  if (copy && response.status === 200) await copy.put(url, kept(response.clone())).catch(console.warn); // место могло кончиться
  return response;
}

self.addEventListener('install', event => { self.skipWaiting(); event.waitUntil(refresh().done); });
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const { request } = event, url = clean(request.url);
  if (request.method !== 'GET' || !ours(url)) return;
  if (request.mode !== 'navigate') return event.respondWith(file(request, url));
  if (url !== HOME && url !== clean('index.html')) return;
  const saved = open().catch(console.warn); // память недоступна: работаем как обычный сайт
  event.respondWith(saved.then(page => page ?? fetch(request)));
  event.waitUntil(saved.then(() => updating?.done));
});
self.addEventListener('message', event => {
  const { keep = [], fresh } = event.data ?? {}, urls = [...new Set(keep.map(clean))].filter(ours);
  event.waitUntil(Promise.all(urls.map(url => file(new Request(url), url).catch(() => {}))));
  // Страница открыта из прежней копии: скажем ей, когда новая будет готова
  if (fresh) event.waitUntil(refresh().done.then(readState).then(({ next }) => next && event.source.postMessage('fresh')));
});
