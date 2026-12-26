// Позы упражнений для figure.js. У каждого вида: poses (фазы), caps (подписи фаз), gear (снаряды), box [x, y, ширина, высота].
import { WARMUP } from './poses-warmup.js';

const STAND = { hip: [0, 93], foot: [0, 8] };
const TALL = [-70, -6, 140, 200], OVER = [-70, -6, 140, 232], LIE = [-95, -6, 180, 166];
const REAR = { e: [-9, -20], h: [-7, 4] };      // гриф на спине
const RACK = { e: [25, -9], h: [11, 5] };       // гриф на груди
const cos = a => Math.cos(a * Math.PI / 180), sin = a => Math.sin(a * Math.PI / 180);
/** Щиколотка, если носок стоит в точке ball, а стопа повёрнута на toe. */
const onToes = ([x, y], toe) => [x - 17 * cos(toe) - 8 * sin(toe), y - 17 * sin(toe) + 8 * cos(toe)];
/** Тело прямой линией от стоп: лицом вниз (prone) и лицом вверх (supine). */
const prone = (foot, a, more) => ({ foot, hip: [foot[0] + 84 * cos(a), foot[1] + 84 * sin(a)], lean: 90 - a, toe: -72, ...more });
const supine = (foot, a, more) => ({ foot, hip: [foot[0] - 84 * cos(a), foot[1] + 84 * sin(a)], lean: a - 90, toe: 60, ...more });

// ---------- Снаряды ----------
const inHand = (r = 22.5) => (j, g) => ({ back: g.plate(j.hand, r), front: g.hub(j.hand) });
const nape = j => [j.at[0] - 9 * cos(j.chest) + 5 * sin(j.chest), j.at[1] + 9 * sin(j.chest) + 5 * cos(j.chest)];
const onNape = (j, g) => ({ back: g.plate(nape(j)), front: g.hub(nape(j)) });
const bells = angle => (j, g) => ({ mid: g.bell(j.hand2, angle), front: g.bell(j.hand, angle) });
const ends = (j, g) => ({ mid: g.end(j.hand2), front: g.end(j.hand) });
const bench = (g, x = -62, w = 104, y = 41) => g.pad([x, y], [x + w, y]) + g.line([[x + 12, y - 4], [x + 12, 0]], 4) + g.line([[x + w - 12, y - 4], [x + w - 12, 0]], 4);
const incline = g => g.pad([4, 41], [34, 41]) + g.pad([4, 45], [-44, 73]) + g.line([[20, 37], [20, 0]], 4) + g.line([[-26, 58], [-26, 0]], 4) + g.line([[-40, 1], [34, 1]], 3);
const chair = (g, back = 100) => g.pad([-14, 41], [22, 41]) + g.pad([-14, 48], [-20, back]) + g.line([[4, 37], [4, 0]], 4) + g.line([[-16, 1], [22, 1]], 3);
const both = (...parts) => (j, g) => { const all = parts.map(part => part(j, g)), sum = key => all.map(x => x[key] ?? '').join(''); return { back: sum('back'), mid: sum('mid'), front: sum('front') }; };
const behind = make => (j, g) => ({ back: make(g, j) });
const box = (x, w, h) => behind(g => g.rect(x, 0, w, h, 'wood'));
const cableFrom = (point, more) => (j, g) => ({ back: g.post(point[0] + (point[0] > 0 ? 5 : -5), 205) + (more?.(g, j) ?? ''), front: g.cable(j.hand, point) + g.dot(point, 4) });
const pullBar = y => behind(g => g.line([[-70, y], [70, y]], 3.4));
const rings = (top, mark = 'hand') => (j, g) => ({ mid: g.cable(j.hand2, [j.hand2[0], top]), front: g.cable([j[mark][0], j[mark][1] + 7], [j[mark][0], top]) + `<circle class="ring wood-l" cx="${j.hand[0]}" cy="${-j.hand[1]}" r="8"/>` });

// ---------- Семейства ----------
const squat = (hold, { gear = onNape, deep = {}, up = {}, box: view = TALL, caps = ['Стойка', 'Нижняя точка'] } = {}) => ({
  box: view, caps, gear, poses: [{ hip: [-1, 92], lean: 4, foot: [0, 8], ...hold, ...up }, { hip: [-22, 44], lean: 38, head: -14, foot: [0, 8], ...hold, ...deep }],
});
const press = (top, bottom, gear, caps = ['Верх', 'Гриф на груди']) => ({ box: LIE, caps, gear, poses: [top, bottom].map(hand => ({ hip: [22, 54], lean: -90, head: 6, foot: [58, 8], hand })) });
const hinge = (down, gear, caps = ['Стойка', 'Растяжение'], up = {}) => ({ box: [-70, -6, 158, 200], caps, gear, poses: [{ hip: [-3, 92], foot: [-3, 8], arm: [3, 3], ...up }, { hip: [-31, 85], lean: 72, head: -14, foot: [-3, 8], hand: [6, 46], ...down }] });
const PULL = { hip: [-33, 58], lean: 54, head: -20, foot: [-7, 8], hand: [2, 24] };
const LOCK = { hip: [-6, 93], lean: 0, foot: [-7, 8], hand: [2, 84] };
const pull = (start, end, gear = inHand(), caps = ['Старт', 'Вверху']) => ({ box: TALL, caps, gear, poses: [{ ...PULL, ...start }, { ...LOCK, ...end }] });
const curl = (body, up, gear, view = TALL) => ({ box: view, caps: ['Руки выпрямлены', 'Верхняя точка'], gear, poses: up.map(arm => ({ ...STAND, ...body, arm })) });
const front = (body, a, b, gear, caps, view = [-90, -6, 180, 200]) => ({ box: view, caps, gear, poses: [a, b].map(arms => ({ front: 'front', hip: [0, 93], foot: [13, 8], knee: [12, 51], ...body, ...arms })) });
const SEAT = { hip: [0, 52], foot: [16, 8], knee: [16, 47] }; // сидя, вид спереди
const LUNGE = { hip: [0, 52], lean: 12, foot: [26, 8], foot2: [-42, 21], toe2: -58 };
const walk = (hold, gear, view = TALL) => ({
  box: view, caps: ['Шаг', 'Другая нога'], hold: 0, speed: 700, gear,
  poses: [{ hip: [0, 91], lean: 3, ...hold, foot: [20, 9], toe: 12, foot2: [-24, 14], toe2: -28 }, { hip: [0, 91], lean: 3, ...hold, foot: [-24, 14], toe: -28, foot2: [20, 9], toe2: 12 }],
});
const FLOOR = { ...PULL, hip: [-31, 50], lean: 44 };          // старт рывка и взятия
const TOES = { hip: [2, 98], lean: -6, foot: onToes([17, 0], -35), toe: -35 }; // полное выпрямление
const kneel = { leg: [0, 88], ankle: 60 };

/** Удержание: только первая поза. */
const first = view => ({ ...view, poses: view.poses.slice(0, 1) });

