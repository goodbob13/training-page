// Отчёт после тренировки: удалось ли выполнить план, что не вышло, результат проверки. Затем итоги.
import { LIMITS, isTimed, repRange, usesMax, workingWeight } from '../domain.js';
import { EASY, HARD, MISSED, SKIPPED } from '../coach.js';
import { LIFT, button, esc, face, header, kg, maxText, more, num, plural, read } from '../ui.js';

const EFFORT = [[EASY, 'Легко'], ['', 'Нормально'], [HARD, 'На пределе']];

// ---------- Вопросы ----------
export const report = {
  focus: true,
  sports: ({ app }) => [app.coach.currentSport].filter(Boolean),
  open({ params }) { Object.assign(params, { step: 'ask', marks: {}, values: {}, id: Date.now(), ...params.draft }); delete params.draft; },

  render(context) {
    const { app, params } = context, { current } = app.coach;
    if (!current) return app.redirect('today');
    return { ask: askView, list: listView, tests: testsView }[params.step](context, current.day);
  },

  back({ app, params }) {
    if (params.step === 'ask') return false;
    params.step = 'ask';
    app.render({ top: true });
    return true;
  },

  actions: {
    yes: context => { context.params.marks = {}; return next(context, 'ask'); },
    no: ({ app, params }) => { params.step = 'list'; return app.render({ top: true }); },
    mark: ({ app, params }, i) => { if (params.marks[i]) delete params.marks[i]; else params.marks[i] = MISSED; app.render(); },
    kind: ({ app, params }, value) => { const [i, kind] = value.split(':'); params.marks[i] = +kind; app.render(); },
    send: context => {
      const { app, params } = context;
      if (params.step === 'list' && !Object.keys(params.marks).length) return app.toast('Отметь, что не получилось');
      return next(context, params.step);
    },
  },

  on: { input: ({ params }, field) => readValue(params.values, field) },
};

/** После вопроса или списка спрашиваем про проверку максимума, если она была, и записываем. */
function next({ app, params }, from) {
  if (from !== 'tests' && app.coach.tests.some(x => !params.marks[x.index])) { params.step = 'tests'; return app.render({ top: true }); }
  const { marks, values, id, effort = null } = params, answer = { marks, values, id, effort }, snapshot = app.coach.snapshot();
  const items = app.coach.current.day.items, result = app.coach.report(answer);
  app.telegram.success();
  return app.open('summary', { summary: result, answer, snapshot, items });
}

const top = app => app.nativeBack ? '' : `<div class="top">${button('back', '', 'Назад', { cls: 'back' })}</div>`;

const askView = ({ app }, day) => header(`${top(app)}<div class="hero">${face(app.festive)}<div><p>${esc(day.title)}</p><h1 tabindex="-1">Удалось выполнить план?</h1></div></div>
    <div class="answers">${button('yes', '', 'Да', { cls: 'go' })}${button('no', '', 'Нет', { cls: 'wide' })}</div>
    <p>По ответу я пересчитаю веса следующих тренировок.</p>`).replace('class="band"', 'class="band ask"');

function listView({ app, params }, day) {
  const { coach } = app;
  const line = (item, i) => {
    const mark = params.marks[i];
    return `<div class="check${mark ? ' on' : ''}">${button('mark', i, `<b>${esc(item.metcon ? `Комплекс. ${item.metcon.label}` : item.name)}</b><small>${planText(item, coach)}</small>`, { pressed: !!mark })}
      ${mark ? `<div class="pair">${button('kind', `${i}:${MISSED}`, item.metcon ? 'Не до конца' : 'Меньше повторов или веса', { pressed: mark === MISSED })}${button('kind', `${i}:${SKIPPED}`, 'Пропущено', { pressed: mark === SKIPPED })}</div>
        ${mark === MISSED && !item.metcon && !isTimed(item) ? `<p><small>Сколько вышло? Можно не заполнять.</small></p>${fields(params.values, i, ['weight', 'reps'])}` : ''}` : ''}</div>`;
  };
  return `${header(`${top(app)}<div><h1 tabindex="-1">Что не получилось?</h1><p>Отметь упражнения. Остальные запишу как сделанные по плану.</p></div>`)}
    <main><section class="band"><div class="in"><div class="checks">${day.items.map(line).join('')}</div>${button('send', '', 'Записать тренировку', { cls: 'go' })}</div></section></main>`;
}

