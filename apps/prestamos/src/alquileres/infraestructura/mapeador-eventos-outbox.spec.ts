import { EVENTOS_INTEGRACION, TOPICS } from '@app/contratos';
import { BicicletaAlquiladaEvent } from '../dominio/eventos/bicicleta-alquilada.event';
import { MapeadorEventosOutbox } from './mapeador-eventos-outbox';

const ALQUILER_ID = '738d85c8-e1bc-4b6c-9d97-a1599858d04a';
const BICICLETA_ID = 'c56a4180-65aa-42ec-a945-5fd21dec0538';
const USUARIO_ID = '3b241101-e2bb-4255-8caf-4136c566a962';
const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const INICIO = new Date('2026-12-22T11:05:00.000Z');

describe('MapeadorEventosOutbox de prestamos', () => {
  it('convierte el inicio del alquiler en el contrato de integración', () => {
    const evento = new BicicletaAlquiladaEvent(
      ALQUILER_ID,
      BICICLETA_ID,
      USUARIO_ID,
      GESTOR_ID,
      INICIO,
    );

    const mensaje = MapeadorEventosOutbox.aPersistencia(evento);

    expect(mensaje.tipo).toBe(EVENTOS_INTEGRACION.BICICLETA_ALQUILADA);
    expect(mensaje.topic).toBe(TOPICS.PRESTAMOS);
    expect(mensaje.clave).toBe(BICICLETA_ID);
    expect(mensaje.payload).toMatchObject({
      tipo: EVENTOS_INTEGRACION.BICICLETA_ALQUILADA,
      ocurridoEn: INICIO.toISOString(),
      version: 1,
      datos: {
        alquilerId: ALQUILER_ID,
        bicicletaId: BICICLETA_ID,
        usuarioId: USUARIO_ID,
        gestorId: GESTOR_ID,
      },
    });
    expect(mensaje.publicadoEn).toBeNull();
  });

  it('rechaza eventos de dominio no admitidos por el Outbox de prestamos', () => {
    expect(() =>
      MapeadorEventosOutbox.aPersistencia({ occurredOn: INICIO }),
    ).toThrow('Evento de dominio no admitido por el Outbox de prestamos');
  });
});
