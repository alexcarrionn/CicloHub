import { Injectable } from '@nestjs/common';
import { Either, left, right } from '@app/shared';
import { DatoObligatorioError } from '../dominio/errores/dato-obligatorio.error';
import { Incidencia } from '../dominio/incidencia';
import { RepositorioIncidencias } from '../dominio/repositorio-incidencias';
import {
  idIncidenciaDeAveria,
  idIncidenciaDeEstacionLlena,
} from './id-incidencia';
import {
  AveriaRecibida,
  ErrorRegistroAveria,
  EstacionLlenaRecibida,
  ResultadoRegistro,
  ServicioIncidencias,
} from './servicio-incidencias';

@Injectable()
export class ServicioIncidenciasImpl extends ServicioIncidencias {
  constructor(private readonly repositorio: RepositorioIncidencias) {
    super();
  }

  async registrarAveria({
    idEvento,
    ocurridoEn,
    datos,
  }: AveriaRecibida): Promise<Either<ErrorRegistroAveria, ResultadoRegistro>> {
    const abierta = Incidencia.abrirPorAveria(
      idIncidenciaDeAveria(idEvento),
      datos,
      ocurridoEn,
    );
    if (abierta.isLeft()) {
      return left(abierta.value);
    }

    // Si ya existe es que el evento ha llegado repetido: no es un error.
    const guardada = await this.repositorio.guardar(abierta.value);
    return right(guardada.isLeft() ? 'YA_REGISTRADA' : 'CREADA');
  }

  async registrarEstacionLlena({
    ocurridoEn,
    datos,
  }: EstacionLlenaRecibida): Promise<
    Either<DatoObligatorioError, ResultadoRegistro>
  > {
    const abierta = Incidencia.abrirPorEstacionLlena(
      idIncidenciaDeEstacionLlena(datos.estacionId),
      datos,
      ocurridoEn,
    );
    if (abierta.isLeft()) {
      return left(abierta.value);
    }

    // Si ya existe es que la estación ya tenía su incidencia: no es un error.
    const guardada = await this.repositorio.guardar(abierta.value);
    return right(guardada.isLeft() ? 'YA_REGISTRADA' : 'CREADA');
  }
}
