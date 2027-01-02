// Разряды в пауэрлифтинге: нормы, весовая категория и сколько осталось до следующего разряда.
// Классические дисциплины, то есть без экипировки. Приложение № 48 к приказу Минспорта России от 09.04.2026 № 299,
// действует с июня 2026 года. Числа сверены по сайтам ФПР и федерации Санкт-Петербурга 02.01.2027.
// Выйдет новая классификация: заменить TABLE, остальное посчитается само.
import { ESTIMATED } from './coach.js';
import { CHILD, roundTo } from './domain.js';

/** От высшего к низшему, в том же порядке числа в таблицах. from: с какого возраста присваивают. */
export const RANKS = [
  { id: 'msmk', from: 17 }, { id: 'ms', from: 16 }, { id: 'kms', from: 14 }, { id: 'r1', from: 12 }, { id: 'r2', from: 12 }, { id: 'r3', from: 12 },
  { id: 'y1', from: 12, youth: true }, { id: 'y2', from: 12, youth: true }, { id: 'y3', from: 12, youth: true },
];
export const EVENTS = { total: ['squat', 'bench', 'deadlift'], bench: ['bench'] };
const JUNIOR = 23; // категории 53 кг у мужчин и 43 кг у женщин есть только у юношей, девушек и юниоров
const ADULT = 18;
const OPEN = Infinity; // «свыше»

// Строка: верхняя граница категории, дальше нормы в кг. null: такой разряд здесь не присваивают. Одна граница без чисел: норм в категории нет.
const TABLE = {
  total: {
    male: [
      [53, null, null, 340, 300, 265, 240, 215, 200, 185],
      [59, 550, 472.5, 390, 350, 300, 275, 245, 225, 205],
      [66, 640, 545, 435, 390, 335, 305, 270, 245, 215],
      [74, 705, 600, 475, 425, 365, 325, 295, 260, 230],
      [83, 770, 665, 515, 465, 400, 350, 320, 290, 255],
      [93, 810, 710, 550, 490, 430, 385, 345, 315, 275],
      [105, 850, 740, 600, 515, 460, 415, 370, 330, 300],
      [120, 880, 775, 640, 560, 505, 455, 395, 355, 325],
      [OPEN, 930, 820, 690, 590, 525, 485, 425, 370, 345],
    ],
    female: [
      [43, null, null, 180, 150, 125, 115, 105, 97.5, 90],
      [47, 350, 280, 220, 175, 145, 125, 115, 105, 97.5],
      [52, 385, 315, 255, 200, 170, 145, 125, 115, 105],
      [57, 410, 340, 285, 215, 185, 165, 145, 125, 115],
      [63, 440, 365, 315, 240, 200, 180, 160, 140, 125],
      [69, 460, 380, 330, 260, 222.5, 190, 170, 150, 137.5],
      [76, 480, 395, 345, 285, 242.5, 210, 190, 170, 150],
      [84, 500, 405, 355, 300, 255, 220, 200, 180, 160],
      [OPEN, 550, 420, 375, 320, 285, 250, 220, 200, 180],
    ],
  },
  bench: { // МСМК в классическом жиме не присваивают
    male: [
      [53],
      [59, null, 135, 115, 105, 90, 85, 75, 65, 57.5],
      [66, null, 155, 137.5, 115, 95, 90, 85, 75, 62.5],
      [74, null, 170, 140, 127.5, 110, 100, 90, 80, 70],
      [83, null, 190, 160, 140, 125, 115, 95, 85, 75],
      [93, null, 197.5, 172.5, 150, 135, 122.5, 105, 95, 80],
      [105, null, 210, 180, 160, 145, 130, 115, 105, 95],
      [120, null, 222.5, 195, 175, 155, 135, 120, 110, 100],
      [OPEN, null, 230, 200, 190, 160, 140, 125, 112.5, 105],
    ],
    female: [
      [43],
      [47, null, 75, 62.5, 50, 45, 40, 35, 30, 25],
      [52, null, 82.5, 67.5, 55, 50, 45, 40, 35, 30],
      [57, null, 90, 75, 60, 55, 50, 42.5, 37.5, 35],
      [63, null, 97.5, 85, 67.5, 60, 55, 50, 45, 40],
      [69, null, 105, 90, 72.5, 65, 60, 55, 50, 45],
      [76, null, 110, 95, 80, 70, 65, 60, 55, 50],
      [84],
      [OPEN, null, 125, 107.5, 90, 85, 80, 75, 70, 65],
    ],
  },
};

/** Границы весовых категорий человека. Самая лёгкая только до 23 лет, остальные в ней не выступают. */
export const classesOf = ({ sex, age }) => TABLE.total[sex].map(([top]) => top).slice(age <= JUNIOR ? 0 : 1);
/** Категория по весу тела: до 83 кг включительно. */
export const classOf = person => classesOf(person).find(top => person.weight <= top);

/** Нормы категории от высшей к низшей: [{id, from, norm}]. Юношеские разряды только до 18 лет, взрослому они ни к чему. Пусто, если норм нет. */
export function normsOf({ sex, age }, event, top) {
  const [, ...norms] = TABLE[event][sex].find(row => row[0] === top);
  return RANKS.map((rank, i) => ({ ...rank, norm: norms[i] ?? null })).filter(x => x.norm && !(x.youth && age >= ADULT));
}

/** Какие норма взята, какая следующая и сколько до неё. share: какая часть пути между ними пройдена. */
export function standing(norms, value) {
  const rank = norms.find(x => value >= x.norm) ?? null, next = norms.findLast(x => value < x.norm) ?? null, from = rank?.norm ?? 0;
  return { rank, next, left: next && next.norm - value, share: next ? (value - from) / (next.norm - from) : 1 };
}

/** Максимумы для дисциплины, с округлением как на экране. Прикидки по анкете не считаем: разряд по ним был бы выдумкой. */
export function resultOf({ state: { maxes } }, event) {
  const lifts = EVENTS[event].map(lift => ({ lift, value: maxes[lift] && maxes[lift].source !== ESTIMATED ? roundTo(maxes[lift].value, 0.5) : null }));
  const missing = lifts.filter(x => !x.value).map(x => x.lift);
  return { lifts, missing, value: missing.length ? null : lifts.reduce((sum, x) => sum + x.value, 0) };
}

/** Всё для экрана. top: чужая категория, если человек её выбрал. null, пока нет анкеты, и до 13 лет: в этом возрасте максимум не проверяют. */
export function ranksFor(coach, event, top) {
  const { athlete } = coach;
  if (!athlete || athlete.age < CHILD) return null;
  const classes = classesOf(athlete), own = classOf(athlete), shown = classes.includes(top) ? top : own;
  const norms = normsOf(athlete, event, shown), result = resultOf(coach, event);
  return { age: athlete.age, classes, own, top: shown, norms, ...result, ...(result.value && norms.length ? standing(norms, result.value) : { rank: null, next: null, left: null, share: 0 }) };
}
