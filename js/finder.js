// Умный поиск программ. Запрос живыми словами превращается в условия («Грудь», «3 дня в неделю», «Кирилл Сарычев»),
// а каждая программа получает по ним оценку. Экрана здесь нет, он в js/screens/find.js.
import { authorsOf, contents } from './catalog.js';
import { CHILD, FIRST_CHOICE, LEVELS, allowed } from './domain.js';
import { ABSENT, METHODS, NOISE, TERMS } from './lexicon.js';
import { SMALL, switchLayout, words } from './search.js';
import { CLOSE, alike, sameWord, sound } from './speech.js';
import { plural } from './ui.js';

const FITS = 0.65;     // условие выполнено
const NEAR = 0.45;     // программа ещё похожа на запрос, хотя подошла не всем
const LONGEST = 5;     // слов в одном выражении
const MOST_WORDS = 24; // дальше запрос не читаем
// Что важнее, когда всему сразу программа не отвечает
const WEIGHT = { person: 3, lift: 2.2, sport: 2, muscle: 2, gear: 2, goal: 1.8, method: 1.6, exercise: 1.6, level: 1.4, split: 1.3, days: 1.2, who: 1, time: 1, minutes: 1, weeks: 0.8, text: 0.8 };
const MAJOR = 1.6;
// При равной похожести: «жим лёжа» это движение троеборья, а не одно из упражнений базы
const PRIOR = { person: 0.005, exercise: 0.02, absent: 0.03 };
const EITHER = new Set(['sport', 'level', 'person', 'who']); // «Арнольд или Сарычев»: хватит одного

// ---------- О программах ----------
const MUSCLES = {
  chest: { vol: ['Грудь'], focus: ['chest', 'chestarms'], named: /груд/i, lift: 'bench' },
  back: { vol: ['Спина'], focus: ['back', 'vshape'], named: /спин/i, lift: 'deadlift' },
  shoulders: { vol: ['Боковая дельта', 'Задняя дельта', 'Передняя дельта'], focus: ['shoulders', 'vshape'], named: /плеч|дельт/i },
  arms: { vol: ['Бицепс', 'Трицепс'], focus: ['arms', 'chestarms'], named: /рук(?!ой)|бицепс(?! бедра)/i },
  biceps: { vol: ['Бицепс'], focus: ['arms', 'chestarms'], named: /рук(?!ой)|бицепс(?! бедра)/i },
  triceps: { vol: ['Трицепс'], focus: ['arms', 'chestarms'], named: /рук(?!ой)|трицепс/i, lift: 'bench' },
  legs: { vol: ['Квадрицепс', 'Бицепс бедра'], focus: ['legs'], named: /упор на ноги/i, lift: 'squat' },
  quads: { vol: ['Квадрицепс'], focus: ['legs'], named: /квадрицепс/i, lift: 'squat' },
  hams: { vol: ['Бицепс бедра'], focus: ['legs'], named: /бицепс бедра/i, lift: 'deadlift' },
  glutes: { vol: ['Ягодицы'], focus: ['glutes'], named: /ягодиц/i, lift: 'squat' },
  calves: { vol: ['Икры'], focus: ['legs'], named: /икры/i },
  abs: { vol: ['Пресс'], focus: [], named: /пресс/i, rare: true }, // упора на пресс нет нигде: берём, где его больше всего
  traps: { vol: ['Трапеции'], focus: [], named: /трапец/i, rare: true },
};
const LIFTS = { squat: /присед/i, bench: /жим (штанги )?лёжа|жим штанги на наклонной|жим с (бруска|упоров|остановкой)/i, deadlift: /становая|^тяга (с паузой|до колена|на скорость|из ямы|с плинтов)/i };
const TITLED = { squat: /присед/i, bench: /жим(?! ног)/i, deadlift: /станов/i };
const SPLITS = { full: /всё тело|весь верх/i, halves: /верх и низ/i, ppl: /тяни, толкай|жим и тяга/i, one: /группа в день|по группам/i, split: /сплит|группа в день|грудь\+спина/i };
const HOME_GEAR = { bar: 'pullup', dips: 'dip' };

