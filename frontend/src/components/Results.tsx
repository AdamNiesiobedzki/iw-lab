import type { Address, Parcel, SimulationResponse } from '../types';
import { SKIP_REASONS, fmtClock, fmtDuration, fmtKm, fmtMoney, tripColor } from '../format';
import { RouteGraph } from './RouteGraph';

interface Props {
  response: SimulationResponse;
  selected: number;
  onSelect: (index: number) => void;
  addresses: Address[];
  parcels: Parcel[];
  stale: boolean;
}

/** Wyniki symulacji: porównanie algorytmów, podsumowanie, graf, plan i paczki pominięte (F-W1…F-W4). */
export function Results({ response, selected, onSelect, addresses, parcels, stale }: Props) {
  const r = response.results[selected];
  const s = r.summary;
  const timeShare = s.workMinutes / s.timeLimitMinutes;

  return (
    <section className="results" aria-live="polite">
      <h2>Wynik symulacji</h2>
      {stale && <div className="notice">Dane zmieniły się od ostatniej symulacji – kliknij „Symuluj”, aby przeliczyć.</div>}

      {response.results.length > 1 && (
        <div className="card">
          <h3>Porównanie algorytmów</h3>
          <table className="grid compare">
            <thead>
              <tr>
                <th>Algorytm</th>
                <th className="num">Zysk</th>
                <th className="num">Premie</th>
                <th className="num">Paliwo</th>
                <th className="num">Czas pracy</th>
                <th className="num">Dystans</th>
                <th className="num">Kursy</th>
                <th className="num">Doręczone</th>
                <th className="num">Obliczenia</th>
              </tr>
            </thead>
            <tbody>
              {response.results.map((x, i) => (
                <tr
                  key={x.algorithm}
                  className={`clickable ${i === selected ? 'selected' : ''}`}
                  onClick={() => onSelect(i)}
                  title="Pokaż ten wynik"
                >
                  <td>
                    <input type="radio" readOnly checked={i === selected} aria-label={`Pokaż wynik: ${x.algorithmName}`} />{' '}
                    {x.algorithmName}
                    {i === response.bestIndex && <span className="tag best">najlepszy</span>}
                    {x.optimal && <span className="tag">optimum</span>}
                  </td>
                  <td className="num strong">{fmtMoney(x.summary.profit)}</td>
                  <td className="num">{fmtMoney(x.summary.totalPremium)}</td>
                  <td className="num">{fmtMoney(x.summary.fuelCost)}</td>
                  <td className="num">{fmtDuration(x.summary.workMinutes)}</td>
                  <td className="num">{fmtKm(x.summary.distanceKm)}</td>
                  <td className="num">{x.summary.trips}</td>
                  <td className="num">{x.summary.delivered}/{x.summary.totalParcels}</td>
                  <td className="num">{x.computeMs < 1 ? '< 1' : Math.round(x.computeMs)} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
          {response.skippedAlgorithms.map((a) => (
            <p key={a.algorithm} className="muted small">Pominięto algorytm dokładny: {a.reason}.</p>
          ))}
        </div>
      )}

      <div className="tiles">
        <div className="tile hero">
          <span className="tile-label">Zysk kuriera</span>
          <span className="tile-value">{fmtMoney(s.profit)}</span>
          <span className="tile-sub">{r.algorithmName}{r.optimal ? ' · optimum' : r.optimal === false ? ' · przerwano (limit czasu)' : ''}</span>
        </div>
        <div className="tile">
          <span className="tile-label">Suma premii</span>
          <span className="tile-value">{fmtMoney(s.totalPremium)}</span>
          <span className="tile-sub">{s.delivered} z {s.totalParcels} paczek</span>
        </div>
        <div className="tile">
          <span className="tile-label">Koszt paliwa</span>
          <span className="tile-value">{fmtMoney(s.fuelCost)}</span>
          <span className="tile-sub">{fmtKm(s.distanceKm)}</span>
        </div>
        <div className="tile">
          <span className="tile-label">Czas pracy</span>
          <span className="tile-value">{fmtDuration(s.workMinutes)}</span>
          <span className="tile-sub">
            jazda {fmtDuration(s.driveMinutes)} · doręczenia {fmtDuration(s.deliveryMinutes)}
          </span>
          <div className="meter" title={`${Math.round(timeShare * 100)}% limitu ${fmtDuration(s.timeLimitMinutes)}`}>
            <div style={{ width: `${Math.min(100, timeShare * 100)}%` }} />
          </div>
          <span className="tile-sub">{Math.round(timeShare * 100)}% z limitu {fmtDuration(s.timeLimitMinutes)}</span>
        </div>
        <div className="tile">
          <span className="tile-label">Kursy</span>
          <span className="tile-value">{s.trips}</span>
          <span className="tile-sub">z powrotem do magazynu</span>
        </div>
      </div>

      <div className="result-layout">
        <div className="card">
          <h3>Graf kolejności dostaw</h3>
          <RouteGraph result={r} addresses={addresses} parcels={parcels} />
        </div>

        <div className="card">
          <h3>Plan dnia</h3>
          {r.trips.length === 0 ? (
            <p className="muted">Brak kursów.</p>
          ) : (
            <table className="grid plan">
              <thead>
                <tr>
                  <th title="Numer przejazdu – taki sam jak na grafie">Przejazd</th>
                  <th>Adres</th>
                  <th>Paczki</th>
                  <th className="num">Premia</th>
                  <th className="num">Odcinek</th>
                  <th className="num">Przyjazd</th>
                </tr>
              </thead>
              {r.trips.map((t, ti) => (
                <tbody key={t.no}>
                  <tr className="trip-row">
                    <td colSpan={6}>
                      <span className="swatch" style={{ background: tripColor(ti) }} /> Kurs {t.no} · start {fmtClock(t.startMinute)} ·{' '}
                      {t.parcels} paczek · {fmtKm(t.distanceKm)}
                    </td>
                  </tr>
                  {t.stops.map((st) => (
                    <tr key={st.step}>
                      <td>{st.step}</td>
                      <td>#{st.addressId} ({st.x}, {st.y})</td>
                      <td>{st.parcelIds.join(', ')}</td>
                      <td className="num">{fmtMoney(st.premium)}</td>
                      <td className="num">{fmtKm(st.legKm)}</td>
                      <td className="num">{fmtClock(st.arrivalMinute)}</td>
                    </tr>
                  ))}
                  <tr className="return-row">
                    <td>{t.stops[t.stops.length - 1].step + 1}</td>
                    <td colSpan={3}>Powrót do magazynu</td>
                    <td className="num">{fmtKm(t.returnLegKm)}</td>
                    <td className="num">{fmtClock(t.returnMinute)}</td>
                  </tr>
                </tbody>
              ))}
            </table>
          )}
          <p className="muted small">Godziny liczone od startu dnia pracy (0:00 = wyjazd z magazynu).</p>

          {r.skipped.length > 0 && (
            <>
              <h3>Paczki niedostarczone ({r.skipped.length})</h3>
              <table className="grid">
                <thead>
                  <tr>
                    <th>Paczka</th>
                    <th>Adres</th>
                    <th className="num">Premia</th>
                    <th>Powód</th>
                  </tr>
                </thead>
                <tbody>
                  {r.skipped.map((p) => (
                    <tr key={p.parcelId}>
                      <td>{p.parcelId}</td>
                      <td>#{p.addressId}</td>
                      <td className="num">{fmtMoney(p.premium)}</td>
                      <td>{SKIP_REASONS[p.reason]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
