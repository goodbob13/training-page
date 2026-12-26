// Позы разминочных движений и кардио для figure.js. Устроены так же, как в poses.js.
const TALL = [-70, -6, 140, 200], OVER = [-70, -6, 140, 216], FRONT = [-85, -6, 170, 200], CRAWL = [-95, -6, 175, 120];
const sin = a => Math.sin(a * Math.PI / 180), cos = a => Math.cos(a * Math.PI / 180);
const STAND = { hip: [0, 93], foot: [0, 8] };
const FACE = { front: 'front', hip: [0, 93], foot: [13, 8], knee: [12, 51] };
const DOWN = { elbow: [25, 112], hand: [27, 85] };          // руки вдоль тела, вид спереди
const WAIST = { elbow: [40, 119], hand: [17, 98] };         // руки на поясе, вид спереди
/** На четвереньках. slide: насколько таз ушёл вперёд, колени и ладони стоят на месте. */
const crawl = (slide = 0, more) => {
  const lean = Math.asin(slide / 43) * 180 / Math.PI;
  return { hip: [-30 + slide, 8 + 43 * cos(lean)], lean: 79, head: -8, leg: [-lean, 88 - lean], ankle: 60, hand: [17, 4], ...more };
};
/** Упор лёжа: прямая линия от стоп, a это её наклон. */
const prone = (foot, a, more) => ({ foot, hip: [foot[0] + 84 * cos(a), foot[1] + 84 * sin(a)], lean: 90 - a, toe: -72, ...more });
const wall = x => (j, g) => ({ back: g.rect(x, 0, 8, 190, 'wall') });
const swap = ({ arm, arm2, leg, leg2, ankle, ankle2, ...pose }) => ({ ...pose, arm: arm2, arm2: arm, leg: leg2, leg2: leg, ankle: ankle2, ankle2: ankle });
const sides = (a, b) => [a, b ?? swap(a)];
/** Шаг: стопы [x, y] впереди и сзади, вторая поза та же с другой ноги. */
const stride = (body, fore, back) => [{ ...body, foot: fore[0], toe: fore[1], foot2: back[0], toe2: back[1], arm: [-24, 14], arm2: [24, 20] },
  { ...body, foot: back[0], toe: back[1], foot2: fore[0], toe2: fore[1], arm: [24, 20], arm2: [-24, 14] }];

