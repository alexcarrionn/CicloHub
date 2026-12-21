import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Either, left, right } from '@app/shared';
import { QueryFailedError, Repository as RepositorioTypeorm } from 'typeorm';
import { Email } from '../../autenticacion/dominio/email';
import { SolicitudDuplicadaError } from '../dominio/errores/solicitud-duplicada.error';
import { EstadoSolicitud } from '../dominio/estado-solicitud';
import { RepositorioSolicitudesAlta } from '../dominio/repositorio-solicitudes-alta';
import { SolicitudAlta } from '../dominio/solicitud-alta';
import {
  INDICE_EMAIL_PENDIENTE,
  SolicitudAltaEntity,
} from './solicitud-alta.entity';
import { SolicitudAltaEntityMapper } from './solicitud-alta-entity.mapper';

/** Código de PostgreSQL para una violación de un índice único. */
const VIOLACION_UNICIDAD = '23505';

/** Rechazo de PostgreSQL porque ya hay otra solicitud pendiente con ese email. */
function esEmailPendienteRepetido(error: unknown): boolean {
  if (!(error instanceof QueryFailedError)) {
    return false;
  }
  const { code, constraint } = error.driverError as {
    code?: string;
    constraint?: string;
  };
  return code === VIOLACION_UNICIDAD && constraint === INDICE_EMAIL_PENDIENTE;
}

/** Solicitudes de alta en PostgreSQL, con TypeORM. */
@Injectable()
export class RepositorioSolicitudesAltaTypeorm extends RepositorioSolicitudesAlta {
  constructor(
    @InjectRepository(SolicitudAltaEntity)
    private readonly filas: RepositorioTypeorm<SolicitudAltaEntity>,
  ) {
    super();
  }

  async save(solicitud: SolicitudAlta): Promise<void> {
    await this.filas.save(SolicitudAltaEntityMapper.aPersistencia(solicitud));
  }

  async guardarNueva(
    solicitud: SolicitudAlta,
  ): Promise<Either<SolicitudDuplicadaError, void>> {
    try {
      await this.filas.insert(
        SolicitudAltaEntityMapper.aPersistencia(solicitud),
      );
      return right(undefined);
    } catch (error) {
      if (esEmailPendienteRepetido(error)) {
        return left(SolicitudDuplicadaError.create());
      }
      throw error;
    }
  }

  async findById(id: string): Promise<SolicitudAlta | null> {
    const fila = await this.filas.findOneBy({ id });
    return fila ? SolicitudAltaEntityMapper.aDominio(fila) : null;
  }

  async findPendienteByEmail(email: Email): Promise<SolicitudAlta | null> {
    const fila = await this.filas.findOneBy({
      email: email.valor,
      estado: EstadoSolicitud.PENDIENTE,
    });
    return fila ? SolicitudAltaEntityMapper.aDominio(fila) : null;
  }

  async findPendientes(): Promise<SolicitudAlta[]> {
    const filas = await this.filas.find({
      where: { estado: EstadoSolicitud.PENDIENTE },
      order: { creadaEn: 'ASC', id: 'ASC' },
    });
    return filas.map((fila) => SolicitudAltaEntityMapper.aDominio(fila));
  }

  /** `SELECT ... FOR UPDATE`: solo funciona dentro de una transacción. */
  async findByIdParaRevisar(id: string): Promise<SolicitudAlta | null> {
    const fila = await this.filas.findOne({
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
    return fila ? SolicitudAltaEntityMapper.aDominio(fila) : null;
  }

  async remove(id: string): Promise<boolean> {
    const resultado = await this.filas.delete({ id });
    return (resultado.affected ?? 0) > 0;
  }
}
