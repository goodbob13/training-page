// Диеты для личной нормы: что каждая меняет в БЖУ и в меню. Описания и источники лежат в карточках раздела «Диеты».
// Калории диета не трогает: они зависят от цели. Белок ниже нормы под цель не опускает.
import { ofKind, withAllergen } from './products.js';

const RED = ofKind('red'), GRAINS = ofKind('side', 'bread'), BEANS = ofKind('bean', 'soy'), SOY = withAllergen('soy'), DAIRY = withAllergen('milk'), NUTS = ofKind('nut'), MEATLESS = ofKind('red', 'bird', 'fish', 'sea');
const SEED_OILS = ['rape', 'sunoil'], HARD_FATS = ['butter', 'cocooil'], SALTY = ['olives', 'herring', 'sardine', 'pickle', 'sauer', 'soysauce'], SUGAR = ['sugar', 'jam', 'choco'];
const except = (list, ...keep) => list.filter(x => !keep.includes(x));
// Что растёт далеко на юге: в северной диете этого нет
const SOUTH = ['avocado', 'olives', 'cococream', 'cocooil', 'oil', 'batat', 'eggplant', 'banana', 'kiwi', 'pineapple', 'mango', 'persimmon', 'pomegranate', 'dates', ...withAllergen('citrus')];

/**
 * card: карточка в базе. what: что меняется, коротко. protein: г на кг, не меньше. fat: доля калорий. carbs: жёсткая доля углеводов (кето).
 * ban: чего нет в меню. best: блюда, с которых начинаем. window: ест в окне 12–20 часов. swing: чередование углеводов. breaks: недели на поддержании.
 * goal: только для этой цели. adult: почему её не предлагаем до 18 лет; нет этого поля, значит, рацион полный и подходит подростку. ask: о чём спросить до выбора. note: о чём помнить.
 */
