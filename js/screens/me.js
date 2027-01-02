// Вкладки «Прогресс» и «Профиль».
import { BENCHMARKS, LIMITS, STRENGTH, born } from '../domain.js';
import { LEVEL, LIFT, baseTip, button, date, esc, explainSwitch, header, lower, maxText, more, num, picture, plural, read, weekBar } from '../ui.js';
import { MISSED, SKIPPED, tonnage } from '../coach.js';
import { togetherSection, weightActions, weightSection } from './diet.js';
import { EXPERIENCE, aboutEvents, aboutFields, missing, saveAbout, sinceMonths } from './start.js';

const shortDate = at => new Date(at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });

// ---------- Прогресс ----------
export const progress = {
  tab: 'progress',
  sports: ({ app }) => [app.coach.pastSport].filter(Boolean),

  render({ app, params }) {
    const { coach } = app, { log, history, maxes } = coach.state, { current } = coach;
    const editable = new Set(coach.pastDays.map(x => x.id));
    const lifts = [...STRENGTH, ...BENCHMARKS].filter(x => maxes[x]).sort((a, b) => !!current?.program.maxes.includes(b) - !!current?.program.maxes.includes(a));
    const tiles = [[log.length, plural(log.length, 'тренировка', 'тренировки', 'тренировок').split('\u00a0')[1]], [coach.countWorkouts(7), 'за 7 дней']];
    if (current) tiles.push([`${current.cycle.week + 1} из ${current.program.weeks.length}`, 'неделя программы']);
    return `${header(`<h1 tabindex="-1">Прогресс</h1><div class="tiles">${tiles.map(([value, name]) => `<div><span class="big">${value}</span>${name}</div>`).join('')}</div>
        ${current ? weekBar(current.cycle.week, current.program.weeks.length) : ''}
        ${changes(coach.gains)}`)}<main>
      ${weightSection(coach)}${togetherSection(coach)}
      <section class="band"><div class="in"><h2>Мои максимумы</h2><p>Максимум это самый большой вес, который ты можешь поднять один раз. От него я считаю веса в программе.</p><div>${button('go', 'maxes', lifts.length ? 'Изменить максимумы' : 'Ввести максимумы', { cls: 'main' })}</div>${lifts.length ? `<div class="lifts">${lifts.map(x => chart(x, history[x] ?? [])).join('')}</div>`
        : `<p>Пока пусто. Введи максимумы или начни программу, и здесь появятся графики.</p>`}</div></section>
      <section class="band soft"><div class="in"><h2>Дневник</h2>${log.length || current ? `<div>${button('go', 'calendar', 'Открыть календарь')}</div>` : ''}${log.length ? log.slice(-(params.shown ?? 10)).reverse().map(w => entry(w, editable.has(w.id))).join('')
        + (log.length > (params.shown ?? 10) ? `<div>${button('more', '', 'Показать ещё')}</div>` : '') : '<p>Закончи первую тренировку, и она появится здесь.</p>'}</div></section></main>`;
  },

  actions: { ...weightActions, fix: ({ app }, id) => app.push('report', { edit: +id }), more: ({ app, params }) => { params.shown = (params.shown ?? 10) + 20; app.render(); } },
};

const gainText = list => list.map(([lift, gain]) => `${lower(LIFT[lift])} ${gain > 0 ? '+' : '−'}${num(Math.abs(gain).toFixed(1))}\u00a0кг`).join(', ');
/** Что стало с максимумами с начала программы. Рост празднуем, о спаде говорим спокойно: почему так и что делать. */
function changes(gains) {
  const up = gains.filter(([, gain]) => gain > 0), down = gains.filter(([, gain]) => gain < 0);
  const guess = down.every(([, , guessed]) => guessed);
  return `${up.length ? `<div class="win"><p>С начала программы твой максимум вырос: ${gainText(up)}.</p>${picture('lev')}</div>` : ''}
    ${down.length ? `<div class="win calm">${picture('trener')}<h3>${guess ? 'Максимумы уточнились' : 'Максимумы снизились'}</h3><p>С начала программы: ${gainText(down)}.</p>
      <p>${guess ? 'На старте я прикинул их по анкете, а тренировки показали точнее. Это не потеря силы: веса в программе теперь подходят тебе лучше.'
    : 'Так бывает, и веса в программе я уже пересчитал. Высыпайся, не забывай про белок и отдыхай между подходами столько, сколько в плане. Тяжело уже не первую неделю? Возьми лишний день отдыха.'}</p></div>` : ''}`;
}

