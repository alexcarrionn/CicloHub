import { SolicitudAlta } from '../dominio/solicitud-alta';
import { SolicitudAltaResponseDto } from './dto/solicitud-alta-response.dto';

/** Convierte la solicitud del dominio en la respuesta de la API. */
export class SolicitudAltaMapper {
  static aDto(solicitud: SolicitudAlta): SolicitudAltaResponseDto {
    return {
      id: solicitud.id.value,
      nombre: solicitud.nombre,
      apellidos: solicitud.apellidos,
      organizacion: solicitud.organizacion,
      telefono: solicitud.telefono,
      email: solicitud.email.valor,
      plan: solicitud.plan.nombre,
      estado: solicitud.estado,
    };
  }
}