const GOALS = {
  mass: d => d.sport === 'bb' ? (/масс|рост/i.test(d.main) ? 1 : 0.96) : d.sport === 'up' ? (d.p.focus === 'strength' ? 0.6 : 0.9) : d.p.focus === 'body' ? 0.9 : d.sport === 'hm' ? (d.p.focus === 'strength' ? 0.7 : 0.4) : 0,
  strength: d => d.sport === 'pl' ? (d.p.focus === 'general' ? 1 : 0.9) : d.p.focus === 'strength' ? 0.95 : /сил[аыуе](\W|$)|рабочих весов/i.test(d.main) ? 0.75 : 0,
  relief: d => ['fatloss', 'relief'].includes(d.p.focus) || /сушк|дефицит/i.test(d.main) ? 1 : /лишним весом/i.test(d.main) ? 0.75 : d.sport === 'cf' ? 0.5 : 0,
  endurance: d => ['engine', 'endurance'].includes(d.p.focus) ? 1 : /выносливост|работоспособност/i.test(d.main) ? 0.8 : d.sport === 'cf' ? 0.6 : 0,
  run: d => d.p.traits.includes('run') ? 1 : ['engine', 'endurance'].includes(d.p.focus) ? 0.7 : 0,
  race: d => /hyrox/i.test(d.main) ? 1 : d.p.focus === 'engine' ? 0.6 : 0,
  technique: d => /техник|освоить|научиться/i.test(d.main) ? 1 : d.p.level === 'beginner' ? 0.5 : 0,
  compete: d => d.p.focus === 'competition' ? 1 : /соревн|hyrox/i.test(d.main + d.more) ? 0.85 : d.sport === 'pl' && d.p.level === 'advanced' ? 0.7 : 0,
  health: d => d.sport === 'cf' && ['general', 'base'].includes(d.p.focus) && !hard(d) ? 0.95 : d.p.key === 'bb_beg_fullbody' ? 0.95 : d.sport === 'hm' || d.p.focus === 'body' ? 0.8 : d.p.level === 'beginner' && d.p.focus === 'general' && d.sport !== 'pl' ? 0.7 : 0,
  gentle: d => /сустав|перерыва|без перегруз|подвижность/i.test(d.main) ? 1 : d.p.traits.includes('gentle') ? 0.8 : 0,
  plateau: d => /застой|упёрся|отстаёт|отстающ|перестал|не работает/i.test(d.main) ? 1 : 0,
  vshape: d => d.p.focus === 'vshape' ? 1 : d.p.focus === 'shoulders' ? 0.8 : d.p.focus === 'back' ? 0.75 : 0,
  gymnastics: d => d.p.focus === 'gymnastics' ? 1 : d.p.traits.includes('gymnastics') ? 0.75 : d.sport === 'hm' && d.p.gear.some(x => HOME_GEAR[x]) ? 0.7 : 0,
  total: d => d.sport !== 'pl' ? 0 : d.p.focus === 'general' ? 1 : 0.5,
};
const NOTES = {
  gentle: 'Если что-то болит, сначала покажись врачу: программа лечение не заменит.',
  women: 'Программы подходят и женщинам, и мужчинам: веса считаются от твоих результатов.',
  abs: 'Отдельной программы на пресс нет. Здесь его тренируют больше всего.',
  traps: 'Отдельной программы на трапеции нет. Здесь их тренируют больше всего.',
};
const hard = d => d.p.traits.includes('failure') || d.p.traits.includes('hard');
const middle = p => (p.minutes[0] + p.minutes.at(-1)) / 2;

/** Чем условие проверяет программу: оценка от 0 до 1. all: все программы, нужны для сравнения объёма. */
const TESTS = {
  sport: (d, key) => +(key === 'gym' ? d.sport !== 'hm' : d.sport === key),
  level: (d, key) => {
    const gap = Math.abs(LEVELS.indexOf(key) - LEVELS.indexOf(d.p.level));
    return !gap ? 1 : gap === 1 ? 0.35 : 0;
  },
  goal: (d, key) => GOALS[key](d),
  muscle: (d, key, all) => {
    const m = MUSCLES[key], own = d.p.vol.filter(([name]) => m.vol.includes(name));
    if (m.focus.includes(d.p.focus) || own.some(x => x[2])) return 1;
    if (m.named.test(d.p.title)) return 0.85;
    if (m.lift && d.sport === 'pl') return d.p.focus === m.lift ? 0.5 : 0.1;
    const share = volume(own) / Math.max(...all.map(x => volume(x.p.vol.filter(([name]) => m.vol.includes(name)))), 1);
    return m.rare ? (share >= 0.65 ? 0.6 + 0.4 * share : 0.4 * share) : 0.4 * share;
  },
  lift: (d, key) => d.sport === 'hm' ? 0.2 : d.sport === 'pl' ? (d.p.focus === key ? 1 : d.p.focus === 'general' ? 0.6 : 0.2)
    : TITLED[key].test(d.p.title + d.p.goal) ? 0.8 : [...d.moves.keys()].some(name => LIFTS[key].test(name)) ? 0.4 : 0,
  split: (d, key) => SPLITS[key].test(`${d.p.kind} ${d.p.title}`) || (key === 'full' && /всего тела/i.test(d.p.about)) || (key === 'halves' && d.sport === 'hm' && /верх и низ/i.test(d.p.about)) ? 1 : 0,
  who: (d, key) => key === 'men' ? 1 : key === 'women' ? (d.p.focus === 'glutes' ? 1 : 0.7)
    : d.p.traits.includes('masters') ? +(key === 'older') : key === 'teen' ? 1 : hard(d) || (key === 'child' && d.p.level === 'advanced') ? 0.2 : key === 'older' && d.p.dpw > 4 ? 0.5 : 0.7,
  time: d => middle(d.p) <= 45 && d.p.minutes.at(-1) <= 55 ? 1 - Math.max(0, d.p.dpw - 3) * 0.05 : 0.3,
  gear: (d, key, all, { gear }) => {
    if (key === 'barbell') return /штанга/i.test(d.p.title) ? 1 : d.gear.some(x => x.includes('штанга')) ? 0.7 : 0;
    if (d.sport === 'hm') return +(gear.length === d.p.gear.length && gear.every(x => d.p.gear.includes(x)));
    return HOME_GEAR[key] && d.p.maxes.includes(HOME_GEAR[key]) ? 0.8 : 0.1;
  },
  days: (d, key, all, { range: [low, high] }) => between(d.p.dpw, low, high, [0.4, 0.1]),
  weeks: (d, key, all, { range: [low, high] }) => between(d.p.weekCount, low, high, [0.7, 0.5]),
  minutes: (d, key, all, { range: [low, high] }) => { const time = middle(d.p); return time < low ? (time > low * 0.7 ? 0.6 : 0.2) : time > high ? (time < high * 1.2 ? 0.55 : 0.1) : 1; },
  method: (d, key, all, { find }) => find.test(d.p.title) ? 1 : find.test(d.main) ? 0.95 : key === 'До отказа' && d.p.traits.includes('failure') ? 0.9 : find.test(d.more) || find.test(d.complexes) ? 0.8 : find.test(d.coach) ? 0.75 : 0,
  person: (d, key, all, { person }) => {
    const own = person.refs.length > 0, by = d.authors.map(c => `${d.sport}:${c.id}`);
    return by.some(x => person.refs.includes(x)) ? 1 : by.some(x => person.near.includes(x)) ? (own ? 0.5 : 0.95) : 0;
  },
  exercise: (d, key, all, { family }) => {
    let sets = 0;
    for (const [name, n] of d.moves) if (family.plan.has(name)) sets += n;
    if (family.says(d.p.title + ' ' + d.p.goal)) return 1;
    if (sets) return 0.7 + 0.25 * Math.min(1, sets / d.p.weekCount / 12);
    return family.inside(d.complexes) ? 0.7 : 0;
  },
  text: (d, key, all, { word }) => d.says(word),
};
const volume = list => list.reduce((sum, x) => sum + x[1], 0);
const between = (value, low, high, [near, far]) => value >= low && value <= high ? 1 : Math.min(Math.abs(value - low), Math.abs(value - high)) === 1 ? near : far;
/** Чего человек не хочет: «без становой», «без отказа». */
const AGAINST = {
  lift: (d, key) => ![...d.moves.keys()].some(name => LIFTS[key].test(name)),
  muscle: (d, key) => key === 'legs' ? d.sport === 'up' : TESTS.muscle(d, key, [d]) < FITS,
  // Чем меньше штанги, тем ближе к просьбе
  gear: (d, key) => key === 'barbell' ? 1 - 2 * d.shareOf('штанга') : d.sport === 'hm' ? !d.p.gear.includes(key) : true,
  goal: (d, key) => key === 'run' ? !/бег(а|у|ом)?(\s|$|,)/i.test(d.complexes) && !d.p.traits.includes('run') : GOALS[key](d) < FITS,
  method: (d, key, all, want) => TESTS.method(d, key, all, want) === 0,
  exercise: (d, key, all, { family }) => ![...d.moves.keys()].some(name => family.plan.has(name)),
};

