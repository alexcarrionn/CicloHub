import { Anclaje } from '../dominio/anclaje';
import { Estacion } from '../dominio/estacion';
import { EstadoBici } from '../../bicicletas/dominio/estado-bici';
import { AnclajeResponseDto } from './dto/anclaje-response.dto';
import { AnclajesEstacionResponseDto } from './dto/anclajes-estacion-response.dto';

/** Convierte los anclajes del dominio en las respuestas de la API. */
export class AnclajeMapper {
  static aDto(anclaje: Anclaje): AnclajeResponseDto {
    return {
      id: anclaje.id.value,
      numero: anclaje.numero,
      estado: anclaje.estado,
      bicicletaId: anclaje.bicicletaId,
    };
  }

  static deEstacion(
    estacion: Estacion,
    estadosBicicletas: ReadonlyMap<string, EstadoBici>,
  ): AnclajesEstacionResponseDto {
    return {
      estacionId: estacion.id.value,
      capacidad: estacion.capacidad.valor,
      capacidadUtil: estacion.capacidadUtil,
      anclajes: estacion.anclajes.map((anclaje) => ({
        ...AnclajeMapper.aDto(anclaje),
        bicicletaEstado:
          anclaje.bicicletaId === null
            ? null
            : (estadosBicicletas.get(anclaje.bicicletaId) ?? null),
      })),
    };
  }
}
