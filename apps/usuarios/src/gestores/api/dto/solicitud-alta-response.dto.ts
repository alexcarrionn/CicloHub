import { ApiProperty } from '@nestjs/swagger';
import { NombrePlan } from '../../dominio/plan';
import { EstadoSolicitud } from '../../dominio/estado-solicitud';

/**
 * Solicitud de alta tal como la ve quien la ha enviado. No lleva la
 * contraseña ni su hash.
 */
export class SolicitudAltaResponseDto {
  @ApiProperty({ example: '6f0c7a52-1d8e-4b7a-9c3e-2a1b5d4e8f90' })
  id!: string;

  @ApiProperty({ example: 'Lucía' })
  nombre!: string;

  @ApiProperty({ example: 'Martínez Pérez' })
  apellidos!: string;

  @ApiProperty({ example: 'Ayuntamiento de Murcia' })
  organizacion!: string;

  @ApiProperty({ example: '+34968000000' })
  telefono!: string;

  @ApiProperty({ example: 'lucia@ayto-ejemplo.es' })
  email!: string;

  @ApiProperty({ enum: NombrePlan, example: NombrePlan.BASICO })
  plan!: NombrePlan;

  /** Siempre `PENDIENTE` al crearla: la revisa el admin. */
  @ApiProperty({ enum: EstadoSolicitud, example: EstadoSolicitud.PENDIENTE })
  estado!: EstadoSolicitud;
}
