// Копия приложения на телефоне: повторный запуск идёт из неё и не ждёт сайта, даже если связи нет.
// Копия всегда цельная, одной версии. Новая скачивается в фоне при запуске и открывается со следующего раза.
// Номер версии вести не нужно: GitHub Pages при каждой публикации меняет Last-Modified у всех файлов.
// Данных человека здесь нет, только файлы сайта. Дневником занимается js/store.js.
// Выключить копию у всех: заменить этот файл на код, который вызывает self.registration.unregister().
const HOME = self.registration.scope;
const PREFIX = 'blinych-app ';       // дальше версия
const STATE = 'blinych-state';       // {now, next}: какая копия открыта и какая готова ей на смену
const MIXED = 60e3;                  // файлы одной публикации отличаются по времени на секунды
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

// ---------- Новая версия ----------
/** Что ещё нужно файлу: страница называет стили и скрипты, модули друг друга, стили шрифты и фон. */
function links(url, text) {
  const kind = url === HOME ? /(?:src|href)="([^"]+)"/g : url.endsWith('.js') ? /\bfrom\s*'(\.[^']+)'/g : url.endsWith('.css') ? /url\(([^)]+)\)/g : null;
  return kind ? [...text.matchAll(kind)].map(x => clean(new URL(x[1], url))).filter(ours) : [];
}

const stamp = response => Date.parse(response.headers.get('last-modified')) || 0;

async function update() {
  const { now, next } = await readState();
  for (const name of await caches.keys()) if (name.startsWith(PREFIX) && name !== now && name !== next) await caches.delete(name);
  const page = await fetch(HOME, { cache: 'no-cache' });
  if (!page.ok) return;
  const born = stamp(page), version = PREFIX + (page.headers.get('last-modified') ?? page.headers.get('etag') ?? Date.now());
  if (version === now || version === next) return;

  const copy = await caches.open(version), seen = new Set([HOME]);
  const save = async (url, response) => {
    const more = links(url, await response.clone().text());
    await copy.put(url, response);
    await Promise.all(more.map(add));
  };
  const add = async url => {
    if (seen.has(url)) return;
    seen.add(url);
    // Метка версии обходит память браузера со старыми файлами, а прерванную загрузку даёт продолжить с того же места
    const response = await fetch(`${url}?v=${encodeURIComponent(version)}`);
    if (response.status === 404) return; // файл убрали с сайта
    if (!response.ok) throw new Error(`${url}: ${response.status}`);
    if (Math.abs(stamp(response) - born) > MIXED && Date.now() - born < SETTLED) throw new Error(`${url}: публикация ещё идёт`);
    await save(url, response);
  };
  await save(HOME, page);
  // Всё, чем человек уже пользовался: его программы, рисунки
  if (now) for (const { url } of await (await caches.open(now)).keys()) await add(url);
  await writeState(now ? { now, next: version } : { now: version });
}

let updating = null;
/** Не вышло: остаётся прежняя копия, попробуем при следующем запуске. */
const refresh = () => updating ??= update().catch(console.warn).finally(() => { updating = null; });

// ---------- Ответы странице ----------
async function open() {
  const { now, next } = await readState();
  if (next) await writeState({ now: next });
  return (next ?? now) && (await caches.open(next ?? now)).match(HOME);
}

async function file(request, url) {
  const { now } = await readState().catch(() => ({})), copy = now && await caches.open(now).catch(() => null);
  const saved = await copy?.match(url);
  if (saved) return saved;
  const response = await fetch(request);
  if (copy && response.status === 200) await copy.put(url, response.clone()).catch(console.warn); // место могло кончиться
  return response;
}

self.addEventListener('install', event => { self.skipWaiting(); event.waitUntil(refresh()); });
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const { request } = event, url = clean(request.url);
  if (request.method !== 'GET' || !ours(url)) return;
  if (request.mode !== 'navigate') return event.respondWith(file(request, url));
  if (url !== HOME && url !== clean('index.html')) return;
  const saved = open().catch(console.warn); // память недоступна: работаем как обычный сайт
  event.respondWith(saved.then(page => page ?? fetch(request)));
  event.waitUntil(saved.then(refresh));
});
self.addEventListener('message', event => {
  const urls = [...new Set((event.data?.keep ?? []).map(clean))].filter(ours);
  event.waitUntil(Promise.all(urls.map(url => file(new Request(url), url).catch(() => {}))));
});
