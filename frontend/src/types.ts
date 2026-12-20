export type AlgorithmId = 'exact' | 'greedy' | 'annealing';
export type AlgorithmChoice = AlgorithmId | 'all';

export interface Address { id: number; x: number; y: number }
export interface Parcel { id: number; addressId: number; premium: number }

export interface Params {
  fuelPrice: number;
  consumption: number;
  workHours: number;
  capacity: number;
  speed: number;
  deliveryMinutes: number;
}

export interface Scenario {
  addresses: Address[];
  parcels: Parcel[];
  params: Params;
  algorithm: AlgorithmChoice;
}

export interface StopReport {
  step: number;
  addressId: number;
  x: number;
  y: number;
  parcelIds: number[];
  premium: number;
  legKm: number;
  arrivalMinute: number;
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

export type SkipReason = 'OUT_OF_RANGE' | 'UNPROFITABLE' | 'NO_TIME_OR_CAPACITY';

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

export interface SimulationResponse {
  results: SimulationResult[];
  bestIndex: number;
  skippedAlgorithms: { algorithm: AlgorithmId; reason: string }[];
}

export interface Limits {
  exact: { maxAddresses: number; maxParcels: number };
}
