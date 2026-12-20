import { BadRequestException, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AlgorithmId, Instance, Problem, SimulationResult, exactAvailable, runAlgorithm } from '../algorithms';
import { SimulationRunEntity } from '../entities';
import { ScenarioDto, consistencyErrors } from '../scenario/scenario.dto';

export interface SimulationResponse {
  results: SimulationResult[];
  /** Indeks wyniku o największym zysku. */
  bestIndex: number;
  /** Algorytmy pominięte w trybie „Porównaj wszystkie” (np. dokładny dla zbyt dużych danych). */
  skippedAlgorithms: { algorithm: AlgorithmId; reason: string }[];
}

const EXACT_TOO_BIG = 'Za dużo danych dla algorytmu dokładnego (limit: 10 adresów z paczkami i 12 paczek)';

@Injectable()
export class SimulationService {
  constructor(private readonly db: DataSource) {}

  async simulate(scenario: ScenarioDto): Promise<SimulationResponse> {
    const errors = consistencyErrors(scenario);
    if (scenario.parcels.length === 0) errors.push('Brak paczek do symulacji');
    if (errors.length) throw new BadRequestException(errors);

    const instance: Instance = { addresses: scenario.addresses, parcels: scenario.parcels, params: scenario.params };
    const exactOk = exactAvailable(new Problem(instance));
    const skippedAlgorithms: SimulationResponse['skippedAlgorithms'] = [];

    let algorithms: AlgorithmId[];
    if (scenario.algorithm === 'all') {
      algorithms = exactOk ? ['exact', 'greedy', 'annealing'] : ['greedy', 'annealing'];
      if (!exactOk) skippedAlgorithms.push({ algorithm: 'exact', reason: EXACT_TOO_BIG });
    } else {
      if (scenario.algorithm === 'exact' && !exactOk) throw new BadRequestException([EXACT_TOO_BIG]);
      algorithms = [scenario.algorithm];
    }

    const results = algorithms.map((a) => runAlgorithm(instance, a));
    const bestIndex = results.reduce((best, r, i) => (r.summary.profit > results[best].summary.profit + 1e-9 ? i : best), 0);

    await this.db.getRepository(SimulationRunEntity).insert({
      algorithm: scenario.algorithm,
      profit: results[bestIndex].summary.profit,
      input: scenario,
      results,
    });

    return { results, bestIndex, skippedAlgorithms };
  }

  async history(limit = 20) {
    const runs = await this.db.getRepository(SimulationRunEntity).find({
      order: { id: 'DESC' },
      take: limit,
      select: { id: true, createdAt: true, algorithm: true, profit: true },
    });
    return runs;
  }
}
