import { Injectable } from '@nestjs/common';
import { ConsultaEstacionesCercanas } from './consulta-estaciones-cercanas';
import { ServicioEstaciones } from './servicio-estaciones';
import {
  EstacionConDisponibilidad,
  ServicioResumenEstaciones,
} from './servicio-resumen-estaciones';

@Injectable()
export class ServicioResumenEstacionesImpl extends ServicioResumenEstaciones {
  constructor(
    private readonly estaciones: ServicioEstaciones,
    private readonly consulta: ConsultaEstacionesCercanas,
  ) {
    super();
  }

  async listar(gestorId: string): Promise<EstacionConDisponibilidad[]> {
    const estaciones = await this.estaciones.listar(gestorId);
    if (estaciones.length === 0) {
      return [];
    }

    const bicicletasDisponibles =
      await this.consulta.contarBicicletasDisponibles(
        gestorId,
        estaciones.map((estacion) => estacion.id.value),
      );

    return estaciones.map((estacion) => ({
      estacion,
      tieneHuecosLibres: estacion.anclajes.some((anclaje) =>
        anclaje.estaDisponible(),
      ),
      tieneBicisDisponibles:
        (bicicletasDisponibles.get(estacion.id.value) ?? 0) > 0,
    }));
  }
}
