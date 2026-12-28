/**
 * La API de CicloHub ha rechazado la petición (4xx). `codigo` es el de su
 * respuesta, por ejemplo `BICICLETA_NO_DISPONIBLE`, para que cada adaptador lo
 * traduzca a su error de dominio.
 */
export class ErrorCiclohub extends Error {
  constructor(
    readonly estado: number,
    readonly codigo: string | null,
  ) {
    super(`CicloHub responde ${estado} ${codigo ?? ''}`.trim());
    this.name = 'ErrorCiclohub';
  }
}
