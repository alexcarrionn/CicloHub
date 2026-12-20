import { ApiProperty } from '@nestjs/swagger';

/** Una línea del histórico de una bici, tal como la devuelve la API. */
export class PasoPorEstacionResponseDto {
  /** Estación en la que se dejó la bici. */
  @ApiProperty({ example: '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10' })
  estacionId!: string;

  /** Cuándo se dejó en esa estación. */
  @ApiProperty({ example: '2026-12-18T10:00:00.000Z' })
  llegadaEn!: Date;
}
