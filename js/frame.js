// Защита от чужих сайтов. Подключается до библиотеки Telegram и до приложения.
// В браузерной версии Telegram приложение открыто внутри страницы web.telegram.org. Так же его может вставить к себе
// любой сайт, а библиотека Telegram отвечает тому, кто её вставил, и отдала бы ему анкету и дневник.
// Поэтому во вставке говорим только с web.telegram.org, а на чужом сайте приложение не запускаем (см. js/app.js).
(() => {
  const TRUSTED = 'https://web.telegram.org';
  if (window.parent === window) return; // телефон, компьютер или обычная вкладка

  // Кто нас вставил. Старый Firefox не говорит, тогда смотрим, откуда пришли. Родитель может и скрыть адрес ('null'),
  // а так вправе делать и сам Telegram, поэтому неизвестного не гоним: данные он не получит из-за проверок ниже
  const origin = url => { try { return new URL(url).origin; } catch { return null; } };
  const parent = window.location.ancestorOrigins?.[0] ?? origin(document.referrer);
  if (parent && parent !== 'null' && parent !== TRUSTED) document.documentElement.dataset.frame = 'foreign';

  // Входящие: этот слушатель первый, поэтому чужие сообщения до библиотеки не доходят
  window.addEventListener('message', event => { if (event.origin !== TRUSTED) event.stopImmediatePropagation(); });

  // Исходящие: библиотека сама выбирает этот путь, если он есть. Чужой странице браузер сообщение не отдаст
  window.TelegramWebviewProxy ??= {
    postEvent: (eventType, data) => window.parent.postMessage(JSON.stringify({ eventType, eventData: JSON.parse(data) }), TRUSTED),
  };
})();
