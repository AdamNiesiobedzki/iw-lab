import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('parcels')
export class ParcelEntity {
  @PrimaryColumn('integer')
  id: number;

  @Column('integer')
  addressId: number;

  @Column('real')
  premium: number;
}
