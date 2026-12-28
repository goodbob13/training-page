// Готовый день под норму: блюда, подбор граммов, разные дни недели. Чистый расчёт, без экрана.

// На 100 г сырого или сухого продукта: [название, белки, жиры, углеводы, ккал]. Цифры те же, что в карточках продуктов
const FOODS = {
  beef: ['говядина', 18.6, 16, 0, 218], chicken: ['куриная грудка', 23.6, 1.9, 0, 113], turkey: ['грудка индейки', 23.6, 1.5, 0, 114], liver: ['говяжья печень', 17.9, 3.7, 5.3, 127],
  pork: ['свиная вырезка', 19.4, 7.1, 0, 142], salmon: ['лосось', 19.8, 6.3, 0, 142], cod: ['треска', 17.8, 0.7, 0, 82], tuna: ['тунец в собственном соку', 22.5, 0.7, 0, 96],
  egg: ['яйца', 12.7, 10.9, 0.7, 157], curd: ['творог 5%', 21, 5, 3, 145], curd0: ['нежирный творог', 22, 0.6, 3.3, 110], milk: ['молоко', 2.8, 3.2, 4.7, 58], kefir: ['нежирный кефир', 3, 0.05, 4, 31],
  yogurt: ['натуральный йогурт', 4.3, 2, 6.2, 60], cheese: ['твёрдый сыр', 23.2, 29.5, 0, 364], whey: ['сывороточный протеин', 78, 6, 7, 400],
  buck: ['гречка', 12.6, 3.3, 57.1, 308], rice: ['рис', 7, 1, 74, 333], oats: ['овсяные хлопья', 12.3, 6.2, 61.8, 352], pasta: ['макароны', 11, 1.3, 70.5, 338], bulgur: ['булгур', 12.3, 1.3, 70, 342],
  potato: ['картофель', 2, 0.4, 16.3, 77], rye: ['ржаной хлеб', 4.7, 0.7, 49.8, 214], whole: ['цельнозерновой хлеб', 13.3, 4.2, 43.3, 265],
  beans: ['фасоль', 23.5, 0.8, 60, 333], lentil: ['чечевица', 24.6, 1.1, 63.4, 352], chick: ['нут', 20.5, 4.3, 63, 360], tofu: ['тофу', 8, 4.8, 1.9, 76],
  walnut: ['грецкие орехи', 16.2, 60.8, 11.1, 656], almond: ['миндаль', 18.6, 53.7, 13, 609], peanut: ['арахис', 26.3, 45.2, 9.9, 552], oil: ['оливковое масло', 0, 99.8, 0, 898], olives: ['маслины', 0.8, 10.9, 6, 116],
  broccoli: ['брокколи', 2.8, 0.4, 6.6, 34], cabbage: ['капуста', 1.8, 0.1, 4.7, 28], carrot: ['морковь', 1.3, 0.1, 6.9, 35], spinach: ['шпинат', 2.9, 0.3, 2, 23], pepper: ['сладкий перец', 1.3, 0.1, 4.9, 26],
  tomato: ['помидоры', 1.1, 0.2, 3.8, 24], cucumber: ['огурцы', 0.8, 0.1, 2.5, 14], avocado: ['авокадо', 2, 14.6, 8.5, 160],
  apple: ['яблоко', 0.4, 0.4, 9.8, 47], banana: ['банан', 1.5, 0.5, 21, 96], straw: ['клубника', 0.8, 0.4, 7.5, 41], blue: ['черника', 1.1, 0.6, 7.6, 44], honey: ['мёд', 0.8, 0, 80, 328],
};
const DRINKS = ['milk', 'kefir'], EGG = 55;

/** Чего человек может не есть: [подпись, продукты]. */
export const AVOID = {
  meat: ['Красное мясо', ['beef', 'pork', 'liver']], bird: ['Птица', ['chicken', 'turkey']], fish: ['Рыба', ['salmon', 'cod', 'tuna']], dairy: ['Молочное', ['curd', 'curd0', 'milk', 'kefir', 'yogurt', 'cheese', 'whey']],
  egg: ['Яйца', ['egg']], nuts: ['Орехи', ['walnut', 'almond', 'peanut']], beans: ['Бобовые', ['beans', 'lentil', 'chick', 'tofu']],
};

