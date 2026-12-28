import {
  crearEventoIntegracion,
  DatosLiberarAnclaje,
  EVENTOS_INTEGRACION,
} from '@app/contratos';
import { aLiberarAnclaje } from './liberar-anclaje.mapper';

const INTENTO_ID = '5b0c3f1e-8a2d-4c6e-9f10-2a3b4c5d6e7f';
const ALQUILER_ID = '738d85c8-e1bc-4b6c-9d97-a1599858d04a';
const BICICLETA_ID = 'c56a4180-65aa-42ec-a945-5fd21dec0538';
const ESTACION_ID = '3b241101-e2bb-4255-8caf-4136c566a962';
const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const OCURRIDO_EN = new Date('2026-12-22T11:05:00.000Z');

describe('aLiberarAnclaje (E3-72)', () => {
  it('valida el sobre y entrega al servicio las claves de consistencia', () => {
    const evento = crearEventoIntegracion<DatosLiberarAnclaje>({
      tipo: EVENTOS_INTEGRACION.LIBERAR_ANCLAJE,
      ocurridoEn: OCURRIDO_EN,
      datos: {
        intentoId: INTENTO_ID,
        alquilerId: ALQUILER_ID,
        bicicletaId: BICICLETA_ID,
        estacionId: ESTACION_ID,
        gestorId: GESTOR_ID,
      },
    });

    expect(aLiberarAnclaje(evento)).toEqual({
      idEvento: evento.idEvento,
      tipo: EVENTOS_INTEGRACION.LIBERAR_ANCLAJE,
      intentoId: INTENTO_ID,
      bicicletaId: BICICLETA_ID,
      estacionId: ESTACION_ID,
      gestorId: GESTOR_ID,
      ocurridoEn: OCURRIDO_EN,
    });
  });

  it('envía a reintento un evento de otro tipo o versión', () => {
    const evento = crearEventoIntegracion<DatosLiberarAnclaje>({
      tipo: EVENTOS_INTEGRACION.LIBERAR_ANCLAJE,
      datos: {
        intentoId: INTENTO_ID,
        alquilerId: ALQUILER_ID,
        bicicletaId: BICICLETA_ID,
        estacionId: ESTACION_ID,
        gestorId: GESTOR_ID,
      },
    });

    expect(() => aLiberarAnclaje({ ...evento, version: 2 })).toThrow(
      'LiberarAnclaje sin el formato de EventoIntegracion',
    );
    expect(() =>
      aLiberarAnclaje({ ...evento, tipo: 'BicicletaDevuelta' }),
    ).toThrow('LiberarAnclaje con sobre no válido');
  });

  it('rechaza payloads sin UUID válidos', () => {
    const evento = crearEventoIntegracion<DatosLiberarAnclaje>({
      tipo: EVENTOS_INTEGRACION.LIBERAR_ANCLAJE,
      datos: {
        intentoId: INTENTO_ID,
        alquilerId: ALQUILER_ID,
        bicicletaId: 'bici-invalida',
        estacionId: ESTACION_ID,
        gestorId: GESTOR_ID,
      },
    });

    expect(() => aLiberarAnclaje(evento)).toThrow(
      `LiberarAnclaje ${evento.idEvento} con identificadores no válidos`,
    );
  });
});
