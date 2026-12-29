import { Injectable } from '@nestjs/common';
import { ServicioActividadTransportista } from '../../actividad/aplicacion/servicio-actividad-transportista';
import { CatalogoEstaciones } from '../dominio/catalogo-estaciones';
import {
  ServicioTrasladosConEstaciones,
  type TrasladoConEstaciones,
} from './servicio-traslados-con-estaciones';

@Injectable()
export class ServicioTrasladosConEstacionesImpl extends ServicioTrasladosConEstaciones {
  constructor(
    private readonly actividad: ServicioActividadTransportista,
    private readonly catalogo: CatalogoEstaciones,
  ) {
    super();
  }

  async consultar(transportistaId: string): Promise<TrasladoConEstaciones[]> {
    const [actividad, estaciones] = await Promise.all([
      this.actividad.consultar(transportistaId),
      this.catalogo.listar(),
    ]);
    const estacionesPorId = new Map(
      estaciones.map((estacion) => [estacion.id, estacion.nombre]),
    );

    return actividad.traslados.map((traslado) => ({
      ...traslado,
      estacionOrigenNombre:
        estacionesPorId.get(traslado.estacionOrigenId) ?? null,
      estacionDestinoNombre:
        estacionesPorId.get(traslado.estacionDestinoId) ?? null,
    }));
  }
}
