import type { AddressRow, FormErrors } from '../form';

interface Props {
  rows: AddressRow[];
  errors: FormErrors['addresses'];
  parcelCount: (addressId: number) => number;
  onChange: (rows: AddressRow[]) => void;
  onAdd: () => void;
  onRemove: (id: number) => void;
}

/** Tabela 1: adresy (Lp. nadawana automatycznie + współrzędne X, Y). */
export function AddressTable({ rows, errors, parcelCount, onChange, onAdd, onRemove }: Props) {
  const update = (id: number, field: 'x' | 'y', value: string) =>
    onChange(rows.map((r) => (r.id === id ? { ...r, [field]: value } : r)));

  return (
    <section className="card">
      <header className="card-header">
        <h2>Adresy</h2>
        <span className="muted">{rows.length} adresów · magazyn w punkcie (0, 0)</span>
      </header>
      <table className="grid">
        <thead>
          <tr>
            <th className="col-lp">Lp.</th>
            <th>X [km]</th>
            <th>Y [km]</th>
            <th className="col-num">Paczek</th>
            <th className="col-action" />
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={5} className="empty">Brak adresów – dodaj pierwszy adres.</td>
            </tr>
          )}
          {rows.map((r) => {
            const e = errors[r.id] ?? {};
            return (
              <tr key={r.id} className={e.row ? 'row-error' : undefined}>
                <td className="col-lp">#{r.id}</td>
                {(['x', 'y'] as const).map((f) => (
                  <td key={f}>
                    <input
                      type="number"
                      step={1}
                      min={0}
                      value={r[f]}
                      aria-label={`${f.toUpperCase()} adresu ${r.id}`}
                      aria-invalid={!!(e[f] || e.row)}
                      onChange={(ev) => update(r.id, f, ev.target.value)}
                    />
                    {e[f] && <div className="field-error">{e[f]}</div>}
                    {f === 'y' && e.row && <div className="field-error">{e.row}</div>}
                  </td>
                ))}
                <td className="col-num">{parcelCount(r.id)}</td>
                <td className="col-action">
                  <button type="button" className="icon-btn" title="Usuń adres" onClick={() => onRemove(r.id)}>
                    ✕
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <button type="button" className="btn-secondary" onClick={onAdd}>
        + Dodaj adres
      </button>
    </section>
  );
}
