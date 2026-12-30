import { Test } from '@nestjs/testing';
import { left } from '@app/shared';
import { Email } from '../../autenticacion/dominio/email';
import { EmailYaRegistradoError } from '../../autenticacion/dominio/errores/email-ya-registrado.error';
import { EstadoUsuario } from '../../autenticacion/dominio/estado-usuario';
import { Rol } from '../../autenticacion/dominio/rol';
import { Usuario } from '../../autenticacion/dominio/usuario';
import { RepositorioUsuariosEnMemoria } from '../../autenticacion/infraestructura/repositorio-usuarios-en-memoria';
import { Reloj } from '../../codigos-activacion/dominio/reloj';
import { SolicitudDuplicadaError } from '../dominio/errores/solicitud-duplicada.error';
import { SolicitudNoEncontradaError } from '../dominio/errores/solicitud-no-encontrada.error';
import { SolicitudYaRevisadaError } from '../dominio/errores/solicitud-ya-revisada.error';
import { EstadoSolicitud } from '../dominio/estado-solicitud';
import { GestorAutorizadoEvent } from '../dominio/eventos/gestor-autorizado.event';
import { NombrePlan, Plan } from '../dominio/plan';
import { RepositorioSolicitudesAlta } from '../dominio/repositorio-solicitudes-alta';
import { DatosSolicitud, SolicitudAlta } from '../dominio/solicitud-alta';
import { RegistroOutboxEnMemoria } from '../infraestructura/registro-outbox-en-memoria';
import { RepositorioGestoresEnMemoria } from '../infraestructura/repositorio-gestores-en-memoria';
import { RepositorioSolicitudesAltaEnMemoria } from '../infraestructura/repositorio-solicitudes-alta-en-memoria';
import { TransaccionEnMemoria } from '../infraestructura/transaccion-en-memoria';
import {
  Autorizacion,
  ServicioRevisionSolicitudes,
} from './servicio-revision-solicitudes';
import { ServicioRevisionSolicitudesImpl } from './servicio-revision-solicitudes-impl';
import { Transaccion } from './transaccion';

const AHORA = new Date('2026-12-21T10:00:00Z');
const ID_QUE_NO_EXISTE = '3b241101-e2bb-4255-8caf-4136c566a962';
const HASH = '$2b$10$hash-de-prueba';

function email(texto: string): Email {
  return Email.create(texto).value as Email;
}

/** Datos de una solicitud correcta de ese email, con el plan indicado. */
function datosSolicitud(
  texto = 'lucia@ayto-ejemplo.es',
  plan = 'PREMIUM',
): DatosSolicitud {
  return {
    nombre: 'Lucía',
    apellidos: 'Martínez Pérez',
    organizacion: 'Ayuntamiento de Murcia',
    telefono: '+34968000000',
    email: email(texto),
    hashContrasena: HASH,
    plan: Plan.create(plan).value as Plan,
  };
}

function solicitudPendiente(texto?: string, plan?: string): SolicitudAlta {
  return SolicitudAlta.solicitar(datosSolicitud(texto, plan))
    .value as SolicitudAlta;
}

