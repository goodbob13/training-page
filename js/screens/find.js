// Поиск на экране «Программы»: строка, что понято из запроса, найденное и подсказки. Сам поиск в js/finder.js.
import { exercises, people } from '../base.js';
import { SPORTS } from '../catalog.js';
import { Finder } from '../finder.js';
import { GEAR, GEAR_NAMES } from '../home.js';
import { LEVEL, LEVEL_SHORT, SPORT, button, days, esc, picture, programCard } from '../ui.js';
import { personButton } from './base.js';

const SHOWN = 12;
const MANY = 6; // если нашлось больше, предлагаем уточнить
const EXAMPLES = [
  ['Чего хочешь', ['Набрать массу', 'Похудеть', 'Стать сильнее', 'Пробить застой']],
  ['Что тренировать', ['Грудь', 'Спина и плечи', 'Ягодицы', 'Бицепс', 'Жим лёжа']],
  ['Чей подход', ['Сарычев', 'Арнольд', 'Крис Бамстед', 'Головинский', 'Вендлер']],
  ['Можно всё сразу', ['Новичку 3 дня в неделю', 'Дома с гантелями и турником', 'Жим лёжа, продвинутый, 4 дня', 'Масса, по 40 минут', 'Кроссфит без бега']],
];
const LEVEL_WORDS = { beginner: 'новичку', intermediate: 'средний уровень', advanced: 'продвинутый' };

// Что ищут сейчас. Живёт, пока открыто приложение
const view = { open: false, query: '', all: false };
let finder = null, loading = null, failed = false;

export const finding = () => view.open;
export function closeFind() { Object.assign(view, { open: false, query: '', all: false }); }

/** Поиску нужны все направления, люди и упражнения. Начинаем загружать заранее, чтобы к первому слову всё было на месте. */
export function prepareFind(app) {
  if (finder) return Promise.resolve();
  failed = false;
  const { catalog } = app.coach;
  return loading ??= Promise.all([people.load(), exercises.load(), ...SPORTS.map(x => catalog.load(x))])
    .then(() => { finder = new Finder(Object.fromEntries(SPORTS.map(x => [x, catalog.sport(x)])), people.items, exercises.items); })
    .catch(error => { console.warn(error); failed = true; })
    .finally(() => { loading = null; });
}

export const findBox = () => `<div class="find"><input id="find" type="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Поиск программ"
  placeholder="Найти программу" value="${esc(view.query)}">${button('findClear', '', clearText(), { cls: view.open ? '' : 'gone' })}</div>`;
const clearText = () => view.query ? 'Стереть' : 'Закрыть';

// ---------- Ответ ----------
const words = list => `<div class="row">${list.map(x => button('say', x, x)).join('')}</div>`;
const examples = () => EXAMPLES.map(([title, list]) => `<div class="facet"><h3>${title}</h3>${words(list)}</div>`).join('');

export function findResults({ app, params }) {
  if (!view.open) return '';
  if (!view.query.trim()) return `<div class="hero">${picture('robot', 'guest')}<p>Пиши как удобно: цель, мышцы, тренер, спортсмен, сколько дней и какой опыт. Ошибки не помешают.</p></div>${examples()}`;
  if (!finder) return failed ? `<p class="note">Не все программы загрузились. Проверь связь.</p><div>${button('findRetry', '', 'Попробовать ещё раз')}</div>` : '<p role="status"><i class="mini" aria-hidden="true"></i> Загружаю программы…</p>';
  const { coach } = app, { user, wishes } = coach.state;
  const found = finder.search(view.query, { level: user && coach.level, athlete: user && coach.athlete, sport: params.sport, gear: wishes.home?.gear });
  const { wants, full, near } = found, shown = view.all ? full : full.slice(0, SHOWN), hidden = full.length - shown.length;
  if (!wants.length && !full.length) return nothing(found);
  const title = full.length ? `Нашлось: ${full.length}` : near.length ? 'Точно такой нет' : 'Ничего не нашлось';
  return `${understood(found)}<div class="found"><h2 role="status">${title}</h2>${remarks(found)}${who(found)}${full.length > MANY ? narrow(found) : ''}
    ${full.length ? `<div class="pick">${shown.map(card).join('')}</div>` : ''}${hidden ? `<div>${button('findAll', '', `Показать ещё ${hidden}`)}</div>` : ''}
    ${near.length ? `<h3>${full.length ? 'Почти подходит' : 'Ближе всего'}</h3><div class="pick">${near.map(card).join('')}</div>` : ''}
    ${full.length || near.length ? '' : `${technique(wants)}<p>Попробуй убрать одно из условий или спроси иначе.</p>${examples()}`}</div>`;
}

const nothing = ({ unknown }) => `<div class="found"><h2 role="status">${unknown.length ? 'Ничего не нашлось' : 'Уточни запрос'}</h2>
  <p>${unknown.length ? `Не знаю, что значит ${quoted(unknown)}. Попробуй другое слово, например такое:` : 'Скажи, что для тебя важно. Например:'}</p>${examples()}</div>`;
const quoted = list => list.map(x => `«${esc(x)}»`).join(', ');
const labelOf = x => x.against ? `Без: ${x.label.toLowerCase()}` : x.label;

