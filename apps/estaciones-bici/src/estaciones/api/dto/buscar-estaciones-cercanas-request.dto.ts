import { Type } from 'class-transformer';
import { IsNumber, IsOptional, IsPositive } from 'class-validator';

/** Coordenadas y radio de búsqueda enviados como parámetros de consulta. */
export class BuscarEstacionesCercanasRequestDto {
  /** Latitud del usuario, en grados. */
  @Type(() => Number)
  @IsNumber()
  latitud!: number;

  /** Longitud del usuario, en grados. */
  @Type(() => Number)
  @IsNumber()
  longitud!: number;

  /** Radio en kilómetros; si se omite, la búsqueda usa un kilómetro. */
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @IsPositive()
  radioKm?: number;
}
