// «Бережём колено»: что человека беспокоит, какие упражнения это задевает и чем их пока сменить.
// Правила нагрузки лежат в js/joints.js, сами замены ставит coach.swap() из js/coach.js.
import { ZONES, gentler, milder, rated, strained } from './joints.js';
import { exercisesOf } from './warmup.js';

export const MILD = 'mild', PAIN = 'pain';
const DAY = 864e5;
const LONG = 14;           // дней: дольше терпеть без врача не советуем
const WHY = 'care:';       // пометка наших замен
const TESTS = ['test', 'max_reps'];

export class Care {
  constructor(coach) { this.coach = coach; }

  /** {zones, since: {место: когда отметили}, feel, until, place} или null. until: до отмены, а не на один день. */
  get record() { return this.coach.state.care; }

  get #place() { const { cycle } = this.coach.state; return cycle && [cycle.id, cycle.week, cycle.day].join('/'); }

  /** Замены действуют сейчас. Если нет, а запись есть, пора спросить, как дела. */
  get active() {
    const { record } = this, { cycle } = this.coach.state;
    return !!record && !!cycle && (record.until ? record.place.split('/')[0] === String(cycle.id) : record.place === this.#place);
  }

  /** Сколько дней беспокоит. */
  get days() { return this.record ? Math.floor((this.coach.now() - Math.min(...Object.values(this.record.since))) / DAY) : 0; }
  get long() { return this.days >= LONG; }

  /** Упражнения дня, которые нагружают эти места, с вариантами помягче: [{index, item, from, x, hit, options}]. */
  plan(zones, shelf, day = this.coach.plainDay ?? this.coach.current.day) {
    const { coach } = this, { program } = coach.current, own = new Set(day.items.map(item => shelf.named(item.name)?.id));
    return day.items.flatMap((item, index) => {
      const x = item.metcon ? null : shelf.named(item.name), hit = x ? strained(x.id, zones) : [];
      return hit.length ? [{ index, item, from: item.swapped ?? item.name, x, hit, options: this.#options(x, item, zones, program, own, shelf) }] : [];
    });
  }

  #options(x, item, zones, program, taken, shelf) {
    const main = !!item.pct && program.sport === 'pl' && /^(squat|bench|deadlift)$/.test(x.id);
    const options = gentler(x.id, zones, {
      strength: program.sport === 'pl' || program.focus === 'strength', lock: main || TESTS.includes(item.kind), loaded: item.loaded && item.kind !== 'reps_pct',
      beginner: program.level === 'beginner', taken, fits: id => this.coach.fits(program, id),
    });
    return options.map(option => ({ ...option, x: shelf.get(option.id) }));
  }

  /** Что в комплексах дня задевает эти места: [{x, hit, to}]. Комплекс человек меняет сам, по подсказке. */
  circuits(zones, shelf) {
    const items = this.coach.current.day.items.filter(item => item.metcon);
    return exercisesOf({ items }, shelf).filter(x => rated(x.id)).flatMap(x => {
      const hit = strained(x.id, zones);
      if (!hit.length) return [];
      const [best] = gentler(x.id, zones, { loaded: false, fits: id => this.coach.fits(this.coach.current.program, id) });
      return [{ x, hit, to: best ? shelf.get(best.id) : null, tip: milder(x.id, zones) }];
    });
  }

  /**
   * Ставит замены. picks: {номер упражнения в сегодняшнем дне: вариант или null, если оставить как есть}.
   * until: ещё и во всех следующих тренировках, там вариант выбираем сами.
   */
  start({ zones, feel, until = false, picks = {} }, shelf) {
    const { coach } = this, since = this.record?.since ?? {}, now = coach.now();
    this.#drop();
    const today = this.plan(zones, shelf), why = WHY + zones.join('+'), chosen = new Map();
    for (const { index, from, options } of today) {
      if (feel === PAIN) chosen.set(from, null);
      else if (picks[index] !== undefined ? picks[index] : options[0]) chosen.set(from, picks[index] ?? options[0]);
      else chosen.set(from, undefined); // человек оставил как есть
    }
    const list = [...chosen].filter(([, to]) => to !== undefined).map(([from, to]) => ({ from, to: to && (to.share ? from : to.x.name), ...to?.share && { share: to.share }, once: feel === PAIN || !until, why }));
    if (feel === MILD && until) for (const [from, to] of this.#ahead(zones, shelf, chosen)) list.push({ from, to: to.share ? from : to.x.name, ...to.share && { share: to.share }, once: false, why });
    coach.state.care = { zones: [...zones], since: Object.fromEntries(zones.map(zone => [zone, since[zone] ?? now])), feel, until: until && feel === MILD, place: this.#place };
    if (list.length) coach.swap(list); else coach.store.save();
    return list.length;
  }

  /** Остальные упражнения программы, до которых дойдёт дело: [[название, вариант]]. Одно и то же упражнение дважды в день не ставим. */
  #ahead(zones, shelf, chosen) {
    const { program, cycle } = this.coach.current, found = new Map();
    const days = program.weeks.slice(cycle.week).flatMap((week, i) => i ? week.days : week.days.slice(cycle.day + 1));
    const target = name => found.get(name) ?? chosen.get(name);
    for (const day of days) for (const { from, options } of this.plan(zones, shelf, day)) {
      if (chosen.has(from) || found.has(from) || !options.length) continue;
      const near = days.filter(d => d.items.some(x => x.name === from)).flatMap(d => d.items.map(x => x.name)).filter(name => name !== from);
      const busy = new Set(near.flatMap(name => [shelf.named(name)?.id, target(name)?.id]));
      found.set(from, options.find(x => x.share || !busy.has(x.id)) ?? options.at(-1));
    }
    return found;
  }

  /** Прошло: программа снова прежняя. */
  finish() {
    this.#drop();
    this.coach.state.care = null;
    this.coach.store.save();
  }

  #drop() { for (const why of new Set(Object.values(this.coach.swaps ?? {}).map(x => x.why).filter(x => x?.startsWith(WHY)))) this.coach.unswap({ why }); }
}

/** «колено и плечо». */
export const placesText = (zones, form = 'what') => zones.map(zone => ZONES[zone][form]).join(', ').replace(/, ([^,]+)$/, ' и $1');
