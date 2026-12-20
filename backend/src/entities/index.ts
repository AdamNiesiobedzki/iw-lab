export * from './address.entity';
export * from './parcel.entity';
export * from './settings.entity';
export * from './simulation-run.entity';

import { AddressEntity } from './address.entity';
import { ParcelEntity } from './parcel.entity';
import { SettingsEntity } from './settings.entity';
import { SimulationRunEntity } from './simulation-run.entity';

export const ENTITIES = [AddressEntity, ParcelEntity, SettingsEntity, SimulationRunEntity];
