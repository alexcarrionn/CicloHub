import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import { firstValueFrom } from 'rxjs';
import {
  COLECCIONES,
  type BiciEnTransitoPersistencia,
  type InscripcionJson,
  type TrasladoPersistencia,
} from '../../compartido/infraestructura/colecciones-json-server';
import type { ActividadTransportista } from '../dominio/actividad-transportista';
import { ActividadNoDisponibleError } from '../dominio/actividad-no-disponible.error';
import { RepositorioActividad } from '../dominio/repositorio-actividad';
import type { Traslado } from '../dominio/traslado';

/** Mapper del modelo de persistencia (fecha en texto ISO) al de dominio. */
export function aTraslado(json: TrasladoPersistencia): Traslado {
  return {
    bicicletaId: json.bicicletaId,
    estacionOrigenId: json.estacionOrigenId,
    estacionDestinoId: json.estacionDestinoId,
    fecha: new Date(json.fecha),
  };
}

/** Adaptador del puerto contra json-server, con el HttpService de Nest. */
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
        this.listar<BiciEnTransitoPersistencia>(
          COLECCIONES.BICIS_EN_TRANSITO,
          transportistaId,
        ),
        this.listar<TrasladoPersistencia>(
          COLECCIONES.TRASLADOS,
          transportistaId,
        ),
      ]);
      return {
        estacionesInscritas: inscripciones.map(
          (inscripcion) => inscripcion.estacionId,
        ),
        bicisEnTransito: bicisEnTransito.map((bici) => ({
          bicicletaId: bici.bicicletaId,
          estacionOrigenId: bici.estacionOrigenId,
          recogidaEn: new Date(bici.recogidaEn),
        })),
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
