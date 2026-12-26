// Позы домашних упражнений: свой вес, резинки, гири, гантели, турник и брусья. Устроены так же, как в poses.js.
import {
  LUNGE, OVER, STAND, TALL, behind, bench, both, box, cos, curl, ends, front, hinge, kneel, onToes, prone, pullBar, sin, squat, supine,
} from './poses-tools.js';

const HIPS = { arm: [-38, 84] };                                  // руки на поясе
const CHEST = { grip: { e: [9, -24], h: [18, -4] } };             // груз у груди двумя руками
const FLOOR_LIE = { hip: [14, 13], lean: -90, head: 4, foot: [50, 8] }; // лёжа на полу, колени согнуты
const FLOOR_BOX = [-95, -7, 180, 118], PLANK_BOX = [-115, -6, 210, 95];
const kettle = (j, g) => ({ front: g.kettle([j.hand[0], j.hand[1] - 3]) });
/** Резинка: от точки на полу или опоре к рукам. */
const band = (from, more) => (j, g) => ({ back: more?.(g, j) ?? '', mid: g.line([from, j.hand2], 2.6, 'band'), front: g.line([from, j.hand], 3.4, 'band') });
/** Гиря в одной руке: у плеча и вверху шар лежит на предплечье, внизу висит под кистью. */
const oneKettle = (j, g) => {
  const [x, y] = j.hand;
  if (y < 125) return kettle(j, g);
  const ball = g.dot([x - 8, y - 9], 9, 'disc blue'), ring = g.dot([x, y], 5.5, 'ring kb');
  return y > 170 ? { mid: ball, front: ring } : { front: ball + ring };
};
const bandFeet = (j, g) => ({ front: [j.right, j.left].map(x => g.line([[x.foot[0], 3], x.hand], 3.2, 'band')).join('') });
const stool = (x, w, h) => behind(g => g.rect(x, h - 6, w, 6, 'wood') + g.line([[x + 4, h - 6], [x + 2, 0]], 4) + g.line([[x + w - 4, h - 6], [x + w - 2, 0]], 4));
const sofa = (x, w, h) => behind(g => g.rect(x, 5, w, h - 5, 'sofa', 8) + g.rect(x - 14, 5, 16, h + 28, 'sofa', 6) + g.line([[x, 0], [x, 6]], 4) + g.line([[x + w - 6, 0], [x + w - 6, 6]], 4));
const wall = (x, w = 6) => behind(g => g.rect(x, 0, w, 200, 'wall'));
/** Вид сзади на перекладине: таз, локти и ноги. */
const hang = (y, elbow, hand, more) => ({ front: 'back', hip: [0, y], elbow, hand, knee: [10, y - 43], foot: [9, y - 72], ...more });
/** Уголок: таз вверху, ладони и стопы на опоре. */
const pike = (foot, hip, lean, hand) => ({ hip, lean, head: 8, foot, toe: -58, hand, elbow: 1 });
const deepSquat = { hip: [-20, 46], lean: 34, head: -12, foot: [0, 8] };

