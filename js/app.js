// Запуск, переходы между экранами и общие события. Каждый экран отдаёт HTML и список действий.
import { Catalog } from './catalog.js';
import { Coach } from './coach.js';
import { Store, telegramCloud } from './store.js';
import { telegram } from './telegram.js';
import { button, esc, header } from './ui.js';
import { recommend, setup, welcome } from './screens/start.js';
import { plan, summary, today } from './screens/today.js';
import { keepAwake, workout } from './screens/workout.js';
import { catalog } from './screens/catalog.js';
import { maxes } from './screens/maxes.js';
import { profile, progress, traceChart } from './screens/me.js';

const SCREENS = { welcome, today, recommend, setup, plan, workout, summary, catalog, maxes, progress, profile };
const TABS = [
  ['today', 'Сегодня', '<path d="M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12"/>'],
  ['catalog', 'Программы', '<path d="M5 4h14v16H5zM9 9h6M9 13h6M9 17h3"/>'],
  ['maxes', 'Максимумы', '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M12 3v3M12 18v3"/>'],
  ['progress', 'Прогресс', '<path d="M4 19h16M5 15l4-5 4 3 6-8"/>'],
  ['profile', 'Профиль', '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>'],
];
const view = document.getElementById('view'), nav = document.getElementById('nav'), toast = document.getElementById('toast');

function isWinter(now = new Date()) { // с 1 декабря по 14 января
  return now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() <= 14);
}

class App {
  #route = null;      // {name, params}
  #stack = [];
  #draw = 0;          // номер отрисовки: устаревшие ждать не нужно
  #toastTimer = 0;

  constructor() {
    this.telegram = telegram;
    this.store = new Store({ local: storage(), cloud: telegramCloud(telegram.app), owner: telegram.owner });
    this.coach = new Coach(this.store, new Catalog());
    this.winter = isWinter();
  }

  get festive() { return this.winter && this.coach.state.prefs.festive; }
  get nativeBack() { return telegram.hasBack; }
  get #screen() { return SCREENS[this.#route.name]; }
  get #context() { return { app: this, params: this.#route.params }; }

  async start() {
    telegram.start();
    telegram.onBack(() => this.back());
    this.store.onStatus = status => profile.status(status);
    this.#listen();
    // Дневник с телефона показываем почти сразу. На новом устройстве ждём облако дольше
    const opened = this.store.open();
    await Promise.race([opened, new Promise(done => setTimeout(done, this.coach.state.user ? 1500 : 7000))]);
    this.store.onReplace = () => this.#replaced();
    await this.open(!this.coach.state.user ? 'welcome' : this.coach.state.workout ? 'workout' : 'today');
  }

  // ---------- Переходы ----------
  /** Открывает экран с чистой историей. */
  open(name, params = {}, before = null) {
    if (name === 'today' && !this.coach.state.user && !before) name = 'welcome';
    this.#leave();
    before?.();
    this.#stack = [];
    return this.#go({ name, params });
  }

  /** Открывает экран поверх текущего: «Назад» вернёт обратно. */
  push(name, params = {}) {
    this.#leave();
    this.#stack.push({ ...this.#route, scroll: scrollY });
    return this.#go({ name, params });
  }

  async back() {
    if (this.#screen.back?.(this.#context)) return;
    this.#leave();
    const route = this.#stack.pop() ?? { name: 'today', params: {} };
    await this.#go(route.name === 'today' && !this.coach.state.user ? { name: 'welcome', params: {} } : route);
    if (route.scroll) scrollTo(0, route.scroll);
  }

  redirect(name) {
    queueMicrotask(() => this.open(name));
    return '';
  }

  showProgram(key) { return this.push('catalog', { key, scroll: 'about' }); }

  #leave() {
    if (!this.#route) return;
    this.#screen.leave?.(this.#context);
    this.#screen.exit?.();
  }

  #go(route) {
    this.#route = route;
    this.#screen.open?.(this.#context);
    this.#screen.enter?.();
    return this.render({ top: true });
  }