describe('ServicioRevisionSolicitudesImpl', () => {
  let solicitudes: RepositorioSolicitudesAltaEnMemoria;
  let gestores: RepositorioGestoresEnMemoria;
  let usuarios: RepositorioUsuariosEnMemoria;
  let outbox: RegistroOutboxEnMemoria;
  let servicio: ServicioRevisionSolicitudes;

  beforeEach(async () => {
    solicitudes = new RepositorioSolicitudesAltaEnMemoria();
    gestores = new RepositorioGestoresEnMemoria();
    usuarios = new RepositorioUsuariosEnMemoria();
    outbox = new RegistroOutboxEnMemoria();
    const modulo = await Test.createTestingModule({
      providers: [
        {
          provide: ServicioRevisionSolicitudes,
          useClass: ServicioRevisionSolicitudesImpl,
        },
        { provide: RepositorioSolicitudesAlta, useValue: solicitudes },
        {
          provide: Transaccion,
          useValue: new TransaccionEnMemoria({
            solicitudes,
            gestores,
            usuarios,
            outbox,
          }),
        },
        { provide: Reloj, useValue: { ahora: () => AHORA } },
      ],
    }).compile();
    servicio = modulo.get(ServicioRevisionSolicitudes);
  });

  /** Guarda una solicitud pendiente y la devuelve. */
  async function guardarPendiente(
    texto?: string,
    plan?: string,
  ): Promise<SolicitudAlta> {
    const solicitud = solicitudPendiente(texto, plan);
    await solicitudes.save(solicitud);
    return solicitud;
  }

  describe('listarPendientes', () => {
    it('devuelve una lista vacía si no hay ninguna', async () => {
      expect(await servicio.listarPendientes()).toEqual([]);
    });

    it('devuelve solo las pendientes, en orden de llegada', async () => {
      const primera = await guardarPendiente('ana@ayto-uno.es');
      const revisada = await guardarPendiente('luis@ayto-dos.es');
      revisada.rechazar();
      await solicitudes.save(revisada);
      const tercera = await guardarPendiente('eva@ayto-tres.es');

      const pendientes = await servicio.listarPendientes();

      expect(pendientes.map((s) => s.id)).toEqual([primera.id, tercera.id]);
    });
  });

  describe('autorizar', () => {
    it('deja la solicitud AUTORIZADA y la guarda', async () => {
      const solicitud = await guardarPendiente();

      const resultado = await servicio.autorizar(solicitud.id.toString());

      expect(resultado.isRight()).toBe(true);
      const guardada = await solicitudes.findById(solicitud.id.toString());
      expect(guardada?.estado).toBe(EstadoSolicitud.AUTORIZADA);
    });

    it.each([NombrePlan.BASICO, NombrePlan.PREMIUM])(
      'crea el gestor con la organización y el plan %s de la solicitud',
      async (plan) => {
        const solicitud = await guardarPendiente(undefined, plan);

        const { gestor } = (await servicio.autorizar(solicitud.id.toString()))
          .value as Autorizacion;

        const guardado = await gestores.findById(gestor.id.toString());
        expect(guardado?.organizacion).toBe('Ayuntamiento de Murcia');
        expect(guardado?.plan.nombre).toBe(plan);
      },
    );

    it('crea su usuario GESTOR activo, con el email y la contraseña de la solicitud', async () => {
      const solicitud = await guardarPendiente();

      const { gestor } = (await servicio.autorizar(solicitud.id.toString()))
        .value as Autorizacion;

      const usuario = await usuarios.findByEmail(solicitud.email);
      expect(usuario).not.toBeNull();
      expect(usuario).toMatchObject({
        rol: Rol.GESTOR,
        estado: EstadoUsuario.ACTIVO,
        gestorId: gestor.id.toString(),
        hashContrasena: HASH,
        datosPersonales: null,
        privacidadAceptadaEn: null,
      });
      expect(usuario?.comprobarActivo().isRight()).toBe(true);
    });

    it('guarda en el Outbox GestorAutorizadoEvent con su plan y la hora del reloj', async () => {
      const solicitud = await guardarPendiente(undefined, 'BASICO');

      const { gestor } = (await servicio.autorizar(solicitud.id.toString()))
        .value as Autorizacion;

      expect(outbox.eventos).toEqual([
        new GestorAutorizadoEvent(
          gestor.id.toString(),
          NombrePlan.BASICO,
          AHORA,
        ),
      ]);
    });

    it('devuelve SolicitudNoEncontradaError si no existe y no crea nada', async () => {
      const resultado = await servicio.autorizar(ID_QUE_NO_EXISTE);

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(SolicitudNoEncontradaError);
      expect(gestores.todas()).toHaveLength(0);
      expect(usuarios.todas()).toHaveLength(0);
      expect(outbox.eventos).toHaveLength(0);
    });

    it.each([EstadoSolicitud.AUTORIZADA, EstadoSolicitud.RECHAZADA])(
      'devuelve SolicitudYaRevisadaError si ya está %s y no crea nada',
      async (estado) => {
        const solicitud = SolicitudAlta.create({ ...datosSolicitud(), estado })
          .value as SolicitudAlta;
        await solicitudes.save(solicitud);

        const resultado = await servicio.autorizar(solicitud.id.toString());

        expect(resultado.isLeft()).toBe(true);
        expect(resultado.value).toBeInstanceOf(SolicitudYaRevisadaError);
        expect(gestores.todas()).toHaveLength(0);
        expect(usuarios.todas()).toHaveLength(0);
        expect(outbox.eventos).toHaveLength(0);
      },
    );

    it('devuelve SolicitudDuplicadaError si ya hay una cuenta con su email y la deja pendiente', async () => {
      const solicitud = await guardarPendiente();
      const cuenta = Usuario.create({
        email: solicitud.email,
        hashContrasena: HASH,
        rol: Rol.GESTOR,
        estado: EstadoUsuario.ACTIVO,
        gestorId: ID_QUE_NO_EXISTE,
        datosPersonales: null,
        privacidadAceptadaEn: null,
      }).value as Usuario;
      await usuarios.save(cuenta);

      const resultado = await servicio.autorizar(solicitud.id.toString());

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(SolicitudDuplicadaError);
      expect(gestores.todas()).toHaveLength(0);
      expect(outbox.eventos).toHaveLength(0);
      const guardada = await solicitudes.findById(solicitud.id.toString());
      expect(guardada?.estado).toBe(EstadoSolicitud.PENDIENTE);
    });
  });

  // Rama del camino básico que falta: la cuenta no existe al comprobarlo, pero
  // sí al guardar, porque otra petición la ha creado entre medias.
  describe('autorizar mientras otra petición crea una cuenta con ese email', () => {
    it('devuelve SolicitudDuplicadaError y no crea el gestor ni el evento', async () => {
      const solicitud = await guardarPendiente();
      jest
        .spyOn(usuarios, 'guardarNuevo')
        .mockResolvedValue(left(EmailYaRegistradoError.create()));

      const resultado = await servicio.autorizar(solicitud.id.toString());

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(SolicitudDuplicadaError);
      expect(gestores.todas()).toHaveLength(0);
      expect(outbox.eventos).toHaveLength(0);
    });
  });

  describe('rechazar', () => {
    it('deja la solicitud RECHAZADA, la guarda y no crea ningún gestor ni evento', async () => {
      const solicitud = await guardarPendiente();

      const resultado = await servicio.rechazar(solicitud.id.toString());

      expect(resultado.isRight()).toBe(true);
      const guardada = await solicitudes.findById(solicitud.id.toString());
      expect(guardada?.estado).toBe(EstadoSolicitud.RECHAZADA);
      expect(gestores.todas()).toHaveLength(0);
      expect(usuarios.todas()).toHaveLength(0);
      expect(outbox.eventos).toHaveLength(0);
    });

    it('devuelve SolicitudNoEncontradaError si no existe', async () => {
      const resultado = await servicio.rechazar(ID_QUE_NO_EXISTE);

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(SolicitudNoEncontradaError);
    });

    it('devuelve SolicitudYaRevisadaError si ya estaba autorizada', async () => {
      const solicitud = await guardarPendiente();
      await servicio.autorizar(solicitud.id.toString());

      const resultado = await servicio.rechazar(solicitud.id.toString());

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(SolicitudYaRevisadaError);
      const guardada = await solicitudes.findById(solicitud.id.toString());
      expect(guardada?.estado).toBe(EstadoSolicitud.AUTORIZADA);
    });
  });
});
