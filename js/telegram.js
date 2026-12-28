// Всё, что касается Telegram: цвет окна, кнопка «Назад», вибрация. В обычном браузере эти вызовы ничего не делают.

// Те же цвета, что в css/app.css: верх шапки, страница, меню внизу
const TOP = '#1d2836', PAGE = '#10161f', BAR = '#151d28';
const tg = window.Telegram?.WebApp;
const inside = !!tg?.platform && tg.platform !== 'unknown';
const attempt = action => { try { return action(); } catch { return undefined; } };
const since = version => inside && tg.isVersionAtLeast(version);

export const telegram = {
  inside,
  app: inside ? tg : null,
  /** Номер аккаунта. Нужен только здесь, чтобы не смешать дневники двух людей на одном телефоне. */
  get owner() { return inside ? String(tg.initDataUnsafe?.user?.id ?? '') : ''; },

  start() {
    if (!inside) return;
    // Приложение всегда тёмное. Рамку окна красим под него, Telegram сбрасывает её, когда человек меняет тему
    const paint = () => {
      if (since('6.9')) attempt(() => tg.setHeaderColor(TOP));
      if (since('6.1')) attempt(() => tg.setBackgroundColor(PAGE));
      if (since('7.10')) attempt(() => tg.setBottomBarColor(BAR));
    };
    paint();
    tg.onEvent('themeChanged', paint);
    attempt(() => tg.ready());
    attempt(() => tg.expand());
    if (since('7.7')) attempt(() => tg.disableVerticalSwipes()); // иначе прокрутка плана закрывает приложение
  },

  onBack(action) { if (since('6.1')) tg.BackButton.onClick(action); },
  showBack(visible) { if (since('6.1')) tg.BackButton[visible ? 'show' : 'hide'](); },
  get hasBack() { return since('6.1'); },
  tap() { if (since('6.1')) attempt(() => tg.HapticFeedback.impactOccurred('light')); },
  success() { if (since('6.1')) attempt(() => tg.HapticFeedback.notificationOccurred('success')); },
  openLink(url) { if (inside) tg.openLink(url); else window.open(url, '_blank', 'noopener'); },
};
