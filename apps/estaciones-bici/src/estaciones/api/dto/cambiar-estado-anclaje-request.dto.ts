import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty } from 'class-validator';
import { EstadoAnclaje } from '../../dominio/estado-anclaje';

/** Nuevo estado de un anclaje. */
export class CambiarEstadoAnclajeRequestDto {
  @ApiProperty({ enum: EstadoAnclaje, example: EstadoAnclaje.AVERIADO })
  @IsEnum(EstadoAnclaje)
  @IsNotEmpty()
  estado!: EstadoAnclaje;
}
