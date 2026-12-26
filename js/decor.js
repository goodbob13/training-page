// Оформление экранов: новогоднее или обычное. Накладывается после отрисовки, поэтому экраны о нём не знают.
// Рисунки стоят в углу рядом с заголовками и внизу страницы: текст они не закрывают.

const THEMES = {
  ny: { heroes: ['santa', 'olen', 'gnom', 'snegovik'], things: ['elka', 'girya', 'ganteli', 'podarok'], uzor: 'uzor' },
  zal: { heroes: ['zal-medved', 'zal-byk'], things: ['zal-ganteli', 'zal-sheyker', 'zal-bliny', 'zal-sumka', 'zal-girya'], uzor: 'zal-uzor' },
};
const MAX_FIGURES = 4;
const FLAKES = 16;
let sky = '';

const picture = (name, cls) => `<img class="${cls}" src="img/art/${name}.svg" alt="" aria-hidden="true">`;
const take = (list, i) => list[i % list.length];

/** screen: имя экрана, от него зависит, кто где стоит. */
export function decorate(view, festive, screen) {
  const theme = THEMES[festive ? 'ny' : 'zal'], shift = [...screen].reduce((sum, c) => (sum * 7 + c.charCodeAt(0)) % 997, 0);
  document.body.classList.toggle('festive', festive);
  drawSky(festive);

  let count = 0;
  for (const band of view.querySelectorAll('main .band')) {
    const title = band.querySelector(':scope > .in > h2:first-child');
    if (!title || count >= MAX_FIGURES) continue;
    const first = !count && !band.previousElementSibling;
    title.insertAdjacentHTML('afterbegin', picture(first ? take(theme.heroes, shift) : take(theme.things, shift + count), first ? 'art hero-art' : 'art'));
    title.classList.add('with-art');
    count++;
  }
  const scene = `<div class="scene" aria-hidden="true"><div>${picture(take(theme.things, shift + 1), '')}${picture(take(theme.heroes, shift + 1), 'tall')}${picture(take(theme.things, shift), '')}</div></div>`;
  (view.querySelector('.ask') ?? view).insertAdjacentHTML('beforeend', scene);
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
