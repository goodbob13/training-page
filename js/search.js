// Поиск по названиям, который прощает опечатки: «жм лжа» находит «Жим лёжа».
// Каждое слово запроса ищем среди слов названия: целиком, как начало слова, как слово с ошибкой.

const GOOD = 0.5;            // слово запроса хуже этого не считаем найденным
const TYPO = 0.9;            // лучший ответ хуже этого: в запросе, скорее всего, ошибка
export const SMALL = new Set(['с', 'со', 'в', 'во', 'на', 'к', 'ко', 'из', 'за', 'от', 'до', 'по', 'и', 'у', 'для']);
const VOWELS = /[аеиоуыэюяaeiouy]/g;
const KEYS = { latin: "qwertyuiop[]asdfghjkl;'zxcvbnm,.`", russian: 'йцукенгшщзхъфывапролджэячсмитьбюё' };

export const words = text => text.toLowerCase().replace(/ё/g, 'е').split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** Набрано в другой раскладке: «;bv kt;f» → «жим лежа». */
export function switchLayout(text) {
  const [from, to] = /[а-яё]/i.test(text) ? [KEYS.russian, KEYS.latin] : [KEYS.latin, KEYS.russian];
  return [...text.toLowerCase()].map(c => from.includes(c) ? to[from.indexOf(c)] : c).join('');
}

/** Сколько правок отделяет слова: лишняя, пропущенная или другая буква, две соседние местами. */
export function edits(a, b) {
  let before = [], last = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    [before, last] = [last, row];
  }
  return last[b.length];
}

/** Похожесть слова запроса на слово названия, от 0 до 1. */
export function similar(asked, word) {
  if (asked === word) return 1;
  if (word.startsWith(asked)) return 0.93 + 0.06 * asked.length / word.length;
  if (asked.length < 2 || /\d/.test(asked)) return 0;
  // «приседа» и «присед»: разные окончания
  if (asked.length > 4 && word.length > 3 && asked.length - word.length <= 3 && asked.startsWith(word)) return 0.92;
  if (asked.length > 3 && word.includes(asked)) return 0.8;
  const allowed = asked.length < 5 ? 1 : asked.length < 8 ? 2 : 3;
  // Слово могло быть не дописано, поэтому сравниваем и с его началом
  const whole = edits(asked, word), start = word.length > asked.length + 1 ? Math.min(...[-1, 0, 1].map(d => edits(asked, word.slice(0, asked.length + d)))) + 0.35 : Infinity;
  const mistakes = Math.min(whole, start);
  let score = mistakes <= allowed + 0.35 ? 0.88 - 0.55 * mistakes / Math.max(asked.length, 3) : 0;
  if (asked[0] !== word[0]) score -= 0.12;
  // Пропущены одни гласные: «жм», «пдтгвн»
  const bones = asked.replace(VOWELS, ''), own = word.replace(VOWELS, '');
  if (bones.length > 1 && bones === own) score = Math.max(score, 0.82);
  else if (bones === asked && bones.length > 2 && own.startsWith(bones)) score = Math.max(score, 0.74);
  return Math.max(0, score);
}

/** Насколько название отвечает запросу. */
function match(asked, name) {
  let sum = 0;
  const used = new Set();
  for (const word of asked) {
    let best = 0, at = -1;
    name.forEach((own, i) => { const score = similar(word, own) - (used.has(i) ? 0.4 : 0); if (score > best) [best, at] = [score, i]; });
    if (best < GOOD) return 0;
    used.add(at);
    sum += best;
  }
  return sum / asked.length;
}

/** names(item): [[название, вес от 0 до 1], …]. Заранее разбирает названия на слова. */
export function index(items, names) {
  return items.map((item, order) => ({ item, order, names: names(item).filter(([text]) => text).map(([text, weight]) => {
    const own = words(text);
    return { own, joined: own.join(''), weight };
  }) }));
}

function rank(entries, query) {
  const all = words(query), main = all.filter(x => !SMALL.has(x)), asked = main.length ? main : all, joined = all.join('');
  if (!asked.length) return [];
  return entries.map(entry => {
    let score = 0, order = 0;
    for (const name of entry.names) {
      let found = match(asked, name.own);
      // Слитно или через дефис: «жимлежа», «гоблетприсед»
      if (joined.length > 5) found = Math.max(found, similar(joined, name.joined) - 0.03);
      if (!found) continue;
      // Чем меньше в названии лишних слов, тем оно ближе к запросу
      const extra = name.own.filter(x => !SMALL.has(x)).length - asked.length, total = found * name.weight - 0.02 * Math.max(0, extra);
      if (total > order) [score, order] = [found, total];
    }
    return { item: entry.item, score, order, place: entry.order };
  }).filter(x => x.score).sort((a, b) => b.order - a.order || a.place - b.place);
}

/** Возвращает { items, typo }: найденное по убыванию сходства и признак, что запрос пришлось исправлять. */
export function search(entries, query) {
  let found = rank(entries, query);
  if (!found.length || found[0].score < 0.7) {
    const other = rank(entries, switchLayout(query));
    if (other.length && other[0].score > (found[0]?.score ?? 0)) return { items: other.map(x => x.item), typo: true };
  }
  // Слабые совпадения рядом с хорошими только путают
  const top = found[0]?.score ?? 0;
  found = found.filter(x => x.score >= Math.min(0.9, top - 0.12));
  return { items: found.map(x => x.item), typo: top > 0 && top < TYPO };
}
