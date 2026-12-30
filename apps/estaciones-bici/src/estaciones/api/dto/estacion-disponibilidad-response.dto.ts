import { ApiProperty } from '@nestjs/swagger';
import { EstacionResponseDto } from './estacion-response.dto';

/** Estación con indicadores actuales de disponibilidad para el listado. */
export class EstacionDisponibilidadResponseDto extends EstacionResponseDto {
  @ApiProperty({
    description: 'Indica si hay al menos un anclaje operativo y libre',
    example: true,
  })
  tieneHuecosLibres!: boolean;

  @ApiProperty({
    description: 'Indica si hay al menos una bici DISPONIBLE anclada',
    example: true,
  })
  tieneBicisDisponibles!: boolean;
}
