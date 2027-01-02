// Питание: разделы базы и личная норма калорий и БЖУ. Чистый расчёт, без экрана.

import { DIETS, dietOf, pauseOf } from './diets.js';
import { CHILD } from './domain.js';

/** Разделы: [название, короткая подпись, рисунок, вступление]. */
export const TOPICS = {
  racion: ['Как составить рацион', 'с чего начать', 's-racion', 'Порядок простой: калории, белок, овощи и крупы, и только потом всё остальное.'],
  bzhu: ['Белки, жиры, углеводы', 'набор, сушка, форма', 's-bzhu', 'Сколько белков, жиров и углеводов нужно на наборе, сушке, поддержании, для силы и выносливости.'],
  diety: ['Диеты', 'что работает и почему', 's-diety', 'Почти все диеты работают одинаково: помогают есть меньше. Лучшая та, которую можно держать долго.'],
  sportpit: ['Спортивное питание', 'что стоит денег', 's-sportpit', 'Сначала еда и сон. Добавки дают последние проценты, и большинство банок не даёт даже их.'],
  produkty: ['Продукты', 'кому что полезнее', 's-produkty', 'Что внутри, кому особенно нужно и как готовить. Цифры на 100 граммов сырого или сухого продукта.'],
  vozrast: ['Возраст и пол', 'от 5 лет до 60 и старше', 's-vozrast', 'Принципы у всех одни, но железо, кальций, белок и осторожность зависят от возраста и пола.'],
  tarelki: ['Готовые тарелки', 'простые рецепты с подсчётом', 's-tarelki', 'Одна порция, граммы сырых продуктов и готовый подсчёт.'],
};

/** Насколько твёрдо проверено: [подпись, цвет]. */
export const PROOF = {
  strong: ['Проверено хорошо', 'good'], some: ['Данные есть, но их немного', 'fair'], weak: ['Доказательств мало', 'poor'],
  none: ['Пользы не нашли', 'bad'], risk: ['Есть риск для здоровья', 'bad'],
};

export const foodNames = x => [[x.name, 1], ...x.aka.map(name => [name, 0.97])];

// ---------- Личная норма ----------
export const ADULT = 18;
/** С 13 до 18 лет: норма, набор и обычные диеты есть, сушки и строгих диет нет. */
export const isTeen = age => age >= CHILD && age < ADULT;
/** Почему эта диета не для такого возраста, или пустая строка. */
export const tooYoung = (key, age) => age < ADULT ? DIETS[key]?.adult ?? '' : '';
/** Настройки без того, что возрасту вредно: сушку или строгую диету могли выбрать до того, как поправили возраст. */
export const suited = (food, age) => age >= ADULT ? food
  : { ...food, ...food.goal === 'cut' && { goal: 'keep', target: null, by: null }, ...tooYoung(food.diet, age) && { diet: null, week: null } };

/** Активность: [множитель к обмену покоя, название, пояснение]. Значения взяты внутри диапазонов ФАО и ВОЗ. */
export const ACTIVITY = {
  low: [1.45, 'Мало двигаюсь', 'сидячая работа, до 1 тренировки'], mid: [1.6, 'Средне', '2–4 тренировки в неделю'],
  high: [1.75, 'Много', '5–6 тренировок в неделю'], top: [2, 'Очень много', 'физическая работа и тренировки'],
};
export const GOALS = { gain: 'Набор', keep: 'Поддержание', cut: 'Сушка' };
export const GOAL_NOTES = { gain: 'больше мышц', keep: 'вес на месте', cut: 'меньше жира' };
/**
 * target и by: желаемый вес и день, к которому он нужен. adjust: поправка по весам, ккал. since: с какого дня действует нынешняя цифра,
 * fresh: это новая цель, а не поправка. log: как менялась норма [[день, было, стало, почему], …].
 * diet, dietSince: выбранная диета из js/diets.js и с какого дня. split: разные дни, gym: {день: тренировка ли}, если человек отметил сам.
 * meals, avoid: сколько раз ест и чего не ест. week: {turn: какой вариант недели, days: {день: [блюда]}}, что человек поменял в меню, см. js/menu.js.
 */
export const emptyFood = () => ({ height: null, activity: 'mid', goal: 'keep', careful: false,
  diet: null, dietSince: null, target: null, by: null, adjust: 0, since: null, fresh: true, log: [], split: false, meals: null, avoid: [], week: null, gym: {} });
export const KCAL_PER_KG = 7700; // запас энергии в килограмме жира; прогноз с ним примерный

const SURPLUS = { beginner: 0.15, intermediate: 0.1, advanced: 0.05 };
const PROTEIN = { gain: 1.8, keep: 1.6, cut: 2 }; // г на кг веса
const FAT_SHARE = 0.27, FAT_MIN = 0.8;            // доля калорий и г на кг
const MAX_DEFICIT = 500, FLOOR = 1200, OLDER = 65;
const LOW_BMI = 18.5, HIGH_BMI = 30;
const LEAST_CARBS = 100;                          // г: жирная диета не вытесняет углеводы совсем, если это не кето
const TEEN_SURPLUS = 0.1, TEEN_FAT = 0.25, TEEN_REST_DAY = 0.9; // набор мягче, жиров не меньше четверти, день отдыха не ниже 90% средней нормы
const MIN_SHIFT = 100;                            // ккал: меньше этого на весах не увидеть

