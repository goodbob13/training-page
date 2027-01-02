// Продукты для меню: состав, аллергены, чем можно заменить. Чистые данные и расчёт, без экрана.
// Цифры на 100 г сырого или сухого продукта. Источники: та же таблица, что у карточек в базе, а чего в ней нет, взято из USDA SR Legacy.
// Звёздочка в конце: у разных марок цифры отличаются, взята обычная этикетка.

/**
 * Аллергены: [название, рисунок, где ещё прячется, другие слова для поиска].
 * Это список из техрегламента ТР ТС 022/2011, пункт 14 части 4.4, его обязаны указывать на упаковке. Аспартама и люпина нет, потому что в наших продуктах их не бывает.
 * Лактоза отдельно от молока: при её непереносимости безлактозное можно, а при аллергии на молоко нельзя никакое. Цитрусовые добавили сами.
 */
export const ALLERGENS = {
  milk: ['Молоко', 'moloko', 'Козье молоко тоже не подходит. Молоко бывает в хлебе, колбасе, соусах и шоколаде.', 'молочное казеин сыворотка лактоглобулин'],
  lactose: ['Лактоза', 'kefir', 'Это про тех, кто плохо переносит молоко, а не про аллергию. Твёрдый сыр и безлактозное молоко остаются.', 'непереносимость лактозы безлактозное'],
  gluten: ['Глютен', 'hleb', 'Пшеница, рожь, ячмень и овёс. При целиакии остальные крупы тоже бери с надписью «без глютена».', 'клейковина целиакия пшеница рожь ячмень мука'],
  egg: ['Яйца', 'yayca', 'Бывают в выпечке, майонезе, лапше и хлебе без глютена.', 'яйцо белок альбумин'],
  nuts: ['Орехи', 'orehi', 'Грецкие, миндаль, фундук, кешью, фисташки, кедровые. Арахис отмечай отдельно.', 'орех древесные орехи'],
  peanut: ['Арахис', 'arahis', 'Бывает в батончиках, соусах и смесях орехов.', 'земляной орех арахисовая паста'],
  soy: ['Соя', 'tofu', 'Тофу, соевый соус, соевый протеин. Соевый лецитин бывает в шоколаде и обычном протеине.', 'соевый лецитин соевое'],
  fish: ['Рыба', 'ryba', 'Бывает в соусах и паштетах.', 'рыбное'],
  shell: ['Ракообразные', 'krevetka', 'Креветки, крабы, раки. Крабовые палочки делают из рыбы, но краб в них тоже бывает.', 'креветки крабы раки морепродукты'],
  mollusc: ['Моллюски', 'midii', 'Мидии, кальмары, гребешки, устрицы, осьминоги.', 'морепродукты устрицы кальмары мидии'],
  sesame: ['Кунжут', 'semechki', 'Бывает на хлебе, в хумусе, халве и тахини.', 'сезам тахини'],
  mustard: ['Горчица', 'gorchica', 'Бывает в майонезе, заправках и маринадах.', 'горчичное'],
  celery: ['Сельдерей', 'selderey', 'Бывает в бульонных кубиках и приправах.', 'корень сельдерея'],
  sulfite: ['Сульфиты', 'suhofrukty', 'Консервант E220–E228: бывает в сухофруктах, вине и сушёных овощах.', 'диоксид серы е220 e220 консервант'],
  citrus: ['Цитрусовые', 'limon', 'Апельсин, мандарин, грейпфрут и лимон, в том числе сок в заправке.', 'цитрус апельсин лимон'],
};

/** Что это за продукт. Порядок задаёт разделы списка. */
export const KINDS = {
  red: 'Мясо', bird: 'Птица', fish: 'Рыба', sea: 'Морепродукты', egg: 'Яйца', curd: 'Творог', sour: 'Кефир, йогурт, сметана', milk: 'Молоко и растительные напитки', cheese: 'Сыр', powder: 'Протеин',
  side: 'Крупы и макароны', root: 'Картофель и батат', bread: 'Хлеб и хлебцы', bean: 'Бобовые', soy: 'Соя и тофу', veg: 'Овощи, грибы, зелень', fruit: 'Фрукты', berry: 'Ягоды', dried: 'Сухофрукты',
  nut: 'Орехи', seed: 'Семена', oil: 'Масла', rich: 'Авокадо и маслины', sweet: 'Сладкое', sauce: 'Соусы и приправы',
};

