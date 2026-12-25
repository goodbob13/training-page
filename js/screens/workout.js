// Тренировка подход за подходом: вес на штанге, кнопки повторов, отдых, комплексы.
import { isTimed, setPct, usesMax } from '../domain.js';
import { OF_LIFT, barbell, button, clock, esc, half, header, kg, metconHtml, num, pct, platesText, plural, read, repChoices, reserveText } from '../ui.js';

const RESERVES = ['0, на пределе', '1', '2', '3', '4 и больше'];
let sound = null, awake = null;

export const workout = {
  focus: true,
  sports: ({ app }) => app.coach.state.workout ? [app.coach.state.workout.program.slice(0, 2)] : [],

  render(context) {
    const { app, params } = context, { session } = app.coach;
    if (!session) return app.redirect('today');
    const { workout: open, steps, day } = session, at = `${open.id}:${open.step}`;
    if (params.at !== at) Object.assign(params, { at, weight: app.coach.suggestedWeight(session), result: '' });
    const part = open.step / steps.length;
    const top = `<div class="top">${button('leave', '', 'Свернуть', { cls: 'back' })}<span class="num">${open.step + 1} из ${steps.length}</span></div>
      <div class="progress" role="img" aria-label="${esc(day.title)}: сделано ${Math.round(part * 100)}%"><i style="width:${part * 100}%"></i></div>`;
    const view = open.question === 'reserve' ? reserveView : open.question === 'rpe' ? rpeView : session.item.metcon ? metconView : setView;
    return restBar(open) + view(context, session, top);
  },

  tick({ app }) { // четыре раза в секунду обновляет часы, не перерисовывая экран
    const { workout: open } = app.coach.state;
    if (!open) return;
    const rest = document.querySelector('[data-clock=rest]'), left = open.rest && (open.rest.until - Date.now()) / 1000;
    if (rest && left > 0) rest.textContent = clock(Math.ceil(left));
    else if (rest) { app.coach.setRest(null); signal(app); app.render(); app.toast('Отдых окончен'); }
    const timer = document.querySelector('[data-clock=metcon]');
    if (timer && open.timer) {
      const { text, over } = metconClock(open.timer, app.coach.session.item.metcon);
      timer.textContent = text;
      if (over && !open.rang) { open.rang = true; signal(app); app.toast('Время вышло. Запиши результат'); }
    }
  },

  enter() { keepAwake(); },
  exit() { awake?.release?.().catch(() => {}); awake = null; },

  actions: {
    leave: ({ app }) => app.open('today'),
    weight: ({ app, params }, sign) => {
      const now = params.weight ?? 0;
      params.weight = Math.max(0, +(now + sign * app.coach.step).toFixed(2)) || null;
      document.querySelector('#weight').value = params.weight ? num(params.weight) : '';
      showWeight(app, params);
    },
    reps: (context, n) => save(context, +n),
    typed: context => {
      const reps = read(document.querySelector('#reps').value);
      if (!(reps >= 0 && reps <= 200 && reps % 1 === 0)) return context.app.toast('Впиши число повторов');
      return save(context, reps);
    },
    done: context => save(context, null),
    reserve: (context, n) => proceed(context, context.app.coach.answerReserve(n === '' ? null : +n)),
    rpe: (context, n) => proceed(context, context.app.coach.answerRpe(+n || null)),
    timer: ({ app }) => { unlockSound(); app.coach.state.workout.rang = false; app.coach.setTimer(app.coach.state.workout.timer ? null : Date.now()); app.render(); },
    score: context => {
      const { app } = context, { session } = app.coach, typed = document.querySelector('#score').value.trim();
      const { timer } = session.workout;
      const result = typed || (timer && session.item.metcon.score === 'time' ? clock((Date.now() - timer) / 1000) : '');
      app.coach.logScore(result);
      proceed(context, null);
    },
    rest: ({ app }, seconds) => { const { rest } = app.coach.state.workout; app.coach.setRest(+seconds ? rest.until + seconds * 1000 : null); app.render(); },
    undo: ({ app }) => { if (app.coach.undo()) { app.render({ top: true }); app.toast('Последняя запись удалена, повтори её'); } },
    skip: context => proceed(context, context.app.coach.skipExercise()),
    finish: async context => {
      const { app } = context, { session } = app.coach, left = session.steps.length - session.workout.step;
      const sure = await app.ask('Закончить сейчас?', `Осталось: ${plural(left, 'подход', 'подхода', 'подходов')}. Сделанное сохранится, план перейдёт к следующему дню. Если ничего не сделано, тренировка просто отменится.`, 'Закончить', 'Продолжить');
      if (!sure) return;
      const summary = app.coach.finishWorkout();
      if (summary) app.open('summary', { summary }); else app.open('today');
    },
  },

  on: {
    input({ app, params }, field) {
      if (field.id !== 'weight') return;
      const value = read(field.value);
      params.weight = value > 0 && value <= 600 ? value : null;
      showWeight(app, params);
    },
  },
};

