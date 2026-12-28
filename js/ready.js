// Первый показ. Стоит в конце страницы и не ждёт модулей приложения: заставка Telegram пропадает сразу, как готова
// шапка, а не после загрузки всего кода. Если код так и не пришёл, объясняет это и даёт открыть заново.
(() => {
  const SLOW = 12000;
  const root = document.documentElement, note = document.querySelector('#view p');
  if (root.dataset.frame === 'foreign') return; // чужой сайт, см. js/frame.js

  const tg = window.Telegram?.WebApp, inside = !!tg?.platform && tg.platform !== 'unknown';
  root.dataset.theme = inside ? tg.colorScheme : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  if (inside) try { tg.ready(); } catch { /* заставка пропадёт сама после загрузки страницы */ }

  // Приложение заменяет всё содержимое #view, поэтому после запуска подсказке показаться негде
  const explain = () => {
    if (!note?.isConnected || note.dataset.slow) return;
    note.dataset.slow = '';
    note.textContent = 'Загрузка идёт дольше обычного. Проверь интернет или VPN и попробуй ещё раз. Дневник на месте.';
    const again = document.createElement('button');
    again.type = 'button';
    again.className = 'go';
    again.textContent = 'Открыть заново';
    again.addEventListener('click', () => location.reload());
    note.after(again);
  };
  setTimeout(explain, SLOW);
  document.querySelector('script[type=module]').addEventListener('error', explain);

  // Копия приложения на телефоне, см. sw.js. Ставим после загрузки, чтобы не отнимать у неё связь. На localhost не нужна:
  // она показывала бы прошлую версию файлов
  if (location.protocol !== 'https:' || !navigator.serviceWorker) return;
  // Программы и рисунки страница могла скачать раньше, чем копия заработала: просим сохранить и их
  const worker = navigator.serviceWorker, tell = message => worker.controller?.postMessage(message);
  worker.addEventListener('controllerchange', () => tell({ keep: performance.getEntriesByType('resource').map(x => x.name) }));
  addEventListener('load', () => worker.register('sw.js').catch(console.warn));

  // Новая версия не успела скачаться к запуску. Сами страницу не перезагружаем: человек может заполнять отчёт
  worker.addEventListener('message', event => {
    if (event.data !== 'fresh' || document.getElementById('fresh')) return;
    const update = document.createElement('button');
    update.type = 'button';
    update.id = 'fresh';
    update.textContent = 'Вышла новая версия. Обновить';
    update.addEventListener('click', () => location.reload());
    document.body.append(update);
  });
  worker.startMessages();
  const ask = () => tell({ fresh: true });
  addEventListener('load', ask);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) ask(); }); // приложение могли свернуть на день
})();