// id: название, белки, жиры, углеводы, ккал, вид, рисунок, «кто/что | с кем/чем» для названия блюда (если первое совпадает с названием, его нет),
// аллергены, что может попасть следами, другие слова для поиска
const TABLE = `
beef: говядина, 18.6, 16, 0, 218, red, steyk, говядиной, , , стейк фарш
veal: телятина, 19.7, 2, 0, 97, red, steyk, телятиной
lamb: баранина, 19.8, 9.6, 0, 166, red, stejk-gril, бараниной, , , ягнятина
rabbit: кролик, 21.2, 11, 0, 183, red, krolik, кроликом, , , крольчатина
pork: свиная вырезка, 19.4, 7.1, 0, 142, red, stejk-gril, свинина|свининой, , , свинина
liver: говяжья печень, 17.9, 3.7, 5.3, 127, red, pechen, печень|печенью, , , печёнка субпродукты
chicken: куриная грудка, 23.6, 1.9, 0, 113, bird, file, курица|курицей, , , курица филе
thigh: куриное бедро без кожи, 19.7, 4.1, 0, 121, bird, golen, курица|курицей, , , курица окорочок бёдра
turkey: грудка индейки, 23.6, 1.5, 0, 114, bird, indeyka, индейка|индейкой, , , индейка филе
turkeymince: фарш из индейки, 20, 8, 0.5, 161, bird, indeyka, фарш из индейки|фаршем из индейки, , , котлеты
duck: утка без кожи, 18.3, 6, 0.9, 135, bird, golen, утка|уткой
salmon: лосось, 19.8, 6.3, 0, 142, fish, losos, лососем, fish, , сёмга красная рыба
trout: форель, 19.2, 2.1, 0, 97, fish, losos, форелью, fish, , красная рыба
pinksalmon: горбуша, 20.5, 6.5, 0, 140, fish, losos, горбушей, fish, , красная рыба
cod: треска, 17.8, 0.7, 0, 82, fish, ryba, треской, fish, , белая рыба
pollock: минтай, 15.9, 0.9, 0, 72, fish, ryba, минтаем, fish, , белая рыба
hake: хек, 16.6, 2.2, 0, 86, fish, ryba, хеком, fish, , белая рыба
zander: судак, 18.4, 1.1, 0, 84, fish, ryba, судаком, fish, , белая рыба
perch: морской окунь, 18.2, 3.3, 0, 103, fish, ryba, окунь|окунем, fish
flounder: камбала, 15.7, 3, 0, 90, fish, ryba, камбалой, fish
tuna: тунец в собственном соку, 22.5, 0.7, 0, 96, fish, ryba, тунец|тунцом, fish, , консервы
mackerel: скумбрия, 18, 13.2, 0, 191, fish, ryba, скумбрией, fish
herring: сельдь, 19.1, 6.5, 0, 135, fish, ryba, сельдью, fish, , селёдка
sardine: сардины в масле, 24.1, 13.9, 0, 221, fish, ryba, сардины|сардинами, fish, , консервы
shrimp: креветки, 20, 1, 0, 90, sea, krevetka, креветками, shell, mollusc fish
crab: мясо краба, 18.2, 1, 0, 82, sea, krevetka, краб|крабом, shell, mollusc fish
squid: кальмар, 18, 2.2, 2, 100, sea, kalmar, кальмаром, mollusc, shell fish
mussel: мидии, 11.5, 2, 3.3, 77, sea, midii, мидиями, mollusc, shell fish
scallop: морские гребешки, 12.1, 0.5, 3.2, 69, sea, midii, гребешки|гребешками, mollusc, shell fish
egg: яйца, 12.7, 10.9, 0.7, 157, egg, yayca, яйцо|яйцом, egg, , яичница омлет
curd: творог 5%, 21, 5, 3, 145, curd, tvorog, творог|творогом, milk lactose
curd0: нежирный творог, 22, 0.6, 3.3, 110, curd, tvorog, творог|творогом, milk lactose, , обезжиренный
curd9: творог 9%, 18, 9, 3, 169, curd, tvorog, творог|творогом, milk lactose
ricotta: рикотта, 11.3, 13, 3, 174, curd, tvorog, рикоттой, milk lactose
kefir: нежирный кефир, 3, 0.05, 4, 31, sour, kefir, кефир|кефиром, milk lactose
yogurt: натуральный йогурт, 4.3, 2, 6.2, 60, sour, yogurt, йогурт|йогуртом, milk lactose
cream: сметана 10%, 2.7, 10, 3.9, 119, sour, smetana, сметана|сметаной, milk lactose
soyyog: соевый йогурт, 2.6, 1.8, 9.7, 66, sour, yogurt, соевым йогуртом, soy, nuts, растительный йогурт*
milk: молоко, 2.8, 3.2, 4.7, 58, milk, moloko, молоком, milk lactose, , коровье
lfmilk: безлактозное молоко, 3, 1.5, 4.8, 45, milk, moloko, безлактозным молоком, milk*
soymilk: соевый напиток, 2.9, 1.7, 3.3, 41, milk, napitok, соевым напитком, soy, nuts, соевое молоко растительное*
oatmilk: овсяный напиток, 1, 1, 8, 47, milk, napitok, овсяным напитком, gluten, nuts soy, овсяное молоко растительное*
ricemilk: рисовый напиток, 0.3, 1, 9.2, 47, milk, napitok, рисовым напитком, , nuts soy, рисовое молоко растительное*
cocomilk: кокосовый напиток, 0.2, 2.1, 2.9, 31, milk, kokos, кокосовым напитком, , nuts soy, кокосовое молоко растительное*
almondmilk: миндальный напиток, 0.4, 1, 1.3, 15, milk, napitok, миндальным напитком, nuts, soy, миндальное молоко растительное*
cheese: твёрдый сыр, 23.2, 29.5, 0, 364, cheese, syr, сыр|сыром, milk
feta: брынза, 22.1, 19.2, 0.4, 262, cheese, syr, брынзой, milk lactose, , фета сыр рассольный
adyg: адыгейский сыр, 19.8, 19.8, 1.5, 264, cheese, syr, адыгейским сыром, milk lactose
mozz: моцарелла, 22.2, 22.3, 2.2, 300, cheese, syr, моцареллой, milk lactose, , сыр
whey: сывороточный протеин, 78, 6, 7, 400, powder, protein, протеин|протеином, milk lactose, soy, вей*
soyprot: соевый протеин, 80, 3, 3, 359, powder, protein, соевым протеином, soy, milk, изолят*
peaprot: гороховый протеин, 80, 7, 3, 395, powder, protein, гороховым протеином, , soy milk, растительный протеин*
buck: гречка, 12.6, 3.3, 57.1, 308, side, grechka, гречкой, , gluten, гречневая крупа
rice: рис, 7, 1, 74, 333, side, ris, рисом, , gluten, бурый белый
oats: овсяные хлопья, 12.3, 6.2, 61.8, 352, side, ovsyanka, овсянка|овсянкой, gluten, , овсянка геркулес
millet: пшено, 11.5, 3.3, 66.5, 342, side, psheno, пшеном, , gluten, пшёнка
barley: перловка, 9.3, 1.1, 66.9, 315, side, perlovka, перловкой, gluten, , перловая крупа
yachka: ячневая крупа, 10, 1.3, 65.4, 313, side, perlovka, ячка|ячкой, gluten, , ячка
semolina: манка, 10.3, 1, 70.6, 333, side, ris, манкой, gluten, , манная крупа
corngrits: кукурузная крупа, 8.3, 1.2, 71, 328, side, psheno, кукурузная каша|кукурузной кашей, , gluten, полента мамалыга
bulgur: булгур, 12.3, 1.3, 70, 342, side, kinoa, булгуром, gluten, , пшеничная крупа
couscous: кускус, 12.8, 0.6, 77.4, 376, side, kinoa, кускусом, gluten
quinoa: киноа, 14.1, 6.1, 57.2, 368, side, kinoa, киноа, , gluten
pasta: макароны, 11, 1.3, 70.5, 338, side, makarony, макаронами, gluten, egg, паста спагетти
gfpasta: макароны без глютена, 7.5, 2.1, 79.3, 357, side, makarony, макаронами без глютена, , egg soy, кукурузная паста безглютеновые
ricenoodle: рисовая лапша, 6, 0.6, 80.2, 364, side, lapsha, рисовой лапшой, , gluten, фунчоза
potato: картофель, 2, 0.4, 16.3, 77, root, kartofel, картофелем, , , картошка пюре
batat: батат, 1.6, 0.05, 17.1, 75, root, batat, бататом, , , сладкий картофель
rye: ржаной хлеб, 4.7, 0.7, 49.8, 214, bread, rzhanoy, ржаным хлебом, gluten, milk soy sesame, чёрный
whole: цельнозерновой хлеб, 13.3, 4.2, 43.3, 265, bread, hleb, хлеб|хлебом, gluten, milk soy sesame egg, тост
lavash: лаваш, 9.1, 1.2, 55.7, 275, bread, lepyoshka, лавашом, gluten, milk sesame, пита лепёшка
gfbread: хлеб без глютена, 7.3, 9.3, 49.1, 309, bread, hleb, хлебом без глютена, , egg milk soy sesame, безглютеновый*
ricecake: рисовые хлебцы, 6, 1, 69, 310, bread, hlebcy, рисовыми хлебцами, , gluten sesame
corntort: кукурузная лепёшка, 5.7, 2.9, 44.6, 218, bread, lepyoshka, кукурузной лепёшкой, , gluten, тортилья
beans: фасоль, 23.5, 0.8, 60, 333, bean, fasol, фасолью
lentil: чечевица, 24.6, 1.1, 63.4, 352, bean, chechevica, чечевицей, , gluten
chick: нут, 20.5, 4.3, 63, 360, bean, goroh, нутом, , gluten, турецкий горох хумус
peas: горох, 20.5, 2, 49.5, 298, bean, goroh, горохом
tofu: тофу, 8, 4.8, 1.9, 76, soy, tofu, тофу, soy, , соевый сыр*
tempeh: темпе, 20.3, 10.8, 7.6, 192, soy, tofu, темпе, soy, gluten, соевые бобы
edamame: эдамаме, 11.2, 4.7, 7.6, 109, soy, struchki, эдамаме, soy, , соевые бобы
broccoli: брокколи, 2.8, 0.4, 6.6, 34, veg, brokkoli, брокколи
caulif: цветная капуста, 2.5, 0.3, 4.2, 30, veg, cvetnaya, цветной капустой
cabbage: капуста, 1.8, 0.1, 4.7, 28, veg, kapusta, капустой, , , белокочанная
sauer: квашеная капуста, 1.8, 0.1, 3, 23, veg, kapusta, квашеной капустой
spinach: шпинат, 2.9, 0.3, 2, 23, veg, shpinat, шпинатом
lettuce: листовой салат, 1.5, 0.2, 2, 16, veg, zelen, листовым салатом, , , зелень
greens: укроп и петрушка, 3, 0.5, 7, 45, veg, zelen, зелень|зеленью, , , зелень
tomato: помидоры, 1.1, 0.2, 3.8, 24, veg, pomidor, помидорами, , , томаты
cucumber: огурцы, 0.8, 0.1, 2.5, 14, veg, ogurec, огурец|огурцом
pickle: солёные огурцы, 0.8, 0.1, 1.7, 13, veg, ogurec, солёным огурцом, , mustard, маринованные
pepper: сладкий перец, 1.3, 0.1, 4.9, 26, veg, perec, перец|перцем, , , болгарский
carrot: морковь, 1.3, 0.1, 6.9, 35, veg, morkov, морковью, , , морковка
beet: свёкла, 1.5, 0.1, 8.8, 42, veg, svekla, свёклой, , , свекла бурак
onion: репчатый лук, 1.4, 0.2, 8.2, 41, veg, luk, луком
zucchini: кабачок, 0.6, 0.3, 4.6, 24, veg, kabachok, кабачком, , , цукини
eggplant: баклажан, 1.2, 0.1, 4.5, 24, veg, baklazhan, баклажаном
pumpkin: тыква, 1, 0.1, 4.4, 23, veg, tykva, тыквой
radish: редис, 1.2, 0.1, 3.4, 20, veg, redis, редисом, , , редиска
celery: стебель сельдерея, 0.9, 0.1, 2.1, 13, veg, selderey, сельдерей|сельдереем, celery
asparagus: спаржа, 1.9, 0.1, 3.1, 21, veg, struchki, спаржей
greenbean: стручковая фасоль, 2.5, 0.3, 3, 23, veg, struchki, стручковой фасолью
greenpea: зелёный горошек, 5, 0.2, 8.3, 55, veg, struchki, зелёным горошком
corn: кукуруза, 3.3, 1.4, 16.7, 86, veg, kukuruza, кукурузой
champ: шампиньоны, 4.3, 1, 0.1, 27, veg, griby, грибы|грибами, , , грибы вешенки
apple: яблоко, 0.4, 0.4, 9.8, 47, fruit, yabloko, яблоком
pear: груша, 0.4, 0.3, 10.3, 47, fruit, grusha, грушей
banana: банан, 1.5, 0.5, 21, 96, fruit, banan, бананом
orange: апельсин, 0.9, 0.2, 8.1, 43, fruit, apelsin, апельсином, citrus
mandarin: мандарины, 0.8, 0.2, 7.5, 38, fruit, apelsin, мандаринами, citrus
grapefruit: грейпфрут, 0.7, 0.2, 6.5, 35, fruit, apelsin, грейпфрутом, citrus
peach: персик, 0.9, 0.1, 9.5, 45, fruit, persik, персиком, , , нектарин
apricot: абрикосы, 0.9, 0.1, 9, 44, fruit, persik, абрикосами
plum: сливы, 0.8, 0.3, 9.6, 49, fruit, vinograd, сливами
grape: виноград, 0.6, 0.6, 15.4, 72, fruit, vinograd, виноградом
kiwi: киви, 0.8, 0.4, 8.1, 47, fruit, kivi, киви
pineapple: ананас, 0.4, 0.2, 11.5, 52, fruit, ananas, ананасом
mango: манго, 0.8, 0.4, 13.4, 60, fruit, persik, манго
persimmon: хурма, 0.5, 0.4, 15.3, 67, fruit, hurma, хурмой
pomegranate: гранат, 0.7, 0.6, 14.5, 72, fruit, hurma, гранатом
straw: клубника, 0.8, 0.4, 7.5, 41, berry, yagody, клубникой
blue: черника, 1.1, 0.6, 7.6, 44, berry, yagody, черникой, , , голубика
raspb: малина, 0.8, 0.5, 8.3, 46, berry, malina, малиной
currant: чёрная смородина, 1, 0.4, 7.3, 44, berry, vinograd, смородина|смородиной
blackb: ежевика, 1.5, 0.5, 4.4, 34, berry, malina, ежевикой
cherry: вишня, 0.8, 0.2, 10.6, 52, berry, vishnya, вишней, , , черешня
cranberry: клюква, 0.5, 0.2, 3.7, 28, berry, vishnya, клюквой, , , брусника
kuraga: курага, 5.2, 0.3, 51, 232, dried, suhofrukty, курагой, sulfite, nuts
prune: чернослив, 2.3, 0.7, 57.5, 256, dried, suhofrukty, черносливом, sulfite, nuts
raisin: изюм, 2.5, 0.5, 67.7, 296, dried, suhofrukty, изюмом, sulfite, nuts
dates: финики, 2.5, 0.5, 69.2, 292, dried, suhofrukty, финиками, , sulfite nuts
walnut: грецкие орехи, 16.2, 60.8, 11.1, 656, nut, orehi, грецкими орехами, nuts, peanut sesame
almond: миндаль, 18.6, 53.7, 13, 609, nut, orehi, миндалём, nuts, peanut sesame
hazel: фундук, 15, 61.5, 9.4, 651, nut, orehi, фундуком, nuts, peanut sesame
cashew: кешью, 18.5, 48.5, 22.5, 600, nut, orehi, кешью, nuts, peanut sesame
pistachio: фисташки, 20.2, 45.3, 16.6, 560, nut, orehi, фисташками, nuts, peanut sesame
pine: кедровые орехи, 13.7, 64.1, 9.4, 673, nut, orehi, кедровыми орехами, nuts, peanut sesame
peanut: арахис, 26.3, 45.2, 9.9, 552, nut, arahis, арахисом, peanut, nuts sesame
pb: арахисовая паста, 24.1, 49.9, 21.6, 589, nut, arahis, арахисовой пастой, peanut, nuts sesame
sunseed: семечки подсолнечника, 20.8, 51.5, 17.4, 584, seed, semechki, семечки|семечками, , nuts peanut sesame
pumpseed: тыквенные семечки, 30.2, 49.1, 9.3, 559, seed, semechki, тыквенными семечками, , nuts peanut sesame
sesame: кунжут, 19.4, 48.7, 12.2, 565, seed, semechki, кунжутом, sesame, nuts peanut
tahini: кунжутная паста, 17.4, 53, 21.5, 592, seed, gorchica, кунжутной пастой, sesame, nuts peanut, тахини тхина
chia: семена чиа, 16.5, 30.7, 42.1, 486, seed, semechki, чиа, , gluten
oil: оливковое масло, 0, 99.8, 0, 898, oil, maslo, оливковым маслом
sunoil: подсолнечное масло, 0, 99.9, 0, 899, oil, maslo, подсолнечным маслом
rape: рапсовое масло, 0, 99.9, 0, 899, oil, maslo, рапсовым маслом
butter: сливочное масло, 0.7, 82, 0.7, 740, oil, slivochnoe, сливочным маслом, milk lactose
cocooil: кокосовое масло, 0, 99.9, 0, 899, oil, kokos, кокосовым маслом
avocado: авокадо, 2, 14.6, 8.5, 160, rich, avokado, авокадо
olives: маслины, 0.8, 10.9, 6, 116, rich, masliny, маслинами, , , оливки
cococream: кокосовое молоко, 2, 21.3, 2.8, 197, rich, kokos, кокосовым молоком, , nuts, сливки карри
honey: мёд, 0.8, 0, 80, 328, sweet, med, мёдом
jam: варенье, 0.6, 0, 70.4, 270, sweet, varenye, вареньем, , , джем
sugar: сахар, 0, 0, 99.8, 399, sweet, sahar, сахаром
choco: горький шоколад, 8, 36, 46.8, 540, sweet, sladkoe, шоколад|шоколадом, , milk nuts peanut soy gluten, какао
soysauce: соевый соус, 8.1, 0.6, 4.9, 53, sauce, sousnik, соевым соусом, soy gluten
lemon: лимонный сок, 0.4, 0.2, 6.9, 22, sauce, limon, лимонным соком, citrus, , лимон
mustard: горчица, 3.7, 3.3, 5.8, 60, sauce, gorchica, горчицей, mustard
`;

