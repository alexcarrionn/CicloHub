import { ServiceUnavailableException } from '@nestjs/common';
import type { BiciEnTransito } from '../../src/traslados/dominio/bici-en-transito';
import { RepositorioTraslados } from '../../src/traslados/dominio/repositorio-traslados';
import type { Traslado } from '../../src/traslados/dominio/traslado';

/** json-server en memoria: bicis en tránsito y traslados. */
export class RepositorioTrasladosEnMemoria extends RepositorioTraslados {
  bicisEnTransito: BiciEnTransito[] = [];

  readonly traslados: Traslado[] = [];

  bicisEnTransitoDe(transportistaId: string): Promise<BiciEnTransito[]> {
    return Promise.resolve(
      this.bicisEnTransito.filter(
        (bici) => bici.transportistaId === transportistaId,
      ),
    );
  }

  guardarRecogida(bici: BiciEnTransito): Promise<void> {
    // Como json-server: la bici sale de la lista de cualquier otro.
    this.bicisEnTransito = this.bicisEnTransito.filter(
      (una) => una.bicicletaId !== bici.bicicletaId,
    );
    this.bicisEnTransito.push(bici);
    return Promise.resolve();
  }

  /** Simula que json-server guarda el traslado pero falla al quitar la bici. */
  fallarAlQuitarDeTransito = false;

  guardarEntrega(traslado: Traslado): Promise<void> {
    // Como el id fijo de json-server: un reintento sustituye el traslado.
    const repetido = this.traslados.findIndex(
      (uno) =>
        uno.bicicletaId === traslado.bicicletaId &&
        uno.recogidaEn.getTime() === traslado.recogidaEn.getTime(),
    );
    if (repetido === -1) {
      this.traslados.push(traslado);
    } else {
      this.traslados[repetido] = traslado;
    }
    if (this.fallarAlQuitarDeTransito) {
      this.fallarAlQuitarDeTransito = false;
      return Promise.reject(new ServiceUnavailableException());
    }
    const { transportistaId, bicicletaId } = traslado;
    this.bicisEnTransito = this.bicisEnTransito.filter(
      (bici) =>
        bici.transportistaId !== transportistaId ||
        bici.bicicletaId !== bicicletaId,
    );
    return Promise.resolve();
  }
}
