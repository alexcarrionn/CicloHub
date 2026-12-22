import { Usuario } from '../../autenticacion/dominio/usuario';
import { CuentaResponseDto } from './dto/cuenta-response.dto';

/** Convierte el usuario recién activado en la respuesta de la API. */
export class CuentaMapper {
  static aDto(usuario: Usuario): CuentaResponseDto {
    return {
      id: usuario.id.value,
      email: usuario.email.valor,
      rol: usuario.rol,
      estado: usuario.estado,
      // Un usuario activado con código siempre tiene gestor.
      gestorId: usuario.gestorId ?? '',
    };
  }
}
