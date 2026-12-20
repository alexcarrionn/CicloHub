/** Estados de una solicitud de alta. Solo el admin la saca de `PENDIENTE`. */
export enum EstadoSolicitud {
  PENDIENTE = 'PENDIENTE',
  AUTORIZADA = 'AUTORIZADA',
  RECHAZADA = 'RECHAZADA',
}
