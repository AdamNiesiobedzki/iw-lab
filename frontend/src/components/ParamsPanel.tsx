import { PARAM_FIELDS, type FormErrors, type ParamKey, type ParamsForm } from '../form';
import type { AlgorithmChoice } from '../types';

interface Props {
  params: ParamsForm;
  errors: FormErrors['params'];
  algorithm: AlgorithmChoice;
  exactDisabledReason: string | null;
  onParam: (key: ParamKey, value: string) => void;
  onAlgorithm: (a: AlgorithmChoice) => void;
}

const ALGORITHMS: { id: AlgorithmChoice; label: string; description: string }[] = [
  { id: 'exact', label: 'Dokładny', description: 'Branch & bound – gwarantuje optimum, tylko dla małych danych' },
  { id: 'greedy', label: 'Zachłanny + lokalna poprawa', description: 'Bardzo szybki, dobry wynik' },
  { id: 'annealing', label: 'Symulowane wyżarzanie', description: 'Wolniejszy, zwykle najlepszy wynik heurystyczny' },
  { id: 'all', label: 'Porównaj wszystkie', description: 'Uruchamia każdy dostępny algorytm i pokazuje porównanie' },
];

/** Parametry symulacji (F-S1) i wybór algorytmu (F-S3). */
export function ParamsPanel({ params, errors, algorithm, exactDisabledReason, onParam, onAlgorithm }: Props) {
  return (
    <section className="card params">
      <div>
        <h2>Parametry symulacji</h2>
        <div className="param-grid">
          {PARAM_FIELDS.map((f) => (
            <label key={f.key} className="param">
              <span className="param-label">{f.label}</span>
              <span className="input-unit">
                <input
                  type="number"
                  step={f.integer ? 1 : 'any'}
                  min={f.min}
                  value={params[f.key]}
                  aria-invalid={!!errors[f.key]}
                  onChange={(e) => onParam(f.key, e.target.value)}
                />
                <span className="unit">{f.unit}</span>
              </span>
              {errors[f.key] && <span className="field-error">{errors[f.key]}</span>}
            </label>
          ))}
        </div>
      </div>
      <fieldset className="algorithms">
        <legend>Algorytm</legend>
        {ALGORITHMS.map((a) => {
          const disabled = a.id === 'exact' && !!exactDisabledReason;
          return (
            <label key={a.id} className={`radio ${disabled ? 'disabled' : ''}`} title={disabled ? exactDisabledReason! : undefined}>
              <input
                type="radio"
                name="algorithm"
                value={a.id}
                checked={algorithm === a.id}
                disabled={disabled}
                onChange={() => onAlgorithm(a.id)}
              />
              <span>
                <strong>{a.label}</strong>
                <small>{disabled ? exactDisabledReason : a.description}</small>
              </span>
            </label>
          );
        })}
      </fieldset>
    </section>
  );
}
