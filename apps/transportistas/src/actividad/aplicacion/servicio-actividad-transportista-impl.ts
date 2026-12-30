import { Injectable } from '@nestjs/common';
import { RepositorioActividad } from '../dominio/repositorio-actividad';
import { ServicioActividadTransportista } from './servicio-actividad-transportista';

@Injectable()
export class ServicioActividadTransportistaImpl extends ServicioActividadTransportista {
  constructor(private readonly repositorio: RepositorioActividad) {
    super();
  }

  consultar(transportistaId: string) {
    return this.repositorio.obtenerDe(transportistaId);
  }
}