/** id → {id, name, kind, art, title, by, has, may, aka, about}. title и by стоят в названиях блюд: «рис», «с рисом». */
export const PRODUCTS = {};
/** id → [название, белки, жиры, углеводы, ккал]. */
export const FOODS = {};
const list = text => (text ?? '').split(' ').filter(Boolean);
for (const line of TABLE.trim().split('\n')) {
  const about = line.endsWith('*'), [id, rest] = (about ? line.slice(0, -1) : line).split(/: (.*)/), [name, p, f, c, kcal, kind, art, forms, has, may, aka] = rest.split(',').map(x => x.trim());
  const [title, by] = forms.includes('|') ? forms.split('|') : [name, forms];
  PRODUCTS[id] = { id, name, kind, art, title, by, has: list(has), may: list(may), aka: aka ?? '', about };
  FOODS[id] = [name, +p, +f, +c, +kcal];
}
export const products = Object.values(PRODUCTS);

/** Все продукты этих видов. */
export const ofKind = (...kinds) => products.filter(x => kinds.includes(x.kind)).map(x => x.id);
/** Все продукты с этими аллергенами. */
export const withAllergen = (...keys) => products.filter(x => x.has.some(key => keys.includes(key))).map(x => x.id);

// ---------- Замены ----------
/**
 * Ближайшие замены по порядку. Их берём сами, когда продукт нельзя, и первыми показываем человеку.
 * Вместо орехов и арахиса сначала семечки: при аллергии на одно из них второе тоже часто не подходит.
 */
