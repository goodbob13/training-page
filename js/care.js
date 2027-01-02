// «Бережём колено»: что человека беспокоит, какие упражнения это задевает и чем их пока сменить.
// Правила нагрузки лежат в js/joints.js, сами замены ставит coach.swap() из js/coach.js.
import { CIRCUIT_CARE, ZONES, gentle, gentler, milder, reasonFor, strained } from './joints.js';
import { circuitSwap, lockAt, misfit, planName, swapDay, swapsAt } from './swap.js';
import { exercisesOf } from './warmup.js';

export const MILD = 'mild', PAIN = 'pain';
const DAY = 864e5;
const LONG = 14;           // дней: дольше терпеть без врача не советуем
const WHY = 'care:';       // пометка наших замен

export class Care {
  constructor(coach) { this.coach = coach; }

  /**
   * {zones, since: {место: когда отметили}, feel, until, place, set, kept} или null. until: до отмены, а не на один день.
   * place: цикл, неделя и день, set: сколько замен поставили, kept: замены самого человека, которые наши на время сменили.
   */
  get record() { return this.coach.state.care; }

  get #place() { const { cycle } = this.coach.state; return cycle && [cycle.id, cycle.week, cycle.day].join('/'); }

  /** Замены действуют сейчас. Если нет, а запись есть, пора спросить, как дела. */
  get active() {
    const { record } = this, { cycle } = this.coach.state;
    if (!record || !cycle) return false;
    if (record.until) return record.place.split('/')[0] === String(cycle.id);
    return record.place === this.#place && (!record.set || this.coach.swaps.some(ours)); // после перерыва неделя начинается заново, и разовых замен уже нет
  }

  /** Сколько дней беспокоит. */
  get days() { return this.record ? Math.floor((this.coach.now() - Math.min(...Object.values(this.record.since))) / DAY) : 0; }
  get long() { return this.days >= LONG; }

