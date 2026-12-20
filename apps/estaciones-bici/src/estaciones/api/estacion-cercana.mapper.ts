import { EstacionCercana } from '../aplicacion/servicio-estaciones-cercanas';
import { EstacionCercanaResponseDto } from './dto/estacion-cercana-response.dto';

/** Convierte los datos de consulta en el contrato REST. */
export class EstacionCercanaMapper {
  static aDto(estacion: EstacionCercana): EstacionCercanaResponseDto {
    return { ...estacion };
  }
}
