import { DATOS_VALIDOS } from '../../../test/datos-personales-de-prueba';
import { DatosPersonales } from './datos-personales';
import { DatoPersonalNoValidoError } from './errores/dato-personal-no-valido.error';

describe('DatosPersonales', () => {
  // Caja negra: particiones válidas. El teléfono es un + y de 10 a 12 cifras
  // (prefijo de 1 a 3 y número de 9) y la fecha, de 1900-01-01 en adelante:
  // se prueban los extremos.
  it.each([
    ['todos los datos correctos', {}],
    ['un nombre con apóstrofe', { nombre: "N'Golo" }],
    ['un teléfono con prefijo de 1 cifra', { telefono: '+1600000000' }],
    ['un teléfono con prefijo de 2 cifras', { telefono: '+34600000000' }],
    ['un teléfono con prefijo de 3 cifras', { telefono: '+351600000000' }],
    ['la fecha mínima', { fechaNacimiento: '1900-01-01' }],
    ['un 29 de febrero de año bisiesto', { fechaNacimiento: '2000-02-29' }],
  ])('acepta %s', (_caso, cambios) => {
    const datos = { ...DATOS_VALIDOS, ...cambios };

    const resultado = DatosPersonales.create(datos);

    expect(resultado.isRight()).toBe(true);
    expect(resultado.value).toMatchObject(datos);
  });

  // Caja negra: particiones no válidas y valores justo fuera del límite.
  it.each([
    ['nombre', 'vacío', ''],
    ['nombre', 'con solo espacios', '   '],
    ['apellidos', 'vacío', ''],
    ['apellidos', 'con solo espacios', '   '],
    ['telefono', 'vacío', ''],
    ['telefono', 'sin prefijo', '600000000'],
    ['telefono', 'con solo el +', '+'],
    ['telefono', 'con + y 9 cifras', `+${'6'.repeat(9)}`],
    ['telefono', 'con + y 13 cifras', `+${'6'.repeat(13)}`],
    ['telefono', 'con el + en medio', '34+600000000'],
    ['telefono', 'con letras', '+3460000000a'],
    ['fechaNacimiento', 'vacío', ''],
    ['fechaNacimiento', 'con otro formato', '29/02/2000'],
    ['fechaNacimiento', 'con hora', '2000-02-29T10:00:00Z'],
    ['fechaNacimiento', 'con un mes que no existe', '2000-13-01'],
    ['fechaNacimiento', 'con un día que no existe', '2001-02-29'],
    ['fechaNacimiento', 'un día antes de la fecha mínima', '1899-12-31'],
    ['fechaNacimiento', 'del año 0', '0000-01-01'],
  ])('rechaza el campo %s %s', (campo, _caso, valor) => {
    const resultado = DatosPersonales.create({
      ...DATOS_VALIDOS,
      [campo]: valor,
    });

    expect(resultado.isLeft()).toBe(true);
    expect(resultado.value).toBeInstanceOf(DatoPersonalNoValidoError);
    expect(resultado.value).toMatchObject({ campo });
  });

  it('quita los espacios sobrantes', () => {
    const resultado = DatosPersonales.create({
      ...DATOS_VALIDOS,
      nombre: ' Ana ',
      apellidos: ' García López ',
      telefono: '+34 600 000 000',
    });

    expect(resultado.value).toMatchObject(DATOS_VALIDOS);
  });
});
