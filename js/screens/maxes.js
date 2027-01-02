// Максимумы: ввод подхода, пересчёт в разовый и штанга, которая собирается на глазах.
import { BENCHMARKS, CHILD, LIMITS, MAX_REPS, STRENGTH, repMax, roundTo, usesMax, workingWeight } from '../domain.js';
import { LIFT, SOURCE, barbell, button, clock, esc, half, header, isReps, isStrength, kg, maxText, num, platesText, read, readTime } from '../ui.js';
import { ESTIMATED, DERIVED } from '../coach.js';

const isTime = lift => lift === 'row' || lift === 'run';

/** Цифры для примера в поля не подставляем: их легко принять за свои. */
const real = info => info.source === 'sample' ? { value: null, source: null } : info;
/** Максимум человека. */
const known = (coach, lift) => real(coach.maxInfo(lift));
/** Человек этой цифры не называл: в поле она только подсказка. */
const isGuess = ({ value, source }) => !value || source === ESTIMATED || source === DERIVED;
/** Что показывать, пока в поле нет верной цифры. Свою цифру стёрли: уже не её, а прикидку. */
const fallback = ({ coach }, params, lift) => params.drafts?.[lift]?.erase ? coach.guessMax(lift) : coach.maxInfo(lift);

/** Синяя шапка: выбранное движение на штанге. */
export function liftHeader({ app, params }, lifts, title, subtitle = '') {
  const strength = lifts.filter(isStrength), { coach } = app;
  params.lift = lifts.includes(params.lift) ? params.lift : strength[0] ?? lifts[0];
  const text = `${app.backButton()}<h1 tabindex="-1">${title}</h1>${subtitle ? `<p>${subtitle}</p>` : ''}`;
  if (!strength.length) return header(text);
  return header(`${text}<div id="onbar">${onBar({ app, params })}</div>
    ${strength.length > 1 ? `<div class="chips" data-keep="lifts" role="group" aria-label="Движение на штанге">${strength.map(x => button('show', x,
      `${LIFT[x]}, ${num(half(coach.maxInfo(x).value))}`, { pressed: x === params.lift })).join('')}</div>` : ''}`);
}

function onBar({ app, params }) {
  const lift = isStrength(params.lift) ? params.lift : 'squat', { step } = app.coach;
  const value = draft(params, lift) ?? fallback(app, params, lift).value, weight = roundTo(value, step);
  const put = params.shown !== weight;
  params.shown = weight;
  return `<div class="load"><span class="big">${kg(half(value))}</span><span>${LIFT[lift]}, на один раз</span></div>${barbell(weight, step, put)}<p><small>${platesText(weight, step)}</small></p>`;
}

const fieldText = (lift, value) => isTime(lift) ? clock(value) : isReps(lift) ? String(Math.round(value)) : num(half(value));

/** Поля для каждого движения: вес и повторы, время или только повторы. */
export function liftFields({ app, params }, lifts) {
  params.drafts ??= {};
  return `<div class="lifts">${lifts.map(lift => {
    const { value, source } = known(app.coach, lift), saved = params.drafts[lift] ?? {};
    const guess = isGuess({ value, source });
    const field = (part, label, current, mode) => `<label>${label}<input id="${lift}-${part}" data-lift="${lift}" data-part="${part}" inputmode="${mode}" autocomplete="off" value="${esc((saved.erase ? saved[part] : saved[part] || null) ?? (guess ? '' : current))}" placeholder="${guess && value ? esc(current) : ''}"></label>`;
    const fields = isTime(lift) ? field('w', 'Лучшее время, мин:с', value ? fieldText(lift, value) : '', 'text')
      : isReps(lift) ? field('w', 'Сколько раз за один подход', value ? fieldText(lift, value) : '', 'numeric')
        : `<div class="two">${field('w', 'Вес, кг', fieldText(lift, value), 'decimal')}<span>×</span>${field('r', 'Повторы', 1, 'numeric')}</div>`;
    return `<div class="lift${lift === params.lift ? ' on' : ''}" data-box="${lift}"><h3>${LIFT[lift]}</h3>${fields}<small class="mut" id="${lift}-out">${result(app, params, lift)}</small></div>`;
  }).join('')}</div>`;
}

function result(app, params, lift) {
  const value = draft(params, lift), saved = params.drafts?.[lift];
  if (value) return `Максимум ${maxText(lift, value)}`;
  if (saved?.w) return mistake(lift);
  const { value: now, source } = real(fallback(app, params, lift));
  return now ? `${maxText(lift, now)}, ${SOURCE[source]}` : 'Не введён, можно оставить пустым';
}

/** Первая ошибка в набранном, для сообщения. Пустая строка, если всё верно. */
export function firstMistake(params) {
  const lift = Object.keys(params.drafts ?? {}).find(x => params.drafts[x].w && !draft(params, x));
  return lift ? `${LIFT[lift]}. ${mistake(lift)}` : '';
}

export function mistake(lift) {
  if (isTime(lift)) return lift === 'row' ? 'Нужно время, например 8:15' : 'Нужно время, например 27:30';
  if (isReps(lift)) return `Нужно число повторов от ${LIMITS[lift].join(' до ')}`;
  return `Нужен вес от ${LIMITS.max[0]} до ${LIMITS.max[1]} кг и до ${MAX_REPS} повторов`;
}

