import {
  DatosBicicletaAlquilada,
  DatosLimitesGestorCambiados,
  EVENTOS_INTEGRACION,
  LimiteUsoIntegracion,
  TOPIC_DE_EVENTO,
} from './eventos-integracion';
import { TOPICS } from './topics';

const DATOS_BICICLETA_ALQUILADA = {
  alquilerId: 'alquiler-1',
  bicicletaId: 'bicicleta-1',
  usuarioId: 'usuario-1',
  gestorId: 'gestor-1',
} satisfies DatosBicicletaAlquilada;

const DATOS_LIMITES_GESTOR_CAMBIADOS = {
  gestorId: 'gestor-1',
  limiteDiarioMinutos: 60,
  limiteSemanalMinutos: null,
} satisfies DatosLimitesGestorCambiados;

describe('eventos de integración', () => {
  it('no repite ningún nombre de evento', () => {
    const nombres = Object.values(EVENTOS_INTEGRACION);

    expect(new Set(nombres).size).toBe(nombres.length);
  });

  it('asigna un topic a cada evento', () => {
    const conTopic = Object.keys(TOPIC_DE_EVENTO).sort();

    expect(conTopic).toEqual(Object.values(EVENTOS_INTEGRACION).sort());
  });

  it.each([
    [EVENTOS_INTEGRACION.GESTOR_AUTORIZADO, TOPICS.USUARIOS],
    [EVENTOS_INTEGRACION.LIMITES_GESTOR_CAMBIADOS, TOPICS.USUARIOS],
    [EVENTOS_INTEGRACION.ESTACION_LLENA, TOPICS.ESTACIONES_BICI],
    [EVENTOS_INTEGRACION.BICICLETA_ALQUILADA, TOPICS.PRESTAMOS],
    [EVENTOS_INTEGRACION.LIBERAR_ANCLAJE, TOPICS.PRESTAMOS],
  ])(
    'publica %s en el topic del servicio que lo emite (%s)',
    (evento, topic) => {
      expect(TOPIC_DE_EVENTO[evento]).toBe(topic);
    },
  );

  it('define los datos necesarios para propagar un alquiler', () => {
    expect(DATOS_BICICLETA_ALQUILADA).toEqual({
      alquilerId: 'alquiler-1',
      bicicletaId: 'bicicleta-1',
      usuarioId: 'usuario-1',
      gestorId: 'gestor-1',
    });
  });

  it('representa cada límite en minutos o como ilimitado', () => {
    const limiteSinTope: LimiteUsoIntegracion = null;

    expect(DATOS_LIMITES_GESTOR_CAMBIADOS).toEqual({
      gestorId: 'gestor-1',
      limiteDiarioMinutos: 60,
      limiteSemanalMinutos: limiteSinTope,
    });
  });
});
