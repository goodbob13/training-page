// Готовый день под норму: блюда, подбор граммов, разные дни недели. Чистый расчёт, без экрана.
import { DIETS } from './diets.js';

// На 100 г сырого или сухого продукта: [название, белки, жиры, углеводы, ккал]. Цифры те же, что в карточках продуктов
export const FOODS = {
  beef: ['говядина', 18.6, 16, 0, 218], chicken: ['куриная грудка', 23.6, 1.9, 0, 113], turkey: ['грудка индейки', 23.6, 1.5, 0, 114], liver: ['говяжья печень', 17.9, 3.7, 5.3, 127],
  pork: ['свиная вырезка', 19.4, 7.1, 0, 142], salmon: ['лосось', 19.8, 6.3, 0, 142], cod: ['треска', 17.8, 0.7, 0, 82], tuna: ['тунец в собственном соку', 22.5, 0.7, 0, 96],
  mackerel: ['скумбрия', 18, 13.2, 0, 191], herring: ['сельдь', 19.1, 6.5, 0, 135], shrimp: ['креветки', 20, 1, 0, 90],
  egg: ['яйца', 12.7, 10.9, 0.7, 157], curd: ['творог 5%', 21, 5, 3, 145], curd0: ['нежирный творог', 22, 0.6, 3.3, 110], milk: ['молоко', 2.8, 3.2, 4.7, 58], kefir: ['нежирный кефир', 3, 0.05, 4, 31],
  yogurt: ['натуральный йогурт', 4.3, 2, 6.2, 60], cheese: ['твёрдый сыр', 23.2, 29.5, 0, 364], whey: ['сывороточный протеин', 78, 6, 7, 400], soyprot: ['соевый протеин', 80, 3, 3, 359],
  buck: ['гречка', 12.6, 3.3, 57.1, 308], rice: ['рис', 7, 1, 74, 333], oats: ['овсяные хлопья', 12.3, 6.2, 61.8, 352], pasta: ['макароны', 11, 1.3, 70.5, 338], bulgur: ['булгур', 12.3, 1.3, 70, 342], quinoa: ['киноа', 14.1, 6.1, 57.2, 368],
  potato: ['картофель', 2, 0.4, 16.3, 77], rye: ['ржаной хлеб', 4.7, 0.7, 49.8, 214], whole: ['цельнозерновой хлеб', 13.3, 4.2, 43.3, 265],
  beans: ['фасоль', 23.5, 0.8, 60, 333], lentil: ['чечевица', 24.6, 1.1, 63.4, 352], chick: ['нут', 20.5, 4.3, 63, 360], peas: ['горох', 20.5, 2, 49.5, 298], tofu: ['тофу', 8, 4.8, 1.9, 76],
  walnut: ['грецкие орехи', 16.2, 60.8, 11.1, 656], almond: ['миндаль', 18.6, 53.7, 13, 609], peanut: ['арахис', 26.3, 45.2, 9.9, 552], oil: ['оливковое масло', 0, 99.8, 0, 898], rape: ['рапсовое масло', 0, 99.9, 0, 899], olives: ['маслины', 0.8, 10.9, 6, 116],
  broccoli: ['брокколи', 2.8, 0.4, 6.6, 34], cabbage: ['капуста', 1.8, 0.1, 4.7, 28], beet: ['свёкла', 1.5, 0.1, 8.8, 42], carrot: ['морковь', 1.3, 0.1, 6.9, 35], spinach: ['шпинат', 2.9, 0.3, 2, 23], pepper: ['сладкий перец', 1.3, 0.1, 4.9, 26],
  tomato: ['помидоры', 1.1, 0.2, 3.8, 24], cucumber: ['огурцы', 0.8, 0.1, 2.5, 14], avocado: ['авокадо', 2, 14.6, 8.5, 160],
  apple: ['яблоко', 0.4, 0.4, 9.8, 47], orange: ['апельсин', 0.9, 0.2, 8.1, 43], banana: ['банан', 1.5, 0.5, 21, 96], straw: ['клубника', 0.8, 0.4, 7.5, 41], blue: ['черника', 1.1, 0.6, 7.6, 44], honey: ['мёд', 0.8, 0, 80, 328],
};
const DRINKS = ['milk', 'kefir'], EGG = 55;

