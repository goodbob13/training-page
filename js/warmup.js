// Разминка перед конкретным днём: разогрев, суставы, движения под упражнения дня, подводящие подходы.
// Порядок по схеме RAMP: разогреть, включить нужные мышцы, пройти рабочую амплитуду, подойти к весу.
import { usesMax, warmupSets, workingWeight } from './domain.js';

/** Общая суставная часть, сверху вниз: [id карточки, сколько, коротко о технике]. */
export const GENERAL = [
  ['wu_neck', 'по 5 в каждую сторону', 'К плечу, затем поворот вправо и влево. Медленно, без запрокидывания.'],
  ['wu_arms', 'по 10 вперёд и назад', 'Большие круги прямыми руками. Поясница не прогибается.'],
  ['wu_elbows', 'по 10 в каждую сторону', 'Локти стоят на месте, предплечья рисуют круги. Потом круги кистями.'],
  ['wu_side_bend', 'по 6 в каждую сторону', 'Ровно вбок, таз на месте. Затем столько же поворотов корпуса.'],
  ['wu_hips', 'по 8 в каждую сторону', 'Таз идёт по кругу, голова остаётся на месте.'],
  ['wu_leg_swing', 'по 10 каждой ногой', 'Начни с маленьких махов, корпус держи ровно.'],
  ['wu_ankle', 'по 8 каждой ногой', 'Колено вперёд за носок, пятка прижата к полу.'],
];

/** Движения под упражнения дня. Для каждой зоны сначала самые нужные. */
const MOVES = {
  squat_air: ['12 раз', 'Каждый присед чуть глубже прошлого, пятки на полу.'],
  wu_squat_deep: ['20–30 секунд', 'Сядь низко, локтями мягко раздвинь колени и дыши.'],
  wu_side_lunge: ['по 6 на сторону', 'Сядь на одну ногу, вторая прямая. Пятка на полу.'],
  wu_leg_side: ['по 10 каждой ногой', 'Мах в сторону без разворота таза.'],
  wu_hinge: ['10 раз', 'Таз назад, спина ровная, до натяжения сзади бедра.'],
  bridge: ['12 раз', 'Подними таз и на секунду сожми ягодицы вверху.'],
  wu_birddog: ['по 6 на сторону', 'Вытяни руку и противоположную ногу, таз не крутится.'],
  wu_great: ['по 4 на сторону', 'Выпад, ладони у стопы, затем рука к потолку.'],
  wu_scap_push: ['10 раз', 'Руки прямые, двигаются только лопатки.'],
  wu_pull_apart: ['15 раз', 'Разведи резинку до груди и сведи лопатки.'],
  pushup: ['8 раз', 'Легко, без утомления. Можно от скамьи или с колен.'],
  wu_slide: ['10 раз', 'Спина прижата к стене, руки скользят вверх и вниз.'],
  wu_stick: ['10 раз', 'Широкий хват, прямые руки, через верх за спину и обратно.'],
  wu_thoracic: ['по 6 на сторону', 'Ладонь на затылке, локоть к потолку, взгляд за локтем.'],
  wu_scap_pull: ['8 раз', 'Вис на прямых руках, опусти плечи вниз от ушей.'],
  wu_catcow: ['8 раз', 'Плавно округли спину, потом плавно прогнись.'],
  wu_wrists: ['10 раз', 'На четвереньках подай плечи над пальцами и вернись.'],
  wu_pogo: ['2 раза по 20', 'Невысокие упругие прыжки, приземление тихое.'],
  wu_inchworm: ['5 раз', 'Из наклона дойди руками до упора лёжа и обратно.'],
  dead_bug: ['по 6 на сторону', 'Поясница прижата к полу, рука и нога опускаются медленно.'],
};
const ZONES = {
  squat: ['squat_air', 'wu_squat_deep', 'wu_side_lunge', 'wu_leg_side'],
  hinge: ['wu_hinge', 'bridge', 'wu_birddog', 'wu_great'],
  press: ['wu_scap_push', 'wu_pull_apart', 'pushup', 'wu_thoracic'],
  overhead: ['wu_slide', 'wu_stick', 'wu_thoracic', 'wu_scap_push'],
  pull: ['wu_scap_pull', 'wu_thoracic', 'wu_pull_apart', 'wu_catcow'],
  wrists: ['wu_wrists'],
  bounce: ['wu_pogo', 'wu_great', 'wu_leg_side'],
  core: ['dead_bug', 'wu_catcow', 'wu_birddog'],
};
/** Что нужно для движения. Дома показываем только то, что можно сделать без снарядов или с тем, что есть. */
const NEEDS = { wu_stick: 'stick', wu_pull_apart: 'bands', wu_scap_pull: 'bar' };

