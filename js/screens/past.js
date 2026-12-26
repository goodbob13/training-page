// Прошедшие дни программы: любой отчёт можно открыть и исправить.
import { SKIPPED } from '../coach.js';
import { button, date, dayName, esc, header, plural } from '../ui.js';

/** Чем закончился день, коротко. */
export function outcome({ type, marks = {}, plan }) {
  const missed = Object.keys(marks).length;
  if (type === 'skip' || (missed && missed === plan.items.length && Object.values(marks).every(x => x === SKIPPED))) return 'День пропущен';
  return missed ? `Не по плану: ${plural(missed, 'упражнение', 'упражнения', 'упражнений')}` : 'План выполнен';
}

export const past = {
  tab: 'today',
  sports: ({ app }) => [app.coach.pastSport].filter(Boolean),

  render({ app }) {
    const { coach } = app, days = coach.pastDays.filter(x => x.plan.items.length).reverse();
    if (!days.length) return app.redirect('today');
    return `${header(`${app.backButton()}<div><h1 tabindex="-1">Прошлые дни</h1><p>Выбери день, чтобы исправить отчёт. Веса всех следующих тренировок я пересчитаю.</p></div>`)}
      <main><section class="band"><div class="in"><div class="pick">${days.map(x => button('fix', x.id,
    `<b>${esc(x.plan.title)}</b><small>${dayName(x)}, ${date(x.id)}</small><small>${outcome(x)}</small>`)).join('')}</div></div></section></main>`;
  },

  actions: { fix: ({ app }, id) => app.push('report', { edit: +id }) },
};
