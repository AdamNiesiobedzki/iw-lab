/**
 * Model problemu i wspólna funkcja oceny (specyfikacja, rozdz. 2).
 * Moduł nie zależy od NestJS – wszystkie algorytmy i testy korzystają z niego bezpośrednio.
 */

export interface Address {
  id: number;
  x: number;
  y: number;
}

export interface Parcel {
  id: number;
  addressId: number;
  premium: number;
}

export interface SimulationParams {
  /** Cena paliwa [zł/l] */
  fuelPrice: number;
  /** Spalanie [l/100 km] */
  consumption: number;
  /** Czas pracy [h] */
  workHours: number;
  /** Pojemność auta [paczek] */
  capacity: number;
  /** Prędkość [km/h] */
  speed: number;
  /** Czas doręczenia jednej paczki [min] */
  deliveryMinutes: number;
}

export interface Instance {
  addresses: Address[];
  parcels: Parcel[];
  params: SimulationParams;
}

/** Postój w kursie: jeden adres i paczki doręczane w tym postoju. */
export interface Stop {
  addressId: number;
  parcelIds: number[];
}

/** Plan dnia: lista kursów, każdy kurs to lista postojów (magazyn na początku i końcu jest domyślny). */
export type Plan = Stop[][];

export const DEPOT = { x: 0, y: 0 } as const;

export function distance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Wstępnie przeliczona instancja: szybkie mapy i stałe pochodne,
 * żeby algorytmy nie liczyły ich w pętlach.
 */
export class Problem {
  readonly addressById = new Map<number, Address>();
  readonly parcelById = new Map<number, Parcel>();
  /** Paczki pod adresem, posortowane malejąco po premii. */
  readonly parcelsByAddress = new Map<number, Parcel[]>();
  /** Koszt paliwa za 1 km [zł]. */
  readonly fuelCostPerKm: number;
  /** Minuty jazdy na 1 km. */
  readonly minutesPerKm: number;
  /** Limit czasu dnia [min]. */
  readonly timeLimit: number;
  readonly capacity: number;
  readonly deliveryMinutes: number;

  constructor(readonly instance: Instance) {
    const p = instance.params;
    for (const a of instance.addresses) this.addressById.set(a.id, a);
    for (const parcel of instance.parcels) {
      this.parcelById.set(parcel.id, parcel);
      const list = this.parcelsByAddress.get(parcel.addressId) ?? [];
      list.push(parcel);
      this.parcelsByAddress.set(parcel.addressId, list);
    }
    for (const list of this.parcelsByAddress.values()) {
      list.sort((a, b) => b.premium - a.premium || a.id - b.id);
    }
    this.fuelCostPerKm = (p.consumption / 100) * p.fuelPrice;
    this.minutesPerKm = 60 / p.speed;
    this.timeLimit = p.workHours * 60;
    this.capacity = p.capacity;
    this.deliveryMinutes = p.deliveryMinutes;
  }

  point(addressId: number | null): { x: number; y: number } {
    if (addressId === null) return DEPOT;
    const a = this.addressById.get(addressId);
    if (!a) throw new Error(`Nieznany adres ${addressId}`);
    return a;
  }

  dist(a: number | null, b: number | null): number {
    return distance(this.point(a), this.point(b));
  }

  premium(parcelId: number): number {
    return this.parcelById.get(parcelId)!.premium;
  }
}

/** Długość kursu [km]: magazyn → postoje → magazyn. */
export function tripDistance(problem: Problem, trip: Stop[]): number {
  let km = 0;
  let prev: number | null = null;
  for (const stop of trip) {
    km += problem.dist(prev, stop.addressId);
    prev = stop.addressId;
  }
  return km + problem.dist(prev, null);
}

export function tripParcelCount(trip: Stop[]): number {
  let n = 0;
  for (const s of trip) n += s.parcelIds.length;
  return n;
}

/** Czas kursu [min]: jazda + doręczenia. */
export function tripMinutes(problem: Problem, trip: Stop[]): number {
  return tripDistance(problem, trip) * problem.minutesPerKm + tripParcelCount(trip) * problem.deliveryMinutes;
}

export interface Evaluation {
  distanceKm: number;
  driveMinutes: number;
  deliveryMinutes: number;
  workMinutes: number;
  fuelCost: number;
  totalPremium: number;
  profit: number;
  delivered: number;
  feasible: boolean;
}

/** Ocena planu zgodnie ze wzorami ze specyfikacji (rozdz. 2.2). */
export function evaluate(problem: Problem, plan: Plan): Evaluation {
  let distanceKm = 0;
  let delivered = 0;
  let totalPremium = 0;
  let feasible = true;
  const seen = new Set<number>();

  for (const trip of plan) {
    distanceKm += tripDistance(problem, trip);
    const count = tripParcelCount(trip);
    if (count > problem.capacity || count === 0) feasible = false;
    for (const stop of trip) {
      for (const id of stop.parcelIds) {
        const parcel = problem.parcelById.get(id);
        if (!parcel || parcel.addressId !== stop.addressId || seen.has(id)) feasible = false;
        seen.add(id);
        totalPremium += parcel?.premium ?? 0;
      }
      delivered += stop.parcelIds.length;
    }
  }

  const driveMinutes = distanceKm * problem.minutesPerKm;
  const deliveryMinutes = delivered * problem.deliveryMinutes;
  const workMinutes = driveMinutes + deliveryMinutes;
  if (workMinutes > problem.timeLimit + EPS) feasible = false;
  const fuelCost = distanceKm * problem.fuelCostPerKm;

  return {
    distanceKm,
    driveMinutes,
    deliveryMinutes,
    workMinutes,
    fuelCost,
    totalPremium,
    profit: totalPremium - fuelCost,
    delivered,
    feasible,
  };
}

export const EPS = 1e-9;

export function clonePlan(plan: Plan): Plan {
  return plan.map((trip) => trip.map((s) => ({ addressId: s.addressId, parcelIds: [...s.parcelIds] })));
}

/** Usuwa puste postoje i puste kursy, scala sąsiednie postoje pod tym samym adresem. */
export function normalizePlan(plan: Plan): Plan {
  const out: Plan = [];
  for (const trip of plan) {
    const t: Stop[] = [];
    for (const stop of trip) {
      if (stop.parcelIds.length === 0) continue;
      const last = t[t.length - 1];
      if (last && last.addressId === stop.addressId) last.parcelIds.push(...stop.parcelIds);
      else t.push({ addressId: stop.addressId, parcelIds: [...stop.parcelIds] });
    }
    if (t.length > 0) out.push(t);
  }
  return out;
}

export function deliveredIds(plan: Plan): Set<number> {
  const s = new Set<number>();
  for (const trip of plan) for (const stop of trip) for (const id of stop.parcelIds) s.add(id);
  return s;
}

export type AlgorithmId = 'exact' | 'greedy' | 'annealing';

export interface AlgorithmOptions {
  seed?: number;
  /** Limit czasu obliczeń [ms] (używany przez algorytm dokładny i wyżarzanie). */
  timeLimitMs?: number;
}

export interface AlgorithmOutput {
  plan: Plan;
  /** Czy wynik jest udowodnionym optimum (tylko algorytm dokładny). */
  optimal?: boolean;
}
