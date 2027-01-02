// Первый экран и помощь с выбором. Кто знает направление, сразу идёт к программам, остальным поможет «Не знаю, что выбрать».
import { DIRECTIONS, QUESTIONS, advise, enough } from '../directions.js';
import { SPORT, ask, button, face, header, picture, portrait } from '../ui.js';

const choices = (action, list) => list.map(([key, title, text]) => SPORT[key]
  ? button(action, key, `${portrait(key)}<span><b>${title}</b><small>${text}</small></span>`, { cls: 'way' })
  : button(action, key, `<b>${title}</b><small>${text}</small>`)).join('');
const each = field => Object.entries(DIRECTIONS).map(([key, x]) => field(key, x));

/** Направление понравилось. Новому человеку остаётся пара слов о себе, остальным сразу подбор. */
function agree({ app }, sport) {
  if (!app.coach.state.user) return app.push('about', { sport });
  app.coach.saveWishes({ sport, focus: null, days: null });
  return app.open('today');
}
/** Про домашние тренировки объяснять нечего, про остальные есть страница. */
const pick = (context, sport) => sport === 'hm' ? agree(context, sport) : context.app.push('direction', { sport });

export const welcome = {
  focus: true,
  render: () => ask(`<h1 tabindex="-1">Чем займёмся?</h1><div class="answers">${button('help', '', 'Не знаю, что выбрать<small>Подскажу по твоей цели</small>', { cls: 'help' })}
    <p>Знаешь, чего хочешь? Выбирай сразу:</p>${choices('sport', each((key, x) => [key, SPORT[key][0], x.short]))}</div>`),
  actions: {
    help: ({ app }) => app.push('help'),
    sport: ({ app }, sport) => app.push('list', { sport }),
  },
};

export const help = {
  focus: true,
  render: ({ app }) => ask(`<div class="coach"><div>${app.backButton()}<h1 tabindex="-1">Какая у тебя цель?</h1></div>${picture('trener', 'guest')}</div><div class="answers">${choices('pick', each((key, x) => [key, ...x.goal]))}
    ${button('quiz', '', 'Пока без цели<small>Подберу по трём вопросам</small>', { cls: 'help' })}</div>`),
  actions: { pick, quiz: ({ app }) => app.push('quiz', { answers: [] }) },
};

export const quiz = {
  focus: true,
  render({ app, params }) {
    const step = params.answers.length, [question, note, list] = QUESTIONS[step];
    return ask(`<div class="part-of" role="img" aria-label="Вопрос ${step + 1} из ${QUESTIONS.length}">${QUESTIONS.map((_, i) => `<i${i <= step ? ' class="on"' : ''}></i>`).join('')}</div>
      ${app.backButton()}<h1 tabindex="-1">${question}</h1>${note ? `<p>${note}</p>` : ''}<div class="answers">${choices('answer', list)}</div>`);
  },
  actions: {
    answer({ app, params }, answer) {
      const answers = [...params.answers, answer];
      return app.push(enough(answers) ? 'advice' : 'quiz', { answers });
    },
  },
};

const training = ({ day }) => day ? `<div><h3>Как проходит тренировка</h3><p>${day}</p></div>` : '';

export const advice = {
  focus: true,
  render({ app, params }) {
    const { best, next, reasons } = advise(params.answers), x = DIRECTIONS[best];
    return `${header(`${app.backButton()}<div class="hero">${face(app.festive)}<div><p>Советую</p><h1 tabindex="-1">${SPORT[best][0]}</h1></div></div><p>${x.what}</p>${button('agree', best, 'Мне подходит', { cls: 'go' })}`)}
      <main><section class="band"><div class="in"><h2>Почему</h2><ul>${reasons.map(r => `<li>${r}</li>`).join('')}</ul>${training(x)}
      <h3>Тоже может подойти</h3><div class="pick">${choices('pick', [[next, SPORT[next][0], DIRECTIONS[next].short]])}</div></div></section></main>`;
  },
  actions: { agree, pick },
};

export const direction = {
  focus: true,
  render({ app, params }) {
    const x = DIRECTIONS[params.sport];
    return `${header(`${app.backButton()}<div class="hero">${portrait(params.sport)}<h1 tabindex="-1">${SPORT[params.sport][0]}</h1></div><p>${x.what}</p>${button('agree', params.sport, 'Мне подходит', { cls: 'go' })}`)}
      <main><section class="band"><div class="in">${training(x)}<div><h3>Подойдёт, если</h3><p>${x.yes}</p></div><div><h3>Лучше другое, если</h3><p>${x.no}</p></div></div></section></main>`;
  },
  actions: { agree },
};
