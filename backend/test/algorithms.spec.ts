import {
  AlgorithmId,
  Instance,
  Problem,
  SimulationParams,
  evaluate,
  runAlgorithm,
  tripMinutes,
} from '../src/algorithms';
import { createRng } from '../src/algorithms/annealing';
import { solveExact } from '../src/algorithms/exact';

const params = (over: Partial<SimulationParams> = {}): SimulationParams => ({
  fuelPrice: 6.5,
  consumption: 8,
  workHours: 8,
  capacity: 10,
  speed: 50,
  deliveryMinutes: 5,
  ...over,
});

const HEURISTICS: AlgorithmId[] = ['greedy', 'annealing'];
const ALL: AlgorithmId[] = ['exact', 'greedy', 'annealing'];

function randomInstance(seed: number, addresses: number, parcels: number, over: Partial<SimulationParams> = {}): Instance {
  const rng = createRng(seed);
  const int = (lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));
  const addr = Array.from({ length: addresses }, (_, i) => ({ id: i + 1, x: int(1, 20), y: int(0, 20) }));
  const pcs = Array.from({ length: parcels }, (_, i) => ({
    id: i + 1,
    addressId: int(1, addresses),
    premium: int(1, 40),
  }));
  return { addresses: addr, parcels: pcs, params: params(over) };
}

/** Sprawdza wszystkie ograniczenia z rozdz. 2.2 niezależnie od evaluate(). */
function assertFeasible(instance: Instance, result: ReturnType<typeof runAlgorithm>) {
  const p = instance.params;
  const seen = new Set<number>();
  let minutes = 0;
  for (const trip of result.trips) {
    let count = 0;
    let prev = { x: 0, y: 0 };
    for (const stop of trip.stops) {
      minutes += Math.hypot(stop.x - prev.x, stop.y - prev.y) / p.speed * 60 + stop.parcelIds.length * p.deliveryMinutes;
      prev = stop;
      count += stop.parcelIds.length;
      for (const id of stop.parcelIds) {
        expect(seen.has(id)).toBe(false);
        seen.add(id);
        expect(instance.parcels.find((x) => x.id === id)!.addressId).toBe(stop.addressId);
      }
    }
    minutes += Math.hypot(prev.x, prev.y) / p.speed * 60;
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThanOrEqual(p.capacity);
  }
  expect(minutes).toBeLessThanOrEqual(p.workHours * 60 + 1e-6);
  expect(result.summary.workMinutes).toBeCloseTo(minutes, 6);
}

describe('model i wzory', () => {
  it('T9: przykład ze specyfikacji – 10 min dojazdu, 3 paczki, 10 min powrotu = 35 min', () => {
    // v = 60 km/h → 10 km = 10 min
    const problem = new Problem({
      addresses: [{ id: 1, x: 6, y: 8 }],
      parcels: [1, 2, 3].map((id) => ({ id, addressId: 1, premium: 10 })),
      params: params({ speed: 60, deliveryMinutes: 5 }),
    });
    expect(tripMinutes(problem, [{ addressId: 1, parcelIds: [1, 2, 3] }])).toBeCloseTo(35, 9);
  });

  it('koszt paliwa = km · c/100 · b, zysk = premie − paliwo', () => {
    const problem = new Problem({
      addresses: [{ id: 1, x: 3, y: 4 }],
      parcels: [{ id: 1, addressId: 1, premium: 20 }],
      params: params({ fuelPrice: 5, consumption: 10 }),
    });
    const ev = evaluate(problem, [[{ addressId: 1, parcelIds: [1] }]]);
    expect(ev.distanceKm).toBeCloseTo(10, 9);
    expect(ev.fuelCost).toBeCloseTo(5, 9); // 10 km · 0.1 l/km · 5 zł
    expect(ev.profit).toBeCloseTo(15, 9);
    expect(ev.feasible).toBe(true);
  });

  it('wykrywa przekroczenie pojemności i czasu', () => {
    const problem = new Problem({
      addresses: [{ id: 1, x: 1, y: 0 }],
      parcels: [1, 2, 3].map((id) => ({ id, addressId: 1, premium: 10 })),
      params: params({ capacity: 2, workHours: 0.1 }),
    });
    expect(evaluate(problem, [[{ addressId: 1, parcelIds: [1, 2, 3] }]]).feasible).toBe(false);
  });
});

