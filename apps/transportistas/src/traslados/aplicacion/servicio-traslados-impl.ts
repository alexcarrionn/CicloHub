import { Injectable } from '@nestjs/common';
import { Either, left, right } from '../../compartido/dominio/either';
import { ApiCicloHub } from '../dominio/api-ciclohub';
import type { BiciEnTransito } from '../dominio/bici-en-transito';
import { ErrorTraslado } from '../dominio/errores/error-traslado';
import { RepositorioTraslados } from '../dominio/repositorio-traslados';
import { terminarTraslado } from '../dominio/traslado';
import { Reloj } from './reloj';
import { ServicioTraslados, SolicitudTraslado } from './servicio-traslados';

@Injectable()
export class ServicioTrasladosImpl extends ServicioTraslados {
  constructor(
    private readonly repositorio: RepositorioTraslados,
    private readonly api: ApiCicloHub,
    private readonly reloj: Reloj,
  ) {
    super();
  }

  async recoger({
    transportistaId,
    estacionId,
    bicicletaId,
  }: SolicitudTraslado): Promise<Either<ErrorTraslado, BiciEnTransito[]>> {
    // Primero CicloHub: si la bici no está disponible, no se apunta nada.
    const recogida = await this.api.recoger(bicicletaId);
    if (recogida.isLeft()) {
      return left(recogida.value);
    }
    await this.repositorio.guardarRecogida({
      transportistaId,
      bicicletaId,
      estacionOrigenId: estacionId,
      recogidaEn: this.reloj.ahora(),
    });
    return right(await this.repositorio.bicisEnTransitoDe(transportistaId));
  }

  async dejar({
    transportistaId,
    estacionId,
    bicicletaId,
  }: SolicitudTraslado): Promise<Either<ErrorTraslado, BiciEnTransito[]>> {
    const enTransito =
      await this.repositorio.bicisEnTransitoDe(transportistaId);
    const bici = enTransito.find((una) => una.bicicletaId === bicicletaId);
    if (!bici) {
      return left(ErrorTraslado.biciNoEnTransito());
    }
    // Si la estación está llena, CicloHub no la ancla y la bici sigue en tránsito.
    const entrega = await this.api.entregar(bicicletaId, estacionId);
    if (entrega.isLeft()) {
      return left(entrega.value);
    }
    await this.repositorio.guardarEntrega(
      terminarTraslado(bici, estacionId, this.reloj.ahora()),
    );
    return right(enTransito.filter((una) => una !== bici));
  }
}
