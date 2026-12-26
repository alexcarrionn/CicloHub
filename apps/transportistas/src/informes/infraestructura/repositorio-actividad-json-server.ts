import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import { firstValueFrom } from 'rxjs';
import type { ActividadTransportista } from '../dominio/actividad-transportista';
import { ActividadNoDisponibleError } from '../dominio/actividad-no-disponible.error';
import { RepositorioActividad } from '../dominio/repositorio-actividad';
import type { Traslado } from '../dominio/traslado';

/** Formato de cada colección en `db.json`. Es el modelo de persistencia. */
export interface InscripcionJson {
  id: string;
  transportistaId: string;
  estacionId: string;
}

export interface BiciEnTransitoJson {
  id: string;
  transportistaId: string;
  bicicletaId: string;
  estacionOrigenId: string;
  recogidaEn: string;
}

export interface TrasladoJson {
  id: string;
  transportistaId: string;
  bicicletaId: string;
  estacionOrigenId: string;
  estacionDestinoId: string;
  fecha: string;
}

export const COLECCIONES = {
  INSCRIPCIONES: 'inscripciones',
  BICIS_EN_TRANSITO: 'bicisEnTransito',
  TRASLADOS: 'traslados',
} as const;

/** Mapper del modelo de persistencia (fecha en texto ISO) al de dominio. */
export function aTraslado(json: TrasladoJson): Traslado {
  return {
    bicicletaId: json.bicicletaId,
    estacionOrigenId: json.estacionOrigenId,
    estacionDestinoId: json.estacionDestinoId,
    fecha: new Date(json.fecha),
  };
}

/** Adaptador del puerto contra json-server, con el HttpService (Axios) de Nest. */
@Injectable()
export class RepositorioActividadJsonServer extends RepositorioActividad {
  constructor(private readonly http: HttpService) {
    super();
  }

  async obtenerDe(transportistaId: string): Promise<ActividadTransportista> {
    try {
      // Las tres consultas son independientes: se piden a la vez.
      const [inscripciones, bicisEnTransito, traslados] = await Promise.all([
        this.listar<InscripcionJson>(
          COLECCIONES.INSCRIPCIONES,
          transportistaId,
        ),
        this.listar<BiciEnTransitoJson>(
          COLECCIONES.BICIS_EN_TRANSITO,
          transportistaId,
        ),
        this.listar<TrasladoJson>(COLECCIONES.TRASLADOS, transportistaId),
      ]);
      return {
        estacionesInscritas: inscripciones.map((i) => i.estacionId),
        bicisEnTransito: bicisEnTransito.map((b) => b.bicicletaId),
        traslados: traslados.map(aTraslado),
      };
    } catch (error) {
      throw new ActividadNoDisponibleError(error);
    }
  }

  private async listar<T>(
    coleccion: string,
    transportistaId: string,
  ): Promise<T[]> {
    // El filtro va en `params`: Axios lo codifica, no se concatena en la URL.
    const respuesta = await firstValueFrom(
      this.http.get<T[]>(`/${coleccion}`, { params: { transportistaId } }),
    );
    if (!Array.isArray(respuesta.data)) {
      throw new Error(`Respuesta inesperada de json-server en ${coleccion}`);
    }
    return respuesta.data;
  }
}