describe.each(ALL)('algorytm %s – przypadki brzegowe', (algorithm) => {
  it('T2: wszystkie premie mniejsze niż koszt dojazdu → pusty plan, zysk 0', () => {
    const instance: Instance = {
      addresses: [{ id: 1, x: 50, y: 50 }],
      parcels: [{ id: 1, addressId: 1, premium: 1 }],
      params: params(),
    };
    const r = runAlgorithm(instance, algorithm);
    expect(r.trips).toHaveLength(0);
    expect(r.summary.profit).toBe(0);
    expect(r.skipped).toEqual([{ parcelId: 1, addressId: 1, premium: 1, reason: 'UNPROFITABLE' }]);
  });

  it('T3: adres poza zasięgiem czasu → paczka pominięta z powodem OUT_OF_RANGE', () => {
    const instance: Instance = {
      addresses: [{ id: 1, x: 300, y: 300 }, { id: 2, x: 2, y: 2 }],
      parcels: [{ id: 1, addressId: 1, premium: 10_000 }, { id: 2, addressId: 2, premium: 20 }],
      params: params(),
    };
    const r = runAlgorithm(instance, algorithm);
    expect(r.summary.delivered).toBe(1);
    expect(r.skipped).toEqual([{ parcelId: 1, addressId: 1, premium: 10_000, reason: 'OUT_OF_RANGE' }]);
  });

  it('T4: więcej paczek pod adresem niż pojemność → kilka kursów', () => {
    const instance: Instance = {
      addresses: [{ id: 1, x: 3, y: 4 }],
      parcels: Array.from({ length: 7 }, (_, i) => ({ id: i + 1, addressId: 1, premium: 30 })),
      params: params({ capacity: 3 }),
    };
    const r = runAlgorithm(instance, algorithm);
    expect(r.summary.delivered).toBe(7);
    expect(r.summary.trips).toBe(3);
    assertFeasible(instance, r);
  });

  it('T5: duża pojemność → jeden kurs', () => {
    const instance = randomInstance(7, 6, 10, { capacity: 1000, workHours: 100 });
    instance.parcels.forEach((p) => (p.premium = 100));
    const r = runAlgorithm(instance, algorithm);
    expect(r.summary.trips).toBe(1);
    expect(r.summary.delivered).toBe(10);
  });

  it('T7: d = 0 → czas pracy równy czasowi jazdy', () => {
    const instance = randomInstance(3, 5, 8, { deliveryMinutes: 0 });
    const r = runAlgorithm(instance, algorithm);
    expect(r.summary.workMinutes).toBeCloseTo(r.summary.driveMinutes, 9);
  });

  it('T8: jedna opłacalna paczka → kurs magazyn → adres → magazyn', () => {
    const instance: Instance = {
      addresses: [{ id: 1, x: 2, y: 1 }],
      parcels: [{ id: 1, addressId: 1, premium: 15 }],
      params: params(),
    };
    const r = runAlgorithm(instance, algorithm);
    expect(r.trips).toHaveLength(1);
    expect(r.trips[0].stops.map((s) => s.addressId)).toEqual([1]);
  });
});

