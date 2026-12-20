import { AlgorithmOptions, AlgorithmOutput, Plan, Problem, clonePlan, evaluate, normalizePlan } from './model';
import { applyInsertion, bestInsertion, reverse, totalMinutes, unassignedByAddress } from './moves';
import { improve, solveGreedy } from './greedy';

/** Deterministyczny generator liczb pseudolosowych (mulberry32) – ten sam seed daje ten sam wynik. */
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * ALG-3: symulowane wyżarzanie startujące od wyniku ALG-2.
 * Liczba iteracji zależy wyłącznie od rozmiaru danych (a nie od zegara), dzięki czemu wynik jest
 * powtarzalny; limit czasu jest tylko zabezpieczeniem.
 */
export function solveAnnealing(problem: Problem, options: AlgorithmOptions = {}): AlgorithmOutput {
  const rng = createRng(options.seed ?? 42);
  const deadline = Date.now() + (options.timeLimitMs ?? 5000);
  const n = problem.instance.parcels.length;
  const iterations = Math.min(150_000, 5_000 + 1_500 * n);

  let current = solveGreedy(problem).plan;
  let currentProfit = evaluate(problem, current).profit;
  let best = clonePlan(current);
  let bestProfit = currentProfit;

  const premiums = problem.instance.parcels.map((p) => p.premium);
  const meanPremium = premiums.reduce((a, b) => a + b, 0) / Math.max(1, premiums.length);
  const t0 = Math.max(0.5, 0.3 * meanPremium);
  const tEnd = t0 * 1e-3;

  const pick = <T>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];

  for (let it = 0; it < iterations; it++) {
    if ((it & 1023) === 0 && Date.now() > deadline) break;
    const temperature = t0 * Math.pow(tEnd / t0, it / iterations);
    const candidate = neighbour(problem, current, rng, pick);
    if (!candidate) continue;
    const ev = evaluate(problem, candidate);
    if (!ev.feasible) continue;
    const delta = ev.profit - currentProfit;
    if (delta >= 0 || rng() < Math.exp(delta / temperature)) {
      current = candidate;
      currentProfit = ev.profit;
      if (currentProfit > bestProfit + 1e-9) {
        best = clonePlan(current);
        bestProfit = currentProfit;
      }
    }
  }

  return { plan: improve(problem, best) };
}

type Pick = <T>(arr: T[]) => T;

/** Losowy ruch sąsiedztwa. Zwraca nowy plan albo null, gdy ruch jest niewykonalny. */
function neighbour(problem: Problem, plan: Plan, rng: () => number, pick: Pick): Plan | null {
  const p = clonePlan(plan);
  const stops = p.flatMap((trip, t) => trip.map((_, s) => [t, s] as const));
  const move = Math.floor(rng() * 7);

  switch (move) {
    case 0:
    case 1: {
      // dodaj grupę niedostarczonych paczek spod losowego adresu
      const free = [...unassignedByAddress(problem, p)];
      if (free.length === 0) return null;
      const [addressId, ids] = pick(free);
      const k = 1 + Math.floor(rng() * Math.min(ids.length, problem.capacity));
      const group = ids.slice(0, k);
      const ins = bestInsertion(problem, p, addressId, group, totalMinutes(problem, p));
      if (!ins) return null;
      applyInsertion(p, ins, addressId, group);
      return p;
    }
    case 2: {
      // usuń cały postój albo jedną paczkę z postoju
      if (stops.length === 0) return null;
      const [t, s] = pick(stops);
      if (rng() < 0.5 || p[t][s].parcelIds.length === 1) p[t].splice(s, 1);
      else p[t][s].parcelIds.pop();
      return normalizePlan(p);
    }
    case 3: {
      // przenieś postój w najlepsze miejsce w innym kursie (lub w nowy kurs)
      if (stops.length === 0) return null;
      const [t, s] = pick(stops);
      const [stop] = p[t].splice(s, 1);
      const ins = bestInsertion(problem, p, stop.addressId, stop.parcelIds, totalMinutes(problem, p), t);
      if (!ins) return null;
      applyInsertion(p, ins, stop.addressId, stop.parcelIds);
      return normalizePlan(p);
    }
    case 4: {
      // 2-opt: odwróć losowy fragment kursu
      const trips = p.filter((trip) => trip.length >= 2);
      if (trips.length === 0) return null;
      const trip = pick(trips);
      const i = Math.floor(rng() * trip.length);
      const j = Math.floor(rng() * trip.length);
      if (i === j) return null;
      reverse(trip, Math.min(i, j), Math.max(i, j));
      return p;
    }
    case 5: {
      // zamień miejscami dwa postoje (także między kursami)
      if (stops.length < 2) return null;
      const [t1, s1] = pick(stops);
      const [t2, s2] = pick(stops);
      if (t1 === t2 && s1 === s2) return null;
      [p[t1][s1], p[t2][s2]] = [p[t2][s2], p[t1][s1]];
      return normalizePlan(p);
    }
    default: {
      // przenieś pojedynczą paczkę między kursami (pod ten sam adres lub jako nowy postój)
      if (stops.length === 0) return null;
      const [t, s] = pick(stops);
      const stop = p[t][s];
      const id = stop.parcelIds.pop()!;
      const ins = bestInsertion(problem, p, stop.addressId, [id], totalMinutes(problem, p), t);
      if (!ins) return null;
      applyInsertion(p, ins, stop.addressId, [id]);
      return normalizePlan(p);
    }
  }
}
