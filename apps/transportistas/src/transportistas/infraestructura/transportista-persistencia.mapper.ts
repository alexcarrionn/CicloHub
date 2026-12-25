import { Either } from '../../compartido/dominio/either';
import { Email } from '../dominio/email';
import { DatoNoValidoError } from '../dominio/errores/dato-no-valido.error';
import { NombreCompleto } from '../dominio/nombre-completo';
import { Transportista } from '../dominio/transportista';

/** Modelo de persistencia: la cuenta tal como se guarda en json-server. */
export interface TransportistaPersistencia {
  id: string;
  nombreCompleto: string;
  email: string;
  hashContrasena: string;
}

/** Un dato guardado que no es válido es un fallo inesperado, no de negocio. */
function valorGuardado<T>(resultado: Either<DatoNoValidoError, T>): T {
  if (resultado.isLeft()) {
    throw new Error(
      `Transportista guardado con datos no válidos: ${resultado.value.codigo}`,
    );
  }
  return resultado.value;
}

export class TransportistaPersistenciaMapper {
  static aPersistencia(
    transportista: Transportista,
  ): TransportistaPersistencia {
    return {
      id: transportista.id,
      nombreCompleto: transportista.nombreCompleto.valor,
      email: transportista.email.valor,
      hashContrasena: transportista.hashContrasena,
    };
  }

  static aDominio(guardado: TransportistaPersistencia): Transportista {
    return Transportista.create(
      {
        nombreCompleto: valorGuardado(
          NombreCompleto.create(guardado.nombreCompleto),
        ),
        email: valorGuardado(Email.create(guardado.email)),
        hashContrasena: guardado.hashContrasena,
      },
      String(guardado.id),
    );
  }
}
