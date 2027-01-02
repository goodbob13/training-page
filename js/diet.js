// Питание человека: соединяет норму, вес и меню с дневником. Об экране ничего не знает.
import { ADULT, emptyFood, foodNorm, isTeen, suited, tooYoung } from './food.js';
import { DIETS, dietOf } from './diets.js';
import { AVOID, another, buildDay, choices, mealChoices, mealCount, outline, pickDays, possible, splitNorm } from './menu.js';
import { DISHES } from './dishes.js';
import { ALLERGENS, PRODUCTS } from './products.js';
import { byWeeks, check, dayOf, forecast, reached, record, smooth, targetFault, timeOf, together, trendWeight } from './weight.js';
import { STRENGTH } from './domain.js';

const LOG_LIMIT = 40, WEEK = 7, REMIND = 7, NOTICED = 50, SETTLED = 14;
const USUAL_TRAININGS = { low: 1, mid: 3, high: 5, top: 5 }; // если программа не выбрана
// По каким дням недели обычно тренируются, если тренировок столько: 1 это понедельник
const GYM_DAYS = { 1: [3], 2: [2, 5], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5], 6: [1, 2, 3, 4, 5, 6] };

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

  get norm() { return this.#normOn(this.today); }
  /** Норма на один из ближайших дней. Вес на тот день неизвестен, поэтому срок цели сдвигаем вместе с днём: иначе норма росла бы сама собой. */
  #normOn(day) { const { food, person, today } = this; return food && person && foodNorm(person, food.by ? { ...food, by: food.by + day - today } : food, day); }
  get on() { return this.norm?.kind === 'norm'; }

  // ---------- Настройки ----------
  turn(on) { this.#save(on ? { ...emptyFood(), since: this.today } : null); }

  set(fields) {
    const food = this.food, changed = key => key in fields && fields[key] !== food[key];
    const next = { ...food, ...fields };
    if (changed('goal')) Object.assign(next, { since: this.today, fresh: true, target: null, by: null }, DIETS[food.diet]?.goal && { diet: null, week: null });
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
    this.#save({ ...food, diet: key, dietSince: today, week: null, ...water && { since: today, fresh: true } });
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
  get split() { return this.on ? this.#splitOf(this.norm) : null; }
  #splitOf(norm) { return !this.divides || this.diet?.carbs ? null : splitNorm(norm, this.trainings, this.diet?.swing, !!this.diet?.swing); }
  /** Делит ли человек дни сам или за него это делает диета. */
  get divides() { return this.food.split || !!this.diet?.swing; }

  /** Тренировка ли в этот день? Как человек отметил, иначе по календарю, а без него: сегодня по дневнику и плану, дальше по обычным дням недели. */
  trains(day = this.today) {
    const chosen = this.food.gym[day];
    if (chosen !== undefined) return chosen;
    const planned = this.coach.schedule.trains(day);
    if (planned !== null) return planned;
    if (day !== this.today) return !!GYM_DAYS[this.trainings]?.includes(new Date(timeOf(day)).getDay() || WEEK);
    const { current } = this.coach;
    return this.#state.log.some(w => dayOf(w.finished) === day) || !!current?.day.items.length;
  }
  choose(training, day = this.today) { this.#save({ ...this.food, gym: this.#ahead({ ...this.food.gym, [day]: training }) }); }

  /** Цель на день. Норма бывает разной и без деления: в диете с перерывами неделя поддержания начинается сама. */
  goalOn(day) { const norm = this.#normOn(day), split = this.#splitOf(norm); return split ? split[this.trains(day) ? 'train' : 'rest'] : norm; }
  get goal() { return this.goalOn(this.today); }
  get mealChoices() { return mealChoices(this.food.diet); }

  // ---------- Меню: сегодня и ещё шесть дней ----------
  get days() { return Array.from({ length: WEEK }, (_, i) => this.today + i); }
  /** Прошедшие дни хранить незачем. */
  #ahead(byDay) { return Object.fromEntries(Object.entries(byDay).filter(([day]) => day >= this.today)); }

  /** Блюда на каждый день недели: {день: [блюда]}. Храним только то, что человек поменял, остальное считаем заново. */
  #menus(kept = this.food.week?.days) {
    const { days, food, taste } = this, list = pickDays(days.map(day => [day, mealCount(this.#normOn(day).kcal, food.meals, food.diet)]), taste, kept, food.week?.turn);
    return Object.fromEntries(days.map((day, i) => [day, list[i]]));
  }
  #keep(menus, turn = this.food.week?.turn ?? 0) { this.#save({ ...this.food, week: { turn, days: this.#ahead(menus) } }); }

  get picks() { return this.#menus()[this.today]; }
  /** Неделя с сегодняшнего дня: [{day, goal, training, picks}] или null, если с этой диетой и списком «нельзя» собрать не из чего. */
  get week() {
    if (!possible(this.taste)) return null;
    const menus = this.#menus();
    return this.days.map(day => ({ day, goal: this.goalOn(day), training: this.trains(day), picks: menus[day] }));
  }
  /** Меню на день с граммами или null, если собрать не из чего. */
  mealsOn(day) {
    const x = this.week?.find(x => x.day === day);
    return x ? { ...buildDay(x.goal, x.picks, this.taste), goal: x.goal } : null;
  }
  get meals() { return this.mealsOn(this.today); }
  /** Названия и рисунки блюд: граммы для недели считать долго и незачем. */
  dishesOf(picks) { return outline(picks, this.taste); }

  /** Меняет в этом дне блюда с номерами places. */
  #change(day, places) {
    const menus = this.#menus(), busy = Object.values(menus).flat(), picks = [...menus[day]];
    for (const i of places) picks[i] = another(picks, i, this.taste, busy);
    this.#keep({ ...this.food.week?.days, [day]: picks });
  }
  swap(i, day = this.today) { this.#change(day, [i]); }
  shuffle(day = this.today) { this.#change(day, this.#menus()[day].keys()); }
  /** Менял ли человек что-нибудь в этой неделе: новая неделя это сотрёт. */
  get touched() { return Object.keys(this.#ahead(this.food.week?.days ?? {})).length > 0; }
  shuffleWeek() { this.#keep({}, (this.food.week?.turn ?? 0) + 1); }

  /** Меняет вкусы так, чтобы неделя осталась на месте: другими станут только блюда, которые больше не подходят. */
  #settle(change) {
    const before = this.on && possible(this.taste) ? this.#menus() : null;
    change();
    if (before && possible(this.taste)) this.#keep(this.#menus(before));
  }

  // ---------- Что нельзя и что не нравится ----------
  get #eats() { return this.#state.eats; }
  /** Всё, что влияет на состав блюд: группы, аллергены, отдельные продукты, свои варианты блюд и диета. */
  get taste() { const { allergy, off, mine } = this.#eats; return { allergy, off, mine, avoid: this.food?.avoid ?? [], diet: this.food?.diet ?? null }; }
  get allergy() { return this.#eats.allergy.filter(key => ALLERGENS[key]); }
  get removed() { return this.#eats.off.filter(id => PRODUCTS[id]); }

  #saveEats(fields) { this.#state.eats = { ...this.#eats, ...fields }; this.coach.store.save(); }

  /** Отмечает или снимает аллерген. Запрет действует всегда, даже если меню после него не собрать: безопасность важнее. */
  toggleAllergy(key) { this.#settle(() => this.#saveEats({ allergy: flip(this.#eats.allergy, key) })); }
  /** Убирает продукт отовсюду или возвращает. */
  toggleFood(id) { this.#settle(() => this.#saveEats({ off: flip(this.#eats.off, id) })); }

  choices(dish, food) { return choices(DISHES[dish], food, this.taste); }
  /** Меняет продукт в блюде насовсем. to: чем, '' убрать, null вернуть как было. false, если в блюде ничего не останется. */
  change(dish, food, to) {
    const { [dish]: now = {}, ...others } = this.#eats.mine, { [food]: _, ...rest } = now, next = to === null ? rest : { ...rest, [food]: to };
    if (DISHES[dish].items.filter(x => x.base && next[x.food] !== '').length < 1) return false;
    this.#settle(() => this.#saveEats({ mine: Object.keys(next).length ? { ...others, [dish]: next } : others }));
    return true;
  }
  /** Возвращает блюду обычный состав. */
  restore(dish) { const { [dish]: _, ...mine } = this.#eats.mine; this.#settle(() => this.#saveEats({ mine })); }
  /** Менял ли человек это блюдо или один продукт в нём. */
  isMine(dish, food) { const mine = this.#eats.mine[dish]; return food ? mine?.[food] !== undefined : !!mine; }

  /** Убирает или возвращает группу продуктов. false, если без неё день не собрать. */
  toggle(key) {
    const next = flip(this.food.avoid, key).filter(x => AVOID[x]);
    if (!this.food.avoid.includes(key) && !possible({ ...this.taste, avoid: next })) return false;
    this.#settle(() => this.#save({ ...this.food, avoid: next }));
    return true;
  }
}

const flip = (list, key) => list.includes(key) ? list.filter(x => x !== key) : [...list, key];
