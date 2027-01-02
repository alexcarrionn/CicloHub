import { EVENTOS_INTEGRACION, TOPICS } from '@app/contratos';
import { DomainEvent } from '@app/shared';
import { GestorAutorizadoEvent } from '../dominio/eventos/gestor-autorizado.event';
import { LimitesGestorCambiadosEvent } from '../dominio/eventos/limites-gestor-cambiados.event';
import { NombrePlan } from '../dominio/plan';
import { MapeadorEventosOutbox } from './mapeador-eventos-outbox';

const GESTOR_ID = '0b5d8a3e-7c41-4f2a-9e6b-1d2c3b4a5f60';
const AHORA = new Date('2026-12-21T10:00:00.000Z');

describe('MapeadorEventosOutbox de gestores', () => {
  it('convierte GestorAutorizadoEvent en el mensaje GestorAutorizado con el gestor y su plan', () => {
    const evento = new GestorAutorizadoEvent(
      GESTOR_ID,
      NombrePlan.PREMIUM,
      AHORA,
    );

    const mensaje = MapeadorEventosOutbox.aPersistencia(evento);

    expect(mensaje).toMatchObject({
      tipo: EVENTOS_INTEGRACION.GESTOR_AUTORIZADO,
      topic: TOPICS.USUARIOS,
      clave: GESTOR_ID,
      publicadoEn: null,
      payload: {
        tipo: 'GestorAutorizado',
        ocurridoEn: AHORA.toISOString(),
        version: 1,
        datos: { gestorId: GESTOR_ID, plan: 'PREMIUM' },
      },
    });
    expect(mensaje.idEvento).toBe(
      (mensaje.payload as { idEvento: string }).idEvento,
    );
  });

  it('convierte LimitesGestorCambiadosEvent en el mensaje LimitesGestorCambiados con los límites y clave gestorId', () => {
    const evento = new LimitesGestorCambiadosEvent(
      GESTOR_ID,
      null,
      120,
      null,
      null,
      AHORA,
    );

    const mensaje = MapeadorEventosOutbox.aPersistencia(evento);

    expect(mensaje).toMatchObject({
      tipo: EVENTOS_INTEGRACION.LIMITES_GESTOR_CAMBIADOS,
      topic: TOPICS.USUARIOS,
      clave: GESTOR_ID,
      publicadoEn: null,
      payload: {
        tipo: 'LimitesGestorCambiados',
        ocurridoEn: AHORA.toISOString(),
        version: 1,
        datos: {
          gestorId: GESTOR_ID,
          limiteDiarioMinutos: 120,
          limiteSemanalMinutos: null,
        },
      },
    });
    expect(mensaje.idEvento).toBe(
      (mensaje.payload as { idEvento: string }).idEvento,
    );
  });

  it('convierte LimitesGestorCambiadosEvent con límite diario 0 y semanal entero', () => {
    const evento = new LimitesGestorCambiadosEvent(
      GESTOR_ID,
      null,
      0,
      null,
      600,
      AHORA,
    );

    const mensaje = MapeadorEventosOutbox.aPersistencia(evento);

    expect(mensaje).toMatchObject({
      tipo: EVENTOS_INTEGRACION.LIMITES_GESTOR_CAMBIADOS,
      topic: TOPICS.USUARIOS,
      clave: GESTOR_ID,
      publicadoEn: null,
      payload: {
        tipo: 'LimitesGestorCambiados',
        ocurridoEn: AHORA.toISOString(),
        version: 1,
        datos: {
          gestorId: GESTOR_ID,
          limiteDiarioMinutos: 0,
          limiteSemanalMinutos: 600,
        },
      },
    });
  });

  it('lanza un error con un evento que no conoce', () => {
    const otro: DomainEvent = { occurredOn: AHORA };

    expect(() => MapeadorEventosOutbox.aPersistencia(otro)).toThrow();
  });
});
