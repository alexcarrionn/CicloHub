import {
  ACTIVIDAD_CON_DATOS,
  ACTIVIDAD_VACIA,
  FECHA_INFORME,
  TRANSPORTISTA,
  traslado,
} from '../../../test/datos/actividad';
import type { ActividadTransportista } from '../../actividad/dominio/actividad-transportista';
import { InformeTransportista } from './informe-transportista';
import type { Traslado } from '../../actividad/dominio/traslado';

function informeCon(actividad: ActividadTransportista): InformeTransportista {
  return InformeTransportista.crear({
    transportista: TRANSPORTISTA,
    actividad,
    generadoEn: FECHA_INFORME,
  });
}

function sumaPorMes(informe: InformeTransportista): number {
  return informe.trasladosPorMes.reduce((suma, m) => suma + m.total, 0);
}

/** Generador con semilla fija (LCG): si un caso falla, se puede repetir. */
function aleatorio(semilla: number): () => number {
  let estado = semilla;
  return () => {
    estado = (estado * 1103515245 + 12345) % 2 ** 31;
    return estado / 2 ** 31;
  };
}

function trasladosAleatorios(
  siguiente: () => number,
  cuantos: number,
): Traslado[] {
  const inicio = Date.UTC(2026, 0, 1);
  const unAnio = 365 * 24 * 60 * 60 * 1000;
  return Array.from({ length: cuantos }, (_v, i) =>
    traslado(
      new Date(inicio + Math.floor(siguiente() * unAnio)).toISOString(),
      `bici-${i}`,
    ),
  );
}

describe('Informe: añadir un traslado aumenta en uno el total (proporcionalidad)', () => {
  const casosDeOrigen: [string, readonly Traslado[]][] = [
    ['sin traslados', ACTIVIDAD_VACIA.traslados],
    ['con traslados', ACTIVIDAD_CON_DATOS.traslados],
    ...[1, 2, 3, 4, 5].map((semilla): [string, Traslado[]] => [
      `aleatorio con semilla ${semilla}`,
      trasladosAleatorios(aleatorio(semilla), 1 + ((semilla * 7) % 20)),
    ]),
  ];

  it.each(casosDeOrigen)('%s', (_caso, traslados) => {
    const origen = informeCon({ ...ACTIVIDAD_VACIA, traslados });
    const seguimiento = informeCon({
      ...ACTIVIDAD_VACIA,
      traslados: [...traslados, traslado('2026-06-15T10:00:00Z', 'bici-nueva')],
    });

    expect(seguimiento.totalTraslados).toBe(origen.totalTraslados + 1);
    expect(sumaPorMes(seguimiento)).toBe(sumaPorMes(origen) + 1);
  });
});

describe('Informe: el orden de los traslados no cambia el resultado (permutación)', () => {
  it.each([1, 2, 3])('semilla %i', (semilla) => {
    const traslados = trasladosAleatorios(aleatorio(semilla), 15);
    const invertidos = [...traslados].reverse();

    expect(
      informeCon({ ...ACTIVIDAD_VACIA, traslados: invertidos }).trasladosPorMes,
    ).toEqual(informeCon({ ...ACTIVIDAD_VACIA, traslados }).trasladosPorMes);
  });
});
