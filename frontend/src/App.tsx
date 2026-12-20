import { useEffect, useMemo, useState } from 'react';
import { api } from './api';
import { AddressTable } from './components/AddressTable';
import { ParamsPanel } from './components/ParamsPanel';
import { ParcelTable } from './components/ParcelTable';
import { Results } from './components/Results';
import {
  DEFAULT_PARAMS,
  type FormState,
  type RandomOptions,
  nextId,
  randomData,
  sampleData,
  toForm,
  toScenario,
  validate,
} from './form';
import type { Limits, Scenario, SimulationResponse } from './types';

type Status = { kind: 'info' | 'error' | 'success'; text: string } | null;

const EMPTY: FormState = toForm({ addresses: [], parcels: [], params: DEFAULT_PARAMS, algorithm: 'annealing' });

export function App() {
  const [form, setForm] = useState<FormState>(EMPTY);
  const [savedJson, setSavedJson] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<'save' | 'simulate' | null>(null);
  const [status, setStatus] = useState<Status>(null);
  const [limits, setLimits] = useState<Limits | null>(null);
  const [response, setResponse] = useState<SimulationResponse | null>(null);
  const [simulatedScenario, setSimulatedScenario] = useState<Scenario | null>(null);
  const [selected, setSelected] = useState(0);
  const [random, setRandom] = useState<RandomOptions>({ addresses: 8, parcels: 12, maxCoord: 20, minPremium: 5, maxPremium: 50 });

  // F-D1: przy wejściu na ekran wczytujemy jedyną definicję z bazy
  useEffect(() => {
    Promise.all([api.loadScenario(), api.limits()])
      .then(([scenario, lim]) => {
        setForm(toForm(scenario));
        setSavedJson(JSON.stringify(scenario));
        setLimits(lim);
      })
      .catch((e) => setStatus({ kind: 'error', text: `Nie udało się wczytać danych z serwera: ${e.message}` }))
      .finally(() => setLoading(false));
  }, []);

  const errors = useMemo(() => validate(form), [form]);
  const scenario = useMemo(() => (errors.count === 0 ? toScenario(form) : null), [form, errors]);
  const dirty = scenario ? JSON.stringify(scenario) !== savedJson : true;
  const stale = !!simulatedScenario && JSON.stringify(scenario) !== JSON.stringify(simulatedScenario);

  const addressesWithParcels = new Set(form.parcels.map((p) => p.addressId)).size;
  const exactDisabledReason =
    limits && (addressesWithParcels > limits.exact.maxAddresses || form.parcels.length > limits.exact.maxParcels)
      ? `Niedostępny: maks. ${limits.exact.maxAddresses} adresów z paczkami i ${limits.exact.maxParcels} paczek`
      : null;

  // gdy dane urosną ponad limit, przełączamy z algorytmu dokładnego na porównanie pozostałych
  useEffect(() => {
    if (exactDisabledReason && form.algorithm === 'exact') setForm((f) => ({ ...f, algorithm: 'all' }));
  }, [exactDisabledReason, form.algorithm]);

  const update = (patch: Partial<FormState>) => setForm((f) => ({ ...f, ...patch }));

  const removeAddress = (id: number) => {
    const linked = form.parcels.filter((p) => p.addressId === String(id)).length;
    if (linked > 0 && !confirm(`Pod adresem #${id} jest ${linked} paczek. Usunąć adres razem z nimi?`)) return;
    update({
      addresses: form.addresses.filter((a) => a.id !== id),
      parcels: form.parcels.filter((p) => p.addressId !== String(id)),
    });
  };

  const save = async (): Promise<boolean> => {
    if (!scenario) return false;
    setBusy('save');
    try {
      const saved = await api.saveScenario(scenario);
      setSavedJson(JSON.stringify(saved));
      setStatus({ kind: 'success', text: 'Zapisano dane w bazie.' });
      return true;
    } catch (e) {
      setStatus({ kind: 'error', text: (e as Error).message });
      return false;
    } finally {
      setBusy(null);
    }
  };

  const simulate = async () => {
    if (!scenario) return;
    // F-D1a: zapis przed każdą symulacją
    if (dirty && !(await save())) return;
    setBusy('simulate');
    setStatus({ kind: 'info', text: 'Liczenie…' });
    try {
      const res = await api.simulate(scenario);
      setResponse(res);
      setSelected(res.bestIndex);
      setSimulatedScenario(scenario);
      setStatus(null);
    } catch (e) {
      setStatus({ kind: 'error', text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  };

  const replaceData = (data: Pick<FormState, 'addresses' | 'parcels'>) => {
    if ((form.addresses.length || form.parcels.length) && !confirm('Zastąpić obecne adresy i paczki?')) return;
    update(data);
  };

  const canSimulate = !!scenario && form.parcels.length > 0 && !busy;

  if (loading) return <div className="loading">Wczytywanie danych…</div>;

  return (
    <div className="app">
      <header className="app-header">
        <div>
          <h1>Optymalizacja zysku kuriera</h1>
          <p className="muted">
            Wybór paczek i kolejności dostaw z magazynu (0, 0) – maksymalizacja zysku: premie − koszt paliwa.
          </p>
        </div>
        <div className="data-tools">
          <button type="button" className="btn-secondary" onClick={() => replaceData(sampleData())}>
            Dane przykładowe
          </button>
          <details className="random">
            <summary className="btn-secondary">Losowe dane</summary>
            <div className="random-panel">
              {(
                [
                  ['addresses', 'Adresów'],
                  ['parcels', 'Paczek'],
                  ['maxCoord', 'Maks. X/Y'],
                  ['minPremium', 'Premia od'],
                  ['maxPremium', 'Premia do'],
                ] as const
              ).map(([k, label]) => (
                <label key={k}>
                  {label}
                  <input
                    type="number"
                    min={k === 'minPremium' ? 0 : 1}
                    value={random[k]}
                    onChange={(e) => setRandom({ ...random, [k]: Math.max(0, Number(e.target.value)) })}
                  />
                </label>
              ))}
              <button
                type="button"
                className="btn-primary small"
                disabled={random.addresses < 1 || random.maxCoord < 1 || random.minPremium > random.maxPremium}
                onClick={() => replaceData(randomData(random))}
              >
                Generuj
              </button>
            </div>
          </details>
        </div>
      </header>

      <div className="tables">
        <AddressTable
          rows={form.addresses}
          errors={errors.addresses}
          parcelCount={(id) => form.parcels.filter((p) => p.addressId === String(id)).length}
          onChange={(addresses) => update({ addresses })}
          onAdd={() => update({ addresses: [...form.addresses, { id: nextId(form.addresses), x: '', y: '' }] })}
          onRemove={removeAddress}
        />
        <ParcelTable
          rows={form.parcels}
          addresses={form.addresses}
          errors={errors.parcels}
          onChange={(parcels) => update({ parcels })}
          onAdd={() =>
            update({
              parcels: [
                ...form.parcels,
                {
                  id: nextId(form.parcels),
                  addressId: form.addresses.length === 1 ? String(form.addresses[0].id) : '',
                  premium: '',
                },
              ],
            })
          }
          onRemove={(id) => update({ parcels: form.parcels.filter((p) => p.id !== id) })}
        />
      </div>

      <ParamsPanel
        params={form.params}
        errors={errors.params}
        algorithm={form.algorithm}
        exactDisabledReason={exactDisabledReason}
        onParam={(key, value) => update({ params: { ...form.params, [key]: value } })}
        onAlgorithm={(algorithm) => update({ algorithm })}
      />

      <div className="actions">
        <button type="button" className="btn-primary big" disabled={!canSimulate} onClick={simulate}>
          {busy === 'simulate' ? 'Liczenie…' : 'Symuluj'}
        </button>
        <button type="button" className="btn-secondary" disabled={!scenario || !dirty || !!busy} onClick={save}>
          {busy === 'save' ? 'Zapisywanie…' : dirty ? 'Zapisz' : 'Zapisano'}
        </button>
        <span className="muted">
          {errors.count > 0
            ? `Popraw błędy w formularzu (${errors.count}).`
            : form.parcels.length === 0
              ? 'Dodaj co najmniej jedną paczkę.'
              : dirty
                ? 'Niezapisane zmiany – zostaną zapisane przy symulacji.'
                : ''}
        </span>
        {status && <div className={`status ${status.kind}`} role="status">{status.text}</div>}
      </div>

      {response && simulatedScenario && (
        <Results
          response={response}
          selected={selected}
          onSelect={setSelected}
          addresses={simulatedScenario.addresses}
          parcels={simulatedScenario.parcels}
          stale={stale}
        />
      )}
    </div>
  );
}
