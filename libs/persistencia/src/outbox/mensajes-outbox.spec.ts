import {
  crearEventoIntegracion,
  EVENTOS_INTEGRACION,
  TOPICS,
} from '@app/contratos';
import type { Repository } from 'typeorm';
import { MensajeOutboxEntity } from '../mensaje-outbox.entity';
import { crearMensajeOutbox, guardarEnOutbox } from './mensajes-outbox';

const CLAVE = '0b5d8a3e-7c41-4f2a-9e6b-1d2c3b4a5f60';
const OTRA_CLAVE = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';

function sobre() {
  return crearEventoIntegracion({
    tipo: EVENTOS_INTEGRACION.GESTOR_AUTORIZADO,
    datos: { gestorId: CLAVE, plan: 'BASICO' },
  });
}

describe('crearMensajeOutbox', () => {
  it('crea la fila pendiente con el sobre, el topic del contrato y la clave', () => {
    const evento = sobre();

    const mensaje = crearMensajeOutbox(evento, CLAVE);

    expect(mensaje).toBeInstanceOf(MensajeOutboxEntity);
    expect(mensaje).toEqual({
      idEvento: evento.idEvento,
      tipo: 'GestorAutorizado',
      topic: TOPICS.USUARIOS,
      clave: CLAVE,
      secuencia: '1',
      payload: evento,
      publicadoEn: null,
      intentos: 0,
      ultimoError: null,
    });
  });
});

describe('guardarEnOutbox', () => {
  /** Tabla con la última secuencia guardada de cada clave. */
  function tablaCon(ultimas: Record<string, number>) {
    const query = jest.fn((_sql: string, [clave]: [string]) =>
      Promise.resolve([{ ultimaSecuencia: String(ultimas[clave] ?? 0) }]),
    );
    const save = jest.fn().mockResolvedValue(undefined);
    const tabla = { manager: { query }, save };
    return {
      tabla: tabla as unknown as Repository<MensajeOutboxEntity>,
      query,
      save,
    };
  }

  // Caja blanca, bucles: 0 mensajes, 1 y varios de la misma clave.
  it('con 0 mensajes no consulta ni guarda nada', async () => {
    const { tabla, query, save } = tablaCon({});

    await guardarEnOutbox(tabla, []);

    expect(query).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
  });

  it('con una clave nueva empieza por la secuencia 1', async () => {
    const { tabla, save } = tablaCon({});

    await guardarEnOutbox(tabla, [crearMensajeOutbox(sobre(), CLAVE)]);

    expect(save).toHaveBeenCalledWith([
      expect.objectContaining({ clave: CLAVE, secuencia: '1' }),
    ]);
  });

  it('sigue la secuencia de cada clave, una consulta por clave', async () => {
    const { tabla, query, save } = tablaCon({ [CLAVE]: 4 });

    await guardarEnOutbox(tabla, [
      crearMensajeOutbox(sobre(), CLAVE),
      crearMensajeOutbox(sobre(), OTRA_CLAVE),
      crearMensajeOutbox(sobre(), CLAVE),
    ]);

    expect(query).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenCalledWith([
      expect.objectContaining({ clave: CLAVE, secuencia: '5' }),
      expect.objectContaining({ clave: OTRA_CLAVE, secuencia: '1' }),
      expect.objectContaining({ clave: CLAVE, secuencia: '6' }),
    ]);
  });
});
