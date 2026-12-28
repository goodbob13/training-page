// Дневник человека. Лежит на телефоне (localStorage) и в облаке Telegram (CloudStorage).
// Облако привязано к паре «этот человек и этот бот», своего сервера у приложения нет.
import { hash } from './domain.js';

const VERSION = 1;
const PART_BYTES = 4000;   // Telegram разрешает 4096 символов на запись
const MAX_PARTS = 230;     // список частей тоже должен уместиться в одну запись
const META = 'meta';
const PUSH_DELAY = 1200;
const CLOUD_TIMEOUT = 6000;

export const emptyState = () => ({
  v: VERSION,
  user: null,       // {sex, birth, since, weight, step}
  wishes: { sport: 'pl', focus: null, days: null }, // home: {goal, gear} для домашних программ
  maxes: {},        // {движение: {value, source, outcome, streak}}
  history: {},      // {движение: [[время, значение], …]}
  cycle: null,      // {id, program, week, day, start, started, resumed, base, events}: events нужны, чтобы исправлять прошедшие дни
  finished: null,   // последний законченный цикл, пока не начат новый
  lastProgram: null,
  log: [],          // законченные тренировки, старые первыми
  prefs: { festive: true, explain: false }, // explain: план словами и с картинками, для начинающих
  erased: 0,        // когда дневник удалили: более старые тренировки с других устройств не возвращаем
  food: null,       // личная норма питания {height, activity, goal, careful}; null: выключена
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

// ---------- Хранилище ----------
export class Store {
  state = emptyState();
  status = 'local';     // local: только телефон, saving, saved, error: облако не ответило
  onStatus = () => {};  // экран следит за сохранением
  onReplace = () => {}; // с другого устройства пришёл более новый дневник

  #rev = 0;             // время последнего изменения
  #synced = 0;          // какая версия точно лежит в облаке
  #parts = [];          // части этой версии
  #timer = 0;
  #busy = null;
  #swept = false;
  #erased = false;      // дневник стёрли, а облако об этом ещё не знает: не подмешивать его копию

  /** owner отделяет дневники разных аккаунтов Telegram на одном телефоне. */
  constructor({ local, cloud = null, owner = '' }) {
    this.local = local;
    this.cloud = cloud;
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
      }
    } catch { /* повреждённую запись заменит облако или чистый дневник */ }
    await this.pull();
  }

  /** Сохраняет сразу на телефон, а в облако с небольшой задержкой, чтобы не слать каждое нажатие. */
  save() {
    this.#rev = Math.max(Date.now(), this.#rev + 1);
    this.#saveLocal();
    if (!this.cloud) return;
    this.#setStatus('saving');
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => this.push(), PUSH_DELAY);
  }

  /** Отправляет несохранённое немедленно: приложение сворачивают. */
  flush() {
    if (this.cloud && this.#rev > this.#synced) { clearTimeout(this.#timer); return this.push(); }
  }

  /** Стирает всё. true, если и в облаке ничего не осталось. Иначе облако дочистим, когда оно ответит. */
  async erase() {
    this.state = { ...emptyState(), erased: Date.now() };
    this.#erased = true;
    this.save();
    await this.flush();
    return !this.#erased || !this.cloud;
  }

  /** Забирает из облака дневник, если он новее. */
  async pull() {
    if (!this.cloud) return;
    try {
      const meta = await this.#readMeta();
      if (this.#outdated(meta)) {
        await this.#adopt(meta);
      } else if (meta) {
        this.#parts = meta.parts.flat();
        if (meta.rev === this.#rev && !this.#erased) this.#synced = meta.rev;
      } else {
        this.#synced = 0; // облако пустое: зальём дневник с телефона заново
      }
      if (this.#rev > this.#synced) return await this.push();
      this.#setStatus('saved');
    } catch (error) {
      console.warn(error);
      this.#setStatus('error');
    }
  }

  /** Пишет новые части, затем список частей, и только потом убирает старые: обрыв связи ничего не портит. */
  push() {
    this.#busy = (this.#busy ?? Promise.resolve()).then(() => this.#push()).catch(error => {
      console.warn(error);
      this.#setStatus('error');
    });
    return this.#busy;
  }

  async #push() {
    if (!this.cloud || this.#rev <= this.#synced) return;
    const meta = await this.#readMeta();
    if (this.#outdated(meta)) {
      await this.#adopt(meta);
      return this.#setStatus('saved');
    }
    if (meta && meta.rev !== this.#synced && !this.#erased) { // пока мы писали здесь, дневник изменили на другом устройстве
      const theirs = await this.#read(meta);
      if (theirs.erased > this.state.erased) { // там всё удалили: удаление главнее старых записей
        await this.#adopt(meta);
        return this.#setStatus('saved');
      }
      this.#merge(theirs.log);
    }
    const rev = this.#rev;
    let parts = pack(this.state).map(split);
    while (parts.flat().length > MAX_PARTS && this.state.log.length) { // облако почти полно: забываем самое старое
      this.state.log = this.state.log.slice(20);
      parts = pack(this.state).map(split);
    }
    const keys = parts.map(texts => texts.map(partKey));
    const before = new Set(this.#parts), now = new Set(keys.flat());
    await Promise.all(parts.flat().filter(t => !before.has(partKey(t))).map(t => this.cloud.set(partKey(t), t)));
    await this.cloud.set(META, JSON.stringify({ v: VERSION, rev, parts: keys }));
    this.#parts = [...now];
    this.#synced = rev;
    this.#erased = false;
    this.#saveLocal();
    await this.#sweep(before, now);
    this.#setStatus(this.#rev > rev ? 'saving' : 'saved');
  }

  /** Облако главнее, если оно новее или это устройство с ним ещё не встречалось. */
  #outdated(meta) {
    return !!meta && !this.#erased && meta.rev !== this.#synced && (meta.rev > this.#rev || !this.#synced);
  }

  async #adopt(meta) {
    const mine = this.#rev > this.#synced ? this.state.log : [];
    this.state = await this.#read(meta);
    this.#merge(mine);
    this.#rev = meta.rev;
    this.#synced = meta.rev;
    this.#saveLocal();
    this.onReplace();
  }

  async #sweep(before, now) {
    const stored = this.#swept ? [...before] : (await this.cloud.keys()).filter(k => k.startsWith('p_'));
    await this.cloud.remove(stored.filter(k => !now.has(k)));
    this.#swept = true;
  }

  async #readMeta() {
    const { [META]: text } = await this.cloud.get([META]);
    return text ? JSON.parse(text) : null;
  }

  async #read(meta) {
    if (meta.v !== VERSION) throw new Error('Дневник сохранён более новой версией приложения');
    this.#parts = meta.parts.flat();
    const stored = await this.cloud.get([...new Set(this.#parts)]);
    const texts = meta.parts.map(keys => keys.map(key => {
      if (partKey(stored[key] ?? '') !== key) throw new Error('В облаке не хватает части дневника');
      return stored[key];
    }).join(''));
    return unpack(texts);
  }

  /** Тренировки с двух устройств складываем, остальное берём из более новой версии. */
  #merge(log) {
    const known = new Set(this.state.log.map(x => x.id));
    this.state.log = [...this.state.log, ...log.filter(x => !known.has(x.id) && x.id > this.state.erased)].sort((a, b) => a.id - b.id);
  }

  #saveLocal() {
    try {
      this.local?.setItem(this.key, JSON.stringify({ rev: this.#rev, synced: this.#synced, erased: this.#erased, state: this.state }));
    } catch (error) { console.warn(error); }
  }

  #setStatus(status) {
    this.status = status;
    this.onStatus(status);
  }
}
