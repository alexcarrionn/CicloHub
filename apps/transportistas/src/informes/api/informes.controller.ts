import {
  Controller,
  Get,
  Header,
  Req,
  ServiceUnavailableException,
  StreamableFile,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { resolverIdioma } from '../../idioma';
import { RedirigirAlLoginFilter } from '../../sesion/redirigir-al-login.filter';
import { SesionGuard } from '../../sesion/sesion.guard';
import type {
  PeticionConSesion,
  TransportistaEnSesion,
} from '../../sesion/transportista-en-sesion';
import { ServicioInformes } from '../aplicacion/servicio-informes';
import { ActividadNoDisponibleError } from '../dominio/actividad-no-disponible.error';
import { TEXTOS_INFORME } from '../infraestructura/textos-informe';

type Disposicion = 'inline' | 'attachment';

/**
 * Informe en PDF del transportista (E3-92). `GET /informe` lo abre en el
 * navegador y `GET /informe/descarga` lo descarga. Sin `@Res()`: Nest envía
 * el `StreamableFile` y cierra la respuesta.
 */
@Controller('informe')
@UseGuards(SesionGuard)
@UseFilters(RedirigirAlLoginFilter)
export class InformesController {
  constructor(private readonly servicio: ServicioInformes) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  ver(@Req() peticion: Request & PeticionConSesion): Promise<StreamableFile> {
    return this.generar(peticion, 'inline');
  }

  @Get('descarga')
  @Header('Cache-Control', 'no-store')
  descargar(
    @Req() peticion: Request & PeticionConSesion,
  ): Promise<StreamableFile> {
    return this.generar(peticion, 'attachment');
  }

  private async generar(
    peticion: Request & PeticionConSesion,
    disposicion: Disposicion,
  ): Promise<StreamableFile> {
    // El guard ya ha comprobado que hay transportista en la sesión.
    const transportista = peticion.session
      ?.transportista as TransportistaEnSesion;
    const idioma = resolverIdioma(
      peticion.query.lang,
      peticion.acceptsLanguages('es', 'en'),
    );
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
