import type { AddressRow, FormErrors, ParcelRow } from '../form';

interface Props {
  rows: ParcelRow[];
  addresses: AddressRow[];
  errors: FormErrors['parcels'];
  onChange: (rows: ParcelRow[]) => void;
  onAdd: () => void;
  onRemove: (id: number) => void;
}

/** Tabela 2: paczki (adres z listy + premia). */
export function ParcelTable({ rows, addresses, errors, onChange, onAdd, onRemove }: Props) {
  const update = (id: number, field: 'addressId' | 'premium', value: string) =>
    onChange(rows.map((r) => (r.id === id ? { ...r, [field]: value } : r)));

  const total = rows.reduce((s, r) => s + (Number(r.premium.replace(',', '.')) || 0), 0);

  return (
    <section className="card">
      <header className="card-header">
        <h2>Paczki</h2>
        <span className="muted">
          {rows.length} paczek · premie razem {total.toLocaleString('pl-PL', { style: 'currency', currency: 'PLN' })}
        </span>
      </header>
      <table className="grid">
        <thead>
          <tr>
            <th className="col-lp">ID</th>
            <th>Adres</th>
            <th>Premia [zł]</th>
            <th className="col-action" />
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={4} className="empty">Brak paczek.</td>
            </tr>
          )}
          {rows.map((r) => {
            const e = errors[r.id] ?? {};
            return (
              <tr key={r.id}>
                <td className="col-lp">{r.id}</td>
                <td>
                  <select
                    value={r.addressId}
                    aria-label={`Adres paczki ${r.id}`}
                    aria-invalid={!!e.addressId}
                    onChange={(ev) => update(r.id, 'addressId', ev.target.value)}
                  >
                    <option value="">— wybierz —</option>
                    {addresses.map((a) => (
                      <option key={a.id} value={String(a.id)}>
                        #{a.id} ({a.x || '?'}, {a.y || '?'})
                      </option>
                    ))}
                  </select>
                  {e.addressId && <div className="field-error">{e.addressId}</div>}
                </td>
                <td>
                  <input
                    type="number"
                    step={0.01}
                    min={0}
                    value={r.premium}
                    aria-label={`Premia paczki ${r.id}`}
                    aria-invalid={!!e.premium}
                    onChange={(ev) => update(r.id, 'premium', ev.target.value)}
                  />
                  {e.premium && <div className="field-error">{e.premium}</div>}
                </td>
                <td className="col-action">
                  <button type="button" className="icon-btn" title="Usuń paczkę" onClick={() => onRemove(r.id)}>
                    ✕
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <button type="button" className="btn-secondary" onClick={onAdd} disabled={addresses.length === 0}>
        + Dodaj paczkę
      </button>
      {addresses.length === 0 && <span className="muted hint">Najpierw dodaj adres.</span>}
    </section>
  );
}