export const VIEWS = {
  ...WARMUP,
  // ---------- Присед ----------
  squat: squat({ grip: REAR }),
  squat_box: squat({ grip: REAR }, { gear: both(box(-62, 38, 36), onNape), deep: { hip: [-34, 49], lean: 42 }, caps: ['Стойка', 'Сел на ящик'] }),
  squat_front: squat({ grip: RACK }, { gear: (j, g) => plateAt(j, g, rackAt(j)), deep: { hip: [-14, 42], lean: 16, head: -4 }, up: { lean: 0 } }),
  squat_goblet: squat({ grip: { e: [9, -24], h: [18, -4] } }, { gear: (j, g) => ({ front: g.bell([j.hand[0] + 2, j.hand[1] - 4], 0, 1.2) }), deep: { hip: [-15, 41], lean: 20, head: -6 }, up: { lean: 0 } }),
  squat_air: squat({}, { gear: null, up: { arm: [4, 6] }, deep: { arm: [86, 6] } }),
  squat_bag: squat({ grip: { e: [16, -20], h: [27, -8] } }, { gear: (j, g) => ({ mid: g.sack([j.at[0] + 20 * cos(j.chest), j.at[1] - 12 - 10 * sin(j.chest)], 8) }), deep: { hip: [-17, 43], lean: 26 }, up: { lean: -3 } }),
  hack: {
    box: [-89, -4, 154, 175], caps: ['Верх', 'Нижняя точка'],
    poses: [{ hip: [-19, 88], lean: -30, foot: [22, 18], toe: 25, grip: { e: [6, -20], h: [14, 4] } }, { hip: [5, 47], lean: -30, foot: [22, 18], toe: 25, grip: { e: [6, -20], h: [14, 4] } }],
    gear: (j, g) => ({ back: g.line([[16, 0], [-70, 150]], 4) + g.line([[10, 2], [46, 18]], 5) + g.pad([j.hip[0] - 15, j.hip[1] - 14], [j.shoulder[0] - 16, j.shoulder[1] + 8]) + g.plate([j.shoulder[0] - 24, j.shoulder[1] - 2], 18) }),
  },
  leg_press: {
    box: [-100, -6, 185, 142], caps: ['Ноги почти прямые', 'Нижняя точка'],
    poses: [[36, 90], [14, 68]].map(foot => ({ hip: [-20, 32], lean: -52, foot, toe: 135, hand: [-12, 24] })),
    gear: (j, g) => legPress(j, g),
  },
  calf_press: {
    box: [-100, -6, 185, 142], caps: ['Растяжение', 'Носки вытянуты'],
    poses: [118, 158].map((toe, i) => ({ hip: [-20, 32], lean: -52, foot: i ? [37, 89] : [36, 90], toe, hand: [-12, 24] })),
    gear: (j, g) => legPress({ ...j, foot: [j.foot[0] + (j.toe - 118) * 0.09, j.foot[1] + (j.toe - 118) * 0.09] }, g),
  },
  leg_ext: {
    box: [-65, -6, 170, 154], caps: ['Начало', 'Ноги прямые'],
    poses: [{ hip: [-10, 55], lean: -12, leg: [88, 96], ankle: 5, hand: [0, 50] }, { hip: [-10, 55], lean: -12, leg: [88, 6], ankle: 5, hand: [0, 50] }],
    gear: (j, g) => ({ back: seat(g) + g.line([[33, 46], [j.foot[0], j.foot[1]]], 3.5), front: g.dot([j.foot[0] + 6 * -cos(j.toe + 90) , j.foot[1] - 6 * sin(j.toe + 90) + 12 * sin(j.toe + 90)], 5, 'roll') }),
  },
  leg_curl_seated: {
    box: [-65, -6, 170, 156], caps: ['Ноги прямые', 'Согнуты'],
    poses: [{ hip: [-10, 55], lean: 6, leg: [88, 8], ankle: 0, hand: [14, 66] }, { hip: [-10, 55], lean: 6, leg: [88, 108], ankle: 0, hand: [14, 66] }],
    gear: (j, g) => ({ back: seat(g) + g.line([[33, 46], j.foot], 3.5) + g.dot([j.foot[0] - 9 * sin(j.toe - 90 + 90) * 0 + 8 * cos(j.toe + 180), j.foot[1] + 8 * sin(j.toe + 180)], 5, 'roll'), front: g.pad([18, 66], [28, 66], 6) }),
  },
  leg_curl_lying: {
    box: [-105, -4, 195, 130], caps: ['Ноги прямые', 'Согнуты'],
    poses: [6, 112].map(flex => ({ hip: [-4, 58], lean: 90, head: -10, leg: [-90, flex], ankle: 0, hand: [58, 32] })),
    gear: (j, g) => ({ back: bench(g, -46, 112, 45) + g.line([[-46, 52], j.foot], 3.5), front: g.dot([j.foot[0] - 7 * cos(j.toe), j.foot[1] - 7 * sin(j.toe)], 5, 'roll') }),
  },
  leg_curl_standing: {
    box: TALL, caps: ['Нога прямая', 'Согнута'],
    poses: [4, 105].map(flex => ({ hip: [-4, 92], lean: 12, leg: [0, flex], ankle: 0, foot2: [0, 8], toe2: 0, hand: [34, 108] })),
    gear: (j, g) => ({ back: g.post(38, 130) + g.pad([16, 98], [16, 62]), front: g.dot([j.foot[0] - 8 * cos(j.toe), j.foot[1] - 8 * sin(j.toe)], 5, 'roll') }),
  },
  sissy: {
    box: TALL, caps: ['Стойка', 'Растяжение бёдер'],
    poses: [{ hip: [0, 93], foot: [0, 8], hand: [34, 104] }, { hip: [6, 50], lean: -38, foot: onToes([17, 0], -45), toe: -45, hand: [34, 98] }],
    gear: behind(g => g.post(38, 150)),
  },
  bulgarian: {
    box: [-85, -4, 150, 186], caps: ['Верх', 'Нижняя точка'], gear: both(behind(g => bench(g, -76, 44, 40)), bells(90)),
    poses: [{ hip: [-6, 86], lean: 8, foot: [8, 8], foot2: [-54, 50], toe2: -170, arm: [2, 3] }, { hip: [-12, 50], lean: 22, foot: [8, 8], foot2: [-54, 50], toe2: -170, arm: [2, 3] }],
  },
  bulgarian_smith: {
    box: [-85, -4, 150, 186], caps: ['Верх', 'Нижняя точка'], gear: both(behind((g, j) => bench(g, -76, 44, 40) + g.line([[nape(j)[0], 0], [nape(j)[0], 178]], 3)), onNape),
    poses: [{ hip: [-4, 86], lean: 2, foot: [16, 8], foot2: [-54, 50], toe2: -170, grip: REAR }, { hip: [-3, 50], lean: 4, foot: [16, 8], foot2: [-54, 50], toe2: -170, grip: REAR }],
  },
  lunge_back: { box: TALL, caps: ['Стойка', 'Шаг назад'], gear: bells(90), poses: [{ ...STAND, foot: [26, 8], hip: [24, 93], foot2: [26, 8], arm: [2, 3] }, { ...LUNGE, arm: [2, 3] }] },
  lunge_walk: { box: TALL, caps: ['Одна нога', 'Подъём и шаг', 'Другая нога'], gear: bells(90), poses: [{ ...LUNGE, arm: [2, 3] }, { hip: [0, 90], lean: 4, foot: [2, 8], foot2: [6, 26], toe2: -20, arm: [2, 3] }, { ...LUNGE, foot: LUNGE.foot2, toe: LUNGE.toe2, foot2: LUNGE.foot, toe2: 0, arm: [2, 3] }] },
  lunge_bag: { box: TALL, caps: ['Стойка', 'Выпад'], gear: (j, g) => ({ mid: g.sack([j.shoulder[0] - 4, j.shoulder[1] + 9], 80) }), poses: [{ ...STAND, foot: [26, 8], hip: [24, 93], foot2: [26, 8], grip: { e: [18, 2], h: [8, 16] } }, { ...LUNGE, grip: { e: [18, 2], h: [8, 16] } }] },
  step_up: {
    box: [-65, -4, 140, 231], caps: ['Стопа на опоре', 'Встал'], gear: both(box(8, 50, 40), bells(90)),
    poses: [{ hip: [-10, 90], lean: 14, foot: [22, 48], foot2: [-14, 8], toe2: 0, arm: [2, 3] }, { hip: [22, 132], lean: 0, foot: [22, 48], foot2: [28, 48], toe2: 0, arm: [2, 3] }],
  },

  // ---------- Тяга с пола и наклоны ----------
  deadlift: pull({}, {}),
  deadlift_deficit: pull({ hip: [-33, 60], foot: [-7, 13], lean: 60 }, { hip: [-6, 98], foot: [-7, 13], hand: [2, 89] }, both(box(-26, 44, 5), inHand())),
  deadlift_blocks: pull({ hip: [-26, 76], lean: 44, hand: [3, 49] }, {}, both(box(-14, 34, 25), inHand()), ['Старт с плинтов', 'Вверху']),
  deadlift_knee: pull({}, { hip: [-30, 74], lean: 50, head: -18, hand: [3, 50] }, inHand(), ['Старт', 'Остановка у колена']),
  deadlift_snatch: pull({ hip: [-33, 48], lean: 56 }, { hip: [-28, 76], lean: 50, head: -16, hand: [3, 54] }, inHand(), ['Старт широким хватом', 'Пауза у колена']),
  rdl: hinge({}, inHand()),
  rdl_bells: hinge({ hand: [5, 48] }, ends),
  stiff: hinge({ hip: [-22, 93], lean: 84, foot: [-3, 13], hand: [12, 41] }, both(box(-22, 44, 5), inHand()), ['Стойка', 'Растяжение'], { hip: [-3, 97], foot: [-3, 13] }),
  good_morning: hinge({ hand: undefined, grip: REAR, lean: 70 }, onNape, ['Стойка', 'Наклон'], { arm: undefined, grip: REAR }),
  hyper: {
    box: [-85, -4, 180, 170], caps: ['Наклон', 'Тело прямое'],
    poses: [{ hip: [0, 82], lean: 128, foot: [-54, 24], toe: 45, grip: { e: [16, -16], h: [12, 2] } }, { hip: [0, 82], lean: 44, foot: [-54, 24], toe: 45, grip: { e: [16, -16], h: [12, 2] } }],
    gear: behind(g => g.pad([-20, 48], [2, 68], 9) + g.line([[-10, 54], [6, 0]], 4) + g.line([[-66, 2], [30, 2]], 4) + g.line([[-52, 2], [-36, 10]], 5) + g.dot([-61, 32], 5, 'roll')),
  },
  hyper_reverse: {
    box: [-120, -15, 215, 159], caps: ['Ноги внизу', 'Ноги на линии корпуса'],
    poses: [[2, 8], [-86, 4]].map(leg => ({ hip: [-4, 92], lean: 90, head: -8, leg, ankle: 40, hand: [54, 66] })),
    gear: behind(g => g.pad([4, 78], [62, 78], 8) + g.line([[12, 74], [12, 0]], 4) + g.line([[52, 74], [52, 0]], 4) + g.line([[2, 2], [62, 2]], 4)),
  },
  hip_thrust: {
    box: [-85, -4, 165, 100], caps: ['Таз внизу', 'Таз вверху'],
    poses: [{ hip: [8, 26], lean: -62, head: 24, foot: [50, 8], hand: [16, 40] }, { hip: [14, 53], lean: -88, head: 34, foot: [50, 8], hand: [18, 66] }],
    gear: (j, g) => ({ back: bench(g, -76, 42, 38) + g.plate([j.hip[0] + 4, j.hip[1] + 14]), front: g.hub([j.hip[0] + 4, j.hip[1] + 14]) }),
  },
  bridge: { box: [-85, -12, 165, 88], caps: ['Лёжа', 'Таз вверху'], poses: [{ hip: [8, 13], lean: -90, foot: [44, 8], arm: [80, 2] }, { hip: [8, 40], lean: -124, head: 34, foot: [44, 8], arm: [84, 2] }] },
  bridge_one: { box: [-85, -12, 185, 123], caps: ['Лёжа', 'Таз вверху'], poses: [{ hip: [8, 13], lean: -90, foot: [44, 8], leg2: [128, 0], arm: [80, 2] }, { hip: [8, 40], lean: -124, head: 34, foot: [44, 8], leg2: [124, 0], arm: [84, 2] }].map(p => ({ ...p, ankle2: 0, toe: 0 })) },
  kickback: {
    box: [-85, -6, 150, 192], caps: ['Начало', 'Нога отведена'],
    poses: [[12, 10], [-38, 6]].map(leg => ({ hip: [-6, 92], lean: 24, leg, ankle: 0, foot2: [-2, 8], toe2: 0, hand: [44, 116] })),
    gear: (j, g) => ({ back: g.post(50, 178), front: g.cable(j.foot, [50, 14]) + g.dot([50, 14], 4) }),
  },
  swing: { box: [-80, -4, 160, 192], caps: ['Замах', 'Таз вперёд'], hold: 120, speed: 700, poses: [{ hip: [-32, 78], lean: 60, head: -20, foot: [-2, 8], hand: [-17, 63] }, { hip: [0, 93], lean: -2, foot: [-2, 8], arm: [84, 4] }], gear: (j, g) => ({ mid: g.kettle([j.hand[0], j.hand[1] - 3]) }) },

  // ---------- Жим лёжа ----------
  bench: press([-24, 111], [-13, 74], both(behind(g => bench(g)), inHand())),
  bench_close: press([-24, 111], [-6, 74], both(behind(g => bench(g)), inHand())),
  bench_stop: press([-24, 111], [-14, 78], both(behind(g => bench(g)), inHand()), ['Верх', 'Стоп в 2–3 см от груди']),
  bench_board: press([-24, 111], [-14, 81], both(behind(g => bench(g)), (j, g) => ({ mid: g.rect(-22, 69, 18, 7, 'wood') }), inHand()), ['Верх', 'Гриф на бруске']),
  bench_pins: { ...press([-14, 79], [-24, 111], both(behind(g => bench(g) + g.post(-46, 140) + g.line([[-46, 75], [16, 75]], 4)), inHand()), ['Гриф на упорах', 'Верх']) },
  bench_hold: { ...first(press([-24, 111], [-24, 111], both(behind(g => bench(g) + g.post(-46, 140) + g.line([[-46, 100], [10, 100]], 4)), inHand()))), caps: ['Удержание на прямых руках'] },
  bench_incline: { box: LIE, caps: ['Верх', 'Гриф у верха груди'], gear: both(behind(incline), inHand()), poses: [[-20, 131], [-8, 95]].map(hand => ({ hip: [16, 54], lean: -60, head: 6, foot: [54, 8], hand })) },
  bells_flat: press([-24, 111], [-18, 72], both(behind(g => bench(g)), ends), ['Верх', 'Растяжение груди']),
  bells_incline: { box: LIE, caps: ['Верх', 'Растяжение груди'], gear: both(behind(incline), ends), poses: [[-20, 131], [-14, 91]].map(hand => ({ hip: [16, 54], lean: -60, head: 6, foot: [54, 8], hand })) },
  bench_floor: { box: [-95, -7, 180, 118], caps: ['Верх', 'Локти на полу'], gear: inHand(), poses: [[-32, 69], [-25, 33]].map(hand => ({ hip: [14, 13], lean: -90, head: 4, foot: [50, 8], hand })) },
  press_machine: {
    box: [-60, -4, 150, 160], caps: ['Начало', 'Руки выпрямлены'], poses: [[22, 90], [51, 93]].map(hand => ({ hip: [0, 54], lean: -6, foot: [40, 8], hand })),
    gear: (j, g) => ({ back: chair(g, 118) + g.line([[-26, 130], [-26, 0]], 4) + g.line([[-26, 128], [j.hand[0] + 8, 122], j.hand], 4) }),
  },
  fly_machine: front({ ...SEAT }, { elbow: [44, 97], hand: [68, 104] }, { elbow: [27, 93], hand: [6, 100] }, (j, g) => ({ back: g.pad([0, 48], [0, 118], 34) + g.line([[-60, 150], [60, 150]], 5), front: [j.right, j.left].map(x => g.line([[x.hand[0], x.hand[1] + 14], [x.hand[0], x.hand[1] - 12]], 5, 'pad') + g.line([[x.hand[0], x.hand[1] + 14], [x.hand[0] * 0.8, 150]], 3)).join('') }), ['Руки в стороны', 'Сведение'], [-90, -4, 180, 165]),
  crossover: front({}, { elbow: [46, 144], hand: [70, 154] }, { elbow: [31, 114], hand: [6, 100] }, (j, g) => ({ back: g.post(-88, 205) + g.post(88, 205), front: g.cable(j.right.hand, [86, 190]) + g.cable(j.left.hand, [-86, 190]) }), ['Руки в стороны', 'Сведение перед собой'], [-95, -4, 190, 215]),
  fly_incline: front({ hip: [0, 46], spine: 26, foot: [26, 8], knee: [22, 48] }, { elbow: [26, 92], hand: [8, 116] }, { elbow: [46, 70], hand: [68, 82] }, (j, g) => ({ back: g.pad([0, 40], [0, 84], 30) + g.line([[-14, 0], [14, 0]], 5) + g.line([[0, 40], [0, 0]], 5), front: g.end(j.right.hand) + g.end(j.left.hand) }), ['Верх', 'Растяжение груди'], [-90, -4, 180, 140]),
  pushup: { box: [-115, -6, 210, 95], caps: ['Верх', 'Грудь у пола'], poses: [prone([-88, 17], 18, { hand: [38, 4] }), prone([-88, 17], 1.5, { hand: [38, 4] })] },
  pushup_bench: { box: [-115, -7, 194, 142], caps: ['Верх', 'Грудь у опоры'], gear: box(24, 36, 42), poses: [prone([-86, 17], 38, { hand: [30, 46] }), prone([-86, 17], 23, { hand: [30, 46] })] },
  dips: {
    box: [-88, -6, 158, 218], caps: ['Верх', 'Плечо на уровне локтя'], gear: behind(g => g.line([[-40, 102], [40, 102]], 4) + g.post(-34, 102) + g.post(34, 102)),
    poses: [{ hip: [-4, 117], lean: 6, leg: [-5, 70], ankle: 40, hand: [2, 107] }, { hip: [-22, 88], lean: 30, leg: [-5, 80], ankle: 40, hand: [2, 107] }],
  },

  // ---------- Жим над головой, плечи ----------
  ohp: { box: OVER, caps: ['Старт у ключиц', 'Верх'], gear: inHand(), poses: [{ hip: [2, 93], lean: -4, foot: [0, 8], hand: [13, 144] }, { ...STAND, lean: 1, hand: [2, 195] }] },
  push_press: { box: OVER, caps: ['Подсед', 'Верх'], gear: inHand(), speed: 700, poses: [{ hip: [-1, 83], lean: 0, foot: [0, 8], grip: { e: [16, -20], h: [13, 5] } }, { ...STAND, hand: [2, 195] }] },
  jerk: { box: OVER, caps: ['Подсед', 'Уход в ножницы', 'Стойка'], gear: inHand(), speed: 800, poses: [{ hip: [-1, 83], foot: [0, 8], foot2: [2, 8], grip: { e: [16, -20], h: [13, 5] } }, { hip: [-2, 76], foot: [30, 8], foot2: [-38, 17], toe2: -48, hand: [-1, 178] }, { ...STAND, foot2: [3, 8], toe2: 0, hand: [1, 195] }] },
  press_seated: { box: [-65, -4, 135, 185], caps: ['Старт', 'Верх'], gear: both(behind(g => chair(g, 104)), ends), poses: [[12, 112], [1, 150]].map(hand => ({ hip: [0, 54], lean: -7, foot: [40, 8], hand })) },
  press_smith: { box: [-65, -4, 135, 190], caps: ['Старт', 'Верх'], gear: both(behind((g, j) => chair(g, 104) + g.line([[j.hand[0], 0], [j.hand[0], 184]], 3)), inHand(18)), poses: [[14, 112], [14, 150]].map(hand => ({ hip: [2, 54], lean: -6, foot: [42, 8], hand })) },
  lateral: front({}, { elbow: [27, 112], hand: [29, 86] }, { elbow: [46, 142], hand: [71, 140] }, (j, g) => ({ front: g.end(j.right.hand) + g.end(j.left.hand) }), ['Руки внизу', 'Руки до уровня плеч']),
  lateral_cable: front({ l: { elbow: [-31, 118], hand: [-15, 98] } }, { r: { elbow: [25, 112], hand: [8, 90] } }, { r: { elbow: [46, 142], hand: [71, 140] } }, (j, g) => ({ back: g.post(-72, 178), front: g.cable(j.right.hand, [-68, 14]) + g.dot([-68, 14], 4) }), ['Рука внизу', 'Рука до уровня плеча']),
  rear_machine: front({ ...SEAT, front: 'back' }, { elbow: [30, 98], hand: [12, 103] }, { elbow: [46, 99], hand: [71, 102] }, (j, g) => ({ back: g.pad([0, 60], [0, 112], 26) + g.line([[-50, 150], [50, 150]], 5) + [j.right, j.left].map(x => g.line([[x.hand[0], x.hand[1] + 10], [x.hand[0] * 0.7, 150]], 3)).join(''), front: g.pad([-14, 42], [14, 42], 9) }), ['Руки впереди', 'Руки в стороны'], [-90, -4, 180, 165]),
  face_pull: { box: [-60, -4, 160, 212], caps: ['Руки впереди', 'Канат у лица'], gear: cableFrom([88, 160]), poses: [{ ...STAND, lean: -3, grip: { e: [27, 5], h: [52, 12] } }, { ...STAND, lean: -4, grip: { e: [-17, 4], h: [9, 21] } }] },
  upright_row: front({}, { elbow: [28, 113], hand: [26, 87] }, { elbow: [46, 141], hand: [30, 122] }, (j, g) => ({ front: g.bar(j.right.hand[1], 78) }), ['Штанга внизу', 'Локти на уровне плеч']),
  front_raise: { box: [-60, -4, 150, 192], caps: ['Руки внизу', 'Руки перед собой'], gear: ends, poses: [{ ...STAND, arm: [6, 5] }, { ...STAND, arm: [94, 5] }] },
  shrug: front({}, { elbow: [26, 111], hand: [28, 85] }, { elbow: [26, 119], hand: [28, 93], shrug: 8 }, (j, g) => ({ front: g.end(j.right.hand) + g.end(j.left.hand) }), ['Плечи опущены', 'Плечи вверх']),
  shrug_bar: front({}, { elbow: [27, 111], hand: [29, 85] }, { elbow: [27, 119], hand: [29, 93], shrug: 8 }, (j, g) => ({ front: g.bar(j.right.hand[1], 78) }), ['Плечи опущены', 'Плечи вверх']),
  handstand: {
    box: [-65, -12, 130, 224], caps: ['Верх', 'Макушка у пола'], gear: behind(g => g.line([[26, 0], [26, 198]], 5)),
    poses: [{ hip: [4, 108], lean: 183, leg: [177, 0], ankle: 30, hand: [-4, 4] }, { hip: [8, 83], lean: 183, leg: [177, 0], ankle: 30, hand: [-10, 4] }],
  },
  handstand_walk: { box: [-65, -6, 130, 218], caps: ['Одна рука', 'Другая'], hold: 0, speed: 700, poses: [{ hip: [2, 107], lean: 180, leg: [186, 6], leg2: [172, 6], ankle: 30, hand: [-7, 4], hand2: [5, 7] }, { hip: [2, 107], lean: 180, leg: [176, 6], leg2: [184, 6], ankle: 30, hand: [5, 7], hand2: [-7, 4] }] },

  // ---------- Тяги и подтягивания ----------
  pullup: { ...front({ front: 'back' }, {}, {}, pullBar(200), ['Вис', 'Подбородок над перекладиной'], [-75, -4, 150, 236]), poses: [{ front: 'back', hip: [0, 98], elbow: [31, 172], hand: [35, 200], knee: [10, 55], foot: [9, 26] }, { front: 'back', hip: [0, 138], elbow: [42, 163], hand: [35, 200], knee: [10, 95], foot: [9, 66] }] },
  pullup_chest: { box: [-75, -6, 150, 246], caps: ['Вис', 'Грудь у перекладины'], gear: behind(g => g.dot([4, 200], 6)), speed: 800, poses: [{ hip: [0, 95], leg: [-8, 40], ankle: 40, hand: [4, 200] }, { hip: [2, 150], lean: -18, leg: [5, 35], ankle: 40, hand: [4, 200] }] },
  hang: { box: [-75, -4, 150, 225], caps: ['Вис'], gear: pullBar(200), poses: [{ front: 'back', hip: [0, 98], elbow: [27, 172], hand: [28, 200], knee: [10, 55], foot: [9, 20] }] },
  pulldown: { box: [-60, -4, 130, 219], caps: ['Руки вверху', 'Рукоять у груди'], gear: (j, g) => pulldown(j, g), poses: [{ hip: [0, 52], lean: -4, foot: [42, 8], hand: [16, 150] }, { hip: [0, 52], lean: -16, foot: [42, 8], hand: [10, 104] }] },
  pulldown_wide: { box: [-75, -4, 150, 215], caps: ['Руки вверху', 'Гриф у верха груди'], gear: (j, g) => ({ back: g.line([[-52, j.right.hand[1] + 1], [52, j.right.hand[1] + 1]], 3.4) + g.cable([0, j.right.hand[1]], [0, 211]) + g.line([[-30, 208], [30, 208]], 5) + g.pad([-26, 58], [26, 58], 8), front: g.pad([-13, 39], [13, 39], 9) }),
    poses: [{ ...SEAT, front: 'back', elbow: [37, 126], hand: [42, 153] }, { ...SEAT, front: 'back', elbow: [43, 82], hand: [40, 109] }] },
  row_bar: { box: TALL, caps: ['Руки прямые', 'Гриф у живота'], gear: inHand(), poses: [[20, 53], [0, 80]].map(hand => ({ hip: [-27, 86], lean: 62, head: -18, foot: [-4, 8], hand })) },
  row_tbar: { box: [-80, -4, 160, 160], caps: ['Руки прямые', 'Рукоять у живота'], gear: (j, g) => ({ mid: g.line([[-70, 6], [j.hand[0] + 24, 6 + (j.hand[1] - 6) * (j.hand[0] + 94) / (j.hand[0] + 70)]], 4) + g.plate([j.hand[0] + 18, 6 + (j.hand[1] - 6) * (j.hand[0] + 88) / (j.hand[0] + 70)], 17) }), poses: [[20, 52], [3, 78]].map(hand => ({ hip: [-27, 84], lean: 56, head: -14, foot: [-4, 8], hand })) },
  row_bell: { box: [-75, -4, 150, 145], caps: ['Рука прямая', 'Локоть к тазу'], gear: (j, g) => ({ back: bench(g, -50, 102), front: g.bell(j.hand, 90) }), poses: [[26, 44], [-2, 80]].map(hand => ({ hip: [-22, 85], lean: 74, head: -10, foot: [-26, 8], foot2: [-36, 52], toe2: -170, hand, hand2: [36, 47] })) },
  row_chest: { box: [-80, -6, 160, 165], caps: ['Руки прямые', 'Лопатки сведены'], gear: (j, g) => ({ back: g.pad([-4, 60], [36, 96]) + g.line([[8, 68], [14, 0]], 4) + g.line([[-30, 1], [40, 1]], 3), mid: g.end(j.hand2), front: g.end(j.hand) }), poses: [[34, 52], [14, 78]].map(hand => ({ hip: [-16, 74], lean: 48, head: -10, foot: [-34, 13], toe: -20, hand })) },
  row_cable: { box: [-60, -4, 160, 137], caps: ['Растяжение', 'Рукоять у живота'], gear: (j, g) => ({ back: g.pad([-24, 22], [22, 22]) + g.line([[-14, 18], [-14, 0]], 4) + g.line([[-20, 1], [90, 1]], 3) + g.line([[76, 8], [84, 44]], 5) + g.post(94, 90), front: g.cable(j.hand, [92, 60]) + g.dot([92, 60], 4) }), poses: [{ hip: [-4, 38], lean: 14, foot: [70, 24], toe: 78, hand: [56, 66] }, { hip: [-4, 38], lean: -4, foot: [70, 24], toe: 78, hand: [13, 58] }] },
  row_machine: { box: [-60, -4, 155, 160], caps: ['Рука впереди', 'Локоть назад'], gear: (j, g) => ({ back: g.pad([-14, 41], [22, 41]) + g.line([[4, 37], [4, 0]], 4) + g.pad([21, 78], [21, 108]) + g.line([[24, 92], [62, 92], [62, 0]], 4), front: g.line([j.hand, [62, 30]], 3.5) + g.plate([64, 34], 15) }), poses: [[56, 98], [18, 84]].map((hand, i) => ({ hip: [0, 54], lean: 3, foot: [38, 8], hand, hand2: [30, 90] })) },
  pullover: { box: [-60, -4, 160, 210], caps: ['Растяжение', 'Руки у бёдер'], gear: cableFrom([88, 188]), poses: [{ hip: [-8, 90], lean: 30, foot: [0, 8], arm: [122, 12] }, { hip: [-4, 92], lean: 12, foot: [0, 8], arm: [8, 10] }] },
  ring_row: { box: [-100, -6, 200, 172], caps: ['Руки прямые', 'Кольца у груди'], gear: rings(158), poses: [supine([72, 12], 20, { hand: [-50, 108] }), supine([72, 12], 33, { hand: [-34, 104] })] },

  // ---------- Руки ----------
  curl: curl({}, [[2, 8], [10, 138]], inHand(15)),
  curl_bells: curl({}, [[2, 6], [8, 136]], ends),
  hammer: curl({}, [[2, 6], [8, 130]], (j, g) => ({ mid: g.bell(j.hand2, forearm(j)), front: g.bell(j.hand, forearm(j)) })),
  curl_incline: curl({ hip: [6, 52], lean: -32, foot: [46, 8] }, [[0, 6], [6, 130]], both(behind(g => g.pad([-4, 41], [26, 41]) + g.pad([-6, 46], [-36, 94]) + g.line([[12, 37], [12, 0]], 4) + g.line([[-24, 72], [-24, 0]], 4) + g.line([[-30, 1], [26, 1]], 3)), ends), [-75, -4, 150, 145]),
  preacher: curl({ hip: [-14, 54], lean: 14, foot: [18, 8] }, [[46, 12], [46, 122]], both(behind(g => g.pad([6, 82], [30, 58], 9) + g.line([[20, 66], [20, 0]], 4) + g.pad([-28, 41], [0, 41]) + g.line([[-14, 37], [-14, 0]], 4) + g.line([[-24, 1], [30, 1]], 3)), inHand(15)), [-65, -4, 140, 150]),
  curl_cable: curl({ hip: [2, 93], lean: 2 }, [[-22, 6], [-10, 128]], cableFrom([-62, 14]), [-80, -4, 150, 210]),
  curl_drag: { box: TALL, caps: ['Гриф у бёдер', 'Гриф у низа груди'], gear: inHand(15), poses: [{ ...STAND, hand: [12, 87] }, { ...STAND, hand: [15, 119] }] },
  curl_concentration: curl({ hip: [-22, 54], lean: 48, foot: [20, 8], foot2: [28, 8] }, [[14, 8], [14, 122]], both(behind(g => bench(g, -56, 46)), (j, g) => ({ front: g.end(j.hand) })), [-75, -4, 140, 135]),
  pushdown: { box: [-60, -4, 130, 210], caps: ['Руки согнуты', 'Руки прямые'], gear: cableFrom([30, 190]), poses: [[2, 112], [2, 6]].map(arm => ({ hip: [-4, 92], lean: 10, foot: [0, 8], arm })) },
  triceps_over: { box: [-95, -4, 160, 212], caps: ['Растяжение', 'Руки прямые'], gear: cableFrom([-84, 128]), poses: [[146, 118], [142, 8]].map(arm => ({ hip: [-6, 91], lean: 24, foot: [18, 8], foot2: [-28, 14], toe2: -30, arm })) },
  skull: { box: LIE, caps: ['Руки согнуты', 'Руки прямые'], gear: both(behind(g => bench(g)), inHand(15)), poses: [[196, 98], [194, 6]].map(arm => ({ hip: [22, 54], lean: -90, head: 4, foot: [58, 8], arm })) },

  // ---------- Икры, отведение ----------
  calf: { box: [-70, -4, 140, 213], caps: ['Растяжение', 'На носках'], gear: both(box(-2, 26, 12), (j, g) => ({ back: g.post(-34, 200), front: g.line([[-34, j.shoulder[1] + 8], [j.shoulder[0] + 12, j.shoulder[1] + 6]], 6, 'pad') })), poses: [[22, 88], [-36, 111]].map(([toe, y]) => { const foot = onToes([15, 12], toe); return { hip: [foot[0], foot[1] + 85], foot, toe, grip: { e: [15, -18], h: [18, 6] } }; }) },
  calf_seated: { box: [-65, -6, 155, 155], caps: ['Растяжение', 'На носках'], gear: both(behind((g, j) => g.pad([-28, 41], [6, 41]) + g.line([[-12, 37], [-12, 0]], 4) + g.rect(32, 0, 24, 10, 'wood') + g.line([[-12, 20], [62, j.knee[1] + 11]], 4) + g.plate([64, j.knee[1] + 11], 13)), (j, g) => ({ front: g.pad([j.knee[0] - 12, j.knee[1] + 11], [j.knee[0] + 1, j.knee[1] + 10], 7) })), poses: [18, -34].map(toe => ({ hip: [-14, 54], lean: 2, foot: onToes([49, 10], toe), toe, hand: [20, 72] })) },
  abduction: { box: [-85, -4, 170, 150], caps: ['Колени вместе', 'Колени в стороны'], gear: (j, g) => ({ back: g.pad([0, 44], [0, 112], 34), front: [j.right, j.left].map((x, i) => g.line([[x.knee[0] + (i ? -10 : 10), x.knee[1] + 9], [x.knee[0] + (i ? -11 : 11), x.knee[1] - 9]], 6, 'pad')).join('') }), poses: [{ front: 'front', hip: [0, 52], knee: [12, 44], foot: [12, 10] }, { front: 'front', hip: [0, 52], knee: [38, 46], foot: [40, 12] }].map(p => ({ ...p, elbow: [29, 74], hand: [22, 52] })) },

  // ---------- Корпус ----------
  plank: { box: [-115, -6, 210, 80], caps: ['Удержание'], poses: [prone([-86, 17], 7, { arm: [0, 90] })] },
  plank_taps: { box: [-115, -6, 210, 95], caps: ['Упор', 'Касание плеча'], poses: [prone([-88, 17], 18, { hand: [38, 4], hand2: [40, 5] }), prone([-88, 17], 18, { hand: [36, 50], hand2: [40, 5] })] },
  plank_side: { box: [-110, -4, 198, 100], caps: ['Удержание'], gear: () => ({}), poses: [{ front: 'front', hip: [0, 34], lean: 70, r: { elbow: [54, 9], hand: [36, 5], knee: [-40, 20], foot: [-78, 10] }, l: { elbow: [20, 72], hand: [2, 48], knee: [-42, 29], foot: [-80, 18] } }] },
  crunch_cable: { box: [-83, -4, 153, 210], caps: ['Начало', 'Скручивание'], gear: cableFrom([42, 188]), poses: [{ hip: [-14, 51], lean: 12, ...kneel, grip: { e: [20, -4], h: [12, 22] } }, { hip: [-18, 50], lean: 58, curl: 62, head: 10, ...kneel, grip: { e: [20, -4], h: [12, 22] } }] },
  crunch: { box: [-91, -10, 171, 91], caps: ['Лёжа', 'Скручивание'], poses: [{ hip: [4, 12], lean: -90, foot: [40, 8], grip: { e: [16, 14], h: [4, 20] } }, { hip: [4, 12], lean: -76, curl: 38, head: 12, foot: [40, 8], grip: { e: [16, 14], h: [4, 20] } }] },
  situp: { box: [-90, -6, 170, 166], caps: ['Внизу', 'Вверху'], gear: behind(g => g.pad([-48, 24], [26, 58]) + g.line([[-34, 28], [-34, 0]], 4) + g.line([[22, 52], [22, 0]], 4) + g.line([[-44, 1], [66, 1]], 3) + g.line([[24, 54], [58, 34]], 4) + g.dot([64, 46], 5, 'roll')), poses: [{ hip: [18, 68], lean: -112, foot: [58, 38], toe: -20, grip: { e: [16, -14], h: [12, 4] } }, { hip: [18, 68], lean: -4, curl: 40, foot: [58, 38], toe: -20, grip: { e: [16, -14], h: [12, 4] } }] },
  leg_raise: { floor: false, box: [-70, -10, 175, 222], caps: ['Вис', 'Таз подкручен'], gear: behind(g => g.dot([0, 200], 6)), poses: [{ hip: [0, 95], leg: [4, 4], ankle: 45, hand: [0, 200] }, { hip: [-9, 97], lean: -10, curl: 26, leg: [98, 4], ankle: 45, hand: [0, 200] }] },
  knee_raise: { floor: false, box: [-75, -10, 150, 222], caps: ['Вис', 'Колени к груди'], gear: behind(g => g.dot([0, 200], 6)), poses: [{ hip: [0, 95], leg: [4, 6], ankle: 40, hand: [0, 200] }, { hip: [-9, 97], lean: -8, curl: 28, leg: [114, 100], ankle: 30, hand: [0, 200] }] },
  toes_bar: { floor: false, box: [-100, -6, 186, 236], caps: ['Замах', 'Носки у перекладины'], speed: 800, gear: behind(g => g.dot([0, 200], 6)), poses: [{ hip: [6, 96], lean: 8, leg: [-22, 6], ankle: 45, hand: [0, 200] }, { hip: [-34, 116], lean: -20, curl: 30, leg: [157, 3], ankle: 40, hand: [0, 200] }] },
  hollow: { box: [-125, -8, 235, 66], caps: ['Лёжа', 'Лодочка'], poses: [{ hip: [4, 12], lean: -90, leg: [90, 0], ankle: 50, arm: [270, 2] }, { hip: [4, 12], lean: -80, curl: 28, leg: [106, 2], ankle: 50, arm: [246, 2] }] },
  dead_bug: { box: [-125, -8, 235, 112], caps: ['Руки и колени вверх', 'Рука и нога вытянуты'], poses: [{ hip: [4, 13], lean: -90, leg: [176, 88], leg2: [176, 88], ankle: 20, arm: [180, 2], arm2: [180, 2] }, { hip: [4, 13], lean: -90, leg: [176, 88], leg2: [100, 4], ankle: 20, arm: [256, 2], arm2: [180, 2] }] },

  // ---------- Тяжёлая атлетика ----------
  clean: { box: [-70, -6, 140, 204], caps: ['Старт', 'Гриф у бедра', 'Подрыв', 'Подсед', 'Встал'], loop: true, hold: 420, speed: 520, gear: inHand(), poses: [FLOOR, { hip: [-22, 82], lean: 30, foot: [-7, 8], hand: [3, 70] }, { ...TOES, foot: [-5, 16], hip: [-2, 100], hand: [6, 97] }, { hip: [-20, 44], lean: 14, foot: [-4, 8], grip: RACK }, { hip: [-5, 93], foot: [-5, 8], grip: RACK }] },
  clean_power: { box: [-70, -6, 140, 204], caps: ['Старт', 'Гриф у бедра', 'Подрыв', 'Приём в полуприсед', 'Встал'], loop: true, hold: 420, speed: 520, gear: inHand(), poses: [FLOOR, { hip: [-22, 82], lean: 30, foot: [-7, 8], hand: [3, 70] }, { ...TOES, foot: [-5, 16], hip: [-2, 100], hand: [6, 97] }, { hip: [-17, 74], lean: 14, foot: [-4, 8], grip: RACK }, { hip: [-5, 93], foot: [-5, 8], grip: RACK }] },
  clean_hang: { box: [-70, -6, 140, 204], caps: ['Вис у колена', 'Подрыв', 'Подсед', 'Встал'], loop: true, hold: 420, speed: 520, gear: inHand(), poses: [{ hip: [-29, 78], lean: 46, head: -14, foot: [-7, 8], hand: [3, 54] }, { ...TOES, foot: [-5, 16], hip: [-2, 100], hand: [6, 97] }, { hip: [-20, 44], lean: 14, foot: [-4, 8], grip: RACK }, { hip: [-5, 93], foot: [-5, 8], grip: RACK }] },
  clean_jerk: { box: OVER, caps: ['Старт', 'Подрыв', 'Подсед', 'Встал', 'Ножницы', 'Стойка'], loop: true, hold: 420, speed: 520, gear: inHand(), poses: [FLOOR, { ...TOES, foot: [-5, 16], hip: [-2, 100], hand: [6, 97] }, { hip: [-20, 44], lean: 14, foot: [-4, 8], grip: RACK }, { hip: [-5, 93], foot: [-5, 8], grip: RACK }, { hip: [-6, 76], foot: [26, 8], foot2: [-42, 17], toe2: -48, hand: [-5, 178] }, { hip: [-5, 93], foot: [-5, 8], hand: [-4, 195] }] },
  snatch: { box: OVER, caps: ['Старт', 'Гриф у бедра', 'Подрыв', 'Сед', 'Встал'], loop: true, hold: 420, speed: 520, gear: inHand(), poses: [{ ...FLOOR, hip: [-32, 46], lean: 50 }, { hip: [-22, 82], lean: 26, foot: [-7, 8], hand: [3, 80] }, { ...TOES, foot: [-5, 16], hip: [-2, 100], hand: [7, 110] }, { hip: [-22, 42], lean: 24, foot: [-4, 8], hand: [-4, 136] }, { hip: [-5, 93], foot: [-5, 8], hand: [-5, 192] }] },
  snatch_power: { box: OVER, caps: ['Старт', 'Гриф у бедра', 'Подрыв', 'Приём в полуприсед', 'Встал'], loop: true, hold: 420, speed: 520, gear: inHand(), poses: [{ ...FLOOR, hip: [-32, 46], lean: 50 }, { hip: [-22, 82], lean: 26, foot: [-7, 8], hand: [3, 80] }, { ...TOES, foot: [-5, 16], hip: [-2, 100], hand: [7, 110] }, { hip: [-17, 74], lean: 14, foot: [-4, 8], hand: [-5, 172] }, { hip: [-5, 93], foot: [-5, 8], hand: [-5, 192] }] },
  thruster: { box: OVER, caps: ['Подсед', 'Встал', 'Верх'], hold: 150, speed: 650, gear: inHand(), poses: [{ hip: [-14, 42], lean: 16, foot: [0, 8], grip: RACK }, { hip: [-1, 92], foot: [0, 8], grip: { e: [16, -18], h: [12, 5] } }, { ...STAND, hand: [2, 195] }] },

  // ---------- Кроссфит ----------
  wall_ball: { box: [-65, -4, 150, 262], caps: ['Подсед с мячом', 'Бросок', 'Мяч у цели'], hold: 150, speed: 600, gear: (j, g) => ({ back: g.line([[76, 0], [76, 255]], 5) + g.line([[72, 236], [72, 252]], 5, 'disc-l'), mid: g.ball([j.hand[0] + 6 + (j.fly ?? 0) * 36, j.hand[1] + 8 + (j.fly ?? 0) * 40]) }), poses: [{ hip: [-15, 42], lean: 20, foot: [0, 8], grip: { e: [12, -22], h: [18, -2] }, fly: 0 }, { hip: [1, 98], foot: onToes([17, 0], -30), toe: -30, hand: [16, 194], fly: 0 }, { hip: [0, 93], foot: [0, 8], toe: 0, hand: [18, 188], fly: 1 }] },
  burpee: { box: [-105, -21, 200, 237], caps: ['Стойка', 'Руки в пол', 'Упор лёжа', 'Грудь на полу', 'Подскок ног', 'Прыжок'], loop: true, hold: 160, speed: 420, poses: burpee([]) },
  burpee_bar: { box: [-105, -21, 235, 272], caps: ['Стойка', 'Руки в пол', 'Упор лёжа', 'Грудь на полу', 'Подскок ног', 'Прыжок через гриф'], loop: true, hold: 160, speed: 420, gear: behind(g => g.plate([92, 22.5])), poses: burpee([88, 36]) },
  box_jump: { box: [-65, -6, 175, 242], caps: ['Замах', 'Полёт', 'Приземление', 'Выпрямился'], loop: true, hold: 300, speed: 480, gear: box(18, 60, 50), poses: [{ hip: [-34, 70], lean: 40, foot: [-18, 8], arm: [-50, 6] }, { hip: [10, 122], lean: 14, foot: [16, 66], toe: -10, arm: [100, 20] }, { hip: [28, 96], lean: 34, foot: [44, 58], toe: 0, arm: [60, 20] }, { hip: [43, 143], foot: [44, 58], toe: 0, arm: [2, 6] }] },
  box_jump_seated: { box: [-85, -6, 195, 242], caps: ['Сед на лавке', 'Прыжок', 'Приземление'], loop: true, hold: 350, speed: 480, gear: behind(g => g.rect(18, 0, 60, 50, 'wood') + bench(g, -78, 40, 38)), poses: [{ hip: [-52, 50], lean: 26, foot: [-20, 8], arm: [-30, 6] }, { hip: [8, 124], lean: 12, foot: [16, 66], toe: -10, arm: [110, 20] }, { hip: [28, 96], lean: 34, foot: [44, 58], toe: 0, arm: [60, 20] }] },
  jump_rope: { box: [-75, -4, 150, 205], caps: ['Скакалка под ногами', 'Скакалка сверху'], hold: 0, speed: 260, gear: (j, g) => ({ front: g.curve(j.left.hand, [-54, 96 + j.rope * 0.45], [-34, 98 + j.rope * 0.88], [0, 98 + j.rope], [34, 98 + j.rope * 0.88], [54, 96 + j.rope * 0.45], j.right.hand) }), poses: [{ front: 'front', hip: [0, 104], foot: [7, 21], knee: [9, 62], elbow: [27, 124], hand: [40, 102], rope: -95 }, { front: 'front', hip: [0, 95], foot: [7, 10], knee: [10, 52], elbow: [27, 115], hand: [40, 94], rope: 98 }] },
  row_erg: { box: [-85, -6, 212, 142], caps: ['Захват', 'Ноги толкнули', 'Рукоять у рёбер'], hold: 120, speed: 700, gear: (j, g) => ({ back: g.line([[-80, 18], [92, 26]], 5) + g.line([[-72, 18], [-72, 0]], 4) + g.line([[90, 26], [90, 0]], 4) + g.plate([98, 40], 20, 'blue') + g.pad([j.hip[0] - 9, 27], [j.hip[0] + 9, 27], 6) + g.line([[62, 18], [76, 44]], 5), front: g.cable(j.hand, [92, 48]) }), poses: [{ hip: [16, 41], lean: 26, foot: [62, 32], toe: 50, hand: [78, 54] }, { hip: [-18, 41], lean: 20, foot: [62, 32], toe: 60, hand: [44, 58] }, { hip: [-20, 41], lean: -14, foot: [62, 32], toe: 60, hand: [-7, 63] }] },
  bike: { box: [-65, -6, 178, 196], caps: ['Правая нога внизу', 'Левая нога внизу'], hold: 0, speed: 600, gear: (j, g) => ({ back: g.plate([72, 40], 34, 'blue') + g.line([[-34, 2], [92, 2]], 4) + g.line([[-14, 82], [16, 34], [72, 40]], 5) + g.line([[16, 34], [16, 2]], 4) + g.pad([-24, 84], [-2, 84], 7), mid: g.line([j.hand2, [44, 40]], 3.4), front: g.line([j.hand, [40, 40]], 3.4) + g.line([[16, 34], [j.foot[0] + 8, j.foot[1] - 9]], 3.4) }), poses: [{ hip: [-12, 98], lean: 16, foot: [10, 24], foot2: [22, 60], toe: -10, toe2: 5, hand: [46, 122], hand2: [30, 118] }, { hip: [-12, 98], lean: 16, foot: [22, 60], foot2: [10, 24], toe: 5, toe2: -10, hand: [30, 118], hand2: [46, 122] }] },
  ski_erg: { box: [-70, -6, 172, 220], caps: ['Руки вверху', 'Руки у бёдер'], hold: 120, speed: 700, gear: (j, g) => ({ back: g.post(76, 208) + g.plate([76, 186], 15, 'blue'), front: g.cable(j.hand, [62, 200]) }), poses: [{ hip: [-2, 94], lean: 8, foot: [0, 8], hand: [30, 184] }, { hip: [-26, 78], lean: 52, foot: [0, 8], arm: [-28, 12] }] },
  run: { box: [-85, -6, 160, 195], caps: ['Толчок', 'Другая нога'], hold: 0, speed: 380, poses: [{ hip: [0, 95], lean: 8, leg: [42, 78], leg2: [-24, 20], ankle: 10, ankle2: 45, arm: [-42, 88], arm2: [34, 92] }, { hip: [0, 95], lean: 8, leg: [-24, 20], leg2: [42, 78], ankle: 45, ankle2: 10, arm: [34, 92], arm2: [-42, 88] }] },
  farmer: walk({ arm: [2, 3] }, bells(90)),
  suitcase: walk({ arm: [2, 3], arm2: [16, 24] }, (j, g) => ({ front: g.kettle([j.hand[0], j.hand[1] - 3]) })),
  overhead_carry: walk({ hand: [0, 194] }, (j, g) => ({ mid: g.kettle([j.hand2[0] - 9, j.hand2[1] + 8]), front: g.kettle([j.hand[0] - 10, j.hand[1] + 8]) }), OVER),
  bag_carry: walk({ grip: { e: [16, -20], h: [27, -8] }, lean: -5 }, (j, g) => ({ mid: g.sack([j.at[0] + 20, j.at[1] - 12], 8) })),
  bag_shoulder: { box: TALL, caps: ['Мешок у пола', 'Мешок на бёдрах', 'Мешок на плече'], gear: (j, g) => ({ [j.bag[1] > 130 ? 'mid' : 'front']: g.sack(j.bag, j.bagTurn) }), poses: [{ hip: [-34, 52], lean: 62, head: -14, foot: [-4, 8], hand: [18, 20], bag: [18, 15], bagTurn: 90 }, { hip: [-28, 52], lean: 24, foot: [-4, 8], hand: [22, 68], bag: [10, 72], bagTurn: 80 }, { hip: [-2, 92], lean: -2, foot: [-4, 8], hand: [15, 152], bag: [-8, 152], bagTurn: 80 }] },
  sled_push: { box: [-120, -6, 215, 146], caps: ['Шаг', 'Другая нога'], hold: 0, speed: 650, gear: (j, g) => sled(g, 44, true), poses: [{ hip: [-34, 74], lean: 58, head: -20, foot: [-22, 14], toe: -25, foot2: [-94, 20], toe2: -52, hand: [48, 78] }, { hip: [-34, 74], lean: 58, head: -20, foot: [-94, 20], toe: -52, foot2: [-22, 14], toe2: -25, hand: [48, 78] }] },
  sled_pull: { box: [-85, -4, 216, 165], caps: ['Шаг назад', 'Другая нога'], hold: 0, speed: 700, gear: (j, g) => ({ ...sled(g, 82), front: g.cable(j.hand, [84, 20]) }), poses: [{ hip: [-26, 68], lean: -8, foot: [22, 10], toe: 6, foot2: [-24, 8], toe2: -8, hand: [26, 98] }, { hip: [-26, 68], lean: -8, foot: [-24, 8], toe: -8, foot2: [22, 10], toe2: 6, hand: [26, 98] }] },
  muscle_up: { floor: false, box: [-75, -8, 150, 290], caps: ['Вис', 'Высокая тяга', 'Переход', 'Упор'], loop: true, hold: 350, speed: 700, gear: rings(274), poses: [{ hip: [0, 73], leg: [0, 62], ankle: 45, hand: [3, 178] }, { hip: [-22, 122], lean: -22, leg: [16, 62], ankle: 45, hand: [3, 178] }, { hip: [-20, 146], lean: 34, leg: [12, 62], ankle: 45, hand: [3, 178] }, { hip: [-2, 188], lean: 2, leg: [0, 62], ankle: 45, hand: [3, 178] }] },
  muscle_up_down: { floor: false, box: [-75, -8, 150, 290], caps: ['Упор', 'Глубокий отжим', 'Переход назад', 'Вис'], loop: true, hold: 200, speed: 1300, gear: rings(274), poses: [{ hip: [-2, 188], lean: 2, leg: [0, 62], ankle: 45, hand: [3, 178] }, { hip: [-20, 146], lean: 34, leg: [12, 62], ankle: 45, hand: [3, 178] }, { hip: [-22, 122], lean: -22, leg: [16, 62], ankle: 45, hand: [3, 178] }, { hip: [0, 73], leg: [0, 62], ankle: 45, hand: [3, 178] }] },
  ring_turn: { box: [-75, -4, 170, 205], caps: ['Кольца у груди', 'Переход', 'Упор'], gear: rings(200), poses: [{ hip: [-6, 50], lean: -34, foot: [46, 8], hand: [-6, 94] }, { hip: [-22, 60], lean: 28, foot: [46, 8], hand: [2, 90] }, { hip: [-8, 91], lean: 12, foot: [14, 8], hand: [3, 82] }] },
  ring_support: { floor: false, box: [-70, -4, 140, 215], caps: ['Упор'], gear: rings(210), poses: [{ hip: [0, 104], leg: [4, 4], ankle: 45, hand: [3, 94] }] },
};

