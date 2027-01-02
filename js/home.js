// Домашние программы. Готовых недель в data/hm.json нет: программа собирается под цель, уровень и снаряды.
// Каркас недели (SPLITS) одинаков для всех, а упражнение на каждое место выбирается по тому, что есть дома.

export const GEAR = ['kettle', 'bells', 'bar', 'dips', 'bands'];
export const GEAR_NAMES = { kettle: 'гири', bells: 'гантели', bar: 'турник', dips: 'брусья', bands: 'резинки' };
export const HOME_GOALS = ['relief', 'strength', 'endurance'];
const LEVELS = ['beginner', 'intermediate', 'advanced'];
const GOAL_NAMES = { relief: 'Рельеф', strength: 'Сила', endurance: 'Выносливость' };
const GOAL_TEXTS = {
  relief: 'Меньше жира и заметнее мышцы',
  strength: 'Стать сильнее в подтягиваниях, жимах и приседах',
  endurance: 'Дольше работать без одышки и усталости',
};
const WEEKS = 4;
const PHASES = ['Вход', 'Больше работы', 'Самая тяжёлая неделя', 'Лёгкая неделя и проверка'];
const LIFTS = { pushup: 'Отжимания от пола', pullup: 'Подтягивания', dip: 'Отжимания на брусьях' };
const TEST_GEAR = { pushup: null, pullup: 'bar', dip: 'dips' };

// ---------- Нагрузка: по уровням, а внутри по неделям ----------
const SETS = {
  strength: [[2, 3, 3, 2], [3, 4, 4, 2], [3, 4, 5, 2]],
  relief: [[2, 3, 3, 2], [3, 3, 4, 2], [3, 4, 4, 2]],
  endurance: [[2, 2, 3, 2], [2, 3, 3, 2], [3, 3, 4, 2]],
};
const EXTRA_SETS = [[2, 2, 2, 1], [2, 3, 3, 2], [3, 3, 3, 2]]; // пресс, икры, руки, средние и задние дельты
const RESERVE = [[3, 3, 2, 3], [3, 2, 1, 3], [2, 1, 1, 3]];
const SHARE = { strength: [0.6, 0.65, 0.7, 0.5], relief: [0.6, 0.65, 0.7, 0.5], endurance: [0.5, 0.55, 0.6, 0.5] }; // доля максимума повторов
const REST = { strength: [120, 150, 150], relief: [60, 75, 75], endurance: [60, 60, 60] };
const REPS = {
  strength: {
    load: ['8–10', '5–8', '4–6'], bw: ['8–12', '8–12', '8–12'], hard: ['3–5', '4–6', '4–8'], band: ['10–12', '8–12', '8–12'],
    hold: ['20–30 с', '30–40 с', '30–45 с'], bal: ['10', '10', '10'], neg: ['3–5', '3–5', '3–5'], max: ['3–8', '3–8', '4–8'],
  },
  relief: {
    load: ['10–12', '8–12', '8–12'], bw: ['10–15', '12–20', '12–20'], hard: ['4–6', '5–8', '5–10'], band: ['12–15', '12–20', '15–20'],
    hold: ['20–30 с', '30–45 с', '40–60 с'], bal: ['12', '15', '20'], neg: ['3–5', '3–5', '3–5'], max: ['4–10', '4–10', '5–12'],
  },
  endurance: {
    load: ['12–15', '12–15', '15–20'], bw: ['12–15', '15–20', '15–25'], hard: ['4–6', '6–10', '8–12'], band: ['15–20', '15–20', '20–25'],
    hold: ['20–30 с', '30–45 с', '45–60 с'], bal: ['15', '20', '20'], neg: ['3–5', '3–5', '3–5'], max: ['4–10', '4–10', '5–12'],
  },
};
const ARMS = '8–12'; // руки и дельты тяжёлыми не грузим даже в силе
const PAIR_REST = { strength: 60, relief: 15, endurance: 15 }; // переход ко второму упражнению пары
const EXTRAS = new Set(['core', 'calf', 'bi', 'tri', 'side', 'rear']);

