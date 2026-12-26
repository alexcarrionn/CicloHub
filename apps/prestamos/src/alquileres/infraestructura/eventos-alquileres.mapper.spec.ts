import {
  crearEventoIntegracion,
  DatosBicicletaDadaDeAlta,
  DatosEstadoBicicletaCambiado,
  DatosGestorAutorizado,
  DatosLimitesGestorCambiados,
  EVENTOS_INTEGRACION,
} from '@app/contratos';
import {
  aBicicletaDadaDeAlta,
  aEstadoBicicletaCambiado,
  aGestorAutorizado,
  aLimitesGestorCambiados,
} from './eventos-alquileres.mapper';

const BICICLETA_ID = 'c56a4180-65aa-42ec-a945-5fd21dec0538';
const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const OCURRIDO_EN = new Date('2026-12-22T11:05:00.000Z');

describe('Mappers de eventos de integración de prestamos', () => {
  it('valida y traduce BicicletaDadaDeAlta', () => {
    const evento = crearEventoIntegracion<DatosBicicletaDadaDeAlta>({
      tipo: EVENTOS_INTEGRACION.BICICLETA_DADA_DE_ALTA,
      ocurridoEn: OCURRIDO_EN,
      datos: { bicicletaId: BICICLETA_ID, gestorId: GESTOR_ID },
    });

    expect(aBicicletaDadaDeAlta(evento)).toEqual({
      idEvento: evento.idEvento,
      tipo: EVENTOS_INTEGRACION.BICICLETA_DADA_DE_ALTA,
      bicicletaId: BICICLETA_ID,
      gestorId: GESTOR_ID,
    });
  });

  it('rechaza un id de bicicleta mal formado antes de usarlo', () => {
    const evento = crearEventoIntegracion<DatosBicicletaDadaDeAlta>({
      tipo: EVENTOS_INTEGRACION.BICICLETA_DADA_DE_ALTA,
      datos: { bicicletaId: 'bici-1', gestorId: GESTOR_ID },
    });

    expect(() => aBicicletaDadaDeAlta(evento)).toThrow(
      'Evento de integración con bicicletaId no válido',
    );
  });

  it('acepta los estados acordados, incluido NO_DISPONIBLE', () => {
    const evento = crearEventoIntegracion<DatosEstadoBicicletaCambiado>({
      tipo: EVENTOS_INTEGRACION.ESTADO_BICICLETA_CAMBIADO,
      datos: {
        bicicletaId: BICICLETA_ID,
        gestorId: GESTOR_ID,
        estadoAnterior: 'DISPONIBLE',
        estadoNuevo: 'NO_DISPONIBLE',
      },
    });

    expect(aEstadoBicicletaCambiado(evento).estadoNuevo).toBe('NO_DISPONIBLE');
  });

  it('rechaza estados que no pertenecen al contrato de integración', () => {
    const evento = crearEventoIntegracion<DatosEstadoBicicletaCambiado>({
      tipo: EVENTOS_INTEGRACION.ESTADO_BICICLETA_CAMBIADO,
      datos: {
        bicicletaId: BICICLETA_ID,
        gestorId: GESTOR_ID,
        estadoAnterior: 'DISPONIBLE',
        estadoNuevo:
          'MANTENIMIENTO' as DatosEstadoBicicletaCambiado['estadoNuevo'],
      },
    });

    expect(() => aEstadoBicicletaCambiado(evento)).toThrow(
      'Evento EstadoBicicletaCambiado con estado no válido',
    );
  });

  it('valida el plan de GestorAutorizado', () => {
    const evento = crearEventoIntegracion<DatosGestorAutorizado>({
      tipo: EVENTOS_INTEGRACION.GESTOR_AUTORIZADO,
      datos: { gestorId: GESTOR_ID, plan: 'PREMIUM' },
    });

    expect(aGestorAutorizado(evento)).toMatchObject({ gestorId: GESTOR_ID });
    expect(() =>
      aGestorAutorizado({
        ...evento,
        datos: { ...evento.datos, plan: 'GRATIS' },
      }),
    ).toThrow('Evento GestorAutorizado con plan no válido');
  });

  it('acepta límites enteros, cero e ilimitado', () => {
    const evento = crearEventoIntegracion<DatosLimitesGestorCambiados>({
      tipo: EVENTOS_INTEGRACION.LIMITES_GESTOR_CAMBIADOS,
      datos: {
        gestorId: GESTOR_ID,
        limiteDiarioMinutos: 0,
        limiteSemanalMinutos: null,
      },
    });

    const traducido = aLimitesGestorCambiados(evento);

    expect(traducido.limites.limiteDiarioMinutos).toBe(0);
    expect(traducido.limites.limiteSemanalMinutos).toBeNull();
  });

  it('rechaza límites negativos o fraccionarios', () => {
    const evento = crearEventoIntegracion<DatosLimitesGestorCambiados>({
      tipo: EVENTOS_INTEGRACION.LIMITES_GESTOR_CAMBIADOS,
      datos: {
        gestorId: GESTOR_ID,
        limiteDiarioMinutos: 1.5,
        limiteSemanalMinutos: 60,
      },
    });

    expect(() => aLimitesGestorCambiados(evento)).toThrow(
      'Evento de integración con limiteDiarioMinutos no válido',
    );
  });

  it('rechaza eventos de tipo y versión distintos del contrato admitido', () => {
    const evento = crearEventoIntegracion<DatosBicicletaDadaDeAlta>({
      tipo: EVENTOS_INTEGRACION.BICICLETA_DADA_DE_ALTA,
      datos: { bicicletaId: BICICLETA_ID, gestorId: GESTOR_ID },
    });

    expect(() => aBicicletaDadaDeAlta({ ...evento, version: 2 })).toThrow(
      'Evento de integración sin el formato esperado',
    );
    expect(() =>
      aBicicletaDadaDeAlta({ ...evento, tipo: 'BicicletaDevuelta' }),
    ).toThrow('Evento de integración BicicletaDadaDeAlta no válido');
  });
});
