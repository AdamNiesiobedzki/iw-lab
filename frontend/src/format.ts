const money = new Intl.NumberFormat('pl-PL', { style: 'currency', currency: 'PLN' });
const num1 = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const num2 = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 2, minimumFractionDigits: 2 });

export const fmtMoney = (v: number) => money.format(v);
export const fmtKm = (v: number) => `${num2.format(v)} km`;
export const fmtNum1 = (v: number) => num1.format(v);

/** Minuty → „5 h 07 min”. */
export function fmtDuration(minutes: number): string {
  const total = Math.round(minutes);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h > 0 ? `${h} h ${String(m).padStart(2, '0')} min` : `${m} min`;
}

/** Minuta dnia → zegar względny „+1:23”. */
export function fmtClock(minutes: number): string {
  const total = Math.round(minutes);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/**
 * Kolory kursów – kategoryczna paleta referencyjna w stałej kolejności (nie cyklujemy barw).
 * Kursy powyżej ósmego dostają neutralną szarość i rozróżnia je numer na krawędziach.
 */
export const TRIP_COLORS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
export const OVERFLOW_COLOR = '#8a8a8a';
export const tripColor = (index: number) => TRIP_COLORS[index] ?? OVERFLOW_COLOR;

export const SKIP_REASONS: Record<string, string> = {
  OUT_OF_RANGE: 'Poza zasięgiem – nawet osobny kurs przekracza czas pracy',
  UNPROFITABLE: 'Nieopłacalna – premia nie pokrywa kosztu paliwa',
  NO_TIME_OR_CAPACITY: 'Brak czasu lub miejsca w aucie',
};
