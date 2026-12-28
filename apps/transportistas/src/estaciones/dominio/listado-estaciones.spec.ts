import {
  CAMION,
  CAMPUS,
  ESTACIONES,
  MAYOR,
} from '../../../test/datos/estaciones';
import { ListadoEstaciones } from './listado-estaciones';

describe('ListadoEstaciones', () => {
  const listado = ListadoEstaciones.crear(ESTACIONES, [MAYOR.id]);

  it('separa las estaciones en las que está inscrito, sin cambiar el orden', () => {
    expect(listado.inscritas).toEqual([MAYOR]);
    expect(listado.otras).toEqual([CAMPUS, CAMION]);
  });

  describe('con una inscripción cuya estación ya no está en el catálogo', () => {
    const conBaja = ListadoEstaciones.crear(ESTACIONES, [
      MAYOR.id,
      'e-dada-de-baja',
    ]);

    it('la separa como no disponible', () => {
      expect(conBaja.inscritas).toEqual([MAYOR]);
      expect(conBaja.otras).toEqual([CAMPUS, CAMION]);
      expect(conBaja.noDisponibles).toEqual(['e-dada-de-baja']);
    });

    it.each([
      ['sale si no se busca nada', ' ', ['e-dada-de-baja']],
      ['no sale al buscar, porque no se sabe su dirección', 'mayor', []],
    ])('%s', (_caso, texto, esperadas) => {
      expect(conBaja.buscar(texto).noDisponibles).toEqual(esperadas);
    });
  });

  it('busca a la vez en las inscritas y en las demás', () => {
    const resultado = listado.buscar('plaza');

    expect(resultado.inscritas).toEqual([MAYOR]);
    expect(resultado.otras).toEqual([CAMION]);
  });

  it.each([
    ['parte del nombre', 'univers', [CAMPUS]],
    ['el nombre sin tilde y en mayúsculas', 'CAMION', [CAMION]],
    ['el código postal', '30001', [MAYOR]],
    ['el principio del código postal', '300', [CAMION, MAYOR]],
    [
      'palabras en otro orden, del nombre y del código',
      '30007 plaza',
      [CAMION],
    ],
    ['palabras de estaciones distintas', 'campus mayor', []],
    ['un texto que no está', 'avenida', []],
    ['nada', '', ESTACIONES],
    ['solo espacios', '   ', ESTACIONES],
    ['signos de expresión regular', '.*', []],
  ])('busca por %s', (_caso, texto, esperadas) => {
    const resultado = ListadoEstaciones.crear(ESTACIONES, []).buscar(texto);

    expect(resultado.otras).toEqual(esperadas);
  });
});
