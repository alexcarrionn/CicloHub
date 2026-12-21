import { datosPersonalesDePrueba } from '../../../test/datos-personales-de-prueba';
import { Email } from '../dominio/email';
import { EstadoUsuario } from '../dominio/estado-usuario';
import { Rol } from '../dominio/rol';
import { Usuario, UsuarioProps } from '../dominio/usuario';
import { UsuarioEntityMapper } from './usuario-entity.mapper';
import { UsuarioEntity } from './usuario.entity';

const GESTOR_ID = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';

function usuario(cambios: Partial<UsuarioProps> = {}): Usuario {
  return Usuario.create({
    email: Email.create('ana@ejemplo.es').value as Email,
    hashContrasena: 'hash-de-prueba',
    rol: Rol.USUARIO,
    estado: EstadoUsuario.ACTIVO,
    gestorId: GESTOR_ID,
    datosPersonales: datosPersonalesDePrueba(),
    ...cambios,
  }).value as Usuario;
}

describe('UsuarioEntityMapper', () => {
  it('pasa a la fila todos los datos, con los datos personales en columnas', () => {
    const original = usuario();

    const fila = UsuarioEntityMapper.aPersistencia(original);

    expect(fila).toBeInstanceOf(UsuarioEntity);
    expect(fila).toEqual({
      id: original.id.value,
      email: 'ana@ejemplo.es',
      hashContrasena: 'hash-de-prueba',
      rol: 'USUARIO',
      estado: 'ACTIVO',
      gestorId: GESTOR_ID,
      nombre: 'Ana',
      apellidos: 'García López',
      telefono: '600000000',
      fechaNacimiento: '2000-02-29',
    });
  });

  it.each([
    ['un USUARIO con datos personales', usuario()],
    [
      'un GESTOR sin datos personales',
      usuario({ rol: Rol.GESTOR, datosPersonales: null }),
    ],
    [
      'un ADMIN sin gestor',
      usuario({ rol: Rol.ADMIN, gestorId: null, datosPersonales: null }),
    ],
  ])('reconstruye %s con su id', (_caso, original) => {
    const reconstruido = UsuarioEntityMapper.aDominio(
      UsuarioEntityMapper.aPersistencia(original),
    );

    expect(reconstruido.equals(original)).toBe(true);
    expect(reconstruido.email.equals(original.email)).toBe(true);
    expect(reconstruido).toMatchObject({
      rol: original.rol,
      estado: original.estado,
      gestorId: original.gestorId,
      hashContrasena: original.hashContrasena,
    });
    expect(reconstruido.datosPersonales).toEqual(original.datosPersonales);
  });

  it.each([
    ['el rol', { rol: 'OPERARIO' }],
    ['el estado', { estado: 'BLOQUEADO' }],
    ['el email', { email: 'sin-arroba' }],
  ])('lanza un error si la fila tiene %s no válido', (_campo, cambios) => {
    const fila = {
      ...UsuarioEntityMapper.aPersistencia(usuario()),
      ...cambios,
    };

    expect(() => UsuarioEntityMapper.aDominio(fila)).toThrow(
      /Usuario guardado/,
    );
  });
});
