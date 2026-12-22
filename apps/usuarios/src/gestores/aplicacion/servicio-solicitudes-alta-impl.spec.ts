import { Test } from '@nestjs/testing';
import { left } from '@app/shared';
import { datosPersonalesDePrueba } from '../../../test/datos-personales-de-prueba';
import { CifradorContrasenas } from '../../autenticacion/dominio/cifrador-contrasenas';
import { Email } from '../../autenticacion/dominio/email';
import { EmailNoValidoError } from '../../autenticacion/dominio/errores/email-no-valido.error';
import { EstadoUsuario } from '../../autenticacion/dominio/estado-usuario';
import { RepositorioUsuarios } from '../../autenticacion/dominio/repositorio-usuarios';
import { Rol } from '../../autenticacion/dominio/rol';
import { Usuario } from '../../autenticacion/dominio/usuario';
import { RepositorioUsuariosEnMemoria } from '../../autenticacion/infraestructura/repositorio-usuarios-en-memoria';
import { ContrasenaNoValidaError } from '../dominio/errores/contrasena-no-valida.error';
import { DatoSolicitudNoValidoError } from '../dominio/errores/dato-solicitud-no-valido.error';
import { PlanNoValidoError } from '../dominio/errores/plan-no-valido.error';
import { SolicitudDuplicadaError } from '../dominio/errores/solicitud-duplicada.error';
import { EstadoSolicitud } from '../dominio/estado-solicitud';
import { NombrePlan } from '../dominio/plan';
import { RepositorioSolicitudesAlta } from '../dominio/repositorio-solicitudes-alta';
import { SolicitudAlta } from '../dominio/solicitud-alta';
import { RepositorioSolicitudesAltaEnMemoria } from '../infraestructura/repositorio-solicitudes-alta-en-memoria';
import {
  DatosNuevaSolicitud,
  ServicioSolicitudesAlta,
} from './servicio-solicitudes-alta';
import { ServicioSolicitudesAltaImpl } from './servicio-solicitudes-alta-impl';

const EMAIL = 'lucia@ayto-ejemplo.es';
const CONTRASENA = 'contrasena-de-prueba';
const HASH = 'hash-de-prueba';
const GESTOR_ID = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';

/** Datos de una solicitud correcta, con los cambios que necesite cada caso. */
function datosSolicitud(
  cambios: Partial<DatosNuevaSolicitud> = {},
): DatosNuevaSolicitud {
  return {
    nombre: 'Lucía',
    apellidos: 'Martínez Pérez',
    organizacion: 'Ayuntamiento de Murcia',
    telefono: '+34968000000',
    email: EMAIL,
    contrasena: CONTRASENA,
    plan: 'PREMIUM',
    ...cambios,
  };
}

