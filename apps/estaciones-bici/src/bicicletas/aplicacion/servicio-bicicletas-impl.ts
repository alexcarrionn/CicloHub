import { Injectable } from '@nestjs/common';
import { Either, left, right } from '@app/shared';
import { EstacionNoEncontradaError } from '../../estaciones/dominio/errores/estacion-no-encontrada.error';
import { Bicicleta } from '../dominio/bicicleta';
import { LimitesGestor } from './limites-gestor';
import {
  ErrorAltaBicicleta,
  ServicioBicicletas,
  SolicitudAltaBicicleta,
} from './servicio-bicicletas';
import { RepositoriosTransaccion, Transaccion } from './transaccion';

@Injectable()
export class ServicioBicicletasImpl extends ServicioBicicletas {
  constructor(
    private readonly transaccion: Transaccion,
    private readonly limitesGestor: LimitesGestor,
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

  private static async anclarNueva(
    { gestorId, estacionId, modelo }: SolicitudAltaBicicleta,
    maxBicicletas: number | null,
    { bicicletas, estaciones }: RepositoriosTransaccion,
  ): Promise<Either<ErrorAltaBicicleta, Bicicleta>> {
    // Solo las estaciones del gestor: si es de otro, como si no existiera
    const estacion = await estaciones.findByIdDeGestorParaModificar(
      estacionId,
      gestorId,
    );
    if (estacion === null) {
      return left(EstacionNoEncontradaError.create());
    }

    // Hacen falta para comprobar el límite del plan
    const bicicletasDelGestor = await bicicletas.findByGestor(gestorId);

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
    return right(bicicleta);
  }
}
