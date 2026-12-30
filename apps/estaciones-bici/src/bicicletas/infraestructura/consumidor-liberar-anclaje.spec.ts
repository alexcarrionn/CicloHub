import {
  crearEventoIntegracion,
  DatosLiberarAnclaje,
  EVENTOS_INTEGRACION,
  SERVICIOS,
} from '@app/contratos';
import { EventBusPort, left, right } from '@app/shared';
import { EstacionNoEncontradaError } from '../../estaciones/dominio/errores/estacion-no-encontrada.error';
import { ServicioDevoluciones } from '../aplicacion/servicio-devoluciones';
import { ConsumidorLiberarAnclaje } from './consumidor-liberar-anclaje';

const EVENTO = crearEventoIntegracion<DatosLiberarAnclaje>({
  tipo: EVENTOS_INTEGRACION.LIBERAR_ANCLAJE,
  ocurridoEn: new Date('2026-12-22T11:05:00.000Z'),
  datos: {
    intentoId: '5b0c3f1e-8a2d-4c6e-9f10-2a3b4c5d6e7f',
    alquilerId: '738d85c8-e1bc-4b6c-9d97-a1599858d04a',
    bicicletaId: 'c56a4180-65aa-42ec-a945-5fd21dec0538',
    estacionId: '3b241101-e2bb-4255-8caf-4136c566a962',
    gestorId: '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10',
  },
});

describe('ConsumidorLiberarAnclaje (E3-72)', () => {
  let subscribe: jest.Mock;
  let liberarAnclaje: jest.Mock;
  let consumidor: ConsumidorLiberarAnclaje;

  beforeEach(() => {
    subscribe = jest.fn().mockResolvedValue(undefined);
    liberarAnclaje = jest.fn();
    consumidor = new ConsumidorLiberarAnclaje(
      { subscribe } as unknown as EventBusPort,
      { liberarAnclaje } as unknown as ServicioDevoluciones,
    );
  });

  it('al arrancar se suscribe a LiberarAnclaje con el grupo de estaciones-bici', async () => {
    await consumidor.onModuleInit();

    expect(subscribe).toHaveBeenCalledWith(
      EVENTOS_INTEGRACION.LIBERAR_ANCLAJE,
      expect.any(Function),
      SERVICIOS.ESTACIONES_BICI,
    );
  });

  it('lo que llega por el bus pasa por recibir', async () => {
    liberarAnclaje.mockResolvedValue(right('APLICADO'));
    await consumidor.onModuleInit();
    const [[, manejador]] = subscribe.mock.calls as [
      string,
      (payload: unknown) => Promise<void>,
      string,
    ][];

    await manejador(EVENTO);

    expect(liberarAnclaje).toHaveBeenCalledTimes(1);
  });

  it.each(['APLICADO', 'REPETIDO', 'SIN_EFECTO'])(
    'termina sin error cuando el servicio responde %s',
    async (resultado) => {
      liberarAnclaje.mockResolvedValue(right(resultado));

      await expect(consumidor.recibir(EVENTO)).resolves.toBeUndefined();
      expect(liberarAnclaje).toHaveBeenCalledWith(
        expect.objectContaining({
          idEvento: EVENTO.idEvento,
          intentoId: EVENTO.datos.intentoId,
          gestorId: EVENTO.datos.gestorId,
        }),
      );
    },
  );

  it('lanza un error con el id del evento si el servicio no puede aplicarlo, para que se reintente', async () => {
    liberarAnclaje.mockResolvedValue(left(EstacionNoEncontradaError.create()));

    await expect(consumidor.recibir(EVENTO)).rejects.toThrow(
      `No se pudo aplicar LiberarAnclaje ${EVENTO.idEvento}: No existe la estación`,
    );
  });

  it('un mensaje mal formado no llega al servicio', async () => {
    await expect(consumidor.recibir({ tipo: 'otro' })).rejects.toThrow(
      'LiberarAnclaje sin el formato de EventoIntegracion',
    );
    expect(liberarAnclaje).not.toHaveBeenCalled();
  });
});