export const HOME = {
  // ---------- Ноги ----------
  h_squat_band: squat({ grip: { e: [14, -20], h: [8, 3] } }, { gear: (j, g) => ({ front: g.line([[5, 3], j.hand, [j.at[0] - 9, j.at[1] + 6]], 3.4, 'band') }), deep: { hip: [-18, 44], lean: 30 } }),
  h_bulgarian: {
    box: [-96, -4, 162, 186], caps: ['Верх', 'Нижняя точка'], gear: sofa(-76, 40, 40),
    poses: [{ hip: [-6, 86], lean: 8, foot: [8, 8], foot2: [-54, 50], toe2: -170, ...HIPS }, { hip: [-12, 50], lean: 22, foot: [8, 8], foot2: [-54, 50], toe2: -170, ...HIPS }],
  },
  h_lunge: { box: TALL, caps: ['Стойка', 'Шаг назад'], poses: [{ ...STAND, foot: [26, 8], hip: [24, 93], foot2: [26, 8], ...HIPS }, { ...LUNGE, ...HIPS }] },
  h_lunge_kettle: { box: TALL, caps: ['Стойка', 'Шаг назад'], gear: kettle, poses: [{ ...STAND, foot: [26, 8], hip: [24, 93], foot2: [26, 8], ...CHEST }, { ...LUNGE, lean: 6, ...CHEST }] },
  h_step_chair: {
    box: [-65, -4, 140, 231], caps: ['Стопа на опоре', 'Встал'], gear: stool(4, 50, 40),
    poses: [{ hip: [-10, 90], lean: 14, foot: [22, 48], foot2: [-14, 8], toe2: 0, arm: [24, 30], arm2: [-24, 20] }, { hip: [22, 132], lean: 0, foot: [22, 48], foot2: [28, 48], toe2: 0, arm: [2, 8], arm2: [2, 8] }],
  },
  h_squat_one: {
    box: [-75, -6, 150, 200], caps: ['Стойка на одной ноге', 'Сел на край'], gear: stool(-66, 42, 40),
    poses: [{ hip: [-1, 92], lean: 4, foot: [0, 8], foot2: [32, 20], toe2: 14, arm: [40, 10] }, { hip: [-34, 52], lean: 36, head: -12, foot: [0, 8], foot2: [44, 24], toe2: 20, arm: [86, 6] }],
  },
  h_pistol: {
    box: [-70, -6, 160, 200], caps: ['Стойка на одной ноге', 'Нижняя точка'],
    poses: [{ hip: [-1, 92], lean: 4, foot: [0, 8], foot2: [32, 20], toe2: 14, arm: [40, 10] }, { hip: [-17, 34], lean: 42, head: -16, foot: [0, 8], foot2: [66, 30], toe2: 24, arm: [92, 4] }],
  },
  h_calf_one: {
    box: [-72, -4, 140, 213], caps: ['Растяжение', 'На носке'], gear: both(box(-2, 30, 12), wall(46)),
    poses: [[22, 88], [-36, 111]].map(([toe]) => { const foot = onToes([15, 12], toe); return { hip: [foot[0], foot[1] + 85], foot, toe, leg2: [-4, 78], ankle2: 20, hand: [44, 122] }; }),
  },
  h_jump_squat: {
    box: [-70, -6, 140, 232], caps: ['Присед', 'Прыжок', 'Мягкое приземление'], loop: true, hold: 160, speed: 420,
    poses: [{ ...deepSquat, arm: [-46, 8] }, { hip: [1, 112], foot: [0, 27], toe: -40, arm: [10, 10] }, { hip: [-15, 68], lean: 28, foot: [0, 8], toe: 0, arm: [-20, 20] }],
  },

  // ---------- Таз и задняя поверхность ----------
  h_rdl_one: {
    box: [-122, -6, 200, 192], caps: ['Стойка', 'Растяжение'], gear: (j, g) => ({ front: g.end(j.hand) }),
    poses: [{ hip: [-3, 92], foot: [-3, 8], leg2: [-6, 14], ankle2: 0, hand: [6, 84] }, { hip: [-14, 90], lean: 76, head: -14, foot: [-3, 8], leg2: [-80, 8], ankle2: 0, hand: [25, 46] }],
  },
  h_rdl_kettle: hinge({ hand: [5, 50] }, kettle),
  h_hinge_band: hinge({ hand: [6, 47] }, band([3, 3])),
  h_bridge_sofa: {
    box: [-95, -6, 215, 118], caps: ['Таз внизу', 'Таз вверху'], gear: behind(g => g.rect(-84, 5, 50, 33, 'sofa', 8) + g.line([[-78, 0], [-78, 6]], 4) + g.line([[-40, 0], [-40, 6]], 4)),
    poses: [{ hip: [8, 22], lean: -62, head: 24, foot: [50, 8], leg2: [118, 4], toe2: 114, grip: { e: [16, -16], h: [11, -4] } }, { hip: [14, 53], lean: -88, head: 34, foot: [50, 8], leg2: [92, 4], toe2: 88, grip: { e: [16, -16], h: [11, -4] } }],
  },
  h_curl_towel: {
    box: [-85, -8, 200, 100], caps: ['Пятки у таза', 'Пятки уехали вперёд'], speed: 1500, gear: (j, g) => ({ back: g.line([[j.foot[0] - 14, 1.5], [j.foot[0] + 16, 1.5]], 3.4, 'cloth') }),
    poses: [{ hip: [8, 40], lean: -124, head: 34, foot: [44, 11], toe: 20, arm: [84, 2] }, { hip: [14, 22], lean: -102, head: 12, foot: [94, 12], toe: 62, arm: [84, 2] }],
  },

  // ---------- Отжимания ----------
  h_pushup_narrow: { box: PLANK_BOX, caps: ['Верх', 'Локти вдоль тела'], poses: [prone([-88, 17], 18, { hand: [33, 4] }), prone([-88, 17], 1.5, { hand: [26, 4] })].map(p => ({ ...p, hand: [31, 4] })) },
  h_pushup_feet: { box: [-122, -6, 220, 118], caps: ['Верх', 'Грудь у пола'], gear: stool(-104, 38, 42), poses: [prone([-84, 59], 0, { hand: [48, 4] }), prone([-84, 59], -15, { hand: [48, 4] })] },
  h_pushup_deep: { box: [-115, -6, 210, 112], caps: ['Верх', 'Грудь ниже ладоней'], gear: behind(g => g.rect(20, 0, 34, 5, 'book') + g.rect(22, 5, 30, 5, 'wood') + g.rect(20, 10, 33, 5, 'book')), poses: [prone([-88, 17], 24, { hand: [35, 19] }), prone([-88, 17], 1.5, { hand: [35, 19] })] },
  h_pushup_band: {
    box: PLANK_BOX, caps: ['Верх', 'Грудь у пола'], gear: (j, g) => ({ front: g.line([j.hand, [j.at[0] + 4 - 9 * cos(j.chest), j.at[1] + 4 + 9 * sin(j.chest)], [j.at[0] - 12 - 9 * cos(j.chest), j.at[1] - 2 + 9 * sin(j.chest)]], 3.4, 'band') }),
    poses: [prone([-88, 17], 18, { hand: [38, 4] }), prone([-88, 17], 1.5, { hand: [38, 4] })],
  },
  h_pike: { box: [-90, -6, 180, 132], caps: ['Верх', 'Макушка у пола'], poses: [pike([-46, 17], [-6, 88], 146, [50, 4]), pike([-46, 17], [6, 82], 148, [54, 4])] },
  h_pike_chair: { box: [-108, -6, 190, 152], caps: ['Верх', 'Макушка у пола'], gear: stool(-90, 44, 42), poses: [pike([-60, 60], [6, 106], 176, [12, 4]), pike([-60, 60], [4, 84], 172, [22, 4])] },
  h_floor_press: { box: FLOOR_BOX, caps: ['Верх', 'Локти на полу'], gear: ends, poses: [[-32, 69], [-27, 40]].map(hand => ({ ...FLOOR_LIE, hand })) },
  h_floor_press_kettle: {
    box: FLOOR_BOX, caps: ['Верх', 'Локоть на полу'], gear: (j, g) => ({ mid: g.dot([j.hand[0] - 9, j.hand[1] - 9], 9, 'disc blue'), front: g.dot([j.hand[0] - 2, j.hand[1] - 1], 5.5, 'ring kb') }),
    poses: [[-32, 69], [-27, 40]].map(hand => ({ ...FLOOR_LIE, hand, arm2: [82, 4] })),
  },

  // ---------- Жим вверх и плечи ----------
  h_press_bells: { box: OVER, caps: ['Гантели у плеч', 'Верх'], gear: ends, poses: [{ hip: [1, 93], lean: -2, foot: [0, 8], hand: [13, 146] }, { ...STAND, lean: 1, hand: [2, 195] }] },
  h_press_kettle: { box: OVER, caps: ['Гиря у плеча', 'Верх'], gear: oneKettle, poses: [{ hip: [1, 93], lean: -2, foot: [0, 8], hand: [15, 146], arm2: [-14, 22] }, { ...STAND, lean: 1, hand: [2, 195], arm2: [-14, 22] }] },
  h_press_band: { box: OVER, caps: ['Руки у плеч', 'Верх'], gear: band([6, 3]), poses: [{ hip: [1, 93], lean: -2, foot: [0, 8], hand: [15, 146] }, { ...STAND, lean: 1, hand: [6, 194] }] },
  h_lateral_band: front({}, { elbow: [27, 112], hand: [29, 86] }, { elbow: [46, 142], hand: [71, 140] }, bandFeet, ['Руки внизу', 'Руки до уровня плеч']),

  // ---------- Подтягивания и тяги ----------
  h_chinup: { box: [-75, -4, 150, 236], caps: ['Вис', 'Подбородок над перекладиной'], gear: pullBar(200), poses: [hang(98, [24, 172], [20, 200]), hang(138, [28, 158], [20, 200])] },
  h_pullup_band: {
    box: [-75, -4, 150, 236], caps: ['Вис, стопы в петле', 'Подбородок над перекладиной'], gear: (j, g) => ({ back: g.line([[-70, 200], [70, 200]], 3.4), mid: g.line([[-4, 200], [-9, j.right.foot[1] - 8], [9, j.right.foot[1] - 8], [4, 200]], 3, 'band') }),
    poses: [hang(98, [31, 172], [35, 200], { foot: [8, 16], knee: [10, 55] }), hang(138, [42, 163], [35, 200], { foot: [8, 56], knee: [10, 95] })],
  },
  h_pullup_down: {
    box: [-75, -4, 150, 236], caps: ['Подбородок над перекладиной', 'Опустился за 3–5 секунд'], loop: true, hold: 500, speed: 3000, gear: behind(g => g.line([[-70, 200], [70, 200]], 3.4) + g.rect(-52, 34, 34, 6, 'wood') + g.line([[-49, 34], [-50, 0]], 4) + g.line([[-21, 34], [-20, 0]], 4)),
    poses: [hang(138, [42, 163], [35, 200]), hang(98, [31, 172], [35, 200])],
  },
  h_row_kettle: {
    box: [-75, -4, 150, 145], caps: ['Рука прямая', 'Локоть к тазу'], gear: (j, g) => ({ back: bench(g, -50, 102), front: g.kettle([j.hand[0], j.hand[1] - 3]) }),
    poses: [[26, 46], [-2, 80]].map(hand => ({ hip: [-22, 85], lean: 74, head: -10, foot: [-26, 8], foot2: [-36, 52], toe2: -170, hand, hand2: [36, 47] })),
  },
  h_row_band: { box: [-65, -6, 160, 118], caps: ['Руки прямые', 'Локти назад'], gear: band([66, 16]), poses: [{ hip: [-20, 13], lean: 8, foot: [62, 11], toe: 78, hand: [32, 40] }, { hip: [-20, 13], lean: -2, foot: [62, 11], toe: 78, hand: [0, 36] }] },
  h_pulldown_band: { box: [-82, -4, 155, 214], caps: ['Руки вверху', 'Локти вниз'], gear: band([46, 200], g => g.rect(46, 0, 7, 204, 'wall')), poses: [{ hip: [-16, 51], lean: 10, ...kneel, hand: [18, 146] }, { hip: [-16, 51], lean: 2, ...kneel, hand: [8, 92] }] },
  h_row_dips: {
    box: [-105, -6, 200, 128], caps: ['Руки прямые', 'Грудь у брусьев'], gear: behind(g => g.line([[-92, 100], [8, 100]], 4) + g.post(-82, 100) + g.post(-2, 100)),
    poses: [supine([72, 12], 15, { hand: [-50, 100] }), supine([72, 12], 32, { hand: [-46, 100] })],
  },
  h_row_table: {
    box: [-105, -6, 200, 118], caps: ['Руки прямые', 'Грудь у края стола'], gear: behind(g => g.rect(-46, 74, 134, 7, 'wood') + g.line([[-36, 74], [-36, 0]], 5) + g.line([[80, 74], [80, 0]], 5)),
    poses: [supine([72, 12], 4, { hand: [-50, 78] }), supine([72, 12], 19, { hand: [-50, 78] })],
  },
  h_prone_raise: { box: [-110, -10, 215, 78], caps: ['Руки на полу', 'Руки и грудь вверх'], poses: [{ hip: [-6, 13], lean: 89, head: 0, leg: [-90, 0], ankle: 60, arm: [82, 4] }, { hip: [-6, 13], lean: 86, curl: -22, head: -6, leg: [-90, 0], ankle: 60, arm: [116, 4] }] },

  // ---------- Руки ----------
  h_curl_band: curl({}, [[2, 8], [8, 134]], band([4, 3])),
  h_curl_kettle: curl({}, [[8, 10], [12, 128]], kettle),
  h_triceps_floor: { box: FLOOR_BOX, caps: ['Руки согнуты', 'Руки прямые'], gear: ends, poses: [[192, 96], [184, 6]].map(arm => ({ ...FLOOR_LIE, arm })) },
  h_triceps_band: { box: [-75, -4, 150, 236], caps: ['Растяжение', 'Руки прямые'], gear: band([-32, 4]), poses: [[172, 118], [176, 6]].map(arm => ({ hip: [-4, 91], lean: 2, foot: [18, 8], foot2: [-28, 14], toe2: -30, arm, elbow: 1 })) },
  h_triceps_kettle: { box: OVER, caps: ['Растяжение', 'Руки прямые'], gear: (j, g) => { // держим за дужку, шар продолжает предплечье
    const [dx, dy] = [j.hand[0] - j.elbow[0], j.hand[1] - j.elbow[1]], part = 12 / Math.hypot(dx, dy);
    return { mid: g.dot([j.hand[0] + dx * part, j.hand[1] + dy * part], 9, 'disc blue'), front: g.dot(j.hand, 5, 'ring kb') };
  }, poses: [[170, 116], [176, 6]].map(arm => ({ ...STAND, arm })) },

  // ---------- Корпус ----------
  h_knee_dips: {
    box: [-80, -6, 160, 212], caps: ['Упор на прямых руках', 'Колени к груди'], gear: behind(g => g.line([[-40, 102], [40, 102]], 4) + g.post(-34, 102) + g.post(34, 102)),
    poses: [{ hip: [-3, 115], lean: 3, leg: [2, 6], ankle: 40, hand: [2, 107] }, { hip: [-6, 115], lean: 4, curl: 22, leg: [106, 104], ankle: 30, hand: [2, 107] }],
  },
  h_climber: {
    box: PLANK_BOX, caps: ['Одно колено к груди', 'Смена ног', 'Другое колено'], hold: 0, speed: 260,
    poses: [[[-88, 17], [-6, 17]], [[-46, 24], [-44, 25], 11], [[-6, 17], [-88, 17]]].map(([near, far, rise = 0]) => {
      const body = prone([-88, 17], 18, { hand: [38, 4] }), toe = ([x]) => x < -50 ? -72 : -50;
      return { ...body, hip: [body.hip[0], body.hip[1] + rise], lean: body.lean + rise * 0.8, foot: near, foot2: far, toe: toe(near), toe2: toe(far) };
    }),
  },

  // ---------- Для пульса ----------
  h_high_knees: { box: [-70, -6, 140, 206], caps: ['Одно колено', 'Другое колено'], hold: 0, speed: 260, poses: [0, 1].map(i => { const up = [[88, 96], 8, [-40, 88]], down = [[-4, 10], -24, [42, 92]], [a, b] = i ? [down, up] : [up, down]; return { hip: [0, 100], lean: 2, leg: a[0], ankle: a[1], arm: a[2], leg2: b[0], ankle2: b[1], arm2: b[2] }; }) },
  h_burpee_soft: {
    box: [-105, -6, 200, 206], caps: ['Стойка', 'Руки в пол', 'Упор лёжа', 'Ноги к рукам'], loop: true, hold: 200, speed: 520,
    poses: [{ ...STAND, arm: [2, 6] }, { hip: [-26, 40], lean: 62, foot: [0, 8], hand: [36, 4] }, prone([-88, 17], 18, { hand: [36, 4] }), { hip: [-26, 40], lean: 62, foot: [0, 8], toe: 0, hand: [36, 4] }],
  },
  h_thruster: {
    box: OVER, caps: ['Присед', 'Встал', 'Верх'], hold: 150, speed: 650, gear: ends,
    poses: [{ hip: [-15, 42], lean: 20, foot: [0, 8], grip: { e: [16, -20], h: [14, 6] } }, { hip: [-1, 92], foot: [0, 8], grip: { e: [16, -20], h: [14, 6] } }, { ...STAND, hand: [2, 195] }],
  },
  h_snatch_kettle: {
    box: [-80, -4, 160, 236], caps: ['Замах', 'Локоть назад', 'Гиря над головой'], hold: 150, speed: 600, gear: oneKettle,
    poses: [{ hip: [-32, 78], lean: 60, head: -20, foot: [-2, 8], hand: [-14, 60], arm2: [-30, 6] }, { hip: [0, 93], lean: -2, foot: [-2, 8], hand: [30, 136], arm2: [-30, 10] }, { ...STAND, foot: [-2, 8], hand: [2, 195], arm2: [-16, 12] }],
  },
};
