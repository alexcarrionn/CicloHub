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

/** Traslado tal como se guarda: con id fijo y las fechas en texto ISO. */
export interface TrasladoPersistencia {
  id: string;
  transportistaId: string;
  bicicletaId: string;
  estacionOrigenId: string;
  estacionDestinoId: string;
  recogidaEn: string;
  fecha: string;
}

/**
 * Id fijo del traslado: una bici solo se recoge una vez en el mismo instante,
 * así que la bici y la fecha de recogida lo identifican. Es lo que hace que un
 * reintento no lo guarde dos veces (como las inscripciones de E3-89).
 */
export function idDeTraslado({
  bicicletaId,
  recogidaEn,
}: Pick<Traslado, 'bicicletaId' | 'recogidaEn'>): string {
  return `${bicicletaId}_${recogidaEn.toISOString()}`;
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
    // Si la bici se quedó en la lista de alguien por un fallo anterior, ya no
    // es suya: solo la puede dejar quien la acaba de recoger.
    await this.quitarDeTransito({ bicicletaId: bici.bicicletaId });
    await pedir(
      this.http.post(COLECCIONES.bicisEnTransito, {
        ...bici,
        recogidaEn: bici.recogidaEn.toISOString(),
      }),
    );
  }

  async guardarEntrega(traslado: Traslado): Promise<void> {
    const guardado: TrasladoPersistencia = {
      ...traslado,
      id: idDeTraslado(traslado),
      recogidaEn: traslado.recogidaEn.toISOString(),
      fecha: traslado.fecha.toISOString(),
    };
    try {
      await pedir(this.http.post(COLECCIONES.traslados, guardado));
    } catch (error) {
      // json-server rechaza un id repetido. Si ya existe es un reintento: el
      // traslado se guardó, pero falló quitar la bici de la lista. Se
      // sustituye (por si esta vez el destino es otro) en vez de duplicarlo,
      // para que el informe no lo cuente dos veces.
      if (!(await this.existeTraslado(guardado.id))) {
        throw error;
      }
      await pedir(
        this.http.put(
          `${COLECCIONES.traslados}/${encodeURIComponent(guardado.id)}`,
          guardado,
        ),
      );
    }
    await this.quitarDeTransito({
      transportistaId: traslado.transportistaId,
      bicicletaId: traslado.bicicletaId,
    });
  }

  private async existeTraslado(id: string): Promise<boolean> {
    const guardados = await pedir(
      this.http.get<TrasladoPersistencia[]>(COLECCIONES.traslados, {
        params: { id },
      }),
    );
    return guardados.length > 0;
  }

  private async quitarDeTransito(
    filtro: Partial<Pick<BiciEnTransito, 'transportistaId' | 'bicicletaId'>>,
  ): Promise<void> {
    const guardadas = await this.guardadasDe(filtro);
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
