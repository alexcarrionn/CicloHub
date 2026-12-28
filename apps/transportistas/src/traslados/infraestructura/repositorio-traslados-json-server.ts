import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import { pedir } from '../../transportistas/infraestructura/pedir';
import type { BiciEnTransito } from '../dominio/bici-en-transito';
import { RepositorioTraslados } from '../dominio/repositorio-traslados';
import type { Traslado } from '../dominio/traslado';

/**
 * Colecciones de json-server, las mismas que lee el informe en PDF (E3-92).
 * Las inscripciones son de E3-89 (`RepositorioInscripciones`).
 */
export const COLECCIONES = {
  bicisEnTransito: '/bicisEnTransito',
  traslados: '/traslados',
} as const;

/** Bici en tránsito tal como se guarda: json-server le pone el `id`. */
export interface BiciEnTransitoPersistencia {
  id: string;
  transportistaId: string;
  bicicletaId: string;
  estacionOrigenId: string;
  recogidaEn: string;
}

export function aBiciEnTransito(
  guardada: BiciEnTransitoPersistencia,
): BiciEnTransito {
  return {
    transportistaId: guardada.transportistaId,
    bicicletaId: guardada.bicicletaId,
    estacionOrigenId: guardada.estacionOrigenId,
    recogidaEn: new Date(guardada.recogidaEn),
  };
}

/** Adaptador del puerto contra json-server. Si no responde, `pedir` da 503. */
@Injectable()
export class RepositorioTrasladosJsonServer extends RepositorioTraslados {
  constructor(private readonly http: HttpService) {
    super();
  }

  async bicisEnTransitoDe(transportistaId: string): Promise<BiciEnTransito[]> {
    const guardadas = await this.guardadasDe({ transportistaId });
    return guardadas.map(aBiciEnTransito);
  }

  async guardarRecogida(bici: BiciEnTransito): Promise<void> {
    await pedir(
      this.http.post(COLECCIONES.bicisEnTransito, {
        ...bici,
        recogidaEn: bici.recogidaEn.toISOString(),
      }),
    );
  }

  async guardarEntrega(traslado: Traslado): Promise<void> {
    await pedir(
      this.http.post(COLECCIONES.traslados, {
        ...traslado,
        fecha: traslado.fecha.toISOString(),
      }),
    );
    const { transportistaId, bicicletaId } = traslado;
    const guardadas = await this.guardadasDe({ transportistaId, bicicletaId });
    await Promise.all(
      guardadas.map(({ id }) =>
        pedir(this.http.delete(`${COLECCIONES.bicisEnTransito}/${id}`)),
      ),
    );
  }

  private guardadasDe(
    filtro: Partial<
      Pick<BiciEnTransitoPersistencia, 'transportistaId' | 'bicicletaId'>
    >,
  ): Promise<BiciEnTransitoPersistencia[]> {
    return pedir(
      this.http.get<BiciEnTransitoPersistencia[]>(COLECCIONES.bicisEnTransito, {
        params: filtro,
      }),
    );
  }
}
