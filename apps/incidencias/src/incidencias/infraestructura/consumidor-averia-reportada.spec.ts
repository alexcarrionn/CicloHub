import { EVENTOS_INTEGRACION, SERVICIOS } from '@app/contratos';
import { EventBusPort, ManejadorEventoIntegracion } from '@app/shared';
import { Logger } from '@nestjs/common';
import { ServicioIncidenciasImpl } from '../aplicacion/servicio-incidencias-impl';
import { ConsumidorAveriaReportada } from './consumidor-averia-reportada';
import { RepositorioIncidenciasEnMemoria } from './repositorio-incidencias-en-memoria';

const MENSAJE = {
  idEvento: '0b7c1f9a-3d2e-4f5a-8b6c-7d8e9f0a1b2c',
  tipo: 'AveriaReportada',
  ocurridoEn: '2026-12-21T10:00:00.000Z',
  version: 1,
  datos: {
    alquilerId: 'alquiler-1',
    bicicletaId: 'bici-1',
    estacionId: 'estacion-1',
    usuarioId: 'usuario-1',
    gestorId: 'gestor-1',
    descripcion: 'Freno roto',
  },
};

describe('ConsumidorAveriaReportada', () => {
  let repositorio: RepositorioIncidenciasEnMemoria;
  let subscribe: jest.Mock;
  let consumidor: ConsumidorAveriaReportada;

  beforeEach(() => {
    repositorio = new RepositorioIncidenciasEnMemoria();
    subscribe = jest.fn().mockResolvedValue(undefined);
    consumidor = new ConsumidorAveriaReportada(
      { subscribe } as unknown as EventBusPort,
      new ServicioIncidenciasImpl(repositorio),
    );
  });

  it('se suscribe a AveriaReportada con el grupo de incidencias', async () => {
    await consumidor.onModuleInit();

    expect(subscribe).toHaveBeenCalledWith(
      EVENTOS_INTEGRACION.AVERIA_REPORTADA,
      expect.any(Function),
      SERVICIOS.INCIDENCIAS,
    );
  });

  it('el manejador suscrito abre la incidencia', async () => {
    await consumidor.onModuleInit();
    const [[, manejador]] = subscribe.mock.calls as [
      [string, ManejadorEventoIntegracion, string],
    ];

    await manejador(MENSAJE);

    expect(repositorio.todosLosEventos()).toHaveLength(1);
  });

  it('un mensaje repetido no falla ni crea otra incidencia, y lo deja en el log', async () => {
    const log = jest.spyOn(Logger.prototype, 'log').mockImplementation();
    await consumidor.recibir(MENSAJE);
    expect(log).not.toHaveBeenCalled();

    await expect(consumidor.recibir(MENSAJE)).resolves.toBeUndefined();

    expect(repositorio.todosLosEventos()).toHaveLength(1);
    expect(log).toHaveBeenCalledWith(
      `AveriaReportada ${MENSAJE.idEvento} repetida: la incidencia ya existía`,
    );
    log.mockRestore();
  });

  it('lanza un error si los datos no son válidos, para que acabe en la DLQ', async () => {
    await expect(
      consumidor.recibir({
        ...MENSAJE,
        datos: { ...MENSAJE.datos, descripcion: '' },
      }),
    ).rejects.toThrow(
      `AveriaReportada ${MENSAJE.idEvento} no válida: La descripción es obligatoria`,
    );
    expect(repositorio.todosLosEventos()).toEqual([]);
  });

  it('lanza un error si el mensaje no tiene el formato del contrato', async () => {
    await expect(consumidor.recibir({ hola: 'mundo' })).rejects.toThrow(
      'AveriaReportada sin el formato de EventoIntegracion',
    );
  });
});
