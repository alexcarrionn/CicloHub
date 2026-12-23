import { UniqueEntityID } from '@app/shared';
import {
  DATOS_VALIDOS,
  datosPersonalesDePrueba,
} from '../../../test/datos-personales-de-prueba';
import { DatosPersonales } from './datos-personales';
import { CuentaNoActivadaError } from './errores/cuenta-no-activada.error';
import { DatoPersonalNoValidoError } from './errores/dato-personal-no-valido.error';
import { EdadMinimaNoAlcanzadaError } from './errores/edad-minima-no-alcanzada.error';
import { FaltanDatosPersonalesError } from './errores/faltan-datos-personales.error';
import { GestorDeUsuarioNoValidoError } from './errores/gestor-de-usuario-no-valido.error';
import { PoliticaNoAceptadaError } from './errores/politica-no-aceptada.error';
import { NuevoUsuarioConCodigo, Usuario, UsuarioProps } from './usuario';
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
    privacidadAceptadaEn: null,
    ...cambios,
  };
}

/** Reloj fijo: el dominio no lee la hora, la recibe. */
const AHORA = new Date('2026-12-21T10:00:00Z');
const HOY = '2026-12-21';

/**
 * Datos de una activación correcta, con los cambios que necesite cada caso.
 * `fechaNacimiento` va aparte porque está dentro de `DatosPersonales`.
 */
function datosActivacion(
  cambios: Partial<NuevoUsuarioConCodigo> & { fechaNacimiento?: string } = {},
): NuevoUsuarioConCodigo {
  const { fechaNacimiento = DATOS_VALIDOS.fechaNacimiento, ...resto } = cambios;
  return {
    email: Email.create('ana@um.es').value as Email,
    hashContrasena: 'hash-de-prueba',
    gestorId: ID_GESTOR,
    datosPersonales: DatosPersonales.create({
      ...DATOS_VALIDOS,
      fechaNacimiento,
    }).value as DatosPersonales,
    aceptaPrivacidad: true,
    ahora: AHORA,
    hoy: HOY,
    ...resto,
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

  // Caja blanca de activarConCodigo(): tres decisiones (política, fecha futura
  // y edad), así que la complejidad ciclomática es 4 y hay 4 caminos.
  describe('activarConCodigo: pruebas de camino básico', () => {
    it('C1: rechaza el alta si no acepta la política de privacidad', () => {
      const resultado = Usuario.activarConCodigo(
        datosActivacion({ aceptaPrivacidad: false }),
      );

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(PoliticaNoAceptadaError);
    });

    it('C2: rechaza una fecha de nacimiento futura', () => {
      const resultado = Usuario.activarConCodigo(
        datosActivacion({ fechaNacimiento: '2026-12-22' }),
      );

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(DatoPersonalNoValidoError);
      expect(resultado.value).toMatchObject({ campo: 'fechaNacimiento' });
    });

    it('C3: rechaza a quien no ha cumplido la edad mínima', () => {
      const resultado = Usuario.activarConCodigo(
        datosActivacion({ fechaNacimiento: '2015-06-01' }),
      );

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(EdadMinimaNoAlcanzadaError);
    });

    it('C4: crea un USUARIO activo en el gestor del código', () => {
      const resultado = Usuario.activarConCodigo(datosActivacion());

      expect(resultado.isRight()).toBe(true);
      const usuario = resultado.value as Usuario;
      expect(usuario.rol).toBe(Rol.USUARIO);
      expect(usuario.estado).toBe(EstadoUsuario.ACTIVO);
      expect(usuario.gestorId).toBe(ID_GESTOR);
      expect(usuario.privacidadAceptadaEn).toEqual(AHORA);
    });
  });

  // Caja negra: valores límite de la edad mínima (16 años) y de la fecha
  // futura, con HOY = 2026-12-21 salvo en los casos del 29 de febrero.
  describe('activarConCodigo: valores límite de la fecha de nacimiento', () => {
    it.each([
      ['cumplió 16 años ayer', '2010-12-20', HOY],
      ['cumple 16 años hoy', '2010-12-21', HOY],
      ['nació un 29 de febrero y cumple 16 hoy', '2012-02-29', '2028-02-29'],
      [
        'nació un 29 de febrero y, sin 29 en el año 2100, cumple el 1 de marzo',
        '2084-02-29',
        '2100-03-01',
      ],
    ])('acepta a quien %s', (_caso, fechaNacimiento, hoy) => {
      const resultado = Usuario.activarConCodigo(
        datosActivacion({ fechaNacimiento, hoy }),
      );

      expect(resultado.isRight()).toBe(true);
    });

    it.each([
      ['cumple 16 años mañana', '2010-12-22', HOY],
      ['nació hoy', HOY, HOY],
      ['nació un 29 de febrero y cumple 16 mañana', '2012-02-29', '2028-02-28'],
      [
        'nació un 29 de febrero y en el año 2100 aún es 28',
        '2084-02-29',
        '2100-02-28',
      ],
    ])('rechaza por edad a quien %s', (_caso, fechaNacimiento, hoy) => {
      const resultado = Usuario.activarConCodigo(
        datosActivacion({ fechaNacimiento, hoy }),
      );

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(EdadMinimaNoAlcanzadaError);
    });
  });
});
