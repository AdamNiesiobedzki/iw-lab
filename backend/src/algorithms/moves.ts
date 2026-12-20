import { EPS, Plan, Problem, Stop, deliveredIds, tripDistance, tripParcelCount } from './model';

/** Najlepsze miejsce wstawienia grupy paczek spod jednego adresu. */
export interface Insertion {
  /** Indeks kursu; równy plan.length oznacza nowy kurs. */
  trip: number;
  /** Pozycja w kursie (dla mergeStop – indeks istniejącego postoju). */
  position: number;
  /** Czy paczki dołączamy do istniejącego postoju pod tym samym adresem. */
  mergeStop: boolean;
  deltaKm: number;
  deltaMinutes: number;
  deltaProfit: number;
}

export function totalMinutes(problem: Problem, plan: Plan): number {
  let km = 0;
  let n = 0;
  for (const trip of plan) {
    km += tripDistance(problem, trip);
    n += tripParcelCount(trip);
  }
  return km * problem.minutesPerKm + n * problem.deliveryMinutes;
}

/**
 * Najtańsze (najkrótsze) dopuszczalne wstawienie paczek `parcelIds` spod adresu `addressId`.
 * Dla ustalonego zbioru paczek minimalizacja dodatkowych km jednocześnie maksymalizuje zysk
 * i minimalizuje czas, więc kryterium jest jednoznaczne.
 * @param usedMinutes aktualny czas dnia planu
 * @param skipTrip kurs pominięty (np. ten, z którego paczki właśnie wyjęto)
 */
export function bestInsertion(
  problem: Problem,
  plan: Plan,
  addressId: number,
  parcelIds: number[],
  usedMinutes: number,
  skipTrip = -1,
): Insertion | null {
  const k = parcelIds.length;
  if (k === 0 || k > problem.capacity) return null;
  let premium = 0;
  for (const id of parcelIds) premium += problem.premium(id);

  let best: Insertion | null = null;
  const consider = (trip: number, position: number, mergeStop: boolean, deltaKm: number) => {
    if (best && deltaKm >= best.deltaKm - EPS) return;
    const deltaMinutes = deltaKm * problem.minutesPerKm + k * problem.deliveryMinutes;
    if (usedMinutes + deltaMinutes > problem.timeLimit + EPS) return;
    best = { trip, position, mergeStop, deltaKm, deltaMinutes, deltaProfit: premium - deltaKm * problem.fuelCostPerKm };
  };

  plan.forEach((trip, t) => {
    if (t === skipTrip || tripParcelCount(trip) + k > problem.capacity) return;
    const existing = trip.findIndex((s) => s.addressId === addressId);
    if (existing >= 0) {
      consider(t, existing, true, 0);
      return;
    }
    let prev: number | null = null;
    for (let i = 0; i <= trip.length; i++) {
      const next = i < trip.length ? trip[i].addressId : null;
      consider(t, i, false, problem.dist(prev, addressId) + problem.dist(addressId, next) - problem.dist(prev, next));
      prev = next;
    }
  });
  consider(plan.length, 0, false, 2 * problem.dist(null, addressId));
  return best;
}

export function applyInsertion(plan: Plan, ins: Insertion, addressId: number, parcelIds: number[]): void {
  if (ins.trip === plan.length) {
    plan.push([{ addressId, parcelIds: [...parcelIds] }]);
  } else if (ins.mergeStop) {
    plan[ins.trip][ins.position].parcelIds.push(...parcelIds);
  } else {
    plan[ins.trip].splice(ins.position, 0, { addressId, parcelIds: [...parcelIds] });
  }
}

/** Niedostarczone paczki pogrupowane po adresie, malejąco po premii. */
export function unassignedByAddress(problem: Problem, plan: Plan): Map<number, number[]> {
  const delivered = deliveredIds(plan);
  const out = new Map<number, number[]>();
  for (const [addressId, parcels] of problem.parcelsByAddress) {
    const ids = parcels.filter((p) => !delivered.has(p.id)).map((p) => p.id);
    if (ids.length > 0) out.set(addressId, ids);
  }
  return out;
}

