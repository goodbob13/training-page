// Рисует человека, который выполняет упражнение: позы, снаряды, работающие мышцы, движение между фазами.
// Координаты в сантиметрах: x вправо, y вверх, пол на нуле. Сбоку человек смотрит вправо.

const BONE = { shin: 42, thigh: 43, spine: 50, upper: 29, fore: 27 };
const rad = degrees => degrees * Math.PI / 180;
/** Направление: 0 вниз, 90 вперёд, 180 вверх, -90 назад. */
const dir = angle => [Math.sin(rad(angle)), -Math.cos(rad(angle))];
const move = ([x, y], angle, length) => { const [a, b] = dir(angle); return [x + a * length, y + b * length]; };
const angleOf = (from, to) => Math.atan2(to[0] - from[0], from[1] - to[1]) * 180 / Math.PI;
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const shift = (p, dx, dy) => [p[0] + dx, p[1] + dy];
const n = value => Math.round(value * 10) / 10;

export function mix(a, b, t) {
  if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * t;
  if (Array.isArray(a) && Array.isArray(b)) return a.map((x, i) => mix(x, b[i], t));
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    return Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(key => [key, key in a && key in b ? mix(a[key], b[key], t) : a[key] ?? b[key]]));
  }
  return t < 0.5 ? a : b;
}

// ---------- Скелет ----------
/** Сустав между двумя костями. bend: в какую сторону он сгибается. */
function joint(from, to, first, second, bend) {
  // Плечо и таз сами подаются за рукой и ногой, поэтому вытянутая конечность чуть длиннее костей
  const give = Math.min(1.12, Math.max(1, distance(from, to) / (first + second)));
  [first, second] = [first * give, second * give];
  const reach = Math.min(first + second - 0.05, Math.max(Math.abs(first - second) + 0.05, distance(from, to)));
  const open = Math.acos((first * first + reach * reach - second * second) / (2 * first * reach)) * 180 / Math.PI;
  const line = angleOf(from, to), middle = move(from, line - bend * open, first);
  return [middle, move(from, line, reach)];
}
/** Конечность: углы [первая кость, сгибание] либо точка, до которой надо дотянуться. */
function limb(from, target, angles, first, second, bend) {
  if (!angles) return joint(from, target, first, second, bend);
  const middle = move(from, angles[0], first);
  return [middle, move(middle, angles[0] + bend * angles[1], second)];
}

function sideJoints(p) {
  const { hip, lean = 0, curl = 0 } = p;
  // Позвоночник: дуга, у которой низ наклонён меньше, а верх больше
  const middle = move(hip, 180 - lean + curl / 2, BONE.spine / 2), shoulder = move(middle, 180 - lean - curl / 2, BONE.spine / 2);
  const chest = lean + curl / 2, neck = move(shoulder, 180 - chest - (p.head ?? 0) / 2, 9), head = move(neck, 180 - chest - (p.head ?? 0), 12);
  const [knee, foot] = limb(hip, p.foot, p.leg, BONE.thigh, BONE.shin, -(p.knee ?? 1));
  const [knee2, foot2] = limb(hip, p.foot2 ?? (p.foot && shift(p.foot, 4, 1.5)), p.leg2 ?? (p.foot2 ? null : p.leg), BONE.thigh, BONE.shin, -(p.knee2 ?? p.knee ?? 1));
  const at = move(shoulder, 180 - chest, -4);
  // Точки относительно плеча: x вперёд от груди, y вдоль корпуса вверх. Для рук, разведённых в стороны, они короче кости
  const own = ([x, y]) => { const c = Math.cos(rad(chest)), s = Math.sin(rad(chest)); return [at[0] + x * c + y * s, at[1] - x * s + y * c]; };
  const held = p.arms ?? (p.grip && { near: [own(p.grip.e), own(p.grip.h)], far: [own(shift(p.grip.e, 2, 1)), own(shift(p.grip.h, 2, 1))] });
  const [elbow, hand] = held ? held.near : limb(at, p.hand, p.arm, BONE.upper, BONE.fore, p.elbow ?? 1);
  const [elbow2, hand2] = held ? held.far : limb(at, p.hand2 ?? (p.hand && shift(p.hand, 3, 1)), p.arm2 ?? (p.hand2 ? null : p.arm), BONE.upper, BONE.fore, p.elbow2 ?? p.elbow ?? 1);
  // ankle: насколько вытянут носок относительно прямого угла с голенью
  const toe = p.toe ?? (p.ankle === undefined ? 0 : angleOf(knee, foot) - p.ankle), toe2 = p.toe2 ?? (p.ankle2 === undefined && p.ankle === undefined ? toe : angleOf(knee2, foot2) - (p.ankle2 ?? p.ankle));
  return { ...p, hip, middle, shoulder, at, neck, head, chest, knee, foot, knee2, foot2, elbow, hand, elbow2, hand2, toe, toe2 };
}

