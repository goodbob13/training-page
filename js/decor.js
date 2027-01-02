// Оформление экранов: новогоднее или обычное. Накладывается после отрисовки, поэтому экраны о нём не знают.
// Рисунки стоят в углу рядом с заголовками, внизу страницы зал с окном (css/app.css, .scene): текст они не закрывают.

const THEMES = {
  ny: { heroes: ['santa', 'olen', 'gnom', 'snegovik', 'moroz', 'snegurochka', 'kozel'], things: ['elka', 'girya', 'ganteli', 'podarok'] },
  zal: { heroes: ['medved', 'byk', 'bodibilder', 'krossfit', 'paver', 'volk', 'gorilla', 'tigr', 'nosorog', 'silach', 'shtangistka', 'bogatyr', 'trener', 'robot'], things: ['zal-ganteli', 'zal-sheyker', 'zal-bliny', 'zal-sumka', 'zal-girya'] },
};
// Экраны, у которых есть свой герой
const OWN = { food: 'povar', foodTopic: 'povar', menu: 'povar', week: 'povar', eat: 'panda', norm: 'panda', diets: 'panda', cardio: 'kenguru', warmup: 'lisa', care: 'trener', swap: 'paver', progress: 'lev', track: 'lev', ranks: 'bogatyr', profile: 'veteran' };
const MAX_FIGURES = 4;
const FLAKES = 16;
// Чем украшать раздел «Питание», если экран не назвал свои продукты
const FOOD = ['yabloko', 'steyk', 'pomidor', 'yayca', 'ryba', 'avokado', 'brokkoli', 'banan', 'syr'];
let sky = '';

const picture = (name, cls) => `<img class="${cls}" src="img/${name.includes('/') ? name : `art/${name}`}.svg" alt="" aria-hidden="true">`;
const take = (list, i) => list[i % list.length];

/** screen: имя экрана, от него зависит, кто где стоит. Экран питания называет свои рисунки сам: <main data-art="ris file">. */
export function decorate(view, festive, screen) {
  const theme = THEMES[festive ? 'ny' : 'zal'], shift = [...screen].reduce((sum, c) => (sum * 7 + c.charCodeAt(0)) % 997, 0);
  const own = view.querySelector('main')?.dataset.art?.split(' ').filter(Boolean).map(x => `food/${x}`), things = own ? [...own, ...FOOD.map(x => `food/${x}`)] : theme.things;
  const crowded = !!view.querySelector('header :is(.look, .tile, .portrait, .win)'); // в шапке уже есть герой
  document.body.classList.toggle('festive', festive);
  drawSky(festive);

  let count = 0;
  for (const band of view.querySelectorAll('main .band')) {
    const title = band.querySelector(':scope > .in > h2:first-child');
    if (!title || count >= MAX_FIGURES) continue;
    const first = !count && !band.previousElementSibling && !crowded;
    if (!first && own && count >= own.length) break; // свои рисунки кончились, случайные к тексту не подойдут
    title.insertAdjacentHTML('afterbegin', picture(first ? OWN[screen] ?? take(theme.heroes, shift) : own ? own[count] : take(things, shift + count), first ? 'art hero-art' : 'art'));
    title.classList.add('with-art');
    count++;
  }
  (view.querySelector('.ask') ?? view).insertAdjacentHTML('beforeend', '<div class="scene" aria-hidden="true"></div>');
}

/** Гирлянда и снег лежат отдельно от экрана, чтобы не начинаться заново при каждом нажатии. */
function drawSky(festive) {
  const place = document.getElementById('sky'), wanted = festive ? garland() + snow() : '';
  if (sky !== wanted) place.innerHTML = sky = wanted;
  watch.disconnect();
  const header = document.querySelector('header.band');
  if (header) watch.observe(header);
}
const watch = new ResizeObserver(([{ target }]) => { document.getElementById('sky').style.height = `${target.offsetHeight}px`; });

function snow() {
  return Array.from({ length: FLAKES }, (_, i) => {
    const size = 3 + i * 7 % 5, time = 9 + i * 5 % 8;
    return `<i style="left:${(i * 61.8 + 4) % 100}%;width:${size}px;height:${size}px;animation-duration:${time}s;animation-delay:-${i * 3.7 % time}s"></i>`;
  }).join('');
}

function garland() {
  const colors = ['#ff5a67', '#ffc400', '#2fcf7f', '#fff'];
  let wire = 'M0 4', lamps = '';
  for (let i = 0; i < 28; i++) {
    wire += ' q30 14 60 0';
    lamps += `<circle cx="${i * 60 + 30}" cy="14" r="4.5" fill="${colors[i % 4]}"/>`;
  }
  return `<div class="garland"><svg viewBox="0 0 1680 20"><path d="${wire}" fill="none" stroke="#ffffff80" stroke-width="1.5"/>${lamps}</svg></div>`;
}
