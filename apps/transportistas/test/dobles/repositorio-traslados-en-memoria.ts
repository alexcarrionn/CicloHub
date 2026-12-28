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
    this.bicisEnTransito.push(bici);
    return Promise.resolve();
  }

  guardarEntrega(traslado: Traslado): Promise<void> {
    this.traslados.push(traslado);
    this.bicisEnTransito = this.bicisEnTransito.filter(
      (bici) =>
        bici.transportistaId !== traslado.transportistaId ||
        bici.bicicletaId !== traslado.bicicletaId,
    );
    return Promise.resolve();
  }
}