/** Какие суставы и движения готовить к упражнению. x это карточка из базы. */
export function zonesOf(x) {
  const main = new Set(x.main), has = (...names) => names.some(name => main.has(name)), is = pattern => pattern.test(x.id), zones = [];
  const engine = is(/^(run|bike|row_erg|ski_erg|jump_rope|sled)/);
  if (has('quads') && !engine) zones.push('squat');
  if (has('hams', 'lowback') || (has('glutes') && !has('quads')) || is(/^(clean|snatch|row_erg)/)) zones.push('hinge');
  if (has('frontdelt', 'sidedelt') || is(/^(snatch|jerk|clean_jerk|overhead)/)) zones.push('overhead');
  if (has('chest') || (has('triceps') && !has('frontdelt', 'lats'))) zones.push('press');
  if (has('lats', 'upperback', 'reardelt', 'biceps')) zones.push('pull');
  if (is(/^(squat_front|clean|snatch|jerk|handstand|pushup|thruster|wall_ball|burpee)/)) zones.push('wrists');
  if (is(/^(run|box_jump|jump_rope|burpee|sled_push)/) || has('calves')) zones.push('bounce');
  if (has('abs', 'obliques')) zones.push('core');
  return zones.length ? zones : engine ? ['squat', 'hinge'] : has('traps') ? ['overhead'] : ['wrists'];
}

/** Упражнения внутри комплексов: по пометке {@Название} либо по словам. */
const WORDS = [['гоблет', 'squat_goblet'], ['присед\\S* с мешком', 'squat_bag'], ['выпад\\S* с мешком', 'lunge_bag'], ['тяг\\S* саней', 'sled_pull'], ['двойн\\S* прыж', 'jump_rope'],
  ['боков\\S* планк', 'plank_side'], ['лодочк', 'hollow'], ['скручив', 'crunch'], ['прогулк\\S* с мешком', 'bag_carry'],
  ['подъ[её]м\\S* (ног|колен)', 'leg_raise'], ['отжиман\\S* в стойке|ходьба на руках', 'handstand'], ['отжиман', 'pushup'], ['б[её]рпи', 'burpee'], ['трастер', 'thruster'],
  ['брос\\S* мяча', 'wall_ball'], ['взяти', 'clean'], ['рыв[ок]', 'snatch'], ['толч[ок]', 'jerk'], ['швунг', 'push_press'], ['подтягив', 'pullup'], ['тяг\\S* к кольцам', 'ring_row'],
  ['кольц', 'muscle_up'], ['приседан|присед ', 'squat_air'], ['жим ногами', 'leg_press'], ['выпад', 'lunge_walk'], ['зашагив', 'step_up'], ['мах\\S* гир', 'swing'], ['(^|[^а-яё])станов', 'deadlift'],
  ['подъ[её]м\\S* мешка', 'bag_shoulder'], ['сан(ей|и)', 'sled_push'], ['запрыг|прыж', 'box_jump'], ['жим л[её]жа', 'bench'], ['жим\\S* (гир|гант)', 'press_seated'], ['тяга штанги', 'row_bar'],
  ['прогулк', 'farmer'], ['планк', 'plank'], ['(^|[^а-яё])бег', 'run'], ['гребл', 'row_erg'], ['велотрен', 'bike'], ['лыжн', 'ski_erg']].map(([word, id]) => [new RegExp(word, 'i'), id]);

