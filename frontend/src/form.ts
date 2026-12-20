import type { AlgorithmChoice, Params, Scenario } from './types';

/** Stan formularza trzyma wartości jako tekst, żeby użytkownik mógł swobodnie edytować pola. */
export interface AddressRow { id: number; x: string; y: string }
export interface ParcelRow { id: number; addressId: string; premium: string }
export type ParamKey = keyof Params;
export type ParamsForm = Record<ParamKey, string>;

export interface FormState {
  addresses: AddressRow[];
  parcels: ParcelRow[];
  params: ParamsForm;
  algorithm: AlgorithmChoice;
}

export const PARAM_FIELDS: { key: ParamKey; label: string; unit: string; integer?: boolean; min: number; strict: boolean }[] = [
  { key: 'fuelPrice', label: 'Cena paliwa (b)', unit: 'zł/l', min: 0, strict: true },
  { key: 'consumption', label: 'Spalanie (c)', unit: 'l/100 km', min: 0, strict: true },
  { key: 'workHours', label: 'Czas pracy (g)', unit: 'h', min: 0, strict: true },
  { key: 'capacity', label: 'Pojemność auta (m)', unit: 'paczek', integer: true, min: 1, strict: false },
  { key: 'speed', label: 'Prędkość (v)', unit: 'km/h', min: 0, strict: true },
  { key: 'deliveryMinutes', label: 'Czas doręczenia paczki (d)', unit: 'min', min: 0, strict: false },
];

export const DEFAULT_PARAMS: Params = {
  fuelPrice: 6.5,
  consumption: 8,
  workHours: 8,
  capacity: 10,
  speed: 50,
  deliveryMinutes: 5,
};

export function toForm(s: Scenario): FormState {
  return {
    addresses: s.addresses.map((a) => ({ id: a.id, x: String(a.x), y: String(a.y) })),
    parcels: s.parcels.map((p) => ({ id: p.id, addressId: String(p.addressId), premium: String(p.premium) })),
    params: Object.fromEntries(Object.entries(s.params).map(([k, v]) => [k, String(v)])) as ParamsForm,
    algorithm: s.algorithm,
  };
}

const num = (v: string) => (v.trim() === '' ? NaN : Number(v.replace(',', '.')));

export interface FormErrors {
  addresses: Record<number, { x?: string; y?: string; row?: string }>;
  parcels: Record<number, { addressId?: string; premium?: string }>;
  params: Partial<Record<ParamKey, string>>;
  count: number;
}

export function validate(f: FormState): FormErrors {
  const e: FormErrors = { addresses: {}, parcels: {}, params: {}, count: 0 };
  const coord = (v: string, name: string) => {
    const n = num(v);
    if (!Number.isInteger(n)) return `${name} musi być liczbą całkowitą`;
    if (n < 0) return `${name} nie może być ujemne`;
    return undefined;
  };
  for (const a of f.addresses) {
    const err: FormErrors['addresses'][number] = { x: coord(a.x, 'X'), y: coord(a.y, 'Y') };
    if (!err.x && !err.y && num(a.x) === 0 && num(a.y) === 0) err.row = 'Punkt (0,0) to magazyn';
    if (err.x || err.y || err.row) e.addresses[a.id] = err;
  }
  const ids = new Set(f.addresses.map((a) => String(a.id)));
  for (const p of f.parcels) {
    const err: FormErrors['parcels'][number] = {};
    if (!ids.has(p.addressId)) err.addressId = 'Wybierz adres';
    const prem = num(p.premium);
    if (!Number.isFinite(prem)) err.premium = 'Podaj premię';
    else if (prem < 0) err.premium = 'Premia nie może być ujemna';
    else if (!/^\d+([.,]\d{1,2})?$/.test(p.premium.trim())) err.premium = 'Maks. 2 miejsca po przecinku';
    if (err.addressId || err.premium) e.parcels[p.id] = err;
  }
  for (const field of PARAM_FIELDS) {
    const n = num(f.params[field.key]);
    if (!Number.isFinite(n)) e.params[field.key] = 'Podaj liczbę';
    else if (field.integer && !Number.isInteger(n)) e.params[field.key] = 'Liczba całkowita';
    else if (field.strict ? n <= field.min : n < field.min) e.params[field.key] = field.strict ? `Musi być > ${field.min}` : `Musi być ≥ ${field.min}`;
    else if (field.key === 'workHours' && n > 24) e.params[field.key] = 'Maks. 24 h';
  }
  e.count =
    Object.keys(e.addresses).length + Object.keys(e.parcels).length + Object.keys(e.params).length;
  return e;
}

/** Zamienia poprawny formularz na dane dla API. */
export function toScenario(f: FormState): Scenario {
  return {
    addresses: f.addresses.map((a) => ({ id: a.id, x: num(a.x), y: num(a.y) })),
    parcels: f.parcels.map((p) => ({ id: p.id, addressId: Number(p.addressId), premium: num(p.premium) })),
    params: Object.fromEntries(Object.entries(f.params).map(([k, v]) => [k, num(v)])) as unknown as Params,
    algorithm: f.algorithm,
  };
}

export const nextId = (rows: { id: number }[]) => rows.reduce((m, r) => Math.max(m, r.id), 0) + 1;

export function sampleData(): Pick<FormState, 'addresses' | 'parcels'> {
  const addresses: [number, number][] = [[3, 4], [8, 2], [12, 9], [5, 11], [15, 3], [2, 15], [10, 14], [18, 12]];
  const parcels: [number, number][] = [
    [1, 18], [1, 12], [2, 25], [3, 40], [3, 15], [4, 22], [5, 30], [6, 9], [7, 35], [7, 20], [8, 14], [2, 8],
  ];
  return {
    addresses: addresses.map(([x, y], i) => ({ id: i + 1, x: String(x), y: String(y) })),
    parcels: parcels.map(([a, prem], i) => ({ id: i + 1, addressId: String(a), premium: String(prem) })),
  };
}

export interface RandomOptions { addresses: number; parcels: number; maxCoord: number; minPremium: number; maxPremium: number }

export function randomData(o: RandomOptions): Pick<FormState, 'addresses' | 'parcels'> {
  const int = (lo: number, hi: number) => lo + Math.floor(Math.random() * (hi - lo + 1));
  const used = new Set<string>(['0,0']);
  const addresses: AddressRow[] = [];
  const capacity = (o.maxCoord + 1) ** 2 - 1;
  for (let i = 0; i < Math.min(o.addresses, capacity); i++) {
    let x: number, y: number;
    do {
      x = int(0, o.maxCoord);
      y = int(0, o.maxCoord);
    } while (used.has(`${x},${y}`));
    used.add(`${x},${y}`);
    addresses.push({ id: i + 1, x: String(x), y: String(y) });
  }
  const parcels: ParcelRow[] = addresses.length
    ? Array.from({ length: o.parcels }, (_, i) => ({
        id: i + 1,
        addressId: String(int(1, addresses.length)),
        premium: String(int(Math.round(o.minPremium * 100), Math.round(o.maxPremium * 100)) / 100),
      }))
    : [];
  return { addresses, parcels };
}
