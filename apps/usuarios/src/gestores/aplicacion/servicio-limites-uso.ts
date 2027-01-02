import { Either } from '@app/shared';
import { LimitesUso } from '../dominio/limites-uso';
import { GestorNoEncontradoError } from '../dominio/errores/gestor-no-encontrado.error';
import { LimitesUsoNoValidosError } from '../dominio/errores/limites-uso-no-validos.error';

export interface CambiosLimitesUso {
  limiteDiarioMinutos?: number | null;
  limiteSemanalMinutos?: number | null;
}

export type ErrorConsultaLimites = GestorNoEncontradoError;
export type ErrorCambioLimites =
  GestorNoEncontradoError | LimitesUsoNoValidosError;

export abstract class ServicioLimitesUso {
  abstract consultar(
    gestorId: string,
  ): Promise<Either<ErrorConsultaLimites, LimitesUso>>;
  abstract cambiar(
    gestorId: string,
    cambios: CambiosLimitesUso,
  ): Promise<Either<ErrorCambioLimites, LimitesUso>>;
}
