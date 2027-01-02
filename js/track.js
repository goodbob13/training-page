// Прогресс по каждому упражнению: история, графики и личные рекорды. Всё считаем из дневника, отдельно ничего не храним.
import { MAX_REPS, repMax } from './domain.js';
import { GROUPS, MUSCLES, exerciseNames } from './base.js';
import { MISSED, SKIPPED } from './coach.js';
import { SMALL, index, search, similar, words } from './search.js';

/** Упражнения, у которых есть свой максимум: {карточка базы: движение}. */
export const LIFT_OF = { squat: 'squat', bench: 'bench', deadlift: 'deadlift', ohp: 'ohp', squat_front: 'front_squat', clean: 'clean', snatch: 'snatch', pushup: 'pushup', pullup: 'pullup', dips: 'dip' };
// Одна карточка базы, но движения разной трудности: с резинкой подтянешься больше раз, и рекорд получится ненастоящим
const APART = /резинк|(^|\s)(или|и)\s/;
const BODY = /ничего|перекладина|брусья|кольца|турник/;
const LIGHT = 4; // такой запас бывает только в лёгкие недели

const ownBody = (name, card) => !!card && BODY.test(card.gear) && !/с весом/.test(name);

/**
 * Упражнения из дневника, недавние первыми: [{key, name, card, sessions, points, records, last}].
 * cardOf(название) отдаёт карточку базы: разные названия одного упражнения складываем вместе.
 * points: {weight, max, reps}, в каждом [{at, value, weight, reps, planned, light}] по одной точке на тренировку. Вид без точек не отдаём.
 */
export function tracks(log, cardOf = () => undefined) {
  const all = new Map();
  for (const { id, week, day, title, finished, work } of log) {
    for (const entry of work) {
      const [name, , , , mark] = entry;
      if (mark === SKIPPED) continue;
      const card = cardOf(name), alone = !card || (card.plan.length > 1 && APART.test(name)), key = alone ? name : card.id;
      if (!all.has(key)) all.set(key, { key, name: alone ? name : card.name, card, lift: alone ? null : LIFT_OF[card.id] ?? null, sessions: [] });
      const { sessions } = all.get(key);
      if (sessions.at(-1)?.id !== id) sessions.push({ id, at: finished, week, day, title, work: [] });
      sessions.at(-1).work.push(entry);
    }
  }
  return [...all.values()].map(x => {
    const points = { weight: [], max: [], reps: [] };
    for (const { at, work } of x.sessions) {
      const sets = work.flatMap(([name, lift, rir, done, mark, planned]) => done
        .filter(([, reps]) => reps !== null || mark !== MISSED) // назвал вес, а повторов нет: мог и не поднять
        .map(([weight, reps]) => ({ at, weight, reps, planned: planned ?? null, lift, light: rir >= LIGHT, body: ownBody(name, x.card) })));
      const add = (kind, value, suits) => {
        const top = sets.filter(suits).map(set => ({ ...set, value: value(set) })).reduce((a, b) => !a || better(b, a) ? b : a, null);
        if (top) points[kind].push(top);
      };
      add('weight', s => s.weight, s => s.weight);
      // У главных движений есть свой максимум. Где вес считается от него, формула по подходу с запасом его занизит
      add('max', s => repMax(s.weight, s.reps), s => !x.lift && s.weight && s.reps && s.reps <= MAX_REPS && !s.lift && !s.light);
      add('reps', s => s.reps, s => !s.weight && s.reps && s.body);
    }
    const filled = Object.fromEntries(Object.entries(points).filter(([, list]) => list.length));
    return { ...x, points: filled, records: Object.fromEntries(Object.entries(filled).map(([kind, list]) => [kind, list.reduce((a, b) => better(b, a) ? b : a)])), last: x.sessions.at(-1).at };
  }).sort((a, b) => b.last - a.last);
}

/** Тот же вес на большее число повторов тоже лучше. Равный результат рекордом не считаем: рекорд остаётся за первым днём. */
const better = (a, b) => a.value > b.value || (a.value === b.value && (a.reps ?? 0) > (b.reps ?? 0));

/** Главный график упражнения: вес, а без веса повторы. undefined, если цифр ещё нет. */
export const mainKind = ({ points }) => ['weight', 'reps'].find(kind => points[kind]);

/** Рекорд поставлен на последней тренировке, и до неё уже было что побить. */
export function freshRecord(track) {
  const kind = mainKind(track), list = track.points[kind] ?? [];
  return list.length > 1 && track.records[kind] === list.at(-1);
}

/** Поиск по своим упражнениям: группа мышц («спина»), мышца или название, как в базе и в программах. */
export function findTracks(list, query) {
  const asked = words(query), groups = asked.length === 1 && asked[0].length > 2
    ? Object.keys(GROUPS).filter(key => words(GROUPS[key]).some(word => !SMALL.has(word) && similar(asked[0], word) > 0.85)) : [];
  const own = list.filter(x => groups.includes(x.card?.group));
  if (own.length) return { items: own, typo: false };
  const names = ({ name, card }) => [[name, 1], ...card ? [...exerciseNames(card), ...card.main.map(m => [MUSCLES[m], 0.6])] : []];
  return search(index(list, names), query);
}