// ---------- Запись ----------
function save(context, reps) {
  const { app, params } = context, { item } = app.coach.session;
  const weightless = item.kind === 'max_reps' || isTimed(item);
  if (['test', 'heavy'].includes(item.kind) && !item.pct && !params.weight && reps) return app.toast('Здесь нужен и вес: впиши его над кнопками');
  unlockSound();
  app.telegram.tap();
  return proceed(context, app.coach.logSet(reps, weightless ? null : params.weight));
}

function proceed({ app }, result) {
  if (result) { app.telegram.success(); return app.open('summary', { summary: result }); }
  if (!app.coach.session) return app.open('today');
  return app.render({ top: true });
}

// ---------- Виды ----------
function restBar({ rest, question }) {
  if (!rest || question || rest.until <= Date.now()) return '';
  return `<div class="rest" role="timer"><div class="in"><span class="big num" data-clock="rest">${clock((rest.until - Date.now()) / 1000)}</span><span class="t">Отдых</span>
    ${button('rest', 30, '+30 с')}${button('rest', 0, 'Хватит')}</div></div>`;
}

const controls = ({ workout: { sets, scores } }) => `<div class="row">${sets.length || scores.length ? button('undo', '', 'Отменить прошлую запись') : ''}
  ${button('skip', '', 'Пропустить упражнение')}${button('finish', '', 'Закончить тренировку', { cls: 'danger' })}</div>`;

function setView({ app, params }, session, top) {
  const { item, step, workout: { sets } } = session, { coach } = app, target = coach.targetReps(item);
  const reps = target ?? item.reps, timed = isTimed(item), { main, less } = repChoices(item, target);
  const onBar = usesMax(item) || (item.kind === 'test' && item.base), base = coach.state.maxes[item.base]?.value;
  const past = coach.lastPerformance(item.name), facts = [];
  if (usesMax(item)) facts.push(`${pct(setPct(item, step.set))}% от ${OF_LIFT[item.base]}${base ? `, максимум ${kg(half(base))}` : ''}`);
  else if (item.rir !== null) facts.push(reserveText(item.rir)[0].toUpperCase() + reserveText(item.rir).slice(1));
  if (target) facts.push(`${pct(item.pct)}% от максимума подтягиваний`);
  if (item.note) facts.push(esc(item.note));
  if (item.rir !== null && !params.weight && !past.length && !timed && item.kind !== 'max_reps') facts.push('Подбери вес под этот запас, дальше я его запомню. Упражнение без веса? Оставь поле пустым');
  const last = sets.at(-1), now = !sets.length || last.name === item.name || last.step !== session.workout.step - 1;
  params.put = params.barAt !== params.at; params.barAt = params.at;
  return `${header(`${top}<div><p>Подход ${step.set} из ${item.sets}${!now && item.group && !session.workout.rest ? ', сразу без отдыха' : ''}</p><h1 tabindex="-1">${item.group ? `${esc(item.group)} ` : ''}${esc(item.name)}</h1></div>
      <div id="onbar" data-reps="${esc(reps)}" data-bar="${onBar ? 1 : ''}">${load(params.weight, reps, onBar, coach.step, params.put)}</div>
      ${facts.length ? `<p>${facts.join('. ')}</p>` : ''}
      ${timed || item.kind === 'max_reps' || target ? '' : `<label>Вес, кг<span class="stepper">${button('weight', -1, '−')}<input id="weight" inputmode="decimal" autocomplete="off" value="${params.weight ? num(params.weight) : ''}" placeholder="без веса">${button('weight', 1, '+')}</span></label>`}`,
  { festive: false })}
    <main><section class="band"><div class="in">
    ${timed ? button('done', '', 'Подход сделан', { cls: 'go' }) : `<h2>Сколько повторов вышло?</h2>
      <div class="reps">${main.length === 1 ? button('reps', main[0], `Сделал ${main[0]}`, { cls: 'go all' }) : main.map(n => button('reps', n, n, { cls: 'main' })).join('')}</div>
      ${less.length && main.length ? `<div class="reps">${less.map(n => less.length > 1 ? button('reps', n, n) : button('reps', n, `Меньше: ${n}`, { cls: 'word' })).join('')}</div>` : ''}
      <div class="other"><input id="reps" inputmode="numeric" autocomplete="off" data-enter="typed" aria-label="Другое число повторов" placeholder="${main.length ? 'Другое число' : 'Повторы'}">${button('typed', '', 'Записать')}</div>`}
    ${item.reps.includes('+') ? '<p>Сделай больше, если идёт, но оставь один повтор в запасе.</p>' : ''}
    ${item.tech ? `<p><b>${esc(item.tech)}</b></p>` : ''}${item.tip ? `<p>${esc(item.tip)}</p>` : ''}
    ${past.length ? `<p class="mut">Прошлый раз: ${past.slice(0, 6).map(([w, r]) => w ? `${num(w)}\u00a0×\u00a0${r}` : r).join(', ')}</p>` : ''}
    ${controls(session)}</div></section></main>`;
}

