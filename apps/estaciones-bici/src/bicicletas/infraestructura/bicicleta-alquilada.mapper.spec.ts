import {
  crearEventoIntegracion,
  DatosBicicletaAlquilada,
  EVENTOS_INTEGRACION,
} from '@app/contratos';
import { aBicicletaAlquilada } from './bicicleta-alquilada.mapper';

const ALQUILER_ID = '738d85c8-e1bc-4b6c-9d97-a1599858d04a';
const BICICLETA_ID = 'c56a4180-65aa-42ec-a945-5fd21dec0538';
const USUARIO_ID = '3b241101-e2bb-4255-8caf-4136c566a962';
const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const OCURRIDO_EN = new Date('2026-12-22T11:05:00.000Z');

describe('aBicicletaAlquilada', () => {
  it('valida el sobre y entrega al servicio las claves de consistencia', () => {
    const evento = crearEventoIntegracion<DatosBicicletaAlquilada>({
      tipo: EVENTOS_INTEGRACION.BICICLETA_ALQUILADA,
      ocurridoEn: OCURRIDO_EN,
      datos: {
        alquilerId: ALQUILER_ID,
        bicicletaId: BICICLETA_ID,
        usuarioId: USUARIO_ID,
        gestorId: GESTOR_ID,
      },
    });

    expect(aBicicletaAlquilada(evento)).toEqual({
      idEvento: evento.idEvento,
      tipo: EVENTOS_INTEGRACION.BICICLETA_ALQUILADA,
      bicicletaId: BICICLETA_ID,
      gestorId: GESTOR_ID,
      ocurridoEn: OCURRIDO_EN,
    });
  });

  it('envía a reintento un evento de otro tipo o versión', () => {
    const evento = crearEventoIntegracion<DatosBicicletaAlquilada>({
      tipo: EVENTOS_INTEGRACION.BICICLETA_ALQUILADA,
      datos: {
        alquilerId: ALQUILER_ID,
        bicicletaId: BICICLETA_ID,
        usuarioId: USUARIO_ID,
        gestorId: GESTOR_ID,
      },
    });

    expect(() => aBicicletaAlquilada({ ...evento, version: 2 })).toThrow(
      'BicicletaAlquilada sin el formato de EventoIntegracion',
    );
    expect(() =>
      aBicicletaAlquilada({ ...evento, tipo: 'BicicletaDevuelta' }),
    ).toThrow('BicicletaAlquilada con sobre no válido');
  });

  it('rechaza payloads sin UUID válidos', () => {
    const evento = crearEventoIntegracion<DatosBicicletaAlquilada>({
      tipo: EVENTOS_INTEGRACION.BICICLETA_ALQUILADA,
      datos: {
        alquilerId: ALQUILER_ID,
        bicicletaId: 'bici-invalida',
        usuarioId: USUARIO_ID,
        gestorId: GESTOR_ID,
      },
    });

    expect(() => aBicicletaAlquilada(evento)).toThrow(
      `BicicletaAlquilada ${evento.idEvento} con identificadores no válidos`,
    );
  });
});