function testsView({ app, params }) {
  const { coach } = app;
  const box = ({ item, index, lift }) => {
    const plan = item.kind === 'max_reps' ? null : workingWeight(item, item.sets, coach.maxes, coach.step), before = coach.maxes[lift];
    return `<div class="lift"><h3>${LIFT[lift]}</h3>${fields(params.values, index, lift === 'pullup' ? ['reps'] : ['weight', 'reps'], { weight: plan && num(plan), reps: repRange(item)[0] || '' })}
      ${before ? `<small class="mut">Сейчас максимум ${maxText(lift, before)}</small>` : ''}</div>`;
  };
  return `${header(`${top(app)}<div><h1 tabindex="-1">Сегодня была проверка</h1><p>Запиши лучший подход, от него посчитаю новый максимум. Сделано ровно по плану? Оставь поля как есть.</p></div>`)}
    <main><section class="band"><div class="in"><div class="lifts">${coach.tests.filter(x => !params.marks[x.index]).map(box).join('')}</div>${button('send', '', 'Записать тренировку', { cls: 'go' })}</div></section></main>`;
}

function planText(item, coach) {
  if (item.metcon) return esc(item.metcon.scheme || item.metcon.work[0] || '');
  const reps = coach.targetReps(item) ?? item.reps, weight = workingWeight(item, item.sets, coach.maxes, coach.step) ?? coach.accessoryWeight(item);
  return `${item.sets} × ${esc(reps)}${weight ? `, ${kg(weight)}` : ''}`;
}

// ---------- Поля с точными цифрами ----------
const LABEL = { weight: ['Вес, кг', 'decimal'], reps: ['Повторы', 'numeric'], score: ['Результат', 'text'] };

function fields(values, index, names, hints = {}) {
  return `<div class="fields">${names.map(name => `<label>${LABEL[name][0]}<input data-item="${index}" data-name="${name}" inputmode="${LABEL[name][1]}" autocomplete="off" maxlength="40"
    value="${esc(values[index]?.[name] === undefined ? '' : name === 'score' ? values[index].score : num(values[index][name]))}" placeholder="${esc(hints[name] ?? '')}"></label>`).join('')}</div>`;
}

/** Переносит поле в ответ. Пустое или неверное значение ничего не меняет в плане. */
function readValue(values, { dataset: { item, name }, value: text }) {
  if (!name) return;
  const value = name === 'score' ? text.trim() || NaN : read(text), box = values[item] ??= {};
  const good = name === 'score' ? !!text.trim() : name === 'weight' ? value > 0 && value <= LIMITS.max[1] : value > 0 && value <= 200 && value % 1 === 0;
  if (good) box[name] = value; else delete box[name];
}

// ---------- Итоги ----------
function changeLine({ lift, before, after, reason }) {
  const [a, b] = [maxText(lift, before), maxText(lift, after)];
  if (!before) return `<li>${LIFT[lift]}: <b class="up">${b}</b></li>`;
  if (a === b) return `<li>${LIFT[lift]}: <b>${b}</b>, ${reason}</li>`;
  return `<li>${LIFT[lift]}: ${a} → <b class="${after > before ? 'up' : 'down'}">${b}</b>, ${reason}</li>`;
}

const word = (...forms) => plural(...forms).split('\u00a0')[1];
const block = (heading, html) => `<section class="band"><div class="in"><h2>${heading}</h2>${html}</div></section>`;

