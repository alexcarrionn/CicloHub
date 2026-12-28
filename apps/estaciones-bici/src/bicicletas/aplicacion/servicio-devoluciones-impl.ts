import { Injectable } from '@nestjs/common';
import { Either, left, right } from '@app/shared';
import { AnclajeNoDisponibleError } from '../../estaciones/dominio/errores/anclaje-no-disponible.error';
import { EstacionNoEncontradaError } from '../../estaciones/dominio/errores/estacion-no-encontrada.error';
import { EstacionLlenaEvent } from '../../estaciones/dominio/eventos/estacion-llena.event';
import { Bicicleta } from '../dominio/bicicleta';
import { BicicletaNoAlquiladaError } from '../dominio/errores/bicicleta-no-alquilada.error';
import { BicicletaNoEncontradaError } from '../dominio/errores/bicicleta-no-encontrada.error';
import { PasoPorEstacion } from '../dominio/paso-por-estacion';
import { Reloj } from './reloj';
import {
  ErrorLiberarAnclaje,
  ErrorOcupacion,
  LiberarAnclajeRecibido,
  ResultadoLiberarAnclaje,
  ServicioDevoluciones,
  SolicitudOcupacion,
} from './servicio-devoluciones';
import { Transaccion } from './transaccion';

@Injectable()
export class ServicioDevolucionesImpl extends ServicioDevoluciones {
  constructor(
    private readonly transaccion: Transaccion,
    private readonly reloj: Reloj,
  ) {
    super();
  }

  ocuparAnclaje({
    gestorId,
    usuarioId,
    bicicletaId,
    estacionId,
    averiada,
  }: SolicitudOcupacion): Promise<Either<ErrorOcupacion, Bicicleta>> {
    return this.transaccion.ejecutar(
      async ({ bicicletas, estaciones, historial, outbox }) => {
        const bicicleta = await bicicletas.findByIdDeGestorParaModificar(
          bicicletaId,
          gestorId,
        );
        if (bicicleta === null) {
          return left(BicicletaNoEncontradaError.create());
        }
        if (!bicicleta.estaAlquilada()) {
          return left(BicicletaNoAlquiladaError.create());
        }
        const estacion = await estaciones.findByIdDeGestorParaModificar(
          estacionId,
          gestorId,
        );
        if (estacion === null) {
          return left(EstacionNoEncontradaError.create());
        }

        const ahora = this.reloj.ahora();
        const anclaje = estacion.anclarBicicleta(bicicletaId);
        if (anclaje.isLeft()) {
          // Llena: la bici sigue alquilada, pero el gestor tiene que saberlo.
          // El aviso se guarda aunque la respuesta sea un error.
          if (anclaje.value instanceof AnclajeNoDisponibleError) {
            await outbox.guardarEventos([
              new EstacionLlenaEvent(
                estacionId,
                gestorId,
                bicicletaId,
                usuarioId,
                ahora,
              ),
            ]);
          }
          return left(anclaje.value);
        }
        const devolucion = bicicleta.devolver(ahora, averiada);
        if (devolucion.isLeft()) {
          return left(devolucion.value);
        }

        await bicicletas.save(bicicleta);
        await estaciones.save(estacion);
        await historial.save(
          PasoPorEstacion.registrar({
            bicicletaId,
            gestorId,
            estacionId,
            llegadaEn: ahora,
          }),
        );
        await outbox.guardarEventos(bicicleta.pullDomainEvents());
        return right(bicicleta);
      },
    );
  }

  liberarAnclaje(
    evento: LiberarAnclajeRecibido,
  ): Promise<Either<ErrorLiberarAnclaje, ResultadoLiberarAnclaje>> {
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
        // Otra entrega del mismo evento puede haber esperado el bloqueo.
        if (await eventosProcesados.yaProcesado(evento.idEvento)) {
          return right('REPETIDO');
        }
        const estacion = await estaciones.findByIdDeGestorParaModificar(
          evento.estacionId,
          evento.gestorId,
        );
        if (estacion === null) {
          return left(EstacionNoEncontradaError.create());
        }
        const registrada = await eventosProcesados.registrar(evento);
        if (!registrada) {
          return right('REPETIDO');
        }
        // prestamos también la manda cuando no sabe si la devolución llegó a
        // aplicarse (tiempo de espera agotado). Si la bici no está anclada
        // aquí, no hay nada que deshacer.
        const liberada = estacion.liberarBicicleta(evento.bicicletaId);
        if (liberada.isLeft()) {
          return right('SIN_EFECTO');
        }
        bicicleta.deshacerDevolucion(evento.ocurridoEn);

        await bicicletas.save(bicicleta);
        await estaciones.save(estacion);
        await outbox.guardarEventos(bicicleta.pullDomainEvents());
        return right('APLICADO');
      },
    );
  }
}
