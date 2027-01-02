// Еда на день, желаемый вес и график веса. Расчёты в js/diet.js, js/weight.js и js/menu.js.
import { foods } from '../base.js';
import { LIMITS } from '../domain.js';
import { shortage } from '../menu.js';
import { FOODS, cookText } from '../products.js';
import { button, days, esc, header, kg, num, plural, read } from '../ui.js';
import { suspicious, timeOf } from '../weight.js';
import { numbers, picture } from './food.js';
import { allergenNames, limitsText, noMenu } from './products.js';

const LONG_AGO = 120;                   // дней истории на графике
export const dayText = (day, now = Date.now()) => { const at = new Date(timeOf(day)); return at.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', ...at.getFullYear() !== new Date(now).getFullYear() && { year: 'numeric' } }).replace(' г.', ''); };
const short = day => new Date(timeOf(day)).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
const signed = (value, digits = 1) => { const text = num(Math.abs(value).toFixed(digits)); return text === '0' ? '0' : `${value > 0 ? '+' : '−'}${text}`; };
const one = value => num(value.toFixed(1));
/** Скорость словами: «−0,4 кг в неделю» или «почти стоит». */
const speed = rate => Math.abs(rate) < 0.05 ? 'почти стоит' : `${signed(rate)} кг в неделю`;
const isoOf = day => day ? new Date(timeOf(day)).toLocaleDateString('sv-SE') : '';

// ---------- Профиль: желаемый вес, срок и разные дни ----------
export function goalFields(diet) {
  const { food, today } = diet;
  if (food.goal === 'keep') return '';
  return `<h3>Желаемый вес, по желанию</h3><div class="fields"><label>Хочу весить, кг<input data-field="target" inputmode="decimal" autocomplete="off" value="${food.target ? num(food.target) : ''}"></label>
    <label>К какому дню<input data-field="by" type="date" min="${isoOf(today + 7)}" value="${isoOf(food.by)}"></label></div>`;
}

/** Когда человек дойдёт до желаемого веса и успеет ли к сроку. */
export function goalText(diet) {
  const { food, fault, forecast, today } = diet, { target, by, goal } = food;
  if (!target || goal === 'keep') return '';
  if (fault === 'side') return `<p>${goal === 'cut' ? 'Для сушки желаемый вес должен быть меньше нынешнего.' : 'Для набора желаемый вес должен быть больше нынешнего.'} Поправь его или смени цель.</p>`;
  if (fault === 'thin') return `<p>${kg(target)} это уже ниже здорового веса для твоего роста, поэтому путь туда не считаю. Поставь цифру побольше.</p>`;
  if (!forecast) return '';
  if (!forecast.day) return `<p>До ${kg(target)} с безопасной нормой идти дольше трёх лет. Поставь цель поближе, а потом следующую.</p>`;
  const when = `<b>примерно ${dayText(forecast.day)}</b>`;
  if (!by) return `<p>До ${kg(target)} дойдёшь ${when}.</p>`;
  if (by <= today) return `<p>Выбранный день уже прошёл. До ${kg(target)} дойдёшь ${when}. Поставь новый срок или оставь поле пустым.</p>`;
  const { path } = forecast, late = forecast.day - by;
  if (late <= 3) return `<p>До ${kg(target)} дойдёшь к сроку, ${when}. ${late < -10 ? 'Быстрее не нужно: времени хватает.' : 'Темп спокойный, запас сил на тренировки останется.'}</p>`;
  const i = path.findIndex(([day]) => day >= by), [[d0, w0], [d1, w1]] = [path[Math.max(0, i - 1)], path[i]], then = w0 + (w1 - w0) * (by - d0) / (d1 - d0 || 1);
  return `<p>К ${dayText(by)} без вреда выйдет около ${one(then)} кг. До ${kg(target)} дойдёшь ${when}. Быстрее не предложу: ${goal === 'cut' ? 'уйдут мышцы и силы' : 'лишнее пойдёт в жир'}.</p>`;
}

export const splitSwitch = ({ food, diet }) => diet?.swing || diet?.carbs ? '' : `<button type="button" class="switch" role="switch" aria-checked="${food.split}" data-do="split"><span><b>Разные дни</b><small>${
  food.split ? 'В день тренировки углеводов больше' : 'Сейчас норма каждый день одна'}</small></span><i></i></button>`;

/** Нормы дня тренировки и дня отдыха рядом. */
export function splitTable({ split, divides, diet }) {
  if (!divides || diet?.carbs) return '';
  if (!split) return '<p class="mut">Разделить дни не выходит: в день отдыха получилось бы слишком мало еды. Норма остаётся одна на каждый день.</p>';
  const row = (name, get) => `<tr><th scope="row">${name}</th><td>${get(split.train)}</td><td>${get(split.rest)}</td></tr>`;
  return `<table class="sheet days-table"><thead><tr><th scope="col"></th><th scope="col">Тренировка</th><th scope="col">Отдых</th></tr></thead><tbody>${row('Ккал', x => x.kcal)}${row('Белки', x => `${x.protein} г`)}${row('Жиры', x => `${x.fat} г`)}${row('Углеводы', x => `${x.carbs} г`)}</tbody></table>
    <p class="mut">Тренировок в неделю: ${split.trainings}. За неделю выходит та же норма. На мышцы и жир такое деление почти не влияет, выбирай, как удобнее.</p>`;
}

// ---------- Прогресс: вес ----------
export function weightSection(coach) {
  const { diet } = coach;
  if (!diet.watches) return '';
  const { weights, food, today } = diet, last = weights.at(-1), done = last?.[0] === today;
  return `<section class="band" id="weight"><div class="in"><h2>Вес тела</h2>
    ${weights.length ? weightChart(diet) : `<p>Записывай вес утром до еды, ${diet.teen ? 'раз в неделю, чаще не нужно' : 'раз в неделю или чаще'}. Здесь появится график, а норма калорий начнёт подстраиваться под тебя.</p>`}
    <div class="weigh"><label>${done ? 'Сегодня записано, кг' : 'Вес сегодня, кг'}<input id="weigh" data-weigh data-enter="weigh" inputmode="decimal" autocomplete="off" value="${done ? num(last[1]) : ''}" placeholder="${last ? num(last[1]) : ''}"></label>${button('weigh', '', done ? 'Исправить' : 'Записать', { cls: 'main' })}</div>
    ${food ? verdict(diet) : `${diet.shown ? `<p>${button('go', 'eat', 'Посчитать, сколько мне есть', { cls: 'plain' })} можно во вкладке «Питание». Тогда норма будет меняться вместе с весом.</p>` : ''}`}
    ${diet.on ? `<div class="row">${button('go', 'menu', 'Еда на сегодня')}${button('go', 'norm', 'Моя норма')}</div>` : ''}
    ${weights.length ? `<details class="more" data-open="weights"><summary>Записи веса</summary><div class="inside"><ul class="list weighed">${weights.slice(-14).reverse().map(([day, value]) => `<li><span>${dayText(day)}</span><b>${kg(value)}</b>${button('forget', day, 'Убрать', { cls: 'plain' })}</li>`).join('')}</ul></div></details>` : ''}
    ${food?.log.length ? `<details class="more" data-open="norms"><summary>Как менялась норма</summary><div class="inside"><ul class="list">${[...food.log].reverse().map(([day, was, now, rate]) => `<li><b>${dayText(day)}: ${was} → ${now} ккал</b><br><span class="mut">Вес тогда: ${speed(rate)}</span></li>`).join('')}</ul></div></details>` : ''}</div></section>`;
}

/** Что показали весы и что с этим делать. */
function verdict(diet) {
  const { check, food, norm, person } = diet;
  if (norm.kind === 'empty') return `<p>${button('go', 'norm', 'Впиши рост', { cls: 'plain' })}, и я посчитаю норму.</p>`;
  if (norm.kind !== 'norm') return '';
  if (diet.reached) return `<div class="note"><h3>Цель взята: ${kg(food.target)}</h3><p>Поздравляю! Теперь вес надо удержать: прибавь еды до поддержания.</p>${button('keep', '', 'Перейти на поддержание', { cls: 'main wide' })}</div>`;
  if (check.kind === 'wait') {
    return `<div class="note"><p><b>Собираю данные.</b> Норма сейчас ${norm.kcal} ккал. Проверю её, когда будет ${check.left > 1 || !check.days ? `ещё ${plural(check.left, 'запись', 'записи', 'записей')}` : 'больше записей'}${check.days ? `, примерно через ${days(check.days)}` : ''}.</p>
      <p class="mut">Один день ничего не значит: вода и ужин легко дают килограмм туда и обратно.${person.sex === 'female' && person.age < 50 ? ' Цикл тоже держит воду, поэтому сравниваю за три недели.' : ''}</p></div>`;
  }
  if (check.kind === 'pause') return `<div class="note"><p><b>Неделя на поддержании.</b> До ${dayText(check.day)} ешь ${norm.kcal} ккал. Вес сейчас не сверяю: он может подрасти за счёт воды, это нормально.</p></div>`;
  const facts = `Вес: ${speed(check.rate)}, по плану ${speed(check.plan)}.`;
  if (check.kind === 'ok') return `<div class="note"><p><b>Всё идёт по плану.</b> ${facts} Норма остаётся ${norm.kcal} ккал.</p></div>`;
  if (check.kind === 'unsure') return `<div class="note"><p><b>Пока наблюдаю.</b> ${facts} Это может быть вода, поэтому норма прежняя, ${norm.kcal} ккал. Взвешивайся дальше: через неделю будет яснее.</p></div>`;
  if (check.kind === 'grow') return `<div class="note"><p><b>Ты растёшь, так и должно быть.</b> ${facts} Норма остаётся ${norm.kcal} ккал: ниже средней для твоего возраста не опускаю.</p></div>`;
  if (check.kind === 'stuck') {
    return `<div class="note"><p><b>Дальше менять цифру не буду.</b> ${facts} ${check.why === 'floor' ? `Норма уже на безопасной границе, ${norm.kcal} ккал. Лучше прибавь шагов или сделай пару недель на поддержании.` : 'Расхождение с формулой слишком большое. Обычно дело в порциях: проверь масло, напитки и перекусы. Если порции точные, а вес всё равно уходит от плана, покажись врачу.'}</p></div>`;
  }
  const more = check.step > 0, size = Math.abs(check.step);
  return `<div class="note"><h3>${more ? 'Прибавить' : 'Убрать'} ${size} ккал?</h3>
    <p>${check.fast ? 'Вес уходит слишком быстро, так теряются мышцы. ' : ''}${facts} Новая норма: ${norm.kcal} → <b>${check.to} ккал</b>.</p><p>Менять стоит, только если еда была примерно по норме.</p>
    ${button('tune', 'yes', `Да, было по норме: ${more ? 'прибавить' : 'убрать'}`, { cls: 'main wide' })}${button('tune', 'no', 'Нет, было иначе: оставить', { cls: 'wide' })}</div>`;
}

/** Точки: сами взвешивания, линия: сглаженный вес, пунктир: путь к желаемому весу. */
function weightChart(diet) {
  const { weights, line, forecast, food, today } = diet, since = today - LONG_AGO, raw = weights.filter(([day]) => day >= since), trend = line.filter(([day]) => day >= since);
  if (!trend.length) return `<p>Последняя запись: ${kg(weights.at(-1)[1])}, ${dayText(weights.at(-1)[0])}. Взвесься снова, и график продолжится.</p>`;
  const plan = forecast?.day ? forecast.path : [], last = trend.at(-1), first = trend[0];
  const all = [...raw, ...trend, ...plan], [x0, x1] = [first[0], Math.max(last[0], plan.at(-1)?.[0] ?? 0)], values = all.map(x => x[1]);
  const middle = (Math.min(...values) + Math.max(...values)) / 2, span = Math.max(2, Math.max(...values) - Math.min(...values)), low = middle - span / 2;
  const x = day => 8 + (x1 === x0 ? 0.5 : (day - x0) / (x1 - x0)) * 284, y = value => 118 - (value - low) / span * 96, at = ([day, value]) => `${x(day).toFixed(1)} ${y(value).toFixed(1)}`;
  const path = points => points.map((point, i) => `${i ? 'L' : 'M'}${at(point)}`).join('');
  const change = last[1] - first[1], [lx, ly] = [x(last[0]), y(last[1])], end = plan.at(-1);
  const hints = [...trend.map(([day, value]) => [+x(day).toFixed(1), +y(value).toFixed(1), `${one(value)} кг, ${short(day)}`]), ...plan.slice(1).map(([day, value]) => [+x(day).toFixed(1), +y(value).toFixed(1), `${one(value)} кг, прогноз на ${short(day)}`])];
  return `<figure class="figure weight" style="margin:0"><div class="load"><span class="big">${one(last[1])} кг</span><small class="mut" data-tip>${trend.length < 2 ? short(last[0]) : `${signed(change)} кг с ${short(first[0])}`}</small></div>
    ${trend.length < 2 && !end ? '' : `<svg class="chart" viewBox="0 0 300 140" role="img" aria-label="Вес: ${one(first[1])} кг ${dayText(first[0])}, ${one(last[1])} кг ${dayText(last[0])}${end ? `, по прогнозу ${one(end[1])} кг ${dayText(end[0])}` : ''}" data-chart="${esc(JSON.stringify(hints))}">
      <line class="base" x1="8" x2="292" y1="124" y2="124"/>${end ? `<line class="goal" x1="8" x2="292" y1="${y(end[1]).toFixed(1)}" y2="${y(end[1]).toFixed(1)}"/><path class="line plan" d="${path(plan)}"/>` : ''}
      ${raw.map(([day, value]) => `<circle class="raw" cx="${x(day).toFixed(1)}" cy="${y(value).toFixed(1)}" r="2"/>`).join('')}
      <path class="line" d="${path(trend)}"/>${end ? `<text x="8" y="${(y(end[1]) + (food.goal === 'cut' ? -6 : 14)).toFixed(1)}">цель ${kg(end[1])}</text>` : ''}
      <circle class="dot" cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="5"/><text x="8" y="137">${short(first[0])}</text>${x1 > x0 ? `<text x="292" y="137" text-anchor="end">${short(x1)}</text>` : ''}</svg>
      <figcaption class="signs"><span><i class="raw"></i>взвешивания</span><span><i class="line"></i>вес без скачков</span>${end ? '<span><i class="plan"></i>прогноз</span>' : ''}</figcaption>`}</figure>`;
}

// ---------- Прогресс: вес и сила вместе ----------
const VERDICT = {
  cutGood: 'Вес уходит, а сила держится. Так и должно быть на сушке: мышцы, скорее всего, на месте.',
  cutWeak: 'Вместе с весом падает сила. Прибавь сна, проверь белок и не режь калории сильнее.',
  cutStill: 'Вес почти не уходит. Посмотри на порции: масло, напитки и перекусы забывают чаще всего.',
  gainGood: 'Вес и сила растут вместе: еда идёт в дело.',
  gainSoft: 'Вес растёт, а сила почти стоит. Проверь, что рабочие веса растут по плану, и не прибавляй еду сверх нормы.',
  gainStill: 'Вес почти не растёт, а без избытка мышцам не из чего строиться. Проверь, доедаешь ли норму.',
  keepGood: 'Сила растёт при том же весе. Отличный результат для поддержания.',
  keepSame: 'Вес и сила держатся ровно, как и задумано.',
  keepWeak: 'Сила снизилась. Посмотри на сон, пропуски и белок.',
};
export function togetherSection(coach) {
  const { diet } = coach;
  if (!diet.watches) return '';
  const { weight, strength, workouts, verdict, weeks } = diet.together;
  const tiles = [[workouts, plural(workouts, 'тренировка', 'тренировки', 'тренировок').split('\u00a0')[1]], weight !== null && [`${signed(weight)} кг`, 'вес тела'], strength !== null && [`${signed(strength)}%`, 'сила']].filter(Boolean);
  if (!workouts && weight === null && strength === null) return '';
  return `<section class="band soft"><div class="in"><h2>Вес и сила вместе</h2><p>Последние четыре недели.</p><div class="tiles">${tiles.map(([value, name]) => `<div><span class="big">${value}</span>${name}</div>`).join('')}</div>
    ${verdict ? `<p class="note">${VERDICT[verdict]}</p>` : `<p class="mut">Когда будет хотя бы две недели взвешиваний и максимумов, скажу, идёт ли еда в дело.</p>`}
    ${weeks.some(Boolean) ? weekBars(weeks) : ''}</div></section>`;
}

/** Тренировки по неделям столбиками. */
function weekBars(weeks) {
  const top = Math.max(...weeks), size = 284 / weeks.length;
  return `<figure class="figure" style="margin:0"><h3>Тренировок в неделю</h3><svg class="chart bars" viewBox="0 0 300 92" role="img" aria-label="Тренировок по неделям: ${weeks.join(', ')}">
    ${weeks.map((n, i) => { const height = n / top * 54, x = 8 + i * size + size / 2 - 11, r = Math.min(4, height); return `${n ? `<path d="M${x.toFixed(1)} 72v${-(height - r).toFixed(1)}q0 ${-r} ${r} ${-r}h${22 - 2 * r}q${r} 0 ${r} ${r}v${(height - r).toFixed(1)}z"/>` : ''}<text x="${(x + 11).toFixed(1)}" y="${(66 - height).toFixed(1)}" text-anchor="middle">${n}</text>`; }).join('')}
    <line class="base" x1="8" x2="292" y1="72.5" y2="72.5"/><text x="8" y="88">${weeks.length} недель назад</text><text x="292" y="88" text-anchor="end">сейчас</text></svg></figure>`;
}

/** Общие действия с весом для экрана прогресса. */
export const weightActions = {
  async weigh({ app }) {
    const { diet } = app.coach, field = document.getElementById('weigh'), value = read(field.value), [low, high] = LIMITS.weight;
    if (!(value >= low && value <= high)) return app.toast(`Нужно число от ${low} до ${high}`);
    if (suspicious(diet.weights, diet.today, value) && !await app.ask('Всё верно?', `Прошлая запись ${num(diet.weights.at(-1)[1])} кг, а сейчас ${num(value)} кг. Это большая разница.`, 'Да, записать', 'Исправлю')) return;
    diet.weigh(value);
    await app.render();
    app.toast('Вес записан');
  },
  forget: ({ app }, day) => { app.coach.diet.forget(+day); app.render(); },
  tune: async ({ app }, follow) => {
    const { diet } = app.coach;
    diet.answer(follow === 'yes');
    await app.render();
    app.toast(follow === 'yes' ? `Новая норма: ${diet.norm.kcal} ккал` : 'Норма прежняя. Смотрю на вес заново с сегодняшнего дня');
  },
  keep: ({ app }) => { app.coach.diet.set({ goal: 'keep' }); app.render(); },
};

// ---------- «Сегодня»: короткая строка о еде ----------
export function todayFood(coach) {
  const { diet } = coach;
  if (!diet.on) return '';
  const { goal, split } = diet, training = diet.trains();
  return `<section class="band"><div class="in"><h2>Еда на сегодня</h2><div class="tiles small">${[[goal.kcal, 'ккал'], [`${goal.protein} г`, 'белка']].map(([value, name]) => `<div><span class="big">${value}</span>${name}</div>`).join('')}</div>
    ${split ? `<p>${training ? 'День тренировки: углеводов больше.' : 'День отдыха: углеводов меньше.'}</p>` : ''}${diet.overdue ? `<p>${button('go', 'progress', 'Пора взвеситься', { cls: 'plain' })}: проверю, верная ли норма.</p>` : ''}
    <div>${button('go', 'menu', 'Что съесть')}</div></div></section>`;
}

// ---------- Экраны «Еда на день» и «Меню на неделю» ----------
const ON = ['воскресенье', 'понедельник', 'вторник', 'среду', 'четверг', 'пятницу', 'субботу'];
const weekday = (day, weekday = 'long') => new Date(timeOf(day)).toLocaleDateString('ru-RU', { weekday });
/** Каким сегодня, завтра или средой зовём день. */
const dayName = (day, today) => ['Сегодня', 'Завтра'][day - today] ?? capital(weekday(day));
const dayTitle = (day, today) => `Еда на ${['сегодня', 'завтра'][day - today] ?? ON[new Date(timeOf(day)).getDay()]}`;
const capital = text => text[0].toUpperCase() + text.slice(1);
const tens = kcal => Math.round(kcal / 10) * 10;

/** Какой это день, если нормы у дней разные. */
export const dayButtons = (diet, day = diet.today) => {
  if (!diet.split) return '';
  const training = diet.trains(day);
  return `<div class="pair" role="group" aria-label="Какой это день">${button('kind', 'train', 'Тренировка', { pressed: training })}${button('kind', 'rest', 'Отдых', { pressed: !training })}</div>`;
};

/** Семь дней в ряд: сегодня первым. */
const strip = (diet, now) => `<div class="strip" role="group" aria-label="День">${diet.days.map(day => `<button type="button" data-do="day" data-v="${day}" aria-pressed="${day === now}" aria-label="${dayName(day, diet.today)}, ${dayText(day)}"><small>${weekday(day, 'short')}</small><b>${new Date(timeOf(day)).getDate()}</b></button>`).join('')}</div>`;

/** День, который открыт. Приложение могли оставить на ночь: прошедший день заменяем сегодняшним. */
const shownDay = ({ app, params }) => { const { days, today } = app.coach.diet; return days.includes(params.day) ? params.day : today; };

/** Нормы нет, меню считать не из чего. */
const noNorm = (app, title) => { const { shown } = app.coach.diet; return `${header(`${app.backButton()}<h1 tabindex="-1">${title}</h1><p>Чтобы собрать меню, мне нужно знать, сколько калорий тебе подходит. Расчёт включается во вкладке «Питание».</p>${button('go', shown ? 'eat' : 'profile', shown ? 'Открыть «Питание»' : 'Открыть профиль', { cls: 'go' })}`)}<main></main>`; };
/** «2–8 января» или «30 декабря – 5 января». */
const spanText = (from, to) => { const [a, b] = [from, to].map(day => dayText(day)), month = text => text.replace(/^\d+/, ''); return month(a) === month(b) ? `${parseInt(a)}–${b}` : `${a} – ${b}`; };
const artOf = list => [...new Set(list)].filter(x => !x.startsWith('s-')).join(' ');

export const menu = {
  tab: 'eat',
  sports: ({ app }) => app.coach.currentSport ? [app.coach.currentSport] : [],

  render({ app, params }) {
    const { diet } = app.coach;
    if (!diet.on) return noNorm(app, 'Еда на сегодня');
    const now = shownDay({ app, params }), day = diet.mealsOn(now), limits = limitsText(diet), top = `${app.backButton()}<h1 tabindex="-1">${dayTitle(now, diet.today)}</h1>${day ? strip(diet, now) : ''}${dayButtons(diet, now)}${numbers(diet.goalOn(now))}`;
    if (!day) return `${header(top)}<main><section class="band"><div class="in"><h2>Меню</h2>${noMenu(diet)}</div></section></main>`;
    const { meals, total, goal } = day, lack = shortage(total, goal);
    return `${header(top)}<main data-art="${artOf(meals.map(x => x.art))}">
      <section class="band"><div class="in"><h2>Меню</h2><p>${diet.diet ? `Диета: ${diet.diet.name}. ` : ''}Вес сырых и сухих продуктов. Нажми на продукт, чтобы заменить его или убрать.</p>
        <div class="meals">${meals.map((meal, i) => mealCard(meal, i, diet)).join('')}</div>
        <p><b>Всего ${tens(total.kcal)} ккал:</b> белков ${Math.round(total.protein)} г, жиров ${Math.round(total.fat)} г, углеводов ${Math.round(total.carbs)} г.</p>
        ${lack.kcal || lack.protein ? `<p class="note">До нормы не хватает ${[lack.kcal && `${lack.kcal} ккал`, lack.protein && `${lack.protein} г белка`].filter(Boolean).join(' и ')}. ${meals.length < diet.mealChoices.at(-1) ? 'Замени одно из блюд или прибавь ещё один приём пищи.' : 'Замени одно из блюд или добери перекусом от себя.'}</p>` : ''}
        <div class="row">${button('shuffle', '', 'Собрать другой день')}${button('week', '', 'Меню на неделю')}</div></div></section>
      <section class="band soft"><div class="in"><h2>Под тебя</h2><div class="facet"><h3>Сколько раз ешь</h3><div class="three" role="group" aria-label="Сколько раз ешь">${diet.mealChoices.map(n => button('meals', n, n, { pressed: n === meals.length })).join('')}</div></div>
        <div class="facet"><h3>Аллергии и нелюбимое</h3><p>${limits || 'Отметь, что тебе нельзя или не нравится: заменю в каждом блюде.'}</p><div>${button('go', 'products', 'Продукты и аллергены')}</div></div>
        <div>${button('go', 'diets', diet.diet ? 'Сменить диету' : 'Выбрать диету')}</div></div></section></main>`;
  },

  actions: {
    day: ({ app, params }, day) => { params.day = +day; return app.render(); },
    week: ({ app, params }) => params.fromWeek ? app.back() : app.push('week'),
    kind: (context, kind) => { context.app.coach.diet.choose(kind === 'train', shownDay(context)); return context.app.render(); },
    swap: (context, i) => { context.app.coach.diet.swap(+i, shownDay(context)); return context.app.render(); },
    shuffle: context => { context.app.coach.diet.shuffle(shownDay(context)); return context.app.render(); },
    meals: ({ app }, n) => { app.coach.diet.set({ meals: +n }); return app.render(); },
    change: ({ app }, value) => { const [dish, food] = value.split('/'); return app.push('change', { dish, food }); },
    restore: async ({ app }, dish) => { app.coach.diet.restore(dish); await app.render(); app.toast('Вернул обычный состав'); },
    food: async ({ app }, id) => { await foods.load(); return app.push('food', { id }); },
  },
};

const dayCard = ({ day, goal, training, meals }, { today, split }) => `<button type="button" class="day-menu" data-do="day" data-v="${day}"><span class="name"><b>${dayName(day, today)}</b><small>${day - today < 2 ? `${weekday(day)}, ` : ''}${dayText(day)}</small></span>
  ${split ? `<small class="load-of${training ? ' gym' : ''}">${training ? 'Тренировка' : 'Отдых'}<br>${goal.kcal} ккал</small>` : ''}
  ${meals.map(({ name, title, art }) => `<span class="dish"><span class="thumb">${picture(art)}</span><span><small>${name}</small>${esc(title)}</span></span>`).join('')}</button>`;

export const week = {
  tab: 'eat',
  sports: menu.sports,

  render({ app }) {
    const { diet } = app.coach, title = 'Меню на неделю';
    if (!diet.on) return noNorm(app, title);
    const list = diet.week, { split, days, goal } = diet, same = list?.every(x => x.goal.kcal === goal.kcal), top = `${app.backButton()}<h1 tabindex="-1">${title}</h1><p>${spanText(days[0], days.at(-1))}. Каждое утро добавляю следующий день.${diet.diet ? ` Диета: ${diet.diet.name}.` : ''}</p>`;
    if (!list) return `${header(top)}<main><section class="band"><div class="in"><h2>Меню</h2>${noMenu(diet)}</div></section></main>`;
    const cards = list.map(x => ({ ...x, meals: diet.dishesOf(x.picks) }));
    return `${header(`${top}${same ? numbers(goal) : ''}`)}<main data-art="${artOf(cards[0].meals.map(x => x.art))}">
      <section class="band"><div class="in"><h2>Семь дней</h2><p>Нажми на день: там граммы, рецепты и замены.${split ? ' Тренируешься в другой день? Открой его и поменяй, калории пересчитаю.' : ''}</p>
        <div class="week-menu">${cards.map(x => dayCard(x, diet)).join('')}</div></div></section>
      <section class="band soft"><div class="in"><h2>Не нравится?</h2><p>Одно блюдо можно заменить внутри дня. Или собери всю неделю заново.</p><div class="row">${button('another', '', 'Собрать другую неделю')}${button('go', 'products', 'Продукты и аллергены')}</div></div></section></main>`;
  },

  actions: {
    day: ({ app }, day) => app.push('menu', { day: +day, fromWeek: true }),
    async another({ app }) {
      const { diet } = app.coach;
      if (diet.touched && !await app.ask('Собрать заново?', 'Поменяю блюда во всех семи днях. То, что уже заменено в этой неделе, пропадёт. Аллергии и свои варианты блюд останутся.', 'Собрать', 'Оставить')) return;
      diet.shuffleWeek();
      await app.render();
      scrollTo({ top: 0, behavior: 'smooth' });
      app.toast('Вот другая неделя');
    },
  },
};

/** Строка состава: нажатие открывает замену. */
const part = (dish, { food, from, name, amount }) => `<li>${button('change', `${dish.id}/${from}`, `<span>${name}${food === from ? '' : `<small>вместо: ${FOODS[from][0]}</small>`}</span><b>${amount}</b>`, { cls: 'ing' })}</li>`;

/** Рецепт написан для обычного состава, поэтому о заменах говорим отдельно. */
function howTo(dish, swaps) {
  const own = swaps.map(([, food]) => cookText(food) && `${FOODS[food][0]}: ${cookText(food)}.`).filter(Boolean).join(' ');
  return [dish.how && `${own ? '<b>Рецепт для обычного состава.</b> ' : ''}${dish.how}`, own && `<b>Замена.</b> ${own[0].toUpperCase()}${own.slice(1)}`].filter(Boolean).map(text => `<p class="mut">${text}</p>`).join('');
}

const mealCard = ({ name, dish, title, art, items, swaps, gone, traces, kcal, protein }, i, diet) => `<article class="meal"><span class="thumb">${picture(art)}</span><div><small class="mut">${name}</small><h3>${esc(title)}</h3><small>${tens(kcal)} ккал, белка ${Math.round(protein)} г</small></div>
  <ul>${items.map(x => part(dish, x)).join('')}</ul>${gone.length ? `<p class="off">Без этого: ${gone.map(food => button('change', `${dish.id}/${food}`, FOODS[food][0], { cls: 'plain' })).join(', ')}</p>` : ''}
  ${traces.length ? `<p class="trace">Возможны следы, проверь упаковку: ${traces.map(([food, keys]) => `${FOODS[food][0]} (${allergenNames(keys)})`).join(', ')}.</p>` : ''}${howTo(dish, swaps.filter(([, food]) => items.some(x => x.food === food)))}
  <div class="row">${button('swap', i, 'Другое блюдо')}${dish.card ? button('food', dish.card, 'Как готовить') : ''}${diet.isMine(dish.id) ? button('restore', dish.id, 'Обычный состав') : ''}</div></article>`;
