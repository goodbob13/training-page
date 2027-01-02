// Прогресс по упражнениям: поиск в «Прогрессе» и экран одного упражнения с графиком, рекордами и историей.
import { GROUPS, exerciseOf, exercises } from '../base.js';
import { MISSED, SKIPPED } from '../coach.js';
import { LIMITS, isTimed, usesMax } from '../domain.js';
import { findTracks, freshRecord, mainKind, tracks } from '../track.js';
import { button, date, esc, half, header, kg, maxText, num, plural, read } from '../ui.js';

const RECENT = 5, FOUND = 12, HISTORY = 8;
const POINTS = 60; // больше на экране телефона не разобрать

const shortDate = at => new Date(at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
const reps = n => plural(n, 'повтор', 'повтора', 'повторов');
const allTracks = coach => tracks(coach.state.log, exerciseOf);

// ---------- Кирпичики ----------
/** «105 кг, 5 × 5». Одинаковые подходы складываем, не по плану помечаем. */
export function workText([, , , sets, mark, planned]) {
  if (mark === SKIPPED) return 'пропущено';
  const groups = [];
  for (const [weight, reps] of sets) {
    const last = groups.at(-1);
    if (last && last.weight === weight && last.reps === reps) last.count++; else groups.push({ weight, reps, count: 1 });
  }
  const text = groups.map(({ weight, reps, count }) => [weight && `${num(weight)} кг`, reps === null ? !weight && 'сделано' : `${count} × ${planned ? esc(planned) : reps}`].filter(Boolean).join(', ')).join('; ');
  return mark === MISSED ? `не по плану${text ? `, вышло ${text}` : ''}` : text;
}

/** График по датам. points: [[время, значение], …], text(значение, номер точки) подписывает точку под пальцем. */
export function lineChart(title, points, text, foot = '') {
  const last = points.at(-1), values = points.map(p => p[1]), low = Math.min(...values), high = Math.max(...values), span = high - low || high * 0.1 || 1;
  const from = points[0][0], time = last[0] - from || 1;
  const place = points.map(([at, value], i) => [6 + (at - from) / time * 288, 78 - (high === low ? 0.5 : (value - low) / span) * 64, i]);
  const line = place.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  const [x, y] = place.at(-1), first = text(values[0]), now = text(last[1]);
  return `<figure class="figure" style="margin:0"><h3>${title}</h3><div class="load"><span class="big">${now}</span><small class="mut" data-tip>${first === now ? `с ${shortDate(from)}` : `было ${first}, ${shortDate(from)}`}</small></div>
    ${points.length < 2 ? '' : `<svg class="chart" viewBox="0 0 300 100" role="img" aria-label="${title}: ${first}, затем ${now}" data-chart="${esc(JSON.stringify(place.map(([px, py, i]) => [+px.toFixed(1), +py.toFixed(1), `${text(points[i][1], i)}, ${shortDate(points[i][0])}`])))}">
    <line class="base" x1="6" x2="294" y1="86" y2="86"/><path class="line" d="${line}"/><circle class="dot" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5"/>
    <text x="6" y="98">${shortDate(from)}</text>${shortDate(from) !== shortDate(last[0]) ? `<text x="294" y="98" text-anchor="end">${shortDate(last[0])}</text>` : ''}</svg>`}${foot}</figure>`;
}

/** Повторы точки. Когда человек их не называл, показываем, сколько стояло в плане. */
const repsOf = ({ reps: n, planned }) => planned ? `по плану ${planned}` : n && reps(n);
const setText = point => [point.weight && kg(point.weight), repsOf(point)].filter(Boolean).join(', ');

// ---------- Раздел в «Прогрессе» ----------
/** Маленький график без подписей. */
function spark(points) {
  const values = points.slice(-20).map(x => x.value), low = Math.min(...values), span = Math.max(...values) - low;
  if (values.length < 2) return '';
  const place = values.map((v, i) => [3 + i / (values.length - 1) * 66, span ? 27 - (v - low) / span * 24 : 15]), [x, y] = place.at(-1);
  return `<svg viewBox="0 0 74 30" aria-hidden="true"><path d="M${place.map(p => p.map(n => n.toFixed(1)).join(' ')).join('L')}"/><circle cx="${x}" cy="${y.toFixed(1)}" r="3"/></svg>`;
}

function trackButton(track) {
  const kind = mainKind(track), points = track.points[kind], times = plural(track.sessions.length, 'раз', 'раза', 'раз');
  const change = points ? points.at(-1).value - points[0].value : 0;
  const note = !points ? `Сделано ${times}` : kind === 'weight' ? `Рекорд ${setText(track.records.weight)}` : track.records.reps.planned ? `Сделано ${times}, ${repsOf(track.records.reps)}` : `Рекорд ${reps(track.records.reps.value)}`;
  return button('track', track.key, `<span><b>${esc(track.name)}</b><small>${esc(note)}</small>${freshRecord(track) ? '<small class="up">Новый рекорд</small>' : ''}</span>
    ${points ? `<span class="spark">${spark(points)}${change ? `<small class="${change > 0 ? 'up' : ''}">${change > 0 ? '+' : '−'}${num(Math.abs(change))}${kind === 'weight' ? '\u00a0кг' : ''}</small>` : ''}</span>` : ''}`, { cls: 'track' });
}
const trackList = list => `<div class="tracks">${list.map(trackButton).join('')}</div>`;

/** Раздел под главными максимумами. shown: движения, графики которых уже есть выше, их без поиска не повторяем. */
export function tracksSection({ app, params }, shown) {
  const list = allTracks(app.coach);
  if (!list.length) return '';
  return `<section class="band"><div class="in"><h2>Все упражнения</h2><p>Выбери или найди любое упражнение, которое делал: покажу график и личный рекорд.</p>
    <div class="find"><input id="trackQuery" type="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Поиск по упражнениям"
      placeholder="Например, жим гантелей" value="${esc(params.query ?? '')}">${button('trackClear', '', 'Стереть', { cls: params.query ? '' : 'gone' })}</div>
    <div id="trackList" class="found" data-shown="${shown.join(' ')}">${trackResults(list, params, shown)}</div></div></section>`;
}

function trackResults(list, { query = '', every }, shown) {
  if (query.trim()) return foundTracks(list, query);
  if (every) {
    const groups = [...Object.entries(GROUPS), [undefined, 'Другие']].map(([key, name]) => [name, list.filter(x => x.card?.group === key)]).filter(([, own]) => own.length);
    return groups.map(([name, own]) => `<div class="facet"><h3>${name}</h3>${trackList(own)}</div>`).join('') + `<div>${button('trackEvery', '', 'Свернуть')}</div>`;
  }
  const other = list.filter(x => !shown.includes(x.lift)), recent = other.slice(0, RECENT);
  return `${recent.length ? `<div class="facet"><h3>Недавние</h3>${trackList(recent)}</div>` : ''}${list.length > recent.length ? `<div>${button('trackEvery', '', `Показать все, ${list.length}`)}</div>` : ''}`;
}

function foundTracks(list, query) {
  const { items, typo } = findTracks(list, query);
  if (items.length) return `<div class="facet"><h3 role="status">${typo ? 'Похоже на это' : `Нашлось: ${items.length}`}</h3>${trackList(items.slice(0, FOUND))}</div>`;
  const known = exercises.entries ? exercises.find(query).items.slice(0, 3) : [];
  return known.length ? `<p role="status">Этого упражнения в твоём дневнике ещё нет. Можно посмотреть, как его делать:</p><div class="row">${known.map(x => button('exercise', x.name, esc(x.name))).join('')}</div>`
    : '<p role="status">Ничего не нашлось. Попробуй другое название или мышцу, например «спина».</p>';
}

/** Меняет только список, чтобы клавиатура и курсор остались на месте. */
function refresh({ app, params }) {
  const box = document.getElementById('trackList');
  box.innerHTML = trackResults(allTracks(app.coach), params, box.dataset.shown.split(' '));
  document.getElementById('trackQuery').nextElementSibling.classList.toggle('gone', !params.query);
}

export const trackActions = {
  track: ({ app }, key) => app.push('track', { key }),
  trackEvery: context => { context.params.every = !context.params.every; refresh(context); },
  trackClear(context) {
    const field = document.getElementById('trackQuery');
    context.params.query = field.value = '';
    refresh(context);
    field.focus();
  },
};
export function trackInput(context, field) {
  if (field.id !== 'trackQuery') return;
  context.params.query = field.value;
  refresh(context);
}

/** Ссылка на прогресс из других мест. card: карточка базы. Пусто, если упражнения в дневнике ещё нет. */
export function trackLink(coach, card, text) {
  const own = allTracks(coach).find(x => x.key === card.id);
  return own ? `<div>${button('track', own.key, text)}</div>` : '';
}
/** То же для движения со своим максимумом. */
export function liftLink(list, lift) {
  const own = list.find(x => x.lift === lift);
  return own ? `<div>${button('track', own.key, 'Все подходы и рекорд')}</div>` : '';
}
export const trackedLifts = coach => allTracks(coach).filter(x => x.lift);

// ---------- Экран упражнения ----------
const KINDS = { weight: 'Вес', lift: 'Максимум', max: 'Расчётный максимум', reps: 'Повторы' };
const ABOUT = {
  max: 'Сколько ты поднял бы один раз. Считаю по весу и повторам, поэтому рост видно, даже если вес прежний, а повторов стало больше.',
  lift: 'От этой цифры программа считает рабочие веса.',
};

/** Графики упражнения: {вид: {points, text}}. */
function chartsOf({ state }, track) {
  const own = Object.fromEntries(Object.entries(track.points).map(([kind, list]) => {
    const shown = list.slice(-POINTS), value = v => kind === 'reps' ? reps(v) : kg(kind === 'max' ? half(v) : v);
    return [kind, { points: shown.map(x => [x.at, x.value]), text: (v, i) => i === undefined || kind === 'reps' ? value(v) : kind === 'max' ? `${value(v)}: ${setText(shown[i])}` : `${setText(shown[i])}${shown[i].light ? ', лёгкая неделя' : ''}` }];
  }));
  const history = (track.lift && state.maxes[track.lift] && state.history[track.lift])?.slice(-POINTS) ?? [];
  if (history.length) own.lift = { points: history, text: v => maxText(track.lift, v) };
  return Object.fromEntries(Object.keys(KINDS).filter(kind => own[kind]).map(kind => [kind, own[kind]]));
}

/** Последний отчёт, в который ещё можно вписать вес: {id, marks, values, effort, places}. */
function blank({ pastDays }, track) {
  const last = track.sessions.at(-1), day = pastDays.find(x => x.id === last.id && x.type === 'report');
  if (!day || last.work.some(([, , , sets]) => sets.some(([weight]) => weight))) return null;
  const names = new Set(last.work.map(x => x[0]));
  const places = day.plan.items.flatMap((item, i) => names.has(item.name) && item.loaded && !item.metcon && !item.kind && !usesMax(item) && !isTimed(item) && !day.marks[i] ? [i] : []);
  return places.length ? { ...day, places, at: last.at } : null;
}

/** Повторов здесь не бывает: планка, ходьба с весом. */
const timed = ({ sessions }) => { const sets = sessions.flatMap(s => s.work.flatMap(x => x[3])); return sets.length > 0 && sets.every(([, n]) => n === null); };

const trackOf = ({ app, params }) => allTracks(app.coach).find(x => x.key === params.key);

export const track = {
  tab: 'progress',
  ready: () => exercises.load().catch(error => console.warn(error)), // без базы просто не сложатся разные названия
  sports: ({ app }) => [app.coach.pastSport].filter(Boolean),

  render(context) {
    const { app, params } = context, { coach } = app, x = trackOf(context);
    if (!x) return app.redirect('progress'); // дневник заменили с другого устройства
    const { weight, max, reps: most } = x.records, charts = chartsOf(coach, x), kinds = Object.keys(charts), kind = charts[params.kind] ? params.kind : kinds[0];
    const tiles = [weight && [kg(weight.value), 'самый большой вес', weight], max && [kg(half(max.value)), 'расчётный максимум', max], most && [most.planned ? esc(most.planned) : most.value, most.planned ? 'повторов по плану' : 'больше всего повторов', most]].filter(Boolean);
    const many = new Set(x.sessions.flatMap(s => s.work.map(w => w[0]))).size > 1; // разные названия одного упражнения
    const empty = blank(coach, x), shown = x.sessions.slice(-(params.shown ?? HISTORY)).reverse();
    return `${header(`${app.backButton()}<div><h1 tabindex="-1">${esc(x.name)}</h1><p>Сделано ${plural(x.sessions.length, 'раз', 'раза', 'раз')}, ${x.sessions.length > 1 ? 'впервые ' : ''}${date(x.sessions[0].at)}</p></div>
        ${tiles.length ? `<div class="tiles records">${tiles.map(([value, name, set], i) => `<div><span class="big">${value}</span>${name}<small class="mut">${[set.weight && esc(i ? setText(set) : repsOf(set) || ''), shortDate(set.at)].filter(Boolean).join(', ')}</small></div>`).join('')}</div>` : ''}
        ${freshRecord(x) ? '<p class="up">Последняя тренировка принесла новый рекорд.</p>' : ''}`)}<main>
      ${empty ? `<section class="band"><div class="in"><h2>Какой был вес?</h2><p>${date(empty.at)[0].toUpperCase() + date(empty.at).slice(1)} вес не записан. Впиши его, и появится график, а в следующий раз я подскажу, сколько брать.</p>
        <div class="find"><input id="trackWeight" inputmode="decimal" autocomplete="off" maxlength="6" aria-label="Вес, кг" placeholder="Вес, кг" data-enter="weightSave">${button('weightSave', '', 'Записать', { cls: 'main' })}</div></div></section>` : ''}
      ${kind ? `<section class="band"><div class="in"><h2>График</h2>${kinds.length > 1 ? `<div class="row" role="group" aria-label="Что показать">${kinds.map(k => button('kind', k, KINDS[k], { pressed: k === kind })).join('')}</div>` : ''}
        <div class="lifts">${lineChart(KINDS[kind], charts[kind].points, charts[kind].text)}</div>${about(kind, charts[kind], x)}</div></section>`
    : empty ? '' : `<section class="band"><div class="in"><p>${timed(x) ? 'Здесь важно время или расстояние, поэтому график не строю. Ниже все дни, когда ты это делал.' : 'Веса пока не записаны, поэтому графика нет. Их можно вписать после тренировки, в разделе «Записать веса и результаты».'}</p></div></section>`}
      <section class="band soft"><div class="in"><h2>История</h2><ul class="list history">${shown.map(s => `<li><span class="mut">${shortDate(s.at)}</span><span>${s.work.map(w => `${many ? `<small class="mut">${esc(w[0])}</small>` : ''}${workText(w)}`).join('<br>')}</span></li>`).join('')}</ul>
        ${x.sessions.length > shown.length ? `<div>${button('more', '', 'Показать ещё')}</div>` : ''}${x.card ? `<div>${button('exercise', x.card.name, 'Как делать это упражнение')}</div>` : ''}</div></section></main>`;
  },

  actions: {
    kind: ({ app, params }, kind) => { params.kind = kind; return app.render(); },
    more: ({ app, params }) => { params.shown = (params.shown ?? HISTORY) + 20; return app.render(); },
    async weightSave(context) {
      const { app } = context, { coach } = app, day = blank(coach, trackOf(context)), value = read(document.getElementById('trackWeight').value);
      if (!(value > 0 && value <= LIMITS.max[1])) return app.toast(`Нужно число от 1 до ${LIMITS.max[1]}`);
      const values = { ...day.values };
      for (const i of day.places) values[i] = { ...values[i], weight: value };
      coach.amend(day.id, { ...day, values });
      await app.render();
      app.toast('Вес записан');
    },
  },
};

function about(kind, { points }, { points: { weight } }) {
  const text = ABOUT[kind] ?? (kind === 'weight' && weight.some(x => x.lift) ? 'Вес то больше, то меньше: так задумано в программе, лёгкие дни чередуются с тяжёлыми.' : '');
  return `${points.length < 2 ? '<p>Линия появится после следующей тренировки с этим упражнением.</p>' : ''}${text ? `<p class="mut">${text}</p>` : ''}`;
}
