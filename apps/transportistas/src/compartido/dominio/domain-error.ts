/**
 * Error de negocio que una operación del dominio o de la aplicación devuelve
 * en el lado izquierdo de un `Either`, en lugar de lanzarlo.
 *
 * Cada error es una clase con constructor privado y `static create(...)`,
 * con un nombre que dice qué regla se ha incumplido
 * (`BicicletaNoDisponibleError`, `CodigoActivacionInvalidoError`). El
 * controlador decide con qué código HTTP responde según el tipo de error.
 */
export interface DomainError {
  readonly errorMessage: string;
}
