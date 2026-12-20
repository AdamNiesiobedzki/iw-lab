import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { join } from 'path';
import { ENTITIES } from './entities';
import { ScenarioController } from './scenario/scenario.controller';
import { ScenarioService } from './scenario/scenario.service';
import { SimulationController } from './simulation/simulation.controller';
import { SimulationService } from './simulation/simulation.service';

export const DATABASE_FILE = process.env.DB_FILE ?? join(__dirname, '..', 'data', 'courier.sqlite');

@Module({
  imports: [
    TypeOrmModule.forRoot({
      // SQLite w WebAssembly (sql.js) – nie wymaga kompilacji natywnej; baza zapisywana do pliku
      type: 'sqljs',
      location: DATABASE_FILE,
      autoSave: true,
      entities: ENTITIES,
      synchronize: true,
    }),
  ],
  controllers: [ScenarioController, SimulationController],
  providers: [ScenarioService, SimulationService],
})
export class AppModule {}
