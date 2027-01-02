// «Заменить упражнение»: чем, на какой срок и почему. Правила подбора лежат в js/swap.js.
import { exerciseOf, exercises } from '../base.js';
import { isTimed, usesMax } from '../domain.js';
import { thumb } from '../shapes.js';
import { circuitNames } from '../swap.js';
import { LIFT, button, esc, fill, header, linkify, lower, more, plural, reserveText } from '../ui.js';

const MANY = 3; // столько постоянных замен программа ещё терпит
const SOURCES = [
  ['Менять упражнения с умом можно: мышцы и сила растут не хуже. Мешают частые случайные замены.', 'обзор 8 исследований, 2022', 'https://pubmed.ncbi.nlm.nih.gov/35438660/'],
  ['Мышцы одинаково растут от штанги, гантелей и тренажёров, а сила больше всего прибавляется в том движении, которое тренируешь.', 'обзор 13 исследований, 2023', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10426227/'],
  ['Поэтому присед и жим ногами не взаимозаменяемы для силы: в приседе больше прибавили те, кто приседал.', 'опыт на 10 недель, 2016', 'https://www.pubmed.gov/27735888/'],
  ['Пауэрлифтеры тоже почти все пользуются вариантами и подсобкой, но основу, присед, жим и тягу, оставляют.', 'опрос 548 спортсменов', 'https://pubmed.ncbi.nlm.nih.gov/41166696/'],
  ['Джим Уэндлер в своей системе 5/3/1 держит главные движения неизменными, а подсобку разрешает менять внутри тех же групп: жимы, тяги, одна нога и корпус.', '5/3/1', 'https://thefitness.wiki/5-3-1-primer/'],
  ['В кроссфите движение меняют так, чтобы комплекс длился столько же и давал ту же нагрузку.', 'CrossFit', 'https://www.crossfit.com/pro-coach/crossfit-scaling-monostructural-pace-volume-clock'],
];
const ADVICE = {
  main: 'Занята рама или скамья? Подожди, попроси работать по очереди или начни с других упражнений дня. Совсем никак? Перенеси тренировку на другой день: план подождёт.',
  skill: 'Если движение пока не выходит, сделай меньше повторов или более лёгкий вариант, который тебе уже даётся.',
  test: 'Сегодня не получается? Ничего не нажимай и приходи в другой день: план подождёт.',
};

const picture = name => { const x = exerciseOf(name); return x ? thumb(x) : '<span class="thumb"></span>'; };
const dose = item => `${item.sets} × ${esc(item.reps)}${item.pct ? '' : item.rir === null ? '' : isTimed(item) ? ', не до предела' : `, ${reserveText(item.rir)}`}`;

/** Два срока. Если надолго нельзя, вместо второй кнопки причина. */
const terms = (from, x, more = true) => `<div class="terms">${button('once', `${from}|${x.id}`, 'Только сегодня', { cls: 'main' })}${x.always ? `<p class="mut">${esc(x.always)}.</p>` : more ? button('always', `${from}|${x.id}`, 'До конца программы') : ''}</div>`;

/** Вариант замены. Нажатие раскрывает подробности и кнопки срока. */
function option(x, i, opened, later, now) {
  const on = opened === String(i);
  return `<div class="alt${on ? ' on' : ''}">${button('pick', i, `${picture(x.name)}<span><b>${esc(x.name)}</b>${x.name === now ? '<small class="now">Стоит сейчас</small>' : ''}<small>${esc(x.about)}</small></span>`, { pressed: on })}
    ${on ? `<div class="inside"><p><b>Сегодня:</b> ${dose(x.next)}</p>${x.minus.length ? `<ul>${x.minus.map(line => `<li>${esc(line)}</li>`).join('')}</ul>` : ''}${terms('', x, later)}</div>` : ''}</div>`;
}

function move({ from, name, options }, opened, context) {
  return `<h3>${esc(name)}</h3><div class="alts">${options.map(x => {
    const key = `${from}|${x.id}`, on = opened === key;
    return `<div class="alt text${on ? ' on' : ''}">${button('pick', key, `<span><b>${esc(x.name)}</b><small>${esc(x.about)}</small></span>`, { pressed: on })}
      ${on ? `<div class="inside"><p><b>В комплексе будет:</b></p><ul>${x.lines.map(line => `<li>${fill(line, context.maxes, context.step)}</li>`).join('')}</ul>${x.minus.map(line => `<p>${esc(line)}.</p>`).join('')}${terms(from, x)}</div>` : ''}</div>`;
  }).join('')}</div>`;
}

/** Что уже заменено в этом месте: [{from, to, at}]. */
function active(coach, item) {
  const now = coach.current.cycle, mine = coach.swaps.filter(x => !x.at || (x.at[0] === now.week && x.at[1] === now.day));
  return item.metcon ? mine.filter(x => x.from.startsWith('move:')) : mine.filter(x => x.from === item.name);
}

/** Предупреждения, которые относятся ко всей программе, а не к одному варианту. */
function notes(coach, { item, lock, diary, places }) {
  const { cycle, program } = coach.current, list = [], constant = coach.swaps.filter(x => !x.at && x.from !== item.name).length, again = coach.swapCount(item.name);
  if (lock === 'main' && again) list.push(`За этот цикл упражнение уже заменяли: ${plural(again, 'раз', 'раза', 'раз')}. Чем чаще оно выпадает, тем меньше от программы толку.`);
  if (diary && places) list.push('В этой программе ты соревнуешься со своей прошлой записью. Меняй сразу до конца программы, чтобы было с чем сравнивать.');
  if (constant >= MANY) list.push(`До конца программы уже заменено: ${plural(constant, 'упражнение', 'упражнения', 'упражнений')}. Ещё немного, и это будет другая программа. Может, лучше подобрать ту, что подходит целиком?`);
  if (program.sport === 'pl' && !lock && cycle.week >= program.weekCount - 2) list.push('Скоро проверка максимума. Бери знакомое движение: от нового мышцы могут болеть как раз в день проверки.');
  return list.map(x => `<p class="note">${x}</p>`).join('');
}

/** Что станет с весами после замены. */
function weights(item, options) {
  const counted = usesMax(item) && options.some(x => !x.next.pct), same = options.some(x => x.next.pct);
  return `<ul>${same ? '<li>У вариантов того же движения вес по-прежнему считаю от твоего максимума.</li>' : ''}
    <li>${same ? 'У остальных вес' : 'Вес нового упражнения'} подбери сам по запасу повторов. Запиши его после тренировки, и в следующий раз я подскажу, сколько брать.</li>
    ${counted ? `<li>Пока стоит замена, максимум «${esc(LIFT[item.base] ?? item.name)}» не растёт и не падает. Вернёшься, продолжишь с того же веса.</li>` : ''}
    <li>Место в дне и отдых остаются прежними. Подходов столько же или на один-два меньше, если повторов стало больше: нагрузка на мышцы за неделю почти не меняется.</li></ul>`;
}

export const swap = {
  tab: 'today',
  sports: ({ app }) => [app.coach.currentSport].filter(Boolean),
  ready: () => exercises.load(),

  render({ app, params }) {
    const { coach } = app, item = coach.plainDay?.items[params.index];
    if (!item) return app.redirect('today');
    const found = coach.choices(params.index), now = active(coach, item), { lock, options } = found, circuit = !!item.metcon, name = circuit ? `Комплекс${item.metcon.label ? `. ${item.metcon.label}` : ''}` : item.name;
    const current = now.find(x => x.at) ?? now[0], today = coach.current.day.items[params.index].name;
    const back = now.length && !circuit ? `<div class="note"><p>Сейчас вместо него: <b>${esc(current.to === null ? 'ничего, сегодня пропускаем' : current.to === item.name ? 'то же упражнение, но легче' : today)}</b>, ${current.at ? 'только сегодня' : 'до конца программы'}.</p>${button('restore', item.name, 'Вернуть как в программе')}</div>` : '';
    const undo = circuit ? now.map(x => { const [title, into] = circuitNames(x); return `<div class="note"><p>Вместо «${esc(title)}» стоит <b>${esc(lower(into))}</b>, ${x.at ? 'только сегодня' : 'до конца программы'}.</p>${button('restore', x.from, 'Вернуть как в программе')}</div>`; }).join('') : '';
    return `${header(`${app.backButton()}<div><p>${circuit ? 'Заменить движение' : 'Заменить упражнение'}</p><h1 tabindex="-1">${esc(name)}</h1><p>${esc(found.role)}</p></div>`)}<main>
      ${back || undo ? `<section class="band"><div class="in">${back}${undo}</div></section>` : ''}
      ${lock ? `<section class="band"><div class="in"><h2>${lock === 'test' ? 'Сегодня не меняем' : 'Лучше оставить'}</h2><p>${esc(found.why)}</p><p>${ADVICE[lock]}</p></div></section>` : ''}
      ${circuit ? `<section class="band soft"><div class="in"><h2>Что заменить</h2>${found.moves.map(x => move(x, params.open, { maxes: coach.shownMaxes(), step: coach.step })).join('')}</div></section>
        <section class="band"><div class="in"><p>Результат такого комплекса запишу отдельно: с прежним его не сравнить.</p></div></section>`
    : lock === 'test' ? '' : options.length ? `<section class="band soft"><div class="in"><h2>${lock ? 'Если сегодня совсем никак' : 'На что заменить'}</h2>${notes(coach, found)}
        <div class="alts">${options.map((x, i) => option(x, i, params.open, found.places, now.length ? today : '')).join('')}</div></div></section>
        <section class="band"><div class="in"><h2>Что будет с весами</h2>${weights(item, options)}</div></section>`
      : `<section class="band soft"><div class="in"><h2>Равной замены нет</h2><p>Всё похожее уже стоит в этом дне или не подходит по повторам. Занят тренажёр? Сделай упражнение позже, последним. Неудобно? Возьми вес меньше или пропусти его и отметь это в отчёте.</p></div></section>`}
      ${lock === 'test' ? '' : `<section class="band"><div class="in">${more('Почему именно так', `<ul>${SOURCES.map(([text, title, url]) => `<li>${esc(text)} ${linkify(`[${title}](${url})`)}</li>`).join('')}</ul>
        <p>Список замен для каждого упражнения мы составили сами: то же движение, те же мышцы, не труднее для твоего уровня и без лишней нагрузки на поясницу.</p>`)}</div></section>`}</main>`;
  },

  actions: {
    pick: ({ app, params }, key) => { params.open = params.open === key ? null : key; return app.render(); },
    once: (context, value) => put(context, value, true),
    always: (context, value) => put(context, value, false),
    async restore({ app }, from) { app.coach.unswap({ from }); await app.back(); app.toast('Вернул как в программе'); },
  },
};

async function put({ app, params }, value, once) {
  const { coach } = app, [move, id] = value.split('|');
  coach.swap(move ? { from: move, to: id, once } : { from: coach.plainDay.items[params.index].name, to: coach.choices(params.index).options.find(x => x.id === id).name, once });
  await app.back();
  app.toast(once ? 'Заменил на сегодня' : 'Заменил до конца программы');
}