export function exercisesOf(day, shelf) {
  const found = [];
  const add = x => { if (x && !found.includes(x)) found.push(x); };
  for (const item of day.items) {
    if (!item.metcon) { add(shelf.named(item.name)); continue; }
    for (const text of item.metcon.work) {
      const marked = [...text.matchAll(/\{@([^}]+)\}/g)].map(m => shelf.named(m[1]));
      if (marked.length) marked.forEach(add);
      else for (const part of text.split(/[,+;]| и /)) add(shelf.get(WORDS.find(([word]) => word.test(part))?.[1]));
    }
  }
  return found;
}

const MOST = 5, WHOLE_BODY = ['squat_air', 'wu_great', 'wu_inchworm', 'wu_pogo']; // когда упражнения заранее не известны
/** Движения под день: по очереди из каждой зоны, чтобы никого не забыть. [{x, dose, brief, why}] */
function targeted(list, shelf, allowed) {
  const zones = new Map(); // зона → упражнение, ради которого она нужна
  for (const x of list) for (const zone of zonesOf(x)) if (!zones.has(zone)) zones.set(zone, x);
  const last = zone => zone === 'core' || zone === 'wrists';
  const picked = new Map(), queues = [...zones].sort(([a], [b]) => last(a) - last(b)).map(([zone, x]) => [ZONES[zone].filter(allowed), x]);
  for (let turn = 0; turn < 4 && picked.size < MOST; turn++) {
    for (const [queue, why] of queues) {
      const id = queue.find(name => !picked.has(name));
      if (id && picked.size < MOST && (turn < 2 || queues.length < 3)) picked.set(id, why);
    }
  }
  for (const id of WHOLE_BODY) if (picked.size < WHOLE_BODY.length) picked.set(id, picked.get(id));
  return [...picked].map(([id, why]) => ({ x: shelf.get(id), dose: MOVES[id][0], brief: MOVES[id][1], why }));
}

const LIGHT = /^(ничего|перекладина|брусья|кольца|стена|скакалка|скамья$|скамья или)/;
/** Подводящие подходы к первым тяжёлым движениям. sets: [[вес, повторы], …], без максимумов вместо веса доля. */
function leadUps(day, shelf, { maxes, step }) {
  const heavy = day.items.filter(item => usesMax(item)), bases = [...new Set(heavy.map(item => item.base))].slice(0, 2), result = [];
  for (const base of bases) {
    const item = heavy.find(x => x.base === base), weight = maxes[base] && workingWeight(item, 1, maxes, step);
    if (weight) {
      const sets = warmupSets(weight, step).filter(([value], i, all) => !i || value - all[i - 1][0] >= 5); // шаг меньше 5 кг не разминает
      result.push({ name: item.name, weight, sets: result.length ? sets.slice(-2) : sets });
    } else result.push({ name: item.name, share: result.length ? [[50, 5], [75, 3]] : [[0, 8], [50, 5], [70, 3], [85, 1]] });
  }
  if (result.length) return result;
  // Веса подобраны по запасу: подводим к первому упражнению с отягощением
  const first = day.items.find(item => !item.metcon && item.sets && !LIGHT.test(shelf.named(item.name)?.gear ?? ''));
  return first ? [{ name: first.name, share: [[50, 10], [75, 5]] }] : [];
}

/**
 * Разминка к дню программы.
 * shelf: {get(id), named(название)}; home: домашняя программа; gear: её снаряды, например «bar».
 */
export function warmupFor(day, shelf, { home = false, gear = '', maxes = {}, step = 2.5 } = {}) {
  const list = exercisesOf(day, shelf), own = new Set(String(gear).split(/[\s,]+/));
  const allowed = id => !home || !NEEDS[id] || own.has(NEEDS[id]);
  const card = ([id, dose, brief]) => ({ x: shelf.get(id), dose, brief });
  return {
    raise: home ? [card(['wu_march', '2 минуты', 'Колено до уровня таза, руки работают, темп понемногу растёт.']), card(['wu_jacks', '1 минута', 'Мягкие прыжки. Можно просто шагать в стороны.'])] : [],
    general: GENERAL.map(card),
    special: targeted(list, shelf, allowed),
    leads: home ? [] : leadUps(day, shelf, { maxes, step }),
    mixed: day.items.some(item => item.metcon),
    short: day.warmup ?? '',
  };
}
