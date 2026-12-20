import { PasoPorEstacion } from '../dominio/paso-por-estacion';
import { PasoPorEstacionResponseDto } from './dto/paso-por-estacion-response.dto';

/** Convierte un paso del histórico en la respuesta de la API. */
export class PasoPorEstacionMapper {
  static aDto(paso: PasoPorEstacion): PasoPorEstacionResponseDto {
    return { estacionId: paso.estacionId, llegadaEn: paso.llegadaEn };
  }
}
