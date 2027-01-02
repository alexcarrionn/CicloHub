import { Injectable } from '@nestjs/common';
import { Either, left, right } from '@app/shared';
import { BicicletaNoAncladaError } from '../../estaciones/dominio/errores/bicicleta-no-anclada.error';
import { EstacionNoEncontradaError } from '../../estaciones/dominio/errores/estacion-no-encontrada.error';
import { LimitesGestor } from '../../planes/aplicacion/limites-gestor';
import { Bicicleta } from '../dominio/bicicleta';
import { BicicletaNoEncontradaError } from '../dominio/errores/bicicleta-no-encontrada.error';
import { PasoPorEstacion } from '../dominio/paso-por-estacion';
import { Reloj } from './reloj';
import {
  ErrorAltaBicicleta,
  ErrorBajaBicicleta,
  ErrorReparacionBicicleta,
  ServicioBicicletas,
  SolicitudAltaBicicleta,
  SolicitudBajaBicicleta,
  SolicitudReparacionBicicleta,
} from './servicio-bicicletas';
import { RepositoriosTransaccion, Transaccion } from './transaccion';

@Injectable()
export class ServicioBicicletasImpl extends ServicioBicicletas {
  constructor(
    private readonly transaccion: Transaccion,
    private readonly limitesGestor: LimitesGestor,
    private readonly reloj: Reloj,
  ) {
    super();
  }

  async darDeAlta(
    solicitud: SolicitudAltaBicicleta,
  ): Promise<Either<ErrorAltaBicicleta, Bicicleta>> {
    const maxBicicletas = await this.limitesGestor.maxBicicletas(
      solicitud.gestorId,
    );
    // La bici y la estación se guardan juntas, o no se guarda ninguna
    return this.transaccion.ejecutar((repositorios) =>
      ServicioBicicletasImpl.anclarNueva(
        solicitud,
        maxBicicletas,
        repositorios,
      ),
    );
  }

  darDeBaja({
    gestorId,
    bicicletaId,
    motivo,
  }: SolicitudBajaBicicleta): Promise<Either<ErrorBajaBicicleta, Bicicleta>> {
    // La bici, su anclaje y los eventos se guardan juntos, o no se guarda nada
    return this.transaccion.ejecutar(
      async ({ bicicletas, estaciones, outbox }) => {
        const bicicleta = await bicicletas.findByIdDeGestorParaModificar(
          bicicletaId,
          gestorId,
        );
        if (bicicleta === null) {
          return left(BicicletaNoEncontradaError.create());
        }

        const baja = bicicleta.darDeBaja(motivo, this.reloj.ahora());
        if (baja.isLeft()) {
          return left(baja.value);
        }

        // Si no está en ninguna estación, no hay anclaje que liberar
        const estacion = await estaciones.findByBicicletaParaModificar(
          bicicletaId,
          gestorId,
        );
        if (estacion !== null) {
          const liberacion = estacion.liberarBicicleta(bicicletaId);
          if (liberacion.isLeft()) {
            return left(liberacion.value);
          }
          await estaciones.save(estacion);
        }

        await bicicletas.save(bicicleta);
        await outbox.guardarEventos(bicicleta.pullDomainEvents());
        return right(bicicleta);
      },
    );
  }

  marcarReparada({
    gestorId,
    bicicletaId,
  }: SolicitudReparacionBicicleta): Promise<
    Either<ErrorReparacionBicicleta, Bicicleta>
  > {
    return this.transaccion.ejecutar(
      async ({ bicicletas, estaciones, outbox }) => {
        const bicicleta = await bicicletas.findByIdDeGestorParaModificar(
          bicicletaId,
          gestorId,
        );
        if (bicicleta === null) {
          return left(BicicletaNoEncontradaError.create());
        }

        // Una bici alquilada tampoco está anclada, pero su error es otro: por
        // eso solo se mira el anclaje de las NO_DISPONIBLE
        const estacion = await estaciones.findByBicicletaParaModificar(
          bicicletaId,
          gestorId,
        );
        if (bicicleta.estaNoDisponible() && estacion === null) {
          return left(BicicletaNoAncladaError.create());
        }

        const reparacion = bicicleta.marcarReparada(this.reloj.ahora());
        if (reparacion.isLeft()) {
          return left(reparacion.value);
        }

        // La estación no se guarda: la bici sigue en el mismo anclaje
        await bicicletas.save(bicicleta);
        await outbox.guardarEventos(bicicleta.pullDomainEvents());
        return right(bicicleta);
      },
    );
  }

  private static async anclarNueva(
    { gestorId, estacionId, modelo }: SolicitudAltaBicicleta,
    maxBicicletas: number | null,
    { bicicletas, estaciones, historial, outbox }: RepositoriosTransaccion,
  ): Promise<Either<ErrorAltaBicicleta, Bicicleta>> {
    // Solo las estaciones del gestor: si es de otro, como si no existiera
    const estacion = await estaciones.findByIdDeGestorParaModificar(
      estacionId,
      gestorId,
    );
    if (estacion === null) {
      return left(EstacionNoEncontradaError.create());
    }

    // Hacen falta para comprobar el límite del plan. La estación ya está
    // bloqueada, pero otra alta puede ir a una estación distinta
    const bicicletasDelGestor =
      await bicicletas.findByGestorParaDarDeAlta(gestorId);

    const bicicletaResultado = Bicicleta.darDeAlta(
      { gestorId, modelo },
      maxBicicletas,
      bicicletasDelGestor,
    );
    if (bicicletaResultado.isLeft()) {
      return left(bicicletaResultado.value);
    }
    const bicicleta = bicicletaResultado.value;

    // La estación elige el hueco
    const anclajeResultado = estacion.anclarBicicleta(bicicleta.id.value);
    if (anclajeResultado.isLeft()) {
      return left(anclajeResultado.value);
    }

    // Se guarda al final, cuando ya no puede fallar ninguna regla
    await bicicletas.save(bicicleta);
    await estaciones.save(estacion);
    // La estación del alta es la primera del histórico de la bici (E3-132)
    await historial.save(
      PasoPorEstacion.registrar({
        bicicletaId: bicicleta.id.value,
        gestorId,
        estacionId,
        llegadaEn: bicicleta.fechaAlta,
      }),
    );
    await outbox.guardarEventos(bicicleta.pullDomainEvents());
    return right(bicicleta);
  }
}