describe('dopuszczalność i jakość na losowych danych', () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8])('seed %i: wszystkie algorytmy dają plan dopuszczalny, heurystyki ≤ optimum', (seed) => {
    const instance = randomInstance(seed, 6, 10, { capacity: 3, workHours: 2 });
    const exact = runAlgorithm(instance, 'exact');
    expect(exact.optimal).toBe(true);
    assertFeasible(instance, exact);
    for (const alg of HEURISTICS) {
      const r = runAlgorithm(instance, alg);
      assertFeasible(instance, r);
      expect(r.summary.profit).toBeLessThanOrEqual(exact.summary.profit + 1e-6);
      // heurystyki powinny być blisko optimum na małych danych
      expect(r.summary.profit).toBeGreaterThanOrEqual(exact.summary.profit * 0.9 - 1e-6);
    }
  });

  it('algorytm dokładny: brute force potwierdza optimum na bardzo małej instancji', () => {
    // 4 paczki, pojemność 2: sprawdzamy wszystkie podzbiory i podziały na kursy
    const instance: Instance = {
      addresses: [{ id: 1, x: 4, y: 0 }, { id: 2, x: 0, y: 5 }, { id: 3, x: 6, y: 6 }],
      parcels: [
        { id: 1, addressId: 1, premium: 12 },
        { id: 2, addressId: 2, premium: 9 },
        { id: 3, addressId: 3, premium: 25 },
        { id: 4, addressId: 3, premium: 4 },
      ],
      params: params({ capacity: 2, workHours: 1, speed: 30, fuelPrice: 7, consumption: 10 }),
    };
    const problem = new Problem(instance);
    const exact = evaluate(problem, solveExact(problem).plan).profit;
    expect(exact).toBeCloseTo(bruteForce(problem), 9);
  });

  it.each([
    [31, { capacity: 4, workHours: 3 }],
    [32, { capacity: 12, workHours: 8 }],
    [33, { capacity: 3, workHours: 8 }],
  ])('NF-1: algorytm dokładny na granicy rozmiaru (seed %i) kończy się w < 10 s z optimum', (seed, over) => {
    const instance = randomInstance(seed, 10, 12, over);
    const exact = runAlgorithm(instance, 'exact');
    console.log(`exact seed ${seed}: ${exact.computeMs.toFixed(0)} ms, zysk ${exact.summary.profit.toFixed(2)}, ` +
      HEURISTICS.map((h) => `${h} ${runAlgorithm(instance, h).summary.profit.toFixed(2)}`).join(', '));
    expect(exact.optimal).toBe(true);
    expect(exact.computeMs).toBeLessThan(10_000);
  });

  it('wyżarzanie jest powtarzalne dla tego samego seeda', () => {
    const instance = randomInstance(11, 15, 40, { capacity: 6, workHours: 4 });
    const a = runAlgorithm(instance, 'annealing', { seed: 5 });
    const b = runAlgorithm(instance, 'annealing', { seed: 5 });
    expect(a.trips).toEqual(b.trips);
  });

  it('NF-1: 100 paczek – zachłanny < 1 s, wyżarzanie < 5 s', () => {
    const instance = randomInstance(21, 50, 100, { capacity: 10, workHours: 8 });
    const g = runAlgorithm(instance, 'greedy');
    const a = runAlgorithm(instance, 'annealing');
    assertFeasible(instance, g);
    assertFeasible(instance, a);
    expect(g.computeMs).toBeLessThan(1000);
    expect(a.computeMs).toBeLessThan(5000);
    expect(a.summary.profit).toBeGreaterThanOrEqual(g.summary.profit - 1e-6);
  });
});

/** Pełny przegląd: każda paczka → kurs 0..n-1 albo pominięta, każdy kurs w najlepszej kolejności. */
function bruteForce(problem: Problem): number {
  const parcels = problem.instance.parcels;
  const n = parcels.length;
  let best = 0;
  const assign = new Array<number>(n).fill(-1);
  const permutations = <T>(arr: T[]): T[][] =>
    arr.length <= 1 ? [arr] : arr.flatMap((x, i) => permutations([...arr.slice(0, i), ...arr.slice(i + 1)]).map((p) => [x, ...p]));

  const rec = (i: number) => {
    if (i === n) {
      const plan = [];
      for (let t = 0; t < n; t++) {
        const items = parcels.filter((_, j) => assign[j] === t);
        if (items.length === 0) continue;
        const addresses = [...new Set(items.map((p) => p.addressId))];
        let bestTrip = null;
        let bestKm = Infinity;
        for (const perm of permutations(addresses)) {
          const trip = perm.map((a) => ({ addressId: a, parcelIds: items.filter((p) => p.addressId === a).map((p) => p.id) }));
          const km = evaluate(problem, [trip]).distanceKm;
          if (km < bestKm) [bestKm, bestTrip] = [km, trip];
        }
        plan.push(bestTrip!);
      }
      const ev = evaluate(problem, plan);
      if (ev.feasible) best = Math.max(best, ev.profit);
      return;
    }
    for (let t = -1; t < n; t++) {
      assign[i] = t;
      rec(i + 1);
    }
  };
  rec(0);
  return best;
}