/** Чего человек может не есть: [подпись, продукты]. */
export const AVOID = {
  meat: ['Красное мясо', ['beef', 'pork', 'liver']], bird: ['Птица', ['chicken', 'turkey']], fish: ['Рыба', ['salmon', 'cod', 'tuna', 'mackerel', 'herring', 'shrimp']], dairy: ['Молочное', ['curd', 'curd0', 'milk', 'kefir', 'yogurt', 'cheese', 'whey']],
  egg: ['Яйца', ['egg']], nuts: ['Орехи', ['walnut', 'almond', 'peanut']], beans: ['Бобовые', ['beans', 'lentil', 'chick', 'peas', 'tofu', 'soyprot']],
};

// Блюда: [приём, название, рисунок, состав, карточка с рецептом или как сделать].
// Состав: «продукт:сколько» или «продукт:сколько:от:до», если граммы можно менять под норму
const DISHES = {
  ovsyanka: ['morning', 'Овсянка с ягодами', 's-t-ovsyanka', 'oats:70:40:130 milk:250 whey:0:0:40 blue:100 walnut:15:0:30', 't-ovsyanka'],
  omlet: ['morning', 'Яичница с тостом и овощами', 's-t-omlet', 'egg:165:110:220 whole:60:30:120 tomato:150 cucumber:100 oil:5:0:10', 't-omlet'],
  tvorog: ['morning', 'Творог с ягодами и мёдом', 's-t-tvorog', 'curd:200:120:300 straw:150 honey:15:0:30 almond:15:0:30 whole:0:0:90', 't-tvorog'],
  buter: ['morning', 'Бутерброды с яйцом и сыром', 'yaichnica', 'whole:90:50:150 egg:110:55:165 cheese:20:15:40 cucumber:150', 'Яйца свари вкрутую за 9 минут, собери бутерброды.'],
  tofu: ['morning', 'Тофу с овощами и тостом', 'tofu', 'tofu:200:150:350 whole:70:40:140 pepper:100 tomato:150 oil:5:0:15', 'Разомни тофу, обжарь 5 минут с перцем и помидорами, посоли.'],
  kasha: ['morning', 'Овсянка на воде с бананом', 'ovsyanka', 'oats:80:40:140 banana:120 soyprot:0:0:40 honey:10:0:25', 'Вари хлопья 5–7 минут, добавь банан кружками. Протеин вмешай в готовую кашу.'],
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
  vecher: ['snack', 'Кефир, ягоды и орехи', 's-t-vecher', 'kefir:300 straw:150 almond:25:10:40', 't-vecher'],
  curdbanana: ['snack', 'Творог с бананом', 'tvorog', 'curd0:200:100:300 banana:120 honey:0:0:20', 'Разомни вилкой и перемешай.'],
  koktejl: ['snack', 'Протеиновый коктейль и банан', 'protein', 'whey:30:15:45 milk:250 banana:120:120:240', 'Взбей в шейкере.'],
  yablo: ['snack', 'Яблоко и орехи', 'yabloko', 'apple:200 peanut:30:10:50', 'Можно взять с собой.'],
  yogurt: ['snack', 'Йогурт с хлопьями и ягодами', 'yogurt', 'yogurt:250 oats:30:10:70 blue:100 whey:0:0:30', 'Хлопья варить не нужно, дай постоять 10 минут.'],
  tost: ['snack', 'Хлеб с тунцом и огурцом', 'hleb', 'whole:60:30:120 tuna:80:40:150 cucumber:100', 'Разомни тунец вилкой, выложи на хлеб.'],
  sendvich: ['snack', 'Хлеб с индейкой', 'indeyka', 'whole:60:30:120 turkey:80:40:150 tomato:100', 'Запеки индейку заранее, нарежь тонко.'],
  tofusnack: ['snack', 'Тофу с хлебом', 'tofu', 'tofu:200:100:350 whole:50:30:120 pepper:100', 'Обжарь тофу кубиками до корочки, 6–7 минут.'],
  // Блюда, которые появились ради диет, но подходят всем
  yogmed: ['morning', 'Йогурт с хлопьями, орехами и ягодами', 'yogurt', 'yogurt:250:200:350 oats:40:20:110 walnut:20:10:40 blue:100 whey:0:0:40', 'Смешай и дай постоять 10 минут.'],
  risyayco: ['morning', 'Рис с яйцом и шпинатом', 'ris', 'rice:70:40:140 egg:110:55:165 spinach:100 oil:5:0:10', 'Прогрей готовый рис со шпинатом, сверху яичница.'],
  risfish: ['morning', 'Рис с лососем и огурцом', 'losos', 'rice:70:40:140 salmon:100:60:180 cucumber:150', 'Лосось запеки 12 минут при 200 °C, подай с рисом.'],
  grechyayco: ['morning', 'Гречка с яйцом и овощами', 'grechka', 'buck:70:40:140 egg:110:55:165 spinach:80 tomato:100 oil:5:0:15', 'Свари гречку, сверху яичница и овощи.'],
  kartyayco: ['morning', 'Яичница с картофелем', 'yaichnica', 'egg:165:110:220 potato:250:100:450 pepper:100 oil:10:0:20', 'Отварной картофель обжарь с перцем, добавь яйца.'],
  fruktyayco: ['morning', 'Яйца, фрукты и миндаль', 'yayca', 'egg:110:55:220 banana:120:120:240 apple:150 almond:25:10:50', 'Яйца свари вкрутую, остальное готовить не нужно.'],
  rzhan: ['morning', 'Ржаной хлеб с сельдью и яйцом', 'rzhanoy', 'rye:90:50:170 herring:80:50:150 egg:55:55:110 cucumber:150', 'Собери бутерброды. Солёную сельдь вымочи в воде или молоке.'],
  skumbriya: ['main', 'Скумбрия с картофелем и свёклой', 'ryba', 'mackerel:150:100:220 potato:300:150:500 beet:150 rape:5:0:15', 'Скумбрию запеки 20 минут при 200 °C. Картофель и свёклу отвари.'],
  seld: ['main', 'Сельдь с картофелем и капустой', 'kartofel', 'herring:140:90:220 potato:300:150:500 cabbage:200 rye:0:0:100 rape:10:0:20', 'Капусту нарежь, помни и заправь маслом. Солёную сельдь вымочи.'],
  goroh: ['main', 'Индейка с горохом и капустой', 'goroh', 'turkey:150:100:260 peas:60:40:120 cabbage:200 carrot:100 rape:10:0:20', 'Горох вари до мягкости около часа, капусту с морковью потуши 15 минут.'],
  treskan: ['main', 'Треска с картофелем и морковью', 'ryba', 'cod:200:140:320 potato:300:150:500 carrot:100 cabbage:150 rape:10:5:25', 'Запеки всё вместе 30 минут при 200 °C, рыбу положи в середине.'],
  krevetki: ['main', 'Креветки с рисом и тофу', 'krevetka', 'shrimp:150:100:250 tofu:150:80:300 rice:70:40:150 cabbage:150 oil:5:0:15', 'Обжарь тофу и капусту 6 минут, креветки ещё 3.'],
  lososris: ['main', 'Лосось с рисом и огурцом', 'losos', 'salmon:160:110:260 rice:80:40:160 cucumber:150 carrot:80', 'Лосось запеки 12–15 минут при 200 °C.'],
  lososbul: ['main', 'Лосось с булгуром и овощами', 'losos', 'salmon:150:110:260 bulgur:80:40:150 tomato:150 cucumber:100 oil:10:5:30', 'Булгур вари 12 минут, лосось запеки, овощи заправь маслом.'],
  nutkur: ['main', 'Курица с нутом и шпинатом', 'golen', 'chicken:150:100:260 chick:70:40:130 spinach:100 pepper:100 oil:10:5:30', 'Курицу обжарь кусочками, добавь варёный нут и овощи на 5 минут.'],
  treskanut: ['main', 'Треска с фасолью и томатами', 'ryba', 'cod:200:140:320 beans:70:40:130 tomato:200 oil:15:5:30', 'Томаты с варёной фасолью туши 10 минут, рыбу положи сверху ещё на 10.'],
  steykkart: ['main', 'Говядина с картофелем и салатом', 'steyk', 'beef:160:110:240 potato:300:150:550 tomato:150 cucumber:100 oil:5:0:20', 'Картофель запеки, мясо жарь по 3–4 минуты с каждой стороны.'],
  steykris: ['main', 'Рис с говядиной, шпинатом и перцем', 'stejk-gril', 'rice:90:50:180 beef:150:100:230 spinach:100 pepper:100', 'Мясо обжарь полосками на сильном огне, овощи добавь на 3 минуты.'],
  kurkart: ['main', 'Курица с картофелем и брокколи', 'golen', 'chicken:170:110:280 potato:300:150:550 broccoli:200 oil:10:0:30', 'Запеки курицу с картофелем 35 минут при 200 °C, брокколи добавь в конце.'],
  kinoa: ['main', 'Курица с киноа и овощами', 'kinoa', 'chicken:170:110:260 quinoa:80:40:150 pepper:100 spinach:80 oil:5:0:15', 'Киноа промой и вари 15 минут, курицу обжарь.'],
  tofuris: ['main', 'Тофу с рисом и брокколи', 'tofu', 'tofu:300:200:500 rice:80:40:150 broccoli:200 peanut:0:0:40 oil:5:0:20', 'Тофу обжарь до корочки, добавь брокколи и ложку соевого соуса.'],
  chechbul: ['main', 'Чечевица с булгуром и тофу', 'chechevica', 'lentil:90:60:140 bulgur:50:30:110 tofu:100:80:300 tomato:150 pepper:100 oil:10:0:20', 'Чечевицу вари 20 минут, булгур 12, смешай с овощами и тофу.'],
  chechyayco: ['main', 'Чечевица с яйцом и сыром', 'chechevica', 'lentil:80:50:140 egg:110:55:165 cheese:20:15:50 tomato:150 rye:30:0:100', 'Чечевицу потуши с томатами, сверху яйцо и сыр.'],
  frukty: ['snack', 'Апельсин и миндаль', 'apelsin', 'orange:200 almond:25:10:50', 'Можно взять с собой.'],
  yabind: ['snack', 'Индейка и яблоко', 'indeyka', 'turkey:100:60:180 apple:200', 'Запеки индейку заранее, нарежь тонко.'],
  yogfr: ['snack', 'Йогурт с бананом', 'yogurt', 'yogurt:250:200:350 banana:120:120:240 whey:0:0:40', 'Банан нарежь, перемешай.'],
  tvoryab: ['snack', 'Творог с яблоком', 'tvorog', 'curd0:180:100:300 apple:200', 'Яблоко натри или нарежь, посыпь корицей.'],
  rzhkef: ['snack', 'Кефир, творог и ржаной хлеб', 'kefir', 'kefir:300 rye:50:30:120 curd0:100:80:250', 'Творог намажь на хлеб.'],
  soykok: ['snack', 'Соевый коктейль с бананом', 'protein', 'soyprot:35:20:60 banana:120:120:240', 'Взбей в шейкере с водой.'],
  hummus: ['snack', 'Нут с морковью и хлебом', 'morkov', 'chick:50:30:90 carrot:100 whole:40:20:100 oil:5:0:15', 'Варёный нут разомни с маслом и лимоном, ешь с хлебом и морковью.'],
  onigiri: ['snack', 'Рис с тунцом и огурцом', 'ris', 'rice:40:20:90 tuna:80:50:180 cucumber:100', 'Смешай готовый рис с тунцом, сверху огурец.'],
  // Только для кето и палео
  paleosneck: ['snack', 'Яйца, яблоко и миндаль', 'yayca', 'egg:110:55:165 apple:200 almond:15:10:40', 'Яйца свари вкрутую за 9 минут.', 1],
  omletavo: ['morning', 'Омлет с сыром и авокадо', 'yaichnica', 'egg:165:110:220 cheese:40:20:70 avocado:70:50:150 spinach:100 oil:10:0:25', 'Взбей яйца, жарь под крышкой 5 минут, в конце сыр и авокадо.', 1],
  ketotvorog: ['morning', 'Творог с орехами и черникой', 'tvorog', 'curd:200:120:300 walnut:30:15:60 blue:40', 'Перемешай творог с рублеными орехами.', 1],
  lososavo: ['morning', 'Лосось с яйцом и авокадо', 'losos', 'salmon:100:70:180 egg:110:55:165 avocado:70:50:150 cucumber:150 oil:5:0:20', 'Яйца свари, лосось запеки заранее, подай холодным.', 1],
  ketosteyk: ['main', 'Стейк с брокколи и авокадо', 'stejk-gril', 'beef:200:120:280 broccoli:150 avocado:70:30:150 oil:15:5:35', 'Стейк жарь по 3–4 минуты с каждой стороны, брокколи припусти.', 1],
  ketolosos: ['main', 'Лосось со шпинатом и авокадо', 'losos', 'salmon:200:120:280 spinach:150 avocado:80:50:150 oil:20:10:40', 'Лосось запеки 12–15 минут, шпинат прогрей с маслом.', 1],
  ketokur: ['main', 'Курица с сыром и капустой', 'golen', 'chicken:170:110:260 cheese:40:20:70 cabbage:200 oil:20:10:40', 'Капусту потуши, курицу запеки под сыром 25 минут.', 1],
  ketoskum: ['main', 'Скумбрия с салатом и маслинами', 'ryba', 'mackerel:200:120:260 cucumber:150 spinach:80 olives:40 oil:15:5:35', 'Скумбрию запеки 20 минут при 200 °C, салат заправь маслом.', 1],
  ketosyr: ['snack', 'Сыр, огурец и орехи', 'syr', 'cheese:40:20:80 walnut:25:10:50 cucumber:150', 'Можно взять с собой.', 1],
  ketoegg: ['snack', 'Яйца с маслинами', 'yayca', 'egg:110:55:165 olives:50:30:80 cucumber:100 oil:0:0:10', 'Яйца свари вкрутую за 9 минут.', 1],
  ketoavo: ['snack', 'Тунец с авокадо', 'avokado', 'tuna:100:50:200 avocado:80:50:150 oil:5:0:20', 'Разомни авокадо с тунцом и лимоном.', 1],
};
for (const [id, dish] of Object.entries(DISHES)) DISHES[id] = { id, slot: dish[0], name: dish[1], art: dish[2], items: dish[3].split(' ').map(text => {
  const [food, base, low = base, high = base] = text.split(':');
  return { food, base: +base, low: +low, high: +high };
}), lean: !!dish[5], ...dish[4].startsWith('t-') ? { card: dish[4] } : { how: dish[4] } };
export const dishes = Object.values(DISHES);