/** Линия расчётного максимума. Точка под пальцем показывает значение и дату. */
function chart(lift, history) {
  const points = history.slice(-40), last = points.at(-1);
  if (!last) return '';
  const values = points.map(p => p[1]), low = Math.min(...values), high = Math.max(...values), span = high - low || high * 0.1 || 1;
  const from = points[0][0], time = last[0] - from || 1;
  const place = points.map(([at, value], i) => [6 + (at - from) / time * 288, 78 - (high === low ? 0.5 : (value - low) / span) * 64, i]);
  const line = place.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  const [x, y] = place.at(-1), first = maxText(lift, values[0]), now = maxText(lift, last[1]);
  return `<figure class="figure" style="margin:0"><h3>${LIFT[lift]}</h3><div class="load"><span class="big">${now}</span><small class="mut" data-tip>${first === now ? `с ${shortDate(from)}` : `было ${first}, ${shortDate(from)}`}</small></div>
    ${points.length < 2 ? '' : `<svg class="chart" viewBox="0 0 300 100" role="img" aria-label="${LIFT[lift]}: ${first}, затем ${now}" data-chart="${esc(JSON.stringify(place.map(([px, py, i]) => [+px.toFixed(1), +py.toFixed(1), `${maxText(lift, points[i][1])}, ${shortDate(points[i][0])}`])))}">
    <line class="base" x1="6" x2="294" y1="86" y2="86"/><path class="line" d="${line}"/><circle class="dot" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5"/>
    <text x="6" y="98">${shortDate(from)}</text>${shortDate(from) !== shortDate(last[0]) ? `<text x="294" y="98" text-anchor="end">${shortDate(last[0])}</text>` : ''}</svg>`}</figure>`;
}

/** Ведёт точку графика за пальцем или мышью. */
export function traceChart(event) {
  const svg = event.target.closest?.('[data-chart]');
  if (!svg) return;
  const box = svg.getBoundingClientRect(), at = (event.clientX - box.left) / box.width * 300;
  const [x, y, text] = JSON.parse(svg.dataset.chart).reduce((a, b) => Math.abs(b[0] - at) < Math.abs(a[0] - at) ? b : a);
  const dot = svg.querySelector('.dot');
  dot.setAttribute('cx', x);
  dot.setAttribute('cy', y);
  svg.parentElement.querySelector('[data-tip]').textContent = text;
}

function entry(w, editable) {
  const sets = w.work.flatMap(x => x[3]), lifted = tonnage(sets);
  const facts = [sets.length && plural(sets.length, 'подход', 'подхода', 'подходов'), w.scores.length && plural(w.scores.length, 'комплекс', 'комплекса', 'комплексов'),
    lifted >= 100 && `всего поднято ${num((lifted / 1000).toFixed(1))} т`].filter(Boolean).join(', ');
  return `<details class="note"><summary>${date(w.finished)}. ${esc(w.title)}</summary><p class="mut">Неделя ${w.week + 1}, день ${w.day + 1}${facts && `. ${facts}`}</p><ul class="list">
    ${w.work.map(x => `<li>${esc(x[0])}: ${workText(x)}</li>`).join('')}
    ${w.scores.map(([, result, rpe]) => `<li>Комплекс${result ? `: ${esc(result)}` : ''}${rpe ? `, тяжесть ${rpe} из 10` : ''}</li>`).join('')}</ul>${editable ? `<div>${button('fix', w.id, 'Исправить отчёт')}</div>` : ''}</details>`;
}

