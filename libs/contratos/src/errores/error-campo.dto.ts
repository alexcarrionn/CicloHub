import { ApiProperty } from '@nestjs/swagger';

/** Campo de la petición que no es válido. */
export class ErrorCampoDto {
  /** Nombre del campo, por ejemplo `email`. */
  @ApiProperty({ example: 'email' })
  campo!: string;

  /** Qué le pasa, como código que traduce el front. */
  @ApiProperty({ example: 'CAMPO_OBLIGATORIO' })
  codigo!: string;
}
