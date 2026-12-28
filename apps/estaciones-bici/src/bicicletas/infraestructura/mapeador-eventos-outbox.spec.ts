import { EVENTOS_INTEGRACION, TOPICS } from '@app/contratos';
import { EstacionLlenaEvent } from '../../estaciones/dominio/eventos/estacion-llena.event';
import { BicicletaDadaDeAltaEvent } from '../dominio/eventos/bicicleta-dada-de-alta.event';
import { BicicletaDadaDeBajaEvent } from '../dominio/eventos/bicicleta-dada-de-baja.event';
import { EstadoBicicletaCambiadoEvent } from '../dominio/eventos/estado-bicicleta-cambiado.event';
import { EstadoBici } from '../dominio/estado-bici';
import { MapeadorEventosOutbox } from './mapeador-eventos-outbox';

const BICICLETA_ID = 'e97a68ec-95ae-4a81-83e4-d390dcae33db';
const GESTOR_ID = '9c362cc8-f4e2-459b-9da2-8e585aa86f34';
const OCURRIDO_EN = new Date('2026-12-20T12:00:00.000Z');

describe('MapeadorEventosOutbox', () => {
  it('convierte el alta de bici al sobre vigente y usa su id como clave', () => {
    const evento = new BicicletaDadaDeAltaEvent(
      BICICLETA_ID,
      GESTOR_ID,
      OCURRIDO_EN,
    );

    const mensaje = MapeadorEventosOutbox.aPersistencia(evento);

    expect(mensaje.idEvento).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(mensaje.tipo).toBe(EVENTOS_INTEGRACION.BICICLETA_DADA_DE_ALTA);
    expect(mensaje.topic).toBe(TOPICS.ESTACIONES_BICI);
    expect(mensaje.clave).toBe(BICICLETA_ID);
    expect(mensaje.payload).toEqual({
      idEvento: mensaje.idEvento,
      tipo: EVENTOS_INTEGRACION.BICICLETA_DADA_DE_ALTA,
      ocurridoEn: OCURRIDO_EN.toISOString(),
      version: 1,
      datos: { bicicletaId: BICICLETA_ID, gestorId: GESTOR_ID },
    });
    expect(mensaje.publicadoEn).toBeNull();
    expect(mensaje.intentos).toBe(0);
  });

  it('convierte el cambio de estado preservando los dos estados', () => {
    const evento = new EstadoBicicletaCambiadoEvent(
      BICICLETA_ID,
      GESTOR_ID,
      EstadoBici.DISPONIBLE,
      EstadoBici.EN_TRANSITO,
      OCURRIDO_EN,
    );

    const mensaje = MapeadorEventosOutbox.aPersistencia(evento);

    expect(mensaje.tipo).toBe(EVENTOS_INTEGRACION.ESTADO_BICICLETA_CAMBIADO);
    expect(mensaje.topic).toBe(TOPICS.ESTACIONES_BICI);
    expect(mensaje.clave).toBe(BICICLETA_ID);
    expect(mensaje.payload).toMatchObject({
      tipo: EVENTOS_INTEGRACION.ESTADO_BICICLETA_CAMBIADO,
      ocurridoEn: OCURRIDO_EN.toISOString(),
      datos: {
        bicicletaId: BICICLETA_ID,
        gestorId: GESTOR_ID,
        estadoAnterior: EstadoBici.DISPONIBLE,
        estadoNuevo: EstadoBici.EN_TRANSITO,
      },
    });
  });

  it('convierte la baja de bici solo con sus ids, sin el motivo (E3-111)', () => {
    const evento = new BicicletaDadaDeBajaEvent(
      BICICLETA_ID,
      GESTOR_ID,
      OCURRIDO_EN,
    );

    const mensaje = MapeadorEventosOutbox.aPersistencia(evento);

    expect(mensaje.tipo).toBe(EVENTOS_INTEGRACION.BICICLETA_DADA_DE_BAJA);
    expect(mensaje.topic).toBe(TOPICS.ESTACIONES_BICI);
    expect(mensaje.clave).toBe(BICICLETA_ID);
    // toEqual falla si sobra algún campo: el motivo no se publica
    expect(mensaje.payload).toEqual({
      idEvento: mensaje.idEvento,
      tipo: EVENTOS_INTEGRACION.BICICLETA_DADA_DE_BAJA,
      ocurridoEn: OCURRIDO_EN.toISOString(),
      version: 1,
      datos: { bicicletaId: BICICLETA_ID, gestorId: GESTOR_ID },
    });
  });

  it('convierte EstacionLlena (E3-72) con la estación como clave', () => {
    const estacionId = '2a7c1e44-9b0d-4f3e-8c21-5d6e7f8a9b0c';
    const usuarioId = '3d5f7a91-2b4c-4d6e-8f01-23456789abcd';
    const evento = new EstacionLlenaEvent(
      estacionId,
      GESTOR_ID,
      BICICLETA_ID,
      usuarioId,
      OCURRIDO_EN,
    );

    const mensaje = MapeadorEventosOutbox.aPersistencia(evento);

    expect(mensaje.tipo).toBe(EVENTOS_INTEGRACION.ESTACION_LLENA);
    expect(mensaje.topic).toBe(TOPICS.ESTACIONES_BICI);
    expect(mensaje.clave).toBe(estacionId);
    expect(mensaje.payload).toMatchObject({
      datos: {
        estacionId,
        gestorId: GESTOR_ID,
        bicicletaId: BICICLETA_ID,
        usuarioId,
      },
    });
  });

  it('rechaza eventos de dominio fuera del alcance de este Outbox', () => {
    expect(() =>
      MapeadorEventosOutbox.aPersistencia({ occurredOn: OCURRIDO_EN }),
    ).toThrow('Evento de dominio no admitido por el Outbox de bicicletas');
  });
});
