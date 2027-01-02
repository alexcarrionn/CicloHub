import { Injectable } from '@nestjs/common';
import { Either, left, right } from '@app/shared';
import { LimitesGestor } from '../../planes/aplicacion/limites-gestor';
import { Anclaje } from '../dominio/anclaje';
import { Capacidad } from '../dominio/capacidad';
import { EstacionNoEncontradaError } from '../dominio/errores/estacion-no-encontrada.error';
import { Estacion } from '../dominio/estacion';
import { EstadoEstacion } from '../dominio/estado-estacion';
import { RepositorioEstaciones } from '../dominio/repositorio-estaciones';
import { Ubicacion } from '../dominio/ubicacion';
import {
  ErrorAltaEstacion,
  ErrorBajaEstacion,
  ErrorCambioEstadoAnclaje,
  ErrorEdicionEstacion,
  ServicioEstaciones,
  SolicitudAltaEstacion,
  SolicitudCambioEstadoAnclaje,
  SolicitudEdicionEstacion,
} from './servicio-estaciones';
import { TransaccionEstaciones } from './transaccion-estaciones';

@Injectable()
export class ServicioEstacionesImpl extends ServicioEstaciones {
  constructor(
    private readonly repositorio: RepositorioEstaciones,
    private readonly transaccion: TransaccionEstaciones,
    private readonly limitesGestor: LimitesGestor,
  ) {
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

    // Las estaciones que permite su plan
    const maxEstaciones = await this.limitesGestor.maxEstaciones(gestorId);
    const datos = {
      gestorId,
      ubicacion: ubicacionResultado.value,
      capacidad: capacidadResultado.value,
    };

    // Las altas de un mismo gestor van de una en una, para contar bien
    return this.transaccion.ejecutar(async (estaciones) => {
      const estacionesDelGestor =
        await estaciones.findByGestorParaDarDeAlta(gestorId);

      // Llamamos a darDeAlta y, si falla, devolvemos su error
      const estacionResultado = Estacion.darDeAlta(
        datos,
        estacionesDelGestor,
        maxEstaciones,
      );
      if (estacionResultado.isLeft()) {
        return left(estacionResultado.value);
      }

      // Por último guardamos
      await estaciones.save(estacionResultado.value);
      return right(estacionResultado.value);
    });
  }

  async listar(gestorId: string): Promise<Estacion[]> {
    const estaciones = await this.repositorio.findByGestor(gestorId);
    return estaciones
      .filter((estacion) => estacion.estado === EstadoEstacion.ACTIVA)
      .sort((a, b) =>
        a.ubicacion.nombre.localeCompare(b.ubicacion.nombre, 'es'),
      );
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

  cambiarEstadoAnclaje({
    gestorId,
    estacionId,
    numero,
    estado,
  }: SolicitudCambioEstadoAnclaje): Promise<
    Either<ErrorCambioEstadoAnclaje, Anclaje>
  > {
    // Bloqueada, como al editar o dar de baja: si a la vez se ancla una bici,
    // guardar la estación sin bloquearla podía borrar esa bici de su anclaje
    return this.transaccion.ejecutar(async (estaciones) => {
      // Solo las estaciones del gestor: si es de otro, como si no existiera
      const estacion = await estaciones.findByIdDeGestorParaModificar(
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

      await estaciones.save(estacion);
      return right(resultado.value);
    });
  }

  editar(
    solicitud: SolicitudEdicionEstacion,
  ): Promise<Either<ErrorEdicionEstacion, Estacion>> {
    // Con la estación bloqueada, para no pisar un alta o entrega de bici a la vez
    return this.transaccion.ejecutar(async (estaciones) => {
      const estacion = await estaciones.findByIdDeGestorParaModificar(
        solicitud.estacionId,
        solicitud.gestorId,
      );
      if (estacion === null) {
        return left(EstacionNoEncontradaError.create());
      }

      // Lo que no llega se queda como estaba
      const actual = estacion.ubicacion;
      const ubicacion = Ubicacion.create({
        nombre: solicitud.nombre ?? actual.nombre,
        codigoPostal: solicitud.codigoPostal ?? actual.codigoPostal,
        latitud: solicitud.latitud ?? actual.latitud,
        longitud: solicitud.longitud ?? actual.longitud,
      });
      if (ubicacion.isLeft()) {
        return left(ubicacion.value);
      }

      // La estación decide si se puede mover ahí (baja o duplicada)
      const estacionesDelGestor = await estaciones.findByGestor(
        solicitud.gestorId,
      );
      const resultado = estacion.editarUbicacion(
        ubicacion.value,
        estacionesDelGestor,
      );
      if (resultado.isLeft()) {
        return left(resultado.value);
      }

      await estaciones.save(estacion);
      return right(estacion);
    });
  }

  darDeBaja(
    estacionId: string,
    gestorId: string,
  ): Promise<Either<ErrorBajaEstacion, Estacion>> {
    // Bloqueada: si a la vez se ancla una bici, una de las dos espera a la otra
    return this.transaccion.ejecutar(async (estaciones) => {
      const estacion = await estaciones.findByIdDeGestorParaModificar(
        estacionId,
        gestorId,
      );
      if (estacion === null) {
        return left(EstacionNoEncontradaError.create());
      }

      const resultado = estacion.darDeBaja();
      if (resultado.isLeft()) {
        return left(resultado.value);
      }

      await estaciones.save(estacion);
      return right(estacion);
    });
  }
}
