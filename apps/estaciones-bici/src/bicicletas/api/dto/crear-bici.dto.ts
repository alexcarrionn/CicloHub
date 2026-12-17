import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsUUID } from 'class-validator';

/**
 * Datos para dar de alta una bicicleta. El `gestorId` no está porque sale del
 * token. El código, el estado y la fecha de alta los pone el sistema.
 */
export class CrearBicicletaRequestDto {
  /** Estación del gestor en la que se ancla la bicicleta. */
  @ApiProperty({ example: '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10' })
  @IsUUID('4')
  @IsNotEmpty()
  estacionId!: string;

  @ApiProperty({ example: 'Urbana 3' })
  @IsString()
  @IsNotEmpty()
  modelo!: string;
}
