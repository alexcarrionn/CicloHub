import { Either } from '@app/shared';
import { EstadoBicicletaAlquilable } from '../dominio/estado-bicicleta-alquilable';
import { BicicletaProyeccionNoEncontradaError } from '../dominio/errores/bicicleta-proyeccion-no-encontrada.error';
import { LimitesUso } from '../dominio/limites-uso';

export interface EventoBicicletaDadaDeAlta {
  idEvento: string;
  tipo: string;
  bicicletaId: string;
  gestorId: string;
}

export interface EventoEstadoBicicletaCambiado {
  idEvento: string;
  tipo: string;
  bicicletaId: string;
  gestorId: string;
  estadoNuevo: EstadoBicicletaAlquilable;
}

export interface EventoGestorAutorizado {
  idEvento: string;
  tipo: string;
  gestorId: string;
}

export interface EventoLimitesGestorCambiados {
  idEvento: string;
  tipo: string;
  gestorId: string;
  limites: LimitesUso;
}

export type ResultadoProyeccion = 'PROCESADO' | 'REPETIDO';

/** Puerto de aplicación para mantener las copias locales desde eventos. */
export abstract class ServicioProyeccionesAlquileres {
  abstract registrarBicicletaDadaDeAlta(
    evento: EventoBicicletaDadaDeAlta,
  ): Promise<ResultadoProyeccion>;

  abstract cambiarEstadoBicicleta(
    evento: EventoEstadoBicicletaCambiado,
  ): Promise<Either<BicicletaProyeccionNoEncontradaError, ResultadoProyeccion>>;

  abstract registrarGestorAutorizado(
    evento: EventoGestorAutorizado,
  ): Promise<ResultadoProyeccion>;

  abstract cambiarLimitesGestor(
    evento: EventoLimitesGestorCambiados,
  ): Promise<ResultadoProyeccion>;
}
