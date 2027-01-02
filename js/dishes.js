// Блюда для меню на день. Чистые данные.
import { PRODUCTS } from './products.js';

// Блюдо: [приём, название, рисунок, состав, карточка с рецептом или как сделать].
// Состав: «продукт:сколько» или «продукт:сколько:от:до», если граммы можно менять под норму. «от» 0: без этого продукта блюдо тоже получится.
// Восклицательный знак: на продукте держится всё блюдо, заменить или убрать его нельзя.
// Название: {rice} «рис», {rice:т} «рисом», {beef:т|стейком} своё слово, пока продукт не заменили. Так название верно и после замены.
// В рецепте называем только то, что есть в составе: по составу мы ищем аллергены.
const TABLE = {
  ovsyanka: ['morning', '{oats:к} с {blue:т|ягодами}', 's-t-ovsyanka', 'oats:70:40:130 milk:250 whey:0:0:40 blue:100 walnut:15:0:30', 't-ovsyanka'],
  omlet: ['morning', 'Яичница с {whole:т|тостом} и овощами', 's-t-omlet', 'egg!:165:110:220 whole:60:30:120 tomato:150 cucumber:100 oil:5:0:10', 't-omlet'],
  tvorog: ['morning', '{curd} с {straw:т|ягодами} и {honey:т}', 's-t-tvorog', 'curd:200:120:300 straw:150 honey:15:0:30 almond:15:0:30 whole:0:0:90', 't-tvorog'],
  buter: ['morning', '{whole|Бутерброды} с {egg:т} и {cheese:т}', 'yaichnica', 'whole:90:50:150 egg:110:55:165 cheese:20:15:40 cucumber:150', 'Яйца свари вкрутую за 9 минут, собери бутерброды.'],
  tofu: ['morning', '{tofu} с овощами и {whole:т|тостом}', 'tofu', 'tofu:200:150:350 whole:70:40:140 pepper:100 tomato:150 oil:5:0:15', 'Разомни тофу, обжарь 5 минут с перцем и помидорами, посоли.'],
  kasha: ['morning', '{oats:к|Овсянка на воде} с {banana:т}', 'ovsyanka', 'oats:80:40:140 banana:120 soyprot:0:0:40 honey:10:0:25', 'Вари хлопья 5–7 минут, добавь банан кружками. Протеин вмешай в готовую кашу.'],
  grechka: ['main', '{buck} с {chicken:т} и салатом', 's-t-grechka', 'buck:80:40:150 chicken:170:100:260 tomato:120 cucumber:120 oil:10:5:20', 't-grechka'],
  steyk: ['main', '{rice} с {beef:т|стейком}', 's-t-ris-steyk', 'rice:90:40:150 beef:150:100:220 broccoli:200 oil:5:0:10', 't-ris-steyk'],
  losos: ['main', '{salmon} с {potato:т}', 's-t-losos', 'salmon:180:120:260 potato:300:150:500 spinach:100 oil:10:0:20 lemon:10:0:10', 't-losos'],
  samuray: ['main', '{rice} с {chicken:т} и овощами', 's-t-samuray', 'rice:80:40:150 chicken:170:100:260 spinach:80 carrot:80 pepper:80 olives:30 oil:5:0:15 soysauce:10:0:10', 't-samuray'],
  makarony: ['main', '{pasta} с {beef:т} и {tomato:т|томатами}', 's-t-makarony', 'pasta:100:50:160 beef:130:100:200 tomato:200 cheese:15:0:30 oil:5:0:10', 't-makarony'],
  chechevica: ['main', 'Суп с {lentil:т}', 's-t-chechevica', 'lentil:90:50:130 carrot:100 tomato:150 onion:40:0:40 rye:50:0:120 oil:10:0:20 lemon:10:0:10', 't-chechevica'],
  salat: ['main', 'Большой салат с {tuna:т}', 's-t-salat', 'tuna:150:100:250 egg:55:55:110 tomato:150 cucumber:150 spinach:60 olives:30 oil:10:0:20 lemon:10:0:10 whole:0:0:120', 't-salat'],
  fasol: ['main', '{beans} с {rice:т} и {avocado:т}', 's-t-fasol', 'beans:60:40:110 rice:60:30:130 avocado:70 tomato:150 pepper:80', 't-fasol'],
  treska: ['main', '{cod} с {potato:т} и {broccoli:т}', 'ryba', 'cod:220:150:320 potato:300:150:500 broccoli:200 oil:10:0:20', 'Запеки картофель 20 минут при 200 °C, добавь рыбу ещё на 15. Брокколи припусти 4 минуты.'],
  indeyka: ['main', '{turkey} с {bulgur:т}', 'indeyka', 'turkey:170:100:260 bulgur:80:40:150 pepper:100 cucumber:120 oil:10:0:20', 'Булгур вари 12 минут, индейку обжарь кусочками 8–10 минут.'],
  svinina: ['main', '{pork|Свиная вырезка} с {potato:т}', 'kartofel', 'pork:170:110:250 potato:300:150:500 cabbage:200 oil:5:0:15', 'Вырезку медальонами жарь по 4 минуты с каждой стороны, картофель отвари.'],
  pechen: ['main', '{liver} с {buck:т}', 'pechen', 'liver!:170:120:220 buck:80:40:150 carrot:80 tomato:120 onion:40:0:40 oil:10:0:20', 'Печень с луком туши 7–8 минут, дольше нельзя: станет жёсткой. Хватит одного раза в неделю.'],
  nut: ['main', '{rice} с {chick:т} и {tofu:т}', 'fasol', 'chick:50:30:80 tofu:200:100:350 rice:60:30:120 spinach:100 tomato:150 oil:5:0:15', 'Возьми варёный нут, прогрей с тофу и помидорами 7 минут, подай с рисом.'],
  vecher: ['snack', '{kefir}, {straw|ягоды} и {almond|орехи}', 's-t-vecher', 'kefir:300 straw:150 almond:25:10:40', 't-vecher'],
  curdbanana: ['snack', '{curd0} с {banana:т}', 'tvorog', 'curd0:200:100:300 banana:120 honey:0:0:20', 'Разомни вилкой и перемешай.'],
  koktejl: ['snack', 'Протеиновый коктейль и {banana}', 'protein', 'whey:30:15:45 milk:250 banana:120:120:240', 'Взбей в шейкере.'],
  yablo: ['snack', '{apple} и {peanut|орехи}', 'yabloko', 'apple:200 peanut:30:10:50', 'Можно взять с собой.'],
  yogurt: ['snack', '{yogurt} с хлопьями и {blue:т|ягодами}', 'yogurt', 'yogurt:250 oats!:30:10:70 blue:100 whey:0:0:30', 'Хлопья варить не нужно, дай постоять 10 минут.'],
  tost: ['snack', '{whole|Хлеб} с {tuna:т} и {cucumber:т}', 'hleb', 'whole:60:30:120 tuna:80:40:150 cucumber:100', 'Разомни тунец вилкой, выложи на хлеб.'],
  sendvich: ['snack', '{whole|Хлеб} с {turkey:т}', 'indeyka', 'whole:60:30:120 turkey:80:40:150 tomato:100', 'Запеки индейку заранее, нарежь тонко.'],
  tofusnack: ['snack', '{tofu} с {whole:т}', 'tofu', 'tofu:200:100:350 whole:50:30:120 pepper:100', 'Обжарь тофу кубиками до корочки, 6–7 минут.'],
  // Блюда, которые появились ради диет, но подходят всем
  yogmed: ['morning', '{yogurt} с хлопьями, {walnut:т|орехами} и {blue:т|ягодами}', 'yogurt', 'yogurt:250:200:350 oats!:40:20:110 walnut:20:10:40 blue:100 whey:0:0:40', 'Смешай и дай постоять 10 минут.'],
  risyayco: ['morning', '{rice} с {egg:т} и {spinach:т}', 'ris', 'rice:70:40:140 egg:110:55:165 spinach:100 oil:5:0:10', 'Прогрей готовый рис со шпинатом, сверху яичница.'],
  risfish: ['morning', '{rice} с {salmon:т} и {cucumber:т}', 'losos', 'rice:70:40:140 salmon:100:60:180 cucumber:150', 'Лосось запеки 12 минут при 200 °C, подай с рисом.'],
  grechyayco: ['morning', '{buck} с {egg:т} и овощами', 'grechka', 'buck:70:40:140 egg:110:55:165 spinach:80 tomato:100 oil:5:0:15', 'Свари гречку, сверху яичница и овощи.'],
  kartyayco: ['morning', 'Яичница с {potato:т}', 'yaichnica', 'egg!:165:110:220 potato:250:100:450 pepper:100 oil:10:0:20', 'Отварной картофель обжарь с перцем, добавь яйца.'],
  fruktyayco: ['morning', '{egg|Яйца}, фрукты и {almond}', 'yayca', 'egg:110:55:220 banana:120:120:240 apple:150 almond:25:10:50', 'Яйца свари вкрутую, остальное готовить не нужно.'],
  rzhan: ['morning', '{rye} с {herring:т} и {egg:т}', 'rzhanoy', 'rye:90:50:170 herring:80:50:150 egg:55:55:110 cucumber:150', 'Собери бутерброды. Солёную сельдь заранее вымочи в воде.'],
  skumbriya: ['main', '{mackerel} с {potato:т} и {beet:т}', 'ryba', 'mackerel:150:100:220 potato:300:150:500 beet:150 rape:5:0:15', 'Скумбрию запеки 20 минут при 200 °C. Картофель и свёклу отвари.'],
  seld: ['main', '{herring} с {potato:т} и {cabbage:т}', 'kartofel', 'herring:140:90:220 potato:300:150:500 cabbage:200 rye:0:0:100 rape:10:0:20', 'Капусту нарежь, помни и заправь маслом. Солёную сельдь вымочи в воде.'],
  goroh: ['main', '{turkey} с {peas:т} и {cabbage:т}', 'goroh', 'turkey:150:100:260 peas:60:40:120 cabbage:200 carrot:100 rape:10:0:20', 'Горох вари до мягкости около часа, капусту с морковью потуши 15 минут.'],
  treskan: ['main', '{cod} с {potato:т} и {carrot:т}', 'ryba', 'cod:200:140:320 potato:300:150:500 carrot:100 cabbage:150 rape:10:5:25', 'Запеки всё вместе 30 минут при 200 °C, рыбу положи в середине.'],
  krevetki: ['main', '{shrimp} с {rice:т} и {tofu:т}', 'krevetka', 'shrimp:150:100:250 tofu:150:80:300 rice:70:40:150 cabbage:150 oil:5:0:15', 'Обжарь тофу и капусту 6 минут, креветки ещё 3.'],
  lososris: ['main', '{salmon} с {rice:т} и {cucumber:т}', 'losos', 'salmon:160:110:260 rice:80:40:160 cucumber:150 carrot:80', 'Лосось запеки 12–15 минут при 200 °C.'],
  lososbul: ['main', '{salmon} с {bulgur:т} и овощами', 'losos', 'salmon:150:110:260 bulgur:80:40:150 tomato:150 cucumber:100 oil:10:5:30', 'Булгур вари 12 минут, лосось запеки, овощи заправь маслом.'],
  nutkur: ['main', '{chicken} с {chick:т} и {spinach:т}', 'golen', 'chicken:150:100:260 chick:70:40:130 spinach:100 pepper:100 oil:10:5:30', 'Курицу обжарь кусочками, добавь варёный нут и овощи на 5 минут.'],
  treskanut: ['main', '{cod} с {beans:т} и {tomato:т|томатами}', 'ryba', 'cod:200:140:320 beans:70:40:130 tomato:200 oil:15:5:30', 'Томаты с варёной фасолью туши 10 минут, рыбу положи сверху ещё на 10.'],
  steykkart: ['main', '{beef} с {potato:т} и салатом', 'steyk', 'beef:160:110:240 potato:300:150:550 tomato:150 cucumber:100 oil:5:0:20', 'Картофель запеки, мясо жарь по 3–4 минуты с каждой стороны.'],
  steykris: ['main', '{rice} с {beef:т}, {spinach:т} и {pepper:т}', 'stejk-gril', 'rice:90:50:180 beef:150:100:230 spinach:100 pepper:100', 'Мясо обжарь полосками на сильном огне, овощи добавь на 3 минуты.'],
  kurkart: ['main', '{chicken} с {potato:т} и {broccoli:т}', 'golen', 'chicken:170:110:280 potato:300:150:550 broccoli:200 oil:10:0:30', 'Запеки курицу с картофелем 35 минут при 200 °C, брокколи добавь в конце.'],
  kinoa: ['main', '{chicken} с {quinoa:т} и овощами', 'kinoa', 'chicken:170:110:260 quinoa:80:40:150 pepper:100 spinach:80 oil:5:0:15', 'Киноа промой и вари 15 минут, курицу обжарь.'],
  tofuris: ['main', '{tofu} с {rice:т} и {broccoli:т}', 'tofu', 'tofu:300:200:500 rice:80:40:150 broccoli:200 peanut:0:0:40 oil:5:0:20 soysauce:10:0:10', 'Тофу обжарь до корочки, добавь брокколи и ложку соевого соуса.'],
  chechbul: ['main', '{lentil} с {bulgur:т} и {tofu:т}', 'chechevica', 'lentil:90:60:140 bulgur:50:30:110 tofu:100:80:300 tomato:150 pepper:100 oil:10:0:20', 'Чечевицу вари 20 минут, булгур 12, смешай с овощами и тофу.'],
  chechyayco: ['main', '{lentil} с {egg:т} и {cheese:т}', 'chechevica', 'lentil:80:50:140 egg:110:55:165 cheese:20:15:50 tomato:150 rye:30:0:100', 'Чечевицу потуши с томатами, сверху яйцо и сыр.'],
  frukty: ['snack', '{orange} и {almond}', 'apelsin', 'orange:200 almond:25:10:50', 'Можно взять с собой.'],
  yabind: ['snack', '{turkey} и {apple}', 'indeyka', 'turkey:100:60:180 apple:200', 'Запеки индейку заранее, нарежь тонко.'],
  yogfr: ['snack', '{yogurt} с {banana:т}', 'yogurt', 'yogurt:250:200:350 banana:120:120:240 whey:0:0:40', 'Банан нарежь, перемешай.'],
  tvoryab: ['snack', '{curd0} с {apple:т}', 'tvorog', 'curd0:180:100:300 apple:200', 'Яблоко натри или нарежь и перемешай с творогом.'],
  rzhkef: ['snack', '{kefir}, {curd0} и {rye}', 'kefir', 'kefir:300 rye:50:30:120 curd0:100:80:250', 'Творог намажь на хлеб.'],
  soykok: ['snack', 'Растительный коктейль с {banana:т}', 'protein', 'soyprot!:35:20:60 banana:120:120:240', 'Взбей соевый протеин с бананом и водой.'],
  hummus: ['snack', '{chick} с {carrot:т} и {whole:т}', 'morkov', 'chick:50:30:90 carrot:100 whole:40:20:100 oil:5:0:15 lemon:10:0:10', 'Варёный нут разомни с маслом и лимонным соком, ешь с хлебом и морковью.'],
  onigiri: ['snack', '{rice} с {tuna:т} и {cucumber:т}', 'ris', 'rice:40:20:90 tuna:80:50:180 cucumber:100', 'Смешай готовый рис с тунцом, сверху огурец.'],
  // Крупы, рыба, супы и перекусы для разнообразия. Многие собраны без частых аллергенов
  pshenka: ['morning', '{millet:к} с {pumpkin:т}', 'psheno', 'millet:70:40:130 milk:250 pumpkin:150 honey:10:0:25 whey:0:0:40', 'Тыкву кубиками вари с молоком 10 минут, добавь промытое пшено и вари ещё 20. Протеин вмешай в готовую кашу.'],
  grechkasha: ['morning', '{buck:к} с {banana:т}', 'grechka', 'buck:70:40:130 milk:250 banana:120 honey:0:0:20 whey:0:0:40', 'Гречку свари на воде, залей тёплым молоком, сверху банан. Протеин вмешай в готовую кашу.'],
  riskasha: ['morning', '{rice:к} с {raspb:т}', 'malina', 'rice:70:40:130 cocomilk:250 raspb:120 peaprot:0:0:40 honey:10:0:25', 'Рис вари 15 минут на воде, влей напиток и вари ещё 5. Протеин вмешай в готовую кашу.'],
  mamalyga: ['morning', '{corngrits:к} с {feta:т} и {egg:т}', 'kukuruza', 'corngrits:70:40:130 feta:40:20:80 egg:110:55:165 tomato:150', 'Крупу вари 20–25 минут и часто мешай. Сверху брынза и варёное яйцо, рядом помидоры.'],
  syrniki: ['morning', 'Сырники с {raspb:т|ягодами}', 'smetana', 'curd!:220:150:320 egg!:55 semolina:30:20:60 cream:30:0:60 raspb:100 oil:5:0:10', 'Смешай творог, яйцо и манку, слепи сырники и жарь по 3–4 минуты с каждой стороны. Подай со сметаной и ягодами.'],
  shakshuka: ['morning', 'Шакшука с {whole:т}', 'pomidor', 'egg!:165:110:220 tomato!:200 pepper:100 onion:40:0:40 whole:60:30:140 oil:10:5:20', 'Лук, перец и помидоры туши 10 минут, вбей яйца и накрой крышкой на 5 минут.'],
  ovsyanoblin: ['morning', 'Овсяноблин с {cheese:т} и {tomato:т}', 'yaichnica', 'oats!:40:20:100 egg!:110:110:165 cheese:20:15:50 tomato:100 oil:5:0:10', 'Взбей яйца с хлопьями, жарь под крышкой по 3 минуты с каждой стороны. Внутрь сыр и помидоры.'],
  chiapud: ['morning', 'Чиа-пудинг с {raspb:т} и {banana:т}', 'malina', 'chia!:35:25:50 soymilk:250 raspb:120 banana:120:120:240 peaprot:0:0:40', 'Залей семена напитком с вечера и перемешай два раза. Утром добавь малину и банан.'],
  tostavo: ['morning', '{whole|Тост} с {avocado:т} и {egg:т}', 'avokado', 'whole:70:40:150 avocado:70:40:120 egg:110:55:165 cucumber:100', 'Авокадо разомни и намажь на хлеб, сверху яйцо.'],
  kartind: ['morning', '{potato} с {turkey:т} и {pepper:т}', 'kartofel', 'potato:250:150:450 turkey:120:80:220 pepper:100 oil:10:0:20', 'Отварной картофель обжарь с индейкой и перцем 8–10 минут.'],
  kinoakasha: ['morning', '{quinoa:к} с {apple:т}', 'kinoa', 'quinoa:70:40:130 cocomilk:250 apple:150 raisin:15:0:40 peaprot:0:0:40', 'Киноа промой, вари 15 минут на воде, влей напиток, добавь тёртое яблоко и изюм.'],
  borsch: ['main', 'Борщ с {beef:т}', 'svekla', 'beet!:120 beef:130:80:210 cabbage:100 potato:150:80:350 carrot:50 onion:40:0:40 tomato:60 cream:20:0:40 rye:50:0:130 oil:5:0:15', 'Мясо вари час. Свёклу, морковь, лук и помидоры потуши 15 минут, добавь в бульон с картофелем и капустой, вари ещё 15.'],
  uha: ['main', 'Суп с {trout:т} и {potato:т}', 'ryba', 'trout:200:140:300 potato:200:100:400 carrot:60 onion:40:0:40 millet:20:0:60 rye:40:0:130 oil:5:0:15', 'Картофель, морковь, лук и пшено вари 15 минут, добавь рыбу кусками ещё на 10.'],
  plov: ['main', 'Плов с {thigh:т}', 'ris', 'rice!:90:50:170 thigh:160:100:250 carrot:100 onion:50:0:50 tomato:120 oil:10:5:20', 'Обжарь курицу с луком и морковью 10 минут, всыпь рис, залей водой на палец выше и туши 20 минут под крышкой. Помидоры подай отдельно.'],
  perlovka: ['main', '{barley} с {veal:т} и {champ:т}', 'griby', 'barley:80:40:150 veal:170:110:270 champ:150 onion:40:0:40 cream:20:0:40 oil:10:0:20', 'Перловку вари 45 минут. Телятину с луком и грибами туши 20 минут, в конце добавь сметану.'],
  chili: ['main', 'Чили с {beef:т} и {beans:т}', 'fasol', 'beef:120:80:200 beans:60:40:110 corn:80 tomato:200 pepper:80 onion:40:0:40 rice:30:0:110', 'Обжарь мясо с луком, добавь помидоры, перец, кукурузу и варёную фасоль, туши 20 минут.'],
  lapsha: ['main', '{ricenoodle} с {chicken:т} и овощами', 'lapsha', 'ricenoodle:80:40:150 chicken:160:100:260 pepper:100 carrot:80 cabbage:80 soysauce:10:0:10 cashew:15:0:30 oil:5:0:15', 'Курицу и овощи обжарь полосками 8 минут, добавь готовую лапшу и соевый соус, сверху орехи.'],
  krolik: ['main', '{rabbit} с {potato:т} и {greenbean:т}', 'krolik', 'rabbit:170:110:260 potato:300:150:500 greenbean:150 oil:5:0:15', 'Кролика потуши 40 минут, картофель запеки, фасоль припусти 5 минут.'],
  forel: ['main', '{trout} с {rice:т} и {caulif:т}', 'cvetnaya', 'trout:190:130:300 rice:80:40:150 caulif:200 oil:10:5:25', 'Рыбу и капусту запеки 15 минут при 200 °C, подай с рисом.'],
  mintay: ['main', '{pollock} с {potato:т} и {greenpea:т}', 'struchki', 'pollock:230:150:340 potato:300:150:500 greenpea:80 carrot:80 oil:10:5:25', 'Минтай туши с морковью 15 минут, картофель отвари, горошек добавь в конце.'],
  kalmar: ['main', '{squid} с {rice:т} и {zucchini:т}', 'kalmar', 'squid:190:120:300 rice:80:40:150 zucchini:200 pepper:80 oil:10:5:25', 'Кабачок с перцем обжарь 7 минут, добавь кальмара кольцами на 2–3 минуты, не дольше.'],
  midii: ['main', '{pasta} с {mussel:т} и {tomato:т|томатами}', 'midii', 'pasta:90:50:160 mussel:250:150:380 tomato:200 cheese:20:0:40 oil:10:0:20', 'Томаты туши 10 минут, добавь мидии на 4 минуты и смешай с макаронами. Сверху сыр.'],
  indtykva: ['main', '{turkey} с {pumpkin:т} и {millet:т}', 'tykva', 'turkey:170:110:260 pumpkin:200 millet:70:40:140 oil:10:0:20', 'Тыкву и индейку запеки кусочками 30 минут при 200 °C, пшено промой и вари 20 минут.'],
  greksalat: ['main', 'Салат с {chicken:т} и {feta:т}', 'zelen', 'chicken:160:100:250 feta:40:20:80 tomato:150 cucumber:150 olives:30 oil:10:0:20 whole:60:0:140', 'Овощи нарежь крупно, добавь запечённую курицу, брынзу и маслины, заправь маслом.'],
  perecfarsh: ['main', 'Перец с {turkeymince:т} и {rice:т}', 'perec', 'pepper!:250 turkeymince:170:100:260 rice:60:30:140 onion:40:0:40 tomato:100 cream:20:0:40 oil:5:0:15', 'Смешай фарш, лук и полуготовый рис, начини перцы, залей тёртыми помидорами и туши 40 минут. Подай со сметаной.'],
  pastagrib: ['main', '{pasta} с {turkey:т} и {champ:т}', 'griby', 'pasta:90:50:160 turkey:160:100:250 champ:150 cream:30:0:60 oil:5:0:15', 'Индейку с грибами обжарь 10 минут, добавь сметану и готовые макароны.'],
  baranina: ['main', '{lamb} с {bulgur:т} и {eggplant:т}', 'baklazhan', 'lamb:160:100:240 bulgur:80:40:150 eggplant:150 tomato:100 oil:5:0:15', 'Баранину потуши час с помидорами, баклажан запеки 25 минут, булгур вари 12.'],
  kurbatat: ['main', '{chicken} с {batat:т} и {spinach:т}', 'batat', 'chicken:170:110:280 batat:300:150:500 spinach:100 oil:10:0:25', 'Батат и курицу запеки 30 минут при 200 °C, шпинат прогрей на сковороде 2 минуты.'],
  karri: ['main', 'Карри с {chick:т} и {spinach:т}', 'goroh', 'chick:80:50:130 cococream:80:40:130 spinach:100 tomato:150 rice:60:30:130 tofu:100:0:300 oil:0:0:15', 'Прогрей помидоры с кокосовым молоком и карри, добавь варёный нут, тофу и шпинат на 7 минут. Подай с рисом.'],
  kuskus: ['main', '{couscous} с {shrimp:т} и {zucchini:т}', 'krevetka', 'couscous:80:40:150 shrimp:180:110:290 zucchini:150 pepper:80 oil:10:5:25', 'Кускус залей кипятком на 5 минут. Овощи обжарь 6 минут, креветки ещё 3.'],
  sudak: ['main', '{zander} с {buck:т} и {sauer:т}', 'kapusta', 'zander:210:140:320 buck:80:40:150 sauer:150 oil:10:0:25', 'Рыбу обжарь по 4 минуты с каждой стороны, гречку вари 15 минут.'],
  grechgrib: ['main', '{buck} с {champ:т} и {egg:т}', 'griby', 'buck:80:50:150 champ:200 egg:110:55:165 onion:40:0:40 oil:10:0:20 cheese:20:0:50', 'Грибы с луком обжарь 10 минут, смешай с гречкой, сверху яйцо и сыр.'],
  grushfund: ['snack', '{pear} и {hazel}', 'grusha', 'pear:200 hazel:25:10:50', 'Можно взять с собой.'],
  mandkesh: ['snack', '{mandarin} и {cashew}', 'apelsin', 'mandarin:200 cashew:25:10:50', 'Можно взять с собой.'],
  hlebind: ['snack', '{ricecake} с {turkey:т} и {cucumber:т}', 'hlebcy', 'ricecake:40:20:90 turkey:90:50:170 cucumber:100', 'Запеки индейку заранее, нарежь тонко и выложи на хлебцы.'],
  hlebpb: ['snack', '{ricecake} с {pb:т} и {banana:т}', 'hlebcy', 'ricecake:40:20:90 pb:25:15:50 banana:120:120:240', 'Намажь пасту на хлебцы, сверху банан кружками.'],
  soyogmal: ['snack', '{soyyog} с {raspb:т}', 'yogurt', 'soyyog:250:200:350 raspb:120 peaprot:0:0:40 pumpseed:15:0:30', 'Перемешай и посыпь семечками.'],
  yabsem: ['snack', '{apple} и {pumpseed}', 'semechki', 'apple:200 pumpseed:30:10:50', 'Можно взять с собой.'],
  smuzi: ['snack', 'Смузи с {straw:т} и {banana:т}', 'yagody', 'soymilk:250 straw:150 banana:120:120:240 peaprot:20:0:50', 'Взбей всё блендером.'],
  finik: ['snack', '{dates} и {almond}', 'suhofrukty', 'dates:40:20:70 almond:25:10:50', 'Можно взять с собой.'],
  lepkur: ['snack', '{corntort} с {chicken:т} и {pepper:т}', 'lepyoshka', 'corntort:60:30:120 chicken:90:50:170 pepper:100', 'Курицу обжарь полосками, заверни с перцем в лепёшку.'],
  syrvin: ['snack', '{cheese} и {grape}', 'vinograd', 'cheese!:40:20:70 grape:150', 'Можно взять с собой.'],
  tvorpersik: ['snack', '{curd0} с {peach:т}', 'persik', 'curd0:200:100:300 peach:200', 'Персик нарежь и перемешай с творогом.'],
  // Только для кето и палео
  paleosneck: ['snack', '{egg|Яйца}, {apple} и {almond}', 'yayca', 'egg:110:55:165 apple:200 almond:15:10:40', 'Яйца свари вкрутую за 9 минут.', 1],
  omletavo: ['morning', 'Омлет с {cheese:т} и {avocado:т}', 'yaichnica', 'egg!:165:110:220 cheese:40:20:70 avocado:70:50:150 spinach:100 oil:10:0:25', 'Взбей яйца, жарь под крышкой 5 минут, в конце сыр и авокадо.', 1],
  ketotvorog: ['morning', '{curd} с {walnut:т|орехами} и {blue:т}', 'tvorog', 'curd:200:120:300 walnut:30:15:60 blue:40', 'Перемешай творог с рублеными орехами.', 1],
  lososavo: ['morning', '{salmon} с {egg:т} и {avocado:т}', 'losos', 'salmon:100:70:180 egg:110:55:165 avocado:70:50:150 cucumber:150 oil:5:0:20', 'Яйца свари, лосось запеки заранее, подай холодным.', 1],
  ketosteyk: ['main', '{beef|Стейк} с {broccoli:т} и {avocado:т}', 'stejk-gril', 'beef:200:120:280 broccoli:150 avocado:70:30:150 oil:15:5:35', 'Стейк жарь по 3–4 минуты с каждой стороны, брокколи припусти.', 1],
  ketolosos: ['main', '{salmon} с {spinach:т} и {avocado:т}', 'losos', 'salmon:200:120:280 spinach:150 avocado:80:50:150 oil:20:10:40', 'Лосось запеки 12–15 минут, шпинат прогрей с маслом.', 1],
  ketokur: ['main', '{chicken} с {cheese:т} и {cabbage:т}', 'golen', 'chicken:170:110:260 cheese:40:20:70 cabbage:200 oil:20:10:40', 'Капусту потуши, курицу запеки под сыром 25 минут.', 1],
  ketoskum: ['main', '{mackerel} с {cucumber:т} и {olives:т}', 'ryba', 'mackerel:200:120:260 cucumber:150 spinach:80 olives:40 oil:15:5:35', 'Скумбрию запеки 20 минут при 200 °C, овощи заправь маслом.', 1],
  ketosyr: ['snack', '{cheese}, {cucumber} и {walnut|орехи}', 'syr', 'cheese:40:20:80 walnut:25:10:50 cucumber:150', 'Можно взять с собой.', 1],
  ketoegg: ['snack', '{egg|Яйца} с {olives:т}', 'yayca', 'egg:110:55:165 olives:50:30:80 cucumber:100 oil:0:0:10', 'Яйца свари вкрутую за 9 минут.', 1],
  ketoavo: ['snack', '{tuna} с {avocado:т}', 'avokado', 'tuna:100:50:200 avocado:80:50:150 oil:5:0:20 lemon:10:0:10', 'Разомни авокадо с тунцом и лимонным соком.', 1],
};

