import { Type } from 'class-transformer';
import { ArrayMaxSize, IsIn, IsInt, IsNumber, IsPositive, Max, Min, ValidateNested } from 'class-validator';

export const ALGORITHM_CHOICES = ['exact', 'greedy', 'annealing', 'all'] as const;
export type AlgorithmChoice = (typeof ALGORITHM_CHOICES)[number];

export class AddressDto {
  @IsInt({ message: 'Lp. adresu musi być liczbą całkowitą' })
  @Min(1)
  id: number;

  @IsInt({ message: 'X musi być liczbą całkowitą' })
  @Min(0, { message: 'X nie może być ujemne' })
  @Max(100_000)
  x: number;

  @IsInt({ message: 'Y musi być liczbą całkowitą' })
  @Min(0, { message: 'Y nie może być ujemne' })
  @Max(100_000)
  y: number;
}

export class ParcelDto {
  @IsInt()
  @Min(1)
  id: number;

  @IsInt({ message: 'Paczka musi mieć wybrany adres' })
  addressId: number;

  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Premia musi być liczbą (maks. 2 miejsca po przecinku)' })
  @Min(0, { message: 'Premia nie może być ujemna' })
  premium: number;
}

export class ParamsDto {
  @IsNumber() @IsPositive({ message: 'Cena paliwa musi być > 0' }) fuelPrice: number;
  @IsNumber() @IsPositive({ message: 'Spalanie musi być > 0' }) consumption: number;
  @IsNumber() @IsPositive({ message: 'Czas pracy musi być > 0' }) @Max(24) workHours: number;
  @IsInt({ message: 'Pojemność musi być liczbą całkowitą' }) @Min(1, { message: 'Pojemność musi być ≥ 1' }) capacity: number;
  @IsNumber() @IsPositive({ message: 'Prędkość musi być > 0' }) speed: number;
  @IsNumber() @Min(0, { message: 'Czas doręczenia nie może być ujemny' }) deliveryMinutes: number;
}

/** Cała definicja danych: adresy, paczki, parametry i wybrany algorytm. */
export class ScenarioDto {
  @ValidateNested({ each: true })
  @Type(() => AddressDto)
  @ArrayMaxSize(1000)
  addresses: AddressDto[];

  @ValidateNested({ each: true })
  @Type(() => ParcelDto)
  @ArrayMaxSize(2000)
  parcels: ParcelDto[];

  @ValidateNested()
  @Type(() => ParamsDto)
  params: ParamsDto;

  @IsIn(ALGORITHM_CHOICES)
  algorithm: AlgorithmChoice;
}

export const DEFAULT_PARAMS: ParamsDto = {
  fuelPrice: 6.5,
  consumption: 8,
  workHours: 8,
  capacity: 10,
  speed: 50,
  deliveryMinutes: 5,
};

/** Walidacja zależności między polami, której nie da się wyrazić dekoratorami. */
export function consistencyErrors(s: ScenarioDto): string[] {
  const errors: string[] = [];
  const ids = new Set<number>();
  for (const a of s.addresses) {
    if (ids.has(a.id)) errors.push(`Powtórzona Lp. adresu: ${a.id}`);
    ids.add(a.id);
    if (a.x === 0 && a.y === 0) errors.push(`Adres #${a.id} nie może leżeć w magazynie (0,0)`);
  }
  const parcelIds = new Set<number>();
  for (const p of s.parcels) {
    if (parcelIds.has(p.id)) errors.push(`Powtórzone ID paczki: ${p.id}`);
    parcelIds.add(p.id);
    if (!ids.has(p.addressId)) errors.push(`Paczka #${p.id} wskazuje nieistniejący adres #${p.addressId}`);
  }
  return errors;
}
