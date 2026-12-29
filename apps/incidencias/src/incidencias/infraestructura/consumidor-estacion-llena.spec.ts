import { EVENTOS_INTEGRACION, SERVICIOS } from '@app/contratos';
import { EventBusPort, ManejadorEventoIntegracion } from '@app/shared';
import { Logger } from '@nestjs/common';
import { ServicioIncidenciasImpl } from '../aplicacion/servicio-incidencias-impl';
import { TipoIncidencia } from '../dominio/tipo-incidencia';
import { ConsumidorEstacionLlena } from './consumidor-estacion-llena';
import { RepositorioIncidenciasEnMemoria } from './repositorio-incidencias-en-memoria';

const MENSAJE = {
  idEvento: '2d9e3b1c-5f4a-4b7c-8d8e-9f0a1b2c3d4e',
  tipo: 'EstacionLlena',
  ocurridoEn: '2026-12-28T10:00:00.000Z',
  version: 1,
  datos: {
    estacionId: 'estacion-1',
    gestorId: 'gestor-1',
    bicicletaId: 'bici-1',
    usuarioId: 'usuario-1',
  },
};

describe('ConsumidorEstacionLlena', () => {
  let repositorio: RepositorioIncidenciasEnMemoria;
  let subscribe: jest.Mock;
  let consumidor: ConsumidorEstacionLlena;

  beforeEach(() => {
    repositorio = new RepositorioIncidenciasEnMemoria();
    subscribe = jest.fn().mockResolvedValue(undefined);
    consumidor = new ConsumidorEstacionLlena(
      { subscribe } as unknown as EventBusPort,
      new ServicioIncidenciasImpl(repositorio),
    );
  });

  it('se suscribe a EstacionLlena con el grupo de incidencias', async () => {
    await consumidor.onModuleInit();

    expect(subscribe).toHaveBeenCalledWith(
      EVENTOS_INTEGRACION.ESTACION_LLENA,
      expect.any(Function),
      SERVICIOS.INCIDENCIAS,
    );
  });

  it('el manejador suscrito abre la incidencia de la estación llena', async () => {
    await consumidor.onModuleInit();
    const [[, manejador]] = subscribe.mock.calls as [
      [string, ManejadorEventoIntegracion, string],
    ];

    await manejador(MENSAJE);

    const eventos = repositorio.todosLosEventos();
    expect(eventos).toHaveLength(1);
    expect(eventos[0].tipo).toBe(TipoIncidencia.ESTACION_LLENA);
  });

  it('si la estación ya tenía una incidencia no falla ni crea otra, y lo deja en el log', async () => {
    const log = jest.spyOn(Logger.prototype, 'log').mockImplementation();
    const otroAviso = {
      ...MENSAJE,
      idEvento: '3e0f4c2d-6a5b-4c8d-9e9f-0a1b2c3d4e5f',
    };
    await consumidor.recibir(MENSAJE);
    expect(log).not.toHaveBeenCalled();

    await expect(consumidor.recibir(otroAviso)).resolves.toBeUndefined();

    expect(repositorio.todosLosEventos()).toHaveLength(1);
    expect(log).toHaveBeenCalledWith(
      `EstacionLlena ${otroAviso.idEvento}: la estación ya tenía una incidencia abierta`,
    );
    log.mockRestore();
  });

  it('lanza un error si un dato viene vacío, para que acabe en la DLQ', async () => {
    await expect(
      consumidor.recibir({
        ...MENSAJE,
        datos: { ...MENSAJE.datos, gestorId: '' },
      }),
    ).rejects.toThrow(
      `EstacionLlena ${MENSAJE.idEvento} no válida: Falta el dato obligatorio gestorId`,
    );
    expect(repositorio.todosLosEventos()).toEqual([]);
  });
});