export const DIETS = {
  med: { card: 'sredizemnomorskaya', name: 'Средиземноморская', what: 'Рыба, бобовые, овощи, оливковое масло и орехи. Жиров больше, углеводов меньше.', fat: 0.35,
    ban: [...RED, ...SEED_OILS, ...HARD_FATS, ...SUGAR], best: 'yogmed tofu losos lososbul nutkur treskanut salat fasol frukty hummus vecher' },
  dash: { card: 'dash', name: 'DASH', what: 'Овощи, фрукты, крупы и нежирное молочное. Мало соли и жирного мяса.', fat: 0.27,
    ban: [...RED, ...ofKind('cheese'), ...SALTY, ...HARD_FATS, ...SUGAR], best: 'ovsyanka yogmed kurkart treska indeyka chechevica nutkur yogfr tvoryab frukty',
    note: 'Не досаливай еду. Пьёшь таблетки от давления или болеют почки? Сначала к врачу.' },
  north: { card: 'severnaya', name: 'Северная', what: 'Рыба, рожь, овёс, капуста, свёкла и ягоды. Жиров немного больше.', fat: 0.32,
    ban: [...except(ofKind('side'), 'buck', 'oats', 'barley', 'yachka', 'millet'), ...SOUTH, ...SOY, 'chick', 'lavash', 'corntort', 'beef', 'lamb', ...HARD_FATS], best: 'ovsyanka rzhan skumbriya seld goroh treskan tvoryab rzhkef' },
  japan: { card: 'yaponskaya', name: 'Японская', what: 'Рис, рыба, соя и овощи. Жиров меньше, углеводов больше.', fat: 0.23,
    ban: [...RED, ...ofKind('cheese'), ...ofKind('bread'), ...except(ofKind('side'), 'rice', 'ricenoodle', 'oats'), 'olives', 'cream', ...HARD_FATS], best: 'risyayco risfish lososris krevetki tofuris onigiri yogfr', note: 'Соевый соус очень солёный: бери немного или разводи водой.' },
  protein: { card: 'belkovaya', name: 'Высокобелковая', adult: 'Она придумана для сушки, а худеть до 18 лет не стоит: телу нужна энергия на рост.',
    what: 'Белка примерно на 15% больше, чем обычно на сушке. Сытнее и бережёт мышцы.', protein: 2.3, fat: 0.25, ban: [], best: 'omlet tvorog grechka indeyka treska salat kurkart curdbanana sendvich tost',
    note: 'При болезни почек количество белка назначает врач.' },
  vegetarian: { card: 'vegetarianskaya', name: 'Вегетарианская', adult: 'Без мяса и рыбы растущему телу легко не добрать железа, цинка и B12. Если в семье так едят, составьте рацион с врачом.',
    what: 'Без мяса и рыбы, с яйцами и молочным.', ban: [...MEATLESS], best: 'omlet tvorog ovsyanka tofu chechyayco chechbul tofuris nut fasol curdbanana vecher hummus',
    note: 'Следи за железом: его больше в чечевице и гречке, а усвоить помогает витамин C.' },
  vegan: { card: 'vegetarianskaya', name: 'Веганская', adult: 'В растущем теле быстро начинает не хватать B12, железа и кальция. Такой рацион до 18 лет составляют с врачом.',
    what: 'Только растительное. Белок из тофу, бобовых и соевого протеина.', ban: [...MEATLESS, ...DAIRY, 'egg', 'honey'], best: 'kasha tofu tofuris chechbul nut fasol soykok tofusnack hummus',
    ask: ['Веганская диета', 'Нужна добавка витамина B12: в растениях его почти нет. При беременности и кормлении рацион составляют со специалистом.'], note: 'Не забудь добавку B12.' },
  fasting: { card: '16-8', name: '16:8', adult: 'Ждать еды до полудня не стоит: растущему телу и учёбе она нужна весь день.',
    what: 'Ешь с 12 до 20 часов, без завтрака. Калории и БЖУ те же.', protein: 1.8, window: true, ban: [], best: '',
    ask: ['Голодание 16:8', 'Не подходит при беременности и кормлении, диабете на лекарствах и тем, у кого были срывы или расстройство питания.'], note: 'Вода, чай и кофе без сахара можно всегда. Тренируйся внутри окна или прямо перед ним.' },
  cycling: { card: 'buch', name: 'БУЧ', adult: 'Сильно урезать углеводы в дни отдыха не стоит. Есть мягкий вариант: «Разные дни» в настройках нормы.',
    what: 'В день тренировки углеводов заметно больше, в день отдыха меньше, зато больше жиров.', swing: 0.26, ban: [], best: '' },
  breaks: { card: 'pereryvy', name: 'С перерывами', adult: 'Это диета для сушки, а дефицит калорий до 18 лет мешает росту.',
    what: 'Шесть недель сушки, потом неделя на поддержании, и снова.', goal: 'cut', breaks: true, ban: [], best: '' },
  samurai: { card: 'samurai', name: 'Самурая', adult: 'Она убирает хлеб, овсянку, молоко и орехи. Без них труднее набрать кальций и клетчатку, а они сейчас очень нужны.',
    what: 'Мясо, птица, рис, гречка и овощи. Без хлеба, макарон, овсянки, молока и орехов.', fat: 0.28,
    ban: ['oats', 'pasta', 'gfpasta', 'couscous', 'semolina', ...ofKind('bread'), 'milk', 'lfmilk', ...NUTS, ...SEED_OILS, ...SUGAR], best: 'grechyayco risyayco kartyayco samuray grechka steyk kinoa pechen steykkart tvoryab yabind', note: 'Рыбы в этой диете нет, но мы советуем есть её два раза в неделю.' },
  vertical: { card: 'vertikalnaya', name: 'Вертикальная', adult: 'Она убирает почти все крупы, бобовые и орехи. Растущему телу нужна разная еда.',
    what: 'Рис и мясо, которые легко съесть много. Для тех, кому нужно очень много калорий.', fat: 0.25,
    ban: [...except(GRAINS, 'rice', 'ricenoodle'), ...BEANS, 'cabbage', 'sauer', 'broccoli', 'caulif', 'onion', ...NUTS, ...ofKind('seed')], best: 'risyayco risfish kartyayco steykris samuray lososris yogfr yabind onigiri', note: 'Красного мяса не больше 350–500 г готового в неделю, остальное птица и рыба.' },
  paleo: { card: 'paleo', name: 'Палео', adult: 'Она убирает молочное, крупы и бобовые. Не хватит кальция, а кости сейчас набирают прочность.',
    what: 'Мясо, рыба, яйца, овощи, фрукты и орехи. Без круп, бобовых и молочного.', fat: 0.36,
    ban: [...GRAINS, ...BEANS, ...SOY, ...DAIRY, 'oatmilk', 'ricemilk', 'peaprot', 'peanut', 'pb', 'corn', 'greenpea', 'greenbean', ...SEED_OILS, ...SUGAR], best: 'kartyayco fruktyayco lososavo steykkart kurkart losos treska svinina frukty yabind paleosneck', note: 'Без молочного мало кальция: добирай его зеленью, рыбой с костями и водой с кальцием.' },
  keto: { card: 'keto', name: 'Кето', adult: 'Почти без углеводов не хватит сил на рост, учёбу и тренировки. Подросткам кето назначают только врачи и только при болезни.',
    what: 'Почти без углеводов, около 70% калорий из жира.', carbs: 0.06, ban: [...GRAINS, ...BEANS, ...ofKind('fruit', 'dried', 'sweet', 'root'), ...except(ofKind('berry'), 'blue', 'raspb', 'blackb'), 'milk', 'lfmilk', 'oatmilk', 'ricemilk', 'kefir', 'yogurt', 'soyyog', 'carrot', 'beet', 'corn', 'greenpea', 'pumpkin', 'onion', 'cashew'],
    best: 'omletavo ketotvorog lososavo ketosteyk ketolosos ketokur ketoskum ketosyr ketoegg ketoavo',
    ask: ['Кето', 'Без врача нельзя при диабете на лекарствах, болезнях почек, печени и поджелудочной, беременности и кормлении. Холестерин может сильно вырасти, его стоит проверить.'],
    note: 'В первую неделю уйдёт 2–3 кг воды, это ещё не жир. Проверь холестерин через пару месяцев.' },
};
/** Группы в списке: заголовок и диеты. */
export const GROUPS = [['Проверены лучше всего', ['med', 'dash', 'protein', 'vegetarian', 'vegan']], ['Хорошие, но изучены меньше', ['north', 'japan', 'fasting', 'breaks']], ['На любителя', ['cycling', 'samurai', 'vertical', 'paleo', 'keto']]];
/** Эти в базе есть, но считать по ним не будем: [карточка, название, почему]. */
export const REFUSED = [['karnivor', 'Карнивор', 'нет клетчатки и витаминов'], ['dyukan', 'Дюкан', 'риск для почек и срывы'], ['voin', 'Диета воина 20:4', 'растут голод и давление'], ['detoks', 'Детокс', 'уходят вода и мышцы']];
export const dietOf = food => DIETS[food?.diet] ?? null;
export const dietByCard = card => Object.keys(DIETS).filter(key => DIETS[key].card === card);

const CUT = 42, REST = 7; // дней сушки и дней на поддержании
/** Неделя на поддержании: {on, day: последний день недели или первый день следующей}. null, если диета без перерывов. */
export function pauseOf(food, today) {
  if (!dietOf(food)?.breaks || food.goal !== 'cut') return null;
  const passed = Math.max(0, today - (food.dietSince ?? today)) % (CUT + REST), start = today - passed + CUT;
  return { on: passed >= CUT, start, end: start + REST - 1, before: passed < CUT && today - passed > (food.dietSince ?? today) ? today - passed : null };
}