describe('ServicioSolicitudesAltaImpl', () => {
  const cifrar = jest.fn();
  let solicitudes: RepositorioSolicitudesAltaEnMemoria;
  let usuarios: RepositorioUsuariosEnMemoria;
  let servicio: ServicioSolicitudesAlta;

  beforeEach(async () => {
    solicitudes = new RepositorioSolicitudesAltaEnMemoria();
    usuarios = new RepositorioUsuariosEnMemoria();
    cifrar.mockResolvedValue(HASH);
    const modulo = await Test.createTestingModule({
      providers: [
        {
          provide: ServicioSolicitudesAlta,
          useClass: ServicioSolicitudesAltaImpl,
        },
        { provide: RepositorioSolicitudesAlta, useValue: solicitudes },
        { provide: RepositorioUsuarios, useValue: usuarios },
        { provide: CifradorContrasenas, useValue: { cifrar } },
      ],
    }).compile();
    servicio = modulo.get(ServicioSolicitudesAlta);
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  /** Guarda una solicitud de ese email en el estado indicado. */
  async function guardarSolicitud(estado: EstadoSolicitud): Promise<void> {
    const pendiente = (await servicio.solicitar(datosSolicitud()))
      .value as SolicitudAlta;
    const conEstado = SolicitudAlta.create(
      {
        nombre: pendiente.nombre,
        apellidos: pendiente.apellidos,
        organizacion: pendiente.organizacion,
        telefono: pendiente.telefono,
        email: pendiente.email,
        hashContrasena: pendiente.hashContrasena,
        plan: pendiente.plan,
        estado,
      },
      pendiente.id,
    ).value as SolicitudAlta;
    await solicitudes.save(conEstado);
  }

  // Caja blanca de solicitar(): seis decisiones (email, plan, contraseña,
  // duplicado, datos de la solicitud y guardado), complejidad ciclomática 7.
  describe('solicitar: pruebas de camino básico', () => {
    it('C1: guarda la solicitud pendiente con la contraseña cifrada', async () => {
      const resultado = await servicio.solicitar(datosSolicitud());

      expect(resultado.isRight()).toBe(true);
      const solicitud = resultado.value as SolicitudAlta;
      expect(solicitud.estado).toBe(EstadoSolicitud.PENDIENTE);
      expect(solicitud.plan.nombre).toBe(NombrePlan.PREMIUM);
      expect(solicitud.hashContrasena).toBe(HASH);
      expect(cifrar).toHaveBeenCalledWith(CONTRASENA);
      expect(await solicitudes.findById(solicitud.id.value)).toBe(solicitud);
    });

    it.each([
      [
        'C2: el email no es válido',
        { email: 'no-es-un-email' },
        EmailNoValidoError,
      ],
      ['C3: el plan no es válido', { plan: 'ORO' }, PlanNoValidoError],
      [
        'C4: la contraseña es corta',
        { contrasena: 'corta' },
        ContrasenaNoValidaError,
      ],
    ])('%s: no cifra ni guarda nada', async (_caso, cambios, tipoError) => {
      const resultado = await servicio.solicitar(datosSolicitud(cambios));

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(tipoError);
      expect(cifrar).not.toHaveBeenCalled();
      expect(solicitudes.todas()).toHaveLength(0);
    });

    it('C5: ya hay una solicitud pendiente con ese email', async () => {
      await servicio.solicitar(datosSolicitud());
      cifrar.mockClear();

      const resultado = await servicio.solicitar(datosSolicitud());

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(SolicitudDuplicadaError);
      expect(cifrar).not.toHaveBeenCalled();
      expect(solicitudes.todas()).toHaveLength(1);
    });

    it('C6: un dato de la solicitud no es válido', async () => {
      const resultado = await servicio.solicitar(
        datosSolicitud({ telefono: '123' }),
      );

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(DatoSolicitudNoValidoError);
      expect(solicitudes.todas()).toHaveLength(0);
    });

    it('C7: otra solicitud con ese email se guarda justo antes', async () => {
      // Stub: entre la comprobación y el guardado ha entrado otra petición.
      jest
        .spyOn(solicitudes, 'guardarNueva')
        .mockResolvedValue(left(SolicitudDuplicadaError.create()));

      const resultado = await servicio.solicitar(datosSolicitud());

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(SolicitudDuplicadaError);
    });
  });

  // Caja negra: tabla de decisión del duplicado según qué hay ya con ese email.
  describe('solicitar: email ya usado', () => {
    it('rechaza el email de un usuario que ya existe', async () => {
      const usuario = Usuario.create({
        email: Email.create(EMAIL).value as Email,
        hashContrasena: HASH,
        rol: Rol.USUARIO,
        estado: EstadoUsuario.ACTIVO,
        gestorId: GESTOR_ID,
        datosPersonales: datosPersonalesDePrueba(),
        privacidadAceptadaEn: null,
      }).value as Usuario;
      await usuarios.save(usuario);

      const resultado = await servicio.solicitar(datosSolicitud());

      expect(resultado.value).toBeInstanceOf(SolicitudDuplicadaError);
      expect(solicitudes.todas()).toHaveLength(0);
    });

    it('compara el email sin distinguir mayúsculas', async () => {
      await servicio.solicitar(datosSolicitud());

      const resultado = await servicio.solicitar(
        datosSolicitud({ email: EMAIL.toUpperCase() }),
      );

      expect(resultado.value).toBeInstanceOf(SolicitudDuplicadaError);
    });

    it('deja volver a pedirla si la anterior fue rechazada', async () => {
      await guardarSolicitud(EstadoSolicitud.RECHAZADA);

      const resultado = await servicio.solicitar(datosSolicitud());

      expect(resultado.isRight()).toBe(true);
      expect(solicitudes.todas()).toHaveLength(2);
    });

    it('una solicitud autorizada no cuenta como pendiente', async () => {
      // Lo que impide repetirla es el usuario gestor que se crea al
      // autorizarla (E3-85), que ya cubre el primer caso de este bloque.
      await guardarSolicitud(EstadoSolicitud.AUTORIZADA);

      const pendiente = await solicitudes.findPendienteByEmail(
        Email.create(EMAIL).value as Email,
      );

      expect(pendiente).toBeNull();
    });
  });
});