const MEALS = { 3: [['Завтрак', 'morning'], ['Обед', 'main'], ['Ужин', 'main']], 4: [['Завтрак', 'morning'], ['Обед', 'main'], ['Перекус', 'snack'], ['Ужин', 'main']],
  5: [['Завтрак', 'morning'], ['Перекус', 'snack'], ['Обед', 'main'], ['Второй перекус', 'snack'], ['Ужин', 'main']] };
// Окно 12–20 часов: завтрака нет
const WINDOW = { 3: [['Первый приём, 12:00', 'main'], ['Перекус, 16:00', 'snack'], ['Ужин, 19:30', 'main']], 4: [['Первый приём, 12:00', 'main'], ['Перекус, 14:30', 'snack'], ['Обед, 17:00', 'main'], ['Ужин, 19:30', 'main']] };
const planOf = diet => DIETS[diet]?.window ? WINDOW : MEALS;
/** Сколько раз в день можно есть при этой диете. */
export const mealChoices = diet => Object.keys(planOf(diet)).map(Number);
export const mealCount = (kcal, wanted, diet) => { const usual = kcal < 1700 ? 3 : kcal < 2600 ? 4 : 5, list = mealChoices(diet); return list.includes(wanted) ? wanted : Math.min(DIETS[diet]?.window ? (kcal < 2400 ? 3 : 4) : usual, list.at(-1)); };

