import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ErrorCampoDto } from './error-campo.dto';

/**
 * Formato común de los errores de la API. El front traduce `codigo` al idioma
 * de la persona; `mensaje` es para quien desarrolla.
 */
export class ErrorResponseDto {
  @ApiProperty({ example: 'VALIDACION' })
  codigo!: string;

  @ApiProperty({ example: 'La petición tiene campos no válidos' })
  mensaje!: string;

  /** Solo en los errores de validación: los campos que fallan. */
  @ApiPropertyOptional({ type: [ErrorCampoDto] })
  errores?: ErrorCampoDto[];
}
