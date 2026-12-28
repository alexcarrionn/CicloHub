import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import {
  COLECCIONES,
  type InscripcionJson,
} from '../../informes/infraestructura/repositorio-actividad-json-server';
import { pedir } from '../../transportistas/infraestructura/pedir';
import { RepositorioInscripciones } from '../dominio/repositorio-inscripciones';

const RUTA = `/${COLECCIONES.INSCRIPCIONES}`;

@Injectable()
export class RepositorioInscripcionesJsonServer extends RepositorioInscripciones {
  constructor(private readonly http: HttpService) {
    super();
  }

  async estacionesDe(transportistaId: string): Promise<string[]> {
    const inscripciones = await this.buscar({ transportistaId });
    return inscripciones.map(({ estacionId }) => estacionId);
  }

  async inscribir(transportistaId: string, estacionId: string): Promise<void> {
    const inscripcion: InscripcionJson = {
      // json-server rechaza un id repetido: con dos peticiones a la vez no se
      // guarda dos veces la misma inscripción.
      id: `${transportistaId}_${estacionId}`,
      transportistaId,
      estacionId,
    };
    await pedir(this.http.post<InscripcionJson>(RUTA, inscripcion));
  }

  async desinscribir(
    transportistaId: string,
    estacionId: string,
  ): Promise<void> {
    const inscripciones = await this.buscar({ transportistaId, estacionId });
    await Promise.all(
      inscripciones.map(({ id }) =>
        pedir(this.http.delete(`${RUTA}/${encodeURIComponent(id)}`)),
      ),
    );
  }

  private buscar(filtro: Partial<InscripcionJson>): Promise<InscripcionJson[]> {
    return pedir(this.http.get<InscripcionJson[]>(RUTA, { params: filtro }));
  }
}
