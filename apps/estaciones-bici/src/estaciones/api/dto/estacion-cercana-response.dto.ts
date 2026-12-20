import { ApiProperty } from '@nestjs/swagger';
import { EstadoEstacion } from '../../dominio/estado-estacion';

/** Estación próxima con su distancia y disponibilidad actual. */
export class EstacionCercanaResponseDto {
  @ApiProperty({ example: '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10' })
  id!: string;

  @ApiProperty({ example: 'Calle Mayor, 1' })
  nombre!: string;

  @ApiProperty({ example: '03001' })
  codigoPostal!: string;

  @ApiProperty({ example: 38.3452 })
  latitud!: number;

  @ApiProperty({ example: -0.481 })
  longitud!: number;

  @ApiProperty({ example: 10 })
  capacidad!: number;

  @ApiProperty({ enum: EstadoEstacion, example: EstadoEstacion.ACTIVA })
  estado!: EstadoEstacion;

  @ApiProperty({ description: 'Distancia en metros', example: 245.7 })
  distanciaMetros!: number;

  @ApiProperty({
    description: 'Bicis disponibles ancladas en la estación',
    example: 4,
  })
  bicicletasDisponibles!: number;
}
