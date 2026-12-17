import { ApiProperty } from '@nestjs/swagger';
import { EstadoAnclaje } from '../../dominio/estado-anclaje';

/** Anclaje de una estación, tal como lo devuelve la API. */
export class AnclajeResponseDto {
  @ApiProperty({ example: 'b1d3c0a2-7e4f-4b8a-9c6d-1e2f3a4b5c6d' })
  id!: string;

  /** Posición en la estación, de 1 a la capacidad. */
  @ApiProperty({ example: 1 })
  numero!: number;

  @ApiProperty({ enum: EstadoAnclaje, example: EstadoAnclaje.OPERATIVO })
  estado!: EstadoAnclaje;

  /** Bici anclada, o `null` si está libre. */
  @ApiProperty({
    type: String,
    nullable: true,
    example: null,
  })
  bicicletaId!: string | null;
}
