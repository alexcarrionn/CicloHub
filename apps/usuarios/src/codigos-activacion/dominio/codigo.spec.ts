import { ALFABETO_CODIGO, Codigo, LONGITUD_CODIGO } from './codigo';
import { CodigoActivacionMalFormadoError } from './errores/codigo-activacion-mal-formado.error';

// Caja negra: particiones de equivalencia y valores límite de la longitud.
describe('Codigo', () => {
  it('acepta 8 caracteres del alfabeto permitido', () => {
    const resultado = Codigo.create('K7MX2QPA');

    expect(resultado.isRight()).toBe(true);
    expect((resultado.value as Codigo).valor).toBe('K7MX2QPA');
  });

  it.each([
    ['7 caracteres (uno menos del límite)', 'K7MX2QP'],
    ['9 caracteres (uno más del límite)', 'K7MX2QPAB'],
    ['vacío', ''],
    ['minúsculas', 'k7mx2qpa'],
    ['el cero', 'K7MX2QP0'],
    ['la letra O', 'K7MX2QPO'],
    ['el uno', 'K7MX2QP1'],
    ['la letra I', 'K7MX2QPI'],
    ['un símbolo', 'K7MX2QP-'],
  ])('rechaza un código con %s', (_caso, valor) => {
    const resultado = Codigo.create(valor);

    expect(resultado.isLeft()).toBe(true);
    expect(resultado.value).toBeInstanceOf(CodigoActivacionMalFormadoError);
  });

  it('el alfabeto no tiene caracteres que se confundan', () => {
    expect(ALFABETO_CODIGO).not.toMatch(/[01OI]/);
    expect(LONGITUD_CODIGO).toBe(8);
  });

  it('dos códigos con el mismo texto son iguales', () => {
    const a = Codigo.create('K7MX2QPA').value as Codigo;
    const b = Codigo.create('K7MX2QPA').value as Codigo;

    expect(a.equals(b)).toBe(true);
  });
});
