import { Test } from '@nestjs/testing';
import { left, UnexpectedError } from '@app/shared';
import {
  DATOS_VALIDOS,
  datosPersonalesDePrueba,
} from '../../../test/datos-personales-de-prueba';
import { CifradorContrasenas } from '../../autenticacion/dominio/cifrador-contrasenas';
import { Email } from '../../autenticacion/dominio/email';
import { DatoPersonalNoValidoError } from '../../autenticacion/dominio/errores/dato-personal-no-valido.error';
import { EdadMinimaNoAlcanzadaError } from '../../autenticacion/dominio/errores/edad-minima-no-alcanzada.error';
import { EmailNoValidoError } from '../../autenticacion/dominio/errores/email-no-valido.error';
import { EmailYaRegistradoError } from '../../autenticacion/dominio/errores/email-ya-registrado.error';
import { PoliticaNoAceptadaError } from '../../autenticacion/dominio/errores/politica-no-aceptada.error';
import { EstadoUsuario } from '../../autenticacion/dominio/estado-usuario';
import { RepositorioUsuarios } from '../../autenticacion/dominio/repositorio-usuarios';
import { Rol } from '../../autenticacion/dominio/rol';
import { Usuario } from '../../autenticacion/dominio/usuario';
import { RepositorioUsuariosEnMemoria } from '../../autenticacion/infraestructura/repositorio-usuarios-en-memoria';
import { Codigo } from '../../codigos-activacion/dominio/codigo';
import {
  CodigoActivacion,
  DIAS_VIGENCIA_CODIGO,
} from '../../codigos-activacion/dominio/codigo-activacion';
import { CodigoActivacionCaducadoError } from '../../codigos-activacion/dominio/errores/codigo-activacion-caducado.error';
import { CodigoActivacionNoEncontradoError } from '../../codigos-activacion/dominio/errores/codigo-activacion-no-encontrado.error';
import { CodigoActivacionYaUsadoError } from '../../codigos-activacion/dominio/errores/codigo-activacion-ya-usado.error';
import { Reloj } from '../../codigos-activacion/dominio/reloj';
import { RepositorioCodigosActivacion } from '../../codigos-activacion/dominio/repositorio-codigos-activacion';
import { RepositorioCodigosActivacionEnMemoria } from '../../codigos-activacion/infraestructura/repositorio-codigos-activacion-en-memoria';
import { ContrasenaNoValidaError } from '../../gestores/dominio/errores/contrasena-no-valida.error';
import { Plan } from '../../gestores/dominio/plan';
import { RepositorioSolicitudesAlta } from '../../gestores/dominio/repositorio-solicitudes-alta';
import { SolicitudAlta } from '../../gestores/dominio/solicitud-alta';
import { RepositorioSolicitudesAltaEnMemoria } from '../../gestores/infraestructura/repositorio-solicitudes-alta-en-memoria';
import { TransaccionEnMemoria } from '../infraestructura/transaccion-en-memoria';
import {
  DatosActivacion,
  ServicioActivacionCuentas,
} from './servicio-activacion-cuentas';
import { ServicioActivacionCuentasImpl } from './servicio-activacion-cuentas-impl';
import { Transaccion } from './transaccion';

const AHORA = new Date('2026-12-21T10:00:00Z');
const MS_POR_DIA = 24 * 60 * 60 * 1000;
const GESTOR_ID = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';
const CODIGO = 'K7MX2QPA';
const EMAIL = 'ana@ejemplo.es';
const CONTRASENA = 'contrasena-de-prueba';
const HASH = 'hash-de-prueba';

/** Datos de una activación correcta, con los cambios que necesite cada caso. */
function datosActivacion(
  cambios: Partial<DatosActivacion> = {},
): DatosActivacion {
  return {
    codigo: CODIGO,
    email: EMAIL,
    contrasena: CONTRASENA,
    ...DATOS_VALIDOS,
    aceptaPrivacidad: true,
    ...cambios,
  };
}

