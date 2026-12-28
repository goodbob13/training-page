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
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    navigator.serviceWorker.controller?.postMessage({ keep: performance.getEntriesByType('resource').map(x => x.name) });
  });
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(console.warn));
})();