const CLOSE = {
  beef: 'veal lamb turkey chicken pork', veal: 'beef turkey chicken rabbit', lamb: 'beef veal turkey', rabbit: 'chicken turkey veal', pork: 'veal turkey chicken beef', chicken: 'turkey thigh rabbit veal', thigh: 'chicken turkey rabbit', turkey: 'chicken rabbit veal', turkeymince: 'turkey chicken beef', duck: 'thigh turkey',
  salmon: 'trout pinksalmon mackerel', trout: 'salmon pinksalmon cod', pinksalmon: 'trout salmon', cod: 'pollock hake zander perch', pollock: 'cod hake zander', hake: 'cod pollock', zander: 'cod hake perch', tuna: 'pinksalmon sardine', mackerel: 'herring salmon', herring: 'mackerel trout',
  shrimp: 'squid mussel chicken', squid: 'shrimp cod chicken', mussel: 'shrimp squid chicken',
  curd: 'curd9 curd0 ricotta', curd0: 'curd', cream: 'yogurt soyyog cococream', yogurt: 'soyyog', milk: 'lfmilk soymilk oatmilk ricemilk cocomilk', soymilk: 'cocomilk ricemilk oatmilk almondmilk milk', cocomilk: 'ricemilk soymilk oatmilk', whey: 'peaprot soyprot', soyprot: 'peaprot whey', peaprot: 'soyprot whey',
  cheese: 'adyg feta avocado', feta: 'adyg cheese avocado olives', tofu: 'adyg chick egg',
  buck: 'rice quinoa millet', rice: 'buck quinoa millet ricenoodle', oats: 'corngrits buck millet rice', millet: 'corngrits rice buck', barley: 'buck rice quinoa', bulgur: 'quinoa rice buck', couscous: 'quinoa rice', semolina: 'corngrits rice', corngrits: 'millet rice', quinoa: 'buck rice', pasta: 'gfpasta ricenoodle buck', ricenoodle: 'rice gfpasta',
  potato: 'batat rice buck', batat: 'potato rice', rye: 'whole gfbread ricecake corntort', whole: 'rye gfbread corntort ricecake', ricecake: 'corntort gfbread', corntort: 'ricecake lavash gfbread',
  beans: 'lentil chick peas', lentil: 'chick beans peas', chick: 'beans lentil peas', peas: 'lentil beans chick',
  walnut: 'hazel almond cashew pumpseed sunseed', almond: 'hazel cashew walnut pumpseed sunseed', hazel: 'almond cashew walnut pumpseed sunseed', cashew: 'almond hazel sunseed pumpseed', peanut: 'sunseed pumpseed almond', pb: 'tahini cashew sunseed', pumpseed: 'sunseed walnut', chia: 'pumpseed',
  oil: 'sunoil rape', rape: 'sunoil oil', avocado: 'olives', olives: 'avocado', honey: 'jam', jam: 'honey',
  straw: 'raspb blue cherry', blue: 'raspb currant straw', raspb: 'straw blue cherry', banana: 'pear apple peach', apple: 'pear peach', pear: 'apple peach', orange: 'apple pear kiwi', mandarin: 'apple pear', grape: 'pear apple', peach: 'pear apple', raisin: 'dates', dates: 'raisin kuraga',
};
// Овощи заменяют друг друга: берём первый, которого в блюде ещё нет
const VEG = ['cucumber', 'pepper', 'carrot', 'tomato', 'broccoli', 'zucchini', 'cabbage', 'greenbean', 'spinach'];
/** Чем ещё можно заменить продукт такого вида. */
const NEAR = {
  red: ['red', 'bird', 'fish', 'sea', 'soy'], bird: ['bird', 'red', 'fish', 'sea', 'soy'], fish: ['fish', 'sea', 'bird', 'red', 'soy'], sea: ['sea', 'fish', 'bird', 'red', 'soy'], egg: ['soy', 'curd', 'cheese', 'bird', 'fish'],
  curd: ['curd', 'sour', 'soy'], sour: ['sour', 'curd', 'milk'], milk: ['milk', 'sour'], cheese: ['cheese', 'curd', 'rich', 'soy'], powder: ['powder'],
  side: ['side', 'root', 'bean'], root: ['root', 'side', 'bean'], bread: ['bread', 'side', 'root'], bean: ['bean', 'side', 'soy'], soy: ['soy', 'cheese', 'bean', 'bird', 'fish', 'egg'],
  nut: ['nut', 'seed', 'dried'], seed: ['seed', 'nut'], oil: ['oil'], rich: ['rich', 'nut', 'cheese'], veg: ['veg'], fruit: ['fruit', 'berry', 'dried'], berry: ['berry', 'fruit'], dried: ['dried', 'fruit', 'berry'], sweet: ['sweet', 'dried'], sauce: ['sauce'],
};
export const closest = food => PRODUCTS[food].kind === 'veg' ? VEG.filter(x => x !== food) : list(CLOSE[food]);
/** Все разумные замены, сначала ближайшие. */
export const swapsFor = food => [...new Set([...closest(food), ...NEAR[PRODUCTS[food].kind].flatMap(kind => ofKind(kind))])].filter(x => x !== food);