export const summary = {
  tab: 'today',
  sports: ({ app, params }) => [params.summary.program.slice(0, 2), ...(app.coach.currentSport ? [app.coach.currentSport] : [])],

  render({ app, params }) {
    const { coach } = app, s = params.summary, program = coach.catalog.get(s.program), next = coach.current, done = s.sets || s.rounds;
    const title = s.cycleFinished ? 'Цикл пройден!' : done ? s.missed.length ? 'Записано' : 'Отлично, план выполнен!' : s.weekClosed === null ? 'День пропущен' : `Неделя ${s.weekClosed + 1} закрыта`;
    const tonnes = Number((s.tonnage / 1000).toFixed(1));
    const tiles = [[s.sets, word(s.sets, 'подход', 'подхода', 'подходов')], [s.rounds, word(s.rounds, 'комплекс', 'комплекса', 'комплексов')],
      [tonnes && num(tonnes), Number.isInteger(tonnes) ? `${word(tonnes, 'тонна', 'тонны', 'тонн')} на штанге` : 'тонны на штанге']].filter(([value]) => value);
    const redo = button('fix', '', 'Отменить и заполнить заново', { cls: 'plain' });
    return `${header(`<div class="hero">${face(app.festive)}<h1 tabindex="-1">${title}</h1></div>
        ${tiles.length ? `<div class="tiles">${tiles.map(([value, name]) => `<div><span class="big">${value}</span>${name}</div>`).join('')}</div>` : ''}
        ${next ? `<p>Дальше: неделя ${next.cycle.week + 1}, день ${next.cycle.day + 1}. <b>${esc(next.day.title)}</b></p>${button('go', 'today', 'Готово', { cls: 'go' })}` : ''}`)}<main>
      ${s.cycleFinished ? block('Что дальше', `<p>${esc(program.after)}</p>${button('go', 'today', 'Подобрать следующую', { cls: 'go' })}<div class="row">${button('go', 'maxes', 'Обновить максимумы')}${button('again', program.key, 'Пройти ещё раз')}</div>`) : ''}
      ${s.missed.length ? block('Не по плану', `<ul>${[...new Set(s.missed)].map(x => `<li>${esc(x)}</li>`).join('')}</ul>`) : ''}
      ${s.tested.length ? block('Новые максимумы', `<ul class="list">${s.tested.map(changeLine).join('')}</ul>`) : ''}
      ${s.changes.length ? block(`Неделя ${s.weekClosed + 1} закрыта, максимумы пересчитаны`, `<ul class="list">${s.changes.map(changeLine).join('')}</ul>`) : ''}
      ${s.easy.length ? block('Похоже, максимум занижен', `<p>${s.easy.map(x => LIFT[x]).join(', ')}: тяжёлые подходы дались легко. Проверь этот максимум.</p><div>${button('go', 'maxes', 'Открыть максимумы')}</div>`) : ''}
      ${params.answer && done ? block('Уточнить, если хочешь', `<div class="facet"><h3>Как шло?</h3><div class="row">${EFFORT.map(([key, name]) => button('effort', key, name, { pressed: (params.answer.effort ?? '') === key })).join('')}</div></div>
        <div>${extras(coach, params)}</div><div>${redo}</div>`) : params.answer ? `<section class="band"><div class="in"><div>${redo}</div></div></section>` : ''}</main>`;
  },

  actions: {
    again: ({ app }, key) => app.push('setup', { key }),
    effort: (context, effort) => { context.params.answer.effort = effort || null; amend(context); },
    save: context => { amend(context); context.app.toast('Записано'); },
    fix: ({ app, params: { answer, snapshot } }) => { app.coach.restore(snapshot); app.store.save(); return app.open('report', { draft: answer }); },
  },

  on: { input: ({ params }, field) => params.answer && readValue(params.answer.values, field) },
};

/** Пересчитывает уже записанную тренировку с новыми подробностями. */
function amend({ app, params }) {
  app.coach.restore(params.snapshot);
  params.summary = app.coach.report(params.answer);
  app.render();
}

/** Веса подсобки и результаты комплексов: по ним подсказываем вес в следующий раз. */
function extras(coach, { items, answer: { marks, values } }) {
  const wanted = items.map((item, i) => ({ item, i })).filter(({ item, i }) => !marks[i] && (item.metcon || item.reps.includes('+') || (!usesMax(item) && !item.kind && !isTimed(item))));
  if (!wanted.length) return '';
  const line = ({ item, i }) => {
    if (item.metcon) return `<div class="lift"><h3>${esc(item.metcon.label || 'Комплекс')}</h3>${fields(values, i, ['score'], { score: coach.lastScore(item.metcon) ? `прошлый раз ${coach.lastScore(item.metcon)}` : { rounds: '5+12', time: '8:34' }[item.metcon.score] ?? '' })}</div>`;
    const usual = coach.accessoryWeight(item);
    return `<div class="lift"><h3>${esc(item.name)}</h3>${fields(values, i, usesMax(item) ? ['reps'] : ['weight', 'reps'], { weight: usual ? num(usual) : '', reps: item.reps })}</div>`;
  };
  return more('Записать веса и результаты', `<p>Запомню их и в следующий раз подскажу вес.</p><div class="lifts">${wanted.map(line).join('')}</div>${button('save', '', 'Сохранить', { cls: 'main wide' })}`);
}
