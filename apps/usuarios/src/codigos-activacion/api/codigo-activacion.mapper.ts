import type { CodigoActivacionConEstado } from '../aplicacion/servicio-codigos-activacion';
import type { CodigoActivacionResponseDto } from './codigo-activacion-response.dto';

/** Del modelo de dominio al DTO de respuesta. */
export class CodigoActivacionMapper {
  static aDto({
    codigoActivacion,
    estado,
  }: CodigoActivacionConEstado): CodigoActivacionResponseDto {
    return {
      id: codigoActivacion.id.value,
      codigo: codigoActivacion.codigo.valor,
      estado,
      emitidoEn: codigoActivacion.emitidoEn.toISOString(),
      caducaEn: codigoActivacion.caducaEn.toISOString(),
      usadoEn: codigoActivacion.usadoEn?.toISOString() ?? null,
    };
  }
}
