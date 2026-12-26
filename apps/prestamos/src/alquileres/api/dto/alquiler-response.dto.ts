import { ApiProperty } from '@nestjs/swagger';

/** Alquiler creado, tal como lo devuelve la API. */
export class AlquilerResponseDto {
  @ApiProperty({ example: '738d85c8-e1bc-4b6c-9d97-a1599858d04a' })
  id!: string;

  @ApiProperty({ example: 'c56a4180-65aa-42ec-a945-5fd21dec0538' })
  bicicletaId!: string;

  @ApiProperty({ example: '3b241101-e2bb-4255-8caf-4136c566a962' })
  usuarioId!: string;

  /** Hora de inicio del alquiler en formato ISO 8601. */
  @ApiProperty({ example: '2026-12-22T11:05:00.000Z' })
  inicio!: Date;

  /** Es `null` mientras el alquiler no se haya devuelto. */
  @ApiProperty({ example: null, type: Date, nullable: true })
  fin!: Date | null;
}
