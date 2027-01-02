// Дневник человека. Лежит на телефоне (localStorage) и в облаке Telegram (CloudStorage).
// Облако привязано к паре «этот человек и этот бот», своего сервера у приложения нет.
import { hash } from './domain.js';

const VERSION = 1;
const PART_BYTES = 4000;   // Telegram разрешает 4096 символов на запись
const MAX_PARTS = 230;     // список частей тоже должен уместиться в одну запись
const META = 'meta';
const PUSH_DELAY = 1200;
const CLOUD_TIMEOUT = 6000;
const PAST = 12;           // сколько прошлых версий помнит список частей
const TURNS = 5;           // сколько раз подряд уступаем другому устройству, прежде чем отложить запись
const GRACE = 120e3;       // ненужную часть удаляем не сразу: вдруг другое устройство как раз на неё ссылается
const MAX_ORPHANS = 200;   // но и не копим: в облаке всего 1024 места
const PAUSE = 1500;        // ждём недостающую часть: возможно, её ещё пишут

export const emptyState = () => ({
  v: VERSION,
  user: null,       // {sex, birth, asked, since, weight, step}: birth и asked пишет born() из js/domain.js
  wishes: { sport: 'pl', focus: null, days: null }, // home: {goal, gear, days} для домашних программ, days: 2 или null
  maxes: {},        // {движение: {value, source, outcome, streak}}
  history: {},      // {движение: [[время, значение], …]}
  cycle: null,      // {id, program, week, day, start, started, resumed, base, events}: events нужны, чтобы исправлять прошедшие дни
  finished: null,   // последний законченный цикл, пока не начат новый
  lastProgram: null,
  log: [],          // законченные тренировки, старые первыми
  prefs: { festive: true }, // ещё detailed: план словами и с картинками, tip: false, если подсказку про «Базу» скрыли, foodTab: false, если вкладка «Питание» выключена, foodSeen: сколько раз её открывали, calendar: false, если предложение выбрать дни скрыли
  care: null,       // что беспокоит: {zones, since, feel, until, place, set, kept}, пишет js/care.js
  erased: 0,        // когда дневник удалили: более старые тренировки с других устройств не возвращаем
  food: null,       // личная норма питания, поля в emptyFood() из js/food.js; null: выключена
  eats: { allergy: [], off: [], mine: {} }, // чего нельзя и свои варианты блюд, разбор в js/menu.js; отдельно от food, чтобы аллергия не терялась, когда норму выключают
  schedule: null,   // {days: [0…6], since, dpw}: в какие дни недели человек может прийти, с какого дня и для скольких тренировок выбирал; null: календарь не включён
  weights: [],      // взвешивания [[номер дня, кг], …], старые первыми
});

/** Достраивает сохранённое состояние. Открытую тренировку вели только первые версии, теперь её нет. */
const revive = ({ workout, ...saved }) => ({ ...emptyState(), ...saved });

