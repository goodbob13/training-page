// База знаний: упражнения, люди, кардиотренировки и питание. Загружает data/base-*.json один раз и ищет по ним.
import { foodNames } from './food.js';
import { index, search } from './search.js';

export const GROUPS = { legs: 'Ноги', glutes: 'Ягодицы', back: 'Спина', chest: 'Грудь', shoulders: 'Плечи', arms: 'Руки',
  core: 'Пресс и корпус', oly: 'Тяжёлая атлетика', cf: 'Кроссфит и выносливость', warmup: 'Разминка' };
export const MUSCLES = { quads: 'передняя часть бедра', hams: 'задняя часть бедра', glutes: 'ягодицы', calves: 'икры', shins: 'передняя часть голени', adductors: 'внутренняя часть бедра',
  abs: 'пресс', obliques: 'боковые мышцы живота', lowback: 'поясница', lats: 'широчайшие мышцы спины', upperback: 'середина спины', traps: 'трапеция, верх спины у шеи',
  chest: 'грудь', frontdelt: 'плечи спереди', sidedelt: 'плечи сбоку', reardelt: 'плечи сзади', biceps: 'бицепс', triceps: 'трицепс', forearms: 'предплечья' };

export const exerciseNames = x => [[x.name, 1], ...x.aka.map(name => [name, 0.97]), ...x.plan.map(name => [name, 0.93])];
export const personNames = x => [[x.name, 1], [x.latin, 0.98], ...x.aka.map(name => [name, 0.95])];

export const cardioNames = x => [[x.name, 1], ...x.aka.map(name => [name, 0.97])];

class Shelf {
  #file; #names; #loading;
  items = [];

  constructor(file, names) { [this.#file, this.#names] = [file, names]; }

  /** Ошибку сети отдаёт наверх, повторный вызов попробует снова. */
  load() {
    return this.#loading ??= fetch(this.#file)
      .then(answer => { if (!answer.ok) throw new Error(`${this.#file}: ${answer.status}`); return answer.json(); })
      .then(items => {
        this.items = items;
        this.byId = new Map(items.map(x => [x.id, x]));
        this.entries = index(items, this.#names);
      })
      .catch(error => { this.#loading = undefined; throw error; });
  }

  get(id) { return this.byId?.get(id); }
  find(query) { return search(this.entries, query); }
}

export const exercises = new Shelf('data/base-exercises.json', exerciseNames);
export const people = new Shelf('data/base-people.json', personNames);
export const cardios = new Shelf('data/base-cardio.json', cardioNames);
export const foods = new Shelf('data/base-food.json', foodNames);

/** Упражнение по названию из программы. */
export const exerciseOf = name => exercises.items.find(x => x.plan.includes(name)) ?? exercises.items.find(x => x.name === name);
/** Человек по ссылке на разбор: «pl:starr». */
export const personOf = ref => people.items.find(x => x.refs.includes(ref));