// Средняя потребность детей и подростков по МР 2.3.1.0253-21: [до какого возраста, ккал, белки, жиры, углеводы]
const YOUNG = {
  male: [[6, 1800, 54, 60, 261], [10, 2100, 63, 70, 305], [14, 2500, 75, 83, 363], [17, 2900, 87, 97, 421]],
  female: [[6, 1800, 54, 60, 261], [10, 2100, 63, 70, 305], [14, 2300, 69, 77, 334], [17, 2500, 75, 83, 363]],
};

/** Обмен покоя по Миффлину и Сан Жеору, ккал. */
export const restEnergy = ({ sex, age, weight }, height) => 10 * weight + 6.25 * height - 5 * age + (sex === 'male' ? 5 : -161);

const round = (value, step) => Math.round(value / step) * step;

/**
 * Норма человека {sex, age, weight, level} при настройках food.
 * kind: young (средняя цифра для возраста, без целей, до 13 лет), careful (не считаем), empty (нет роста), thin (сушку не считаем), norm.
 * keep: сколько уходит за день, с поправкой по весам. pace: как должен меняться вес, кг в неделю. pause: неделя на поддержании по диете с перерывами. today нужен, если задан срок.
 */
export function foodNorm({ sex, age, weight, level }, food, today = 0) {
  if (food.careful) return { kind: 'careful' };
  if (age < ADULT) {
    const [, kcal, protein, fat, carbs] = YOUNG[sex].find(([to]) => age <= to), usual = { kcal, protein, fat, carbs };
    return isTeen(age) ? teenNorm(usual, { weight, level }, suited(food, age), today) : { kind: 'young', ...usual };
  }
  if (!food.height) return { kind: 'empty' };
  const square = (food.height / 100) ** 2, bmi = weight / square;
  if (food.goal === 'cut' && bmi < LOW_BMI) return { kind: 'thin', bmi };

  const rest = restEnergy({ sex, age, weight }, food.height), adjust = food.adjust ?? 0, keep = Math.max(rest * ACTIVITY[food.activity][0] + adjust, rest);
  let kcal = keep;
  if (food.goal === 'gain') kcal = keep + unhurried(keep * SURPLUS[level], weight, food, today);
  const diet = dietOf(food), pause = pauseOf(food, today);
  if (food.goal === 'cut' && !pause?.on) {
    const share = age >= OLDER ? 0.1 : bmi < 25 ? 0.15 : 0.2;
    kcal = Math.min(keep, Math.max(keep - unhurried(Math.min(keep * share, MAX_DEFICIT), weight, food, today), rest, FLOOR));
  }
  const pace = (kcal - keep) * 7 / KCAL_PER_KG;
  kcal = round(kcal, 10);
  // При большом лишнем весе белок и жиры считаем не от всего веса: жировая ткань их почти не требует
  const lean = bmi > HIGH_BMI ? 25 * square + (weight - 25 * square) / 4 : weight;
  const protein = round(lean * Math.max(PROTEIN[food.goal], diet?.protein ?? 0), 5), fats = grams => Math.max(lean * FAT_MIN, (kcal - protein * 4 - grams * 4) / 9);
  const fat = round(diet?.carbs ? fats(kcal * diet.carbs / 4) : Math.min(Math.max(lean * FAT_MIN, kcal * (diet?.fat ?? FAT_SHARE) / 9), fats(LEAST_CARBS)), 5);
  return { kind: 'norm', pause, kcal, protein, fat, carbs: Math.max(0, round((kcal - protein * 4 - fat * 9) / 4, 5)), keep: round(keep, 10), rest: round(rest, 10), bmi, pace };
}

/** Норма с 13 до 18 лет: средняя для возраста и никогда не ниже, взрослая формула подросткам не подходит. */
function teenNorm(usual, { weight, level }, food, today) {
  const keep = usual.kcal + Math.max(0, food.adjust ?? 0), diet = dietOf(food);
  const extra = food.goal === 'gain' ? unhurried(keep * Math.min(SURPLUS[level], TEEN_SURPLUS), weight, food, today) : 0;
  const kcal = round(keep + extra, 10), part = grams => Math.round(grams * kcal / usual.kcal), protein = part(usual.protein);
  const fat = diet?.fat ? Math.round(kcal * Math.max(diet.fat, TEEN_FAT) / 9) : part(usual.fat);
  return { kind: 'norm', teen: true, pause: null, kcal, protein, fat, carbs: diet?.fat ? Math.round((kcal - protein * 4 - fat * 9) / 4) : part(usual.carbs),
    keep: round(keep, 10), rest: round(usual.kcal * TEEN_REST_DAY, 10), pace: extra * 7 / KCAL_PER_KG };
}

/** Если до срока далеко, хватит меньшего избытка или дефицита. Больше обычного не даём: срок сдвинется, зато без вреда. */
function unhurried(usual, weight, { target, by }, today) {
  if (!target || !by || by <= today) return usual;
  return Math.min(usual, Math.max(MIN_SHIFT, Math.abs(target - weight) * KCAL_PER_KG / (by - today)));
}

/** Доли калорий: [белки, жиры, углеводы] в процентах, вместе 100. */
export function shares({ protein, fat, carbs }) {
  const all = protein * 4 + fat * 9 + carbs * 4, p = Math.round(protein * 400 / all), f = Math.round(fat * 900 / all);
  return [p, f, 100 - p - f];
}
