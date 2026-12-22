import {
  Body,
  Controller,
  Get,
  Header,
  Post,
  Render,
  Req,
  UseFilters,
} from '@nestjs/common';
import type { Request } from 'express';
import { ErroresFormularioFilter } from '../../compartido/api/errores-formulario.filter';
import { crearModeloIdioma } from '../../idioma';
import { ServicioTransportistas } from '../aplicacion/servicio-transportistas';
import { ErrorHttpMapper } from './error-http.mapper';
import { RegistroMapper } from './registro.mapper';

/** Registro del transportista. Es público: todavía no tiene cuenta. */
@Controller('registro')
export class RegistroController {
  constructor(private readonly servicio: ServicioTransportistas) {}

  @Get()
  @Header('Vary', 'Accept-Language')
  @Render('registro')
  mostrarRegistro(@Req() peticion: Request) {
    const modelo = crearModeloIdioma(peticion);
    return {
      ...modelo,
      titulo: modelo.textos.crearCuenta,
      esVistaAcceso: true,
    };
  }

  /** Responde 201 sin cuerpo; la vista lleva después al login. */
  @Post()
  @UseFilters(ErroresFormularioFilter)
  async registrar(@Body() cuerpo?: Record<string, unknown>): Promise<void> {
    const resultado = await this.servicio.registrar(
      RegistroMapper.aDatos(cuerpo),
    );
    if (resultado.isLeft()) {
      throw ErrorHttpMapper.aHttp(resultado.value);
    }
  }
}
