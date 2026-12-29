import { Injectable } from '@nestjs/common';
import { Either, left, right } from '@app/shared';
import { AnclajeNoDisponibleError } from '../../estaciones/dominio/errores/anclaje-no-disponible.error';
import { EstacionNoEncontradaError } from '../../estaciones/dominio/errores/estacion-no-encontrada.error';
import { EstacionLlenaEvent } from '../../estaciones/dominio/eventos/estacion-llena.event';
import { Bicicleta } from '../dominio/bicicleta';
import { BicicletaNoAlquiladaError } from '../dominio/errores/bicicleta-no-alquilada.error';
import { BicicletaNoEncontradaError } from '../dominio/errores/bicicleta-no-encontrada.error';
import { Devolucion } from '../dominio/devolucion';
import { DevolucionAnuladaError } from '../dominio/errores/devolucion-anulada.error';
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
import { RepositoriosTransaccion, Transaccion } from './transaccion';

@Injectable()
export class ServicioDevolucionesImpl extends ServicioDevoluciones {
  constructor(
    private readonly transaccion: Transaccion,
    private readonly reloj: Reloj,
  ) {
    super();
  }

  ocuparAnclaje({
    intentoId,
    gestorId,
    usuarioId,
    bicicletaId,
    estacionId,
    averiada,
  }: SolicitudOcupacion): Promise<Either<ErrorOcupacion, Bicicleta>> {
    return this.transaccion.ejecutar(
      async ({ bicicletas, estaciones, historial, outbox, devoluciones }) => {
        // Bloquear la bici primero ordena esta petición y la compensación de
        // su mismo intento: nunca se ejecutan a la vez.
        const bicicleta = await bicicletas.findByIdDeGestorParaModificar(
          bicicletaId,
          gestorId,
        );
        if (bicicleta === null) {
          return left(BicicletaNoEncontradaError.create());
        }
        const intento = await devoluciones.findByIdDeGestor(
          intentoId,
          gestorId,
        );
        if (intento !== null && !intento.estaAplicada()) {
          return left(DevolucionAnuladaError.create());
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
        // Inalcanzable hoy: ya se ha comprobado que la bici está alquilada.
        // Stryker disable next-line ConditionalExpression,BlockStatement: mutante equivalente, ver comentario
        if (devolucion.isLeft()) {
          return left(devolucion.value);
        }

        const paso = PasoPorEstacion.registrar({
          bicicletaId,
          gestorId,
          estacionId,
          llegadaEn: ahora,
        });
        await bicicletas.save(bicicleta);
        await estaciones.save(estacion);
        await historial.save(paso);
        await devoluciones.save(
          Devolucion.aplicada(
            intentoId,
            { bicicletaId, gestorId, estacionId },
            paso.id.value,
          ),
        );
        await outbox.guardarEventos(bicicleta.pullDomainEvents());
        // Ha ocupado el último hueco: se avisa antes de que alguien no pueda devolver.
        if (estacion.estaLlena()) {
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
        return right(bicicleta);
      },
    );
  }

  liberarAnclaje(
    evento: LiberarAnclajeRecibido,
  ): Promise<Either<ErrorLiberarAnclaje, ResultadoLiberarAnclaje>> {
    return this.transaccion.ejecutar(async (repositorios) => {
      const { bicicletas, eventosProcesados } = repositorios;
      if (await eventosProcesados.yaProcesado(evento.idEvento)) {
        return right('REPETIDO');
      }
      const bicicleta = await bicicletas.findByIdDeGestorParaModificar(
        evento.bicicletaId,
        evento.gestorId,
      );
      // Otra entrega del mismo evento puede haber esperado el bloqueo.
      if (
        (await eventosProcesados.yaProcesado(evento.idEvento)) ||
        !(await eventosProcesados.registrar(evento))
      ) {
        return right('REPETIDO');
      }
      if (bicicleta === null) {
        return right('SIN_EFECTO');
      }
      return this.deshacerIntento(repositorios, evento, bicicleta);
    });
  }

  /**
   * Solo se deshace lo que hizo este intento. Si no llegó a anclar la bici, se
   * guarda anulado: así, si su petición llega tarde, se rechaza.
   */
  private async deshacerIntento(
    {
      bicicletas,
      estaciones,
      historial,
      outbox,
      devoluciones,
    }: RepositoriosTransaccion,
    evento: LiberarAnclajeRecibido,
    bicicleta: Bicicleta,
  ): Promise<Either<ErrorLiberarAnclaje, ResultadoLiberarAnclaje>> {
    const intento = await devoluciones.findByIdDeGestor(
      evento.intentoId,
      evento.gestorId,
    );
    if (intento === null) {
      await devoluciones.save(
        Devolucion.anuladaSinAplicar(evento.intentoId, {
          bicicletaId: evento.bicicletaId,
          gestorId: evento.gestorId,
          estacionId: evento.estacionId,
        }),
      );
      return right('SIN_EFECTO');
    }
    if (!intento.estaAplicada()) {
      return right('SIN_EFECTO');
    }

    const estacion = await estaciones.findByIdDeGestorParaModificar(
      intento.estacionId,
      evento.gestorId,
    );
    if (estacion === null) {
      return left(EstacionNoEncontradaError.create());
    }
    intento.anular();
    await devoluciones.save(intento);
    // Si la bici ya no está en ese anclaje (la han movido después), no hay
    // nada que soltar.
    if (estacion.liberarBicicleta(intento.bicicletaId).isLeft()) {
      return right('SIN_EFECTO');
    }
    bicicleta.deshacerDevolucion(evento.ocurridoEn);
    await bicicletas.save(bicicleta);
    await estaciones.save(estacion);
    // Un intento APLICADO siempre tiene paso; el null es de los anulados.
    // Stryker disable next-line ConditionalExpression: mutante equivalente, ver comentario
    if (intento.pasoId !== null) {
      await historial.remove(intento.pasoId);
    }
    await outbox.guardarEventos(bicicleta.pullDomainEvents());
    return right('APLICADO');
  }
}
