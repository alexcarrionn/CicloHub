import { Injectable } from '@nestjs/common';
import { Either, left, right } from '@app/shared';
import { EstacionNoEncontradaError } from '../../estaciones/dominio/errores/estacion-no-encontrada.error';
import { EstacionLlenaEvent } from '../../estaciones/dominio/eventos/estacion-llena.event';
import { Bicicleta } from '../dominio/bicicleta';
import { BicicletaNoDisponibleError } from '../dominio/errores/bicicleta-no-disponible.error';
import { BicicletaNoEncontradaError } from '../dominio/errores/bicicleta-no-encontrada.error';
import { BicicletaNoEnTransitoError } from '../dominio/errores/bicicleta-no-en-transito.error';
import { PasoPorEstacion } from '../dominio/paso-por-estacion';
import { BicicletaEnOtraEstacionError } from '../../estaciones/dominio/errores/bicicleta-en-otra-estacion.error';
import { BicicletaNoAncladaError } from '../../estaciones/dominio/errores/bicicleta-no-anclada.error';
import { Reloj } from './reloj';
import {
  ErrorEntrega,
  ErrorRecogida,
  ServicioTraslados,
  SolicitudBicicleta,
  SolicitudEntrega,
  SolicitudRecogida,
} from './servicio-traslados';
import { Transaccion } from './transaccion';

@Injectable()
export class ServicioTrasladosImpl extends ServicioTraslados {
  constructor(
    private readonly transaccion: Transaccion,
    private readonly reloj: Reloj,
  ) {
    super();
  }

  recoger({
    gestorId,
    bicicletaId,
    estacionId,
  }: SolicitudRecogida): Promise<Either<ErrorRecogida, Bicicleta>> {
    // La bici y la estación cambian juntas, o no cambia ninguna
    return this.transaccion.ejecutar(
      async ({ bicicletas, estaciones, outbox }) => {
        const bicicleta = await bicicletas.findByIdDeGestorParaModificar(
          bicicletaId,
          gestorId,
        );
        if (bicicleta === null) {
          return left(BicicletaNoEncontradaError.create());
        }
        // Se comprueba antes de buscar la estación: una bici EN_TRANSITO no
        // está en ninguna, y el error útil es que no está disponible
        if (!bicicleta.estaDisponible()) {
          return left(BicicletaNoDisponibleError.create());
        }
        const estacion = await estaciones.findByBicicletaParaModificar(
          bicicletaId,
          gestorId,
        );
        if (estacion === null) {
          return left(BicicletaNoAncladaError.create());
        }
        // Quien recoge dice de qué estación: el transportista solo puede
        // operar en las suyas (E3-89), y la bici tiene que estar ahí
        if (estacion.id.value !== estacionId) {
          return left(BicicletaEnOtraEstacionError.create());
        }

        // Las comprobaciones de arriba fijan el orden de los errores, pero quien
        // manda es el dominio: si dice que no, no se guarda nada
        const recogida = bicicleta.recoger(this.reloj.ahora());
        if (recogida.isLeft()) {
          return left(recogida.value);
        }
        const liberacion = estacion.liberarBicicleta(bicicletaId);
        if (liberacion.isLeft()) {
          return left(liberacion.value);
        }

        await bicicletas.save(bicicleta);
        await estaciones.save(estacion);
        await outbox.guardarEventos(bicicleta.pullDomainEvents());
        return right(bicicleta);
      },
    );
  }

  entregar({
    gestorId,
    bicicletaId,
    estacionId,
    usuarioId,
  }: SolicitudEntrega): Promise<Either<ErrorEntrega, Bicicleta>> {
    return this.transaccion.ejecutar(
      async ({ bicicletas, estaciones, historial, outbox }) => {
        const bicicleta = await bicicletas.findByIdDeGestorParaModificar(
          bicicletaId,
          gestorId,
        );
        if (bicicleta === null) {
          return left(BicicletaNoEncontradaError.create());
        }
        // Se comprueba antes de tocar la estación, para no cambiarla en balde
        if (!bicicleta.estaEnTransito()) {
          return left(BicicletaNoEnTransitoError.create());
        }
        const estacion = await estaciones.findByIdDeGestorParaModificar(
          estacionId,
          gestorId,
        );
        if (estacion === null) {
          return left(EstacionNoEncontradaError.create());
        }

        // Si está llena, la bici sigue EN_TRANSITO: no se guarda nada
        const anclaje = estacion.anclarBicicleta(bicicletaId);
        if (anclaje.isLeft()) {
          return left(anclaje.value);
        }
        const ahora = this.reloj.ahora();
        const entrega = bicicleta.entregar(ahora);
        if (entrega.isLeft()) {
          return left(entrega.value);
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

  historial({
    gestorId,
    bicicletaId,
  }: SolicitudBicicleta): Promise<
    Either<BicicletaNoEncontradaError, PasoPorEstacion[]>
  > {
    return this.transaccion.ejecutar(async ({ bicicletas, historial }) => {
      const bicicleta = await bicicletas.findByIdDeGestor(
        bicicletaId,
        gestorId,
      );
      if (bicicleta === null) {
        return left(BicicletaNoEncontradaError.create());
      }
      return right(await historial.findByBicicleta(bicicletaId, gestorId));
    });
  }
}