const PROTEIN = ['red', 'bird', 'fish', 'sea', 'egg', 'curd', 'soy', 'powder'], WEIGHT = ['veg', 'sour', 'milk', 'sauce', 'fruit', 'berry'];
const MOST = { red: 300, bird: 300, fish: 320, sea: 320, egg: 220, curd: 300, soy: 400, powder: 60, side: 170, root: 500, bread: 170, bean: 140, nut: 50, seed: 50, cheese: 90, rich: 150, sour: 350, milk: 350, veg: 300, fruit: 300, berry: 300, dried: 60, sweet: 40, oil: 40, sauce: 15 };
export const EGG = 55; // граммов в одном яйце
/** На сколько граммов меняем порцию за шаг. */
export const stepOf = food => food === 'egg' ? EGG : ['oil', 'nut', 'seed', 'powder', 'sweet', 'sauce', 'dried'].includes(PRODUCTS[food].kind) ? 5 : 10;

/** Сколько граммов другого продукта дают столько же: мясо и рыбу сравниваем по белку, овощи и молоко по весу, остальное по калориям. */
export function convert(from, to, grams) {
  if (!grams) return 0;
  const [a, b] = [PRODUCTS[from].kind, PRODUCTS[to].kind], both = group => group.includes(a) && group.includes(b), by = both(PROTEIN) ? 1 : 4, step = stepOf(to);
  const same = both(WEIGHT) ? grams : grams * FOODS[from][by] / FOODS[to][by];
  return Math.max(step, Math.round(Math.min(same, MOST[b]) / step) * step);
}

