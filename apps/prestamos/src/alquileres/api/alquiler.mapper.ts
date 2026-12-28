import { Alquiler } from '../dominio/alquiler';
import { AlquilerResponseDto } from './dto/alquiler-response.dto';
import { DevolucionResponseDto } from './dto/devolucion-response.dto';

const MILISEGUNDOS_POR_SEGUNDO = 1000;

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

  /** Alquiler ya devuelto, con la estación y la duración (E3-72). */
  static aDtoDevolucion(alquiler: Alquiler): DevolucionResponseDto {
    return {
      ...AlquilerMapper.aDto(alquiler),
      estacionId: alquiler.estacionFinId ?? '',
      duracionSegundos: Math.round(
        (alquiler.duracionMilisegundos ?? 0) / MILISEGUNDOS_POR_SEGUNDO,
      ),
    };
  }
}
