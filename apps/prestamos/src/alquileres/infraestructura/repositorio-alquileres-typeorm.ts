import { Either, left, right } from '@app/shared';
import { IsNull, Repository } from 'typeorm';
import { Alquiler } from '../dominio/alquiler';
import { AlquilerActivoError } from '../dominio/errores/alquiler-activo.error';
import { BicicletaNoDisponibleError } from '../dominio/errores/bicicleta-no-disponible.error';
import {
  AlquilerDeUsuario,
  AlquileresDeUsuarioEnPeriodo,
  RepositorioAlquileres,
} from '../dominio/repositorio-alquileres';
import { AlquilerEntity } from './alquiler.entity';
import { AlquilerPersistenciaMapper } from './alquiler-persistencia.mapper';

/** Repositorio TypeORM. La consulta de uso respeta gestor y usuario. */
export class RepositorioAlquileresTypeorm extends RepositorioAlquileres {
  constructor(private readonly tabla: Repository<AlquilerEntity>) {
    super();
  }

  async guardar(
    alquiler: Alquiler,
  ): Promise<Either<BicicletaNoDisponibleError | AlquilerActivoError, void>> {
    const fila = AlquilerPersistenciaMapper.aPersistencia(alquiler);
    // Sin destino, ON CONFLICT vale para los dos índices: el de la bici y el
    // del usuario. Devuelve cero filas y no deja abortada la transacción que
    // también guarda el Outbox.
    const resultado = await this.tabla.query<{ id: string }[]>(
      `INSERT INTO "alquileres" ("id", "bicicleta_id", "usuario_id", "gestor_id", "fecha_inicio", "fecha_fin")
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT DO NOTHING
       RETURNING "id"`,
      [
        fila.id,
        fila.bicicletaId,
        fila.usuarioId,
        fila.gestorId,
        fila.inicio,
        fila.fin,
      ],
    );

    if (resultado.length === 0) {
      return (await this.tieneActivo(fila.usuarioId, fila.gestorId))
        ? left(AlquilerActivoError.create())
        : left(BicicletaNoDisponibleError.create());
    }
    return right(undefined);
  }

  async findFinalizadosDeUsuarioEnPeriodo({
    gestorId,
    usuarioId,
    desde,
    hasta,
  }: AlquileresDeUsuarioEnPeriodo): Promise<Alquiler[]> {
    const filas = await this.tabla
      .createQueryBuilder('alquiler')
      .where('alquiler.gestorId = :gestorId', { gestorId })
      .andWhere('alquiler.usuarioId = :usuarioId', { usuarioId })
      .andWhere('alquiler.inicio >= :desde', { desde })
      .andWhere('alquiler.inicio < :hasta', { hasta })
      .andWhere('alquiler.fin IS NOT NULL')
      .getMany();
    return filas.map((fila) => AlquilerPersistenciaMapper.aDominio(fila));
  }

  async findActivoDeUsuarioParaModificar({
    alquilerId,
    usuarioId,
    gestorId,
  }: AlquilerDeUsuario): Promise<Alquiler | null> {
    const fila = await this.tabla
      .createQueryBuilder('alquiler')
      .setLock('pessimistic_write')
      .where('alquiler.id = :alquilerId', { alquilerId })
      .andWhere('alquiler.usuarioId = :usuarioId', { usuarioId })
      .andWhere('alquiler.gestorId = :gestorId', { gestorId })
      .andWhere('alquiler.fin IS NULL')
      .getOne();
    return fila === null ? null : AlquilerPersistenciaMapper.aDominio(fila);
  }

  async actualizar(alquiler: Alquiler): Promise<void> {
    const fila = AlquilerPersistenciaMapper.aPersistencia(alquiler);
    await this.tabla.update(
      { id: fila.id },
      {
        fin: fila.fin,
        estacionFinId: fila.estacionFinId,
        minutosExtra: fila.minutosExtra,
      },
    );
  }

  tieneActivo(usuarioId: string, gestorId: string): Promise<boolean> {
    return this.tabla.existsBy({ usuarioId, gestorId, fin: IsNull() });
  }
}