/** Как понят запрос. Нажатие убирает условие. */
const understood = ({ wants }) => `<div class="facet"><h3>Ищу</h3><div class="row wants" role="group" aria-label="Условия поиска, нажми, чтобы убрать">${
  wants.map((x, i) => `<button type="button" data-do="omit" data-v="${i}" aria-label="Убрать условие: ${esc(labelOf(x))}">${esc(labelOf(x))}<i aria-hidden="true"></i></button>`).join('')}</div></div>`;

function remarks({ unknown, absent, notes, full }) {
  const list = [...absent.map(x => `${x.label}: программы по этому подходу у нас пока нет.`), unknown.length && `Не понял ${unknown.length > 1 ? 'слова' : 'слово'} ${unknown.map(x => `«${x}»`).join(', ')}, искал без ${unknown.length > 1 ? 'них' : 'него'}.`, ...(full.length ? notes : [])].filter(Boolean);
  return list.map(x => `<p>${esc(x)}</p>`).join('');
}

/** О ком речь. У спортсмена своей программы обычно нет, зато есть программа его тренера. */
function who({ wants, people: ids, full }) {
  if (!ids.length) return '';
  const asked = wants.filter(x => x.kind === 'person' && x.person.id), byCoach = asked.every(x => !x.person.refs.length);
  const text = !full.length ? '' : byCoach ? `Программ${full.length > 1 ? 'ы составлены' : 'а составлена'} по подходу ${asked.length > 1 ? 'тренеров этих спортсменов' : 'тренера этого спортсмена'}.` : '';
  return `<div class="cards">${ids.slice(0, 4).map(id => personButton(people.get(id))).join('')}</div>${text ? `<p>${text}</p>` : ''}`;
}

/** Упражнение есть в базе, но ни в одной программе. */
const technique = wants => wants.filter(x => x.card).slice(0, 2).map(x => `<div>${button('exercise', x.card, `Как делать: ${esc(x.card.toLowerCase())}`)}</div>`).join('');

/** Чем сузить длинный список. Предлагаем только то, под что программы есть. */
function narrow({ wants, full }) {
  const has = kind => wants.some(x => x.kind === kind), add = [];
  const kinds = field => [...new Set(full.map(x => field(x.p)))];
  if (wants.some(x => x.key === 'hm') && !has('gear')) add.push(...GEAR.map(x => [GEAR_NAMES[x], GEAR_NAMES[x]]));
  const levels = kinds(p => p.level), counts = kinds(p => p.dpw).sort();
  if (!has('level') && levels.length > 1) add.push(...Object.keys(LEVEL).filter(x => levels.includes(x)).map(x => [LEVEL_SHORT[x], LEVEL_WORDS[x]]));
  if (!has('days') && counts.length > 1) add.push(...counts.map(n => [days(n), days(n).replace('\u00a0', ' ')]));
  return add.length ? `<div class="facet"><h3>Уточнить</h3><div class="chips" data-keep="narrow">${add.map(([name, text]) => button('add', text, name)).join('')}</div></div>` : '';
}

function card({ p, authors, missing }) {
  const author = authors[0] && !p.title.includes(authors[0].name) ? authors[0].name : '';
  const lost = missing.length ? `<small class="lost">Не совпало: ${missing.map(x => esc(x.against ? `без «${x.label.toLowerCase()}»` : x.kind === 'person' ? x.label : x.label[0].toLowerCase() + x.label.slice(1))).join(', ')}</small>` : '';
  return programCard('program', p, author, `<small>${SPORT[p.sport][0]}, ${LEVEL_SHORT[p.level]} уровень</small>${lost}`);
}

// ---------- События ----------
/** Меняет всё, кроме самой строки: клавиатура и курсор остаются на месте. */
function refresh(context) {
  const box = document.querySelector('.find button');
  box.textContent = clearText();
  box.classList.toggle('gone', !view.open);
  for (const x of document.querySelectorAll('[data-browse]')) x.hidden = view.open;
  document.getElementById('hits').innerHTML = findResults(context);
}

async function show(context, query) {
  Object.assign(view, { open: true, query, all: false });
  const field = document.getElementById('find');
  if (field.value !== query) field.value = query;
  refresh(context);
  if (finder) return;
  await prepareFind(context.app);
  if (view.open && document.getElementById('find')) refresh(context);
}

const say = (context, query) => { scrollTo(0, 0); return show(context, query); };

export const findOn = {
  focus: (context, field) => { if (field.id === 'find' && !view.open) return show(context, view.query); },
  input: (context, field) => { if (field.id === 'find') return show(context, field.value); },
};

export const findActions = {
  say,
  add: (context, text) => say(context, `${view.query.trim()} ${text}`),
  omit(context, i) {
    const { wants, chunks } = finder.search(view.query), used = new Set(wants[+i]?.tokens.map(x => x.at));
    return say(context, chunks.filter(x => !used.has(x.at)).map(x => x.text).join(' '));
  },
  findAll: context => { view.all = true; refresh(context); },
  findRetry: context => show(context, view.query),
  findClear(context) {
    const erased = !!view.query;
    closeFind();
    if (!erased) return refresh(context);
    const done = show(context, '');
    document.getElementById('find').focus();
    return done;
  },
};