// ---------- Облако ----------
/** Обёртка над CloudStorage с обещаниями и ограничением по времени. null, если облака нет. */
export function telegramCloud(tg) {
  if (!tg?.CloudStorage || !tg.initData || !tg.isVersionAtLeast?.('6.9')) return null;
  const call = (method, ...args) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${method}: нет ответа`)), CLOUD_TIMEOUT);
    tg.CloudStorage[method](...args, (error, value) => {
      clearTimeout(timer);
      if (error) reject(new Error(`${method}: ${error}`)); else resolve(value);
    });
  });
  return {
    get: keys => keys.length ? call('getItems', keys) : Promise.resolve({}),
    set: (key, value) => call('setItem', key, value),
    remove: keys => keys.length ? call('removeItems', keys) : Promise.resolve(),
    keys: () => call('getKeys'),
  };
}

/** Режет текст на части не длиннее PART_BYTES байт, по возможности по концам строк. */
export function split(text) {
  const encoder = new TextEncoder(), parts = [];
  let part = '', size = 0;
  const flush = () => { if (part) parts.push(part); part = ''; size = 0; };
  for (const line of text.match(/[^\n]*\n|[^\n]+$/g) ?? []) {
    const bytes = encoder.encode(line).length;
    if (size + bytes > PART_BYTES) flush();
    if (bytes <= PART_BYTES) { part += line; size += bytes; continue; }
    for (const char of line) { // одна строка длиннее части
      const n = encoder.encode(char).length;
      if (size + n > PART_BYTES) flush();
      part += char; size += n;
    }
  }
  flush();
  return parts;
}

/** Состояние в три текста: дневник растёт только с конца, поэтому его старые части не перезаписываются. */
function pack(state) {
  const { log, history, ...core } = state;
  return [log.map(x => JSON.stringify(x) + '\n').join(''), JSON.stringify(history), JSON.stringify(core)];
}

function unpack([log, history, core]) {
  return { ...revive(JSON.parse(core)), history: JSON.parse(history), log: log.split('\n').filter(Boolean).map(x => JSON.parse(x)) };
}

const partKey = text => 'p_' + hash(text);
const attempt = action => { try { return action(); } catch { return null; } };

// ---------- Хранилище ----------
export class Store {
  state = emptyState();
  status = 'local';     // local: только телефон, saving, saved, error: облако не ответило
  onStatus = () => {};  // экран следит за сохранением
  onReplace = () => {}; // с другого устройства пришёл более новый дневник

  #rev = 0;             // версия дневника: время последнего изменения
  #synced = 0;          // какая версия точно лежит в облаке
  #parts = [];          // части этой версии
  #orphans = {};        // части, на которые больше никто не ссылается: {ключ: когда заметили}
  #timer = 0;
  #busy = null;
  #erased = false;      // дневник стёрли, а облако ещё не очищено

  /** owner отделяет дневники разных аккаунтов Telegram на одном телефоне. */
  constructor({ local, cloud = null, owner = '', grace = GRACE, pause = PAUSE }) {
    Object.assign(this, { local, cloud, grace, pause });
    this.key = `blinych${owner ? '_' + hash(owner) : ''}`;
  }

  async open() {
    try {
      const saved = JSON.parse(this.local?.getItem(this.key) ?? 'null');
      if (saved?.state?.v === VERSION) {
        this.state = revive(saved.state);
        this.#rev = saved.rev;
        this.#synced = saved.synced;
        this.#erased = !!saved.erased;
        this.#orphans = saved.orphans ?? {};
      }
    } catch { /* повреждённую запись заменит облако или чистый дневник */ }
    await this.pull();
  }

  /** Сохраняет сразу на телефон, а в облако с небольшой задержкой, чтобы не слать каждое нажатие. */
  save() {
    this.#touch();
    this.#saveLocal();
    if (!this.cloud) return;
    this.#setStatus('saving');
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => this.pull(), PUSH_DELAY);
  }

  /** Отправляет несохранённое немедленно: приложение сворачивают. */
  flush() {
    if (this.cloud && this.#rev > this.#synced) { clearTimeout(this.#timer); return this.pull(); }
  }

  /** Стирает всё. true, если и в облаке ничего не осталось. Иначе облако дочистим, когда оно ответит. */
  async erase() {
    this.state = { ...emptyState(), erased: Date.now() };
    this.#erased = true;
    this.save();
    await this.flush();
    return !this.#erased || !this.cloud;
  }

  /** Сверяется с облаком: забирает новое оттуда и отправляет своё. Сверки идут строго по очереди. */
  pull() {
    if (!this.cloud) return Promise.resolve();
    this.#busy = (this.#busy ?? Promise.resolve()).then(() => this.#sync()).catch(error => {
      console.warn(error);
      this.#setStatus('error');
    });
    return this.#busy;
  }

  // ---------- Сверка с облаком ----------
  // В облаке нет замков: два устройства могут писать одновременно. Поэтому каждая версия помнит, из каких выросла
  // (past), и устройство видит, учли ли его тренировки. После записи смотрим ещё раз, на месте ли она.

  async #sync() {
    for (let turn = 0; turn < TURNS; turn++) {
      const meta = await this.#readMeta();
      if (meta && meta.rev !== this.#synced) {
        if (!await this.#meet(meta)) continue;
      } else if (meta) {
        this.#parts = meta.parts.flat();
        if (this.#rev === this.#synced && await this.#tidy()) return this.#setStatus('saved');
      } else {
        this.#parts = [];
        this.#synced = 0; // облако пустое: зальём дневник с телефона заново
        if (!this.#rev) return this.#setStatus('saved');
      }
      if (this.#rev !== this.#synced) await this.#write(meta);
    }
    this.#setStatus('saving'); // другое устройство всё время пишет: вернёмся чуть позже
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => this.pull(), PUSH_DELAY);
  }

  /** В облаке версия с другого устройства: соединяем её со своей. false, если её успели заменить. */
  async #meet(meta) {
    let theirs = await this.#read(meta);
    if (!theirs.whole) {
      await new Promise(done => setTimeout(done, this.pause));
      theirs = await this.#read(meta);
      if ((await this.#readMeta())?.rev !== meta.rev) return false;
    }
    if (!theirs.core && !this.state.user && !this.#erased) throw new Error('В облаке не хватает части дневника');

    // Дальше без ожиданий: человек мог что-то изменить, пока мы читали
    const mine = this.state, unsent = this.#rev !== this.#synced, erased = theirs.core?.erased ?? 0;
    // Удаление главнее всего, потом более новая версия. Впервые увиденное облако главнее пустого телефона
    const adopt = theirs.core && (erased === mine.erased ? !this.#synced || meta.rev > this.#rev : erased > mine.erased);
    if (adopt) {
      this.state = { ...theirs.core, history: theirs.history ?? mine.history, log: theirs.log };
      const added = (unsent || !theirs.whole || !this.#known(meta)) && this.#merge(mine);
      this.#rev = this.#synced = meta.rev;
      if (added || !theirs.whole) this.#touch();
    } else {
      this.#merge({ log: theirs.log, weights: theirs.core?.weights });
      this.#touch();
    }
    this.#parts = theirs.parts;
    meta.whole = theirs.whole;
    this.#saveLocal();
    if (adopt) this.onReplace();
    return true;
  }

  /** Выросла ли эта версия из той, что мы записали сами: тогда наши тренировки в ней уже учтены. */
  #known({ past, since }) {
    return !past || this.#synced <= since || past.includes(this.#synced); // past нет у версий, записанных до этой правки
  }

  /** Пишет новые части и затем их список. Если облако успели изменить, список не трогает. */
  async #write(meta) {
    let parts = pack(this.state).map(split);
    while (parts.flat().length > MAX_PARTS && this.state.log.length) { // облако почти полно: забываем самое старое
      this.state.log = this.state.log.slice(20);
      parts = pack(this.state).map(split);
    }
    const rev = this.#rev, keys = parts.map(texts => texts.map(partKey)), stored = new Set(this.#parts);
    // Повреждённую версию в прошлое не записываем: её автор ещё сможет вернуть недостающее
    const past = [...meta?.past ?? [], ...meta && meta.whole !== false ? [meta.rev] : []];
    let since = meta?.since ?? (meta && meta.whole !== false ? meta.rev : 0);
    while (past.length > PAST) since = Math.max(since, past.shift());

    await Promise.all(parts.flat().filter(t => !stored.has(partKey(t))).map(t => this.cloud.set(partKey(t), t)));
    if ((await this.#readMeta())?.rev !== meta?.rev) return;
    await this.cloud.set(META, JSON.stringify({ v: VERSION, rev, parts: keys, past, since }));
    this.#parts = keys.flat();
    this.#synced = rev;
    this.#saveLocal();
  }

  /** Проверяет, что все части нашей версии на месте, и убирает давно ненужные. false, если версию надо записать заново. */
  async #tidy() {
    const keys = (await this.cloud.keys()).filter(k => k.startsWith('p_')), stored = new Set(keys), needed = new Set(this.#parts);
    if (this.#parts.some(k => !stored.has(k))) {
      this.#parts = this.#parts.filter(k => stored.has(k));
      this.#touch();
      return false;
    }
    const now = Date.now(), purge = this.#erased && this.#rev === this.#synced; // стёртый дневник убираем сразу
    const old = keys.filter(k => !needed.has(k)).map(k => [k, this.#orphans[k] ?? now]).sort((a, b) => a[1] - b[1]);
    const extra = old.filter(([, seen], i) => purge || now - seen >= this.grace || i < old.length - MAX_ORPHANS).map(([key]) => key);
    await this.cloud.remove(extra);
    this.#orphans = Object.fromEntries(old.filter(([key]) => !extra.includes(key)));
    if (purge && this.#rev === this.#synced) this.#erased = false;
    this.#saveLocal();
    return this.#rev === this.#synced;
  }

  async #readMeta() {
    const { [META]: text } = await this.cloud.get([META]);
    return text ? JSON.parse(text) : null;
  }

  /** Читает версию. Если части не хватает, отдаёт всё, что уцелело: {whole, parts, core, history, log}. */
  async #read(meta) {
    if (meta.v !== VERSION) throw new Error('Дневник сохранён более новой версией приложения');
    const all = [...new Set(meta.parts.flat())], stored = await this.cloud.get(all);
    const parts = all.filter(key => partKey(stored[key] ?? '') === key), good = new Set(parts), whole = parts.length === all.length;
    if (whole) {
      const { log, history, ...core } = unpack(meta.parts.map(keys => keys.map(key => stored[key]).join('')));
      return { whole, parts, core, history, log };
    }
    const [log, history, core] = meta.parts, text = keys => keys.every(k => good.has(k)) ? JSON.parse(keys.map(k => stored[k]).join('')) : null;
    const lines = log.map(k => good.has(k) ? stored[k] : '\n').join('').split('\n').map(x => attempt(() => JSON.parse(x))).filter(x => x?.id);
    const saved = text(core);
    return { whole, parts, core: saved && revive(saved), history: text(history), log: lines };
  }

  /** Добавляет тренировки и взвешивания, которых здесь нет. true, если такие нашлись. */
  #merge({ log, weights = [] }) {
    const known = new Set(this.state.log.map(x => x.id)), added = log.filter(x => !known.has(x.id) && x.id > this.state.erased);
    this.state.log = [...this.state.log, ...added].sort((a, b) => a.id - b.id);
    const { weights: mine, erased } = this.state, days = new Set(mine.map(([day]) => day)), extra = weights.filter(([day]) => !days.has(day) && day >= Math.floor(erased / 864e5));
    this.state.weights = [...mine, ...extra].sort((a, b) => a[0] - b[0]);
    return added.length + extra.length > 0;
  }

  /** Новая версия. Доли миллисекунды случайные, чтобы версии двух устройств не совпали. */
  #touch() { this.#rev = Math.max(Date.now(), Math.floor(this.#rev) + 1) + Math.random(); }

  #saveLocal() {
    try {
      this.local?.setItem(this.key, JSON.stringify({ rev: this.#rev, synced: this.#synced, erased: this.#erased, orphans: this.#orphans, state: this.state }));
    } catch (error) { console.warn(error); }
  }

  #setStatus(status) {
    this.status = status;
    this.onStatus(status);
  }
}