function frontJoints(p) {
  const { hip, lean = 0 } = p, up = 180 - lean, shoulder = move(hip, up, p.spine ?? BONE.spine);
  const side = (s, key) => {
    const own = p[key] ?? {}, get = name => own[name] ?? (p[name] && [2 * hip[0] * (s < 0) + s * p[name][0], p[name][1]]);
    const at = move(move(shoulder, up - 90 * s, 18), up, -3 + (own.shrug ?? p.shrug ?? 0)), leg = move(hip, up - 90 * s, 8.5);
    return { at, leg, elbow: get('elbow'), hand: get('hand'), knee: get('knee'), foot: get('foot') };
  };
  return { ...p, hip, shoulder, head: move(shoulder, up - (p.head ?? 0), 21), nod: p.head, right: side(1, 'r'), left: side(-1, 'l') };
}
export const joints = pose => pose.front ? frontJoints(pose) : sideJoints(pose);

// ---------- Контуры ----------
/** Плавная замкнутая линия через точки. */
function smooth(points, closed = true) {
  const at = i => closed ? points[(i + points.length) % points.length] : points[Math.max(0, Math.min(points.length - 1, i))];
  let path = `M${n(points[0][0])} ${n(-points[0][1])}`;
  for (let i = 0; i < points.length - (closed ? 0 : 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    path += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(-b[1] - (c[1] - a[1]) / 6)} ${n(c[0] - (d[0] - b[0]) / 6)} ${n(-c[1] + (d[1] - b[1]) / 6)} ${n(c[0])} ${n(-c[1])}`;
  }
  return path + (closed ? 'Z' : '');
}
/** Точки вдоль кости: [доля длины, отступ вперёд]. */
function along(from, to, list) {
  const length = distance(from, to) || 1, ux = (to[0] - from[0]) / length, uy = (to[1] - from[1]) / length;
  return list.map(([part, off]) => [from[0] + ux * part * length - uy * off, from[1] + uy * part * length + ux * off]);
}
const shape = (points, cls) => `<path class="${cls}" d="${smooth(points)}"/>`;
const dot = ([x, y], r, cls) => `<circle class="${cls}" cx="${n(x)}" cy="${n(-y)}" r="${r}"/>`;

/** Кость с мышцами: front и back это профили [доля, ширина] спереди и сзади. */
function muscle(from, to, front, back, names, tone) {
  const f = along(from, to, front), b = along(from, to, back.map(([part, off]) => [part, -off]));
  const mid = along(from, to, [[1, 0], [0.5, 0.3], [0, 0]]);
  return shape([...f, ...[...b].reverse()], `body ${tone}`) + shape([...f, ...mid], `m ${names[0]} ${tone}`) + shape([...b, ...mid], `m ${names[1]} ${tone}`);
}
const THIGH = [[[0, 6], [0.2, 9.5], [0.5, 9], [0.82, 6.5], [1, 5]], [[0, 8], [0.25, 9], [0.55, 7.5], [0.85, 5], [1, 4.5]]];
const SHIN = [[[0, 5], [0.2, 4.6], [0.6, 3.6], [1, 3]], [[0, 4.5], [0.22, 7.6], [0.5, 5.6], [0.8, 3.2], [1, 3.2]]];
const UPPER = [[[0, 6], [0.35, 6.6], [0.65, 7], [1, 4]], [[0, 6], [0.35, 7.8], [0.7, 5.6], [1, 4]]];
const FORE = [[[0, 4.4], [0.25, 6], [0.7, 3.8], [1, 2.8]], [[0, 4.2], [0.25, 5.2], [0.7, 3.5], [1, 2.8]]];

function sideLeg(hip, knee, foot, toe, tone, flip) {
  const pair = p => flip ? [p[1], p[0]] : p, heel = move(foot, 0, 0), t = rad(toe);
  const at = (x, y) => [heel[0] + x * Math.cos(t) - y * Math.sin(t), heel[1] + x * Math.sin(t) + y * Math.cos(t)];
  return shape([at(-5, -1), at(-5.5, -7.5), at(6, -8), at(18, -8), at(19, -5), at(9, 0), at(3, 4), at(-3, 4)], `shoe ${tone}`)
    + muscle(knee, foot, ...pair(SHIN), ['shins', 'calves'], tone) + muscle(hip, knee, ...pair(THIGH), ['quads', 'hams'], tone);
}
function sideArm(at, elbow, hand, tone, bend, glove = true) {
  const [f, b] = bend < 0 ? [UPPER[1], UPPER[0]] : UPPER, names = bend < 0 ? ['triceps', 'biceps'] : ['biceps', 'triceps'];
  const ball = along(at, elbow, [[-0.24, 0], [-0.1, 7.4], [0.2, 8.4], [0.46, 1], [0.2, -8.4], [-0.1, -7.4]]);
  const top = along(at, elbow, [[-0.2, 0], [0.42, 0.5]]);
  const delts = bend < 0 ? ['reardelt', 'frontdelt'] : ['frontdelt', 'reardelt'];
  return muscle(at, elbow, f, b, names, tone) + muscle(elbow, hand, ...FORE, ['forearms', 'forearms'], tone) + (glove ? dot(hand, 4, `body skin ${tone}`) : '')
    + shape(ball, `body ${tone}`) + shape([top[0], ball[1], ball[2], top[1]], `m ${delts[0]} ${tone}`) + shape([top[0], ball[5], ball[4], top[1]], `m ${delts[1]} ${tone}`)
    + shape(along(at, elbow, [[-0.16, 0], [0, 3], [0.36, 0.4], [0, -3]]), `m sidedelt ${tone}`);
}

function sideTorso(j) {
  const spine = part => { const u = 1 - part; return [0, 1].map(i => u * u * j.hip[i] + 2 * u * part * (2 * j.middle[i] - (j.hip[i] + j.shoulder[i]) / 2) + part * part * j.shoulder[i]); };
  const edge = (part, off) => {
    const a = spine(Math.max(0, Math.min(0.95, part - 0.05))), b = spine(Math.max(0.05, Math.min(1, part + 0.05))), length = distance(a, b) || 1, p = spine(Math.max(0, Math.min(1, part)));
    const u = [(b[0] - a[0]) / length, (b[1] - a[1]) / length], extra = part < 0 ? part * 50 : part > 1 ? (part - 1) * 50 : 0;
    return [p[0] + u[1] * off + u[0] * extra, p[1] - u[0] * off + u[1] * extra];
  };
  const list = pairs => pairs.map(([part, off]) => edge(part, off));
  const front = [[-0.1, 8], [0.1, 9.5], [0.32, 9], [0.55, 11], [0.75, 15], [0.9, 13.5], [1.02, 5]];
  const back = [[1.06, -5], [0.92, -11.5], [0.7, -12.5], [0.45, -9.5], [0.25, -8], [0.08, -12], [-0.12, -13], [-0.26, -7]];
  return shape(list([...front, ...back]), 'body')
    + shape(list([[0.02, 9], [0.32, 8.9], [0.55, 10.9], [0.56, 4], [0.3, 2.5], [0.04, 3]]), 'm abs') + shape(list([[0.1, 2.5], [0.35, 2.5], [0.55, 3.5], [0.52, -2], [0.3, -3], [0.12, -3]]), 'm obliques')
    + shape(list([[0.58, 11.6], [0.75, 14.9], [0.9, 13.4], [0.97, 7.5], [0.85, 1], [0.62, 3]]), 'm chest')
    + shape(list([[0.4, -9], [0.58, -11.4], [0.78, -12.2], [0.85, -4], [0.62, 0], [0.45, -3]]), 'm lats') + shape(list([[0.72, -12.4], [0.92, -11.4], [1.0, -7.5], [0.92, -3], [0.76, -5.5]]), 'm upperback')
    + shape(list([[0.12, -9.5], [0.28, -7.4], [0.46, -8.3], [0.44, -4], [0.25, -3.4], [0.12, -5]]), 'm lowback')
    + shape(list([[0.13, -10.4], [0.02, -12.9], [-0.13, -12.9], [-0.25, -7], [-0.12, -1], [0.06, -2]]), 'm glutes');
}
function sideHead(j) {
  const tilt = angleOf(j.neck, j.head), at = (x, y) => { const [ux, uy] = dir(tilt); return [j.head[0] + ux * y - uy * x, j.head[1] + uy * y + ux * x]; };
  // x вперёд, y к макушке
  const f = (x, y) => at(-x, y), neck = along(j.shoulder, j.neck, [[-0.4, 0]])[0];
  return `<path class="body skin" d="${smooth([shift(neck, 0, 0), ...along(j.shoulder, j.head, [[0.1, -5.5], [0.6, -4.5], [0.6, 5], [0, 7.5]])])}"/>`
    + shape(along(j.shoulder, j.head, [[-0.05, 3], [0.5, 4.6], [0.1, 9], [-0.25, 9]]), 'm traps')
    + shape([f(0, 12), f(7, 10), f(9.6, 4), f(9.6, 1), f(11.6, -2), f(9.4, -4), f(8.6, -9), f(3, -10), f(-5, -6), f(-9, 1), f(-7, 9)], 'body skin')
    + shape([f(0, 12.6), f(7.6, 10.4), f(8.6, 6), f(2, 6.5), f(-2, 1), f(-5, -5), f(-9.6, 1), f(-7.4, 9.4)], 'hair')
    + shape([f(8.8, -1), f(10.6, -4), f(10, -13), f(4, -18), f(-1, -12), f(-1, -4), f(4, -4)], 'santa white')
    + shape([f(8.6, 6), f(7, 15), f(-1, 21), f(-12, 17), f(-15, 7), f(-11, 9), f(-9.6, 4)], 'santa red') + shape([f(10.6, 5), f(10, 9.4), f(-9, 6), f(-10.6, 1.4)], 'santa white') + dot(f(-15, 5), 3.6, 'santa white');
}

function frontBody(j) {
  const s = j.shoulder, h = j.hip, back = j.front === 'back';
  const at = (part, off) => along(h, s, [[part, -off]])[0], both = list => [...list.map(([p, o]) => at(p, o)), ...[...list].reverse().map(([p, o]) => at(p, -o))];
  const pair = (list, cls) => shape(list.map(([p, o]) => at(p, o)), cls) + shape(list.map(([p, o]) => at(p, -o)), cls);
  const torso = shape(both([[-0.16, 9], [-0.05, 15], [0.12, 13.5], [0.35, 12.5], [0.6, 15.5], [0.8, 18], [0.96, 17], [1.05, 7]]), 'body');
  const marks = back
    ? pair([[0.98, 1], [1.1, 4], [0.98, 13], [0.86, 9], [0.62, 1]], 'm traps') + pair([[0.88, 9.5], [0.9, 15], [0.74, 15], [0.62, 3], [0.68, 2.5]], 'm upperback')
      + pair([[0.72, 15.8], [0.55, 14.6], [0.3, 7], [0.24, 2], [0.56, 1.5], [0.66, 7]], 'm lats') + pair([[0.42, 1], [0.24, 2.5], [0.06, 5], [0.04, 1]], 'm lowback')
      + pair([[0.08, 2], [0.08, 11], [-0.06, 14], [-0.16, 8], [-0.14, 1.5]], 'm glutes')
    : pair([[1.02, 2], [1.09, 5], [0.98, 12]], 'm traps') + pair([[0.92, 1], [0.94, 11], [0.8, 16.5], [0.64, 12], [0.62, 1.5]], 'm chest')
      + pair([[0.58, 0.8], [0.58, 6], [0.3, 6], [0, 4], [-0.04, 0.8]], 'm abs') + pair([[0.12, 8.5], [0.12, 13.4], [-0.05, 15], [-0.13, 9]], 'm glutes') + pair([[0.55, 8], [0.58, 13.5], [0.34, 11.5], [0.12, 12.5], [0.2, 7.5]], 'm obliques');
  return torso + marks;
}
function frontLimbs(j, part) {
  const back = j.front === 'back';
  return [j.right, j.left].map((x, i) => {
    const out = i ? -1 : 1;
    if (part === 'legs') {
      if (!x.foot) return '';
      const toe = x.foot[0] + (i ? -1 : 1) * 4;
      return shape([[x.foot[0] - 4, x.foot[1] + 2], [x.foot[0] - 5, x.foot[1] - 7.5], [toe, x.foot[1] - 8.5], [x.foot[0] + 5, x.foot[1] - 7.5], [x.foot[0] + 4, x.foot[1] + 2]], 'shoe')
        + muscle(x.knee, x.foot, SHIN[1].map(([p, w]) => [p, w * 0.8]), SHIN[1].map(([p, w]) => [p, w * 0.75]), back ? ['calves', 'calves'] : ['shins', 'shins'], '')
        + muscle(x.leg, x.knee, THIGH[0], THIGH[1], back ? ['hams', 'hams'] : j.adduct ? (i ? ['adductors', 'quads'] : ['quads', 'adductors']) : ['quads', 'quads'], '');
    }
    const delt = along(x.at, x.elbow, [[-0.2, 1 * out], [-0.05, 7 * out], [0.22, 6.8 * out], [0.45, 1 * out], [0.2, -6 * out], [-0.05, -6 * out]]);
    return muscle(x.at, x.elbow, UPPER[0], UPPER[0], back ? ['triceps', 'triceps'] : ['biceps', 'biceps'], '') + muscle(x.elbow, x.hand, ...FORE, ['forearms', 'forearms'], '') + dot(x.hand, 4, 'body skin')
      + shape(delt, 'body') + shape([delt[0], delt[1], delt[2], delt[3]], 'm sidedelt') + shape([delt[0], delt[5], delt[4], delt[3]], `m ${back ? 'reardelt' : 'frontdelt'}`);
  }).join('');
}
function frontHead(j) {
  // Шея наклонена вместе с корпусом, голова ещё и сама
  const turned = (from, angle) => (x, y) => shift(from, x * Math.cos(rad(angle)) + y * Math.sin(rad(angle)), y * Math.cos(rad(angle)) - x * Math.sin(rad(angle)));
  const at = turned(j.head, (j.lean ?? 0) + (j.nod ?? 0)), neck = turned(j.shoulder, (j.lean ?? 0) + (j.nod ?? 0) / 3);
  return shape([neck(-6, -1), neck(-5, 12), neck(5, 12), neck(6, -1)], 'body skin')
    + shape([at(0, 12), at(7, 9), at(8.5, 1), at(5.5, -8), at(0, -10.5), at(-5.5, -8), at(-8.5, 1), at(-7, 9)], 'body skin')
    + (j.front === 'back' ? shape([at(0, 12.6), at(7.6, 9.4), at(8.8, 1), at(5, -5), at(-5, -5), at(-8.8, 1), at(-7.6, 9.4)], 'hair')
      : shape([at(0, 12.6), at(7.6, 9.4), at(8.6, 3), at(6, 6.4), at(0, 7.4), at(-6, 6.4), at(-8.6, 3), at(-7.6, 9.4)], 'hair') + shape([at(-8.4, -1), at(-4, -3.6), at(4, -3.6), at(8.4, -1), at(7, -12), at(0, -18), at(-7, -12)], 'santa white'))
    + shape([at(-9, 6), at(-7, 16), at(1, 22), at(12, 17), at(15, 7), at(10, 9), at(9, 6)], 'santa red') + shape([at(-10.4, 4), at(-9.6, 9), at(0, 10.4), at(9.6, 9), at(10.4, 4), at(0, 5.6)], 'santa white') + dot(at(15, 5), 3.6, 'santa white');
}

// ---------- Снаряды ----------
const line = (points, width, cls = 'steel') => `<polyline class="${cls}" fill="none" stroke-width="${width}" points="${points.map(([x, y]) => `${n(x)},${n(-y)}`).join(' ')}"/>`;
const rect = (x, y, w, h, cls, r = 2) => `<rect class="${cls}" x="${n(x)}" y="${n(-y - h)}" width="${n(w)}" height="${n(h)}" rx="${r}"/>`;
const along2 = (p, angle, a) => [move(p, angle, a), move(p, angle, -a)];

/** Из этих деталей складываются упражнения. Каждая возвращает рисунок. */
export const gear = {
  line, rect,
  pad: (a, b, width = 7) => line([a, b], width, 'pad'),
  cable: (...points) => line(points, 1.3, 'cable'),
  curve: (...points) => `<path class="cable" fill="none" stroke-width="1.3" d="${smooth(points, false)}"/>`,
  dash: (...points) => line(points, 1.2, 'path'),
  post: (x, top, from = 0) => line([[x, from], [x, top]], 4),
  dot: (p, r, cls = 'steel-f') => dot(p, r, cls),
  /** Диск штанги, вид с торца. */
  plate: (p, r = 22.5, cls = 'red') => dot(p, r, `disc ${cls}`) + dot(p, r * 0.72, 'ring') + dot(p, 5, 'hub'),
  hub: p => dot(p, 2.6, 'hub'),
  /** Штанга или гантель, вид спереди. */
  bar: (y, half = 62, x = 0, r = 22.5) => line([[x - half, y], [x + half, y]], 2.4) + [-1, 1].map(s => rect(x + s * (half - 12) - 2.5, y - r, 5, 2 * r, 'disc red') + rect(x + s * (half - 6) - 2, y - r * 0.7, 4, r * 1.4, 'disc blue')).join(''),
  bell: (p, angle = 90, size = 1) => {
    const [a, b] = along2(p, angle, 9 * size);
    return line([a, b], 2.6) + line(along2(a, angle, 2.6), 11 * size, 'disc-l') + line(along2(b, angle, 2.6), 11 * size, 'disc-l');
  },
  /** Гантель с торца. */
  end: p => dot(p, 7, 'disc blue') + dot(p, 2.4, 'hub'),
  kettle: p => `<path class="ring kb" d="M${n(p[0] - 5)} ${n(-p[1] + 7)}q-1 -9 5 -9t5 9"/>` + dot(shift(p, 0, -13), 8.5, 'disc blue'),
  ball: (p, r = 11) => dot(p, r, 'disc blue') + dot(p, r * 0.7, 'ring'),
  sack: (p, angle = 90) => line(along2(p, angle, 16), 21, 'sack') + line(along2(shift(p, 0, 0), angle, 16), 1.2, 'cable'),
};

// ---------- Кадр ----------
function frame(view, pose) {
  const j = joints(pose), parts = view.gear?.(j, gear) ?? {};
  const floor = view.floor === false ? '' : line([[-200, 0], [300, 0]], 1.6, 'floor');
  if (pose.front) return floor + (parts.back ?? '') + (parts.armsBehind ? frontLimbs(j, 'arms') : '') + frontLimbs(j, 'legs') + (pose.front === 'back' ? frontHead(j) + frontBody(j) : frontBody(j) + frontHead(j)) + (parts.mid ?? '') + (parts.armsBehind ? '' : frontLimbs(j, 'arms')) + (parts.front ?? '');
  const { toe, toe2 } = j, bend = pose.elbow ?? 1;
  return floor + (parts.back ?? '') + sideArm(j.at, j.elbow2, j.hand2, 'far', pose.elbow2 ?? bend) + sideLeg(j.hip, j.knee2, j.foot2, toe2, 'far', pose.knee2 < 0)
    + (parts.mid ?? '') + sideHead(j) + sideTorso(j) + sideLeg(j.hip, j.knee, j.foot, toe, '', pose.knee < 0) + (parts.leg ?? '') + sideArm(j.at, j.elbow, j.hand, '', bend) + (parts.front ?? '');
}

/** Рисунок позы в момент t: 0 это первая фаза, 1 вторая и так далее. */
export function draw(view, t) {
  const last = view.poses.length - 1, i = Math.min(last, Math.floor(t)), next = Math.min(last, i + 1);
  if (i === next || t === i) return frame(view, view.poses[i]);
  // Чего нет в одной из поз, берём по умолчанию, иначе при движении был бы скачок
  const full = p => p.front ? p : { lean: 0, curl: 0, head: 0, ...p, ...(p.ankle === undefined && { toe: p.toe ?? 0, toe2: p.toe2 ?? p.toe ?? 0 }) };
  let [a, b] = [full(view.poses[i]), full(view.poses[next])];
  if (!a.front && (a.ankle === undefined) !== (b.ankle === undefined)) [a, b] = [a, b].map(p => { const j = joints(p); return { ...p, ankle: undefined, ankle2: undefined, toe: j.toe, toe2: j.toe2 }; });
  // Одна поза задана хватом, другая точкой или углами: ведём сами суставы
  const kind = p => p.front ? '' : p.grip ? 'grip' : p.arm ? 'arm' : 'hand', far = p => p.front ? '' : `${!!p.hand2}${!!p.arm2}`;
  if (kind(a) !== kind(b) || far(a) !== far(b)) [a, b] = [a, b].map(p => { const j = joints(p); return { ...p, arms: { near: [j.elbow, j.hand], far: [j.elbow2, j.hand2] } }; });
  const legs = p => p.front ? '' : `${!!p.leg}${!!p.foot2}${!!p.leg2}`;
  if (legs(a) !== legs(b)) [a, b] = [a, b].map(p => { const j = joints(p); return { ...p, leg: null, leg2: null, foot: j.foot, foot2: j.foot2 }; });
  return frame(view, mix(a, b, t - i));
}

/** Готовый SVG. work: {мышца: 1 основная или 2 помогающая}. */
export function figure(view, t, work, label) {
  const [x, y, w, h] = view.box;
  return `<svg class="fig ${Object.entries(work).map(([name, rank]) => `${rank === 1 ? 'main' : 'help'}-${name}`).join(' ')}" viewBox="${x} ${-y - h} ${w} ${h}" role="img" aria-label="${label}"><g>${draw(view, t)}</g></svg>`;
}

const ease = x => x * x * (3 - 2 * x);
/** Время в мс → фаза. В каждой фазе короткая остановка; в конце движение идёт обратно, а у view.loop начинается сначала.
 *  view.cycle: последняя фаза совпадает с первой, возврат не нужен. */
export function phaseAt(view, ms) {
  const last = view.poses.length - 1, hold = view.hold ?? 500, go = view.speed ?? 1100;
  if (!last) return 0;
  const order = view.loop ? [...view.poses.keys()] : [...view.poses.keys(), ...Array.from({ length: Math.max(0, last - 1) }, (_, i) => last - 1 - i)];
  const legs = order.map((from, i) => ({ from, to: order[(i + 1) % order.length] }));
  if (view.cycle) legs.pop();
  let rest = ms % (legs.length * (hold + go));
  for (const { from, to } of legs) {
    if (rest < hold) return from;
    rest -= hold;
    if (rest < go) return view.loop && to < from ? (rest < go / 2 ? from : to) : from + (to - from) * ease(rest / go);
    rest -= go;
  }
  return 0;
}
