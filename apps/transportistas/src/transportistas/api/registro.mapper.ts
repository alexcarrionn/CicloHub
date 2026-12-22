import type { DatosRegistro } from '../aplicacion/servicio-transportistas';

function comoTexto(valor: unknown): string {
  return typeof valor === 'string' ? valor : '';
}

/** Lo que llega en el cuerpo puede faltar o no ser texto: cuenta como vacío. */
export class RegistroMapper {
  static aDatos(cuerpo: Record<string, unknown> = {}): DatosRegistro {
    return {
      nombreCompleto: comoTexto(cuerpo.nombreCompleto),
      email: comoTexto(cuerpo.email),
      contrasena: comoTexto(cuerpo.contrasena),
    };
  }
}
