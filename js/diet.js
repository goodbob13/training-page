// Питание человека: соединяет норму, вес и меню с дневником. Об экране ничего не знает.
import { ADULT, emptyFood, foodNorm, isTeen, suited, tooYoung } from './food.js';
import { DIETS, dietOf } from './diets.js';
import { AVOID, another, buildDay, choices, fits, mealChoices, mealCount, pickDay, possible, splitNorm } from './menu.js';
import { DISHES } from './dishes.js';
import { ALLERGENS, PRODUCTS } from './products.js';
import { byWeeks, check, dayOf, forecast, reached, record, smooth, targetFault, together, trendWeight } from './weight.js';
import { STRENGTH } from './domain.js';

const LOG_LIMIT = 40, REMIND = 7, NOTICED = 50, SETTLED = 14;
const USUAL_TRAININGS = { low: 1, mid: 3, high: 5, top: 5 }; // если программа не выбрана

export class Diet {
  constructor(coach) { this.coach = coach; }

  get #state() { return this.coach.state; }
  get today() { return dayOf(this.coach.now()); }
  get weights() { return this.#state.weights; }
  /** Видна ли вкладка «Питание». Скрыта: настройки ждут, но нигде не показываются. */
  get shown() { return this.#state.prefs.foodTab !== false; }
  show(on) { this.#state.prefs.foodTab = on; this.coach.store.save(); }

  /** Настройки нормы или null, если расчёт выключен. */
  get food() { return this.shown && this.#state.food ? suited({ ...emptyFood(), ...this.#state.food }, this.coach.athlete?.age ?? ADULT) : null; }
  /** Человек со сглаженным весом: норма не прыгает от воды и ужина. */
  get person() {
    const { athlete, level } = this.coach;
    return athlete && { ...athlete, level, weight: trendWeight(this.weights) ?? athlete.weight };
  }
  get teen() { return !!this.person && isTeen(this.person.age); }
  /** Следить за весом предлагаем взрослым, а с 13 лет только тем, кто сам включил норму. В особом случае никому. */
  get watches() { return !!this.person && (this.person.age >= ADULT || (this.teen && !!this.food)) && !this.#state.food?.careful; }

  get norm() { return this.food && this.person && foodNorm(this.person, this.food, this.today); }
  get on() { return this.norm?.kind === 'norm'; }

  // ---------- Настройки ----------
  turn(on) { this.#save(on ? { ...emptyFood(), since: this.today } : null); }

  set(fields) {
    const food = this.food, changed = key => key in fields && fields[key] !== food[key];
    const next = { ...food, ...fields };
    if (changed('goal')) Object.assign(next, { since: this.today, fresh: true, target: null, by: null }, DIETS[food.diet]?.goal && { diet: null, menu: null });
    if (changed('activity') || changed('height')) Object.assign(next, { since: this.today, adjust: 0 }); // формула другая, прежняя поправка к ней не подходит
    const before = this.norm?.kcal;
    this.#save(next);
    if ((changed('target') || changed('by')) && Math.abs(this.norm?.kcal - before) >= NOTICED) this.#save({ ...next, since: this.today }); // ест теперь иначе: наблюдаем заново
  }

  /** Почему эту диету сейчас не включить: age, goal, avoid или null. */
  refusal(key) {
    if (this.tooYoung(key)) return 'age';
    if (DIETS[key]?.goal && DIETS[key].goal !== this.food.goal) return 'goal';
    return possible({ ...this.taste, diet: key }) ? null : 'avoid';
  }

  tooYoung(key) { return tooYoung(key, this.person.age); }

  /** Меняет диету. Кето в начале и в конце двигает вес водой, поэтому после него наблюдаем заново. */
  follow(key) {
    const { food, today } = this, water = [key, food.diet].includes('keto');
    this.#save({ ...food, diet: key, dietSince: today, menu: null, ...water && { since: today, fresh: true } });
  }
  get diet() { return dietOf(this.food); }

  #save(food) { this.#state.food = food; this.coach.store.save(); }

  // ---------- Вес ----------
  weigh(kg, day = this.today) {
    this.#state.weights = record(this.weights, day, kg);
    this.#latest();
  }

  forget(day) {
    this.#state.weights = this.weights.filter(([d]) => d !== day);
    this.#latest();
  }

  #latest() {
    if (this.weights.length) this.#state.user.weight = this.weights.at(-1)[1];
    this.coach.store.save();
  }

  /** Давно не взвешивался, а норма этого ждёт. Подростков не торопим. */
  get overdue() { return this.on && this.watches && !this.teen && this.today - (this.weights.at(-1)?.[0] ?? 0) >= REMIND; }

  // ---------- Сверка и цель ----------
  get check() { return this.on ? check(this.person, this.food, this.weights, this.today) : null; }

  /** Ответ на предложение. follow: ел по норме, цифру меняем. Иначе начинаем наблюдать заново. */
  answer(follow) {
    const { check, food, norm, today } = this;
    if (check?.kind !== 'change') return;
    const log = follow ? [...food.log, [today, norm.kcal, check.to, Math.round(check.rate * 100) / 100]].slice(-LOG_LIMIT) : food.log;
    this.#save({ ...food, adjust: food.adjust + (follow ? check.shift : 0), since: today, fresh: false, log });
  }

  get fault() { return this.food && targetFault(this.person, this.food); }
  get forecast() { return this.on ? forecast(this.person, this.food, this.today) : null; }
  get reached() { return this.on && reached(this.person.weight, this.food); }

  /** Вес и сила за месяц вместе. */
  get together() {
    const { log, history, maxes } = this.#state, now = this.coach.now(), { food } = this;
    const settled = food && !(food.fresh && this.today - (food.since ?? 0) < SETTLED); // цель только что сменили: судить по прошлым неделям рано
    return { ...together({ weights: this.weights, history, log, lifts: STRENGTH.filter(x => maxes[x]), goal: settled ? food.goal : null, now }), weeks: byWeeks(log, now, 8) };
  }
  get line() { return smooth(this.weights); }

  // ---------- День ----------
  get trainings() { const { current, schedule } = this.coach; return (schedule.on ? schedule.days.length : current?.program.dpw) ?? USUAL_TRAININGS[this.food.activity]; }
  /** Нормы тренировочного дня и дня отдыха или null, если дни одинаковые. */
  get split() {
    if (!this.on || !this.divides || this.diet?.carbs) return null;
    return splitNorm(this.norm, this.trainings, this.diet?.swing, !!this.diet?.swing);
  }
  /** Делит ли человек дни сам или за него это делает диета. */
  get divides() { return this.food.split || !!this.diet?.swing; }

  /** Сегодня тренировка? Как человек отметил, иначе по календарю, а без него по дневнику и плану. */
  get training() {
    const { today: chosen } = this.food;
    if (chosen?.[0] === this.today) return chosen[1];
    const { current, schedule } = this.coach;
    return schedule.training ?? (this.#state.log.some(w => dayOf(w.finished) === this.today) || !!current?.day.items.length);
  }
  choose(training) { this.#save({ ...this.food, today: [this.today, training] }); }

  /** Цель на сегодня. */
  get goal() { const { split } = this; return split ? split[this.training ? 'train' : 'rest'] : this.norm; }

  get #count() { return mealCount(this.norm.kcal, this.food.meals, this.food.diet); }
  get mealChoices() { return mealChoices(this.food.diet); }

  get picks() {
    const { menu } = this.food, count = this.#count;
    return menu?.day === this.today && menu.picks.length === count && fits(menu.picks, this.taste) ? menu.picks : pickDay(count, this.taste, this.today);
  }

  /** Меню на сегодня или null, если с этой диетой и списком «нельзя» собрать не из чего. */
  get meals() { return possible(this.taste) ? { ...buildDay(this.goal, this.picks, this.taste), goal: this.goal } : null; }

  swap(i) { this.#menu(this.picks.map((id, n) => n === i ? another(this.picks, i, this.taste) : id)); }
  shuffle() {
    const turn = (this.food.menu?.day === this.today ? this.food.menu.turn ?? 0 : 0) + 1;
    this.#menu(pickDay(this.#count, this.taste, this.today + turn), turn);
  }
  #menu(picks, turn = this.food.menu?.turn) { this.#save({ ...this.food, menu: { day: this.today, picks, turn } }); }

  // ---------- Что нельзя и что не нравится ----------
  get #eats() { return this.#state.eats; }
  /** Всё, что влияет на состав блюд: группы, аллергены, отдельные продукты, свои варианты блюд и диета. */
  get taste() { const { allergy, off, mine } = this.#eats; return { allergy, off, mine, avoid: this.food?.avoid ?? [], diet: this.food?.diet ?? null }; }
  get allergy() { return this.#eats.allergy.filter(key => ALLERGENS[key]); }
  get removed() { return this.#eats.off.filter(id => PRODUCTS[id]); }

  #saveEats(fields) { this.#state.eats = { ...this.#eats, ...fields }; this.coach.store.save(); }

  /** Отмечает или снимает аллерген. Запрет действует всегда, даже если меню после него не собрать: безопасность важнее. */
  toggleAllergy(key) { this.#saveEats({ allergy: flip(this.#eats.allergy, key) }); }
  /** Убирает продукт отовсюду или возвращает. */
  toggleFood(id) { this.#saveEats({ off: flip(this.#eats.off, id) }); }

  choices(dish, food) { return choices(DISHES[dish], food, this.taste); }
  /** Меняет продукт в блюде насовсем. to: чем, '' убрать, null вернуть как было. false, если в блюде ничего не останется. */
  change(dish, food, to) {
    const { [dish]: now = {}, ...others } = this.#eats.mine, { [food]: _, ...rest } = now, next = to === null ? rest : { ...rest, [food]: to };
    if (DISHES[dish].items.filter(x => x.base && next[x.food] !== '').length < 1) return false;
    const picks = this.on && possible(this.taste) ? this.picks : null;
    this.#saveEats({ mine: Object.keys(next).length ? { ...others, [dish]: next } : others });
    if (picks) this.#menu(picks); // остальные блюда дня остаются на месте
    return true;
  }
  /** Возвращает блюду обычный состав. */
  restore(dish) { const { [dish]: _, ...mine } = this.#eats.mine; this.#saveEats({ mine }); }
  /** Менял ли человек это блюдо или один продукт в нём. */
  isMine(dish, food) { const mine = this.#eats.mine[dish]; return food ? mine?.[food] !== undefined : !!mine; }

  /** Убирает или возвращает группу продуктов. false, если без неё день не собрать. */
  toggle(key) {
    const next = flip(this.food.avoid, key).filter(x => AVOID[x]);
    if (!this.food.avoid.includes(key) && !possible({ ...this.taste, avoid: next })) return false;
    this.#save({ ...this.food, avoid: next });
    return true;
  }
}

const flip = (list, key) => list.includes(key) ? list.filter(x => x !== key) : [...list, key];
