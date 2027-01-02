// Отчёт после тренировки: удалось ли выполнить план, что не вышло, результат проверки. Затем итоги.
// Тот же отчёт с параметром edit исправляет уже прошедший день.
import { sportOf } from '../catalog.js';
import { LIMITS, isTimed, repRange, usesMax, workingWeight } from '../domain.js';
import { when } from './calendar.js';
import { outcome } from './past.js';
import { EASY, HARD, MISSED, SKIPPED } from '../coach.js';
import { LIFT, button, dayName, esc, face, header, isReps, kg, lower, maxText, num, picture, plural, read } from '../ui.js';

const EFFORT = [[EASY, 'Легко'], ['', 'Нормально'], [HARD, 'На пределе']];

// ---------- Вопросы ----------
export const report = {
  focus: true,
  sports: ({ app }) => [app.coach.pastSport].filter(Boolean),
  open({ params }) { Object.assign(params, { step: 'ask', marks: {}, values: {}, id: Date.now() }); },

  render(context) {
    const { app, params } = context;
    if (params.edit && !params.coach) { // веса и максимумы показываем такими, какими они были в тот день
      const day = app.coach.pastDays.find(x => x.id === params.edit);
      if (!day) return app.redirect('today');
      const { id, type, marks = {}, values = {}, effort } = day;
      Object.assign(params, structuredClone({ id, marks, values, effort }), { was: type, coach: app.coach.before(id) });
    }
    const { current } = coachOf(context);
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
    undo: ({ app, params }) => { app.coach.undo(params.id); app.open('today'); app.toast('Отчёт отменён, этот день снова впереди'); },
    yes: context => { for (const i in context.params.marks) toggle(context.params, i); return next(context, 'ask'); },
    no: ({ app, params }) => { params.step = 'list'; return app.render({ top: true }); },
    mark: ({ app, params }, i) => { toggle(params, i); app.render(); },
    kind: ({ app, params }, value) => { const [i, kind] = value.split(':'); params.marks[i] = +kind; app.render(); },
    send: context => {
      const { app, params } = context;
      if (params.step === 'list' && !Object.keys(params.marks).length) return app.toast('Отметь, что не получилось');
      return next(context, params.step);
    },
  },

  on: { input: ({ params }, field) => readValue(params.values, field) },
};

/** Ставит или снимает отметку. Набранные цифры относились к прежнему ответу. */
function toggle({ marks, values }, i) {
  if (marks[i]) delete marks[i]; else marks[i] = MISSED;
  delete values[i];
}

/** Тренер на день отчёта: сегодняшний или каким он был перед исправляемым днём. */
const coachOf = ({ app, params }) => params.coach ?? app.coach;

/** После вопроса или списка спрашиваем про проверку максимума, если она была, и записываем. */
function next(context, from) {
  const { app, params } = context, coach = coachOf(context);
  if (from !== 'tests' && coach.tests.some(x => !params.marks[x.index])) { params.step = 'tests'; return app.render({ top: true }); }
  const { marks, values, id, effort = null } = params, answer = { marks, values, id, effort }, { items } = coach.current.day;
  const result = params.edit ? app.coach.amend(id, answer) : app.coach.report(answer);
  app.telegram.success();
  return app.open('summary', { summary: result, answer: { ...answer, id: result.id }, items, edited: !!params.edit, coach: params.coach });
}

const top = app => app.nativeBack ? '' : `<div class="top">${button('back', '', 'Назад', { cls: 'back' })}</div>`;

const askView = ({ app, params }, day) => header(`${top(app)}<div class="hero">${face(app.festive)}<div><p>${params.edit ? `${dayName(coachOf({ app, params }).current.cycle)}. ` : ''}${esc(day.title)}</p><h1 tabindex="-1">Удалось выполнить план?</h1></div></div>
    <div class="answers">${button('yes', '', 'Да', { cls: 'go' })}${button('no', '', 'Нет', { cls: 'wide' })}</div>
    ${params.edit ? `<p>Сейчас записано: ${lower(outcome({ type: params.was, marks: params.marks, plan: day }))}. Ответь заново, и я пересчитаю всё, что было после.</p>
      ${app.coach.canUndo(params.id) ? `<div>${button('undo', '', 'Отменить запись, этот день ещё впереди', { cls: 'plain' })}</div>` : ''}` : '<p>По ответу я пересчитаю веса следующих тренировок. Ошибёшься, отчёт можно исправить в любой день.</p>'}`).replace('class="band"', 'class="band ask"');

