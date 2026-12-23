import { Injectable } from '@nestjs/common';
import type { Readable } from 'node:stream';
import type { Idioma } from '../../idioma';
import type { TransportistaEnSesion } from '../../sesion/transportista-en-sesion';
import { InformeTransportista } from '../dominio/informe-transportista';
import { RepositorioActividad } from '../dominio/repositorio-actividad';
import { GeneradorInformePdf } from './generador-informe-pdf';
import { Reloj } from './reloj';
import { ServicioInformes } from './servicio-informes';

@Injectable()
export class ServicioInformesImpl extends ServicioInformes {
  constructor(
    private readonly repositorio: RepositorioActividad,
    private readonly generador: GeneradorInformePdf,
    private readonly reloj: Reloj,
  ) {
    super();
  }

  async generarInforme(
    transportista: TransportistaEnSesion,
    idioma: Idioma,
  ): Promise<Readable> {
    const actividad = await this.repositorio.obtenerDe(transportista.id);
    const informe = InformeTransportista.crear({
      transportista: { id: transportista.id, nombre: transportista.nombre },
      actividad,
      generadoEn: this.reloj.ahora(),
    });
    return this.generador.generar(informe, idioma);
  }
}
