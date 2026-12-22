import { comoTexto } from '../../compartido/api/como-texto';
import type { DatosRegistro } from '../aplicacion/servicio-transportistas';

export class RegistroMapper {
  static aDatos(cuerpo: Record<string, unknown> = {}): DatosRegistro {
    return {
      nombreCompleto: comoTexto(cuerpo.nombreCompleto),
      email: comoTexto(cuerpo.email),
      contrasena: comoTexto(cuerpo.contrasena),
    };
  }
}
