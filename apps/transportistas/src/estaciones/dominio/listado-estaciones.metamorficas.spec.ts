import type { Estacion } from './estacion';
import { ListadoEstaciones } from './listado-estaciones';

const CASOS = 25;
const SEMILLA = 2026;
const VIAS = ['Calle', 'Plaza', 'Avenida', 'Paseo'];
const NOMBRES = ['Mayor', 'del Camión', 'del Río', 'Alfonso X', 'de la Peña'];

/** Números de 0 a 1 que se repiten siempre igual, para reproducir un fallo. */
function generadorConSemilla(semilla: number): () => number {
  let estado = semilla;
  return () => {
    estado = (estado * 48_271) % 2_147_483_647;
    return estado / 2_147_483_647;
  };
}

const aleatorio = generadorConSemilla(SEMILLA);
const entero = (maximo: number) => Math.floor(aleatorio() * maximo);
const elegir = <T>(valores: readonly T[]): T => valores[entero(valores.length)];

function estacionAleatoria(numero: number): Estacion {
  return {
    id: `e-${numero}`,
    nombre: `${elegir(VIAS)} ${elegir(NOMBRES)}, ${1 + entero(30)}`,
    codigoPostal: `300${10 + entero(10)}`,
    capacidad: 1 + entero(20),
    estado: 'ACTIVA',
    tieneHuecosLibres: true,
    tieneBicisDisponibles: false,
  };
}

/** Una palabra que está seguro en alguna estación, para que haya resultados. */
function palabraDe({ nombre, codigoPostal }: Estacion): string {
  return elegir([...nombre.split(' '), codigoPostal]);
}

const sinTildes = (texto: string) =>
  texto.normalize('NFD').replace(/\p{Diacritic}/gu, '');

const todas = ({ inscritas, otras }: ListadoEstaciones) => [
  ...inscritas,
  ...otras,
];
const idsDe = (estaciones: readonly Estacion[]) =>
  estaciones.map(({ id }) => id).sort();

// Casos de origen: catálogos, inscripciones y búsquedas al azar.
const casos = Array.from({ length: CASOS }, (_valor, numero) => {
  const catalogo = Array.from({ length: 5 + entero(30) }, (_v, i) =>
    estacionAleatoria(i),
  );
  const inscritas = catalogo
    .filter(() => aleatorio() < 0.4)
    .map(({ id }) => id);
  return {
    caso: `caso ${numero + 1}`,
    catalogo,
    listado: ListadoEstaciones.crear(catalogo, inscritas),
    inscritas,
    texto: palabraDe(elegir(catalogo)),
    otraPalabra: palabraDe(elegir(catalogo)),
  };
});

// Pruebas metamórficas: no se sabe qué estaciones debe dar cada búsqueda
// (problema del oráculo), pero sí cómo se relacionan dos resultados.
describe('Buscador de estaciones (pruebas metamórficas)', () => {
  describe('RM1, subconjunto: añadir una palabra solo puede quitar resultados', () => {
    it.each(casos)('$caso', ({ listado, texto, otraPalabra }) => {
      const origen = todas(listado.buscar(texto));

      const seguimiento = todas(listado.buscar(`${texto} ${otraPalabra}`));

      expect(origen).not.toHaveLength(0);
      expect(idsDe(origen)).toEqual(expect.arrayContaining(idsDe(seguimiento)));
    });
  });

  describe('RM2, igualdad: mayúsculas, tildes, espacios y orden no cambian el resultado', () => {
    it.each(casos)('$caso', ({ listado, texto, otraPalabra }) => {
      const origen = listado.buscar(`${texto} ${otraPalabra}`);

      const seguimiento = listado.buscar(
        `  ${sinTildes(otraPalabra).toUpperCase()}   ${texto.toLowerCase()} `,
      );

      expect(seguimiento).toEqual(origen);
    });
  });

  describe('RM3, completitud y disyunción: inscritas y otras reparten la búsqueda sin repetir', () => {
    it.each(casos)('$caso', ({ catalogo, listado, texto }) => {
      // Sin inscripciones, todos los resultados salen en «otras».
      const origen = ListadoEstaciones.crear(catalogo, []).buscar(texto).otras;

      const seguimiento = listado.buscar(texto);

      expect(idsDe(todas(seguimiento))).toEqual(idsDe(origen));
    });
  });

  describe('RM4, permutación: el orden del catálogo no cambia qué se encuentra', () => {
    it.each(casos)('$caso', ({ catalogo, listado, inscritas, texto }) => {
      const origen = listado.buscar(texto);

      const seguimiento = ListadoEstaciones.crear(
        [...catalogo].reverse(),
        inscritas,
      ).buscar(texto);

      expect(idsDe(seguimiento.inscritas)).toEqual(idsDe(origen.inscritas));
      expect(idsDe(seguimiento.otras)).toEqual(idsDe(origen.otras));
    });
  });
});
