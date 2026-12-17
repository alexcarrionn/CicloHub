import { Injectable } from '@nestjs/common';
import { Either, left, right } from '@app/shared';
import { EstacionNoEncontradaError } from '../../estaciones/dominio/errores/estacion-no-encontrada.error';
import { RepositorioEstaciones } from '../../estaciones/dominio/repositorio-estaciones';
import { Bicicleta } from '../dominio/bicicleta';
import { RepositorioBicicletas } from '../dominio/repositorio-bicicletas';
import { LimitesGestor } from './limites-gestor';
import {
  ErrorAltaBicicleta,
  ServicioBicicletas,
  SolicitudAltaBicicleta,
} from './servicio-bicicletas';

@Injectable()
export class ServicioBicicletasImpl extends ServicioBicicletas {
  constructor(
    private readonly repositorioBicicletas: RepositorioBicicletas,
    private readonly repositorioEstaciones: RepositorioEstaciones,
    private readonly limitesGestor: LimitesGestor,
  ) {
    super();
  }

  async darDeAlta({
    gestorId,
    estacionId,
    modelo,
  }: SolicitudAltaBicicleta): Promise<Either<ErrorAltaBicicleta, Bicicleta>> {
    // Solo las estaciones del gestor: si es de otro, como si no existiera
    const estacion = await this.repositorioEstaciones.findByIdDeGestor(
      estacionId,
      gestorId,
    );
    if (estacion === null) {
      return left(EstacionNoEncontradaError.create());
    }

    // Pedimos lo que hace falta para comprobar el límite del plan
    const maxBicicletas = await this.limitesGestor.maxBicicletas(gestorId);
    const bicicletasDelGestor =
      await this.repositorioBicicletas.findByGestor(gestorId);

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
    await this.repositorioBicicletas.save(bicicleta);
    await this.repositorioEstaciones.save(estacion);
    return right(bicicleta);
  }
}
