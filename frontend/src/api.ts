import type { Limits, Scenario, SimulationResponse } from './types';

async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const message = data?.message;
    throw new Error(Array.isArray(message) ? message.join('\n') : message ?? `Błąd serwera (${res.status})`);
  }
  return data as T;
}

export const api = {
  loadScenario: () => request<Scenario>('GET', '/api/scenario'),
  saveScenario: (s: Scenario) => request<Scenario>('PUT', '/api/scenario', s),
  simulate: (s: Scenario) => request<SimulationResponse>('POST', '/api/simulate', s),
  limits: () => request<Limits>('GET', '/api/limits'),
};
