import { ApiProperty } from '@nestjs/swagger';
import { AlquilerResponseDto } from './alquiler-response.dto';

/** Alquiler cerrado al devolver la bici (E3-72). */
export class DevolucionResponseDto extends AlquilerResponseDto {
  /** Estación en la que se ha devuelto la bici. */
  @ApiProperty({ example: '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10' })
  estacionId!: string;

  /** Duración del alquiler, en segundos. */
  @ApiProperty({ example: 1500 })
  duracionSegundos!: number;
}