/** id → {id, slot, title, art, items: [{food, base, low, high, core}], lean, card или how}. lean: только для кето и палео. */
export const DISHES = {};
for (const [id, [slot, title, art, items, how, lean]] of Object.entries(TABLE)) {
  DISHES[id] = { id, slot, title, art, lean: !!lean, ...how.startsWith('t-') ? { card: how } : { how }, items: items.split(' ').map(text => {
    const [food, base, low = base, high = base] = text.split(':');
    return { food: food.replace('!', ''), core: food.endsWith('!'), base: +base, low: +low, high: +high };
  }) };
}
export const dishes = Object.values(DISHES);

const PORRIDGE = { oats: 'овсянка', millet: 'пшённая каша', buck: 'гречневая каша', rice: 'рисовая каша', corngrits: 'кукурузная каша', semolina: 'манная каша', barley: 'перловая каша', yachka: 'ячневая каша', quinoa: 'каша из киноа', bulgur: 'каша из булгура' };
const GONE = '\u0001';
/** Название блюда. now(food): что на самом деле лежит вместо этого продукта, undefined: убрали, тогда из названия он тоже уходит. */
export function titleOf(dish, now = food => food) {
  let text = dish.title.replace(/\{(\w+)(?::(.))?(?:\|([^}]+))?\}/gu, (_, food, form, own) => {
    const real = now(food), x = PRODUCTS[real];
    if (!x) return GONE;
    if (own && real === food) return own;
    return form === 'т' ? x.by : form === 'к' ? PORRIDGE[real] ?? x.title : x.title;
  });
  if (text.includes(GONE)) {
    text = text.replace(new RegExp(`^${GONE} с `), 'блюдо с ').replace(new RegExp(`(, | и )${GONE}`, 'g'), '').replace(new RegExp(`${GONE}(, | и )`, 'g'), '').replace(new RegExp(` с ${GONE}|${GONE}`, 'g'), '').trim();
    if (!text.includes(' и ')) text = text.replace(/, (?=[^,]*$)/, ' и ');
  }
  text = text.replace(/ с (?=(\p{L}{2}))/gu, (_, next) => /^([сзшж][^аеёиоуыэюяьъ]|щ)/.test(next) ? ' со ' : ' с ');
  return text && text[0].toUpperCase() + text.slice(1);
}
for (const dish of dishes) dish.name = titleOf(dish);
/** Блюда, у которых рецепт лежит в этой карточке базы. */
export const dishByCard = card => dishes.find(x => x.card === card);
