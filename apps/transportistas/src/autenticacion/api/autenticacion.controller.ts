import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Post,
  Render,
  Req,
  Res,
  UnauthorizedException,
  UseFilters,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { comoTexto } from '../../compartido/api/como-texto';
import { ErroresFormularioFilter } from '../../compartido/api/errores-formulario.filter';
import { crearModeloIdioma } from '../../idioma';
import { ServicioAutenticacion } from '../aplicacion/servicio-autenticacion';
import { cerrarSesion, COOKIE_SESION, iniciarSesion } from './sesion';

/** Acceso del transportista a la aplicación. */
@Controller()
export class AutenticacionController {
  constructor(private readonly servicio: ServicioAutenticacion) {}

  @Get('login')
  @Header('Vary', 'Accept-Language')
  @Render('login')
  mostrarLogin(@Req() peticion: Request) {
    const modelo = crearModeloIdioma(peticion);
    return {
      ...modelo,
      titulo: modelo.textos.iniciarSesion,
      esVistaAcceso: true,
      cuentaCreada: peticion.query.registrado === '1',
    };
  }

  /** Responde 200 sin cuerpo; la vista lleva después a la portada. */
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @UseFilters(ErroresFormularioFilter)
  async entrar(
    @Req() peticion: Request,
    @Body() cuerpo: Record<string, unknown> = {},
  ): Promise<void> {
    const resultado = await this.servicio.validar({
      email: comoTexto(cuerpo.email),
      contrasena: comoTexto(cuerpo.contrasena),
    });
    if (resultado.isLeft()) {
      throw new UnauthorizedException(resultado.value.errorMessage);
    }

    const { id, nombreCompleto } = resultado.value;
    await iniciarSesion(peticion, { id, nombre: nombreCompleto.valor });
  }

  /** Va por POST para que un enlace de otra página no pueda cerrar la sesión. */
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async salir(
    @Req() peticion: Request,
    @Res({ passthrough: true }) respuesta: Response,
  ): Promise<void> {
    await cerrarSesion(peticion);
    respuesta.clearCookie(COOKIE_SESION);
  }
}
