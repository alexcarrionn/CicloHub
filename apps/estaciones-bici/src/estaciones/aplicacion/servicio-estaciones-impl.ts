import { Injectable } from '@nestjs/common';
import { Either, left, right } from '@app/shared';
import { Capacidad } from '../dominio/capacidad';
import { Estacion } from '../dominio/estacion';
import { RepositorioEstaciones } from '../dominio/repositorio-estaciones';
import { Ubicacion } from '../dominio/ubicacion';
import {
  ErrorAltaEstacion,
  ServicioEstaciones,
  SolicitudAltaEstacion,
} from './servicio-estaciones';

@Injectable()
export class ServicioEstacionesImpl extends ServicioEstaciones {
  constructor(private readonly repositorio: RepositorioEstaciones) {
    super();
  }

  async darDeAlta({
    gestorId,
    nombre,
    codigoPostal,
    latitud,
    longitud,
    capacidad,
  }: SolicitudAltaEstacion): Promise<Either<ErrorAltaEstacion, Estacion>> {
    // Primero creamos la ubicación
    const ubicacionResultado = Ubicacion.create({
      nombre,
      codigoPostal,
      latitud,
      longitud,
    });
    if (ubicacionResultado.isLeft()) {
      return left(ubicacionResultado.value);
    }

    // Después creamos la capacidad
    const capacidadResultado = Capacidad.create(capacidad);
    if (capacidadResultado.isLeft()) {
      return left(capacidadResultado.value);
    }

    // Pedimos las estaciones del gestor
    const estacionesDelGestor = await this.repositorio.findByGestor(gestorId);

    // Llamamos a darDeAlta y, si falla, devolvemos su error
    const estacionResultado = Estacion.darDeAlta(
      {
        gestorId,
        ubicacion: ubicacionResultado.value,
        capacidad: capacidadResultado.value,
      },
      estacionesDelGestor,
    );
    if (estacionResultado.isLeft()) {
      return left(estacionResultado.value);
    }

    // Por último guardamos
    await this.repositorio.save(estacionResultado.value);
    return right(estacionResultado.value);
  }
}
