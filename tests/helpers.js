import { readFileSync } from 'node:fs';
import { Catalog } from '../js/catalog.js';
import { Coach } from '../js/coach.js';
import { emptyState } from '../js/store.js';

export const catalog = new Catalog();
for (const sport of ['bb', 'up', 'pl', 'cf', 'hm']) catalog.add(sport, JSON.parse(readFileSync(new URL(`../data/${sport}.json`, import.meta.url))));
export const programs = ['pl', 'cf', 'bb', 'up'].flatMap(sport => catalog.sport(sport).programs);
export const homePrograms = catalog.sport('hm').programs;

/** Тренер с дневником в памяти и часами, которые можно переводить. */
export function newCoach(user = {}) {
  const store = { state: emptyState(), save() {} }, clock = { now: Date.UTC(2026, 11, 25, 12) };
  const coach = new Coach(store, catalog, () => clock.now);
  const year = 365.25 * 864e5;
  store.state.user = { sex: 'male', birth: 1996, since: clock.now - 3 * year, weight: 82.5, step: 2.5, ...user };
  return { coach, clock };
}
