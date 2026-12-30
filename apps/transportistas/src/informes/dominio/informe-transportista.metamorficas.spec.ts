import {
  ACTIVIDAD_CON_DATOS,
  ACTIVIDAD_VACIA,
  FECHA_INFORME,
  TRANSPORTISTA,
  traslado,
} from '../../../test/datos/actividad';
import type { ActividadTransportista } from '../../actividad/dominio/actividad-transportista';
import {
  InformeTransportista,
  ZONA_HORARIA_INFORME,
} from './informe-transportista';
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

/** El mes se calcula en hora de Madrid, igual que el informe, no en UTC. */
function mesEnMadrid(fecha: Date): string {
  return fecha
    .toLocaleDateString('en-CA', { timeZone: ZONA_HORARIA_INFORME })
    .slice(0, 7);
}

function totalesPorMes(informe: InformeTransportista): Map<string, number> {
  return new Map(informe.trasladosPorMes.map((m) => [m.mes, m.total]));
}

describe('Informe: juntar dos actividades suma los totales de cada mes (unión)', () => {
  it.each([
    [1, 2],
    [3, 4],
    [5, 6],
  ])('semillas %i y %i', (semillaA, semillaB) => {
    const a = trasladosAleatorios(aleatorio(semillaA), 12);
    const b = trasladosAleatorios(aleatorio(semillaB), 9);
    const porMesA = totalesPorMes(
      informeCon({ ...ACTIVIDAD_VACIA, traslados: a }),
    );
    const porMesB = totalesPorMes(
      informeCon({ ...ACTIVIDAD_VACIA, traslados: b }),
    );

    const juntos = informeCon({ ...ACTIVIDAD_VACIA, traslados: [...a, ...b] });

    juntos.trasladosPorMes.forEach(({ mes, total }) => {
      expect(total).toBe((porMesA.get(mes) ?? 0) + (porMesB.get(mes) ?? 0));
    });
    expect(juntos.totalTraslados).toBe(a.length + b.length);
  });
});

describe('Informe: duplicar los traslados duplica cada mes sin añadir meses (multiplicación)', () => {
  it.each([1, 2, 3])('semilla %i', (semilla) => {
    const traslados = trasladosAleatorios(aleatorio(semilla), 10);
    const origen = informeCon({ ...ACTIVIDAD_VACIA, traslados });
    const seguimiento = informeCon({
      ...ACTIVIDAD_VACIA,
      traslados: [...traslados, ...traslados],
    });

    expect(seguimiento.trasladosPorMes).toEqual(
      origen.trasladosPorMes.map(({ mes, total }) => ({
        mes,
        total: total * 2,
      })),
    );
  });
});

describe('Informe: quitar los traslados de un mes solo cambia ese mes (exclusión)', () => {
  it.each([1, 2, 3])('semilla %i', (semilla) => {
    // Del 1 de enero al 31 de diciembre de 2026: todos los meses tienen datos.
    const traslados = trasladosAleatorios(aleatorio(semilla), 120);
    const origen = informeCon({ ...ACTIVIDAD_VACIA, traslados });
    const meses = origen.trasladosPorMes.map(({ mes }) => mes);
    const mesQuitado = meses[Math.floor(meses.length / 2)];

    const seguimiento = informeCon({
      ...ACTIVIDAD_VACIA,
      traslados: traslados.filter((t) => mesEnMadrid(t.fecha) !== mesQuitado),
    });

    seguimiento.trasladosPorMes.forEach(({ mes, total }) => {
      expect(total).toBe(
        mes === mesQuitado ? 0 : (totalesPorMes(origen).get(mes) ?? 0),
      );
    });
    // Un mes intermedio vacío sigue saliendo con 0, no desaparece.
    expect(seguimiento.trasladosPorMes.map(({ mes }) => mes)).toEqual(meses);
  });
});

describe('Informe: las estaciones y las bicis en tránsito no cambian los traslados por mes (independencia)', () => {
  it('con y sin estaciones inscritas ni bicis en tránsito', () => {
    const sinNada = informeCon({
      ...ACTIVIDAD_CON_DATOS,
      estacionesInscritas: [],
      bicisEnTransito: [],
    });

    expect(informeCon(ACTIVIDAD_CON_DATOS).trasladosPorMes).toEqual(
      sinNada.trasladosPorMes,
    );
    expect(informeCon(ACTIVIDAD_CON_DATOS).totalTraslados).toBe(
      sinNada.totalTraslados,
    );
  });
});
