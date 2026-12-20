import { BadRequestException, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AddressEntity, ParcelEntity, SettingsEntity } from '../entities';
import { AlgorithmChoice, DEFAULT_PARAMS, ScenarioDto, consistencyErrors } from './scenario.dto';

/** Jedyna definicja danych w bazie (F-D1): wczytywana przy wejściu na ekran i nadpisywana przy zapisie. */
@Injectable()
export class ScenarioService {
  constructor(private readonly db: DataSource) {}

  async load(): Promise<ScenarioDto> {
    const [addresses, parcels, settings] = await Promise.all([
      this.db.getRepository(AddressEntity).find({ order: { id: 'ASC' } }),
      this.db.getRepository(ParcelEntity).find({ order: { id: 'ASC' } }),
      this.db.getRepository(SettingsEntity).findOneBy({ id: 1 }),
    ]);
    const { id: _id, algorithm, ...params } = settings ?? { id: 1, algorithm: 'annealing', ...DEFAULT_PARAMS };
    return {
      addresses: addresses.map(({ id, x, y }) => ({ id, x, y })),
      parcels: parcels.map(({ id, addressId, premium }) => ({ id, addressId, premium })),
      params,
      algorithm: algorithm as AlgorithmChoice,
    };
  }

  /** Nadpisuje całą definicję w jednej transakcji (F-D1a). */
  async save(scenario: ScenarioDto): Promise<ScenarioDto> {
    const errors = consistencyErrors(scenario);
    if (errors.length) throw new BadRequestException(errors);
    await this.db.transaction(async (tx) => {
      await tx.clear(ParcelEntity);
      await tx.clear(AddressEntity);
      if (scenario.addresses.length) await tx.insert(AddressEntity, scenario.addresses);
      if (scenario.parcels.length) await tx.insert(ParcelEntity, scenario.parcels);
      await tx.save(SettingsEntity, { id: 1, ...scenario.params, algorithm: scenario.algorithm });
    });
    return this.load();
  }
}
