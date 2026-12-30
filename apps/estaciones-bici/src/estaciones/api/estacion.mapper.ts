import { Estacion } from '../dominio/estacion';
import type { EstacionConDisponibilidad } from '../aplicacion/servicio-resumen-estaciones';
import { EstacionDisponibilidadResponseDto } from './dto/estacion-disponibilidad-response.dto';
import { EstacionResponseDto } from './dto/estacion-response.dto';

/** Convierte la estación del dominio en la respuesta de la API. */
export class EstacionMapper {
  static aDto(estacion: Estacion): EstacionResponseDto {
    // Cogemos las propiedades de la estacion y las utilizamos para crear el dto de respuesta
    const { id, ubicacion, capacidad, estado } = estacion;

    return {
      id: id.value,
      nombre: ubicacion.nombre,
      codigoPostal: ubicacion.codigoPostal,
      latitud: ubicacion.latitud,
      longitud: ubicacion.longitud,
      capacidad: capacidad.valor,
      estado,
    };
  }

  static aDtoConDisponibilidad(
    resumen: EstacionConDisponibilidad,
  ): EstacionDisponibilidadResponseDto {
    return {
      ...EstacionMapper.aDto(resumen.estacion),
      tieneHuecosLibres: resumen.tieneHuecosLibres,
      tieneBicisDisponibles: resumen.tieneBicisDisponibles,
    };
  }
}
