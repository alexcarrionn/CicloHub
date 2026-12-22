import { datosPersonalesDePrueba } from '../../../test/datos-personales-de-prueba';
import { Email } from '../dominio/email';
import { EstadoUsuario } from '../dominio/estado-usuario';
import { Rol } from '../dominio/rol';
import { Usuario, UsuarioProps } from '../dominio/usuario';
import { UsuarioPersistenciaMapper } from './usuario-persistencia.mapper';
import { UsuarioEntity } from './usuario.entity';

const GESTOR_ID = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';
const ACEPTADA_EN = new Date('2026-12-21T10:00:00Z');

function usuarioDePrueba(cambios: Partial<UsuarioProps> = {}): Usuario {
  return Usuario.create({
    email: Email.create('ana@ejemplo.es').value as Email,
    hashContrasena: 'hash-de-prueba',
    rol: Rol.USUARIO,
    estado: EstadoUsuario.ACTIVO,
    gestorId: GESTOR_ID,
    datosPersonales: datosPersonalesDePrueba(),
    privacidadAceptadaEn: ACEPTADA_EN,
    ...cambios,
  }).value as Usuario;
}

const adminDePrueba = () =>
  usuarioDePrueba({
    rol: Rol.ADMIN,
    gestorId: null,
    datosPersonales: null,
    privacidadAceptadaEn: null,
  });

describe('UsuarioPersistenciaMapper', () => {
  it('pasa a la fila todos los datos de un USUARIO, con los datos personales en columnas', () => {
    const usuario = usuarioDePrueba();

    const fila = UsuarioPersistenciaMapper.aPersistencia(usuario);

    expect(fila).toBeInstanceOf(UsuarioEntity);
    expect(fila).toEqual({
      id: usuario.id.value,
      email: 'ana@ejemplo.es',
      hashContrasena: 'hash-de-prueba',
      rol: 'USUARIO',
      estado: 'ACTIVO',
      gestorId: GESTOR_ID,
      nombre: 'Ana',
      apellidos: 'García López',
      telefono: '+34600000000',
      fechaNacimiento: '2000-02-29',
      privacidadAceptadaEn: ACEPTADA_EN,
    });
  });

  it('deja a null las columnas de datos personales de un ADMIN', () => {
    const fila = UsuarioPersistenciaMapper.aPersistencia(adminDePrueba());

    expect(fila).toMatchObject({
      gestorId: null,
      nombre: null,
      apellidos: null,
      telefono: null,
      fechaNacimiento: null,
      privacidadAceptadaEn: null,
    });
  });

  it.each([
    ['un USUARIO', usuarioDePrueba],
    ['un ADMIN sin datos personales', adminDePrueba],
  ])('reconstruye %s igual, con su id', (_caso, crear) => {
    const usuario = crear();

    const reconstruido = UsuarioPersistenciaMapper.aDominio(
      UsuarioPersistenciaMapper.aPersistencia(usuario),
    );

    expect(reconstruido.equals(usuario)).toBe(true);
    expect(reconstruido.email.equals(usuario.email)).toBe(true);
    expect(reconstruido.rol).toBe(usuario.rol);
    expect(reconstruido.estado).toBe(usuario.estado);
    expect(reconstruido.gestorId).toBe(usuario.gestorId);
    expect(reconstruido.privacidadAceptadaEn).toEqual(
      usuario.privacidadAceptadaEn,
    );
    if (usuario.datosPersonales === null) {
      expect(reconstruido.datosPersonales).toBeNull();
    } else {
      expect(
        reconstruido.datosPersonales?.equals(usuario.datosPersonales),
      ).toBe(true);
    }
    expect(reconstruido.pullDomainEvents()).toHaveLength(0);
  });

  // Caja negra: una fila que el dominio no acepta solo puede venir de datos
  // corruptos. Es un fallo inesperado, no un error de negocio.
  it.each([
    ['email no válido', { email: 'no-es-un-email' }],
    ['rol no válido', { rol: 'JEFE' }],
    ['estado no válido', { estado: 'BORRADO' }],
    ['datos personales no válido', { telefono: '600000000' }],
    ['datos personales incompletos', { telefono: null }],
    ['datos no válido', { gestorId: null }],
  ])('lanza un error si la fila tiene %s', (mensaje, cambios) => {
    const fila: UsuarioEntity = {
      ...UsuarioPersistenciaMapper.aPersistencia(usuarioDePrueba()),
      ...cambios,
    };

    expect(() => UsuarioPersistenciaMapper.aDominio(fila)).toThrow(
      new RegExp(`con ${mensaje}`),
    );
  });
});
