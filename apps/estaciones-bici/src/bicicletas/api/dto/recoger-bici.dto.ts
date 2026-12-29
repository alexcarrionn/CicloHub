import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsUUID } from 'class-validator';

/** Datos para recoger una bici de una estación. */
export class RecogerBicicletaRequestDto {
  /**
   * Estación en la que tiene que estar anclada la bici. La app de
   * transportistas solo deja operar en las estaciones en las que se está
   * inscrito, así que no basta con el id de la bici.
   */
  @ApiProperty({ example: '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10' })
  @IsUUID('4')
  @IsNotEmpty()
  estacionId!: string;
}
