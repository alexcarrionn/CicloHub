import { ApiProperty } from '@nestjs/swagger';

export class LimitesUsoResponseDto {
  @ApiProperty({
    type: Number,
    nullable: true,
    example: 120,
    description:
      'Límite de minutos diarios de alquiler. null significa sin límite, 0 significa sin nuevos alquileres.',
  })
  limiteDiarioMinutos: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    example: 600,
    description:
      'Límite de minutos semanales de alquiler. null significa sin límite, 0 significa sin nuevos alquileres.',
  })
  limiteSemanalMinutos: number | null;
}
