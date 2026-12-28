// Русские слова с ошибками: окончания, похожее звучание, латиница, пропущенные буквы.
// Поиск по базе сравнивает названия (js/search.js), а здесь сравниваются слова живого запроса: «для начинающих», «трёх дней».
import { edits } from './search.js';

export const CLOSE = 0.74; // слова с меньшей похожестью считаем разными

const ENDINGS = new Set(['', ...'а я о е ы и у ю ь й ой ей ою ею ом ем ам ям ах ях ов ев ый ий ая яя ое ее ые ие ую юю ых их ым им ого его ому ему ыми ими ами ями ия ию ии ией иям иях иями ья ью ье'.split(' ')]);
const SOUNDS = { о: 'а', э: 'и', е: 'и', ы: 'и', я: 'и', й: 'и', ю: 'у', б: 'п', в: 'ф', г: 'к', д: 'т', ж: 'ш', щ: 'ш', з: 'с', ц: 'с', ь: '', ъ: '' };
const LATIN = { shch: 'щ', sch: 'ш', tch: 'ч', zh: 'ж', kh: 'х', ch: 'ч', sh: 'ш', ts: 'ц', ya: 'я', ja: 'я', yu: 'ю', ju: 'ю', yo: 'е', jo: 'е', ph: 'ф', th: 'т', ck: 'к', ee: 'и', oo: 'у',
  a: 'а', b: 'б', c: 'к', d: 'д', e: 'е', f: 'ф', g: 'г', h: 'х', i: 'и', j: 'й', k: 'к', l: 'л', m: 'м', n: 'н', o: 'о', p: 'п', q: 'к', r: 'р', s: 'с', t: 'т', u: 'у', v: 'в', w: 'в', x: 'кс', y: 'й', z: 'з' };

export const isLatin = word => /^[a-z]+$/.test(word);
export const toRussian = word => word.replace(new RegExp(Object.keys(LATIN).join('|'), 'g'), x => LATIN[x]);
/** Слова повторяются, поэтому посчитанное запоминаем. */
function memo(count) {
  const known = new Map();
  return word => {
    let value = known.get(word);
    if (value === undefined) {
      if (known.size > 20000) known.clear();
      known.set(word, value = count(word));
    }
    return value;
  };
}
/** Как слово звучит: «галавинский» и «головинский» дают одно и то же. Первую букву путают редко, поэтому «бег» и «пик» разные. */
export const sound = memo(word => [...word].map((c, i) => !i && /[бвгд]/.test(c) ? c : SOUNDS[c] ?? c).join('').replace(/(.)\1+/g, '$1'));
const bones = memo(word => word.replace(/[аеиоуыэюяьй]/g, ''));

/** Одно слово в разных формах: «грудь» и «груди», «начинающий» и «начинающих». */
export function sameWord(a, b) {
  let common = 0;
  while (common < a.length && a[common] === b[common]) common++;
  for (let cut = common; cut >= 3 && cut >= common - 2; cut--) if (ENDINGS.has(a.slice(cut)) && ENDINGS.has(b.slice(cut))) return true;
  return false;
}

/** Слово без окончания. */
export const root = memo(word => {
  for (let cut = 3; cut < word.length; cut++) if (ENDINGS.has(word.slice(cut))) return word.slice(0, cut);
  return word;
});

const allowed = length => length < 4 ? 0 : length < 6 ? 1 : length < 9 ? 2 : 3;

/** Похожесть слова запроса на слово словаря, от 0 до 1. typing: слово последнее, его могли не дописать. */
export function alike(asked, word, typing = false) {
  if (asked === word) return 1;
  if (/\d/.test(asked) || /\d/.test(word)) return 0;
  if (isLatin(asked) && !isLatin(word)) return 0.97 * alike(toRussian(asked), word, typing);
  if (sameWord(asked, word)) return 0.98;
  const heard = sound(asked), own = sound(word);
  let best = 0;
  if (heard === own && own.length > 2) best = own.length > 3 ? 0.93 : 0.86;
  if (word.startsWith(asked) && asked.length >= (typing ? 2 : 4)) best = Math.max(best, (typing ? 0.88 : 0.82) + 0.08 * asked.length / word.length);
  if (best) return best;
  // Пропущены гласные: «жм», «лжа», «бцпс»
  if (asked.length < word.length && bones(asked).length > 1 && bones(asked) === bones(word)) return 0.82;
  const length = Math.min(asked.length, word.length), most = allowed(length);
  const swapped = length === 3 && asked.length === word.length && [...asked].sort().join('') === [...word].sort().join('');
  if (swapped) return 0.8;
  if (!most || Math.abs(asked.length - word.length) > most + 1) return typing ? started(asked, word) : 0;
  if (!related(heard, own, most)) return typing ? started(asked, word) : 0;
  const mistakes = Math.min(edits(asked, word), edits(root(asked), root(word)) + 0.1, edits(heard, own) + 0.4);
  if (mistakes > most + 0.1) return typing ? started(asked, word) : 0;
  return Math.max(0.93 - 0.45 * mistakes / length - (heard[0] === own[0] ? 0 : 0.07), 0);
}

/** Быстрая проверка перед долгой: сколько букв одного слова вообще нет в другом. */
function related(a, b, most) {
  let lost = 0;
  for (const c of a) if (!b.includes(c) && ++lost > most) return false;
  return true;
}

/** Недописанное слово с одной ошибкой: «падтяг». */
function started(asked, word) {
  if (asked.length < 5 || word.length <= asked.length) return 0;
  const heard = sound(asked), own = sound(word);
  return own.startsWith(heard) ? 0.86 : asked.length > 5 && edits(heard, own.slice(0, heard.length)) <= 1 ? 0.76 : 0;
}
