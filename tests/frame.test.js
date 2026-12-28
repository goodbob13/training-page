import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const read = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

/** Страница внутри чужой. known: браузер говорит, кто родитель. */
function framed(origin, { known = true, referrer = '' } = {}) {
  const sent = [], listeners = [], root = { dataset: {} };
  const window = { parent: { postMessage: (text, target) => sent.push([JSON.parse(text), target]) },
    location: known ? { ancestorOrigins: [origin] } : {}, addEventListener: (type, action) => listeners.push(action) };
  runInNewContext(read('js/frame.js'), { window, document: { documentElement: root, referrer }, URL, JSON });
  const passes = from => { let stopped = false; listeners[0]({ origin: from, stopImmediatePropagation: () => { stopped = true; } }); return !stopped; };
  return { window, sent, root, passes };
}

test('в Telegram Web приложение работает и отвечает только ему', () => {
  const { window, sent, root, passes } = framed('https://web.telegram.org');
  assert.equal(root.dataset.frame, undefined);
  window.TelegramWebviewProxy.postEvent('web_app_ready', '""');
  assert.deepEqual(sent, [[{ eventType: 'web_app_ready', eventData: '' }, 'https://web.telegram.org']]);
  assert.ok(passes('https://web.telegram.org'));
  assert.ok(!passes('https://evil.example'));
});

test('на чужом сайте приложение не запускается', () => {
  for (const origin of ['https://evil.example', 'https://web.telegram.org.evil.example', 'http://web.telegram.org']) {
    assert.equal(framed(origin).root.dataset.frame, 'foreign', origin);
  }
  assert.equal(framed('', { known: false, referrer: 'https://evil.example/x' }).root.dataset.frame, 'foreign');
});

test('родитель неизвестен: сообщения всё равно уходят только в Telegram', () => {
  for (const { window, sent, root, passes } of [framed('', { known: false }), framed('null')]) {
    window.TelegramWebviewProxy.postEvent('x', '{"a":1}');
    assert.equal(root.dataset.frame, undefined);
    assert.equal(sent[0][1], 'https://web.telegram.org');
    assert.ok(!passes('https://evil.example') && !passes('null'));
  }
});

test('вне вставки ничего не меняется', () => {
  const window = {};
  window.parent = window;
  runInNewContext(read('js/frame.js'), { window });
  assert.deepEqual(Object.keys(window), ['parent']);
});

test('защита стоит первой, а библиотека Telegram пользуется нашим путём', () => {
  assert.equal(read('index.html').match(/<script[^>]*src="([^"]+)"/)[1], 'js/frame.js');
  assert.match(read('vendor/telegram-web-app.js'), /if \(window\.TelegramWebviewProxy !== undefined\) \{\s*TelegramWebviewProxy\.postEvent\(eventType, JSON\.stringify\(eventData\)\)/);
});