/** Подходит ли блюдо: без него самого и без того, чего человек не ест. Добавку, которую можно убрать целиком, просто не кладём. */
const banned = (avoid, diet) => new Set([...avoid.flatMap(key => AVOID[key][1]), ...DIETS[diet]?.ban ?? []]);
const best = diet => (DIETS[diet]?.best ?? '').split(' ');
const suits = (dish, off) => dish.items.every(x => !off.has(x.food) || x.low === 0);
/** Подходящие блюда, сначала самые характерные для диеты. */
export function options(slot, avoid, diet) {
  const off = banned(avoid, diet), first = best(diet), list = dishes.filter(x => x.slot === slot && suits(x, off) && (!x.lean || first.includes(x.id)));
  return [...list.filter(x => first.includes(x.id)), ...list.filter(x => !first.includes(x.id))];
}
/** Можно ли собрать день: в каждый приём есть из чего выбрать. */
export const possible = (avoid, diet) => [...new Set(Object.values(planOf(diet)).flat().map(([, slot]) => slot))].every(slot => options(slot, avoid, diet).length > 1);

const step = food => food === 'egg' ? EGG : food === 'oil' ? 5 : 10;
const sum = (items, i) => items.reduce((total, x) => total + FOODS[x.food][i] * x.amount / 100, 0);
const facts = items => ({ protein: sum(items, 1), fat: sum(items, 2), carbs: sum(items, 3), kcal: sum(items, 4) });

