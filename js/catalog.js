// Каталог программ: загружает data/*.json и превращает короткие записи в понятные объекты.

export const SPORTS = ['bb', 'pl', 'cf'];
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
    const programs = raw.programs.map(p => program(sport, p, raw));
    this.#sports[sport] = { ...raw, programs, byKey: new Map(programs.map(p => [p.key, p])) };
    return this.#sports[sport];
  }

  sport(sport) { return this.#sports[sport]; }
  get(key) { return this.#sports[sportOf(key)]?.byKey.get(key) ?? null; }
}

function program(sport, raw, data) {
  let weeks;
  return {
    ...raw, sport,
    get weeks() { // недели разбираем, только когда программу открыли
      return weeks ??= raw.weeks.map(([phase, days]) => ({
        phase, days: days.map(([title, items, warmup = '']) => ({ title, warmup, items: items.map(i => item(i, data)) })),
      }));
    },
    weekCount: raw.weeks.length,
  };
}

function item(raw, data) {
  const [index, sets, reps, pct, base, rir, note, rest, group, tech, tip, kind = '', metcon] = raw;
  const [name, , commonTip] = data.ex[index];
  return {
    name, sets, reps, pct, base, note, rest, group, kind,
    rir: rir < 0 ? null : rir,
    tip: tip || commonTip || '',
    tech: tech ? data.tech[tech - 1] : '',
    metcon: metcon && { label: metcon[0], scheme: metcon[1], work: metcon[2], minutes: metcon[3], score: metcon[4], format: metcon[5] },
  };
}

/** Движения, вес которых на этой неделе считается от максимума. */
export function strengthLifts(program, week) {
  const items = program.weeks[week].days.flatMap(d => d.items);
  return new Set(items.filter(i => i.base && i.pct && i.kind !== 'reps_pct').map(i => i.base));
}
