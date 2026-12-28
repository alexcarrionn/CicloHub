import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

/** Motivo de la baja. La fecha la pone el sistema. */
export class DarDeBajaBicicletaRequestDto {
  /** Obligatorio, con 500 caracteres como máximo. */
  @ApiProperty({ example: 'Rueda pinchada', maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  motivo!: string;
}
