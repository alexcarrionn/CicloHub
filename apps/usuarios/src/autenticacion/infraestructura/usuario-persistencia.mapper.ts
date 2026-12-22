import { Either, UniqueEntityID } from '@app/shared';
import { DatosPersonales } from '../dominio/datos-personales';
import { Email } from '../dominio/email';
import { EstadoUsuario } from '../dominio/estado-usuario';
import { Rol } from '../dominio/rol';
import { Usuario } from '../dominio/usuario';
import { UsuarioEntity } from './usuario.entity';

const ROLES = Object.values(Rol) as string[];
const ESTADOS = Object.values(EstadoUsuario) as string[];

/**
 * Una fila que el dominio no acepta solo puede venir de datos corruptos: es un
 * fallo inesperado, no un error de negocio.
 */
function valorGuardado<E, T>(resultado: Either<E, T>, campo: string): T {
  if (resultado.isRight()) {
    return resultado.value;
  }
  throw new Error(`Usuario guardado con ${campo} no válido`);
}

function rolGuardado(rol: string): Rol {
  if (!ROLES.includes(rol)) {
    throw new Error('Usuario guardado con rol no válido');
  }
  return rol as Rol;
}

function estadoGuardado(estado: string): EstadoUsuario {
  if (!ESTADOS.includes(estado)) {
    throw new Error('Usuario guardado con estado no válido');
  }
  return estado as EstadoUsuario;
}

/**
 * Los datos personales van en 4 columnas: o están todas (USUARIO) o ninguna
 * (ADMIN o GESTOR). Una mezcla también es un dato corrupto.
 */
function datosPersonalesGuardados(fila: UsuarioEntity): DatosPersonales | null {
  const { nombre, apellidos, telefono, fechaNacimiento } = fila;
  if (
    nombre === null &&
    apellidos === null &&
    telefono === null &&
    fechaNacimiento === null
  ) {
    return null;
  }
  if (
    nombre === null ||
    apellidos === null ||
    telefono === null ||
    fechaNacimiento === null
  ) {
    throw new Error('Usuario guardado con datos personales incompletos');
  }
  return valorGuardado(
    DatosPersonales.create({ nombre, apellidos, telefono, fechaNacimiento }),
    'datos personales',
  );
}

/**
 * Convierte entre el agregado `Usuario` y su fila de la base de datos. Al
 * reconstruir se reutiliza el id y no se generan eventos.
 */
export class UsuarioPersistenciaMapper {
  static aDominio(fila: UsuarioEntity): Usuario {
    return valorGuardado(
      Usuario.create(
        {
          email: valorGuardado(Email.create(fila.email), 'email'),
          hashContrasena: fila.hashContrasena,
          rol: rolGuardado(fila.rol),
          estado: estadoGuardado(fila.estado),
          gestorId: fila.gestorId,
          datosPersonales: datosPersonalesGuardados(fila),
          privacidadAceptadaEn: fila.privacidadAceptadaEn,
        },
        UniqueEntityID.create(fila.id),
      ),
      'datos',
    );
  }

  static aPersistencia(usuario: Usuario): UsuarioEntity {
    const fila = new UsuarioEntity();
    const datos = usuario.datosPersonales;
    fila.id = usuario.id.value;
    fila.email = usuario.email.valor;
    fila.hashContrasena = usuario.hashContrasena;
    fila.rol = usuario.rol;
    fila.estado = usuario.estado;
    fila.gestorId = usuario.gestorId;
    fila.nombre = datos?.nombre ?? null;
    fila.apellidos = datos?.apellidos ?? null;
    fila.telefono = datos?.telefono ?? null;
    fila.fechaNacimiento = datos?.fechaNacimiento ?? null;
    fila.privacidadAceptadaEn = usuario.privacidadAceptadaEn;
    return fila;
  }
}
