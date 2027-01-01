import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsInt, Min } from 'class-validator';

export class ActualizarLimitesUsoRequestDto {
  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    minimum: 0,
    example: 120,
    description: 'Nuevo límite diario en minutos, null para quitar límite.',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  limiteDiarioMinutos?: number | null;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    minimum: 0,
    example: 600,
    description: 'Nuevo límite semanal en minutos, null para quitar límite.',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  limiteSemanalMinutos?: number | null;
}