// ---------- Каркас недели ----------
// Место в дне: «движение номер». Номер даёт другое упражнение в другой день. «A+B» значит пара без отдыха между ними.
const SPLITS = {
  strength: [
    [['Всё тело: приседания', 'squat0 hpush0 hpull0 hinge0 core0'], ['Всё тело: выпады', 'lunge0 vpush0 vpull0 hinge1 core1'], ['Всё тело: жим и тяга', 'hpush1 vpull1 squat1 calf0 core2']],
    [['Тяга, жим и ноги', 'vpull0+hpush0 squat0 hinge0 core0'], ['Плечи, спина и таз', 'vpush0+hpull0 hinge1 lunge0 core1'], ['Жим, тяга и приседания', 'hpush1+vpull1 squat1 rear0 core2']],
    [['Верх, тяжёлый день', 'vpull0+hpush0 hpull0+vpush0 core0'], ['Низ, тяжёлый день', 'squat0 hinge0 lunge0 calf0 core1'],
      ['Верх, больше подходов', 'vpush0+vpull1 hpush1+rear0 bi0+tri0'], ['Низ, больше подходов', 'hinge1 squat1 lunge0 calf0 core2']],
  ],
  relief: [
    [['Всё тело: приседания', 'squat0+hpush0 hinge0+hpull0 vpush0+core0 fin0'], ['Всё тело: выпады', 'lunge0+vpull0 hinge1+hpush1 side0+core1 fin1'], ['Всё тело: руки и плечи', 'squat1+hpull1 hinge0+vpush0 bi0+tri0 fin0']],
    [['Верх: грудь и спина', 'hpush0+hpull0 vpush0+vpull0 bi0+tri0 core0'], ['Низ и пресс', 'squat0+core1 hinge0+calf0 lunge0 fin0'],
      ['Верх: спина и плечи', 'vpull1+hpush1 hpull1+hpush2 side0+rear0'], ['Низ и выносливость', 'hinge1+squat1 lunge0+core2 calf0 fin1']],
    [['Верх: грудь и спина', 'vpull0+hpush0 hpull0+vpush0 side0+rear0 bi0+tri0'], ['Низ и пресс', 'squat0+core0 hinge0+calf0 lunge0+core1 fin0'],
      ['Верх: спина и плечи', 'hpush1+vpull1 vpush1+hpull1 bi0+tri0 side0+core2'], ['Низ и выносливость', 'hinge1+squat1 lunge0+core0 calf0 fin1']],
  ],
  endurance: [
    [['Круги', 'circle'], ['Интервалы', 'half core0 core1'], ['Сила и ходьба', 'squat0+hpush0 hpull0+hinge0 walk']],
    [['Круги на время', 'circle'], ['Интервалы 20 на 10', 'tabata core1'], ['Сила на много повторов', 'squat0+hpush0 vpull0+hinge0 lunge0+core0'], ['Каждую минуту', 'emom']],
    [['Лесенка', 'ladder'], ['Интервалы 15 на 15', 'short core1'], ['Сила на много повторов', 'squat0+hpush0 vpull0+hinge0 lunge0+vpush0 core0'], ['Долгая работа', 'long']],
  ],
};
/** Та же работа за два дня: каждое движение встречается дважды, пары экономят время. У выносливости сначала дыхание, потом сила. */
const TWO_DAYS = {
  strength: [
    [['Всё тело: приседания', 'squat0 hpush0 hpull0 hinge0 core0'], ['Всё тело: выпады', 'lunge0 vpush0+vpull0 hinge1 hpush1 core1']],
    [['Приседания, жим и тяга', 'squat0 vpull0+hpush0 hinge0 hpull0 core0'], ['Таз, плечи и спина', 'hinge1 vpush0+vpull1 lunge0 hpush1 core1']],
    [['Приседания и верх, тяжёлый день', 'squat0 vpull0+hpush0 hinge0 core0'], ['Таз и верх, больше подходов', 'hinge1 hpull0+vpush0 squat1 hpush1+vpull1 core2']],
  ],
  relief: [
    [['Всё тело: приседания', 'squat0+hpush0 hinge0+hpull0 vpush0+core0 fin0'], ['Всё тело: выпады', 'lunge0+vpull0 hinge1+hpush1 side0+core1 fin1']],
    [['Всё тело: приседания', 'squat0+hpush0 hinge0+hpull0 vpush0+core0 bi0+tri0 fin0'], ['Всё тело: выпады', 'lunge0+vpull0 hinge1+hpush1 hpull1+calf0 side0+core1 fin1']],
    [['Всё тело: приседания', 'squat0+vpull0 hinge0+hpush0 hpull0+vpush0 bi0+tri0 core0 fin0'], ['Всё тело: выпады', 'lunge0+hpush1 hinge1+vpull1 squat1+rear0 side0+calf0 core2 fin1']],
  ],
  endurance: [
    [['Круги и сила', 'circle hpull0+core0'], ['Интервалы и сила', 'half squat0+hpush0 hinge0+core1']],
    [['Круги на время и сила', 'circle hpull0+hpush0 lunge0+core0'], ['Интервалы 20 на 10 и сила', 'tabata squat0+vpush0 hinge0+vpull0 core1']],
    [['Лесенка и сила', 'ladder squat0+hpush0 hpull0+core0'], ['Долгая работа и сила', 'long lunge0+vpush0 hinge0+vpull0 core1']],
  ],
};
const SCHEDULE = { 2: 'Пн и Чт или Вт и Пт', 3: 'Пн, Ср, Пт', 4: 'Пн, Вт, Чт, Пт' };
/** Дни недели для этой цели и уровня. two: человек выбрал два дня. */
const splitOf = (goal, rank, two) => (two ? TWO_DAYS : SPLITS)[goal][rank];
/** Сколько дней в обычной программе, не двухдневной. */
export const usualDays = (goal, level) => SPLITS[goal][LEVELS.indexOf(level)].length;

