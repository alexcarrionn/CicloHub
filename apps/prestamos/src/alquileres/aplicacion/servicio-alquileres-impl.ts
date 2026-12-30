import { Injectable } from '@nestjs/common';
import { Either, left, right } from '@app/shared';
import { Alquiler } from '../dominio/alquiler';
import { AlquilerActivoError } from '../dominio/errores/alquiler-activo.error';
import { BicicletaNoDisponibleError } from '../dominio/errores/bicicleta-no-disponible.error';
import { BicicletaNoEncontradaError } from '../dominio/errores/bicicleta-no-encontrada.error';
import { LimiteUsoDiarioSuperadoError } from '../dominio/errores/limite-uso-diario-superado.error';
import { LimiteUsoSemanalSuperadoError } from '../dominio/errores/limite-uso-semanal-superado.error';
import { LimitesUso } from '../dominio/limites-uso';
import { PeriodoUsoMadrid } from '../dominio/periodo-uso';
import { UsoAlquileres } from '../dominio/uso-alquileres';
import {
  ErrorAlquilar,
  ServicioAlquileres,
  SolicitudAlquiler,
} from './servicio-alquileres';
import { Reloj } from './reloj';
import { TransaccionAlquileres } from './transaccion-alquileres';

@Injectable()
export class ServicioAlquileresImpl extends ServicioAlquileres {
  constructor(
    private readonly transaccion: TransaccionAlquileres,
    private readonly reloj: Reloj,
  ) {
    super();
  }

  alquilar(
    solicitud: SolicitudAlquiler,
  ): Promise<Either<ErrorAlquilar, Alquiler>> {
    return this.transaccion.ejecutar(
      async ({ alquileres, bicicletas, limitesUso, outbox }) => {
        if (
          await alquileres.tieneActivo(solicitud.usuarioId, solicitud.gestorId)
        ) {
          return left(AlquilerActivoError.create());
        }

        const bicicleta = await bicicletas.findByIdDeGestorParaModificar(
          solicitud.bicicletaId,
          solicitud.gestorId,
        );
        if (bicicleta === null) {
          return left(BicicletaNoEncontradaError.create());
        }
        if (!bicicleta.estaDisponible()) {
          return left(BicicletaNoDisponibleError.create());
        }

        const ahora = this.reloj.ahora();
        const limites =
          (await limitesUso.findByGestor(solicitud.gestorId)) ??
          LimitesUso.sinLimite();
        const periodoSemanal = PeriodoUsoMadrid.semanal(ahora);
        const alquileresFinalizados =
          await alquileres.findFinalizadosDeUsuarioEnPeriodo({
            gestorId: solicitud.gestorId,
            usuarioId: solicitud.usuarioId,
            desde: periodoSemanal.desde,
            hasta: periodoSemanal.hasta,
          });

        if (
          UsoAlquileres.haAlcanzadoLimite(
            alquileresFinalizados,
            PeriodoUsoMadrid.diario(ahora),
            limites.limiteDiarioMinutos,
          )
        ) {
          return left(LimiteUsoDiarioSuperadoError.create());
        }
        if (
          UsoAlquileres.haAlcanzadoLimite(
            alquileresFinalizados,
            periodoSemanal,
            limites.limiteSemanalMinutos,
          )
        ) {
          return left(LimiteUsoSemanalSuperadoError.create());
        }

        const resultado = Alquiler.iniciar({
          bicicletaId: solicitud.bicicletaId,
          usuarioId: solicitud.usuarioId,
          gestorId: solicitud.gestorId,
          inicio: ahora,
        });
        if (resultado.isLeft()) {
          return left(resultado.value);
        }

        const guardado = await alquileres.guardar(resultado.value);
        if (guardado.isLeft()) {
          return left(guardado.value);
        }
        await outbox.guardarEventos(resultado.value.pullDomainEvents());
        return right(resultado.value);
      },
    );
  }
}
