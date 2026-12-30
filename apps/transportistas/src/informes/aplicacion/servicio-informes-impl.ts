import { Injectable } from '@nestjs/common';
import type { Readable } from 'node:stream';
import type { Idioma } from '../../idioma';
import type { UsuarioSesion } from '../../autenticacion/api/sesion';
import { RepositorioActividad } from '../../actividad/dominio/repositorio-actividad';
import { InformeTransportista } from '../dominio/informe-transportista';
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
    transportista: UsuarioSesion,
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
