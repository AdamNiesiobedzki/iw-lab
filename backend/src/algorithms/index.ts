import { solveAnnealing } from './annealing';
import { exactAvailable, solveExact } from './exact';
import { solveGreedy } from './greedy';
import { AlgorithmId, AlgorithmOptions, Instance, Plan, Problem, deliveredIds, evaluate } from './model';
import { bestInsertion } from './moves';

export * from './model';
export { EXACT_LIMITS, exactAvailable } from './exact';

export const ALGORITHM_NAMES: Record<AlgorithmId, string> = {
  exact: 'Dokładny (branch & bound)',
  greedy: 'Zachłanny + lokalna poprawa',
  annealing: 'Symulowane wyżarzanie',
};

export type SkipReason = 'OUT_OF_RANGE' | 'UNPROFITABLE' | 'NO_TIME_OR_CAPACITY';

export interface StopReport {
  /** Numer przejazdu w ciągu dnia (liczone są wszystkie odcinki, także powroty do magazynu). */
  step: number;
  addressId: number;
  x: number;
  y: number;
  parcelIds: number[];
  premium: number;
  legKm: number;
  /** Minuta dnia, w której kurier dojeżdża pod adres. */
  arrivalMinute: number;
  /** Minuta dnia, w której kurier odjeżdża po doręczeniach. */
  departureMinute: number;
}

export interface TripReport {
  no: number;
  startMinute: number;
  stops: StopReport[];
  returnLegKm: number;
  returnMinute: number;
  distanceKm: number;
  parcels: number;
}

export interface SimulationResult {
  algorithm: AlgorithmId;
  algorithmName: string;
  optimal: boolean | null;
  summary: {
    distanceKm: number;
    fuelCost: number;
    workMinutes: number;
    driveMinutes: number;
    deliveryMinutes: number;
    totalPremium: number;
    profit: number;
    trips: number;
    delivered: number;
    totalParcels: number;
    timeLimitMinutes: number;
  };
  trips: TripReport[];
  skipped: { parcelId: number; addressId: number; premium: number; reason: SkipReason }[];
  computeMs: number;
}

export function runAlgorithm(instance: Instance, algorithm: AlgorithmId, options: AlgorithmOptions = {}): SimulationResult {
  const problem = new Problem(instance);
  const started = performance.now();
  let plan: Plan;
  let optimal: boolean | null = null;
  switch (algorithm) {
    case 'exact': {
      if (!exactAvailable(problem)) throw new Error('Instancja jest za duża dla algorytmu dokładnego');
      const out = solveExact(problem, options);
      plan = out.plan;
      optimal = out.optimal ?? false;
      break;
    }
    case 'greedy':
      plan = solveGreedy(problem).plan;
      break;
    case 'annealing':
      plan = solveAnnealing(problem, options).plan;
      break;
  }
  const computeMs = performance.now() - started;
  const ev = evaluate(problem, plan);
  if (!ev.feasible) throw new Error(`Algorytm ${algorithm} zwrócił niedopuszczalny plan`);
  return buildReport(problem, plan, algorithm, optimal, computeMs);
}

export function buildReport(
  problem: Problem,
  plan: Plan,
  algorithm: AlgorithmId,
  optimal: boolean | null,
  computeMs: number,
): SimulationResult {
  const ev = evaluate(problem, plan);
  const trips: TripReport[] = [];
  let clock = 0;
  let step = 0;

  plan.forEach((trip, t) => {
    const startMinute = clock;
    let prev: number | null = null;
    let distanceKm = 0;
    let parcels = 0;
    const stops: StopReport[] = trip.map((stop) => {
      const legKm = problem.dist(prev, stop.addressId);
      distanceKm += legKm;
      clock += legKm * problem.minutesPerKm;
      const arrivalMinute = clock;
      clock += stop.parcelIds.length * problem.deliveryMinutes;
      parcels += stop.parcelIds.length;
      prev = stop.addressId;
      const a = problem.addressById.get(stop.addressId)!;
      return {
        step: ++step,
        addressId: stop.addressId,
        x: a.x,
        y: a.y,
        parcelIds: [...stop.parcelIds],
        premium: stop.parcelIds.reduce((s, id) => s + problem.premium(id), 0),
        legKm,
        arrivalMinute,
        departureMinute: clock,
      };
    });
    const returnLegKm = problem.dist(prev, null);
    step++; // powrót do magazynu też jest przejazdem
    distanceKm += returnLegKm;
    clock += returnLegKm * problem.minutesPerKm;
    trips.push({ no: t + 1, startMinute, stops, returnLegKm, returnMinute: clock, distanceKm, parcels });
  });

  return {
    algorithm,
    algorithmName: ALGORITHM_NAMES[algorithm],
    optimal,
    summary: {
      distanceKm: ev.distanceKm,
      fuelCost: ev.fuelCost,
      workMinutes: ev.workMinutes,
      driveMinutes: ev.driveMinutes,
      deliveryMinutes: ev.deliveryMinutes,
      totalPremium: ev.totalPremium,
      profit: ev.profit,
      trips: plan.length,
      delivered: ev.delivered,
      totalParcels: problem.instance.parcels.length,
      timeLimitMinutes: problem.timeLimit,
    },
    trips,
    skipped: skippedParcels(problem, plan),
    computeMs,
  };
}

/**
 * Powód pominięcia paczki:
 * - OUT_OF_RANGE – nawet osobny kurs tylko z tą paczką nie mieści się w czasie pracy,
 * - UNPROFITABLE – premia nie pokrywa paliwa na najtańsze możliwe dołożenie jej do planu
 *   (limity czasu i pojemności pominięte),
 * - NO_TIME_OR_CAPACITY – paczka byłaby opłacalna, ale zabrakło czasu lub miejsca.
 */
function skippedParcels(problem: Problem, plan: Plan): SimulationResult['skipped'] {
  const delivered = deliveredIds(plan);
  const unlimited = Object.create(problem) as Problem;
  Object.defineProperty(unlimited, 'timeLimit', { value: Infinity });
  Object.defineProperty(unlimited, 'capacity', { value: Infinity });

  return problem.instance.parcels
    .filter((p) => !delivered.has(p.id))
    .map((p) => {
      const solo = 2 * problem.dist(null, p.addressId) * problem.minutesPerKm + problem.deliveryMinutes;
      let reason: SkipReason;
      if (solo > problem.timeLimit + 1e-9) reason = 'OUT_OF_RANGE';
      else {
        const ins = bestInsertion(unlimited, plan, p.addressId, [p.id], 0);
        reason = ins && ins.deltaProfit > 1e-9 ? 'NO_TIME_OR_CAPACITY' : 'UNPROFITABLE';
      }
      return { parcelId: p.id, addressId: p.addressId, premium: p.premium, reason };
    });
}