// Блюда: [приём, название, рисунок, состав, карточка с рецептом или как сделать].
// Состав: «продукт:сколько» или «продукт:сколько:от:до», если граммы можно менять под норму
const DISHES = {
  ovsyanka: ['morning', 'Овсянка с ягодами', 's-t-ovsyanka', 'oats:70:40:130 milk:250 whey:0:0:40 blue:100 walnut:15:0:30', 't-ovsyanka'],
  omlet: ['morning', 'Яичница с тостом и овощами', 's-t-omlet', 'egg:165:110:220 whole:60:30:120 tomato:150 cucumber:100 oil:5:0:10', 't-omlet'],
  tvorog: ['morning', 'Творог с ягодами и мёдом', 's-t-tvorog', 'curd:200:120:300 straw:150 honey:15:0:30 almond:15:0:30 whole:0:0:90', 't-tvorog'],
  buter: ['morning', 'Бутерброды с яйцом и сыром', 'yaichnica', 'whole:90:50:150 egg:110:55:165 cheese:20:0:40 cucumber:150', 'Яйца свари вкрутую за 9 минут, собери бутерброды.'],
  tofu: ['morning', 'Тофу с овощами и тостом', 'tofu', 'tofu:200:150:350 whole:70:40:140 pepper:100 tomato:150 oil:5:0:15', 'Разомни тофу, обжарь 5 минут с перцем и помидорами, посоли.'],
  kasha: ['morning', 'Овсянка на воде с бананом', 'ovsyanka', 'oats:80:40:140 banana:120 honey:10:0:25', 'Вари хлопья 5–7 минут, добавь банан кружками.'],
  grechka: ['main', 'Гречка с курицей и салатом', 's-t-grechka', 'buck:80:40:150 chicken:170:100:260 tomato:120 cucumber:120 oil:10:5:20', 't-grechka'],
  steyk: ['main', 'Рис со стейком', 's-t-ris-steyk', 'rice:90:40:150 beef:150:100:220 broccoli:200 oil:5:0:10', 't-ris-steyk'],
  losos: ['main', 'Лосось с картофелем', 's-t-losos', 'salmon:180:120:260 potato:300:150:500 spinach:100 oil:10:0:20', 't-losos'],
  samuray: ['main', 'Рис с курицей и овощами', 's-t-samuray', 'rice:80:40:150 chicken:170:100:260 spinach:80 carrot:80 pepper:80 olives:30 oil:5:0:15', 't-samuray'],
  makarony: ['main', 'Макароны с говядиной и томатами', 's-t-makarony', 'pasta:100:50:160 beef:130:100:200 tomato:200 oil:5:0:10', 't-makarony'],
  chechevica: ['main', 'Суп с чечевицей', 's-t-chechevica', 'lentil:90:50:130 carrot:100 tomato:150 rye:50:0:120 oil:10:0:20', 't-chechevica'],
  salat: ['main', 'Большой салат с тунцом', 's-t-salat', 'tuna:150:100:250 egg:55:55:110 tomato:150 cucumber:150 spinach:60 olives:30 oil:10:0:20 whole:0:0:120', 't-salat'],
  fasol: ['main', 'Фасоль с рисом и авокадо', 's-t-fasol', 'beans:60:40:110 rice:60:30:130 avocado:70 tomato:150 pepper:80', 't-fasol'],
  treska: ['main', 'Треска с картофелем и брокколи', 'ryba', 'cod:220:150:320 potato:300:150:500 broccoli:200 oil:10:0:20', 'Запеки картофель 20 минут при 200 °C, добавь рыбу ещё на 15. Брокколи припусти 4 минуты.'],
  indeyka: ['main', 'Индейка с булгуром', 'indeyka', 'turkey:170:100:260 bulgur:80:40:150 pepper:100 cucumber:120 oil:10:0:20', 'Булгур вари 12 минут, индейку обжарь кусочками 8–10 минут.'],
  svinina: ['main', 'Свиная вырезка с картофелем', 'kartofel', 'pork:170:110:250 potato:300:150:500 cabbage:200 oil:5:0:15', 'Вырезку медальонами жарь по 4 минуты с каждой стороны, картофель отвари.'],
  pechen: ['main', 'Печень с гречкой', 'pechen', 'liver:170:120:220 buck:80:40:150 carrot:80 tomato:120 oil:10:0:20', 'Печень с луком туши 7–8 минут, дольше нельзя: станет жёсткой. Хватит одного раза в неделю.'],
  nut: ['main', 'Рис с нутом и тофу', 'fasol', 'chick:50:30:80 tofu:200:100:350 rice:60:30:120 spinach:100 tomato:150 oil:5:0:15', 'Возьми варёный нут, прогрей с тофу и помидорами 7 минут, подай с рисом.'],
  vecher: ['snack', 'Кефир, ягоды и орехи', 's-t-vecher', 'kefir:300 straw:150 almond:25:0:40', 't-vecher'],
  curdbanana: ['snack', 'Творог с бананом', 'tvorog', 'curd0:200:100:300 banana:120 honey:0:0:20', 'Разомни вилкой и перемешай.'],
  koktejl: ['snack', 'Протеиновый коктейль и банан', 'protein', 'whey:30:15:45 milk:250 banana:120:120:240', 'Взбей в шейкере.'],
  yablo: ['snack', 'Яблоко и орехи', 'yabloko', 'apple:200 peanut:30:10:50', 'Можно взять с собой.'],
  yogurt: ['snack', 'Йогурт с хлопьями и ягодами', 'yogurt', 'yogurt:250 oats:30:0:70 blue:100 whey:0:0:30', 'Хлопья варить не нужно, дай постоять 10 минут.'],
  tost: ['snack', 'Хлеб с тунцом и огурцом', 'hleb', 'whole:60:30:120 tuna:80:40:150 cucumber:100', 'Разомни тунец вилкой, выложи на хлеб.'],
  sendvich: ['snack', 'Хлеб с индейкой', 'indeyka', 'whole:60:30:120 turkey:80:40:150 tomato:100', 'Запеки индейку заранее, нарежь тонко.'],
  tofusnack: ['snack', 'Тофу с хлебом', 'tofu', 'tofu:200:100:350 whole:50:0:120 pepper:100', 'Обжарь тофу кубиками до корочки, 6–7 минут.'],
};
for (const [id, dish] of Object.entries(DISHES)) DISHES[id] = { id, slot: dish[0], name: dish[1], art: dish[2], items: dish[3].split(' ').map(text => {
  const [food, base, low = base, high = base] = text.split(':');
  return { food, base: +base, low: +low, high: +high };
}), ...dish[4].startsWith('t-') ? { card: dish[4] } : { how: dish[4] } };
export const dishes = Object.values(DISHES);