describe('ServicioActivacionCuentasImpl', () => {
  const cifrar = jest.fn();
  const ahora = jest.fn();
  let usuarios: RepositorioUsuariosEnMemoria;
  let codigos: RepositorioCodigosActivacionEnMemoria;
  let solicitudes: RepositorioSolicitudesAltaEnMemoria;
  let servicio: ServicioActivacionCuentas;

  /** Guarda el código CODIGO, emitido en `emitidoEn`. */
  async function guardarCodigo(emitidoEn = AHORA): Promise<CodigoActivacion> {
    const codigo = CodigoActivacion.create({
      codigo: Codigo.create(CODIGO).value as Codigo,
      gestorId: GESTOR_ID,
      ahora: emitidoEn,
    });
    await codigos.save(codigo);
    return codigo;
  }

  async function guardarUsuario(email = EMAIL): Promise<void> {
    await usuarios.save(
      Usuario.create({
        email: Email.create(email).value as Email,
        hashContrasena: HASH,
        rol: Rol.USUARIO,
        estado: EstadoUsuario.ACTIVO,
        gestorId: GESTOR_ID,
        datosPersonales: datosPersonalesDePrueba(),
        privacidadAceptadaEn: AHORA,
      }).value as Usuario,
    );
  }

  async function guardarSolicitudPendiente(email = EMAIL): Promise<void> {
    await solicitudes.save(
      SolicitudAlta.solicitar({
        nombre: 'Lucía',
        apellidos: 'Martínez Pérez',
        organizacion: 'Ayuntamiento de Murcia',
        telefono: '+34968000000',
        email: Email.create(email).value as Email,
        hashContrasena: HASH,
        plan: Plan.create('BASICO').value as Plan,
      }).value as SolicitudAlta,
    );
  }

  /** Si el código CODIGO sigue sin usar. */
  async function codigoSinUsar(): Promise<boolean> {
    const codigo = await codigos.findByCodigo(
      Codigo.create(CODIGO).value as Codigo,
    );
    return codigo?.usadoEn === null;
  }

  beforeEach(async () => {
    usuarios = new RepositorioUsuariosEnMemoria();
    codigos = new RepositorioCodigosActivacionEnMemoria();
    solicitudes = new RepositorioSolicitudesAltaEnMemoria();
    cifrar.mockResolvedValue(HASH);
    ahora.mockReturnValue(AHORA);
    const modulo = await Test.createTestingModule({
      providers: [
        {
          provide: ServicioActivacionCuentas,
          useClass: ServicioActivacionCuentasImpl,
        },
        { provide: RepositorioUsuarios, useValue: usuarios },
        { provide: RepositorioSolicitudesAlta, useValue: solicitudes },
        { provide: CifradorContrasenas, useValue: { cifrar } },
        {
          provide: Transaccion,
          useValue: new TransaccionEnMemoria({ usuarios, codigos }),
        },
        { provide: Reloj, useValue: { ahora } },
        { provide: RepositorioCodigosActivacion, useValue: codigos },
      ],
    }).compile();
    servicio = modulo.get(ServicioActivacionCuentas);
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  // Grafo causa-efecto (CCPS, tema 6). Causas: C1 el código existe, C2 está
  // caducado, C3 está usado. Efectos: código no válido, caducado, ya usado o
  // cuenta activada. "—" es indiferente: no se llega a mirar. Las reglas 1 a 3
  // se deciden antes de cifrar la contraseña.
  describe('tabla de decisión del código de activación', () => {
    it('regla 1: no existe → código no válido', async () => {
      const resultado = await servicio.activar(datosActivacion());

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(CodigoActivacionNoEncontradoError);
      expect(cifrar).not.toHaveBeenCalled();
    });

    it('regla 2: existe y está caducado → código caducado', async () => {
      await guardarCodigo(
        new Date(AHORA.getTime() - DIAS_VIGENCIA_CODIGO * MS_POR_DIA),
      );

      const resultado = await servicio.activar(datosActivacion());

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(CodigoActivacionCaducadoError);
      expect(cifrar).not.toHaveBeenCalled();
    });

    it('regla 3: existe, no caducado y usado → código ya usado', async () => {
      const codigo = await guardarCodigo();
      codigo.usar(AHORA);
      await codigos.save(codigo);

      const resultado = await servicio.activar(datosActivacion());

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(CodigoActivacionYaUsadoError);
      expect(cifrar).not.toHaveBeenCalled();
    });

    it('regla 4: existe, no caducado y sin usar → se activa', async () => {
      await guardarCodigo();

      const resultado = await servicio.activar(datosActivacion());

      expect(resultado.isRight()).toBe(true);
    });
  });

  // Camino básico: activar tiene 11 decisiones (10 if y el catch), así que su
  // complejidad ciclomática es 12. buscarCodigoUsable tiene 2 (complejidad 3):
  // sus caminos son las reglas 1 a 4 de la tabla de arriba.
  describe('activar: pruebas de camino básico', () => {
    it.each([
      ['email', { email: 'no-es-un-email' }, EmailNoValidoError],
      ['contraseña', { contrasena: 'corta' }, ContrasenaNoValidaError],
      [
        'código mal escrito',
        { codigo: 'mal' },
        CodigoActivacionNoEncontradoError,
      ],
      ['dato personal', { telefono: '600000000' }, DatoPersonalNoValidoError],
    ])(
      'rechaza un %s no válido sin consultar nada',
      async (_caso, cambios, TipoError) => {
        await guardarCodigo();

        const resultado = await servicio.activar(datosActivacion(cambios));

        expect(resultado.isLeft()).toBe(true);
        expect(resultado.value).toBeInstanceOf(TipoError);
        expect(cifrar).not.toHaveBeenCalled();
        expect(await codigoSinUsar()).toBe(true);
      },
    );

    it('rechaza un email que ya tiene cuenta', async () => {
      await guardarCodigo();
      await guardarUsuario();

      const resultado = await servicio.activar(datosActivacion());

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(EmailYaRegistradoError);
      expect(cifrar).not.toHaveBeenCalled();
      expect(await codigoSinUsar()).toBe(true);
    });

    it.each([
      [
        'no acepta la política',
        { aceptaPrivacidad: false },
        PoliticaNoAceptadaError,
      ],
      [
        'no tiene 16 años',
        { fechaNacimiento: '2015-06-01' },
        EdadMinimaNoAlcanzadaError,
      ],
    ])(
      'rechaza el alta si %s y no gasta el código',
      async (_caso, cambios, TipoError) => {
        await guardarCodigo();

        const resultado = await servicio.activar(datosActivacion(cambios));

        expect(resultado.isLeft()).toBe(true);
        expect(resultado.value).toBeInstanceOf(TipoError);
        expect(await codigoSinUsar()).toBe(true);
      },
    );

    it('rechaza el email si otra activación lo ha guardado antes (carrera)', async () => {
      await guardarCodigo();
      // Las dos pasan la comprobación previa, pero el guardado la detecta.
      jest
        .spyOn(usuarios, 'guardarNuevo')
        .mockResolvedValue(left(EmailYaRegistradoError.create()));
      const guardarCodigoUsado = jest.spyOn(codigos, 'save');

      const resultado = await servicio.activar(datosActivacion());

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(EmailYaRegistradoError);
      // En memoria `usar` ya ha cambiado el objeto; en PostgreSQL lo deshace
      // el ROLLBACK. Lo que decide el servicio es no guardar el código.
      expect(guardarCodigoUsado).not.toHaveBeenCalled();
    });

    it('rechaza el código si otra activación lo usa entre la comprobación y el bloqueo (carrera)', async () => {
      await guardarCodigo();
      // La primera lectura lo ve vigente; cuando se bloquea, otra ya lo ha usado.
      jest
        .spyOn(codigos, 'findByCodigoParaModificar')
        .mockImplementation(async (codigo) => {
          const usadoPorOtra = await codigos.findByCodigo(codigo);
          usadoPorOtra?.usar(AHORA);
          return usadoPorOtra;
        });
      const guardarCodigoUsado = jest.spyOn(codigos, 'save');

      const resultado = await servicio.activar(datosActivacion());

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(CodigoActivacionYaUsadoError);
      expect(
        await usuarios.findByEmail(Email.create(EMAIL).value as Email),
      ).toBeNull();
      expect(guardarCodigoUsado).not.toHaveBeenCalled();
    });

    it('crea la cuenta activa en el gestor del código y marca el código como usado', async () => {
      await guardarCodigo();

      const resultado = await servicio.activar(datosActivacion());

      expect(resultado.isRight()).toBe(true);
      const usuario = resultado.value as Usuario;
      expect(usuario.rol).toBe(Rol.USUARIO);
      expect(usuario.estado).toBe(EstadoUsuario.ACTIVO);
      expect(usuario.gestorId).toBe(GESTOR_ID);
      expect(usuario.hashContrasena).toBe(HASH);
      expect(usuario.privacidadAceptadaEn).toEqual(AHORA);
      expect(cifrar).toHaveBeenCalledWith(CONTRASENA);
      expect(await usuarios.findById(usuario.id.value)).not.toBeNull();
      const codigo = await codigos.findByCodigo(
        Codigo.create(CODIGO).value as Codigo,
      );
      expect(codigo?.usadoEn).toEqual(AHORA);
    });

    it('devuelve UnexpectedError si falla la base de datos', async () => {
      await guardarCodigo();
      jest
        .spyOn(usuarios, 'guardarNuevo')
        .mockRejectedValue(new Error('conexión perdida'));

      const resultado = await servicio.activar(datosActivacion());

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(UnexpectedError);
    });
  });

  // El código se comprueba antes que el email: con un código que no vale, la
  // respuesta no puede revelar si el email ya tiene cuenta.
  describe('orden de las comprobaciones: el código va antes que el email', () => {
    it('con un código inventado responde código no válido aunque el email tenga cuenta', async () => {
      await guardarUsuario();

      const resultado = await servicio.activar(datosActivacion());

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(CodigoActivacionNoEncontradoError);
    });

    it('con un código usado responde código ya usado aunque el email tenga cuenta', async () => {
      const codigo = await guardarCodigo();
      codigo.usar(AHORA);
      await codigos.save(codigo);
      await guardarUsuario();

      const resultado = await servicio.activar(datosActivacion());

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(CodigoActivacionYaUsadoError);
    });
  });

  // Condición compuesta `pendiente !== null || usuario !== null`: cada
  // condición simple toma verdadero y falso al menos una vez.
  describe('email ocupado: pruebas de condición', () => {
    it.each([
      ['hay una solicitud de gestor pendiente', guardarSolicitudPendiente],
      ['hay un usuario', guardarUsuario],
    ])('rechaza el email si %s', async (_caso, preparar) => {
      await guardarCodigo();
      await preparar();

      const resultado = await servicio.activar(datosActivacion());

      expect(resultado.value).toBeInstanceOf(EmailYaRegistradoError);
    });

    it('acepta el email si no hay ni solicitud pendiente ni usuario', async () => {
      await guardarCodigo();
      await guardarSolicitudPendiente('otra@ejemplo.es');
      await guardarUsuario('otro@ejemplo.es');

      const resultado = await servicio.activar(datosActivacion());

      expect(resultado.isRight()).toBe(true);
    });
  });

  // Valores límite del día en hora de Madrid, que decide la edad mínima.
  describe('activar: día de hoy en hora de Madrid', () => {
    it('a las 23:00 UTC del día 21 ya es día 22 en Madrid: cumple 16 y entra', async () => {
      await guardarCodigo();
      ahora.mockReturnValue(new Date('2026-12-21T23:00:00Z'));

      const resultado = await servicio.activar(
        datosActivacion({ fechaNacimiento: '2010-12-22' }),
      );

      expect(resultado.isRight()).toBe(true);
    });

    it('a las 22:59 UTC del día 21 aún es día 21 en Madrid: no tiene 16', async () => {
      await guardarCodigo();
      ahora.mockReturnValue(new Date('2026-12-21T22:59:59Z'));

      const resultado = await servicio.activar(
        datosActivacion({ fechaNacimiento: '2010-12-22' }),
      );

      expect(resultado.value).toBeInstanceOf(EdadMinimaNoAlcanzadaError);
    });
  });
});