/** Программа и всё, по чему её можно найти. Тяжёлое считаем, только когда понадобилось. */
class Doc {
  #inside; #texts; #authors;

  constructor(p, data, gearOf) { Object.assign(this, { p, data, gearOf, sport: p.sport }); }

  get authors() { return this.#authors ??= authorsOf(this.data, this.p); }

  get main() { return this.#text.main; }
  get more() { return this.#text.more; }
  get coach() { return this.#text.coach; }
  get #text() {
    const { p, data, authors } = this, cards = list => list.flat().join(' ');
    return this.#texts ??= { main: [p.title, p.goal, p.about, p.kind].join('. '), coach: cards(authors.flatMap(c => [c.who ?? '', ...c.cards])),
      more: `${cards(p.cards)} ${p.after} ${this.sport === 'hm' ? '' : [...new Set(Object.getPrototypeOf(p).weeks.flatMap(([phase, days]) => [phase, ...days.flatMap(([title, items]) => [title, ...items.map(x => x[9] ? data.tech[x[9] - 1] : '')])]))].join(' ')}` };
  }

  get #content() { return this.#inside ??= contents(this.data, this.p); }
  get moves() { return this.#content.moves; }
  get complexes() { return this.#content.complexes; }
  /** Снаряды, которые нужны упражнениям программы. */
  get gear() { return [...new Set([...this.moves.keys()].map(name => this.gearOf.get(name) ?? ''))]; }

  /** Какая доля подходов требует этого снаряда. */
  shareOf(gear) {
    let own = 0, sum = 0;
    for (const [name, sets] of this.moves) { sum += sets; if (this.gearOf.get(name)?.includes(gear)) own += sets; }
    return sum ? own / sum : 0;
  }

  /** Есть ли слово в текстах: чем заметнее место, тем выше оценка. */
  says(word) {
    this.vocabulary ??= [[this.p.title, 1], [this.main, 0.9], [this.more, 0.75], [this.coach, 0.7]].map(([text, weight]) => [new Set(words(text)), weight]);
    let best = 0;
    for (const [own, weight] of this.vocabulary) if (weight > best) for (const x of own) if (x === word || sameWord(x, word)) { best = weight; break; }
    return best;
  }
}

// ---------- Числа ----------
const upper = text => text[0].toUpperCase() + text.slice(1);
const COUNTS = new Map(Object.entries({ полтора: 1.5, полторы: 1.5, один: 1, одну: 1, одна: 1, два: 2, две: 2, двух: 2, дважды: 2, три: 3, трех: 3, трижды: 3, четыре: 4, четырех: 4, пять: 5, пяти: 5, шесть: 6, шести: 6, семь: 7, восемь: 8, десять: 10, двенадцать: 12, тридцать: 30, сорок: 40, пятьдесят: 50, шестьдесят: 60 }));
const UNITS = [['days', ['день', 'дня', 'дней', 'дневный', 'дневная', 'дневка', 'дневку', 'раз', 'раза', 'разовая', 'разовый', 'тренировки', 'тренировок', 'занятия', 'занятий', 'days', 'day', 'times']],
  ['weeks', ['недель', 'недели', 'неделя', 'недельный', 'недельная', 'weeks', 'week']], ['months', ['месяц', 'месяца', 'месяцев', 'months']],
  ['minutes', ['минут', 'минуты', 'минутная', 'мин', 'min', 'minutes']], ['hours', ['час', 'часа', 'часов', 'часовая']], ['years', ['лет', 'год', 'года', 'годов', 'летний', 'years']],
  ['skip', ['кг', 'килограмм', 'повторов', 'повторений', 'повторения', 'подходов', 'подхода', 'программы', 'программ', 'раза']]];
const JOINED = /^(одно|двух|трех|четырех|пяти|шести|семи|восьми|десяти|двенадцати)(дневк|дневн|недельн|разов|месячн)/;
const STEMS = { одно: 1, двух: 2, трех: 3, четырех: 4, пяти: 5, шести: 6, семи: 7, восьми: 8, десяти: 10, двенадцати: 12 };
const PERIODS = { дневк: 'days', дневн: 'days', разов: 'days', недельн: 'weeks', месячн: 'months' };
const FORMS = { days: ['день', 'дня', 'дней'], weeks: ['неделя', 'недели', 'недель'], minutes: ['минута', 'минуты', 'минут'] };

const numberOf = word => /^\d+$/.test(word) ? +word : /^\d+(х|x|й|ти|м|и)$/.test(word) ? parseInt(word, 10) : COUNTS.get(word);
function unitOf(word) {
  let best = CLOSE, unit = null;
  for (const [key, forms] of UNITS) for (const form of forms) {
    const score = word === form ? 1 : word.length > 3 ? alike(word, form) : 0;
    if (score > best) [best, unit] = [score, key];
  }
  return unit;
}

/** После этих слов годы значат возраст, а не стаж. */
const OWN_AGE = /(^| )(мне|ребенку|ребенок)$/;

/** Условие из числа с единицей. limit: «до», «от» или ничего. */
function measure(unit, low, high, limit, context) {
  const make = (kind, label, range) => ({ kind, key: label, label, range: limit === 'до' ? [0, range[1]] : limit === 'от' ? [range[0], Infinity] : range });
  // «3 дня», «3–4 дня», но «до 3 дней»
  const text = kind => { const [one, few, many] = FORMS[kind], last = limit ? `${high} ${high === 1 ? few : many}` : plural(high, one, few, many).replace('\u00a0', ' '); return `${limit ? `${upper(limit)} ` : ''}${low === high ? '' : `${low}–`}${last}`; };
  if (unit === 'days') return high <= 7 && Number.isInteger(low) ? make('days', `${text('days')} в неделю`, [low, high]) : null;
  if (unit === 'weeks') return make('weeks', text('weeks'), [low, high]);
  if (unit === 'months') return make('weeks', `${String(low === high ? low : `${low}–${high}`).replace('.', ',')} мес.`, [Math.floor(low * 4), Math.ceil(high * 4.5)]);
  if (unit === 'hours') [low, high] = [low * 60, high * 60];
  if (unit === 'minutes' || unit === 'hours') return make('minutes', text('minutes'), [low * 0.7, high * 1.12]);
  if (unit === 'years') {
    const stage = /стаж|опыт|занима|трениру|качаюсь|хожу/.test(context);
    const aged = key => ({ ...term('who', key), label: plural(low, 'год', 'года', 'лет') });
    if (OWN_AGE.test(context) && low < 18) return aged(low < CHILD ? 'child' : 'teen');
    if (limit === 'до' && low === CHILD && !stage) return term('who', 'child');
    if (low < 14 || stage) { const level = low < 1 ? 'beginner' : low < 5 ? 'intermediate' : 'advanced'; return term('level', low === 1 && limit === 'до' ? 'beginner' : level); }
    return low >= 40 ? aged('older') : low < 18 ? aged('teen') : { skip: true };
  }
  return { skip: true };
}

const term = (kind, key) => { const found = TERMS.find(x => x[0] === kind && x[1] === key); return { kind, key, label: found[2] }; };

// ---------- Сам поиск ----------
const AGAINST_WORDS = /^(без|кроме|не|никаких|исключить|убери|without|no)$/;
const plain = text => words(text).filter(x => !SMALL.has(x));

export class Finder {
  #seen = new Map(); // похожесть слов запроса на слова словаря

  /** sports: {bb: данные направления, …}, люди и упражнения из базы. */
  constructor(sports, people, exercises) {
    const gearOf = new Map(exercises.flatMap(x => x.plan.map(name => [name, x.gear])));
    this.sports = Object.keys(sports);
    this.docs = Object.values(sports).flatMap(data => data.programs.map(p => new Doc(p, data, gearOf)));
    this.exercises = exercises;
    this.entries = [];
    for (const [kind, key, label, say] of TERMS) for (const x of say.split('/')) this.#add(x, 1, { kind, key, label });
    for (const [label, say, find] of METHODS) for (const x of say.split('/')) this.#add(x, 0.99, { kind: 'method', key: label, label, find });
    this.#addPeople(sports, people);
    for (const x of exercises) if (x.group !== 'warmup') for (const [name, weight] of [[x.name, 1], ...x.aka.map(y => [y, 0.99]), ...x.plan.map(y => [y, 0.97])]) this.#add(name, weight, { kind: 'exercise', key: x.id, label: x.name });
    this.lexicon = [...new Set(this.entries.flatMap(x => x.words))];
    this.real = new Set([...exercises.flatMap(x => [x.name, ...x.aka]), ...this.docs.filter(d => d.sport !== 'hm').map(d => d.main)].flatMap(words));
    // Где искать выражение: по любому его слову и по всему, написанному слитно
    [this.byWord, this.byJoined] = [new Map(), new Map()];
    const put = (map, key, entry) => map.has(key) ? map.get(key).push(entry) : map.set(key, [entry]);
    for (const entry of this.entries) {
      for (const word of new Set(entry.words)) put(this.byWord, word, entry);
      if (entry.words.length < 4 && entry.joined.length > 5) put(this.byJoined, entry.joined, entry);
    }
  }

  #add(say, weight, want) {
    const own = plain(say);
    if (own.length && own.length <= LONGEST) this.entries.push({ words: own, joined: own.join(''), say, weight, want });
  }

  #addPeople(sports, people) {
    const byId = new Map(people.map(x => [x.id, x])), known = new Set();
    const add = (name, extra, want) => {
      const full = plain(name), last = full.at(-1);
      this.#add(name, 1, want);
      if (full.length > 2) this.#add(`${full[0]} ${last}`, 1, want);
      if (full.length > 1) { this.#add(last, 0.99, want); this.#add(full[0], 0.94, want); }
      for (const x of extra) this.#add(x, 0.97, want);
    };
    for (const x of people) {
      known.add(plain(x.name).at(-1));
      const near = x.ties.flatMap(id => byId.get(id).refs).filter(ref => !x.refs.includes(ref));
      add(x.name, x.aka, { kind: 'person', key: x.id, label: x.name, person: { id: x.id, refs: x.refs, near } });
      if (x.latin) add(x.latin, [], { kind: 'person', key: x.id, label: x.name, person: { id: x.id, refs: x.refs, near } });
    }
    // Ученики, о которых сказано только в описании тренера: «Фрэнк Зейн, Кай Грин»
    for (const [sport, data] of Object.entries(sports)) for (const c of data.coaches) {
      for (const [name] of (c.who ?? '').matchAll(/[А-ЯЁ][а-яё]+ [А-ЯЁ][а-яё-]+/g)) {
        const last = plain(name).at(-1);
        if (/^(Тренер|Мистер|Менс|Работал|Вёл|Готовил|Силовой|Семь|Сам|Автор)/.test(name) || [...known].some(x => sameWord(x, last))) continue;
        known.add(last);
        add(name, [], { kind: 'person', key: name, label: name, person: { id: null, refs: [], near: [`${sport}:${c.id}`] } });
      }
    }
    for (const name of ABSENT) if (![...known].some(x => sameWord(x, plain(name).at(-1)))) add(name, [], { kind: 'absent', key: name, label: name });
  }

  // ---------- Разбор запроса ----------
  #scores(word, typing, list = this.lexicon) {
    const key = `${word}${typing ? '…' : ''}${list === this.lexicon ? '' : ' '}`;
    let found = this.#seen.get(key);
    if (!found) {
      found = new Map();
      if (AGAINST_WORDS.test(word)) { if (list.includes(word)) found.set(word, 1); } else for (const x of list) { const score = alike(word, x, typing); if (score >= CLOSE) found.set(x, score); }
      if (this.#seen.size > 500) this.#seen.clear();
      this.#seen.set(key, found);
    }
    return found;
  }

  /** Слово ничего не уточняет, даже если в нём ошибка: «програма». */
  #isNoise(word) {
    if (NOISE.has(word)) return true;
    this.noise ??= new Map();
    if (!this.noise.has(word)) this.noise.set(word, [...NOISE].some(x => x.length > 4 && alike(word, x) >= 0.9));
    return this.noise.get(word);
  }

  /** Лучшие значения для нескольких слов подряд: {score, wants}. */
  #match(span, typing) {
    const scores = span.map((x, i) => this.#scores(x, typing && i === span.length - 1));
    const noise = span.length === 1 && this.#isNoise(span[0]), options = new Map();
    // Слово с наименьшим выбором решает, какие выражения вообще проверять
    if (scores.every(x => x.size)) for (const word of scores.reduce((a, b) => b.size < a.size ? b : a).keys()) {
      for (const entry of this.byWord.get(word)) if (entry.words.length === span.length && !options.has(entry)) options.set(entry, assign(entry.words, scores));
    }
    // Слитно и раздельно: «жимлежа», «под тягивания»
    if (span.length < 3 && !span.some(x => AGAINST_WORDS.test(x)) && span.join('').length > 5) {
      for (const [joined, score] of this.#scores(span.join(''), false, this.joined ??= [...this.byJoined.keys()])) {
        if (score > 0.84 && Math.abs(joined.length - span.join('').length) < 3) for (const entry of this.byJoined.get(joined)) if (entry.words.length !== span.length) options.set(entry, Math.max(options.get(entry) ?? 0, score - 0.04));
      }
    }
    let best = 0, found = [];
    for (const [entry, own] of options) {
      let score = own;
      if (!score || (noise && score < 1)) continue;
      const { kind } = entry.want, short = entry.joined.length < 6;
      if (score < (kind === 'person' && short ? 0.8 : kind === 'absent' ? (short ? 0.92 : 0.84) : CLOSE)) continue;
      score = score * entry.weight - (PRIOR[kind] ?? 0);
      if (score > best) best = score;
      found.push({ score, entry });
    }
    // Имя без фамилии подходит многим, поэтому у людей разброс больше
    found = found.filter(x => x.score >= best - (x.entry.want.kind === 'person' ? 0.07 : 0.012));
    // Слово написано верно и встречается в упражнениях или программах, значит, это не опечатка в другом: «выпады» и «выжать»
    if (!found.length || (span.length === 1 && best < 0.9 && this.real.has(span[0]))) return null;
    const first = found.reduce((a, b) => b.score > a.score ? b : a).entry.want;
    const wants = new Map(found.filter(x => x.entry.want.kind === first.kind).map(x => [x.entry.want.key, x.entry]));
    return { score: best, entries: [...wants.values()] };
  }

  /** Делит слова на выражения так, чтобы понять как можно больше. */
  #split(tokens, typing) {
    const best = [{ value: 0, parts: [] }];
    for (let end = 1; end <= tokens.length; end++) {
      best[end] = { ...best[end - 1], parts: [...best[end - 1].parts, { from: end - 1, to: end }] };
      for (let from = Math.max(0, end - LONGEST); from < end; from++) {
        const found = this.#match(tokens.slice(from, end).map(x => x.text), typing && end === tokens.length);
        if (!found) continue;
        const size = end - from, value = best[from].value + found.score * size + 0.12 * (size - 1);
        if (value > best[end].value) best[end] = { value, parts: [...best[from].parts, { from, to: end, ...found }] };
      }
    }
    return best.at(-1);
  }

  /** Числа с единицами. Возвращает условия и слова, которые остались. */
  #numbers(tokens, whole) {
    const wants = [], rest = [];
    for (let i = 0; i < tokens.length; i++) {
      const word = tokens[i].text, joined = JOINED.exec(word), scheme = /^(\d+)х(\d+)$/.exec(word), start = i, lead = [];
      const push = (want, from, to) => { if (want && !want.skip) wants.push({ ...want, tokens: [...lead, ...tokens.slice(from, to + 1)] }); rest.push(null); i = to; };
      if (scheme) { push({ kind: 'method', key: word, label: `${scheme[1]}×${scheme[2]}`, find: new RegExp(`(^|\\D)${scheme[1]}×${scheme[2]}(?!\\d)`) }, i, i); continue; }
      if (joined) { push(measure(PERIODS[joined[2]], STEMS[joined[1]], STEMS[joined[1]], '', whole), i, i); continue; }
      if (sameWord(word, 'полчаса')) { push(measure('minutes', 30, 30, '', whole), i, i); continue; }
      if (sameWord(word, 'полгода') || (word === 'до' && tokens[i + 1]?.text === 'года')) { push(term('level', 'beginner'), i, word === 'до' ? i + 1 : i); continue; }
      if (/^кажд/.test(word) && /^де?н/.test(tokens[i + 1]?.text ?? '')) { push({ kind: 'days', key: 'daily', label: 'Каждый день', range: [6, 7] }, i, i + 1); continue; }
      if (word === 'через' && tokens[i + 1]?.text === 'день') { push({ kind: 'days', key: 'other', label: 'Через день', range: [3, 3] }, i, i + 1); continue; }
      if (/^час(а|у|ик|овая|овые)?$/.test(word)) { push(measure('hours', 1, 1, '', whole), i, i); continue; }
      let low = numberOf(word);
      if (low === undefined) { rest.push(tokens[i]); continue; }
      // «3-4 раза», «3 или 4», «3х дневный»
      let at = i + 1, high = low;
      if (/^[хx]$/.test(tokens[at]?.text ?? '')) at++;
      const second = numberOf(tokens[/^(или|до)$/.test(tokens[at]?.text) ? at + 1 : at]?.text ?? '');
      if (second > low && second <= low * 3) { high = second; at += /^(или|до)$/.test(tokens[at].text) ? 2 : 1; }
      const unit = unitOf(tokens[at]?.text ?? ''), lately = n => tokens.slice(Math.max(0, i - n), i).map(x => x.text).join(' '), before = lately(2);
      const limit = high > low ? '' : /(^| )до$|макс|не (более|больше)$/.test(before) ? 'до' : /(^| )от$|минимум|не (менее|меньше)$/.test(before) ? 'от' : /(^| )(менее|меньше)$/.test(before) ? 'до' : /(^| )(более|больше)$/.test(before) ? 'от' : '';
      if (unit && /(^| )(менее|меньше|более|больше)$/.test(before) && !/^не |(^| )не /.test(before)) low = high += limit === 'до' ? -1 : 1; // «меньше 4» это до 3
      if (limit) for (let k = rest.length - 1; k >= 0 && rest[k] && /^(до|от|не|более|больше|менее|меньше|максимум|макс|минимум)$/.test(rest[k].text); k--) lead.push(...rest.splice(k, 1));
      if (!unit && low >= 40 && low < 90 && (/(^| )(за|после|старше)$/.test(before) || new RegExp(`${low}\\s*\\+`).test(whole))) { push({ ...term('who', 'older'), label: `После ${low} лет` }, start, i); continue; }
      if (unit) push(measure(unit, low, high, limit, OWN_AGE.test(before) ? before.split(' ').at(-1) : lately(3)), start, at);
      else if (tokens.length > 1 && low >= 2 && low <= 6 && i === tokens.length - 1) push(measure('days', low, high, limit, whole), start, at - 1); // «грудь 3»: единицу ещё не дописали
      else rest.push(tokens[i]);
    }
    return { wants, rest };
  }

