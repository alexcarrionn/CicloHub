import { EVENTOS_INTEGRACION, TOPICS } from '@app/contratos';
import { EventBusPort } from '@app/shared';
import { Repository } from 'typeorm';
import { MensajeOutboxEntity } from '@app/persistencia';
import { PublicadorOutbox } from './publicador-outbox';

const BICICLETA_ID = 'e97a68ec-95ae-4a81-83e4-d390dcae33db';
const CUALQUIER_FECHA = expect.any(Date) as unknown as Date;
const SOBRE_EVENTO = {
  idEvento: 'df650bea-116b-4c0d-9e45-e3064894a418',
  tipo: EVENTOS_INTEGRACION.BICICLETA_DADA_DE_ALTA,
  ocurridoEn: '2026-12-20T12:00:00.000Z',
  version: 1,
  datos: {
    bicicletaId: BICICLETA_ID,
    gestorId: '9c362cc8-f4e2-459b-9da2-8e585aa86f34',
  },
};

function mensajePendiente(
  cambios: Partial<MensajeOutboxEntity> = {},
): MensajeOutboxEntity {
  return {
    idEvento: SOBRE_EVENTO.idEvento,
    tipo: EVENTOS_INTEGRACION.BICICLETA_DADA_DE_ALTA,
    topic: TOPICS.ESTACIONES_BICI,
    clave: BICICLETA_ID,
    secuencia: '1',
    payload: SOBRE_EVENTO,
    creadoEn: new Date('2026-12-20T12:00:00.000Z'),
    publicadoEn: null,
    intentos: 0,
    ultimoError: null,
    ...cambios,
  };
}

