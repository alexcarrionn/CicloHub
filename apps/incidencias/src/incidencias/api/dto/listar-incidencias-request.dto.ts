import { IsEnum, IsOptional } from 'class-validator';
import { EstadoIncidencia } from '../../dominio/estado-incidencia';
import { TipoIncidencia } from '../../dominio/tipo-incidencia';

/** Filtros de la lista, enviados como parámetros de consulta. */
export class ListarIncidenciasRequestDto {
  /** Solo las incidencias en este estado; si se omite, todas. */
  @IsOptional()
  @IsEnum(EstadoIncidencia)
  estado?: EstadoIncidencia;

  /** Solo las incidencias de este tipo; si se omite, todas. */
  @IsOptional()
  @IsEnum(TipoIncidencia)
  tipo?: TipoIncidencia;
}