export const WARMUP = {
  // ---------- Разогрев и суставы ----------
  wu_march: { box: TALL, caps: ['Одно колено вверх', 'Другое колено'], hold: 60, speed: 420, poses: sides({ hip: [0, 93], lean: 0, leg: [84, 88], leg2: [0, 1], ankle: 5, ankle2: 0, arm: [-34, 84], arm2: [40, 92] }) },
  wu_jacks: { box: [-85, -6, 170, 212], caps: ['Ноги вместе', 'В прыжке', 'Ноги врозь, руки вверху'], hold: 0, speed: 230, poses: [
    { ...FACE, ...DOWN, foot: [10, 8], knee: [10, 51] }, { ...FACE, hip: [0, 100], foot: [22, 18], knee: [17, 59], elbow: [47, 148], hand: [74, 150] },
    { ...FACE, hip: [0, 90], foot: [35, 8], knee: [23, 49], elbow: [33, 162], hand: [18, 185] }] },
  wu_neck: { box: FRONT, caps: ['К одному плечу', 'Прямо', 'К другому плечу'], hold: 350, speed: 900, poses: [-30, 0, 30].map(head => ({ ...FACE, ...DOWN, head })) },
  wu_arms: { box: OVER, caps: ['Внизу', 'Впереди', 'Вверху', 'Сзади', 'Круг замкнут'], loop: true, cycle: true, hold: 0, speed: 450, poses: [0, 90, 180, 270, 360].map(a => ({ ...STAND, arm: [a, 5] })) },
  wu_elbows: { box: FRONT, caps: ['Вниз', 'Внутрь', 'Вверх', 'Наружу', 'Круг замкнут'], loop: true, cycle: true, hold: 0, speed: 380,
    poses: [[46, 115], [20, 140], [46, 169], [73, 142], [46, 115]].map(hand => ({ ...FACE, elbow: [46, 142], hand })) },
  wu_side_bend: { box: FRONT, caps: ['В одну сторону', 'Прямо', 'В другую сторону'], hold: 300, speed: 900, poses: [
    { ...FACE, lean: 20, r: { elbow: [47, 104], hand: [18, 98] }, l: { elbow: [-29, 128], hand: [-17, 98] } }, { ...FACE, ...WAIST },
    { ...FACE, lean: -20, l: { elbow: [-47, 104], hand: [-18, 98] }, r: { elbow: [29, 128], hand: [17, 98] } }] },
  wu_hips: { box: FRONT, caps: ['Таз в одну сторону', 'Таз в другую сторону'], hold: 60, speed: 800, poses: [1, -1].map(s => {
    const near = { foot: [s * 15, 8], knee: [s * 19, 50], elbow: [s * 39, 122], hand: [s * 26, 99] }, far = { foot: [-s * 15, 8], knee: [-s * 9, 50], elbow: [-s * 33, 113], hand: [-s * 8, 99] };
    return { front: 'front', hip: [9 * s, 92], lean: -10 * s, ...(s > 0 ? { r: near, l: far } : { l: near, r: far }) };
  }) },
  wu_leg_swing: { box: [-80, -6, 178, 190], caps: ['Мах назад', 'Мах вперёд'], hold: 60, speed: 700, gear: (j, g) => ({ back: g.post(24, 112) }), poses: [[-38, 22, 8], [66, 6, -4]].map(([a, b, lean]) => ({ hip: [0, 93], lean, leg: [a, b], ankle: 5, foot2: [0, 8], toe2: 0, hand: [24, 112], arm2: [-6, 14] })) },
  wu_leg_side: { box: [-85, -6, 170, 190], caps: ['Нога внутрь', 'Мах в сторону'], hold: 60, speed: 750, gear: (j, g) => ({ back: g.post(-64, 122) }), poses: [
    { knee: [5, 50], foot: [-9, 12] }, { knee: [37, 61], foot: [65, 31] }].map(leg => ({ front: 'front', hip: [0, 93], ...WAIST, r: { ...leg, ...WAIST }, l: { knee: [-10, 51], foot: [-11, 8], elbow: [-42, 122], hand: [-63, 106] } })) },
  wu_ankle: { box: [-78, -6, 150, 190], caps: ['Стойка', 'Колено за носок'], hold: 400, speed: 900, gear: wall(48), poses: [
    { hip: [-20, 84], lean: 4, foot: [8, 8], foot2: [-50, 13], toe2: -18, hand: [46, 116] }, { hip: [-6, 72], lean: 4, foot: [8, 8], foot2: [-50, 20], toe2: -42, hand: [46, 112] }] },
  wu_wrists: { box: CRAWL, caps: ['Плечи за ладонями', 'Плечи над пальцами'], hold: 300, speed: 900, poses: [crawl(-12), crawl(9)] },

  // ---------- Спина, таз, ноги ----------
  wu_catcow: { box: CRAWL, caps: ['Спина дугой вверх', 'Прогиб'], hold: 500, speed: 1200, poses: [crawl(0, { curl: 46, head: 40 }), crawl(0, { curl: -34, head: -46 })] },
  wu_thoracic: { box: [-95, -6, 175, 128], caps: ['Локоть вниз', 'Локоть к потолку'], hold: 400, speed: 1200, poses: [crawl(0, { hand: undefined, hand2: [17, 4], arm: [20, 148] }), crawl(0, { hand: undefined, hand2: [17, 4], arm: [180, -142], lean: 73 })] },
  wu_birddog: { box: [-125, -6, 230, 118], caps: ['На четвереньках', 'Рука и нога вытянуты'], hold: 700, speed: 1000, poses: [crawl(0, { hand2: [20, 5] }), crawl(0, { hand: undefined, hand2: [20, 5], arm: [98, 2], leg2: [-86, 3], ankle2: 20 })] },
  wu_hinge: { box: [-70, -6, 158, 190], caps: ['Стойка', 'Таз назад'], poses: [{ hip: [-3, 92], foot: [-3, 8], hand: [6, 93] }, { hip: [-31, 85], lean: 70, head: -12, foot: [-3, 8], hand: [-17, 84] }] },
  wu_squat_deep: { box: [-70, -6, 140, 128], caps: ['Глубокий присед', 'Перенос веса'], hold: 700, speed: 1100, poses: [{ hip: [-20, 35], lean: 26, foot: [0, 8], hand: [18, 58] }, { hip: [-11, 36], lean: 20, foot: [0, 8], hand: [22, 60] }] },
  wu_side_lunge: { box: [-85, -6, 170, 178], caps: ['Присел на одну ногу', 'Стойка', 'На другую ногу'], hold: 350, speed: 1000, poses: [1, 0, -1].map(s => {
    const deep = { foot: [s * 42, 8], knee: [s * 53, 47] }, long = { foot: [-s * 42, 8], knee: [-s * 14, 31] };
    if (!s) return { front: 'front', hip: [0, 83], foot: [42, 8], knee: [27, 46], elbow: [27, 104], hand: [5, 116] };
    return { front: 'front', hip: [s * 25, 53], lean: s * 3, spine: 47, elbow: [s * 25 + 27, 72], hand: [s * 25 + 5, 84], ...(s > 0 ? { r: deep, l: long } : { l: deep, r: long }) };
  }) },
  wu_great: { box: [-100, -6, 185, 132], caps: ['Выпад, ладони у стопы', 'Рука к потолку'], hold: 600, speed: 1200, poses: [
    { hip: [-10, 43], lean: 66, head: -14, foot: [26, 8], foot2: [-82, 20], toe2: -58, hand: [34, 4], hand2: [38, 5] },
    { hip: [-10, 43], lean: 64, head: -14, foot: [26, 8], foot2: [-82, 20], toe2: -58, arm: [176, 0], hand2: [38, 5] }] },
  wu_inchworm: { box: [-45, -6, 240, 132], caps: ['Наклон', 'Шаги руками', 'Упор лёжа'], hold: 250, speed: 1100, poses: [
    { hip: [-12, 90], lean: 138, foot: [0, 8], hand: [30, 5] }, { hip: [36, 86], lean: 126, foot: [10, 13], toe: -32, hand: [92, 4] }, prone([19, 18], 17, { hand: [144, 4] })] },
  wu_pogo: { box: TALL, caps: ['Касание носками', 'В воздухе'], hold: 0, speed: 230, poses: [{ hip: [0, 95], foot: [0, 11], toe: -18, arm: [4, 62] }, { hip: [0, 104], foot: [0, 21], toe: -42, arm: [16, 66] }] },

  // ---------- Плечи и лопатки ----------
  wu_scap_push: { box: [-115, -6, 210, 95], caps: ['Лопатки врозь', 'Лопатки вместе'], hold: 400, speed: 700, poses: [prone([-88, 17], 18, { curl: 22, hand: [36, 4] }), prone([-88, 17], 16, { curl: -14, head: -8, hand: [36, 4] })] },
  wu_scap_pull: { box: [-75, -4, 150, 218], caps: ['Свободный вис', 'Плечи вниз'], hold: 450, speed: 700, floor: false, gear: (j, g) => ({ back: g.line([[-70, 200], [70, 200]], 3.4) }), poses: [
    { front: 'back', hip: [0, 95], shrug: 5, elbow: [26, 172], hand: [28, 200], knee: [10, 52], foot: [9, 12] }, { front: 'back', hip: [0, 101], shrug: -5, elbow: [27, 173], hand: [28, 200], knee: [10, 58], foot: [9, 18] }] },
  wu_pull_apart: { box: [-90, -6, 180, 194], caps: ['Руки перед собой', 'Резинка у груди'], hold: 400, speed: 900, gear: (j, g) => ({ front: g.line([j.left.hand, [0, j.right.hand[1] - 1], j.right.hand], 3.4, 'band') }), poses: [{ ...FACE, elbow: [25, 129], hand: [17, 138] }, { ...FACE, elbow: [46, 139], hand: [73, 140] }] },
  wu_stick: { box: [-82, -6, 150, 216], caps: ['Перед собой', 'Вверху', 'За спиной'], hold: 200, speed: 1000, gear: (j, g) => ({ front: g.dot(j.hand, 3.4, 'wood') }), poses: [12, 180, 306].map(a => ({ ...STAND, arm: [a, 0] })) },
  wu_slide: { box: [-85, -6, 170, 212], caps: ['Локти у плеч', 'Руки вверху'], hold: 350, speed: 1000, gear: (j, g) => ({ back: g.rect(-62, 0, 124, 202, 'wall') }), poses: [{ ...FACE, elbow: [45, 131], hand: [49, 158] }, { ...FACE, elbow: [34, 164], hand: [26, 190] }] },

  // ---------- Кардио ----------
  c_walk: { box: TALL, caps: ['Шаг', 'Другая нога'], hold: 0, speed: 620, poses: stride({ hip: [0, 91], lean: 3 }, [[20, 9], 12], [[-24, 14], -28]) },
  c_incline: { box: [-82, -6, 164, 200], caps: ['Шаг', 'Другая нога'], hold: 0, speed: 620, poses: stride({ hip: [2, 98], lean: 9 }, [[24, 18], 16], [[-22, 19], -20]),
    gear: (j, g) => ({ back: g.line([[-70, 0], [66, 16]], 6, 'pad') + g.line([[60, 14], [66, 112], [48, 112]], 4) + g.line([[60, 14], [60, 0]], 4) }) },
  c_stairs: { box: [-72, -6, 164, 226], caps: ['Стопа на ступени', 'Подъём'], loop: true, hold: 60, speed: 620, gear: (j, g) => ({ back: g.rect(-14, 0, 40, 17, 'wood', 0) + g.rect(24, 0, 40, 34, 'wood', 0) + g.rect(62, 0, 40, 51, 'wood', 0) }), poses: [
    { hip: [14, 111], lean: 10, foot: [40, 42], foot2: [2, 27], toe2: -12, arm: [-24, 40], arm2: [30, 44] }, { hip: [38, 127], lean: 5, foot: [40, 42], foot2: [44, 56], toe2: -8, arm: [28, 44], arm2: [-22, 40] }] },
  c_swim: { box: [-115, 8, 222, 112], caps: ['Захват', 'Гребок', 'Толчок к бедру', 'Пронос руки', 'Снова захват'], loop: true, cycle: true, floor: false, hold: 0, speed: 480, gear: (j, g) => ({ back: g.rect(-200, -40, 400, 104, 'water', 0) }),
    poses: [90, 0, -90, -180, -270].map((a, i) => ({ hip: [-14, 60], lean: 92, head: i === 3 ? 6 : 0, leg: [i % 2 ? -98 : -84, 6], leg2: [i % 2 ? -84 : -98, 6], ankle: 60, arm: [a, i === 3 ? 34 : 8], arm2: [a - 180, i === 1 ? 34 : 8] })) },
};
