import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

/**
 * Cambios en una estación (E3-109). Todos los campos son opcionales: lo que no
 * llegue se queda como está. La capacidad no se puede cambiar, y si llega se
 * rechaza como cualquier otro campo que no está aquí. Los rangos de las
 * coordenadas los comprueba el dominio, como en el alta.
 */
export class EditarEstacionRequestDto {
  /** Calle o plaza en la que se encuentra. */
  @ApiPropertyOptional({ example: 'Plaza de la Cruz, 2' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  nombre?: string;

  /** Es un texto para no perder el cero inicial. */
  @ApiPropertyOptional({ example: '30002' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  codigoPostal?: string;

  /** En grados, de -90 a 90. */
  @ApiPropertyOptional({ example: 37.985 })
  @IsOptional()
  @IsNumber()
  latitud?: number;

  /** En grados, de -180 a 180. */
  @ApiPropertyOptional({ example: -1.128 })
  @IsOptional()
  @IsNumber()
  longitud?: number;
}