function listView({ app, params }, day) {
  const coach = coachOf({ app, params });
  const line = (item, i) => {
    if (item.skip) return `<div class="check"><p class="mut">${esc(item.name)}: сегодня не делаем</p></div>`;
    const mark = params.marks[i];
    return `<div class="check${mark ? ' on' : ''}">${button('mark', i, `<b>${esc(item.metcon ? `Комплекс. ${item.metcon.label}` : item.name)}</b><small>${planText(item, coach)}</small>`, { pressed: !!mark })}
      ${mark ? `<div class="pair">${button('kind', `${i}:${MISSED}`, item.metcon ? 'Не до конца' : 'Меньше повторов или веса', { pressed: mark === MISSED })}${button('kind', `${i}:${SKIPPED}`, 'Пропущено', { pressed: mark === SKIPPED })}</div>
        ${mark === MISSED && !item.metcon && !isTimed(item) ? `<p><small>Сколько вышло? Можно не заполнять.</small></p>${fields(params.values, i, item.loaded && item.kind !== 'reps_pct' ? ['weight', 'reps'] : ['reps'])}` : ''}` : ''}</div>`;
  };
  return `${header(`${top(app)}<div><h1 tabindex="-1">Что не получилось?</h1><p>Отметь упражнения. Остальные запишу как сделанные по плану.</p></div>`)}
    <main><section class="band"><div class="in"><div class="checks">${day.items.map(line).join('')}</div>${button('send', '', 'Записать тренировку', { cls: 'go' })}</div></section></main>`;
}

function testsView({ app, params }) {
  const coach = coachOf({ app, params });
  const box = ({ item, index, lift }) => {
    const plan = item.kind === 'max_reps' ? null : workingWeight(item, item.sets, coach.maxes, coach.step), before = coach.maxes[lift];
    return `<div class="lift"><h3>${LIFT[lift]}</h3>${fields(params.values, index, isReps(lift) ? ['reps'] : ['weight', 'reps'], { weight: plan && num(plan), reps: repRange(item)[0] || '' })}
      ${before ? `<small class="mut">Сейчас максимум ${maxText(lift, before)}</small>` : ''}</div>`;
  };
  return `${header(`${top(app)}<div><h1 tabindex="-1">${params.edit ? 'В этот день' : 'Сегодня'} была проверка</h1><p>${coach.tests.every(x => isReps(x.lift)) ? 'Запиши, сколько вышло чистых повторов: это твой новый максимум.' : 'Запиши лучший подход, от него посчитаю новый максимум. Сделано ровно по плану? Оставь поля как есть.'}</p></div>`)}
    <main><section class="band"><div class="in"><div class="lifts">${coach.tests.filter(x => !params.marks[x.index]).map(box).join('')}</div>${button('send', '', 'Записать тренировку', { cls: 'go' })}</div></section></main>`;
}

function planText(item, coach) {
  if (item.metcon) return esc(item.metcon.scheme || item.metcon.work[0] || '');
  const reps = coach.targetReps(item) ?? coach.aim(item)?.reps ?? item.reps, weight = workingWeight(item, item.sets, coach.maxes, coach.step) ?? coach.accessoryWeight(item);
  return `${item.sets} × ${esc(reps)}${weight ? `, ${kg(weight)}` : ''}`;
}

// ---------- Поля с точными цифрами ----------
const LABEL = { weight: ['Вес, кг', 'decimal'], reps: ['Повторы', 'numeric'], score: ['Результат', 'text'] };

