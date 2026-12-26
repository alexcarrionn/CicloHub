import { Injectable } from '@nestjs/common';
import { Either, left, right } from '@app/shared';
import { BicicletaNoAncladaError } from '../../estaciones/dominio/errores/bicicleta-no-anclada.error';
import { BicicletaNoEncontradaError } from '../dominio/errores/bicicleta-no-encontrada.error';
import { Transaccion } from './transaccion';
import {
  BicicletaAlquiladaRecibida,
  ErrorAplicarAlquiler,
  ResultadoAplicarAlquiler,
  ServicioBicicletaAlquilada,
} from './servicio-bicicleta-alquilada';

@Injectable()
export class ServicioBicicletaAlquiladaImpl extends ServicioBicicletaAlquilada {
  constructor(private readonly transaccion: Transaccion) {
    super();
  }

  aplicar(
    evento: BicicletaAlquiladaRecibida,
  ): Promise<Either<ErrorAplicarAlquiler, ResultadoAplicarAlquiler>> {
    return this.transaccion.ejecutar(
      async ({ bicicletas, estaciones, outbox, eventosProcesados }) => {
        if (await eventosProcesados.yaProcesado(evento.idEvento)) {
          return right('REPETIDO');
        }

        const bicicleta = await bicicletas.findByIdDeGestorParaModificar(
          evento.bicicletaId,
          evento.gestorId,
        );
        if (bicicleta === null) {
          return left(BicicletaNoEncontradaError.create());
        }
        // Otra entrega del mismo idEvento puede haber esperado el bloqueo de
        // la bici mientras la primera confirmaba su transacción.
        if (await eventosProcesados.yaProcesado(evento.idEvento)) {
          return right('REPETIDO');
        }

        const estacion = await estaciones.findByBicicletaParaModificar(
          evento.bicicletaId,
          evento.gestorId,
        );
        if (estacion === null) {
          return left(BicicletaNoAncladaError.create());
        }

        const alquilada = bicicleta.alquilar(evento.ocurridoEn);
        if (alquilada.isLeft()) {
          return left(alquilada.value);
        }
        const liberada = estacion.liberarBicicleta(evento.bicicletaId);
        if (liberada.isLeft()) {
          return left(liberada.value);
        }

        const registrada = await eventosProcesados.registrar(evento);
        if (!registrada) {
          return right('REPETIDO');
        }

        await bicicletas.save(bicicleta);
        await estaciones.save(estacion);
        await outbox.guardarEventos(bicicleta.pullDomainEvents());
        return right('APLICADO');
      },
    );
  }
}
