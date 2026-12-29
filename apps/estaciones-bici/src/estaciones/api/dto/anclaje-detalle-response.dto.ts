import { ApiProperty } from '@nestjs/swagger';
import { EstadoBici } from '../../../bicicletas/dominio/estado-bici';
import { AnclajeResponseDto } from './anclaje-response.dto';

/** Anclaje de lectura con el estado de la bicicleta que contiene. */
export class AnclajeDetalleResponseDto extends AnclajeResponseDto {
  /** Estado real de la bicicleta anclada, o `null` si el anclaje está vacío. */
  @ApiProperty({ enum: EstadoBici, nullable: true, example: null })
  bicicletaEstado!: EstadoBici | null;
}
