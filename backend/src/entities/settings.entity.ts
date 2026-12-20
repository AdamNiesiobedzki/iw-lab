import { Column, Entity, PrimaryColumn } from 'typeorm';

/** Parametry symulacji – w bazie jest zawsze dokładnie jeden wiersz (id = 1). */
@Entity('settings')
export class SettingsEntity {
  @PrimaryColumn('integer')
  id: number;

  @Column('real') fuelPrice: number;
  @Column('real') consumption: number;
  @Column('real') workHours: number;
  @Column('integer') capacity: number;
  @Column('real') speed: number;
  @Column('real') deliveryMinutes: number;
  @Column('text') algorithm: string;
}
