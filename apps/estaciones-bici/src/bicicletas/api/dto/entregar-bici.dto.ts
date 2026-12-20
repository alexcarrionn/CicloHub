import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsUUID } from 'class-validator';

/** Datos para dejar una bici EN_TRANSITO en la estación de destino. */
export class EntregarBicicletaRequestDto {
  /** Estación del gestor en la que se deja la bici. */
  @ApiProperty({ example: '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10' })
  @IsUUID('4')
  @IsNotEmpty()
  estacionId!: string;
}
