// Загрузка файлов из data/. Зависший запрос прерываем: иначе экран ждал бы вечно, а кнопка «Попробовать ещё раз» не появилась.
const HUNG = 60e3;

export async function loadJson(path) {
  const answer = await fetch(path, { signal: AbortSignal.timeout?.(HUNG) });
  if (!answer.ok) throw new Error(`${path}: ${answer.status}`);
  return answer.json();
}
