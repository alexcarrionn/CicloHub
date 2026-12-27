/**
 * Los datos del transportista no se han podido leer (json-server caído o con
 * una respuesta inesperada). Es un fallo de infraestructura, no de negocio:
 * por eso es una excepción y no un `Either`.
 */
export class ActividadNoDisponibleError extends Error {
  constructor(causa?: unknown) {
    super('No se ha podido leer la actividad del transportista', {
      cause: causa,
    });
    this.name = 'ActividadNoDisponibleError';
  }
}
