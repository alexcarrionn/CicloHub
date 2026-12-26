import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsUUID } from 'class-validator';

/** Datos necesarios para alquilar una bicicleta. La identidad sale del token. */
export class CrearAlquilerRequestDto {
  /** Identificador de la bicicleta que se quiere alquilar. */
  @ApiProperty({ example: 'c56a4180-65aa-42ec-a945-5fd21dec0538' })
  @IsUUID('4')
  @IsNotEmpty()
  bicicletaId!: string;
}
