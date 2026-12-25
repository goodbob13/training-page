// Всё, что касается Telegram: тема, кнопка «Назад», вибрация. В обычном браузере эти вызовы ничего не делают.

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
    const system = matchMedia('(prefers-color-scheme: dark)');
    const theme = () => {
      const name = inside ? tg.colorScheme : system.matches ? 'dark' : 'light';
      document.documentElement.dataset.theme = name;
      const blue = name === 'dark' ? '#0a3a80' : '#0b4fb0', page = name === 'dark' ? '#0d131c' : '#ffffff';
      if (since('6.9')) attempt(() => tg.setHeaderColor(blue));
      if (since('6.1')) attempt(() => tg.setBackgroundColor(page));
      if (since('7.10')) attempt(() => tg.setBottomBarColor(page));
    };
    theme();
    if (!inside) return system.addEventListener('change', theme);
    tg.onEvent('themeChanged', theme);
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