/** «105 кг, 5 × 5». Одинаковые подходы складываем, не по плану помечаем. */
function workText([, , , sets, mark, planned]) {
  if (mark === SKIPPED) return 'пропущено';
  const groups = [];
  for (const [weight, reps] of sets) {
    const last = groups.at(-1);
    if (last && last.weight === weight && last.reps === reps) last.count++; else groups.push({ weight, reps, count: 1 });
  }
  const text = groups.map(({ weight, reps, count }) => [weight && `${num(weight)} кг`, reps === null ? !weight && 'сделано' : `${count} × ${planned ? esc(planned) : reps}`].filter(Boolean).join(', ')).join('; ');
  return mark === MISSED ? `не по плану${text ? `, вышло ${text}` : ''}` : text;
}

// ---------- Профиль ----------
const STEPS = [0.5, 1, 2.5, 5];
const STATUS = {
  local: 'Дневник хранится только на этом устройстве.', saving: 'Сохраняю в облако Telegram…', saved: 'Дневник сохранён на телефоне и в облаке Telegram.',
  error: 'Облако Telegram не ответило. Дневник цел на этом устройстве, отправлю его позже.',
};
const nearest = since => Object.keys(EXPERIENCE).map(Number).reduce((a, b) => Math.abs(sinceMonths(b) - since) < Math.abs(sinceMonths(a) - since) ? b : a);

const experience = months => `<div class="row half">${Object.entries(EXPERIENCE).map(([key, text]) => button('since', key, text, { pressed: +key === months })).join('')}</div>`;
const HOW = more('Как это работает', `<ul><li><b>Максимум</b> это самый большой вес, который ты можешь поднять один раз. От него считаются веса главных упражнений.</li>
        <li><b>Как растут веса.</b> План недели выполнен: на следующей веса чуть больше. Не хватило повторов: веса остаются прежними. Так вышло две недели подряд: веса станут на 5% меньше.</li>
        <li><b>Запас</b> это сколько ещё повторов ты смог бы сделать, когда остановился. Запас 2: сделал 10, а мог бы 12.</li>
        <li><b>Остальные упражнения.</b> Запиши вес после тренировки, и в следующий раз я его подскажу. Когда повторов станет достаточно, предложу вес больше.</li>
        <li><b>Кроссфит.</b> Скорость гребли и бега я считаю от твоего лучшего времени на 2 км гребли и 5 км бега.</li>
        <li><b>Перерыв.</b> После 8 дней без тренировок я посоветую, с какой недели продолжить.</li></ul>`);
/** Выключатель вкладки «Питание». Справочник при этом остаётся в «Базе». */
const foodSwitch = ({ shown }) => `<button type="button" class="switch" role="switch" aria-checked="${shown}" data-do="foodTab"><span><b>Вкладка «Питание»</b><small>${
  shown ? 'Норма калорий, меню и диеты' : 'Сейчас скрыта, но справочник есть в «Базе»'}</small></span><i></i></button>`;
const festiveButton = ({ winter, coach }) => winter ? button('festive', '', coach.state.prefs.festive ? 'Убрать новогоднее оформление' : 'Включить новогоднее оформление') : '';

/** Профиль до знакомства: анкету можно заполнить и здесь, не выбирая программу. */
const emptyProfile = app => `${header(`<h1 tabindex="-1">Профиль</h1><p>Расскажи о себе, и я подберу нагрузку по силам и посчитаю пульс и калории.</p>`)}<main>
      <section class="band"><div class="in"><h2>Пол, возраст и вес</h2>${aboutFields(app.draft)}
        <h2>Сколько тренируешься</h2>${experience(app.draft.months)}
        ${button('save', '', 'Сохранить', { cls: 'go' })}</div></section>
      <section class="band soft"><div class="in">${foodSwitch(app.coach.diet)}<h2>О приложении</h2><div>${HOW}</div><p>Анкета и дневник лежат только у тебя: на устройстве и в твоём облаке Telegram.</p><div class="row">${festiveButton(app)}</div></div></section></main>`;