  #read(chunks, typing) {
    const whole = chunks.map(x => x.text).join(' ').toLowerCase();
    const tokens = chunks.flatMap(({ text, at }) => words(lookalikes(text)).map(x => ({ text: x, at }))).slice(0, MOST_WORDS);
    // «5×5» и «5/3/1» это названия схем, а не числа
    const named = this.#split(tokens.filter(x => /\d/.test(x.text)), false);
    const scheme = tokens.length && named.parts.some(x => x.entries && x.score > 0.9), { wants, rest } = scheme ? { wants: [], rest: tokens } : this.#numbers(tokens, whole);
    const unknown = [];
    let value = wants.length, against = null, either = false;
    // Число разрывает фразу, поэтому слева и справа от него разбираем отдельно
    const pieces = rest.reduce((all, x) => { if (x) all.at(-1).push(x); else all.push([]); return all; }, [[]]);
    pieces.forEach((piece, i) => {
      const own = piece.filter(x => !SMALL.has(x.text) || x.text === 'не'), read = this.#split(own, typing && i === pieces.length - 1);
      value += read.value;
      for (const part of read.parts) {
        const used = own.slice(part.from, part.to);
        if (!part.entries) {
          const [{ text }] = used;
          if (AGAINST_WORDS.test(text)) against = used[0];
          else if (text === 'или') either = true;
          else if (!this.#isNoise(text)) unknown.push(...used);
          continue;
        }
        const { want } = part.entries[0], many = part.entries.length > 1;
        const made = part.entries.map(x => ({ ...x.want }));
        if (want.kind === 'exercise') made.splice(0, made.length, this.#family(part.entries[0].words, many ? upper(part.entries[0].say) : want.label));
        for (const x of made) wants.push({ ...x, tokens: against ? [against, ...used] : used, against: !!against, either, exact: part.score > 0.9 });
        [against, either] = [null, false];
      }
    });
    return { wants, unknown, value: value - unknown.length * 0.5 };
  }

  /** Все варианты движения: «подтягивания» это и с весом, и с резинкой. */
  #family(asked, label) {
    const has = name => { const own = words(name); return asked.every(x => own.some(y => x === y || sameWord(x, y))); };
    const exact = name => has(name) && plain(name).length === asked.length;
    const own = this.exercises.filter(x => has(x.name) || x.aka.some(exact)), names = own.flatMap(x => [x.name, ...x.aka]).map(plain);
    // В комплексах движение записано по-своему: «двойные», «бёрпи»
    const inside = text => { const list = [...new Set(words(text))]; return names.some(name => name.every(x => list.some(y => x === y || sameWord(x, y)))); };
    return { kind: 'exercise', key: label, label, card: own[0]?.name, family: { plan: new Set(own.flatMap(x => x.plan)), says: has, inside } };
  }