/**
 * День из блюд picks под цель {kcal, protein, fat, carbs}. Граммы меняем по одному шагу, пока день приближается к цели,
 * и следим, чтобы порции не уходили далеко от обычных. Ответ: {meals: [{name, dish, items, ...}], total}.
 */
export function buildDay(goal, picks, avoid = [], diet = null) {
  const off = banned(avoid, diet), names = planOf(diet)[picks.length], plates = picks.map(id => DISHES[id].items.filter(x => !off.has(x.food)).map(x => ({ ...x, amount: x.base })));
  const all = plates.flat(), loose = all.filter(x => x.high > x.low), usual = goal.kcal / Math.max(1, sum(all, 4));
  for (const x of loose) if (!['banana', 'egg'].includes(x.food)) x.high *= Math.min(1.7, Math.max(1, usual * 1.15)); // большому едоку и порции большие
  const miss = () => {
    const now = facts(all), part = key => (now[key] - goal[key]) / Math.max(goal[key], key === 'carbs' ? goal.kcal * 0.04 : 1); // на кето углеводов мало, и пара граммов не должна решать всё
    // Белок ниже цели хуже, чем выше. Калории важнее всего. У подростков норма белка это нижняя граница: ради неё калории не урезаем
    return 30 * part('kcal') ** 2 + (part('protein') < 0 ? 12 : goal.teen ? 0.3 : 3) * part('protein') ** 2 + 4 * part('fat') ** 2 + 4 * part('carbs') ** 2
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
export function pickDay(count, avoid, seed, diet = null) {
  const used = new Set(), first = best(diet), plan = planOf(diet)[count];
  return plan.map(([, slot], i) => {
    const all = options(slot, avoid, diet), own = all.filter(x => first.includes(x.id)), list = own.length > plan.filter(x => x[1] === slot).length ? own : all;
    for (let n = 0; n < list.length; n++) { const { id } = list[(seed * (slot === 'main' ? 3 : 1) + i * 5 + n) % list.length]; if (!used.has(id)) { used.add(id); return id; } }
    return list[0].id;
  });
}

/** Следующее блюдо для замены: то, чего сегодня ещё нет. */
export function another(picks, i, avoid, diet = null) {
  const list = options(DISHES[picks[i]].slot, avoid, diet), at = list.findIndex(x => x.id === picks[i]);
  for (let n = 1; n < list.length; n++) { const { id } = list[(at + n) % list.length]; if (!picks.includes(id)) return id; }
  return picks[i];
}

// ---------- Разные дни ----------
const SWING = 0.14, MIN_CARBS = 100; // разница между днями: доля калорий; меньше 100 г углеводов в день отдыха не оставляем
/** trade: в день отдыха часть углеводов заменяют жиры. Делит недельную норму: в тренировочный день больше углеводов, в день отдыха меньше, за неделю выходит столько же. null, если делить нечего. */
export function splitNorm(norm, trainings, swing = SWING, trade = false) {
  if (!(trainings >= 1 && trainings <= 6)) return null;
  const rest = 7 - trainings, floor = Math.max(norm.rest, 1200), room = Math.max(0, Math.min(norm.kcal - floor, (norm.carbs - MIN_CARBS) * 4));
  const wide = Math.min(norm.kcal * swing, room * 7 / trainings), less = Math.round(wide * trainings / 7 / 20) * 5; // г углеводов
  if (less < 10) return null;
  const more = Math.round(less * rest / trainings / 5) * 5, extra = trade ? Math.round(less * 4 / 9 / 2 / 5) * 5 : 0, spare = Math.min(norm.fat * 0.2, extra * rest / trainings);
  const day = (carbs, fat) => ({ ...norm, carbs: norm.carbs + carbs, fat: norm.fat + fat, kcal: Math.round((norm.kcal + carbs * 4 + fat * 9) / 10) * 10 });
  return { train: day(more, -Math.round(spare / 5) * 5), rest: day(-less, Math.round(spare * trainings / rest / 5) * 5), trainings };
}
