import {
  crearEventoIntegracion,
  DatosGestorAutorizado,
  EVENTOS_INTEGRACION,
} from '@app/contratos';
import { PlanGestor } from '../dominio/plan-gestor';
import { aGestorAutorizado } from './gestor-autorizado.mapper';

const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';

describe('aGestorAutorizado', () => {
  const evento = crearEventoIntegracion<DatosGestorAutorizado>({
    tipo: EVENTOS_INTEGRACION.GESTOR_AUTORIZADO,
    datos: { gestorId: GESTOR_ID, plan: 'PREMIUM' },
  });

  it('saca del evento el gestor y su plan', () => {
    expect(aGestorAutorizado(evento)).toEqual({
      idEvento: evento.idEvento,
      tipo: EVENTOS_INTEGRACION.GESTOR_AUTORIZADO,
      gestorId: GESTOR_ID,
      plan: PlanGestor.PREMIUM,
    });
  });

  it.each([
    ['vacío', null],
    ['de otra versión', { ...evento, version: 2 }],
    ['de otro tipo', { ...evento, tipo: 'BicicletaAlquilada' }],
    ['con un id que no es un UUID', { ...evento, idEvento: '1' }],
    ['sin datos', { ...evento, datos: undefined }],
  ])('rechaza un mensaje %s', (_caso, payload) => {
    expect(() => aGestorAutorizado(payload)).toThrow(
      'GestorAutorizado sin el formato de EventoIntegracion',
    );
  });

  it.each([
    { gestorId: 'no-es-un-uuid', plan: 'BASICO' },
    { gestorId: GESTOR_ID, plan: 'ORO' },
  ])('rechaza los datos $gestorId y $plan', (datos) => {
    expect(() => aGestorAutorizado({ ...evento, datos })).toThrow(
      'con datos no válidos',
    );
  });
});