  /** Слова, которых нет в словаре, ищем среди упражнений и в текстах программ. */
  #loose(token) {
    const { text } = token;
    if (text.length < 3 || /^\d+$/.test(text)) return null;
    this.vocabulary ??= [...new Set(this.docs.filter(d => d.sport !== 'hm').flatMap(d => words([d.main, d.more, d.coach].join(' '))))].filter(x => x.length > 2 && !NOISE.has(x) && !SMALL.has(x));
    const family = this.#family([text], upper(text));
    if (text.length > 3 && family.family.plan.size) return { ...family, tokens: [token], exact: true };
    let best = 0, word = null;
    for (const x of this.vocabulary) { const score = alike(text, x); if (score > best) [best, word] = [score, x]; }
    return best >= (text.length > 5 ? 0.84 : 0.97) ? { kind: 'text', key: word, label: upper(best > 0.9 ? text : word), word, tokens: [token], exact: best > 0.97 } : null;
  }

  /** Что человек просит: {wants, unknown}. Слова в чужой раскладке («;bv kt;f») читаем заново. */
  understand(query) {
    const chunks = query.replace(/(\d)\s*[×xх*]\s*(?=\d)/gi, '$1х').trim().split(/\s+/).filter(Boolean).map((text, at) => ({ text, at })), typing = !/\s$/.test(query);
    let read = this.#read(chunks, typing);
    const swap = test => chunks.map(x => test(x) && !/\d/.test(x.text) ? { ...x, text: switchLayout(x.text) } : x);
    for (const test of [x => read.unknown.some(y => y.at === x.at) || !/[\p{L}\d]/u.test(x.text), () => true]) {
      if (!read.unknown.length && read.wants.length) break;
      const other = this.#read(swap(test), typing);
      if (other.wants.length && other.wants.every(x => x.exact !== false) && other.value > read.value + 0.3) read = other;
    }
    const loose = read.unknown.map(x => [x, this.#loose(x)]);
    const wants = [...read.wants, ...loose.map(x => x[1]).filter(Boolean)];
    return { wants: tidy(wants), unknown: loose.filter(x => !x[1]).map(x => x[0].text), chunks };
  }

  // ---------- Оценка ----------
  /** Домашних программ 288. Показываем те, что собраны под названные снаряды, иначе под отмеченные раньше или без снарядов. */
  #pool(wants, saved) {
    const same = (a, b) => a.length === b.length && a.every(x => b.includes(x)), home = wants.find(x => x.kind === 'gear' && !x.against && x.gear), people = wants.filter(x => x.kind === 'person').flatMap(x => x.person.refs.filter(ref => ref.startsWith('hm:')).map(ref => ref.slice(3)));
    const gear = home ? home.gear : saved ?? [];
    const simple = !home && wants.some(x => x.kind === 'exercise'); // упражнение может требовать своего снаряда
    return this.docs.filter(d => d.sport !== 'hm' || same(d.p.gear, gear) || (simple && d.p.gear.length < 2) || (!home && people.length && d.p.gear.length < 2 && d.authors.some(c => people.includes(c.id))));
  }

  /**
   * me: {level, athlete, sport, gear}, всё необязательно. Ответ: {wants, unknown, absent, notes, people, full, near},
   * где full подходит под все условия, а near под главные; у каждой записи {p, authors, missing}.
   */
  search(query, me = {}) {
    const { wants, unknown, chunks } = this.understand(query), absent = wants.filter(x => x.kind === 'absent'), real = wants.filter(x => x.kind !== 'absent');
    const groups = group(real), asked = new Set(real.map(x => x.kind)), firm = groups.filter(x => !x.soft), asks = plain(query);
    const atHome = asked.has('gear') || real.some(x => x.key === 'hm');
    const answer = { wants, unknown, chunks, absent, people: wants.filter(x => x.kind === 'person' && !x.against).map(x => x.person.id).filter(Boolean), notes: [...new Set(real.map(x => NOTES[x.key]).filter(Boolean))], full: [], near: [] };
    if (!groups.length && asks.length < 2) return answer;
    const pool = this.#pool(real, me.gear), rated = [];
    for (const d of pool) {
      let sum = 0, most = 0, major = false;
      const missing = [];
      for (const { wants: list, weight, soft } of groups) {
        const score = Math.max(...list.map(x => x.against ? +(AGAINST[x.kind] ?? ((...all) => TESTS[x.kind](...all) < FITS))(d, x.key, pool, x) : TESTS[x.kind](d, x.key, pool, x)));
        sum += score * weight;
        most += weight;
        if (score >= FITS) major ||= weight >= MAJOR;
        else if (!soft) missing.push(list);
      }
      const { p } = d, named = isNamed(p.title, asks), share = most ? sum / most : 0;
      if (named) missing.length = 0; // набрали само название
      else if (!groups.length) continue;
      let order = (named ? 2 : share) + (FIRST_CHOICE.has(p.key) ? 0.02 : 0) + (d.sport === me.sport ? 0.015 : 0);
      if (!asked.has('level') && me.level) order += p.level === me.level ? 0.07 : 0;
      if (me.athlete && !allowed(p, me.athlete, p.level)) order -= 0.15; // не по возрасту
      if (d.sport === 'hm' && !atHome) order -= 0.15; // про дом не спрашивали
      rated.push({ p, authors: d.authors, missing: missing.map(list => list[0]), share, order, major });
    }
    rated.sort((a, b) => b.order - a.order);
    answer.full = rated.filter(x => !x.missing.length);
    if (answer.full.length < 3) {
      const important = firm.some(x => x.weight >= MAJOR);
      answer.near = rated.filter(x => x.missing.length && x.share >= NEAR && (x.major || !important)).slice(0, 6);
    }
    return answer;
  }
}

