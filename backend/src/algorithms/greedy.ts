import { AlgorithmOutput, EPS, Plan, Problem, clonePlan, evaluate, normalizePlan } from './model';
import {
  applyInsertion,
  bestInsertion,
  canonicalizePremiums,
  greedyFill,
  removalSavingKm,
  totalMinutes,
  twoOpt,
  unassignedByAddress,
} from './moves';

/**
 * ALG-2: konstrukcja zachłanna + lokalna poprawa (specyfikacja, rozdz. 5).
 */
export function solveGreedy(problem: Problem): AlgorithmOutput {
  const plan: Plan = [];
  greedyFill(problem, plan);
  return { plan: improve(problem, plan) };
}

/**
 * Lokalna poprawa, powtarzana aż do braku poprawy:
 * 2-opt w kursach, usuwanie nieopłacalnych postojów, przenoszenie postojów między kursami,
 * zamiana postoju na grupę niedostarczonych paczek i ponowne zachłanne dokładanie.
 */
export function improve(problem: Problem, input: Plan): Plan {
  let plan = normalizePlan(clonePlan(input));
  for (let round = 0; round < 100; round++) {
    let changed = false;
    for (const trip of plan) changed = twoOpt(problem, trip) || changed;
    changed = canonicalizePremiums(problem, plan) || changed;
    changed = removeUnprofitableStops(problem, plan) || changed;
    plan = normalizePlan(plan);
    changed = relocateStops(problem, plan) || changed;
    plan = normalizePlan(plan);
    changed = greedyFill(problem, plan) || changed;
    changed = swapStops(problem, plan) || changed;
    plan = normalizePlan(plan);
    if (!changed) break;
  }
  return plan;
}

/** Usuwa postoje, których premie nie pokrywają paliwa potrzebnego na dojazd do nich. */
function removeUnprofitableStops(problem: Problem, plan: Plan): boolean {
  let changed = false;
  for (const trip of plan) {
    for (let s = trip.length - 1; s >= 0; s--) {
      const premium = trip[s].parcelIds.reduce((sum, id) => sum + problem.premium(id), 0);
      if (removalSavingKm(problem, trip, s) * problem.fuelCostPerKm > premium + EPS) {
        trip.splice(s, 1);
        changed = true;
      }
    }
  }
  return changed;
}

/** Przenosi postój w tańsze miejsce (ten sam kurs, inny kurs, scalenie z postojem pod tym adresem). */
function relocateStops(problem: Problem, plan: Plan): boolean {
  let changed = false;
  for (let t = 0; t < plan.length; t++) {
    for (let s = 0; s < plan[t].length; s++) {
      const stop = plan[t][s];
      const saving = removalSavingKm(problem, plan[t], s);
      const without = clonePlan(plan);
      without[t].splice(s, 1);
      const ins = bestInsertion(problem, without, stop.addressId, stop.parcelIds, totalMinutes(problem, without));
      if (ins && ins.deltaKm < saving - 1e-7) {
        applyInsertion(without, ins, stop.addressId, stop.parcelIds);
        plan.splice(0, plan.length, ...normalizePlan(without));
        changed = true;
        t = -1; // struktura planu się zmieniła – zaczynamy od nowa
        break;
      }
    }
  }
  return changed;
}

/** Zastępuje postój grupą niedostarczonych paczek spod innego adresu, jeśli zysk rośnie. */
function swapStops(problem: Problem, plan: Plan): boolean {
  const baseProfit = evaluate(problem, plan).profit;
  for (let t = 0; t < plan.length; t++) {
    for (let s = 0; s < plan[t].length; s++) {
      const without = clonePlan(plan);
      without[t].splice(s, 1);
      const normalized = normalizePlan(without);
      const used = totalMinutes(problem, normalized);
      for (const [addressId, free] of unassignedByAddress(problem, normalized)) {
        for (let k = 1; k <= Math.min(free.length, problem.capacity); k++) {
          const ids = free.slice(0, k);
          const ins = bestInsertion(problem, normalized, addressId, ids, used);
          if (!ins) continue;
          const candidate = clonePlan(normalized);
          applyInsertion(candidate, ins, addressId, ids);
          const ev = evaluate(problem, candidate);
          if (ev.feasible && ev.profit > baseProfit + 1e-7) {
            plan.splice(0, plan.length, ...candidate);
            return true;
          }
        }
      }
    }
  }
  return false;
}
