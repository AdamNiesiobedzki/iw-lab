import { Column, Entity, PrimaryColumn } from 'typeorm';

/** Adres odbiorcy. Id = liczba porządkowa (Lp.) nadawana na froncie i stabilna po usunięciach. */
@Entity('addresses')
export class AddressEntity {
  @PrimaryColumn('integer')
  id: number;

  @Column('integer')
  x: number;

  @Column('integer')
  y: number;
}
