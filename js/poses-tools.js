// Общие заготовки поз и снарядов для poses.js и poses-home.js.

export const STAND = { hip: [0, 93], foot: [0, 8] };
export const TALL = [-70, -6, 140, 200], OVER = [-70, -6, 140, 232], LIE = [-95, -6, 180, 166];
export const REAR = { e: [-9, -20], h: [-7, 4] };      // гриф на спине
export const RACK = { e: [25, -9], h: [11, 5] };       // гриф на груди
export const cos = a => Math.cos(a * Math.PI / 180), sin = a => Math.sin(a * Math.PI / 180);
/** Щиколотка, если носок стоит в точке ball, а стопа повёрнута на toe. */
export const onToes = ([x, y], toe) => [x - 17 * cos(toe) - 8 * sin(toe), y - 17 * sin(toe) + 8 * cos(toe)];
/** Тело прямой линией от стоп: лицом вниз (prone) и лицом вверх (supine). */
export const prone = (foot, a, more) => ({ foot, hip: [foot[0] + 84 * cos(a), foot[1] + 84 * sin(a)], lean: 90 - a, toe: -72, ...more });
export const supine = (foot, a, more) => ({ foot, hip: [foot[0] - 84 * cos(a), foot[1] + 84 * sin(a)], lean: a - 90, toe: 60, ...more });

// ---------- Снаряды ----------
export const inHand = (r = 22.5) => (j, g) => ({ back: g.plate(j.hand, r), front: g.hub(j.hand) });
export const nape = j => [j.at[0] - 9 * cos(j.chest) + 5 * sin(j.chest), j.at[1] + 9 * sin(j.chest) + 5 * cos(j.chest)];
export const onNape = (j, g) => ({ back: g.plate(nape(j)), front: g.hub(nape(j)) });
export const bells = angle => (j, g) => ({ mid: g.bell(j.hand2, angle), front: g.bell(j.hand, angle) });
export const ends = (j, g) => ({ mid: g.end(j.hand2), front: g.end(j.hand) });
export const bench = (g, x = -62, w = 104, y = 41) => g.pad([x, y], [x + w, y]) + g.line([[x + 12, y - 4], [x + 12, 0]], 4) + g.line([[x + w - 12, y - 4], [x + w - 12, 0]], 4);
export const incline = g => g.pad([4, 41], [34, 41]) + g.pad([4, 45], [-44, 73]) + g.line([[20, 37], [20, 0]], 4) + g.line([[-26, 58], [-26, 0]], 4) + g.line([[-40, 1], [34, 1]], 3);
export const chair = (g, back = 100) => g.pad([-14, 41], [22, 41]) + g.pad([-14, 48], [-20, back]) + g.line([[4, 37], [4, 0]], 4) + g.line([[-16, 1], [22, 1]], 3);
export const both = (...parts) => (j, g) => { const all = parts.map(part => part(j, g)), sum = key => all.map(x => x[key] ?? '').join(''); return { back: sum('back'), mid: sum('mid'), front: sum('front') }; };
export const behind = make => (j, g) => ({ back: make(g, j) });
export const box = (x, w, h) => behind(g => g.rect(x, 0, w, h, 'wood'));
export const cableFrom = (point, more) => (j, g) => ({ back: g.post(point[0] + (point[0] > 0 ? 5 : -5), 205) + (more?.(g, j) ?? ''), front: g.cable(j.hand, point) + g.dot(point, 4) });
export const pullBar = y => behind(g => g.line([[-70, y], [70, y]], 3.4));
export const rings = (top, mark = 'hand') => (j, g) => ({ mid: g.cable(j.hand2, [j.hand2[0], top]), front: g.cable([j[mark][0], j[mark][1] + 7], [j[mark][0], top]) + `<circle class="ring wood-l" cx="${j.hand[0]}" cy="${-j.hand[1]}" r="8"/>` });

// ---------- Семейства ----------
export const squat = (hold, { gear = onNape, deep = {}, up = {}, box: view = TALL, caps = ['Стойка', 'Нижняя точка'] } = {}) => ({
  box: view, caps, gear, poses: [{ hip: [-1, 92], lean: 4, foot: [0, 8], ...hold, ...up }, { hip: [-22, 44], lean: 38, head: -14, foot: [0, 8], ...hold, ...deep }],
});
export const press = (top, bottom, gear, caps = ['Верх', 'Гриф на груди']) => ({ box: LIE, caps, gear, poses: [top, bottom].map(hand => ({ hip: [22, 54], lean: -90, head: 6, foot: [58, 8], hand })) });
export const hinge = (down, gear, caps = ['Стойка', 'Растяжение'], up = {}) => ({ box: [-70, -6, 158, 200], caps, gear, poses: [{ hip: [-3, 92], foot: [-3, 8], arm: [3, 3], ...up }, { hip: [-31, 85], lean: 72, head: -14, foot: [-3, 8], hand: [6, 46], ...down }] });
export const PULL = { hip: [-33, 58], lean: 54, head: -20, foot: [-7, 8], hand: [2, 24] };
export const LOCK = { hip: [-6, 93], lean: 0, foot: [-7, 8], hand: [2, 84] };
export const pull = (start, end, gear = inHand(), caps = ['Старт', 'Вверху']) => ({ box: TALL, caps, gear, poses: [{ ...PULL, ...start }, { ...LOCK, ...end }] });
export const curl = (body, up, gear, view = TALL) => ({ box: view, caps: ['Руки выпрямлены', 'Верхняя точка'], gear, poses: up.map(arm => ({ ...STAND, ...body, arm })) });
export const front = (body, a, b, gear, caps, view = [-90, -6, 180, 200]) => ({ box: view, caps, gear, poses: [a, b].map(arms => ({ front: 'front', hip: [0, 93], foot: [13, 8], knee: [12, 51], ...body, ...arms })) });
export const SEAT = { hip: [0, 52], foot: [16, 8], knee: [16, 47] }; // сидя, вид спереди
export const LUNGE = { hip: [0, 52], lean: 12, foot: [26, 8], foot2: [-42, 21], toe2: -58 };
export const walk = (hold, gear, view = TALL) => ({
  box: view, caps: ['Шаг', 'Другая нога'], hold: 0, speed: 700, gear,
  poses: [{ hip: [0, 91], lean: 3, ...hold, foot: [20, 9], toe: 12, foot2: [-24, 14], toe2: -28 }, { hip: [0, 91], lean: 3, ...hold, foot: [-24, 14], toe: -28, foot2: [20, 9], toe2: 12 }],
});
export const FLOOR = { ...PULL, hip: [-31, 50], lean: 44 };          // старт рывка и взятия
export const TOES = { hip: [2, 98], lean: -6, foot: onToes([17, 0], -35), toe: -35 }; // полное выпрямление
export const kneel = { leg: [0, 88], ankle: 60 };

/** Удержание: только первая поза. */
export const first = view => ({ ...view, poses: view.poses.slice(0, 1) });
