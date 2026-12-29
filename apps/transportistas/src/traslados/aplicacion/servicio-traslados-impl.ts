import { Injectable, Logger } from '@nestjs/common';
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
  private readonly logger = new Logger(ServicioTrasladosImpl.name);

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
    const recogida = await this.api.recoger(bicicletaId, estacionId);
    if (recogida.isLeft()) {
      return left(recogida.value);
    }
    try {
      await this.repositorio.guardarRecogida({
        transportistaId,
        bicicletaId,
        estacionOrigenId: estacionId,
        recogidaEn: this.reloj.ahora(),
      });
    } catch (error) {
      await this.deshacerRecogida(bicicletaId, estacionId);
      throw error;
    }
    return right(await this.repositorio.bicisEnTransitoDe(transportistaId));
  }

  /**
   * Si json-server falla después de recoger, la bici está EN_TRANSITO en
   * CicloHub pero no en la lista del transportista, y nadie podría dejarla. Se
   * vuelve a anclar en su estación (su anclaje acaba de quedar libre). Si
   * tampoco se puede, se deja en el log para que el gestor la recoloque.
   */
  private async deshacerRecogida(
    bicicletaId: string,
    estacionId: string,
  ): Promise<void> {
    const devuelta = await this.api
      .entregar(bicicletaId, estacionId)
      .catch(() => null);
    if (devuelta === null || devuelta.isLeft()) {
      this.logger.error(
        `La bici ${bicicletaId} se ha quedado EN_TRANSITO sin transportista`,
      );
    }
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
    // El criterio de E3-91 es llevarla a otra estación: dejarla donde se
    // recogió no es un traslado, y no se llama a CicloHub.
    if (bici.estacionOrigenId === estacionId) {
      return left(ErrorTraslado.mismaEstacion());
    }
    // Si la estación está llena, CicloHub no la ancla y la bici sigue en tránsito.
    const entrega = await this.api.entregar(bicicletaId, estacionId);
    if (entrega.isLeft()) {
      return left(entrega.value);
    }
    try {
      await this.repositorio.guardarEntrega(
        terminarTraslado(bici, estacionId, this.reloj.ahora()),
      );
    } catch (error) {
      await this.deshacerEntrega(bici, estacionId);
      throw error;
    }
    return right(enTransito.filter((una) => una !== bici));
  }

  /**
   * Si json-server falla después de anclarla, la bici seguiría en la lista del
   * transportista pero ya no EN_TRANSITO en CicloHub: al reintentar saldría
   * siempre BICI_NO_EN_TRANSITO. Se vuelve a recoger de la estación de destino
   * para que CicloHub y la lista coincidan y se pueda reintentar.
   */
  private async deshacerEntrega(
    bici: BiciEnTransito,
    estacionId: string,
  ): Promise<void> {
    const recogida = await this.api
      .recoger(bici.bicicletaId, estacionId)
      .catch(() => null);
    if (recogida === null || recogida.isLeft()) {
      this.logger.error(
        `La bici ${bici.bicicletaId} está anclada en ${estacionId} pero sigue en tránsito para ${bici.transportistaId}`,
      );
    }
  }
}
