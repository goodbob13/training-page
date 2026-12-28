// Верхний баннер дня: какие мышцы работают сегодня, карта мышц и герой, который делает упражнение этого дня.
// Рисунок тела лежит в data/body.json: пустая фигура и подсветка каждой группы отдельно, спереди и сзади.
import { exercisesOf } from './warmup.js';

// Группа: как её назвать, какие мышцы базы в неё входят, кто из героев её тренирует
const GROUPS = {
  back: ['спина', ['lats', 'upperback', 'traps'], 'turnik'],
  chest: ['грудь', ['chest'], 'brusya'],
  shoulders: ['плечи', ['frontdelt', 'sidedelt', 'reardelt'], 'krossfit'],
  biceps: ['бицепс', ['biceps'], 'bodibilder'],
  triceps: ['трицепс', ['triceps'], 'brusya'],
  forearms: ['предплечья', ['forearms'], 'turnik'],
  quads: ['бёдра спереди', ['quads'], 'medved'],
  glutes: ['ягодицы', ['glutes'], 'medved'],
  hams: ['бёдра сзади', ['hams'], 'medved'],
  adductors: ['бёдра изнутри', ['adductors'], 'medved'],
  calves: ['икры', ['calves', 'shins'], 'skakalka'],
  lowback: ['поясница', ['lowback'], 'paver'],
  abs: ['пресс', ['abs', 'obliques'], 'skakalka'],
};
// Как мышца базы называется на рисунке спереди и сзади
const FRONT = { quads: 'quads', adductors: 'adductors', calves: 'calves', shins: 'calves', chest: 'chest', abs: 'abs', obliques: 'obliques', biceps: 'biceps', forearms: 'forearms', frontdelt: 'delts', sidedelt: 'delts' };
const BACK = { lats: 'lats', upperback: 'upperback', traps: 'traps', lowback: 'lowback', glutes: 'glutes', hams: 'hams', calves: 'calves', triceps: 'triceps', forearms: 'forearms', reardelt: 'delts', sidedelt: 'delts' };
const CIRCUIT = 3;     // движение комплекса считаем за столько подходов
const NOTICED = 0.34; // группу показываем, если ей досталась хотя бы такая доля работы от главной
const NAMED = 4;

/** Что работает в этот день: {muscles, names, hero}. null, если упражнения дня базе не знакомы. */
export function workOf(day, shelf) {
  const groups = {}, muscles = {};
  let lifts = 0, circuits = 0, pull = 0;
  for (const item of day.items) {
    const sets = item.metcon ? CIRCUIT : item.sets || 1;
    for (const x of exercisesOf({ items: [item] }, shelf)) {
      if (item.metcon) circuits += sets; else lifts += sets;
      if (item.base === 'deadlift' && x.id.startsWith('deadlift')) pull += sets;
      for (const [key, [, own]] of Object.entries(GROUPS)) if (own.some(m => x.main.includes(m))) groups[key] = (groups[key] ?? 0) + sets;
      for (const m of x.main) muscles[m] = (muscles[m] ?? 0) + sets;
    }
  }
  const order = Object.entries(groups).sort((a, b) => b[1] - a[1]), top = order[0]?.[1];
  if (!top) return null;
  const shown = order.filter(([, n]) => n >= top * NOTICED).slice(0, NAMED).map(([key]) => key);
  return {
    muscles: shown.flatMap(key => GROUPS[key][1]).filter(m => muscles[m]),
    names: shown.map(key => GROUPS[key][0]),
    hero: pull * 3 >= lifts && pull ? 'paver' : circuits > lifts ? 'krossfit' : GROUPS[shown[0]][2],
  };
}

export const zones = (muscles, back) => [...new Set(muscles.map(m => (back ? BACK : FRONT)[m]).filter(Boolean))];

class Body {
  #loading;
  sides = null;

  load() {
    return this.#loading ??= fetch('data/body.json')
      .then(answer => { if (!answer.ok) throw new Error(`data/body.json: ${answer.status}`); return answer.json(); })
      .then(sides => { this.sides = sides; })
      .catch(error => { this.#loading = undefined; throw error; });
  }

  /** Человек спереди и сзади, рабочие мышцы красные. */
  map(muscles) {
    return this.sides ? ['front', 'back'].map(side => `<svg viewBox="0 0 220 441" aria-hidden="true">${this.sides[side].base}${
      zones(muscles, side === 'back').map(zone => this.sides[side][zone]).join('')}</svg>`).join('') : '';
  }
}
export const body = new Body();
