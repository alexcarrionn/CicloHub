import { ApiProperty } from '@nestjs/swagger';
import { EstadoIncidencia } from '../../dominio/estado-incidencia';
import { TipoIncidencia } from '../../dominio/tipo-incidencia';

/**
 * Incidencia de la lista del gestor. No lleva quién la reportó: para saber qué
 * hay que arreglar no hace falta ese dato personal.
 */
export class IncidenciaResponseDto {
  @ApiProperty({ example: '5b0f6a1e-8c2d-5e4f-9a7b-3c1d2e4f6a80' })
  id!: string;

  @ApiProperty({ enum: TipoIncidencia, example: TipoIncidencia.AVERIA })
  tipo!: TipoIncidencia;

  /**
   * Bici averiada. En ESTACION_LLENA, la que ocupó el último anclaje o la que
   * ya no cupo: no quiere decir que esté averiada.
   */
  @ApiProperty({ example: 'b1c10003-0000-4000-8000-000000000000' })
  bicicletaId!: string;

  /** Estación en la que se devolvió la bici, o la que está llena. */
  @ApiProperty({ example: 'e5700001-0000-4000-8000-000000000001' })
  estacionId!: string;

  @ApiProperty({ example: 'El freno trasero no funciona' })
  descripcion!: string;

  @ApiProperty({ enum: EstadoIncidencia, example: EstadoIncidencia.ABIERTA })
  estado!: EstadoIncidencia;

  @ApiProperty({ example: '2026-12-21T10:00:00.000Z' })
  creadaEn!: Date;
}
