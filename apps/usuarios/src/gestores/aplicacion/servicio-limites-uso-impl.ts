import { Injectable } from '@nestjs/common';
import { Either, left, right } from '@app/shared';
import { Reloj } from '../../codigos-activacion/dominio/reloj';
import { LimitesUso } from '../dominio/limites-uso';
import { GestorNoEncontradoError } from '../dominio/errores/gestor-no-encontrado.error';
import { LimitesUsoNoValidosError } from '../dominio/errores/limites-uso-no-validos.error';
import { RepositorioGestores } from '../dominio/repositorio-gestores';
import { Transaccion } from './transaccion';
import {
  ServicioLimitesUso,
  CambiosLimitesUso,
  ErrorConsultaLimites,
  ErrorCambioLimites,
} from './servicio-limites-uso';

@Injectable()
export class ServicioLimitesUsoImpl extends ServicioLimitesUso {
  constructor(
    private readonly gestores: RepositorioGestores,
    private readonly transaccion: Transaccion,
    private readonly reloj: Reloj,
  ) {
    super();
  }

  async consultar(
    gestorId: string,
  ): Promise<Either<ErrorConsultaLimites, LimitesUso>> {
    const gestor = await this.gestores.findById(gestorId);
    if (!gestor) {
      return left(GestorNoEncontradoError.create());
    }
    return right(gestor.limitesUso);
  }

  async cambiar(
    gestorId: string,
    cambios: CambiosLimitesUso,
  ): Promise<Either<ErrorCambioLimites, LimitesUso>> {
    if (
      cambios.limiteDiarioMinutos === undefined &&
      cambios.limiteSemanalMinutos === undefined
    ) {
      return left(LimitesUsoNoValidosError.create());
    }

    return this.transaccion.ejecutar(
      async ({ gestores: repoGestores, outbox }) => {
        const gestor = await repoGestores.findByIdParaActualizar(gestorId);
        if (!gestor) {
          return left(GestorNoEncontradoError.create());
        }

        const cambioOrError = gestor.cambiarLimitesUso(
          cambios,
          this.reloj.ahora(),
        );
        if (cambioOrError.isLeft()) {
          return left(cambioOrError.value);
        }

        const eventos = gestor.pullDomainEvents();
        if (eventos.length > 0) {
          await repoGestores.save(gestor);
          await outbox.guardarEventos(eventos);
        }

        return right(gestor.limitesUso);
      },
    );
  }
}
