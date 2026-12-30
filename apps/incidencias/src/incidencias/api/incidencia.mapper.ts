import { ResumenIncidencia } from '../aplicacion/vista-incidencias';
import { IncidenciaResponseDto } from './dto/incidencia-response.dto';

/** Convierte las incidencias del modelo de lectura en respuestas de la API. */
export class IncidenciaMapper {
  static aDto(resumen: ResumenIncidencia): IncidenciaResponseDto {
    return {
      id: resumen.id,
      tipo: resumen.tipo,
      bicicletaId: resumen.bicicletaId,
      estacionId: resumen.estacionId,
      descripcion: resumen.descripcion,
      estado: resumen.estado,
      creadaEn: resumen.creadaEn,
    };
  }
}
