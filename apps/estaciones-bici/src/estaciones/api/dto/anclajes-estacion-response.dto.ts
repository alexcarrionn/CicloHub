import { ApiProperty } from '@nestjs/swagger';
import { AnclajeDetalleResponseDto } from './anclaje-detalle-response.dto';

/** Anclajes de una estación, con su capacidad. */
export class AnclajesEstacionResponseDto {
  @ApiProperty({ example: '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10' })
  estacionId!: string;

  /** Número de anclajes con los que se dio de alta. */
  @ApiProperty({ example: 10 })
  capacidad!: number;

  /** Anclajes que no están averiados. */
  @ApiProperty({ example: 9 })
  capacidadUtil!: number;

  /** Ordenados por número. */
  @ApiProperty({ type: [AnclajeDetalleResponseDto] })
  anclajes!: AnclajeDetalleResponseDto[];
}