  /** День, каким его видит человек без наших замен: его собственные остаются. from это название в программе. */
  #own(week, day) {
    const { program } = this.coach.current, plan = program.weeks[week].days[day];
    return { plan, day: swapDay(program, plan, swapsAt(this.coach.swaps.filter(x => !ours(x)), week, day)) };
  }

  /**
   * Упражнения дня, которые нагружают эти места, с вариантами помягче: [{index, item, from, x, hit, test, options}].
   * Замена ставится по названию, поэтому упражнение, которое стоит в дне дважды, в списке одно. Первые варианты разных упражнений не совпадают.
   */
  plan(zones, shelf, [week, day] = this.#now) {
    const { program } = this.coach.current, own = this.#own(week, day), found = new Map(), first = new Set();
    for (const [index, item] of own.day.items.entries()) {
      const x = item.metcon || item.skip ? null : shelf.named(item.name), hit = x ? strained(x.id, zones) : [];
      if (!hit.length) continue;
      const from = own.plan.items[index].name, lock = lockAt(program, item), test = lock === 'test', key = `${test}${from}`, twin = found.get(key);
      const options = test ? [] : this.#options(x, item, zones, lock, own.day, shelf);
      if (twin) twin.options = twin.options.filter(one => options.some(other => other.id === one.id));
      else found.set(key, { index, item, from, x, hit, test, options });
    }
    for (const one of [...found.values()].sort((a, b) => a.options.length - b.options.length)) { // у кого выбор меньше, тот выбирает раньше
      const free = one.options.findIndex(x => x.share || !first.has(x.id));
      if (free < 0) one.options = [];
      else one.options.unshift(...one.options.splice(free, 1));
      if (one.options.length && !one.options[0].share) first.add(one.options[0].id);
    }
    return [...found.values()];
  }

  get #now() { const { cycle } = this.coach.current; return [cycle.week, cycle.day]; }

  /** Варианты: [{id, x, name, why, share}]. Каждый проходит те же правила, что и обычная замена: уровень, повторы, соседи по дню, снаряды. */
  #options(x, item, zones, lock, day, shelf) {
    const { program } = this.coach.current, name = id => planName(program, shelf.get(id));
    const fits = id => !!name(id) && this.coach.fits(program, name(id)) && !misfit(program, day, item, name(id));
    return gentler(x.id, zones, {
      strength: program.sport === 'pl' || program.focus === 'strength', lock: !!lock, loaded: item.loaded && item.kind !== 'reps_pct', beginner: program.level === 'beginner', fits,
    }).map(option => ({ ...option, x: shelf.get(option.id), name: option.share ? item.name : name(option.id) }));
  }

  /** Что в комплексах дня задевает эти места: [{x, hit, to, swap, why}]. swap: замена, которую поставим сами, без неё человек меняет движение по подсказке. */
  circuits(zones, shelf, [week, day] = this.#now) {
    const { coach } = this, { program } = coach.current, found = new Map();
    for (const item of this.#own(week, day).day.items.filter(x => x.metcon)) for (const x of exercisesOf({ items: [item] }, shelf)) {
      const hit = strained(x.id, zones);
      if (!hit.length || found.get(x.id)?.swap) continue;
      const options = gentler(x.id, zones, { loaded: false, fits: id => program.sport !== 'hm' || coach.fits(program, planName(program, shelf.get(id))) });
      found.set(x.id, { x, hit, tip: milder(x.id, zones), to: options[0] && shelf.get(options[0].id), ...this.#inside(program, item, x, hit, zones, options, shelf) });
    }
    return [...found.values()];
  }

  #inside(program, item, x, hit, zones, options, shelf) {
    const home = program.sport === 'hm', name = x.plan.find(one => item.metcon.work.some(line => line.includes(`{@${one}}`)));
    const list = home ? options.map(({ id, why }) => [name, planName(program, shelf.get(id)), id, why]) : hit.map(zone => CIRCUIT_CARE[zone][x.id]).filter(Boolean);
    for (const [move, into, id, why] of list) {
      const swap = gentle(x.id, id, zones) && circuitSwap(program, item, move, into);
      if (swap) return { swap, to: shelf.get(id), why };
    }
    return {};
  }

  /**
   * Ставит замены. picks: {номер упражнения в сегодняшнем дне: вариант или null, если оставить как есть}.
   * until: ещё и во всех следующих тренировках, там вариант выбираем сами.
   */
  start({ zones, feel, until = false, picks = {} }, shelf) {
    const { coach } = this, since = this.record?.since ?? {}, now = coach.now(), long = until && feel === MILD;
    this.#drop();
    const why = WHY + zones.join('+'), chosen = new Map();
    for (const { index, from, test, options } of this.plan(zones, shelf)) {
      if (test) continue; // проверку максимума не трогаем: советуем отложить
      if (feel === PAIN) chosen.set(from, null);
      else chosen.set(from, picks[index] !== undefined ? picks[index] ?? undefined : options[0]); // undefined: человек оставил как есть
    }
    const today = [...chosen].filter(([, to]) => to !== undefined).map(([from, to]) => entry(from, to));
    if (feel === MILD) today.push(...this.circuits(zones, shelf).flatMap(x => x.swap ?? []));
    const always = long ? this.#ahead(zones, shelf, chosen) : [], same = x => always.some(y => y.from === x.from && y.to === x.to && y.share === x.share);
    const before = coach.swaps, ready = [...always.map(x => ({ ...x, why })), ...today.filter(x => !same(x)).map(x => ({ ...x, once: true, why }))];
    if (ready.length) coach.swap(ready);
    const after = new Set(coach.swaps);
    coach.state.care = { zones: [...zones], since: Object.fromEntries(zones.map(zone => [zone, since[zone] ?? now])), feel, until: long, place: this.#place, set: ready.length, kept: before.filter(x => !after.has(x)) };
    coach.store.save();
    return ready.length;
  }

  /** Замены до конца программы: [{from, to, share}]. Вариант должен годиться во все дни, где стоит упражнение, и не повторять соседей. */
  #ahead(zones, shelf, chosen) {
    const { program } = this.coach.current, [week, day] = this.#now, spots = new Map(), circuits = new Map(), picked = new Map();
    for (let w = week; w < program.weeks.length; w++) for (let d = w === week ? day + 1 : 0; d < program.weeks[w].days.length; d++) {
      const plan = this.plan(zones, shelf, [w, d]).filter(x => !x.test), near = plan.map(x => x.from);
      for (const { from, options } of plan) spots.set(from, [...spots.get(from) ?? [], { near, options }]);
      for (const { swap } of this.circuits(zones, shelf, [w, d])) if (swap) circuits.set(swap.from, swap);
    }
    for (const [from, places] of spots) {
      if (chosen.has(from) && !chosen.get(from)) continue; // человек оставил как есть
      const busy = new Set(places.flatMap(x => x.near).filter(name => name !== from).map(name => picked.get(name)).flatMap(x => x && !x.share ? x.id : []));
      const fits = x => places.every(({ options }) => options.some(one => one.id === x.id && one.share === x.share)) && (x.share || !busy.has(x.id));
      const to = [chosen.get(from), ...places[0].options].find(x => x && fits(x));
      if (to) picked.set(from, to);
    }
    return [...[...picked].map(([from, to]) => entry(from, to)), ...circuits.values()];
  }

  /** День, где под нашими заменами стоит совет, чем они мягче: иначе он остался бы только на экране выбора. */
  advise(day, shelf) {
    const mine = new Map(this.coach.swaps.filter(ours).map(x => [x.from, x])), { zones } = this.record ?? {};
    if (!mine.size || !zones) return day;
    return { ...day, items: day.items.map(item => {
      const swap = item.metcon || item.skip ? null : mine.get(item.swapped), x = swap && shelf.named(item.name);
      const tip = !x ? '' : swap.share && item.share ? milder(x.id, zones) : zones.map(zone => reasonFor(zone, x.id)).find(Boolean);
      return tip ? { ...item, tip } : item;
    }) };
  }

  /** Прошло: программа снова прежняя. */
  finish() {
    this.#drop();
    this.coach.state.care = null;
    this.coach.store.save();
  }

  /** Убирает наши замены и возвращает те, что человек выбрал сам, а мы на время сменили. */
  #drop() {
    const { coach, record } = this, { cycle } = coach.state;
    if (!cycle) return;
    for (const why of new Set(coach.swaps.filter(ours).map(x => x.why))) coach.unswap({ why });
    if (!record?.kept?.length || record.place.split('/')[0] !== String(cycle.id)) return;
    const today = String([cycle.week, cycle.day]), busy = new Set(coach.swaps.map(x => x.from));
    const back = record.kept.filter(x => !busy.has(x.from) && (!x.at || String(x.at) === today)).sort((a, b) => !!a.at - !!b.at); // сначала постоянные: они снимают разовую
    for (const { from, to, at, share } of back) coach.swap({ from, to, share, once: !!at });
    record.kept = [];
  }
}

const ours = x => !!x.why?.startsWith(WHY);
const entry = (from, to) => ({ from, to: to && to.name, ...to?.share && { share: to.share } });

/** «колено и плечо». */
export const placesText = (zones, form = 'what') => zones.map(zone => ZONES[zone][form]).join(', ').replace(/, ([^,]+)$/, ' и $1');