export const profile = {
  tab: 'profile',
  sports: () => [],

  render({ app }) {
    const { coach } = app, { user } = coach.state, { athlete } = coach;
    if (!user) return emptyProfile(app);
    return `${header(`<h1 tabindex="-1">Профиль</h1><p>Уровень: ${LEVEL[coach.level]}. Он зависит от того, сколько ты тренируешься. Если твои максимумы пока меньше обычных для такого срока, уровень будет ниже.</p>
        <div class="fields"><label>Возраст, лет<input data-field="age" inputmode="numeric" autocomplete="off" value="${athlete.age}"></label>
        <label>Вес, кг<input data-field="weight" inputmode="decimal" autocomplete="off" value="${num(user.weight)}"></label></div>`)}<main>
      <section class="band"><div class="in"><h2>Пол</h2><div class="pair">${button('sex', 'male', 'Мужской', { pressed: user.sex === 'male' })}${button('sex', 'female', 'Женский', { pressed: user.sex === 'female' })}</div>
        <h2>Сколько тренируешься</h2>${experience(nearest(user.since))}${baseTip(coach)}
        <h2>План тренировки</h2>${explainSwitch(coach)}
        <h2>По сколько прибавлять на штанге</h2><p>Обычно по 2,5 кг: это самые лёгкие блины, 1,25 кг, с каждой стороны. Есть блины ещё легче? Выбери меньше.</p>
        <div class="row">${STEPS.map(s => button('step', s, `${num(s)} кг`, { pressed: s === user.step })).join('')}</div></div></section>
      <section class="band soft"><div class="in"><h2>Питание</h2>${foodSwitch(coach.diet)}</div></section>
      <section class="band"><div class="in"><div>${HOW}</div></div></section>
      <section class="band soft"><div class="in"><h2>Твои данные</h2><p id="status">${STATUS[app.store.status]}</p>
        <p>Анкета и дневник лежат только у тебя: на устройстве и в твоём облаке Telegram. Своего сервера, аналитики и рекламы у приложения нет.</p>
        <div class="row">${festiveButton(app)}${button('erase', '', 'Удалить мои данные', { cls: 'danger' })}</div></div></section></main>`;
  },

  status(status) { const line = document.getElementById('status'); if (line) line.textContent = STATUS[status]; },

  actions: {
    sex: (context, sex) => {
      const { app } = context;
      if (!app.coach.state.user) return aboutEvents.sex(context, sex);
      app.coach.saveUser({ sex });
      return app.render();
    },
    since: ({ app }, months) => {
      if (app.coach.state.user) app.coach.saveUser({ since: sinceMonths(+months) }); else app.draft.months = +months;
      app.render();
    },
    save: ({ app }) => {
      const { draft } = app;
      if (!missing(draft) && draft.months === undefined) return app.toast('Отметь, сколько тренируешься');
      if (!saveAbout(app, draft.months)) return;
      app.open('profile');
      app.toast('Сохранено');
    },
    step: ({ app }, step) => { app.coach.saveUser({ step: +step }); app.render(); },
    foodTab: async ({ app }) => {
      const { diet } = app.coach;
      diet.show(!diet.shown);
      await app.render();
      app.toast(diet.shown ? 'Вкладка «Питание» снова внизу' : 'Вкладка скрыта. Вернуть её можно здесь же');
    },
    festive: ({ app }) => { const { prefs } = app.coach.state; prefs.festive = !prefs.festive; app.store.save(); app.render(); },
  },

  on: {
    input: (context, field) => aboutEvents.input(context, field),
    blur({ app }, field) {
      const name = field.dataset.field;
      if (!name) return;
      const value = read(field.value), [low, high] = LIMITS[name];
      if (!(value >= low && value <= high) || (name === 'age' && value % 1)) { app.toast(`Нужно число от ${low} до ${high}`); return app.render(); }
      if (value === app.coach.athlete[name]) return;
      app.coach.saveUser(name === 'age' ? born(value) : { weight: value });
      app.toast('Сохранено');
    },
  },
};
