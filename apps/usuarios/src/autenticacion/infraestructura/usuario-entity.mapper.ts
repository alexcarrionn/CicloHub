import { Either, UniqueEntityID } from '@app/shared';
import { DatosPersonales } from '../dominio/datos-personales';
import { Email } from '../dominio/email';
import { EstadoUsuario } from '../dominio/estado-usuario';
import { Rol } from '../dominio/rol';
import { Usuario } from '../dominio/usuario';
import { UsuarioEntity } from './usuario.entity';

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

function enumGuardado<T extends string>(
  valores: Record<string, T>,
  valor: string,
  campo: string,
): T {
  if (!(Object.values(valores) as string[]).includes(valor)) {
    throw new Error(`Usuario guardado con ${campo} no válido`);
  }
  return valor as T;
}

function datosPersonalesGuardados(fila: UsuarioEntity): DatosPersonales | null {
  if (
    fila.nombre === null ||
    fila.apellidos === null ||
    fila.telefono === null ||
    fila.fechaNacimiento === null
  ) {
    return null;
  }
  return valorGuardado(
    DatosPersonales.create({
      nombre: fila.nombre,
      apellidos: fila.apellidos,
      telefono: fila.telefono,
      fechaNacimiento: fila.fechaNacimiento,
    }),
    'datos personales',
  );
}

/** Convierte entre el agregado `Usuario` y su fila de la base de datos. */
export class UsuarioEntityMapper {
  /** Reconstruye el agregado con su `id`, sin generar eventos. */
  static aDominio(fila: UsuarioEntity): Usuario {
    return valorGuardado(
      Usuario.create(
        {
          email: valorGuardado(Email.create(fila.email), 'email'),
          hashContrasena: fila.hashContrasena,
          rol: enumGuardado(Rol, fila.rol, 'rol'),
          estado: enumGuardado(EstadoUsuario, fila.estado, 'estado'),
          gestorId: fila.gestorId,
          datosPersonales: datosPersonalesGuardados(fila),
        },
        UniqueEntityID.create(fila.id),
      ),
      'datos',
    );
  }

  /** `creadoEn` no se pone: lo rellena la base de datos al insertar. */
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
    return fila;
  }
}
