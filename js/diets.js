// Диеты для личной нормы: что каждая меняет в БЖУ и в меню. Описания и источники лежат в карточках раздела «Диеты».
// Калории диета не трогает: они зависят от цели. Белок ниже нормы под цель не опускает.
const RED = ['beef', 'pork', 'liver'], GRAINS = ['buck', 'rice', 'oats', 'pasta', 'bulgur', 'quinoa', 'rye', 'whole'], BEANS = ['beans', 'lentil', 'chick', 'peas', 'tofu', 'soy'];
const DAIRY = ['curd', 'curd0', 'milk', 'kefir', 'yogurt', 'cheese', 'whey'], NUTS = ['walnut', 'almond', 'peanut', 'hazel'], MEATLESS = [...RED, 'chicken', 'turkey', 'salmon', 'cod', 'tuna', 'mackerel', 'herring', 'shrimp'];
const FRUIT = ['apple', 'banana', 'orange', 'straw', 'honey'];

/**
 * card: карточка в базе. what: что меняется, коротко. protein: г на кг, не меньше. fat: доля калорий. carbs: жёсткая доля углеводов (кето).
 * ban: чего нет в меню. best: блюда, с которых начинаем. window: ест в окне 12–20 часов. swing: чередование углеводов. breaks: недели на поддержании.
 * goal: только для этой цели. ask: о чём спросить до выбора. note: о чём помнить.
 */
export const DIETS = {
  med: { card: 'sredizemnomorskaya', name: 'Средиземноморская', what: 'Рыба, бобовые, овощи, оливковое масло и орехи. Жиров больше, углеводов меньше.', fat: 0.35,
    ban: [...RED, 'rape'], best: 'yogmed tofu losos lososbul nutkur treskanut salat fasol frukty hummus vecher' },
  dash: { card: 'dash', name: 'DASH', what: 'Овощи, фрукты, крупы и нежирное молочное. Мало соли и жирного мяса.', fat: 0.27,
    ban: [...RED, 'cheese', 'olives', 'herring'], best: 'ovsyanka yogmed kurkart treska indeyka chechevica nutkur yogfr tvoryab frukty',
    note: 'Не досаливай еду. Пьёшь таблетки от давления или болеют почки? Сначала к врачу.' },
  north: { card: 'severnaya', name: 'Северная', what: 'Рыба, рожь, овёс, капуста, свёкла и ягоды. Жиров немного больше.', fat: 0.32,
    ban: ['rice', 'pasta', 'bulgur', 'quinoa', 'avocado', 'olives', 'banana', 'orange', 'tofu', 'chick', 'oil', 'beef'], best: 'ovsyanka rzhan skumbriya seld goroh treskan tvoryab rzhkef' },
  japan: { card: 'yaponskaya', name: 'Японская', what: 'Рис, рыба, соя и овощи. Жиров меньше, углеводов больше.', fat: 0.23,
    ban: [...RED, 'cheese', 'whole', 'rye', 'pasta', 'buck', 'bulgur', 'quinoa', 'olives'], best: 'risyayco risfish lososris krevetki tofuris onigiri yogfr', note: 'Соевый соус очень солёный: бери немного или разводи водой.' },
  protein: { card: 'belkovaya', name: 'Высокобелковая', what: 'Белка примерно на 15% больше, чем обычно на сушке. Сытнее и бережёт мышцы.', protein: 2.3, fat: 0.25, ban: [], best: 'omlet tvorog grechka indeyka treska salat kurkart curdbanana sendvich tost',
    note: 'При болезни почек количество белка назначает врач.' },
  vegetarian: { card: 'vegetarianskaya', name: 'Вегетарианская', what: 'Без мяса и рыбы, с яйцами и молочным.', ban: [...MEATLESS], best: 'omlet tvorog ovsyanka tofu chechyayco chechbul tofuris nut fasol curdbanana vecher hummus',
    note: 'Следи за железом: его больше в чечевице и гречке, а усвоить помогает витамин C.' },
  vegan: { card: 'vegetarianskaya', name: 'Веганская', what: 'Только растительное. Белок из тофу, бобовых и соевого протеина.', ban: [...MEATLESS, ...DAIRY, 'egg', 'honey'], best: 'kasha tofu tofuris chechbul nut fasol soykok tofusnack hummus',
    ask: ['Веганская диета', 'Нужна добавка витамина B12: в растениях его почти нет. При беременности и кормлении рацион составляют со специалистом.'], note: 'Не забудь добавку B12.' },
  fasting: { card: '16-8', name: '16:8', what: 'Ешь с 12 до 20 часов, без завтрака. Калории и БЖУ те же.', protein: 1.8, window: true, ban: [], best: '',
    ask: ['Голодание 16:8', 'Не подходит при беременности и кормлении, диабете на лекарствах и тем, у кого были срывы или расстройство питания.'], note: 'Вода, чай и кофе без сахара можно всегда. Тренируйся внутри окна или прямо перед ним.' },
  cycling: { card: 'buch', name: 'БУЧ', what: 'В день тренировки углеводов заметно больше, в день отдыха меньше, зато больше жиров.', swing: 0.26, ban: [], best: '' },
  breaks: { card: 'pereryvy', name: 'С перерывами', what: 'Шесть недель сушки, потом неделя на поддержании, и снова.', goal: 'cut', breaks: true, ban: [], best: '' },
  samurai: { card: 'samurai', name: 'Самурая', what: 'Мясо, птица, рис, гречка и овощи. Без хлеба, макарон, овсянки, молока и орехов.', fat: 0.28,
    ban: ['oats', 'pasta', 'whole', 'rye', 'milk', ...NUTS, 'rape'], best: 'grechyayco risyayco kartyayco samuray grechka steyk kinoa pechen steykkart tvoryab yabind', note: 'Рыбы в этой диете нет, но мы советуем есть её два раза в неделю.' },
  vertical: { card: 'vertikalnaya', name: 'Вертикальная', what: 'Рис и мясо, которые легко съесть много. Для тех, кому нужно очень много калорий.', fat: 0.25,
    ban: ['buck', 'bulgur', 'quinoa', 'oats', 'pasta', 'whole', 'rye', ...BEANS, 'cabbage', 'broccoli', ...NUTS], best: 'risyayco risfish kartyayco steykris samuray lososris yogfr yabind onigiri', note: 'Красного мяса не больше 350–500 г готового в неделю, остальное птица и рыба.' },
  paleo: { card: 'paleo', name: 'Палео', what: 'Мясо, рыба, яйца, овощи, фрукты и орехи. Без круп, бобовых и молочного.', fat: 0.36,
    ban: [...GRAINS, ...BEANS, ...DAIRY, 'peanut', 'soyprot', 'rape'], best: 'kartyayco fruktyayco lososavo steykkart kurkart losos treska svinina frukty yabind paleosneck', note: 'Без молочного мало кальция: добирай его зеленью, рыбой с костями и водой с кальцием.' },
  keto: { card: 'keto', name: 'Кето', what: 'Почти без углеводов, около 70% калорий из жира.', carbs: 0.06, ban: [...GRAINS, ...BEANS, ...FRUIT, 'potato', 'milk', 'kefir', 'yogurt', 'carrot', 'beet', 'soyprot'],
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
