import { Codigo } from './codigo';

/**
 * Puerto que genera el texto de un código al azar. Es un puerto para poder
 * fijar el resultado en las pruebas; la implementación usa `node:crypto`.
 */
export abstract class GeneradorCodigo {
  abstract generar(): Codigo;
}
