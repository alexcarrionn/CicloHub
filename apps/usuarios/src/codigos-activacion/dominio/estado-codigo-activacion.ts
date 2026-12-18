/** Estados de un código de activación. */
export enum EstadoCodigoActivacion {
  /** Generado y todavía dentro de su plazo. */
  EMITIDO = 'EMITIDO',
  /** Ya se usó para dar de alta a un usuario. */
  USADO = 'USADO',
  /** Pasó su plazo sin usarse. */
  CADUCADO = 'CADUCADO',
}