/** Запрос это название программы или большая его часть. */
function isNamed(title, asked) {
  const own = plain(title);
  return asked.length > 1 && asked.length >= own.length * 0.6 && asked.every(x => own.some(y => x === y || (x.length > 2 && (sameWord(x, y) || sound(x) === sound(y)))));
}

/** Каждому слову выражения своё слово запроса, порядок не важен. Возвращает среднюю похожесть или 0. */
function assign(own, scores) {
  const free = new Set(scores.keys());
  let sum = 0;
  for (const word of own) {
    let best = 0, at = -1;
    for (const i of free) { const score = scores[i].get(word) ?? 0; if (score > best) [best, at] = [score, i]; }
    if (!best) return 0;
    free.delete(at);
    sum += best;
  }
  return sum / own.length;
}

/** Латинские буквы внутри русского слова: «cпина» с английской «c». */
const lookalikes = text => /[а-яё]/i.test(text) && /[a-z]/i.test(text) ? text.replace(/[aceopxykmtbh]/gi, x => ({ a: 'а', c: 'с', e: 'е', o: 'о', p: 'р', x: 'х', y: 'у', k: 'к', m: 'м', t: 'т', b: 'в', h: 'н' })[x.toLowerCase()]) : text;

/** Убирает повторы и лишнее, собирает снаряды вместе. */
function tidy(wants) {
  const seen = new Set();
  const place = x => Math.min(...(x.tokens ?? []).map(y => y.at));
  let list = wants.sort((a, b) => place(a) - place(b)).filter(x => { const key = `${x.kind} ${x.key} ${!!x.against}`; return !seen.has(key) && seen.add(key); });
  const has = (kind, key) => list.some(x => x.kind === kind && x.key === key && !x.against);
  // Присед, жим и тяга вместе это троеборье
  const lifts = list.filter(x => x.kind === 'lift' && !x.against);
  if (lifts.length === 3) list = [...list.filter(x => !lifts.includes(x)), { ...term('goal', 'total'), tokens: lifts.flatMap(x => x.tokens) }];
  const gear = list.filter(x => x.kind === 'gear' && !x.against && x.key !== 'barbell'), own = gear.map(x => x.key).filter(x => x !== 'none');
  for (const x of gear) x.gear = own;
  // «без ног» значит «только верх», «без зала» значит «дома»
  return list.map(x => x.against && x.kind === 'muscle' && x.key === 'legs' ? { ...term('sport', 'up'), tokens: x.tokens } : x.against && x.kind === 'sport' && x.key === 'gym' ? { ...term('sport', 'hm'), tokens: x.tokens } : x)
    .filter(x => !(x.kind === 'sport' && x.key === 'gym' && has('sport', 'hm')) && !(x.key === 'none' && own.length));
}

/** Условия одного вида, из которых хватит одного, проверяем вместе. soft: влияет только на порядок. */
function group(wants) {
  const result = [], of = kind => wants.some(x => x.kind === kind && !x.against), home = wants.some(x => x.key === 'hm') || wants.some(x => x.gear);
  const solid = of('muscle') || of('lift') || of('person'), others = wants.some(x => x.kind !== 'text');
  for (const x of wants) {
    const soft = (x.kind === 'goal' && solid && !x.against) || (x.kind === 'text' && others) || (x.kind === 'sport' && home && x.key !== 'hm') || x.key === 'men';
    const joined = EITHER.has(x.kind) || x.gear || x.either, same = joined && !x.against && result.find(y => y.kind === (x.gear ? 'gear' : x.kind) && !y.against && y.soft === soft);
    if (same) same.wants.push(x);
    else result.push({ kind: x.kind, against: x.against, soft, wants: [x], weight: WEIGHT[x.kind] * (soft ? 0.4 : 1) });
  }
  return result;
}
