import { Injectable } from '@nestjs/common';
import { ServicioActividadTransportista } from '../../actividad/aplicacion/servicio-actividad-transportista';
import { CatalogoEstaciones } from '../dominio/catalogo-estaciones';
import {
  DetalleEstacionTransportista,
  ServicioDetalleEstacion,
} from './servicio-detalle-estacion';

@Injectable()
export class ServicioDetalleEstacionImpl extends ServicioDetalleEstacion {
  constructor(
    private readonly catalogo: CatalogoEstaciones,
    private readonly actividad: ServicioActividadTransportista,
  ) {
    super();
  }

  async consultar(
    transportistaId: string,
    estacionId: string,
  ): Promise<DetalleEstacionTransportista | null> {
    const [estaciones, anclajes, actividad] = await Promise.all([
      this.catalogo.listar(),
      this.catalogo.consultarAnclajes(estacionId),
      this.actividad.consultar(transportistaId),
    ]);
    const estacion = estaciones.find(
      (candidata) => candidata.id === estacionId,
    );
    if (estacion === undefined || anclajes === null) {
      return null;
    }
    return {
      estacion,
      anclajes,
      bicisEnTransito: actividad.bicisEnTransito.map((bici) => ({
        ...bici,
        estacionOrigenNombre:
          estaciones.find((candidata) => candidata.id === bici.estacionOrigenId)
            ?.nombre ?? null,
      })),
    };
  }
}