// ---------- Как готовить замену ----------
const COOK = {
  side: 'свари отдельно по времени на пачке', bean: 'замочи на ночь и вари до мягкости или возьми готовые', red: 'обжарь кусочками 8–10 минут или потуши', bird: 'обжарь кусочками 8–10 минут, внутри не должно быть розового', fish: 'запеки 12–20 минут при 200 °C',
  sea: 'обжарь 3–4 минуты, дольше нельзя: станет резиновым', root: 'запеки дольками 35 минут при 200 °C или отвари',
};
const COOK_OWN = {
  buck: 'вари 15 минут', rice: 'вари 15–18 минут', millet: 'промой горячей водой и вари 20 минут', corngrits: 'вари 20–25 минут и часто мешай', quinoa: 'промой и вари 15 минут', bulgur: 'вари 12 минут', couscous: 'залей кипятком на 5 минут', barley: 'вари 45 минут', ricenoodle: 'залей кипятком на 5–7 минут', liver: 'туши 7–8 минут',
  egg: 'свари вкрутую за 9 минут', lentil: 'вари 20–25 минут', tuna: 'готовить не нужно', sardine: 'готовить не нужно', mussel: 'прогрей 3–4 минуты', veal: 'обжарь кусочками 8–10 минут или потуши',
};
export const cookText = food => COOK_OWN[food] ?? COOK[PRODUCTS[food].kind] ?? '';
