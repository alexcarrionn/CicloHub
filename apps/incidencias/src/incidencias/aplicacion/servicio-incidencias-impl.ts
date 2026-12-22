import { Injectable } from '@nestjs/common';
import { Either, left, right } from '@app/shared';
import { Incidencia } from '../dominio/incidencia';
import { RepositorioIncidencias } from '../dominio/repositorio-incidencias';
import { idIncidenciaDeAveria } from './id-incidencia';
import {
  AveriaRecibida,
  ErrorRegistroAveria,
  ResultadoRegistroAveria,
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
  }: AveriaRecibida): Promise<
    Either<ErrorRegistroAveria, ResultadoRegistroAveria>
  > {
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
}