const MEALS = { 3: [['Завтрак', 'morning'], ['Обед', 'main'], ['Ужин', 'main']], 4: [['Завтрак', 'morning'], ['Обед', 'main'], ['Перекус', 'snack'], ['Ужин', 'main']],
  5: [['Завтрак', 'morning'], ['Перекус', 'snack'], ['Обед', 'main'], ['Второй перекус', 'snack'], ['Ужин', 'main']] };
export const mealCount = (kcal, wanted) => wanted ?? (kcal < 1700 ? 3 : kcal < 2600 ? 4 : 5);

/** Подходит ли блюдо: без него самого и без того, чего человек не ест. Добавку, которую можно убрать целиком, просто не кладём. */
const banned = avoid => new Set(avoid.flatMap(key => AVOID[key][1]));
const suits = (dish, off) => dish.items.every(x => !off.has(x.food) || x.low === 0);
export const options = (slot, avoid) => { const off = banned(avoid); return dishes.filter(x => x.slot === slot && suits(x, off)); };

const step = food => food === 'egg' ? EGG : food === 'oil' ? 5 : 10;
const sum = (items, i) => items.reduce((total, x) => total + FOODS[x.food][i] * x.amount / 100, 0);
const facts = items => ({ protein: sum(items, 1), fat: sum(items, 2), carbs: sum(items, 3), kcal: sum(items, 4) });

/**
 * День из блюд picks под цель {kcal, protein, fat, carbs}. Граммы меняем по одному шагу, пока день приближается к цели,
 * и следим, чтобы порции не уходили далеко от обычных. Ответ: {meals: [{name, dish, items, ...}], total}.
 */
