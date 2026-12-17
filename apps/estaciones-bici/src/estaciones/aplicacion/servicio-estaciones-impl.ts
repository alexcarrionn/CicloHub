import { Injectable } from '@nestjs/common';
import { Either, left, right } from '@app/shared';
import { Anclaje } from '../dominio/anclaje';
import { Capacidad } from '../dominio/capacidad';
import { EstacionNoEncontradaError } from '../dominio/errores/estacion-no-encontrada.error';
import { Estacion } from '../dominio/estacion';
import { RepositorioEstaciones } from '../dominio/repositorio-estaciones';
import { Ubicacion } from '../dominio/ubicacion';
import {
  ErrorAltaEstacion,
  ErrorCambioEstadoAnclaje,
  ServicioEstaciones,
  SolicitudAltaEstacion,
  SolicitudCambioEstadoAnclaje,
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

  async consultarAnclajes(
    estacionId: string,
    gestorId: string,
  ): Promise<Either<EstacionNoEncontradaError, Estacion>> {
    const estacion = await this.repositorio.findByIdDeGestor(
      estacionId,
      gestorId,
    );
    if (estacion === null) {
      return left(EstacionNoEncontradaError.create());
    }
    return right(estacion);
  }

  async cambiarEstadoAnclaje({
    gestorId,
    estacionId,
    numero,
    estado,
  }: SolicitudCambioEstadoAnclaje): Promise<
    Either<ErrorCambioEstadoAnclaje, Anclaje>
  > {
    // Solo las estaciones del gestor: si es de otro, como si no existiera
    const estacion = await this.repositorio.findByIdDeGestor(
      estacionId,
      gestorId,
    );
    if (estacion === null) {
      return left(EstacionNoEncontradaError.create());
    }

    // La regla (no averiar un anclaje con bici) la aplica la estación
    const resultado = estacion.cambiarEstadoAnclaje(numero, estado);
    if (resultado.isLeft()) {
      return left(resultado.value);
    }

    await this.repositorio.save(estacion);
    return right(resultado.value);
  }
}
