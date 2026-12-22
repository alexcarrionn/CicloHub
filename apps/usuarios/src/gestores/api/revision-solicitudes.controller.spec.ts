import { HttpException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AutenticacionGuard, RolesGuard } from '@app/contratos';
import { left, right } from '@app/shared';
import { Email } from '../../autenticacion/dominio/email';
import { ServicioRevisionSolicitudes } from '../aplicacion/servicio-revision-solicitudes';
import { SolicitudNoEncontradaError } from '../dominio/errores/solicitud-no-encontrada.error';
import { SolicitudYaRevisadaError } from '../dominio/errores/solicitud-ya-revisada.error';
import { EstadoSolicitud } from '../dominio/estado-solicitud';
import { Gestor } from '../dominio/gestor';
import { Plan } from '../dominio/plan';
import { SolicitudAlta } from '../dominio/solicitud-alta';
import { RevisionSolicitudesController } from './revision-solicitudes.controller';

const ID = '6f0c7a52-1d8e-4b7a-9c3e-2a1b5d4e8f90';

function solicitudDePrueba(): SolicitudAlta {
  return SolicitudAlta.solicitar({
    nombre: 'Lucía',
    apellidos: 'Martínez Pérez',
    organizacion: 'Ayuntamiento de Murcia',
    telefono: '+34968000000',
    email: Email.create('lucia@ayto-ejemplo.es').value as Email,
    hashContrasena: 'hash-de-prueba',
    plan: Plan.create('BASICO').value as Plan,
  }).value as SolicitudAlta;
}

describe('RevisionSolicitudesController', () => {
  const servicio = {
    listarPendientes: jest.fn(),
    autorizar: jest.fn(),
    rechazar: jest.fn(),
  };
  let controlador: RevisionSolicitudesController;

  beforeEach(async () => {
    const modulo = await Test.createTestingModule({
      controllers: [RevisionSolicitudesController],
      providers: [{ provide: ServicioRevisionSolicitudes, useValue: servicio }],
    })
      // Los guards se prueban en las pruebas de API: aquí solo la delegación.
      .overrideGuard(AutenticacionGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controlador = modulo.get(RevisionSolicitudesController);
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  it('listarPendientes delega en el servicio y devuelve las solicitudes sin el hash', async () => {
    const solicitud = solicitudDePrueba();
    servicio.listarPendientes.mockResolvedValue([solicitud]);

    const respuesta = await controlador.listarPendientes();

    expect(servicio.listarPendientes).toHaveBeenCalledTimes(1);
    expect(respuesta).toHaveLength(1);
    expect(respuesta[0]).toMatchObject({ id: solicitud.id.value });
    expect(respuesta[0]).not.toHaveProperty('hashContrasena');
  });

  it('autorizar delega con el id y devuelve la solicitud con el gestorId', async () => {
    const solicitud = solicitudDePrueba();
    solicitud.autorizar();
    const gestor = Gestor.darDeAlta(
      { organizacion: solicitud.organizacion, plan: solicitud.plan },
      new Date(),
    );
    servicio.autorizar.mockResolvedValue(right({ solicitud, gestor }));

    const respuesta = await controlador.autorizar(ID);

    expect(servicio.autorizar).toHaveBeenCalledWith(ID);
    expect(servicio.autorizar).toHaveBeenCalledTimes(1);
    expect(respuesta).toMatchObject({
      id: solicitud.id.value,
      estado: EstadoSolicitud.AUTORIZADA,
      gestorId: gestor.id.value,
    });
  });

  it('rechazar delega con el id y devuelve la solicitud', async () => {
    const solicitud = solicitudDePrueba();
    solicitud.rechazar();
    servicio.rechazar.mockResolvedValue(right(solicitud));

    const respuesta = await controlador.rechazar(ID);

    expect(servicio.rechazar).toHaveBeenCalledWith(ID);
    expect(servicio.rechazar).toHaveBeenCalledTimes(1);
    expect(respuesta).toMatchObject({ estado: EstadoSolicitud.RECHAZADA });
  });

  it.each([
    ['autorizar', SolicitudNoEncontradaError.create()],
    ['rechazar', SolicitudYaRevisadaError.create(EstadoSolicitud.RECHAZADA)],
  ] as const)(
    '%s traduce el error del servicio a una excepción HTTP',
    async (metodo, error) => {
      servicio[metodo].mockResolvedValue(left(error));

      await expect(controlador[metodo](ID)).rejects.toBeInstanceOf(
        HttpException,
      );
    },
  );
});
