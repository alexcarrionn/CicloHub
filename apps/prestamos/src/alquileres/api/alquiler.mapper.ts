import { Alquiler } from '../dominio/alquiler';
import { AlquilerResponseDto } from './dto/alquiler-response.dto';

/** Convierte el agregado Alquiler al DTO público de respuesta. */
export class AlquilerMapper {
  static aDto(alquiler: Alquiler): AlquilerResponseDto {
    return {
      id: alquiler.id.value,
      bicicletaId: alquiler.bicicletaId,
      usuarioId: alquiler.usuarioId,
      inicio: alquiler.inicio,
      fin: alquiler.fin,
    };
  }
}
