import { AlgorithmOptions, AlgorithmOutput, EPS, Plan, Problem, Stop, clonePlan, evaluate } from './model';
import { solveGreedy } from './greedy';

/** Rozmiar instancji, do którego algorytm dokładny jest dostępny (specyfikacja, ALG-1). */
export const EXACT_LIMITS = { maxAddresses: 10, maxParcels: 12 } as const;

export function exactAvailable(problem: Problem): boolean {
  return (
    problem.parcelsByAddress.size <= EXACT_LIMITS.maxAddresses &&
    problem.instance.parcels.length <= EXACT_LIMITS.maxParcels
  );
}

/**
 * ALG-1: przeszukiwanie z odcięciami (branch & bound).
 *
 * Stan to: bieżące położenie, ładunek w kursie, zużyty czas, przejechane km, suma premii.
 * Ruchy: pojedź pod nieodwiedzony w tym kursie adres i doręcz tam k paczek albo wróć do magazynu.
 * Pod danym adresem zawsze doręczane są kolejne paczki o najwyższych premiach – każde rozwiązanie
 * można tak przenumerować bez zmiany trasy i bez straty premii, więc optimum nie ginie.
 *
 * Górne ograniczenie zysku: bieżąca premia − koszt powrotu do magazynu (z nierówności trójkąta
 * każda kontynuacja jest co najmniej tak droga) + najwyższe premie paczek, które jeszcze da się
 * dowieźć i których liczba mieści się w pozostałym czasie.
 */
export function solveExact(problem: Problem, options: AlgorithmOptions = {}): AlgorithmOutput {
  const deadline = Date.now() + (options.timeLimitMs ?? 10_000);
  const addresses = [...problem.parcelsByAddress.keys()];
  const parcelsAt = addresses.map((a) => problem.parcelsByAddress.get(a)!);
  const A = addresses.length;
  const mpk = problem.minutesPerKm;
  const fc = problem.fuelCostPerKm;
  const d = problem.deliveryMinutes;
  const G = problem.timeLimit;

  // macierz odległości; indeks A = magazyn
  const dist: number[][] = [];
  for (let i = 0; i <= A; i++) {
    dist.push([]);
    for (let j = 0; j <= A; j++) {
      dist[i].push(problem.dist(i === A ? null : addresses[i], j === A ? null : addresses[j]));
    }
  }

  const initial = solveGreedy(problem).plan;
  let bestPlan: Plan = clonePlan(initial);
  let bestProfit = evaluate(problem, initial).profit;
  let timedOut = false;
  let nodes = 0;

  const delivered = new Array<number>(A).fill(0);
  const trips: Stop[][] = [];
  let currentTrip: Stop[] = [];

  const upperBound = (cur: number, minutes: number, km: number, premium: number): number => {
    const back = dist[cur][A];
    const freeMinutes = G - minutes - back * mpk;
    if (freeMinutes < -EPS) return -Infinity;
    const candidates: number[] = [];
    for (let a = 0; a < A; a++) {
      if (delivered[a] >= parcelsAt[a].length) continue;
      // każda przyszła wizyta pod a: dojazd z bieżącego miejsca (pośrednio) i powrót do magazynu
      if (minutes + (dist[cur][a] + dist[a][A]) * mpk + d > G + EPS) continue;
      for (let i = delivered[a]; i < parcelsAt[a].length; i++) candidates.push(parcelsAt[a][i].premium);
    }
    candidates.sort((x, y) => y - x);
    const maxCount = d > 0 ? Math.floor(freeMinutes / d + EPS) : candidates.length;
    let extra = 0;
    for (let i = 0; i < Math.min(maxCount, candidates.length); i++) extra += candidates[i];
    return premium - (km + back) * fc + extra;
  };

  const record = (km: number, premium: number) => {
    const profit = premium - km * fc;
    if (profit > bestProfit + 1e-9) {
      bestProfit = profit;
      bestPlan = clonePlan([...trips, ...(currentTrip.length ? [currentTrip] : [])]);
    }
  };

  /**
   * cur – indeks bieżącego adresu (A = magazyn), visited – adresy odwiedzone w bieżącym kursie,
   * minFirst – łamanie symetrii: kursy są uporządkowane niemalejąco po indeksie pierwszego adresu,
   * a w każdym kursie pierwszy adres ma indeks ≤ ostatniego (kurs odwrócony ma tę samą długość).
   */
  const dfs = (cur: number, load: number, minutes: number, km: number, premium: number, visited: number, minFirst: number) => {
    if (timedOut) return;
    if (++nodes % 2048 === 0 && Date.now() > deadline) {
      timedOut = true;
      return;
    }
    if (upperBound(cur, minutes, km, premium) <= bestProfit + 1e-9) return;

    // kolejność gałęzi: najpierw adresy o największej premii na km, żeby szybko znaleźć dobre rozwiązania
    const order: number[] = [];
    const from = cur === A ? minFirst : 0;
    for (let a = from; a < A; a++) if (delivered[a] < parcelsAt[a].length && !(visited & (1 << a))) order.push(a);
    order.sort((x, y) => parcelsAt[y][delivered[y]].premium / (dist[cur][y] + 1) - parcelsAt[x][delivered[x]].premium / (dist[cur][x] + 1));

    for (const a of order) {
      const leg = dist[cur][a];
      const maxK = Math.min(parcelsAt[a].length - delivered[a], problem.capacity - load);
      let gained = 0;
      const ids: number[] = [];
      for (let k = 1; k <= maxK; k++) {
        const parcel = parcelsAt[a][delivered[a] + k - 1];
        gained += parcel.premium;
        ids.push(parcel.id);
        const newMinutes = minutes + leg * mpk + k * d;
        if (newMinutes + dist[a][A] * mpk > G + EPS) break;
        delivered[a] += k;
        currentTrip.push({ addressId: addresses[a], parcelIds: [...ids] });
        dfs(a, load + k, newMinutes, km + leg, premium + gained, visited | (1 << a), minFirst);
        currentTrip.pop();
        delivered[a] -= k;
      }
    }

    // powrót do magazynu: zamyka kurs; potem można zacząć kolejny
    if (cur !== A) {
      const first = addresses.indexOf(currentTrip[0].addressId);
      if (first > cur) return;
      const back = dist[cur][A];
      record(km + back, premium);
      trips.push(currentTrip);
      const saved = currentTrip;
      currentTrip = [];
      dfs(A, 0, minutes + back * mpk, km + back, premium, 0, first);
      currentTrip = saved;
      trips.pop();
    }
  };

  dfs(A, 0, 0, 0, 0, 0, 0);
  return { plan: bestPlan, optimal: !timedOut };
}