const load = (weight, reps, onBar, step, put) => `<div class="load"><span class="big">${weight ? `${kg(weight)} × ${esc(reps)}` : esc(reps)}</span></div>`
  + (onBar && weight ? `${barbell(weight, step, put)}<p><small>${platesText(weight, step)}</small></p>` : '');

function showWeight(app, params) {
  const place = document.getElementById('onbar');
  place.innerHTML = load(params.weight, place.dataset.reps, place.dataset.bar, app.coach.step, true);
}

function reserveView(_, { item, workout: { sets } }, top) {
  const { weight, reps } = sets.at(-1);
  return `${header(`${top}<h1 tabindex="-1">Сколько повторов ещё оставалось?</h1><p>${esc(item.name)}, ${weight ? `${kg(weight)} × ` : ''}${reps}. По запасу я пойму, прибавлять ли вес на следующей неделе.</p>`)}
    <main><section class="band"><div class="in"><div class="ask-list pair">${RESERVES.map((text, n) => button('reserve', n, text)).join('')}${button('reserve', '', 'Не знаю')}</div>
    <div>${button('undo', '', 'Отменить прошлую запись', { cls: 'plain' })}</div></div></section></main>`;
}

function rpeView(_, session, top) {
  return `${header(`${top}<h1 tabindex="-1">Насколько тяжело дался комплекс?</h1><p>6: мог бы говорить фразами. 8: тяжело, но под контролем. 10: выложился полностью.</p>`)}
    <main><section class="band"><div class="in"><div class="reps six">${[5, 6, 7, 8, 9, 10].map(n => button('rpe', n, n, { cls: 'main' })).join('')}</div>
    <div class="row">${button('rpe', 0, 'Не отвечать')}${button('undo', '', 'Отменить прошлую запись')}</div></div></section></main>`;
}

function metconView({ app, params }, session, top) {
  const { item, workout: { timer } } = session, { metcon } = item, { coach } = app, past = coach.lastScore(metcon);
  const hint = { rounds: ['Раунды + повторы', '5+12'], time: ['Время', '8:34'] }[metcon.score] ?? ['Результат, если хочешь', 'например, 60 повторов'];
  const canTime = metcon.minutes > 0;
  return `${header(`${top}<div><p>${esc(metcon.label)}</p><h1 tabindex="-1">Комплекс</h1></div>
      ${canTime && timer ? `<div class="big clock num" data-clock="metcon">${metconClock(timer, metcon).text}</div>` : ''}
      ${canTime ? button('timer', '', timer ? 'Сбросить таймер' : `Запустить таймер, ${metcon.minutes} мин`, { cls: timer ? 'wide' : 'go' }) : ''}`)}
    <main><section class="band"><div class="in"><div class="mc">${metconHtml(metcon, coach.maxes, coach.step)}</div>
      ${item.tip ? `<p>${esc(item.tip)}</p>` : ''}${coach.shouldScale ? '<p class="note">Два последних комплекса были на пределе. Сегодня убери примерно пятую часть повторов или веса.</p>' : ''}
      ${past ? `<p>Прошлый результат: <b>${esc(past)}</b></p>` : ''}
      <label>${hint[0]}<input id="score" autocomplete="off" maxlength="40" data-enter="score" placeholder="${hint[1]}" value="${esc(params.result)}"></label>
      ${button('score', '', 'Комплекс сделан', { cls: 'go' })}${controls(session)}</div></section></main>`;
}

/** «На время» считаем вверх, остальное до конца отведённых минут. */
function metconClock(started, { minutes, score }) {
  const passed = (Date.now() - started) / 1000, left = minutes * 60 - passed;
  return { text: clock(score === 'time' ? passed : Math.ceil(left)), over: left <= 0 };
}

// ---------- Звук и экран ----------
/** Телефон разрешает звук только после нажатия, поэтому готовим его заранее. */
function unlockSound() {
  try { sound ??= new AudioContext(); if (sound.state === 'suspended') sound.resume(); } catch { sound = null; }
}

function signal(app) {
  app.telegram.success();
  if (!sound) return;
  [0, 0.25, 0.5].forEach(delay => {
    const tone = sound.createOscillator(), volume = sound.createGain(), at = sound.currentTime + delay;
    tone.frequency.value = 880;
    volume.gain.setValueAtTime(0.25, at);
    volume.gain.exponentialRampToValueAtTime(0.001, at + 0.2);
    tone.connect(volume).connect(sound.destination);
    tone.start(at);
    tone.stop(at + 0.2);
  });
}

/** Не даёт экрану погаснуть во время тренировки, иначе сигнал отдыха не прозвучит. */
export async function keepAwake() {
  try { awake = await navigator.wakeLock?.request('screen'); } catch { awake = null; }
}
