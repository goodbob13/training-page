// Запуск, переходы между экранами и общие события. Каждый экран отдаёт HTML и список действий.
import { Catalog } from './catalog.js';
import { Coach } from './coach.js';
import { Store, telegramCloud } from './store.js';
import { decorate } from './decor.js';
import { TERMS } from './plain.js';
import { telegram } from './telegram.js';
import { button, esc, header } from './ui.js';
import { advice, direction, help, quiz, welcome } from './screens/help.js';
import { homeGear } from './screens/home.js';
import { about, recommend, setup, weights } from './screens/start.js';
import { plan, today } from './screens/today.js';
import { report, summary } from './screens/report.js';
import { past } from './screens/past.js';
import { calendar } from './screens/calendar.js';
import { catalog, list } from './screens/catalog.js';
import { author, program } from './screens/program.js';
import { base, exercise, person } from './screens/base.js';
import { cardio } from './screens/cardio.js';
import { food, foodTopic } from './screens/food.js';
import { menu, week } from './screens/diet.js';
import { diets, eat, norm } from './screens/eat.js';
import { change, products } from './screens/products.js';
import { warmup } from './screens/warmup.js';
import { care } from './screens/care.js';
import { swap } from './screens/swap.js';
import { maxes } from './screens/maxes.js';
import { profile, progress, traceChart } from './screens/me.js';
import { ranks } from './screens/ranks.js';
import { track } from './screens/track.js';

const SCREENS = { welcome, help, quiz, advice, direction, list, about, homeGear, weights, today, recommend, setup, plan, past, calendar, report, summary, catalog, program, author, base, exercise, person, cardio, food, foodTopic, eat, norm, diets, menu, week, products, change, warmup, care, swap, maxes, progress, track, ranks, profile };
const TABS = [
  ['today', 'Сегодня', '<path d="M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12"/>'],
  ['catalog', 'Программы', '<path d="M5 4h14v16H5zM9 9h6M9 13h6M9 17h3"/>'],
  ['base', 'База', '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21M7.5 10.5h6M10.5 7.5v6"/>'],
  ['eat', 'Питание', '<path d="M7 3v7M4 3v5a3 3 0 0 0 6 0V3M7 11v10M17 21v-8M17 13c-2 0-3-2-3-5s1-5 3-5v10"/>'],
  ['progress', 'Прогресс', '<path d="M4 19h16M5 15l4-5 4 3 6-8"/>'],
];
/** Вход в профиль: значок в верхнем углу каждой вкладки. Нужен он редко, поэтому места внизу не занимает. */
const ME = '<button type="button" class="me" data-do="go" data-v="profile" aria-label="Профиль"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/></svg></button>';
// Экраны знакомства. Если тем временем с другого устройства пришёл дневник, они уже не нужны
const FIRST = ['welcome', 'help', 'quiz', 'advice', 'direction', 'list', 'about', 'homeGear', 'weights', 'setup'];
const WAIT = 600; // мс: ждём дольше, значит, показываем, что идёт загрузка
const view = document.getElementById('view'), nav = document.getElementById('nav'), toast = document.getElementById('toast');
const ROLL = view.querySelector?.('.roll')?.outerHTML ?? ''; // штанга из index.html: берём, пока её не сменил первый экран

function isWinter(now = new Date()) { // с 1 декабря по 14 января
  return now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() <= 14);
}

/** Действие прервано: нет связи или человек уже ушёл с экрана. */
class Stopped extends Error {}

class App {
  #route = null;      // {name, params}
  #shown = null;      // чей экран сейчас нарисован: пока новый грузится, на странице ещё прежний
  #waiting = false;   // нажатие ждёт загрузку программ
  #stack = [];
  #draw = 0;          // номер отрисовки: устаревшие ждать не нужно
  #toastTimer = 0;

  draft = {};         // что новый человек уже рассказал о себе: {level, trained, start, sex, age, weight}

  constructor() {
    this.telegram = telegram;
    this.store = new Store({ local: storage(), cloud: telegramCloud(telegram.app), owner: telegram.owner });
    this.coach = new Coach(this.store, new Catalog());
    this.winter = isWinter();
  }