function fields(values, index, names, hints = {}) {
  return `<div class="fields">${names.map(name => `<label>${LABEL[name][0]}<input data-item="${index}" data-name="${name}" inputmode="${LABEL[name][1]}" autocomplete="off" maxlength="40"
    value="${esc((values[index]?.[name] ?? '') === '' ? '' : name === 'score' ? values[index].score : num(values[index][name]))}" placeholder="${esc(hints[name] ?? '')}"></label>`).join('')}</div>`;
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
  sports: ({ app, params }) => [sportOf(params.summary.program), app.coach.pastSport].filter(Boolean),

  render(context) {
    const { app, params } = context, { coach } = app, s = params.summary, program = coach.catalog.get(s.program), next = coach.current, done = s.sets || s.rounds;
    const title = params.edited ? 'Отчёт исправлен' : s.cycleFinished ? 'Программа пройдена!' : done ? s.missed.length ? 'Записано' : 'Отлично, план выполнен!' : s.weekClosed === null ? 'День пропущен' : `Неделя ${s.weekClosed + 1} пройдена`;
    const guest = params.edited ? '' : s.cycleFinished ? 'bogatyr' : s.weekClosed === null ? '' : 'yoga'; // кто поздравляет
    const where = program.sport === 'hm' ? 'поднято' : 'на штанге', tonnes = Number((s.tonnage / 1000).toFixed(1));
    const tiles = [[s.sets, word(s.sets, 'подход', 'подхода', 'подходов')], [s.rounds, word(s.rounds, 'комплекс', 'комплекса', 'комплексов')],
      [tonnes && num(tonnes), Number.isInteger(tonnes) ? `${word(tonnes, 'тонна', 'тонны', 'тонн')} ${where}` : `тонны ${where}`]].filter(([value]) => value);
    const planned = next?.day.items.length && coach.schedule.next, date = planned ? `, ${when(planned.date, coach.schedule.today)}` : '';
    const redo = button('fix', '', 'Исправить ответ', { cls: 'plain' }), ready = (next || params.edited) && button('done', '', 'Готово', { cls: 'go' });
    const rows = params.answer && done ? figures(context) : '';
    const effort = `<div class="facet"><h3>Как шло?</h3><div class="row">${EFFORT.map(([key, name]) => button('effort', key, name, { pressed: (params.answer?.effort ?? '') === key })).join('')}</div></div>`;
    return `${header(`<div class="hero">${guest ? picture(guest, 'guest') : face(app.festive)}<h1 tabindex="-1">${title}</h1></div>
        ${tiles.length ? `<div class="tiles">${tiles.map(([value, name]) => `<div><span class="big">${value}</span>${name}</div>`).join('')}</div>` : ''}
        ${next ? `<p>Дальше: неделя ${next.cycle.week + 1}, день ${next.cycle.day + 1}. <b>${esc(next.day.title)}</b>${date}</p>` : ''}${ready && !rows ? ready : ''}`)}<main>
      ${rows && `<section class="band"><div class="in">${rows}${effort}${ready || button('save', '', 'Сохранить', { cls: 'main wide' })}<div>${redo}</div></div></section>`}
      ${params.edited ? block(s.shifts.length ? 'Максимумы пересчитаны' : 'Максимумы не изменились', s.shifts.length ? `<ul class="list">${s.shifts.map(x => changeLine({ ...x, reason: 'с учётом правки' })).join('')}</ul>` : '<p>Веса следующих тренировок остаются прежними.</p>') : ''}
      ${s.cycleFinished && !params.edited ? block('Что дальше', `<p>${esc(program.after)}</p>${button('go', 'today', 'Подобрать следующую', { cls: 'go' })}<div class="row">${button('go', 'maxes', 'Обновить максимумы')}${button('again', program.key, 'Пройти ещё раз')}</div>`) : ''}
      ${s.missed.length ? block('Не по плану', `<ul>${[...new Set(s.missed)].map(x => `<li>${esc(x)}</li>`).join('')}</ul>`) : ''}
      ${s.tested.length ? block('Новые максимумы', `<ul class="list">${s.tested.map(changeLine).join('')}</ul>`) : ''}
      ${s.changes.length && !params.edited ? block(`Неделя ${s.weekClosed + 1} пройдена, максимумы пересчитаны`, `<ul class="list">${s.changes.map(changeLine).join('')}</ul>`) : ''}
      ${s.easy.length ? block('Похоже, ты можешь больше', `<p>${s.easy.map(x => LIFT[x]).join(', ')}: тяжёлые подходы дались легко. Введи максимум побольше, и я прибавлю веса.</p><div>${button('go', 'maxes', 'Открыть максимумы')}</div>`) : ''}
      ${rows || !params.answer ? '' : done ? block('Расскажи подробнее, если хочешь', `${effort}<div>${redo}</div>`) : `<section class="band"><div class="in"><div>${redo}</div></div></section>`}</main>`;
  },

  actions: {
    again: ({ app }, key) => app.push('setup', { key }),
    effort: (context, effort) => { if (wrong()) return sayWrong(context); context.params.answer.effort = effort || null; amend(context); context.app.render(); },
    save: context => { if (wrong()) return sayWrong(context); amend(context); context.app.render(); context.app.toast('Записано'); },
    done: context => { // набранное записывает leave
      if (wrong()) return sayWrong(context);
      const { app, params } = context, { dirty } = params;
      app.open('today');
      if (dirty) app.toast('Записано');
    },
    fix: ({ app, params }) => app.push('report', { edit: params.answer.id }),
  },

  leave: context => { if (context.params.dirty) amend(context); }, // вписал веса и ушёл без «Готово»

  on: {
    input({ params }, field) {
      if (!params.answer) return;
      const { item, name } = field.dataset, text = field.value.trim(), { values } = params.answer;
      readValue(values, field);
      const empty = !text || (name === 'weight' && read(text) === 0); // стёр или «без веса»: подставленную цифру не возвращаем
      if (empty) values[item][name] = null;
      field.classList?.remove('kept');
      field.setAttribute?.('aria-invalid', !empty && values[item][name] === undefined);
      params.dirty = true;
    },
  },
};

