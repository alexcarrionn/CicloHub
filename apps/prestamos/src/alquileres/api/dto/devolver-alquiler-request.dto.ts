import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { LONGITUD_MAXIMA_DESCRIPCION_AVERIA } from '@app/contratos';
import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateIf,
} from 'class-validator';

/** Datos para devolver la bici de un alquiler (E3-72). */
export class DevolverAlquilerRequestDto {
  /** Estación del gestor en la que se deja la bici. */
  @ApiProperty({ example: '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10' })
  @IsUUID('4')
  estacionId!: string;

  /** Si la bici está averiada. Entonces la descripción es obligatoria. */
  @ApiPropertyOptional({ example: false, default: false })
  @IsOptional()
  @IsBoolean()
  averiada?: boolean;

  /** Qué le pasa a la bici. Solo con `averiada: true`. */
  @ApiPropertyOptional({
    example: 'El freno trasero no funciona',
    maxLength: LONGITUD_MAXIMA_DESCRIPCION_AVERIA,
  })
  @ValidateIf((datos: DevolverAlquilerRequestDto) => datos.averiada === true)
  @IsString()
  @IsNotEmpty()
  @MaxLength(LONGITUD_MAXIMA_DESCRIPCION_AVERIA)
  descripcion?: string;
}
