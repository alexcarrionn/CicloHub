import { ApiProperty } from '@nestjs/swagger';
import { type NombreServicio, SERVICIOS } from '@app/contratos';

/** Estado de un microservicio en `GET /salud/servicios`. */
export class EstadoServicioResponseDto {
  /** Nombre del microservicio. */
  @ApiProperty({ enum: Object.values(SERVICIOS), example: 'prestamos' })
  servicio!: NombreServicio;

  /** `ok` si respondió a `GET /salud` a tiempo y sin error. */
  @ApiProperty({ enum: ['ok', 'sin respuesta'], example: 'ok' })
  estado!: 'ok' | 'sin respuesta';
}
