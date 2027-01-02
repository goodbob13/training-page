// Разминка перед днём программы: разогрев, общая суставная, движения под этот день, подводящие подходы.
import { exerciseOf, exercises } from '../base.js';
import { sportOf } from '../catalog.js';
import { play, thumb } from '../shapes.js';
import { button, esc, header, kg, linkify, lower, more } from '../ui.js';
import { warmupFor } from '../warmup.js';

const shelf = { get: id => exercises.get(id), named: exerciseOf };
const SOURCES = [
  ['Разогрев и подводка вместе лучше, чем одна подводка: в опыте на 13 тренированных людях максимум в жиме ногами вышел выше примерно на 8%.', 'Abad, 2011', 'https://read.qxmd.com/read/21544000/combination-of-general-and-specific-warm-ups-improves-leg-press-one-repetition-maximum-compared-with-specific-warm-up-in-trained-individuals'],
  ['Разогрев должен быть лёгким: 15 минут в спокойном темпе немного помогли силе, а 15 минут в среднем темпе её снизили.', 'Barroso, 2012', 'https://read.qxmd.com/read/22692116/the-effects-of-different-intensities-and-durations-of-the-general-warm-up-on-leg-press-1rm'],
  ['Одних лёгких подходов мало: присед шёл лучше после 6 повторов примерно с 80% рабочего веса. Поэтому последняя ступень подводки близка к рабочей.', 'Ribeiro, 2020', 'https://pubmed.ncbi.nlm.nih.gov/32971729/'],
  ['Долгая растяжка без движения перед силовой не нужна: от минуты и дольше на мышцу она снижала результат почти на 5%. Движения с нарастающей амплитудой его чуть повышали.', 'Behm, 2016', 'https://pubmed.ncbi.nlm.nih.gov/26642915/'],
  ['Разминка из упражнений FIFA 11+ снижала число травм у футболистов примерно на треть.', 'обзор испытаний, 2015', 'https://www.pubmed.gov/26403470/'],
];

export const warmup = {
  tab: 'today',
  sports: ({ params }) => [sportOf(params.key)],
  ready: () => exercises.load(),

  render({ app, params }) {
    const { coach } = app, { cycle } = coach.state, program = coach.catalog.get(params.key), day = cycle?.program === params.key ? coach.dayAt(params.week, params.day) : program.weeks[params.week].days[params.day]; // под замены, если они есть
    const maxes = coach.maxesAtWeek(program, params.week, cycle?.program === params.key ? cycle.week : 0); // те же веса, что в плане этой недели
    const home = program.sport === 'hm', plan = warmupFor(day, shelf, { home, gear: program.gear, maxes, step: coach.step });
    play();
    return `${header(`${app.backButton()}<div><h1 tabindex="-1">Разминка</h1><p>${esc(day.title)}. ${home ? 'Около 10 минут' : 'Около 15 минут'}.</p></div>`)}<main>
      <section class="band"><div class="in"><h2>1. Разогрев</h2>${home ? `<p>Нужно согреться, а не устать: к концу дыхание чаще, но говорить легко.</p>${moves(plan.raise)}`
    : '<p>5 минут на любом тренажёре: быстрая ходьба, велотренажёр или гребля. Темп лёгкий, можешь говорить целыми фразами. Задача согреться, а не устать.</p>'}</div></section>
      <section class="band soft"><div class="in"><h2>2. Суставы</h2><p>Сверху вниз, около 4 минут. Каждое движение начинай с маленького размаха.</p>${moves(plan.general)}</div></section>
      <section class="band"><div class="in"><h2>3. Под сегодняшние упражнения</h2><p>Один круг, около 4 минут. Мышцы включаются, но не устают.</p>${moves(plan.special)}</div></section>
      <section class="band soft"><div class="in"><h2>4. Лёгкие подходы перед тяжёлыми</h2><p>Рабочий вес это тот, что стоит в плане. К нему идут постепенно, чтобы мышцы и суставы привыкли.</p>${plan.leads.map(leadUp).join('')}${closing(plan)}</div></section>
      <section class="band"><div class="in"><h2>Важно</h2><ul><li>Боль в суставе это сигнал остановиться. Уменьши размах или пропусти движение.</li>
        <li>Мало времени? Пропусти только часть 2.${plan.short ? ` Короткий вариант из самой программы: ${esc(lower(plan.short))}.` : ''}</li></ul>
        ${more('Почему разминка такая', `<ul>${SOURCES.map(([text, name, url]) => `<li>${esc(text)} ${linkify(`[${name}](${url})`)}</li>`).join('')}</ul>
        <p>Полной защиты от травм разминка не даёт. Для силовых тренировок прямых опытов о травмах почти нет, поэтому снижение риска здесь разумное предположение, а польза для силы проверена. Набор движений под каждый день составили мы.</p>`)}</div></section></main>`;
  },

  actions: { open: ({ app }, id) => app.push('exercise', { id }) },
};

const moves = list => `<div class="moves">${list.map(({ x, dose, brief, why }) => button('open', x.id,
  `${thumb(x, true)}<span><b>${esc(x.name)}</b><em>${esc(dose)}</em><small>${esc(brief)}</small>${why ? `<small class="why">Для: ${esc(lower(why.name))}</small>` : ''}</span>`, { cls: 'card' })).join('')}</div>`;

/** Лесенка подходов: веса, если они посчитаны, иначе доли рабочего веса. */
function leadUp({ name, weight, sets, share }) {
  if (sets && !sets.length) return `<p><b>${esc(name)}.</b> Вес в плане близок к пустой штанге: сделай с ним один лёгкий подход на 8 повторов.</p>`;
  const steps = sets ? [...sets.map(([w, reps]) => [kg(w), reps]), [kg(weight), 'работа']] : [...share.map(([part, reps]) => [part ? `${part}%` : 'пустая штанга', reps]), ['100%', 'работа']];
  return `<div><h3>${esc(name)}</h3><ol class="ladder">${steps.map(([load, reps]) => `<li><b>${load}</b><small>${reps === 'работа' ? 'вес из плана' : `${reps} ${reps % 10 > 1 && reps % 10 < 5 ? 'раза' : 'раз'}`}</small></li>`).join('')}</ol>${sets ? '' : '<p class="mut">100% это вес первого подхода в плане.</p>'}</div>`;
}

const closing = ({ leads, mixed }) => leads.length
  ? `<p>Между этими подходами отдыхай около минуты, перед весом из плана 2–3 минуты.${mixed ? ' Перед комплексом повтори его движения по 3–5 раз с лёгким весом.' : ' Для остальных упражнений хватит одного лёгкого подхода.'}</p>`
  : `<p>${mixed ? 'Пройди движения комплекса по 3–5 раз легко и без спешки. Первые минуты самой работы тоже держи темп ниже обычного.' : 'Перед каждым упражнением сделай один лёгкий подход: вдвое меньше повторов и меньше вес.'}</p>`;
