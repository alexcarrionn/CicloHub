import { ApiProperty } from '@nestjs/swagger';
import type { SolicitudOcuparAnclaje } from '@app/contratos';
import { IsBoolean, IsUUID } from 'class-validator';

/** Petición interna de prestamos al devolver una bici (E3-72). */
export class OcuparAnclajeRequestDto implements SolicitudOcuparAnclaje {
  /** Id de este intento de devolución, nuevo en cada intento. */
  @ApiProperty({ example: '5b0c3f1e-8a2d-4c6e-9f10-2a3b4c5d6e7f' })
  @IsUUID('4')
  intentoId!: string;

  @ApiProperty({ example: 'f2d3c1a0-1b2c-4d5e-8f90-123456789abc' })
  @IsUUID('4')
  alquilerId!: string;

  @ApiProperty({ example: 'c56a4180-65aa-42ec-a945-5fd21dec0538' })
  @IsUUID('4')
  bicicletaId!: string;

  /** Estación del gestor en la que se devuelve la bici. */
  @ApiProperty({ example: '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10' })
  @IsUUID('4')
  estacionId!: string;

  /** Si el usuario ha reportado una avería: la bici queda NO_DISPONIBLE. */
  @ApiProperty({ example: false })
  @IsBoolean()
  averiada!: boolean;
}
