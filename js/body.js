// Верхний баннер дня: какие мышцы работают сегодня, карта мышц и герой, который делает упражнение этого дня.
// Рисунок тела лежит в data/body.json: пустая фигура и подсветка каждой группы отдельно, спереди и сзади.
import { loadJson } from './load.js';
import { exercisesOf } from './warmup.js';

const LEGS = ['medved', 'nosorog', 'bogatyr'], PULL = ['paver', 'gorilla'], CIRCUITS = ['krossfit', 'shtangistka'];
// Группа: как её назвать, какие мышцы базы в неё входят, кто из героев её тренирует. Герои меняются от недели к неделе
const GROUPS = {
  back: ['спина', ['lats', 'upperback', 'traps'], ['turnik', 'gorilla']],
  chest: ['грудь', ['chest'], ['brusya', 'silach']],
  shoulders: ['плечи', ['frontdelt', 'sidedelt', 'reardelt'], ['volk', 'krossfit']],
  biceps: ['бицепс', ['biceps'], ['bodibilder', 'tigr']],
  triceps: ['трицепс', ['triceps'], ['brusya', 'silach']],
  forearms: ['предплечья', ['forearms'], ['turnik', 'gorilla']],
  quads: ['бёдра спереди', ['quads'], LEGS],
  glutes: ['ягодицы', ['glutes'], LEGS],
  hams: ['бёдра сзади', ['hams'], LEGS],
  adductors: ['бёдра изнутри', ['adductors'], LEGS],
  calves: ['икры', ['calves', 'shins'], ['skakalka', 'kenguru']],
  lowback: ['поясница', ['lowback'], PULL],
  abs: ['пресс', ['abs', 'obliques'], ['skakalka', 'yoga']],
};
// Как мышца базы называется на рисунке спереди и сзади
const FRONT = { quads: 'quads', adductors: 'adductors', calves: 'calves', shins: 'calves', chest: 'chest', abs: 'abs', obliques: 'obliques', biceps: 'biceps', forearms: 'forearms', frontdelt: 'delts', sidedelt: 'delts' };
const BACK = { lats: 'lats', upperback: 'upperback', traps: 'traps', lowback: 'lowback', glutes: 'glutes', hams: 'hams', calves: 'calves', triceps: 'triceps', forearms: 'forearms', reardelt: 'delts', sidedelt: 'delts' };
const CIRCUIT = 3;     // движение комплекса считаем за столько подходов
const NOTICED = 0.34; // группу показываем, если ей досталась хотя бы такая доля работы от главной
const NAMED = 4;

const take = (list, i) => list[i % list.length];
/** Герой дня, про который известно только, что это комплекс. */
export const circuitHero = turn => take(CIRCUITS, turn);

/** Что работает в этот день: {muscles, names, hero}. null, если упражнения дня базе не знакомы. turn: какая по счёту очередь, по ней выбирается герой. */
export function workOf(day, shelf, turn = 0) {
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
    hero: take(pull * 3 >= lifts && pull ? PULL : circuits > lifts ? CIRCUITS : GROUPS[shown[0]][2], turn),
  };
}

export const zones = (muscles, back) => [...new Set(muscles.map(m => (back ? BACK : FRONT)[m]).filter(Boolean))];

class Body {
  #loading;
  sides = null;

  load() {
    return this.#loading ??= loadJson('data/body.json')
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
