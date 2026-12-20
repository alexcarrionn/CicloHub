import { Either, UniqueEntityID } from '@app/shared';
import { Email } from '../../autenticacion/dominio/email';
import { EstadoSolicitud } from '../dominio/estado-solicitud';
import { Plan } from '../dominio/plan';
import { SolicitudAlta } from '../dominio/solicitud-alta';
import { SolicitudAltaEntity } from './solicitud-alta.entity';

const ESTADOS = Object.values(EstadoSolicitud) as string[];

/**
 * Una fila que el dominio no acepta solo puede venir de datos corruptos: es un
 * fallo inesperado, no un error de negocio.
 */
function valorGuardado<E, T>(resultado: Either<E, T>, campo: string): T {
  if (resultado.isRight()) {
    return resultado.value;
  }
  throw new Error(`Solicitud de alta guardada con ${campo} no válido`);
}

function estadoGuardado(estado: string): EstadoSolicitud {
  if (!ESTADOS.includes(estado)) {
    throw new Error('Solicitud de alta guardada con estado no válido');
  }
  return estado as EstadoSolicitud;
}

/** Convierte entre el agregado `SolicitudAlta` y su fila de la base de datos. */
export class SolicitudAltaEntityMapper {
  /** Reconstruye el agregado con su `id`, sin generar eventos. */
  static aDominio(fila: SolicitudAltaEntity): SolicitudAlta {
    return valorGuardado(
      SolicitudAlta.create(
        {
          nombre: fila.nombre,
          apellidos: fila.apellidos,
          organizacion: fila.organizacion,
          telefono: fila.telefono,
          email: valorGuardado(Email.create(fila.email), 'email'),
          hashContrasena: fila.hashContrasena,
          plan: valorGuardado(Plan.create(fila.plan), 'plan'),
          estado: estadoGuardado(fila.estado),
        },
        UniqueEntityID.create(fila.id),
      ),
      'datos',
    );
  }

  /** `creadaEn` no se pone: la rellena la base de datos al insertar. */
  static aPersistencia(solicitud: SolicitudAlta): SolicitudAltaEntity {
    const fila = new SolicitudAltaEntity();
    fila.id = solicitud.id.value;
    fila.nombre = solicitud.nombre;
    fila.apellidos = solicitud.apellidos;
    fila.organizacion = solicitud.organizacion;
    fila.telefono = solicitud.telefono;
    fila.email = solicitud.email.valor;
    fila.hashContrasena = solicitud.hashContrasena;
    fila.plan = solicitud.plan.nombre;
    fila.estado = solicitud.estado;
    return fila;
  }
}
