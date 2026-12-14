import { ApiProperty } from '@nestjs/swagger';
import type { RespuestaSalud } from './salud';
import { type NombreServicio, SERVICIOS } from './servicios';

/** Respuesta de `GET /salud` de la pasarela o de un microservicio. */
export class SaludResponseDto implements RespuestaSalud {
  /** Quién responde: la pasarela o el nombre del microservicio. */
  @ApiProperty({
    enum: ['gateway', ...Object.values(SERVICIOS)],
    example: 'prestamos',
  })
  servicio!: NombreServicio | 'gateway';

  /** Siempre `ok`: si el servicio no está en marcha, no responde. */
  @ApiProperty({ enum: ['ok'], example: 'ok' })
  estado!: 'ok';
}
