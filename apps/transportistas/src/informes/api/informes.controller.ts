import {
  Controller,
  Get,
  Header,
  Req,
  ServiceUnavailableException,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { crearModeloIdioma } from '../../idioma';
import type { UsuarioSesion } from '../../autenticacion/api/sesion';
import { SesionGuard } from '../../autenticacion/api/sesion.guard';
import { ServicioInformes } from '../aplicacion/servicio-informes';
import { ActividadNoDisponibleError } from '../../actividad/dominio/actividad-no-disponible.error';
import { TEXTOS_INFORME } from '../infraestructura/textos-informe';

type Disposicion = 'inline' | 'attachment';

/**
 * Informe en PDF del transportista (E3-92). `GET /informe` lo abre en el
 * navegador y `GET /informe/descarga` lo descarga. Sin sesión, el
 * `SesionGuard` de E3-88 lanza 401 y su `SesionFilter` redirige al login.
 * Sin `@Res()`: Nest envía el `StreamableFile` y cierra la respuesta.
 */
@Controller('informe')
@UseGuards(SesionGuard)
export class InformesController {
  constructor(private readonly servicio: ServicioInformes) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  ver(@Req() peticion: Request): Promise<StreamableFile> {
    return this.generar(peticion, 'inline');
  }

  @Get('descarga')
  @Header('Cache-Control', 'no-store')
  descargar(@Req() peticion: Request): Promise<StreamableFile> {
    return this.generar(peticion, 'attachment');
  }

  private async generar(
    peticion: Request,
    disposicion: Disposicion,
  ): Promise<StreamableFile> {
    // El guard ya ha comprobado que hay usuario en la sesión.
    const transportista = peticion.session.usuario as UsuarioSesion;
    // El mismo idioma que el resto de la app: ?lang, la cookie o el navegador.
    const { idioma } = crearModeloIdioma(peticion);
    try {
      const pdf = await this.servicio.generarInforme(transportista, idioma);
      const nombre = TEXTOS_INFORME[idioma].nombreFichero;
      return new StreamableFile(pdf, {
        type: 'application/pdf',
        disposition: `${disposicion}; filename="${nombre}.pdf"`,
      });
    } catch (error) {
      if (error instanceof ActividadNoDisponibleError) {
        throw new ServiceUnavailableException();
      }
      throw error;
    }
  }
}