/** Выполнено ли условие: «bar&bands», «bells|kettle», «!bells». Пустое условие выполнено всегда. */
export function has(rule, gear) {
  return !rule || rule === '*' || rule.split('|').some(part => part.split('&').every(x => x[0] === '!' ? !gear.includes(x.slice(1)) : gear.includes(x)));
}
/** Какие из имеющихся снарядов нужны по этому условию. «bells|kettle» берёт первый подходящий. */
function uses(rule, gear) {
  if (!rule || rule === '*') return [];
  const part = rule.split('|').find(x => has(x, gear));
  return part.split('&').filter(x => x[0] !== '!');
}
const parse = entry => { const [rule, rest] = entry.split(':'), [name, dose] = rest.split('='); return { rule, name, dose }; };

/** Ключ программы: цель, уровень, снаряды. Например hm_relief_beginner_bells-bar, а на два дня hm_relief_beginner_bells-bar_2. */
export const homeKey = (goal, level, gear, two = false) => ['hm', goal, level, GEAR.filter(x => gear.includes(x)).join('-') || 'none', ...two ? [2] : []].join('_');
/** Все наборы снарядов, включая пустой. */
export const GEAR_SETS = Array.from({ length: 2 ** GEAR.length }, (_, bits) => GEAR.filter((_, i) => bits & (1 << i)));

const plural = (n, one, few, many) => n % 10 === 1 && n % 100 !== 11 ? one : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? few : many;
const times = n => plural(n, 'раз', 'раза', 'раз');
const mins = n => `${n} ${plural(n, 'минута', 'минуты', 'минут')}`;
const gearText = gear => gear.map(x => GEAR_NAMES[x]).join(', ').replace(/, ([^,]+)$/, ' и $1');

class Builder {
  constructor(data, names, goal, level, gear, two) {
    Object.assign(this, { data, names, goal, level, gear, two, rank: LEVELS.indexOf(level), used: new Set(), volume: new Map() });
  }

  /** Упражнение на место в дне. Сначала варианты со снарядом, вес тела берём, когда снаряда нет или он там уместен. */
  pick(pattern, number, taken) {
    const open = this.data.pool[pattern][this.rank].map(parse).filter(x => has(x.rule, this.gear)).map(x => this.#lighter(x));
    const best = open.filter(x => x.rule), list = best.length ? best : open;
    const turned = list.map((_, i) => list[(i + number) % list.length]);
    const found = [...turned, ...open].find(x => !taken.has(x.name));
    return found ?? (this.data.spare[pattern] ? this.pick(this.data.spare[pattern], number, taken) : null);
  }

  /** В выносливости вес на поясе не нужен: берём то же движение без него. */
  #lighter(found) {
    const light = this.goal === 'endurance' && this.data.moves[found.name].light;
    return light ? { ...found, name: light } : found;
  }

  #take(found) { for (const x of uses(found.rule, this.gear)) this.used.add(x); return found; }