describe('PublicadorOutbox', () => {
  let tablaOutbox: {
    find: jest.Mock;
    increment: jest.Mock;
    update: jest.Mock;
  };
  let bus: { publish: jest.Mock };
  let publicador: PublicadorOutbox;

  beforeEach(() => {
    tablaOutbox = {
      find: jest.fn().mockResolvedValue([]),
      increment: jest.fn().mockResolvedValue({ affected: 1 }),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    bus = { publish: jest.fn().mockResolvedValue(undefined) };
    publicador = new PublicadorOutbox(
      tablaOutbox as unknown as Repository<MensajeOutboxEntity>,
      bus as unknown as EventBusPort,
    );
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.resetAllMocks();
  });

  it('publica por tipo y clave y marca el mensaje después de la confirmación', async () => {
    tablaOutbox.find.mockResolvedValue([mensajePendiente()]);

    await publicador.publicarPendientes();

    expect(bus.publish).toHaveBeenCalledWith(
      EVENTOS_INTEGRACION.BICICLETA_DADA_DE_ALTA,
      SOBRE_EVENTO,
      BICICLETA_ID,
    );
    expect(bus.publish.mock.invocationCallOrder[0]).toBeLessThan(
      tablaOutbox.update.mock.invocationCallOrder[0],
    );
    expect(tablaOutbox.update).toHaveBeenCalledWith(
      { idEvento: SOBRE_EVENTO.idEvento },
      expect.objectContaining({
        publicadoEn: CUALQUIER_FECHA,
        ultimoError: null,
      }),
    );
    expect(tablaOutbox.find).toHaveBeenCalledWith(
      expect.objectContaining({
        order: { clave: 'ASC', secuencia: 'ASC' },
      }),
    );
  });

  it('no publica ni modifica nada cuando no hay pendientes', async () => {
    const retraso = await publicador.publicarPendientes();

    expect(retraso).toBeGreaterThan(0);
    expect(bus.publish).not.toHaveBeenCalled();
    expect(tablaOutbox.update).not.toHaveBeenCalled();
  });

  it('deja pendiente e incrementa intentos si Kafka falla', async () => {
    tablaOutbox.find.mockResolvedValue([mensajePendiente()]);
    bus.publish.mockRejectedValue(new Error('broker no disponible'));

    await publicador.publicarPendientes();

    expect(tablaOutbox.increment).toHaveBeenCalledWith(
      { idEvento: SOBRE_EVENTO.idEvento },
      'intentos',
      1,
    );
    expect(tablaOutbox.update).toHaveBeenCalledWith(
      { idEvento: SOBRE_EVENTO.idEvento },
      { ultimoError: 'Error: broker no disponible' },
    );
    expect(tablaOutbox.update).not.toHaveBeenCalledWith(
      { idEvento: SOBRE_EVENTO.idEvento },
      expect.objectContaining({
        publicadoEn: CUALQUIER_FECHA,
      }),
    );
  });

  it('no publica si el topic guardado no coincide con el contrato', async () => {
    tablaOutbox.find.mockResolvedValue([
      mensajePendiente({ topic: 'topic-incorrecto' }),
    ]);

    await publicador.publicarPendientes();

    expect(bus.publish).not.toHaveBeenCalled();
    expect(tablaOutbox.increment).toHaveBeenCalledTimes(1);
    expect(tablaOutbox.update).toHaveBeenCalledWith(
      { idEvento: SOBRE_EVENTO.idEvento },
      {
        ultimoError: `Error: Topic no coincide con el contrato de ${EVENTOS_INTEGRACION.BICICLETA_DADA_DE_ALTA}`,
      },
    );
  });

  it('conserva pendiente un mensaje cuyo tipo no existe en el contrato', async () => {
    tablaOutbox.find.mockResolvedValue([
      mensajePendiente({ tipo: 'EventoInventado' }),
    ]);

    await publicador.publicarPendientes();

    expect(bus.publish).not.toHaveBeenCalled();
    expect(tablaOutbox.increment).toHaveBeenCalledTimes(1);
    expect(tablaOutbox.update).toHaveBeenCalledWith(
      { idEvento: SOBRE_EVENTO.idEvento },
      {
        ultimoError:
          'Error: Tipo de evento Outbox desconocido: EventoInventado',
      },
    );
  });

  it('mantiene pendiente un evento si el ACK llega pero no se marca publicado', async () => {
    tablaOutbox.find.mockResolvedValue([mensajePendiente()]);
    tablaOutbox.update
      .mockResolvedValueOnce({ affected: 0 })
      .mockResolvedValueOnce({ affected: 1 });

    const retraso = await publicador.publicarPendientes();

    expect(bus.publish).toHaveBeenCalledTimes(1);
    expect(tablaOutbox.increment).toHaveBeenCalledTimes(1);
    expect(tablaOutbox.update).toHaveBeenNthCalledWith(
      2,
      { idEvento: SOBRE_EVENTO.idEvento },
      {
        ultimoError:
          'Error: No se pudo marcar el mensaje Outbox como publicado',
      },
    );
    expect(retraso).toBeGreaterThan(0);
  });

  it('aplica backoff máximo y admite errores del broker que no son Error', async () => {
    tablaOutbox.find.mockResolvedValue([mensajePendiente({ intentos: 8 })]);
    bus.publish.mockRejectedValue('Kafka fuera de servicio');

    const retraso = await publicador.publicarPendientes();

    expect(tablaOutbox.update).toHaveBeenCalledWith(
      { idEvento: SOBRE_EVENTO.idEvento },
      { ultimoError: 'Kafka fuera de servicio' },
    );
    expect(retraso).toBe(30_000);
  });

  it('recupera y publica pendientes al arrancar una nueva instancia', async () => {
    jest.useFakeTimers();
    tablaOutbox.find.mockResolvedValue([mensajePendiente()]);

    publicador.onModuleInit();
    await jest.advanceTimersByTimeAsync(0);

    expect(bus.publish).toHaveBeenCalledWith(
      EVENTOS_INTEGRACION.BICICLETA_DADA_DE_ALTA,
      SOBRE_EVENTO,
      BICICLETA_ID,
    );
    expect(tablaOutbox.update).toHaveBeenCalledWith(
      { idEvento: SOBRE_EVENTO.idEvento },
      expect.objectContaining({
        publicadoEn: CUALQUIER_FECHA,
      }),
    );

    await publicador.onModuleDestroy();
  });

  it('reintenta la lectura si falla la base al iniciar el relay', async () => {
    jest.useFakeTimers();
    tablaOutbox.find.mockRejectedValue(new Error('PostgreSQL no disponible'));

    publicador.onModuleInit();
    await jest.advanceTimersByTimeAsync(0);
    await publicador.onModuleDestroy();

    expect(tablaOutbox.find).toHaveBeenCalledTimes(1);
    expect(bus.publish).not.toHaveBeenCalled();
  });

  it('permite cerrarse cuando nunca llegó a programar un ciclo', async () => {
    await expect(publicador.onModuleDestroy()).resolves.toBeUndefined();
  });
});