/** Пересчитывает уже записанную тренировку с новыми подробностями. */
function amend({ app, params }) {
  params.dirty = false;
  if (!app.coach.pastDays.some(x => x.id === params.answer.id)) return; // дневник заменили с другого устройства
  const { shifts, ...summary } = app.coach.amend(params.answer.id, params.answer), before = params.summary.shifts;
  params.summary = { ...summary, shifts: joined(before, shifts) };
}

/** Складывает две правки подряд: было до первой, стало после второй. */
function joined(first = [], second) {
  const all = new Map(first.map(x => [x.lift, x]));
  for (const x of second) all.set(x.lift, { ...x, before: all.get(x.lift)?.before ?? x.before });
  return [...all.values()].filter(x => Math.abs(x.after - x.before) > 0.01);
}

/** Поле, в котором набрано не число. Уйти с экрана оно не мешает, а перед записью о нём говорим. */
const wrong = () => globalThis.document?.querySelector('#view input[aria-invalid=true]');
function sayWrong({ app }) {
  const field = wrong();
  app.toast(field.dataset.name === 'weight' ? `Вес: число до ${LIMITS.max[1]}` : 'Повторы: целое число до 200');
  field.focus();
}

/** Веса подсобки и результаты комплексов. В полях то, что уже записано: прошлые цифры, пока человек не впишет новые. */
function figures({ app, params: { items, edited, coach = app.coach, answer: { id, marks, values } } }) {
  const wanted = items.map((item, i) => ({ item, i })).filter(({ item, i }) => !marks[i] && !item.skip && (item.metcon || item.reps.includes('+') || (!usesMax(item) && !item.kind && !isTimed(item))));
  if (!wanted.length) return '';
  const written = app.coach.written(id, items), sets = wanted.filter(x => !x.item.metcon), loaded = sets.filter(({ item }) => item.loaded && !usesMax(item));
  const kept = loaded.filter(({ i }) => values[i]?.weight === undefined && written[i]?.weight), same = kept.some(({ i }) => written[i].weight === written[i].before);
  const input = (i, name, label, value, hint, own) => `<input data-item="${i}" data-name="${name}" inputmode="${LABEL[name][1]}" autocomplete="off" maxlength="${name === 'score' ? 40 : 6}" enterkeyhint="done"
      aria-label="${esc(label)}" value="${esc(value ?? '')}" placeholder="${esc(hint)}"${value && !own ? ' class="kept"' : ''}>`;
  const line = ({ item, i }) => {
    const own = values[i] ?? {};
    if (item.metcon) {
      const name = item.metcon.label || 'Комплекс', last = coach.lastScore(item.metcon);
      return `<div class="did whole"><h3>${esc(name)}</h3>${input(i, 'score', `${name}, результат`, own.score, last ? `прошлый раз ${last}` : { rounds: '5+12', time: '8:34' }[item.metcon.score] ?? '', true)}</div>`;
    }
    const { weight, reps, before } = written[i] ?? {}, moved = own.weight === undefined && weight && before && weight !== before;
    const [low, high] = repRange(item), open = item.reps.includes('+'), plan = open ? item.reps : low === high ? low : `${low}–${high}`;
    return `<div class="did"><div><h3>${esc(item.name)}</h3><small>${item.sets} × ${esc(item.reps)}${moved ? `<br>Было ${kg(before)}, план ${kg(weight)}` : ''}</small></div>
      ${item.loaded && !usesMax(item) ? input(i, 'weight', `${item.name}, вес в килограммах`, weight && num(weight), '–', own.weight) : '<span></span>'}
      ${input(i, 'reps', `${item.name}, повторы`, own.reps ?? (open ? null : reps), plan, own.reps)}</div>`;
  };
  const note = !loaded.length ? '' : edited ? 'Так записано сейчас. Если были другие веса, впиши их.'
    : kept.length ? `Веса ${same ? 'взяты из прошлой тренировки' : 'посчитаны от прошлой тренировки'}. Если сегодня были другие, впиши новые.`
      : 'Впиши, какие веса были: в следующий раз я их подскажу.';
  return `<h2>${loaded.length ? 'Какие были веса?' : sets.length ? 'Сколько повторов вышло?' : 'Какой результат?'}</h2>${note && `<p class="${kept.length || edited ? 'heed' : ''}">${note}</p>`}
    ${wanted.some(({ item }) => item.metcon?.score === 'rounds') ? '<p>Результат 5+12 это 5 полных кругов и ещё 12 повторов.</p>' : ''}
    <div class="dids">${sets.length ? `<div class="did heads" aria-hidden="true"><span></span><small>${loaded.length ? 'Вес, кг' : ''}</small><small>Повторы</small></div>` : ''}${[...sets, ...wanted.filter(x => x.item.metcon)].map(line).join('')}</div>`;
}
