import { CodigoActivacionCaducadoError } from './codigo-activacion-caducado.error';
import { CodigoActivacionMalFormadoError } from './codigo-activacion-mal-formado.error';
import { CodigoActivacionNoEncontradoError } from './codigo-activacion-no-encontrado.error';
import { CodigoActivacionNoGeneradoError } from './codigo-activacion-no-generado.error';
import { CodigoActivacionYaUsadoError } from './codigo-activacion-ya-usado.error';

/**
 * El texto de cada error llega al cliente en el campo `mensaje` de la
 * respuesta, así que forma parte del contrato. Estas pruebas matan los
 * mutantes `StringLiteral` y `BlockStatement` que Stryker dejaba vivos en los
 * errores (E3-202): ninguna prueba unitaria comprobaba los mensajes.
 */
describe('Errores de los códigos de activación', () => {
  it.each([
    [
      'caducado',
      CodigoActivacionCaducadoError.create(),
      'El código de activación ha caducado',
    ],
    [
      'no encontrado',
      CodigoActivacionNoEncontradoError.create(),
      'No existe el código de activación',
    ],
    [
      'no generado',
      CodigoActivacionNoGeneradoError.create(),
      'No se ha podido generar un código de activación único',
    ],
    [
      'ya usado',
      CodigoActivacionYaUsadoError.create(),
      'El código de activación ya se ha usado',
    ],
    [
      'mal formado',
      CodigoActivacionMalFormadoError.create('AB-12'),
      'El código de activación "AB-12" no tiene un formato válido',
    ],
  ])('el error de código %s tiene su mensaje', (_caso, error, mensaje) => {
    expect(error.errorMessage).toBe(mensaje);
  });
});