  #replaced() {
    if (['welcome', 'workout', 'summary', 'setup'].includes(this.#route?.name)) return this.open('today');
    return this.#route && this.render();
  }

  // ---------- Отрисовка ----------
  async render({ top = false } = {}) {
    const draw = ++this.#draw, context = this.#context, screen = this.#screen;
    try {
      const missing = (screen.sports?.(context) ?? []).filter(sport => !this.coach.catalog.sport(sport));
      if (missing.length) await Promise.all(missing.map(sport => this.need(sport)));
    } catch (error) {
      console.warn(error);
      if (draw === this.#draw) this.#fail();
      return;
    }
    if (draw !== this.#draw) return;
    const html = screen.render(context);
    if (!html) return;
    const kept = new Map([...view.querySelectorAll('[data-keep]')].map(x => [x.dataset.keep, x.scrollLeft]));
    view.innerHTML = html;
    this.#drawNav();
    document.body.classList.toggle('focus', !!screen.focus);
    document.body.classList.toggle('festive', !!view.querySelector('.garland'));
    telegram.showBack(this.#stack.length > 0 || this.#route.name === 'workout' || (this.#route.name === 'welcome' && context.params.step > 0));
    if (top) {
      scrollTo(0, 0);
      view.querySelector('h1')?.focus({ preventScroll: true });
      document.getElementById(context.params.scroll)?.scrollIntoView();
      delete context.params.scroll;
    } else {
      for (const x of view.querySelectorAll('[data-keep]')) x.scrollLeft = kept.get(x.dataset.keep) ?? 0;
    }
  }

  need(sport) { return this.coach.catalog.load(sport); }

  #fail() {
    view.innerHTML = header(`<h1 tabindex="-1">Программы не загрузились</h1><p>Проверь связь и попробуй ещё раз. Дневник на месте.</p>${button('retry', '', 'Попробовать ещё раз', { cls: 'go' })}`);
  }

  #drawNav() {
    nav.hidden = !!this.#screen.focus;
    nav.innerHTML = `<div>${TABS.map(([name, text, icon]) => `<button type="button" data-do="go" data-v="${name}"${this.#screen.tab === name ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>${text}</button>`).join('')}</div>`;
  }

  backButton() { return this.#stack.length && !this.nativeBack ? `<div class="top">${button('back', '', 'Назад', { cls: 'back' })}</div>` : ''; }

  /** Изменился ли вес на штанге с прошлой отрисовки: тогда блины въезжают заново. */
  fresh(params, lifts) {
    const weight = lifts[Math.min(params.lift ?? 0, lifts.length - 1)]?.weight, changed = params.onBar !== weight;
    params.onBar = weight;
    return changed;
  }

  // ---------- Сообщения ----------
  toast(text) {
    toast.textContent = text;
    toast.classList.add('on');
    clearTimeout(this.#toastTimer);
    this.#toastTimer = setTimeout(() => toast.classList.remove('on'), 3500);
  }

  /** Вопрос с двумя кнопками. true, если человек согласился. */
  ask(title, text, yes, no) {
    const dialog = document.createElement('dialog');
    dialog.innerHTML = `<form method="dialog"><h2>${esc(title)}</h2><p>${esc(text)}</p><button class="wide main" value="yes">${esc(yes)}</button><button class="wide" value="no">${esc(no)}</button></form>`;
    document.body.append(dialog);
    dialog.showModal();
    return new Promise(answer => dialog.addEventListener('close', () => { dialog.remove(); answer(dialog.returnValue === 'yes'); }));
  }

  // ---------- События ----------
  #act(name, value) {
    toast.classList.remove('on');
    if (name === 'back') return this.back();
    if (name === 'retry') return this.render();
    if (name === 'go') return this.#screen.tab === value && !this.#stack.length ? this.open(value) : value === 'plan' ? this.push(value) : this.open(value);
    return this.#screen.actions?.[name]?.(this.#context, value);
  }

  #listen() {
    document.addEventListener('click', event => {
      const target = event.target.closest('[data-do]'), link = event.target.closest('a[href^=http]');
      if (link) { event.preventDefault(); return telegram.openLink(link.href); }
      if (!target) return;
      const field = document.activeElement;
      if (field?.matches?.('input') && field !== target) field.blur(); // сначала сохраняем набранное
      this.#act(target.dataset.do, target.dataset.v);
    });
    document.addEventListener('keydown', event => {
      if (event.key !== 'Enter' || !event.target.matches?.('input')) return;
      const action = event.target.dataset.enter;
      if (action) this.#act(action, ''); else event.target.blur();
    });
    document.addEventListener('input', event => this.#screen?.on?.input?.(this.#context, event.target));
    document.addEventListener('focusin', event => event.target.matches?.('input') && this.#screen?.on?.focus?.(this.#context, event.target));
    document.addEventListener('focusout', event => event.target.matches?.('input') && this.#screen?.on?.blur?.(this.#context, event.target, event.relatedTarget));
    for (const type of ['pointermove', 'pointerdown']) document.addEventListener(type, traceChart);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return this.store.flush();
      if (this.#route?.name === 'workout') keepAwake();
      this.store.pull();
    });
    setInterval(() => this.#route && this.#screen.tick?.(this.#context), 250);
  }
}

function storage() {
  try { return window.localStorage; } catch { return null; } // приватный режим
}

new App().start();
