// Каталог программ: загружает data/*.json и превращает короткие записи в понятные объекты.

import { grows } from './domain.js';
import { buildHome } from './home.js';
import { simple } from './words.js';

export const SPORTS = ['bb', 'up', 'pl', 'cf', 'hm'];
export const sportOf = key => key.slice(0, 2);

export class Catalog {
  #sports = {};
  #loading = {};

  /** Загружает направление один раз. Ошибку сети отдаёт наверх, повторный вызов попробует снова. */
  load(sport) {
    this.#loading[sport] ??= fetch(`data/${sport}.json`)
      .then(answer => { if (!answer.ok) throw new Error(`data/${sport}.json: ${answer.status}`); return answer.json(); })
      .then(raw => this.add(sport, raw))
      .catch(error => { delete this.#loading[sport]; throw error; });
    return this.#loading[sport];
  }

  add(sport, raw) {
    raw = sport === 'hm' ? buildHome(raw) : inSimpleWords(raw); // домашние недели собираются на месте и написаны просто
    const programs = raw.programs.map(p => program(sport, p, raw));
    this.#sports[sport] = { ...raw, programs, byKey: new Map(programs.map(p => [p.key, p])) };
    return this.#sports[sport];
  }

  sport(sport) { return this.#sports[sport]; }
  get(key) { return this.#sports[sportOf(key)]?.byKey.get(key) ?? null; }
}

/** Заменяет жаргон в описаниях, правилах и подсказках. Названия программ, упражнений и недель не трогаем: по ним узнаёт дневник. */
function inSimpleWords(raw) {
  const cards = list => list.map(([title, text, ...rest]) => [title && simple(title), simple(text), ...rest]);
  return {
    ...raw,
    programs: raw.programs.map(p => ({ ...p, goal: simple(p.goal), about: simple(p.about), after: simple(p.after ?? ''), cards: cards(p.cards) })),
    coaches: raw.coaches.map(c => ({ ...c, cards: cards(c.cards) })),
    ex: raw.ex.map(([name, card, tip = '', ...rest]) => [name, card, simple(tip), ...rest]),
    ev: cards(raw.ev), tech: raw.tech.map(simple), rules: raw.rules.map(simple),
  };
}

function program(sport, raw, data) {
  let weeks;
  // Не копия, а надстройка: домашняя программа считает свои поля, только когда к ним обратились
  return Object.create(raw, {
    sport: { value: sport },
    weekCount: { value: raw.weekCount ?? raw.weeks.length },
    weeks: { get: () => weeks ??= raw.weeks.map(([phase, days]) => ({ // разбираем, только когда программу открыли
      phase, days: days.map(([title, items, warmup = '']) => ({ title, warmup, items: items.map(i => item(i, data)) })),
    })) },
  });
}

/** Тренеры, по мотивам которых составлена программа. */
export const authorsOf = (data, p) => data.authors?.(p) ?? data.coaches.filter(c => c.progs.includes(p.key));

function item(raw, data) {
  const [index, sets, reps, pct, base, rir, note, rest, group, tech, tip, kind = '', metcon, harder = '', loaded = true] = raw;
  const [name, , commonTip] = data.ex[index];
  return {
    name, sets, reps, pct, base, note, rest, group, kind, loaded,
    harder, // как усложнить движение, когда вес прибавить нечем
    rir: rir < 0 ? null : rir,
    tip: simple(tip || '') || commonTip || '',
    tech: tech ? data.tech[tech - 1] : '',
    metcon: metcon && { label: simple(metcon[0]), scheme: simple(metcon[1]), work: metcon[2], minutes: metcon[3], score: metcon[4], format: metcon[5] },
  };
}

/** Что внутри программы, без разбора всех недель в объекты: {moves: сколько подходов у каждого упражнения, complexes: текст комплексов}. */
export function contents(data, p) {
  const moves = new Map(), complexes = new Set();
  for (const [, days] of Object.getPrototypeOf(p).weeks) for (const [, items] of days) for (const x of items) {
    const name = data.ex[x[0]][0];
    if (x[12]) complexes.add([x[12][0], x[12][1], ...x[12][2]].join(' '));
    else moves.set(name, (moves.get(name) ?? 0) + x[1]);
  }
  return { moves, complexes: [...complexes].join(' ') };
}

/** Движения, вес или повторы которых на этой неделе считаются от максимума. */
export function strengthLifts(program, week) {
  const items = program.weeks[week].days.flatMap(d => d.items);
  return new Set(items.filter(i => i.pct && grows(program, i.base) && (i.kind !== 'reps_pct' || program.sport === 'hm')).map(i => i.base));
}