  /** Запись упражнения в том же виде, что в остальных файлах data/. */
  item(pattern, found, week, group, rest) {
    const { goal, rank } = this, move = this.data.moves[found.name], extra = EXTRAS.has(pattern);
    let sets = extra ? EXTRA_SETS[rank][week] : SETS[goal][rank][week];
    if (this.two) sets = Math.min(sets, 4); // за раз и так много упражнений: пятый подход растянул бы тренировку за полтора часа
    if (move.kind === 'bal' && goal === 'strength') sets += 2; // махи: коротко и мощно, зато чаще
    if (week < WEEKS - 1) for (const [muscle, part] of Object.entries(move.muscles)) this.volume.set(muscle, (this.volume.get(muscle) ?? 0) + sets * part / (WEEKS - 1));
    const share = move.kind === 'max' ? SHARE[goal][week] : 0;
    return [this.names.of(found.name), sets, (extra && goal === 'strength' && move.kind === 'load' ? ARMS : REPS[goal][move.kind][rank]) + move.unit, share, move.lift && share ? move.lift : '', share ? -1 : RESERVE[rank][week],
      '', rest, group, 0, '', share ? 'reps_pct' : '', null, move.up, move.kind === 'load' || move.kind === 'bal'];
  }

  /** Станция комплекса. Первая подходящая строка, но не та, что уже есть в этом комплексе. */
  station(kind, taken = new Set(), only = () => true) {
    const open = this.data.stations[kind][this.rank].map(parse).filter(x => has(x.rule, this.gear) && !taken.has(x.name) && only(x));
    if (!open.length) return null;
    const found = this.#take(open[0]);
    taken.add(found.name);
    return found;
  }
  #lines(kinds) {
    const taken = new Set();
    return kinds.map(kind => this.station(kind, taken)).filter(Boolean);
  }

  metcon(label, scheme, work, minutes, score, format, tip) {
    this.complexes = (this.complexes ?? 0) + 1;
    return [this.names.of('Комплекс'), 1, '', 0, '', -1, '', 0, '', 0, tip, '', [label, scheme, work, minutes, score, format]];
  }

  /** Комплексы. control: контрольный повтор первой недели, запись должна совпасть слово в слово. */
  complex(name, week, control = false) {
    const { rank } = this, say = x => `{@${x.name}} ${x.dose}`, names = list => list.map(x => `{@${x.name}}`), at = control ? 0 : week;
    const compare = control ? 'Это круг первой недели. Сравни результат.' : '';
    switch (name) {
      case 'circle': {
        const work = this.#lines(['legs', 'push', 'hinge', 'pull']).map(say);
        if (!rank) { const minutes = [10, 12, 14, 8][at]; return this.metcon(`Круги, ${mins(minutes)}`, 'Сколько кругов успеешь в ровном темпе', work, minutes, 'rounds', 'amrap', compare || 'Держи темп, при котором можешь говорить фразами. Тяжело: отдохни полминуты между кругами.'); }
        const rounds = [4, 5, 6, 3][at];
        return this.metcon(`${rounds} ${plural(rounds, 'круг', 'круга', 'кругов')} на время`, 'Одно упражнение сразу за другим', work, rounds * 4, 'time', 'for_time', compare || 'Начни спокойно: последний круг не должен быть медленнее первого.');
      }
      case 'half': {
        const rounds = [2, 3, 3, 2][week], work = names(this.#lines(['full', 'legs', 'cardio', 'hinge']));
        return this.metcon(`Интервалы, ${mins(rounds * 4)}`, `${rounds} круга: 30 секунд работы, 30 секунд отдыха`, work, rounds * 4, 'reps', 'intervals', 'Все отрезки в одном темпе. К концу дыши тяжело, но не на пределе.');
      }
      case 'tabata': {
        const blocks = [2, 3, 3, 2][week], work = names(this.#lines(['full', 'cardio']));
        return this.metcon(`Интервалы, ${mins(blocks * 5)}`, `${blocks} блока по 8 отрезков: 20 секунд работы, 10 отдыха. Между блоками 1–2 минуты`, work, blocks * 5, 'reps', 'intervals', 'Чередуй упражнения. Считай повторы в самом слабом отрезке.');
      }
      case 'emom': {
        const minutes = [16, 20, 24, 12][week], work = this.#lines(['hinge', 'push', 'legs', 'pull']).map((x, i) => `Минута ${i + 1}: ${say(x)}`);
        return this.metcon(`Каждую минуту, ${mins(minutes)}`, 'В начале минуты сделай повторы, остаток минуты отдыхай', work, minutes, 'rounds', 'emom', 'Должно оставаться 15–25 секунд отдыха. Не успеваешь: убери пару повторов.');
      }
      case 'short': {
        const count = [16, 24, 32, 16][week], [main] = this.#lines(['full']);
        return this.metcon(`Интервалы, ${mins(count / 2)}`, `${count} ${times(count)}: 15 секунд работы, 15 секунд отдыха`, [`{@${main.name}}`], count / 2, 'reps', 'intervals', 'Число повторов в каждом отрезке одно и то же. Прибавляем отрезки, а не скорость.');
      }
      case 'ladder': return this.#ladder([3, 3, 4, 2][at], compare);
      case 'long': {
        const minutes = [20, 25, 30, 15][week], work = this.#lines(['hinge', 'push', 'legs', 'pull', 'cardio']).map(say);
        return this.metcon(`Долгая работа, ${mins(minutes)}`, 'Сколько кругов успеешь без остановок', work, minutes, 'rounds', 'amrap', 'Тяжесть 7 из 10: дышишь часто, но можешь сказать пару слов.');
      }
      case 'walk': {
        const minutes = [20, 25, 30, 20][week];
        return this.metcon(`Быстрая ходьба, ${mins(minutes)}`, 'Пульс примерно 110–130, говорить можешь свободно', ['На улице, на дорожке или шагом на месте'], minutes, 'time', 'easy', 'Можно в другой день, если сегодня нет времени.');
      }
      default: { // fin0, fin1: короткий комплекс в конце тренировки на рельеф
        const minutes = [[4, 6, 6, 4], [6, 8, 8, 5], [8, 8, 10, 5]][rank][week], work = this.#lines(name === 'fin0' ? ['hinge', 'cardio'] : ['full', 'cardio']).map(say);
        return this.metcon(`В конце, ${mins(minutes)}`, 'Чередуй без спешки, сколько успеешь', work, minutes, 'rounds', 'amrap', 'Разгоняем пульс. Нет сил: замени быстрой ходьбой.');
      }
    }
  }

  /** Лесенка: с гирей махи 10–15–25–50 по Дэну Джону, без неё растущие повторы четырёх движений. */
  #ladder(rounds, compare) {
    if (this.gear.includes('kettle')) {
      const taken = new Set(), swing = this.station('hinge', taken).name, force = this.station('pull', taken, x => x.rule === 'bar') ?? this.station('push', taken);
      const work = [10, 15, 25].flatMap((n, i) => [`{@${swing}} ${n} раз`, `{@${force.name}} ${i + 1} ${times(i + 1)}`]);
      return this.metcon(`Лесенка махов: ${rounds} круга`, 'Отдых 30–60 секунд после силового движения, 3 минуты после круга', [...work, `{@${swing}} 50 раз`], rounds * 8, 'time', 'for_time', compare || 'Поясница устала или форма поплыла: остановись раньше.');
    }
    const top = [6, 0, 6, 7, 8][rounds], [pull, push, legs] = this.#lines(['pull', 'push', 'legs']);
    return this.metcon(`Лесенка от 1 до ${top} и обратно`, 'На каждой ступени: первое движение по номеру ступени, второе вдвое больше, третье втрое', [pull, push, legs].map((x, i) => `{@${x.name}} × ${i + 1}`), top * 4, 'time', 'for_time',
      compare || 'Ступень 3 это 3, 6 и 9 повторов. Отдыхай, когда нужно, но записывай общее время.');
  }

  day([title, plan], week, last) {
    const items = [], taken = new Set();
    let letter = 0;
    for (const place of plan.split(' ')) {
      if (!/\d$/.test(place) || place.startsWith('fin')) { items.push(this.complex(place, week)); continue; }
      const pair = place.split('+').map(x => ({ pattern: x.slice(0, -1), number: +x.at(-1) })).map(x => ({ ...x, found: this.pick(x.pattern, x.number, taken) }));
      const real = pair.filter(x => x.found).filter((x, i, all) => all.findIndex(y => y.found.name === x.found.name) === i);
      const group = real.length > 1 ? 'АБВГД'[letter++] : '';
      real.forEach((x, i) => {
        taken.add(x.found.name);
        this.#take(x.found);
        const full = EXTRAS.has(x.pattern) ? Math.min(75, REST[this.goal][this.rank]) : REST[this.goal][this.rank];
        items.push(this.item(x.pattern, x.found, week, group && group + (i + 1), group && i < real.length - 1 ? PAIR_REST[this.goal] : full));
      });
    }
    return [title, last ? this.#withTests(items) : items];
  }

  /** Движения, максимум которых считаем на этом уровне при этих снарядах. */
  get lifts() { return Object.keys(LIFTS).filter(x => !TEST_GEAR[x] || (this.rank && this.gear.includes(TEST_GEAR[x]))); }

  /** Последний день цикла: проверка в начале, те же движения из плана убираем. */
  #withTests(items) {
    const tests = this.lifts.map(lift => [this.names.of(LIFTS[lift]), 1, 'максимум', 0, lift, -1, '', 180, '', 0, 'Только чистые повторы. Остановись, когда следующий выйдет криво.', 'max_reps']);
    const tested = new Set(this.lifts.map(x => this.names.of(LIFTS[x])));
    const rest = REST[this.goal][this.rank];
    return [...tests, ...items.filter(x => !tested.has(x[0])).slice(0, 3).map(x => [...x.slice(0, 7), x[12] ? 0 : Math.max(x[7], rest), '', ...x.slice(9)])]; // без пар: в этот день не спешим
  }

  build() {
    const { goal, gear, rank, data } = this, split = splitOf(goal, rank, this.two);
    const weeks = PHASES.map((phase, week) => [phase, split.map((day, i) => {
      const last = week === WEEKS - 1 && i === split.length - 1;
      if (goal === 'endurance' && last) { // проверка выносливости: тот же круг, что в первый день
        const [first] = split[0][1].split(' ');
        return ['Проверка', [...this.#withTests([]), this.complex(first, week, true)]];
      }
      return this.day(last ? ['Проверка', day[1]] : day, week, last);
    })]);
    const items = weeks.flatMap(([, days]) => days.flatMap(([, list]) => list)), used = GEAR.filter(x => this.used.has(x)), idle = gear.filter(x => !this.used.has(x));
    const maxes = [...new Set(items.filter(x => x[11] === 'reps_pct').map(x => x[4]))];
    return {
      title: `${GOAL_NAMES[goal]}: ${used.length ? gearText(used) : 'без снарядов'}`, used, idle, weeks,
      minutes: minutes(weeks), maxes: Object.keys(LIFTS).filter(x => maxes.includes(x)), vol: this.#volume(),
      cards: [
        used.length && ['Зачем каждый снаряд', used.map(x => `• ${upper(GEAR_NAMES[x])}. ${upper(data.roles[x][goal])}.`).join('\n')],
        idle.length && ['Что осталось в стороне', idle.map(x => `• ${upper(GEAR_NAMES[x])}. ${upper(data.idle[x])}.`).join('\n')],
        this.two && ['Хватит ли двух дней', TWO_TEXT[goal][rank]],
        ['Как прибавлять', PROGRESS[goal]],
        !gear.length && goal !== 'endurance' && ['Без турника мало тяг', 'Спине дома труднее всего найти нагрузку. Турник или одна резинка заметно расширят программу.'],
      ].filter(Boolean),
      src: [...this.two ? TWO_SOURCES[goal] : [], ...[...data.goalSources[goal], ...used.map(x => data.gearSources[x]).filter(Boolean)].map(x => data.sources[x])],
    };
  }

  #volume() {
    const list = Object.entries(MUSCLES).map(([key, name]) => [name, Math.round((this.volume.get(key) ?? 0) * 2) / 2, 0]).filter(x => x[1]);
    if (this.goal === 'endurance') list.push(['Комплексы', Math.round(this.complexes / WEEKS * 2) / 2, 1]);
    return list;
  }
}

const MUSCLES = { chest: 'Грудь', back: 'Спина', quad: 'Квадрицепс', ham: 'Бицепс бедра', glute: 'Ягодицы', sdelt: 'Боковая дельта', rdelt: 'Задняя дельта', fdelt: 'Передняя дельта',
  bi: 'Бицепс', tri: 'Трицепс', calf: 'Икры', abs: 'Пресс', low: 'Поясница' };
const upper = text => text[0].toUpperCase() + text.slice(1);

/** Сколько длится день: подход около 40 секунд плюс отдых, комплекс по своему времени, сверху 7 минут разминки. */
function minutes(weeks) {
  const days = weeks.slice(0, WEEKS - 1).flatMap(([, list]) => list.map(([, items]) => 7 + items.reduce((sum, x) => sum + (x[12]?.[3] ?? x[1] * (40 + x[7]) / 60), 0)));
  const round = x => Math.round(x / 5) * 5;
  return [round(Math.min(...days)), round(Math.max(...days))];
}

const ABOUT = {
  relief: ['Три тренировки всего тела. Упражнения идут парами, в конце короткий комплекс.', 'Верх и низ по два раза в неделю. Упражнения парами, в конце дня ног короткий комплекс.', 'Верх и низ по два раза в неделю, больше подходов и меньше запаса.'],
  strength: ['Три разные тренировки всего тела. Учим движения и понемногу усложняем.', 'Три тренировки всего тела с долгим отдыхом. Каждое движение два раза в неделю.', 'Верх и низ по два раза в неделю: тяжёлый день и день с большим числом подходов.'],
  endurance: ['Круги, интервалы и один спокойный день с силовой и ходьбой.', 'Круги, интервалы, силовая на много повторов и работа по минутам.', 'Лесенка, короткие интервалы, силовая и долгая работа без остановок.'],
};
const ABOUT_TWO = {
  relief: 'Две тренировки всего тела. Упражнения идут парами, в конце короткий комплекс на дыхание.',
  strength: 'Две тренировки всего тела: каждое движение встречается дважды в неделю.',
  endurance: 'В каждой тренировке сначала работа на дыхание, потом силовые упражнения парами.',
};
const WALK = ' В остальные дни больше ходи пешком: это помогает и сердцу, и восстановлению.';
const TWO_TEXT = {
  relief: ['Да. В первый год мышцы отзываются и на две тренировки в неделю.', 'Да, но за тренировку нужно сделать больше, поэтому упражнения идут парами и отдыха мало.', 'Чтобы сохранить мышцы, да. Расти они будут медленно.'].map(x => x + WALK),
  strength: ['Да. В первый год сила растёт и от двух тренировок: ты учишься движениям, а мышцы успевают отдохнуть.', 'Да, но тренировки длиннее: все главные движения нужно сделать дважды.', 'Чтобы удержать силу, да. Новые рекорды чаще приходят на трёх-четырёх днях.'],
  endurance: ['Да. Интервалы два раза в неделю за два месяца подняли выносливость почти так же, как три раза.', 'Да, но обе тренировки плотные: сначала дыхание, потом сила.', 'Чтобы держать форму, да. Для заметного роста добавь ещё хотя бы одну долгую спокойную тренировку.'].map(x => x + WALK),
};
const TWO_SOURCES = {
  relief: [['Айверсен, 2021: сколько нужно, когда мало времени', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8449772']],
  strength: [['Пелланд: объём и частота, 67 исследований', 'https://sportrxiv.org/index.php/server/preprint/view/460']],
  endurance: [['Ставрину, 2018: интервалы 2 и 3 раза в неделю', 'https://pubmed.ncbi.nlm.nih.gov/29396978/']],
};
const AFTER = {
  relief: 'Сравни повторы с первой неделей и фото с начала цикла. Повтори цикл с новыми максимумами или возьми четыре недели силы, а потом вернись.',
  strength: 'Повтори цикл: повторы посчитаю от новых максимумов. Через 2–3 цикла смени цель или добавь снаряд: телу нужен новый вес.',
  endurance: 'Сравни контрольный круг с первым днём. Стало быстрее: повтори цикл или перейди на уровень выше. Четыре недели силы между циклами тоже помогут.',
};
const PROGRESS = {
  relief: 'Прибавляй по повтору за тренировку. Дошёл до верха: вес больше или движение труднее. Рельеф открывает питание: дефицит не больше 500 ккал в день, а силовые берегут мышцы.',
  strength: 'Сначала растут повторы, потом вес или сложность движения. Силе нужен тяжёлый подход, поэтому не гонись за сотнями повторов: лучше усложни.',
  endurance: 'Первые три недели растёт время или число кругов, а темп остаётся ровным. В конце повторяешь круг первого дня и сравниваешь.',
};

// ---------- Направление «Дома» ----------
/** Подходит ли разбор тренера к программе: «strength:bar», «relief:*», «endurance:kettle:3», где 3 это только продвинутый уровень. */
function belongs(when, p) {
  return when.split('|').some(rule => {
    const [goal, gear, rank] = rule.split(':');
    return goal === p.focus && (!rank || LEVELS[rank - 1] === p.level) && (gear === '*' || (gear === 'none' ? !p.used.length : p.used.includes(gear)));
  });
}

/** Программа, недели которой считаются, только когда к ней обратились: всего их 576, а человеку нужна одна. */
function lazyProgram(data, names, goal, level, gear, two) {
  const rank = LEVELS.indexOf(level), dpw = splitOf(goal, rank, two).length;
  const program = {
    key: homeKey(goal, level, gear, two), level, focus: goal, goal: GOAL_TEXTS[goal], gear, dpw, k: [0, 0.04, 0.03][rank], weekCount: WEEKS,
    about: two ? ABOUT_TWO[goal] : ABOUT[goal][rank], after: AFTER[goal], schedule: SCHEDULE[dpw], kind: '', coach: '', own: 1, traits: [], lower: 0,
  };
  Object.defineProperty(program, 'shelf', { value: data }); // отсюда замены: что ещё подходит к этим снарядам
  let built;
  for (const key of ['title', 'used', 'idle', 'weeks', 'minutes', 'maxes', 'vol', 'cards', 'src']) {
    Object.defineProperty(program, key, { enumerable: true, get: () => (built ??= new Builder(data, names, goal, level, gear, two).build())[key] });
  }
  return program;
}

// ---------- Замены ----------
const WITHOUT = rule => rule.split('|').map(part => part.split('&').filter(x => x[0] !== '!').join('&')).join('|'); // «гантелей нет» значит «и так можно»

/** Есть ли у человека снаряд для домашнего упражнения. */
export const homeFits = ({ shelf, gear }, name) => Object.values(shelf.pool).flat(2).map(parse).some(x => x.name === name && has(WITHOUT(x.rule), gear));

/** Чем заменить домашнее упражнение: то же место в дне, те же снаряды, свой уровень или проще. [{name, about}] */
export function homePeers({ shelf, gear, level, focus }, name) {
  const rank = LEVELS.indexOf(level), patterns = Object.values(shelf.pool).filter(x => x.flat().some(entry => parse(entry).name === name)), found = new Map();
  for (let r = rank; r >= 0; r--) for (const entry of patterns.flatMap(x => x[r])) {
    const { rule, name: other } = parse(entry), bare = WITHOUT(rule);
    if (other === name || found.has(other) || !has(bare, gear) || (focus === 'endurance' && shelf.moves[other].light)) continue;
    const need = uses(bare, gear);
    found.set(other, { name: other, about: `${r < rank ? 'Движение проще. ' : ''}${need.length ? `Что нужно: ${gearText(need)}` : 'Снаряды не нужны'}` });
  }
  return [...found.values()];
}

/** То же место в домашнем дне, но другое упражнение: повторы зависят от того, чем оно нагружает. */
export function homeItem({ shelf, level, focus }, item, name) {
  const move = shelf.moves[name], rank = LEVELS.indexOf(level), old = shelf.moves[item.name];
  if (!move || !old) return item;
  const same = move.kind === old.kind && !item.pct, count = same ? item.reps.replace(old.unit, '') : REPS[focus][move.kind][rank];
  const rir = item.rir ?? 2; // у подтягиваний и отжиманий запас задан долей от максимума, это примерно два повтора
  return { ...item, name, swapped: item.name, reps: count + move.unit, pct: 0, base: '', kind: '', rir, tip: move.tip, harder: move.up, loaded: move.kind === 'load' || move.kind === 'bal' };
}

/** Направление «Дома» в том же виде, что бодибилдинг, пауэрлифтинг и кроссфит. */
export function buildHome(data) {
  const ex = [], index = new Map();
  const names = { of(name) { if (!index.has(name)) { index.set(name, ex.length); ex.push([name, 0, data.moves[name]?.tip ?? '']); } return index.get(name); } };
  const programs = [false, true].flatMap(two => HOME_GOALS.flatMap(goal => LEVELS.flatMap(level => GEAR_SETS.map(gear => lazyProgram(data, names, goal, level, gear, two)))));
  // У тренера в списке только программы с одним снарядом, иначе их были бы десятки
  const simple = programs.filter(p => p.gear.length < 2 && p.dpw > 2);
  const coaches = data.coaches.map(coach => ({ ...coach, get progs() { return simple.filter(p => belongs(coach.when, p)).map(p => p.key); } }));
  return { ...data, programs, ex, tech: [], coaches, authors: p => coaches.filter(c => belongs(c.when, p)) };
}