/** Максимум из того, что сейчас набрано в полях. null, если поле пустое или с ошибкой. */
function draft(params, lift) {
  const saved = params.drafts?.[lift];
  if (!saved?.w) return null;
  const w = isTime(lift) ? readTime(saved.w) : read(saved.w), [low, high] = LIMITS[lift] ?? LIMITS.max;
  if (!(w >= low && w <= high)) return null;
  if (!isStrength(lift)) return Math.round(w);
  const r = saved.r ? read(saved.r) : 1;
  return r >= 1 && r <= MAX_REPS && r % 1 === 0 ? repMax(w, r) : null;
}

/** Сохраняет набранное и убирает стёртое. Веса текущей недели пересчитываются сразу. */
export function commitLifts({ app, params }, only) {
  const { coach } = app, texts = [];
  for (const lift of only ? [only] : Object.keys(params.drafts ?? {})) {
    const value = draft(params, lift), before = known(coach, lift).value;
    if (params.drafts[lift]?.erase) { texts.push(erase(coach, params, lift)); continue; }
    if (!value || params.done?.[lift] === value) continue;
    const plan = weekWeights(coach, lift);
    coach.enterMax(lift, value);
    (params.done ??= {})[lift] = value;
    const next = weekWeights(coach, lift), i = next.findIndex((x, n) => x[1] !== plan[n][1]);
    texts.push(`${LIFT[lift]}: ${before ? `${maxText(lift, before)} → ` : ''}${maxText(lift, value)}${i < 0 ? '' : `. ${next[i][0]} на этой неделе: ${num(next[i][1])} кг`}`);
  }
  if (texts.length) app.toast(texts.at(-1));
}

function erase(coach, params, lift) {
  coach.eraseMax(lift);
  params.drafts[lift].erase = false;
  delete params.done?.[lift]; // ту же цифру можно ввести снова
  const { value } = known(coach, lift), field = document.getElementById(`${lift}-w`);
  if (field) field.placeholder = value ? fieldText(lift, value) : '';
  return erasedText(coach, lift);
}

/** Сообщение после стёртого максимума. */
export function erasedText(coach, lift) {
  const { value } = known(coach, lift);
  return `${LIFT[lift]}: твоя цифра убрана${value ? `, пока считаю от своей оценки ${maxText(lift, value)}` : ''}`;
}

function weekWeights(coach, lift) {
  const now = coach.catalog.sport(coach.currentSport) && coach.current;
  if (!now) return [];
  return now.program.weeks[now.cycle.week].days.flatMap(d => d.items).filter(i => usesMax(i) && i.base === lift)
    .map(i => [i.name, workingWeight(i, i.sets, coach.maxes, coach.step) ?? 0]);
}

/** Общие для двух экранов события полей. */
export const liftEvents = {
  input(context, field) {
    const { app, params } = context, { lift, part } = field.dataset;
    if (!lift) return;
    const box = field.closest('[data-box]');
    const weight = box.querySelector('[data-part=w]');
    const w = weight.value.trim() || (part === 'r' ? weight.placeholder : '');
    (params.drafts ??= {})[lift] = { w, r: box.querySelector('[data-part=r]')?.value ?? '', erase: !w && !isGuess(known(app.coach, lift)) };
    document.getElementById(`${lift}-out`).textContent = result(app, params, lift);
    liftEvents.show(context, lift);
  },
  focus(context, field) { if (field.dataset.lift) liftEvents.show(context, field.dataset.lift); },
  blur(context, field, next) { // уходим из движения целиком, а не из веса в повторы
    const { lift } = field.dataset;
    if (lift && next?.dataset?.lift !== lift) commitLifts(context, lift);
  },
  show({ app, params }, lift) {
    if (!isStrength(lift)) return;
    params.lift = lift;
    const place = document.getElementById('onbar');
    if (place) place.innerHTML = onBar({ app, params });
    document.querySelectorAll('[data-do=show]').forEach(b => {
      b.setAttribute('aria-pressed', b.dataset.v === lift);
      b.textContent = `${LIFT[b.dataset.v]}, ${num(half(draft(params, b.dataset.v) ?? fallback(app, params, b.dataset.v).value))}`;
    });
    document.querySelectorAll('[data-box]').forEach(b => b.classList.toggle('on', b.dataset.box === lift));
  },
};

// ---------- Вкладка «Максимумы» ----------
export const maxes = {
  sports: ({ app }) => app.coach.currentSport ? [app.coach.currentSport] : [],
  tab: 'progress',

  render(context) {
    const { app } = context, { coach } = app, needed = coach.current?.program.maxes ?? ['squat', 'bench', 'deadlift'];
    const all = [...STRENGTH, ...BENCHMARKS], main = all.filter(x => needed.includes(x) || coach.state.maxes[x]);
    const rest = all.filter(x => !main.includes(x));
    return `${liftHeader(context, all, 'Мои максимумы')}<main><section class="band"><div class="in">
      <p>Максимум это самый большой вес, который ты можешь поднять один раз. Проверять его не обязательно: введи свой лучший подход, например 100 кг на 5 раз, и я посчитаю максимум сам. Веса в программе сразу изменятся.</p>
      ${coach.athlete?.child ? `<p>Тебе нет ${CHILD}: не проверяй, сколько поднимешь один раз. Лучше введи вес, который чисто поднимаешь 3–8 раз.</p>` : ''}
      ${liftFields(context, main)}
      ${rest.length ? `<details><summary>Другие упражнения</summary>${liftFields(context, rest)}</details>` : ''}
      <p class="mut">Вводи только то, что получается без ошибок в технике. Если завысить цифру, веса в программе окажутся слишком тяжёлыми.</p></div></section></main>`;
  },

  leave: context => commitLifts(context),
  actions: { show: (context, lift) => liftEvents.show(context, lift) },
  on: liftEvents,
};