/**
 * Zachłanne dokładanie paczek: w każdym kroku wybiera grupę k najdroższych wolnych paczek spod
 * jednego adresu o najlepszym stosunku przyrostu zysku do przyrostu czasu. Kończy, gdy żadne
 * wstawienie nie zwiększa zysku albo nie mieści się w limitach.
 */
export function greedyFill(problem: Problem, plan: Plan): boolean {
  let changed = false;
  let used = totalMinutes(problem, plan);
  for (;;) {
    let best: { ins: Insertion; addressId: number; ids: number[]; score: number } | null = null;
    for (const [addressId, free] of unassignedByAddress(problem, plan)) {
      const maxK = Math.min(free.length, problem.capacity);
      for (let k = 1; k <= maxK; k++) {
        const ids = free.slice(0, k);
        const ins = bestInsertion(problem, plan, addressId, ids, used);
        if (!ins || ins.deltaProfit <= EPS) continue;
        const score = ins.deltaMinutes > EPS ? ins.deltaProfit / ins.deltaMinutes : Infinity;
        if (!best || score > best.score + EPS || (Math.abs(score - best.score) <= EPS && ins.deltaProfit > best.ins.deltaProfit)) {
          best = { ins, addressId, ids, score };
        }
      }
    }
    if (!best) return changed;
    applyInsertion(plan, best.ins, best.addressId, best.ids);
    used += best.ins.deltaMinutes;
    changed = true;
  }
}

/** 2-opt w obrębie jednego kursu (magazyn traktowany jako stały początek i koniec). */
export function twoOpt(problem: Problem, trip: Stop[]): boolean {
  let improvedAny = false;
  let improved = true;
  const id = (i: number) => (i < 0 || i >= trip.length ? null : trip[i].addressId);
  while (improved) {
    improved = false;
    for (let i = 0; i < trip.length - 1; i++) {
      for (let j = i + 1; j < trip.length; j++) {
        const a = id(i - 1), b = id(i), c = id(j), d = id(j + 1);
        const delta = problem.dist(a, c) + problem.dist(b, d) - problem.dist(a, b) - problem.dist(c, d);
        if (delta < -1e-7) {
          reverse(trip, i, j);
          improved = improvedAny = true;
        }
      }
    }
  }
  return improvedAny;
}

export function reverse<T>(arr: T[], i: number, j: number): void {
  while (i < j) {
    [arr[i], arr[j]] = [arr[j], arr[i]];
    i++;
    j--;
  }
}

/** Oszczędność km po usunięciu postoju `s` z kursu. */
export function removalSavingKm(problem: Problem, trip: Stop[], s: number): number {
  const prev = s > 0 ? trip[s - 1].addressId : null;
  const next = s < trip.length - 1 ? trip[s + 1].addressId : null;
  const cur = trip[s].addressId;
  return problem.dist(prev, cur) + problem.dist(cur, next) - problem.dist(prev, next);
}

/**
 * Pod każdym adresem doręczane są paczki o najwyższych premiach (zamiana etykiet nie zmienia
 * trasy ani czasu, a może tylko zwiększyć sumę premii).
 */
export function canonicalizePremiums(problem: Problem, plan: Plan): boolean {
  const slots = new Map<number, { stop: Stop; index: number }[]>();
  for (const trip of plan)
    for (const stop of trip)
      stop.parcelIds.forEach((_, index) => {
        const list = slots.get(stop.addressId) ?? [];
        list.push({ stop, index });
        slots.set(stop.addressId, list);
      });
  let changed = false;
  for (const [addressId, list] of slots) {
    const top = problem.parcelsByAddress.get(addressId)!.slice(0, list.length).map((p) => p.id);
    const current = new Set(list.map(({ stop, index }) => stop.parcelIds[index]));
    if (top.every((id) => current.has(id))) continue;
    list.forEach(({ stop, index }, i) => (stop.parcelIds[index] = top[i]));
    changed = true;
  }
  return changed;
}
