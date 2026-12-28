import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsNotEmpty } from 'class-validator';
import { EstadoBici } from '../../dominio/estado-bici';

/** El gestor solo puede volver a poner DISPONIBLE una bici reparada. */
export class CambiarEstadoBicicletaRequestDto {
  @ApiProperty({ enum: [EstadoBici.DISPONIBLE] })
  @IsIn([EstadoBici.DISPONIBLE])
  @IsNotEmpty()
  estado!: EstadoBici.DISPONIBLE;
}
