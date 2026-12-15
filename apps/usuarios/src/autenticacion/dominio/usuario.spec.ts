import { UniqueEntityID } from '@app/shared';
import { datosPersonalesDePrueba } from '../../../test/datos-personales-de-prueba';
import { CuentaNoActivadaError } from './errores/cuenta-no-activada.error';
import { FaltanDatosPersonalesError } from './errores/faltan-datos-personales.error';
import { GestorDeUsuarioNoValidoError } from './errores/gestor-de-usuario-no-valido.error';
import { Usuario, UsuarioProps } from './usuario';
import { Email } from './email';
import { EstadoUsuario } from './estado-usuario';
import { Rol } from './rol';

const ID_USUARIO = '3b241101-e2bb-4255-8caf-4136c566a962';
const ID_GESTOR = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';

/** Propiedades de un usuario activo, con los cambios que necesite cada caso. */
function propsUsuario(cambios: Partial<UsuarioProps> = {}): UsuarioProps {
  return {
    email: Email.create('ana@um.es').value as Email,
    hashContrasena: 'hash-de-prueba',
    rol: Rol.USUARIO,
    estado: EstadoUsuario.ACTIVO,
    gestorId: ID_GESTOR,
    datosPersonales: datosPersonalesDePrueba(),
    ...cambios,
  };
}

/** Crea un usuario con `ID_USUARIO` como identificador. */
function crearUsuario(cambios: Partial<UsuarioProps> = {}) {
  return Usuario.create(
    propsUsuario(cambios),
    UniqueEntityID.create(ID_USUARIO),
  );
}

describe('Usuario', () => {
  // Caja blanca de create() junto con tieneGestorValido(): tres decisiones,
  // así que la complejidad ciclomática es 4 y hay 4 caminos independientes.
  describe('create: pruebas de camino básico', () => {
    it.each([
      ['C1: acepta un ADMIN sin gestor', Rol.ADMIN, null],
      ['C2: acepta un USUARIO con gestor', Rol.USUARIO, ID_GESTOR],
    ])('%s', (_caso, rol, gestorId) => {
      const resultado = crearUsuario({ rol, gestorId });

      expect(resultado.isRight()).toBe(true);
      expect(resultado.value).toMatchObject({ rol, gestorId });
    });

    it('C3: rechaza un usuario cuyo gestor no es válido para su rol', () => {
      const resultado = crearUsuario({ rol: Rol.ADMIN, gestorId: ID_GESTOR });

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(GestorDeUsuarioNoValidoError);
    });

    it('C4: rechaza un USUARIO sin datos personales', () => {
      const resultado = crearUsuario({ datosPersonales: null });

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(FaltanDatosPersonalesError);
    });
  });

  // Caja negra: todas las combinaciones de rol y gestor. También dan los
  // valores verdadero y falso a cada condición.
  describe('create: tabla de decisión de rol y gestor', () => {
    it.each([
      ['ADMIN sin gestor', Rol.ADMIN, null, true],
      ['ADMIN con gestor', Rol.ADMIN, ID_GESTOR, false],
      ['GESTOR sin gestor', Rol.GESTOR, null, false],
      ['GESTOR con gestor', Rol.GESTOR, ID_GESTOR, true],
      ['USUARIO sin gestor', Rol.USUARIO, null, false],
      ['USUARIO con gestor', Rol.USUARIO, ID_GESTOR, true],
    ])('%s', (_caso, rol, gestorId, aceptado) => {
      const resultado = crearUsuario({ rol, gestorId });

      expect(resultado.isRight()).toBe(aceptado);
    });
  });

  // rol !== USUARIO || datosPersonales !== null. El valor falso de las dos
  // condiciones es el camino C4.
  describe('create: pruebas de condición de los datos personales', () => {
    it.each([
      ['un ADMIN sin ellos', Rol.ADMIN, null, null],
      ['un GESTOR sin ellos', Rol.GESTOR, ID_GESTOR, null],
      [
        'un USUARIO con ellos',
        Rol.USUARIO,
        ID_GESTOR,
        datosPersonalesDePrueba(),
      ],
    ])('acepta %s', (_caso, rol, gestorId, datosPersonales) => {
      const resultado = crearUsuario({ rol, gestorId, datosPersonales });

      expect(resultado.isRight()).toBe(true);
    });
  });

  describe('create: identidad y datos', () => {
    it('conserva el id y los datos de un usuario guardado', () => {
      const props = propsUsuario();

      const usuario = Usuario.create(props, UniqueEntityID.create(ID_USUARIO))
        .value as Usuario;

      expect(usuario.id.value).toBe(ID_USUARIO);
      expect(usuario.email.equals(props.email)).toBe(true);
      expect(usuario.hashContrasena).toBe(props.hashContrasena);
      expect(usuario.estado).toBe(EstadoUsuario.ACTIVO);
      expect(usuario.datosPersonales).toBe(props.datosPersonales);
    });

    it('genera un id distinto para cada usuario nuevo', () => {
      const a = Usuario.create(propsUsuario()).value as Usuario;
      const b = Usuario.create(propsUsuario()).value as Usuario;

      expect(a.equals(b)).toBe(false);
    });
  });

  // Caja blanca: una decisión, dos caminos, que cubren también su condición.
  describe('comprobarActivo: pruebas de camino básico', () => {
    it('C1: rechaza a un usuario pendiente de activación', () => {
      const usuario = crearUsuario({ estado: EstadoUsuario.PENDIENTE })
        .value as Usuario;

      const resultado = usuario.comprobarActivo();

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(CuentaNoActivadaError);
    });

    it('C2: deja iniciar sesión a un usuario activo', () => {
      const usuario = crearUsuario({ estado: EstadoUsuario.ACTIVO })
        .value as Usuario;

      const resultado = usuario.comprobarActivo();

      expect(resultado.isRight()).toBe(true);
    });
  });
});
