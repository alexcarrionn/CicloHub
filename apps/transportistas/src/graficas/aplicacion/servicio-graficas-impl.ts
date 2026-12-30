import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ServicioActividadTransportista } from '../../actividad/aplicacion/servicio-actividad-transportista';
import { agruparTrasladosPorMes } from '../../compartido/dominio/traslados-por-mes';
import { ServicioEstaciones } from '../../estaciones/aplicacion/servicio-estaciones';
import type { AnclajesEstacion } from '../../estaciones/dominio/anclajes-estacion';
import { CatalogoEstaciones } from '../../estaciones/dominio/catalogo-estaciones';
import {
  type DatosGraficas,
  type OcupacionEstaciones,
  resumirOcupacion,
} from '../dominio/datos-graficas';
import { ServicioGraficas } from './servicio-graficas';

@Injectable()
export class ServicioGraficasImpl extends ServicioGraficas {
  constructor(
    private readonly actividad: ServicioActividadTransportista,
    private readonly estaciones: ServicioEstaciones,
    private readonly catalogo: CatalogoEstaciones,
  ) {
    super();
  }

  async consultar(transportistaId: string): Promise<DatosGraficas> {
    const [actividad, ocupacion] = await Promise.all([
      this.actividad.consultar(transportistaId),
      this.consultarOcupacion(transportistaId),
    ]);
    return {
      trasladosPorMes: agruparTrasladosPorMes(actividad.traslados),
      ocupacion,
    };
  }

  private async consultarOcupacion(
    transportistaId: string,
  ): Promise<OcupacionEstaciones | null> {
    try {
      const { inscritas } = await this.estaciones.listar(transportistaId, '');
      const resultados = await Promise.all(
        inscritas.map(({ id }) => this.catalogo.consultarAnclajes(id)),
      );
      const anclajes = resultados.filter(
        (resultado): resultado is AnclajesEstacion => resultado !== null,
      );
      if (anclajes.length !== resultados.length) {
        return null;
      }
      return resumirOcupacion(anclajes);
    } catch (error) {
      if (error instanceof ServiceUnavailableException) {
        return null;
      }
      throw error;
    }
  }
}
