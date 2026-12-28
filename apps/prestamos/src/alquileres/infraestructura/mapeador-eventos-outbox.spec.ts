import { EVENTOS_INTEGRACION, TOPICS } from '@app/contratos';
import { AveriaReportadaEvent } from '../dominio/eventos/averia-reportada.event';
import { BicicletaAlquiladaEvent } from '../dominio/eventos/bicicleta-alquilada.event';
import { BicicletaDevueltaEvent } from '../dominio/eventos/bicicleta-devuelta.event';
import { LiberarAnclajeEvent } from '../dominio/eventos/liberar-anclaje.event';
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

  describe('devolución (E3-72)', () => {
    const ESTACION_ID = '2a7c1e44-9b0d-4f3e-8c21-5d6e7f8a9b0c';
    const INTENTO_ID = '5b0c3f1e-8a2d-4c6e-9f10-2a3b4c5d6e7f';
    const FIN = new Date('2026-12-22T11:30:00.000Z');

    it.each([
      [
        'BicicletaDevuelta',
        new BicicletaDevueltaEvent(
          ALQUILER_ID,
          BICICLETA_ID,
          USUARIO_ID,
          GESTOR_ID,
          ESTACION_ID,
          true,
          FIN,
        ),
        EVENTOS_INTEGRACION.BICICLETA_DEVUELTA,
        {
          alquilerId: ALQUILER_ID,
          bicicletaId: BICICLETA_ID,
          usuarioId: USUARIO_ID,
          gestorId: GESTOR_ID,
          estacionId: ESTACION_ID,
          averiada: true,
        },
      ],
      [
        'AveriaReportada',
        new AveriaReportadaEvent(
          ALQUILER_ID,
          BICICLETA_ID,
          ESTACION_ID,
          USUARIO_ID,
          GESTOR_ID,
          'Sin frenos',
          FIN,
        ),
        EVENTOS_INTEGRACION.AVERIA_REPORTADA,
        {
          alquilerId: ALQUILER_ID,
          bicicletaId: BICICLETA_ID,
          estacionId: ESTACION_ID,
          usuarioId: USUARIO_ID,
          gestorId: GESTOR_ID,
          descripcion: 'Sin frenos',
        },
      ],
      [
        'LiberarAnclaje',
        new LiberarAnclajeEvent(
          INTENTO_ID,
          ALQUILER_ID,
          BICICLETA_ID,
          ESTACION_ID,
          GESTOR_ID,
          FIN,
        ),
        EVENTOS_INTEGRACION.LIBERAR_ANCLAJE,
        {
          intentoId: INTENTO_ID,
          alquilerId: ALQUILER_ID,
          bicicletaId: BICICLETA_ID,
          estacionId: ESTACION_ID,
          gestorId: GESTOR_ID,
        },
      ],
    ])('convierte %s con la bici como clave', (_, evento, tipo, datos) => {
      const mensaje = MapeadorEventosOutbox.aPersistencia(evento);

      expect(mensaje.tipo).toBe(tipo);
      expect(mensaje.topic).toBe(TOPICS.PRESTAMOS);
      expect(mensaje.clave).toBe(BICICLETA_ID);
      expect(mensaje.payload).toMatchObject({
        tipo,
        ocurridoEn: FIN.toISOString(),
        datos,
      });
    });
  });
});
