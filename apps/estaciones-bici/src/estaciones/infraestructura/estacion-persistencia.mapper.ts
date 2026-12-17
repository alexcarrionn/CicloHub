import { DomainError, Either, UniqueEntityID } from '@app/shared';
import { Anclaje } from '../dominio/anclaje';
import { Capacidad } from '../dominio/capacidad';
import { Estacion } from '../dominio/estacion';
import { Ubicacion } from '../dominio/ubicacion';
import { AnclajeEntity } from './anclaje.entity';
import { EstacionEntity } from './estacion.entity';

/** Convierte la estación, con sus anclajes, entre el dominio y sus tablas. */
export class EstacionPersistenciaMapper {
  static aPersistencia(estacion: Estacion): EstacionEntity {
    const entity = new EstacionEntity();
    entity.id = estacion.id.value;
    entity.gestorId = estacion.gestorId;
    entity.nombre = estacion.ubicacion.nombre;
    entity.codigoPostal = estacion.ubicacion.codigoPostal;
    entity.latitud = estacion.ubicacion.latitud;
    entity.longitud = estacion.ubicacion.longitud;
    entity.capacidad = estacion.capacidad.valor;
    entity.estado = estacion.estado;
    entity.anclajes = estacion.anclajes.map((anclaje) =>
      EstacionPersistenciaMapper.anclajeAPersistencia(anclaje),
    );
    return entity;
  }

  /** Usa `create` y no `darDeAlta`, para conservar los anclajes que ya tenía. */
  static aDominio(entity: EstacionEntity): Estacion {
    const ubicacion = EstacionPersistenciaMapper.valorGuardado(
      Ubicacion.create({
        nombre: entity.nombre,
        codigoPostal: entity.codigoPostal,
        latitud: entity.latitud,
        longitud: entity.longitud,
      }),
      entity.id,
    );
    const capacidad = EstacionPersistenciaMapper.valorGuardado(
      Capacidad.create(entity.capacidad),
      entity.id,
    );
    // La base de datos no asegura el orden, y el dominio los espera por número
    const anclajes = entity.anclajes
      .map((anclaje) => EstacionPersistenciaMapper.anclajeADominio(anclaje))
      .sort((a, b) => a.numero - b.numero);

    return EstacionPersistenciaMapper.valorGuardado(
      Estacion.create(
        {
          gestorId: entity.gestorId,
          estado: entity.estado,
          ubicacion,
          capacidad,
          anclajes,
        },
        UniqueEntityID.create(entity.id),
      ),
      entity.id,
    );
  }

  /** La estación no se rellena: la pone TypeORM al guardar en cascada. */
  private static anclajeAPersistencia(anclaje: Anclaje): AnclajeEntity {
    const entity = new AnclajeEntity();
    entity.id = anclaje.id.value;
    entity.numero = anclaje.numero;
    entity.estado = anclaje.estado;
    entity.bicicletaId = anclaje.bicicletaId;
    return entity;
  }

  private static anclajeADominio(entity: AnclajeEntity): Anclaje {
    return Anclaje.reconstruir(
      {
        numero: entity.numero,
        estado: entity.estado,
        bicicletaId: entity.bicicletaId,
      },
      UniqueEntityID.create(entity.id),
    );
  }

  /**
   * Saca el valor de un `create`. Si falla no es un error del usuario: hay un
   * dato incorrecto en la base de datos.
   */
  private static valorGuardado<T>(
    resultado: Either<DomainError, T>,
    estacionId: string,
  ): T {
    if (resultado.isLeft()) {
      throw new Error(
        `Estación ${estacionId} no válida en la base de datos: ${resultado.value.errorMessage}`,
      );
    }
    return resultado.value;
  }
}
