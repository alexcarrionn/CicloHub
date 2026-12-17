import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsNumber, IsString } from 'class-validator';

/**
 * Datos para dar de alta una estación. El `gestorId` no está porque sale del
 * token. Los rangos de las coordenadas y de la capacidad no se comprueban aquí
 * para no repetir la regla: los aplican los valores del dominio.
 *
 * Los números llevan también `@IsNotEmpty()` para que un campo que falta
 * responda CAMPO_OBLIGATORIO y no VALOR_NO_VALIDO.
 */
export class CrearEstacionRequestDto {
  /** Calle o plaza en la que se encuentra. */
  @ApiProperty({ example: 'Calle Mayor, 1' })
  @IsString()
  @IsNotEmpty()
  nombre!: string;

  /** Es un texto para no perder el cero inicial. */
  @ApiProperty({ example: '03001' })
  @IsString()
  @IsNotEmpty()
  codigoPostal!: string;

  /** En grados, de -90 a 90. */
  @ApiProperty({ example: 38.3452 })
  @IsNumber()
  @IsNotEmpty()
  latitud!: number;

  /** En grados, de -180 a 180. */
  @ApiProperty({ example: -0.481 })
  @IsNumber()
  @IsNotEmpty()
  longitud!: number;

  /** Número de anclajes, entero de 1 a 40. */
  @ApiProperty({ example: 10 })
  @IsNumber()
  @IsNotEmpty()
  capacidad!: number;
}
