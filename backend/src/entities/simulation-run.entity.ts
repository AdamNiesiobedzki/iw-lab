import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** Historia uruchomień symulacji (F-D2). */
@Entity('simulation_runs')
export class SimulationRunEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @CreateDateColumn()
  createdAt: Date;

  @Column('text')
  algorithm: string;

  @Column('real')
  profit: number;

  @Column('simple-json')
  input: unknown;

  @Column('simple-json')
  results: unknown;
}
