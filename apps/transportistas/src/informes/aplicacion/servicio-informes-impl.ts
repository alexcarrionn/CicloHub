import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { Readable } from 'node:stream';
import type { Idioma } from '../../idioma';
import type { UsuarioSesion } from '../../autenticacion/api/sesion';
import { RepositorioActividad } from '../../actividad/dominio/repositorio-actividad';
import { CatalogoEstaciones } from '../../estaciones/dominio/catalogo-estaciones';
import type { Estacion } from '../../estaciones/dominio/estacion';
import { InformeTransportista } from '../dominio/informe-transportista';
import { GeneradorInformePdf } from './generador-informe-pdf';
import { Reloj } from './reloj';
import { ServicioInformes } from './servicio-informes';

@Injectable()
export class ServicioInformesImpl extends ServicioInformes {
  private readonly logger = new Logger(ServicioInformesImpl.name);

  constructor(
    private readonly repositorio: RepositorioActividad,
    private readonly generador: GeneradorInformePdf,
    private readonly reloj: Reloj,
    private readonly catalogo: CatalogoEstaciones,
  ) {
    super();
  }

  async generarInforme(
    transportista: UsuarioSesion,
    idioma: Idioma,
  ): Promise<Readable> {
    const actividad = await this.repositorio.obtenerDe(transportista.id);
    const estaciones =
      actividad.estacionesInscritas.length === 0
        ? []
        : await this.consultarEstaciones();
    const informe = InformeTransportista.crear({
      transportista: { id: transportista.id, nombre: transportista.nombre },
      actividad,
      generadoEn: this.reloj.ahora(),
      estaciones,
    });
    return this.generador.generar(informe, idioma);
  }

  /**
   * Los datos de las estaciones son de CicloHub. Si no responde, el informe
   * se genera igual con los identificadores: la actividad es de json-server y
   * no tiene por qué perderse.
   */
  private async consultarEstaciones(): Promise<Estacion[] | null> {
    try {
      return await this.catalogo.listar();
    } catch (error) {
      if (error instanceof ServiceUnavailableException) {
        this.logger.warn(
          'CicloHub no responde: informe sin datos de estaciones',
        );
        return null;
      }
      throw error;
    }
  }
}
