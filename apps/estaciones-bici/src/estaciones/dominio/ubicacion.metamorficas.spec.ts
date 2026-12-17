import { Ubicacion } from './ubicacion';

const CASOS = 100;
const SEMILLA = 2026;

/** Números de 0 a 1 que se repiten siempre igual, para reproducir un fallo. */
function generadorConSemilla(semilla: number): () => number {
  let estado = semilla;
  return () => {
    estado = (estado * 48_271) % 2_147_483_647;
    return estado / 2_147_483_647;
  };
}

const aleatorio = generadorConSemilla(SEMILLA);

function ubicacionAleatoria(): Ubicacion {
  return Ubicacion.create({
    nombre: 'Calle Mayor',
    codigoPostal: '30001',
    latitud: aleatorio() * 180 - 90,
    longitud: aleatorio() * 360 - 180,
  }).value as Ubicacion;
}

function coordenadas({ latitud, longitud }: Ubicacion): string {
  return `(${latitud}, ${longitud})`;
}

// Casos de origen: pares de ubicaciones de cualquier punto de la Tierra
const pares = Array.from({ length: CASOS }, () => {
  const a = ubicacionAleatoria();
  const b = ubicacionAleatoria();
  return { a, b, caso: `a ${coordenadas(a)} y b ${coordenadas(b)}` };
});

// Pruebas metamórficas: no se sabe la distancia exacta de cada par (problema
// del oráculo), pero sí cómo se relacionan los resultados entre sí.
describe('Ubicacion.distanciaEnMetros (pruebas metamórficas)', () => {
  describe('RM1, simetría: d(a, b) = d(b, a)', () => {
    it.each(pares)('$caso', ({ a, b }) => {
      const origen = a.distanciaEnMetros(b);

      // Caso de seguimiento: se intercambian las dos ubicaciones
      const seguimiento = b.distanciaEnMetros(a);

      expect(seguimiento).toBeCloseTo(origen, 6);
    });
  });

  describe('RM2, identidad: d(a, a) = 0', () => {
    it.each(pares)('$caso', ({ a, b }) => {
      const origen = a.distanciaEnMetros(b);

      // Caso de seguimiento: se sustituye b por a
      const seguimiento = a.distanciaEnMetros(a);

      expect(origen).toBeGreaterThan(0);
      expect(seguimiento).toBe(0);
    });
  });
});