  get festive() { return this.winter && this.coach.state.prefs.festive; }
  get nativeBack() { return telegram.hasBack; }
  get #screen() { return SCREENS[this.#route.name]; }
  /** Вкладка, к которой относится экран. Питание выключено: справочник живёт в «Базе». */
  get #tab() { const { tab } = this.#screen; return tab === 'eat' && !this.coach.diet.shown ? 'base' : tab; }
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
    await this.open(!this.coach.state.user ? 'welcome' : 'today');
  }

  // ---------- Переходы ----------
  /** Открывает экран с чистой историей. */
  open(name, params = {}, before = null) {
    if (name === 'today' && !this.coach.state.user && !before) name = 'welcome';
    this.#leave();
    before?.();
    if (this.coach.state.user) this.draft = {}; // знакомство закончено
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
    const dialog = document.querySelector('dialog[open]');
    if (dialog) return dialog.close('no'); // «Назад» в Telegram отвечает на вопрос отказом, а не уводит экран из-под него
    document.activeElement?.blur?.(); // сохраняем набранное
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

  #leave() {
    if (!this.#route) return;
    this.#screen.leave?.(this.#context);
  }

  #go(route) {
    this.#route = route;
    this.#screen.open?.(this.#context);
    return this.render({ top: true });
  }

  #replaced() {
    if ([...FIRST, 'report', 'summary', 'past'].includes(this.#route?.name)) return this.open('today');
    return this.#route && this.render();
  }

  // ---------- Отрисовка ----------
  async render({ top = false } = {}) {
    const draw = ++this.#draw, context = this.#context, screen = this.#screen;
    const late = setTimeout(() => { if (draw === this.#draw) this.#loading(top); }, WAIT);
    try {
      await screen.ready?.(context);
      const { catalog } = this.coach, missing = (screen.sports?.(context) ?? []).filter(sport => !catalog.sport(sport));
      if (missing.length) await Promise.all(missing.map(sport => catalog.load(sport)));
    } catch (error) {
      console.warn(error);
      if (draw === this.#draw) this.#fail();
      return;
    } finally { clearTimeout(late); }
    if (draw !== this.#draw) return;
    let html;
    try {
      html = screen.render(context);
    } catch (error) { // повреждённая запись или программа изменилась: не оставляем человека с пустым экраном
      console.error(error);
      return this.#broken();
    }
    if (!html) return;
    this.#shown = this.#route;
    view.classList.remove('busy');
    const kept = new Map([...view.querySelectorAll('[data-keep]')].map(x => [x.dataset.keep, x.scrollLeft]));
    const opened = new Set(top ? [] : [...view.querySelectorAll('details[data-open][open]')].map(x => x.dataset.open));
    view.innerHTML = html;
    for (const x of view.querySelectorAll('details[data-open]')) x.open = opened.has(x.dataset.open);
    this.#drawMenu();
    document.body.classList.toggle('focus', !!screen.focus);
    decorate(view, !!this.festive, this.#route.name);
    telegram.showBack(this.#stack.length > 0 || this.#route.name === 'report');
    if (top) {
      scrollTo(0, 0);
      view.querySelector('h1')?.focus({ preventScroll: true });
    } else {
      for (const x of view.querySelectorAll('[data-keep]')) x.scrollLeft = kept.get(x.dataset.keep) ?? 0;
    }
  }

  /** Дорисовывает экран, если человек ещё на нём. */
  refresh(name) { if (this.#route.name === name) return this.render(); }

  /** Загружает программы, нужные для нажатия. Не вышло или человек ушёл с экрана: дальше действие не идёт. */
  async need(sport) {
    const { catalog } = this.coach, route = this.#route;
    if (catalog.sport(sport)) return;
    const late = setTimeout(() => view.classList.add('busy'), WAIT);
    this.#waiting = true;
    try {
      await catalog.load(sport);
    } catch (error) {
      if (route === this.#route) this.toast('Программы не загрузились. Проверь связь и нажми ещё раз');
      throw new Stopped(error.message);
    } finally {
      clearTimeout(late);
      view.classList.remove('busy');
      this.#waiting = false;
    }
    if (route !== this.#route) throw new Stopped('Открыт другой экран');
  }

  /** Экран вместо обычного: загрузка или ошибка. Уйти с него можно всегда. */
  #notice(html, cls = 'band') {
    this.#shown = this.#route;
    view.classList.remove('busy');
    view.innerHTML = header(this.backButton() + html).replace('class="band"', `class="${cls}"`);
    this.#drawMenu();
    telegram.showBack(this.#stack.length > 0);
  }

  #loading(top) {
    if (!top) return view.classList.add('busy');
    this.#notice(`${ROLL}<h1 tabindex="-1">Загружаю…</h1><p>Связь медленная, подожди немного.</p>`, 'band ask wait');
    scrollTo(0, 0);
  }

  #fail() {
    this.#notice(`<h1 tabindex="-1">Не получилось загрузить</h1><p>Проверь связь и попробуй ещё раз. Дневник на месте.</p>${button('retry', '', 'Попробовать ещё раз', { cls: 'go' })}`);
    nav.hidden = false;
  }

  /** Ошибка на экране. Дневник показывают только «Сегодня» и «Прогресс»: лишь там дело может быть в записи, и лишь там есть чем её поправить. */
  #broken() {
    const { cycle, user } = this.coach.state, record = user && ['today', 'progress'].includes(this.#screen.tab);
    const help = !record ? 'Это ошибка в приложении, твой дневник в порядке. Попробуй ещё раз или открой другой раздел.'
      : cycle ? 'Попробуй ещё раз. Не помогло? Останови программу: максимумы и дневник останутся.' : 'Попробуй ещё раз. Не помогает уже несколько дней? Тогда остаётся начать с чистого дневника.';
    this.#notice(`<h1 tabindex="-1">Экран не открылся</h1><p>${help}</p>${button('retry', '', 'Попробовать ещё раз', { cls: 'go' })}${!record ? ''
      : cycle ? button('drop', '', 'Остановить программу', { cls: 'wide' }) : `<div>${button('erase', '', 'Удалить мои данные', { cls: 'plain' })}</div>`}`);
    nav.hidden = false;
  }

  /** Вкладки внизу и значок профиля вверху. */
  #drawMenu() {
    nav.hidden = !!this.#screen.focus;
    nav.innerHTML = `<div>${TABS.filter(([name]) => name !== 'eat' || this.coach.diet.shown).map(([name, text, icon]) => `<button type="button" data-do="go" data-v="${name}"${this.#tab === name ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>${text}</button>`).join('')}</div>`;
    const top = TABS.some(([name]) => name === this.#route.name) && view.querySelector('header.band');
    if (!top) return;
    top.classList.add('with-me');
    top.insertAdjacentHTML('beforeend', ME);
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
    return this.#dialog(title, `<p>${esc(text)}</p><button class="wide main" value="yes">${esc(yes)}</button><button class="wide" value="no">${esc(no)}</button>`);
  }

  #dialog(title, html) {
    if (document.querySelector('dialog[open]')) return Promise.resolve(false); // второе нажатие подряд
    const dialog = document.createElement('dialog');
    dialog.innerHTML = `<form method="dialog"><h2>${esc(title)}</h2>${html}</form>`;
    document.body.append(dialog);
    dialog.showModal();
    return new Promise(answer => dialog.addEventListener('close', () => { dialog.remove(); answer(dialog.returnValue === 'yes'); }));
  }

  /** Удаляет все данные человека, если он подтвердил. */
  async erase() {
    if (!await this.ask('Удалить всё?', 'Сотру анкету, максимумы, программу и дневник на этом устройстве и в облаке. Вернуть их будет нельзя.', 'Да, удалить', 'Оставить')) return;
    let erased;
    this.draft = {};
    this.open('welcome', {}, () => { erased = this.store.erase(); });
    this.toast(await erased ? 'Все данные удалены' : 'На этом устройстве всё удалено. Облако Telegram не ответило: открой приложение ещё раз при связи, и я сотру данные и там');
  }

  // ---------- События ----------
  #act(name, value) {
    toast.classList.remove('on');
    if (name === 'back') return this.back();
    if (name === 'retry') return this.render();
    if (name === 'erase') return this.erase();
    if (name === 'drop') { this.coach.stopCycle(); return this.open('today'); }
    if (name === 'term') return this.#dialog(TERMS[value][0], `${TERMS[value][1]}<button class="wide main" value="yes">Понятно</button>`);
    if (name === 'explain') {
      this.coach.state.prefs.detailed = !this.coach.explain;
      this.store.save();
      return this.render();
    }
    if (name === 'go') return TABS.some(([tab]) => tab === value) ? this.open(value) : this.push(value); // не вкладка: «Назад» вернёт обратно
    if (name === 'base' && value === 'food' && this.coach.diet.shown) return this.push('eat');
    if (name === 'base') return this.push('base', { kind: value }); // сразу нужный раздел «Базы»
    if (name === 'hideTip') {
      this.coach.state.prefs.tip = false;
      this.store.save();
      return this.render();
    }
    if (name === 'hideCalendar') {
      this.coach.state.prefs.calendar = false;
      this.store.save();
      this.toast('Скрыл. Календарь открывается кнопкой под планом');
      return this.render();
    }
    if (name === 'exercise') return this.push('exercise', { name: value }); // название упражнения в любом плане
    if (name === 'warmup') { // «ключ программы/неделя/день», неделя и день с нуля
      const [key, week, day] = value.split('/');
      return this.push('warmup', { key, week: +week, day: +day });
    }
    return this.#screen.actions?.[name]?.(this.#context, value);
  }

  /** Нажатия и ввод относятся к экрану, который виден. Пока грузится следующий, прежний их не принимает. */
  get #live() { return !!this.#route && this.#shown === this.#route && !this.#waiting; }

  async #run(name, value) {
    try { await this.#act(name, value); } catch (error) { if (!(error instanceof Stopped)) throw error; }
  }

  #listen() {
    document.addEventListener('click', event => {
      const target = event.target.closest('[data-do]'), link = event.target.closest('a[href^=http]');
      if (link) { event.preventDefault(); return telegram.openLink(link.href); }
      const ready = target?.matches('.me') ? this.#route?.name !== 'profile' : !view.contains(target) || this.#live; // значок профиля, как и вкладки внизу, загрузки не ждёт
      if (!target || !ready) return;
      const field = document.activeElement;
      if (field?.matches?.('input') && field !== target) field.blur(); // сначала сохраняем набранное
      this.#run(target.dataset.do, target.dataset.v);
    });
    document.addEventListener('keydown', event => {
      if (event.key !== 'Enter' || !event.target.matches?.('input')) return;
      const action = event.target.dataset.enter;
      if (action && this.#live) this.#run(action, ''); else event.target.blur();
    });
    document.addEventListener('input', event => this.#live && this.#screen.on?.input?.(this.#context, event.target));
    document.addEventListener('focusin', event => event.target.matches?.('input') && this.#live && this.#screen.on?.focus?.(this.#context, event.target));
    document.addEventListener('focusout', event => event.target.matches?.('input') && this.#live && this.#screen.on?.blur?.(this.#context, event.target, event.relatedTarget));
    for (const type of ['pointermove', 'pointerdown']) document.addEventListener(type, traceChart);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return this.store.flush();
      this.store.pull();
    });
  }
}

function storage() {
  try { return window.localStorage; } catch { return null; } // приватный режим
}

if (document.documentElement.dataset.frame === 'foreign') { // нас вставили в чужой сайт, см. js/frame.js
  view.innerHTML = header(`<h1 tabindex="-1">Открой меня напрямую</h1><p>Этот сайт показывает приложение внутри себя, а здесь твои данные не защищены. Ничего сюда не вводи.</p>
    <p><a href="${esc(location.origin + location.pathname)}" target="_blank" rel="noopener">Открыть Блин Блиныча</a></p>`);
} else {
  new App().start();
}