// ---------- Помощники, которым нужны суставы ----------
function plateAt(j, g, at) { return { back: g.plate(at), front: g.hub(at) }; }
function rackAt(j) { return [j.at[0] + 11 * cos(j.chest) + 5 * sin(j.chest), j.at[1] - 11 * sin(j.chest) + 5 * cos(j.chest)]; }
function forearm(j) { return Math.atan2(j.hand[0] - j.elbow[0], j.elbow[1] - j.hand[1]) * 180 / Math.PI + 90; }
function seat(g) { return g.pad([-18, 42], [30, 42]) + g.pad([-20, 50], [-30, 104]) + g.line([[4, 38], [4, 0]], 4) + g.line([[-24, 1], [34, 1]], 3); }
function legPress(j, g) {
  const at = [j.foot[0] + 11, j.foot[1] + 11];
  return { back: g.pad([-30, 20], [-66, 48]) + g.pad([-28, 18], [-8, 12]) + g.line([[-40, 24], [-40, 0]], 4) + g.line([[-10, 4], [74, 122]], 4) + g.line([[-50, 1], [40, 1]], 3) + g.line([[at[0] - 17, at[1] + 17], [at[0] + 15, at[1] - 15]], 6) + g.plate([at[0] + 13, at[1] + 11], 17) };
}
function pulldown(j, g) { return { back: g.pad([-16, 41], [18, 41]) + g.line([[0, 37], [0, 0]], 4) + g.post(56, 212) + g.line([[8, 209], [58, 209]], 4) + g.line([[24, 0], [24, 60]], 3), front: g.pad([16, 66], [32, 66], 8) + g.cable(j.hand, [12, 208]) + g.dot(j.hand, 3) }; }
function sled(g, x, pole) { return { back: g.line([[x - 4, 4], [x + 46, 4]], 6) + g.plate([x + 24, 24], 17) + (pole ? g.line([[x + 6, 6], [x + 6, 98]], 5) : '') }; }
function burpee([dx, dy]) {
  const jump = { hip: [2 + (dx ?? 0), 106 + (dy ?? 0)], foot: [0 + (dx ?? 0), 22 + (dy ?? 0)], toe: -35, arm: [176, 4] };
  return [{ ...STAND, arm: [2, 6] }, { hip: [-26, 40], lean: 62, foot: [0, 8], hand: [36, 4] }, prone([-88, 17], 18, { hand: [36, 4] }), prone([-88, 17], 1, { hand: [36, 4] }), { hip: [-26, 40], lean: 62, foot: [0, 8], toe: 0, hand: [36, 4] }, jump];
}