export function buildDay(goal, picks, avoid = []) {
  const off = banned(avoid), names = MEALS[picks.length], plates = picks.map(id => DISHES[id].items.filter(x => !off.has(x.food)).map(x => ({ ...x, amount: x.base })));
  const all = plates.flat(), loose = all.filter(x => x.high > x.low), usual = goal.kcal / Math.max(1, sum(all, 4));
  for (const x of loose) if (!['banana', 'egg'].includes(x.food)) x.high *= Math.min(1.7, Math.max(1, usual * 1.15)); // большому едоку и порции большие
  const miss = () => {
    const now = facts(all), part = key => (now[key] - goal[key]) / goal[key];
    // Белок ниже цели хуже, чем выше. Калории важнее всего
    return 30 * part('kcal') ** 2 + (part('protein') < 0 ? 12 : 3) * part('protein') ** 2 + 4 * part('fat') ** 2 + 4 * part('carbs') ** 2
      + 0.08 * loose.reduce((total, x) => total + ((x.amount - x.base * usual) / (x.high - x.low)) ** 2, 0);
  };
  let best = miss();
  for (let turn = 0; turn < 400; turn++) {
    let move = null;
    const attempt = change => { change.forEach(([x, by]) => { x.amount += by; }); const value = miss(); if (value < best - 1e-9 && change.every(([x]) => x.amount >= x.low && x.amount <= x.high)) [best, move] = [value, change]; change.forEach(([x, by]) => { x.amount -= by; }); };
    for (const x of loose) for (const sign of [1, -1]) attempt([[x, sign * step(x.food)]]);
    if (!move) for (const x of loose) for (const y of loose) if (x !== y) attempt([[x, step(x.food)], [y, -step(y.food)]]); // замена одного другим
    if (!move) break;
    move.forEach(([x, by]) => { x.amount += by; });
  }
  const meals = plates.map((items, i) => { const eaten = items.filter(x => x.amount > 0); return { name: names[i][0], dish: DISHES[picks[i]], items: eaten.map(x => [FOODS[x.food][0], amountText(x)]), ...facts(eaten) }; });
  return { meals, total: facts(all) };
}

const amountText = ({ food, amount }) => food === 'egg' ? `${amount / EGG} шт.` : DRINKS.includes(food) ? `${amount} мл` : `${amount} г`;

/** Хватает ли в дне белка и калорий: на сколько не дотянули, если заметно. */
export function shortage(total, goal) {
  const kcal = goal.kcal - total.kcal, protein = goal.protein - total.protein;
  return { kcal: kcal > goal.kcal * 0.05 ? Math.round(kcal / 10) * 10 : 0, protein: protein > goal.protein * 0.08 ? Math.round(protein / 5) * 5 : 0 };
}

/** Блюда на день: каждый день другие, без повторов. turn сдвигает выбор, если человек попросил другой день. */
export function pickDay(count, avoid, seed) {
  const used = new Set();
  return MEALS[count].map(([, slot], i) => {
    const list = options(slot, avoid);
    for (let n = 0; n < list.length; n++) { const { id } = list[(seed * (slot === 'main' ? 3 : 1) + i * 5 + n) % list.length]; if (!used.has(id)) { used.add(id); return id; } }
    return list[0].id;
  });
}

/** Следующее блюдо для замены: то, чего сегодня ещё нет. */
export function another(picks, i, avoid) {
  const list = options(DISHES[picks[i]].slot, avoid), at = list.findIndex(x => x.id === picks[i]);
  for (let n = 1; n < list.length; n++) { const { id } = list[(at + n) % list.length]; if (!picks.includes(id)) return id; }
  return picks[i];
}

// ---------- Разные дни ----------
const SWING = 0.14, MIN_CARBS = 100; // разница между днями: доля калорий; меньше 100 г углеводов в день отдыха не оставляем
/** Делит недельную норму: в тренировочный день больше углеводов, в день отдыха меньше, за неделю выходит столько же. null, если делить нечего. */
export function splitNorm(norm, trainings) {
  if (!(trainings >= 1 && trainings <= 6)) return null;
  const rest = 7 - trainings, floor = Math.max(norm.rest, 1200), room = Math.max(0, Math.min(norm.kcal - floor, (norm.carbs - MIN_CARBS) * 4));
  const swing = Math.min(norm.kcal * SWING, room * 7 / trainings), less = Math.round(swing * trainings / 7 / 20) * 5; // г углеводов
  if (less < 10) return null;
  const more = Math.round(less * rest / trainings / 5) * 5, day = grams => ({ ...norm, carbs: norm.carbs + grams, kcal: norm.kcal + grams * 4 });
  return { train: day(more), rest: day(-less), trainings };
}
